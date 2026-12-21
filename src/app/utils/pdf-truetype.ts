/**
 * Zero-dependency TrueType (.ttf / sfnt) binary parser and PDF Type0/CIDFontType2 helpers.
 * Supports cmap Format 12 (full Unicode U+0000..U+10FFFF) and Format 4 (full BMP),
 * enabling Cyrillic, Latin-Extended, Greek, CJK, and any future TrueType script.
 */

const PT_TO_MM = 25.4 / 72;
const TTF_SCALER_TYPE_1 = 0x00010000;
const TTF_SCALER_TRUE = 0x74727565; // 'true'
const MAX_CMAP_BFCHAR_BLOCK = 100;

interface TableRecord {
  offset: number;
  length: number;
}

export interface ParsedTrueTypeFont {
  readonly rawBytes: Uint8Array;
  readonly compressedBytes?: Uint8Array;
  readonly unitsPerEm: number;
  readonly bbox: readonly [number, number, number, number];
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  readonly italicAngle: number;
  readonly flags: number;
  getGlyphId(codePoint: number): number;
  hasGlyph(codePoint: number): boolean;
  getAdvanceWidth1000(glyphId: number): number;
  measureTextWidthMm(text: string, fontSizePt: number): number;
}

function readTag(view: DataView, offset: number): string {
  return String.fromCodePoint(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

function readTableDirectory(view: DataView): Map<string, TableRecord> {
  if (view.byteLength < 12) {
    throw new Error('Invalid TrueType font: file too short');
  }
  const scalerType = view.getUint32(0, false);
  if (scalerType !== TTF_SCALER_TYPE_1 && scalerType !== TTF_SCALER_TRUE) {
    throw new Error('Unsupported font format: expected TrueType (.ttf) sfnt header');
  }

  const numTables = view.getUint16(4, false);
  const directoryEnd = 12 + numTables * 16;
  if (directoryEnd > view.byteLength) {
    throw new Error('Invalid TrueType font: truncated table directory');
  }

  const tables = new Map<string, TableRecord>();
  for (let i = 0; i < numTables; i++) {
    const entryOffset = 12 + i * 16;
    const tag = readTag(view, entryOffset);
    const offset = view.getUint32(entryOffset + 8, false);
    const length = view.getUint32(entryOffset + 12, false);
    if (offset + length <= view.byteLength) {
      tables.set(tag, { offset, length });
    }
  }
  return tables;
}

function requireTable(tables: Map<string, TableRecord>, tag: string): TableRecord {
  const table = tables.get(tag);
  if (!table) {
    throw new Error(`Invalid TrueType font: missing required table "${tag}"`);
  }
  return table;
}

function parseCmapFormat12(view: DataView, subtableOffset: number): Map<number, number> {
  const numGroups = view.getUint32(subtableOffset + 12, false);
  const map = new Map<number, number>();
  let pos = subtableOffset + 16;

  for (let i = 0; i < numGroups && pos + 12 <= view.byteLength; i++) {
    const startChar = view.getUint32(pos, false);
    const endChar = view.getUint32(pos + 4, false);
    const startGlyph = view.getUint32(pos + 8, false);
    for (let cp = startChar; cp <= endChar; cp++) {
      map.set(cp, startGlyph + (cp - startChar));
    }
    pos += 12;
  }
  return map;
}

function resolveFormat4GlyphId(
  view: DataView,
  cp: number,
  startCode: number,
  idDelta: number,
  idRangeOffsetPos: number,
  idRangeOffset: number,
): number {
  if (idRangeOffset === 0) {
    return (cp + idDelta) & 0xffff;
  }
  const glyphIndexAddr = idRangeOffsetPos + idRangeOffset + (cp - startCode) * 2;
  if (glyphIndexAddr + 2 > view.byteLength) {
    return 0;
  }
  const rawGlyph = view.getUint16(glyphIndexAddr, false);
  return rawGlyph === 0 ? 0 : (rawGlyph + idDelta) & 0xffff;
}

function parseCmapFormat4(view: DataView, subtableOffset: number): Map<number, number> {
  const segCount = view.getUint16(subtableOffset + 6, false) / 2;
  const endCodeBase = subtableOffset + 14;
  const startCodeBase = endCodeBase + segCount * 2 + 2;
  const idDeltaBase = startCodeBase + segCount * 2;
  const idRangeOffsetBase = idDeltaBase + segCount * 2;
  const map = new Map<number, number>();

  for (let i = 0; i < segCount; i++) {
    const endCode = view.getUint16(endCodeBase + i * 2, false);
    const startCode = view.getUint16(startCodeBase + i * 2, false);
    if (startCode === 0xffff && endCode === 0xffff) break;

    const idDelta = view.getInt16(idDeltaBase + i * 2, false);
    const idRangeOffsetPos = idRangeOffsetBase + i * 2;
    const idRangeOffset = view.getUint16(idRangeOffsetPos, false);

    for (let cp = startCode; cp <= endCode; cp++) {
      const glyphId = resolveFormat4GlyphId(
        view,
        cp,
        startCode,
        idDelta,
        idRangeOffsetPos,
        idRangeOffset,
      );
      if (glyphId !== 0) {
        map.set(cp, glyphId);
      }
    }
  }
  return map;
}

function classifyUnicodeCmapFormat(
  platformId: number,
  encodingId: number,
  format: number,
): 'format12' | 'format4' | null {
  const isUnicodeFull =
    (platformId === 3 && encodingId === 10) || (platformId === 0 && encodingId === 4);
  if (format === 12 && isUnicodeFull) {
    return 'format12';
  }
  const isUnicodeBmp =
    (platformId === 3 && encodingId === 1) ||
    (platformId === 0 && (encodingId === 3 || encodingId === 0));
  if (format === 4 && isUnicodeBmp) {
    return 'format4';
  }
  return null;
}

function parseCmap(view: DataView, table: TableRecord): Map<number, number> {
  const numSubtables = view.getUint16(table.offset + 2, false);
  let format12Offset = -1;
  let format4Offset = -1;

  for (let i = 0; i < numSubtables; i++) {
    const recOffset = table.offset + 4 + i * 8;
    if (recOffset + 8 > view.byteLength) break;

    const platformId = view.getUint16(recOffset, false);
    const encodingId = view.getUint16(recOffset + 2, false);
    const subtableOffset = table.offset + view.getUint32(recOffset + 4, false);
    if (subtableOffset + 4 > view.byteLength) continue;

    const kind = classifyUnicodeCmapFormat(
      platformId,
      encodingId,
      view.getUint16(subtableOffset, false),
    );
    if (kind === 'format12' && format12Offset === -1) {
      format12Offset = subtableOffset;
    } else if (kind === 'format4' && format4Offset === -1) {
      format4Offset = subtableOffset;
    }
  }

  if (format12Offset !== -1) return parseCmapFormat12(view, format12Offset);
  if (format4Offset !== -1) return parseCmapFormat4(view, format4Offset);
  throw new Error('Invalid TrueType font: no Unicode cmap subtable (format 4 or 12) found');
}

function parseHmtxWidths1000(
  view: DataView,
  hmtx: TableRecord,
  numGlyphs: number,
  numberOfHMetrics: number,
  unitsPerEm: number,
): Uint16Array {
  const widths = new Uint16Array(numGlyphs);
  const metricCount = Math.min(numberOfHMetrics, numGlyphs);
  let lastWidth = 500;

  for (let i = 0; i < metricCount; i++) {
    const pos = hmtx.offset + i * 4;
    if (pos + 2 > view.byteLength) break;
    lastWidth = Math.round((view.getUint16(pos, false) * 1000) / unitsPerEm);
    widths[i] = lastWidth;
  }
  for (let i = metricCount; i < numGlyphs; i++) {
    widths[i] = lastWidth;
  }
  return widths;
}

/**
 * Parses a TrueType (`.ttf`) binary buffer into metrics, glyph widths, and Unicode cmap.
 */
export function parseTrueTypeFont(
  rawBytes: Uint8Array,
  compressedBytes?: Uint8Array,
): ParsedTrueTypeFont {
  const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
  const tables = readTableDirectory(view);

  const head = requireTable(tables, 'head');
  const hhea = requireTable(tables, 'hhea');
  const maxp = requireTable(tables, 'maxp');
  const hmtx = requireTable(tables, 'hmtx');
  const cmap = requireTable(tables, 'cmap');

  const unitsPerEm = view.getUint16(head.offset + 18, false) || 1000;
  const scale = (v: number): number => Math.round((v * 1000) / unitsPerEm);

  const bbox: readonly [number, number, number, number] = [
    scale(view.getInt16(head.offset + 36, false)),
    scale(view.getInt16(head.offset + 38, false)),
    scale(view.getInt16(head.offset + 40, false)),
    scale(view.getInt16(head.offset + 42, false)),
  ];

  const ascent = scale(view.getInt16(hhea.offset + 4, false));
  const descent = scale(view.getInt16(hhea.offset + 6, false));
  const numberOfHMetrics = view.getUint16(hhea.offset + 34, false);
  const numGlyphs = view.getUint16(maxp.offset + 4, false);

  const os2 = tables.get('OS/2');
  const os2Version = os2 && os2.length >= 2 ? view.getUint16(os2.offset, false) : 0;
  const capHeight =
    os2 && os2Version >= 2 && os2.length >= 90
      ? scale(view.getInt16(os2.offset + 88, false))
      : Math.round(ascent * 0.72);

  const post = tables.get('post');
  const italicAngle = post && post.length >= 8 ? view.getInt32(post.offset + 4, false) / 65536 : 0;
  const isFixedPitch =
    post && post.length >= 16 ? view.getUint32(post.offset + 12, false) !== 0 : false;
  // PDF FontDescriptor Flags: Nonsymbolic (32) + FixedPitch (1) + Italic (64)
  const flags = 32 | (isFixedPitch ? 1 : 0) | (italicAngle !== 0 ? 64 : 0);

  const widths = parseHmtxWidths1000(view, hmtx, numGlyphs, numberOfHMetrics, unitsPerEm);
  const unicodeToGlyph = parseCmap(view, cmap);

  const getGlyphId = (codePoint: number): number => unicodeToGlyph.get(codePoint) ?? 0;
  const hasGlyph = (codePoint: number): boolean => (unicodeToGlyph.get(codePoint) ?? 0) !== 0;
  const getAdvanceWidth1000 = (glyphId: number): number =>
    glyphId >= 0 && glyphId < widths.length ? widths[glyphId] : 500;

  return {
    rawBytes,
    compressedBytes,
    unitsPerEm,
    bbox,
    ascent,
    descent,
    capHeight,
    italicAngle,
    flags,
    getGlyphId,
    hasGlyph,
    getAdvanceWidth1000,
    measureTextWidthMm(text: string, fontSizePt: number): number {
      let totalUnits = 0;
      for (const ch of text) {
        const cp = ch.codePointAt(0) ?? 0;
        totalUnits += getAdvanceWidth1000(getGlyphId(cp));
      }
      return (totalUnits / 1000) * fontSizePt * PT_TO_MM;
    },
  };
}

/**
 * Compresses bytes using zlib RFC 1950 (`CompressionStream('deflate')`) for PDF `/FlateDecode`.
 * Returns `undefined` if the runtime lacks `CompressionStream`.
 */
export async function deflateForPdf(bytes: Uint8Array): Promise<Uint8Array | undefined> {
  if (typeof CompressionStream === 'undefined') {
    return undefined;
  }

  try {
    const stream = new CompressionStream('deflate');
    const writer = stream.writable.getWriter();
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    void writer.write(copy).then(() => writer.close());

    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }

    const result = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  } catch {
    return undefined;
  }
}

/**
 * Encodes Unicode text into big-endian 2-byte Glyph ID hex (`<0041...>`) for Identity-H Type0 fonts
 * and records every used `glyphId -> codePoint` pair for `/W` widths and `/ToUnicode` CMap emission.
 */
export function encodeTrueTypeGlyphHex(
  font: ParsedTrueTypeFont,
  text: string,
  usedGlyphs: Map<number, number>,
): string {
  let hex = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    const gid = font.getGlyphId(cp);
    if (!usedGlyphs.has(gid)) {
      usedGlyphs.set(gid, cp);
    }
    hex += (gid & 0xffff).toString(16).padStart(4, '0');
  }
  return `<${hex}>`;
}

function codePointToUtf16BeHex(cp: number): string {
  if (cp <= 0xffff) {
    return cp.toString(16).padStart(4, '0');
  }
  const adjusted = cp - 0x10000;
  const high = 0xd800 + (adjusted >> 10);
  const low = 0xdc00 + (adjusted & 0x3ff);
  return high.toString(16).padStart(4, '0') + low.toString(16).padStart(4, '0');
}

/**
 * Builds a spec-compliant PDF `/ToUnicode` CMap mapping used Glyph IDs back to UTF-16BE code points
 * so text selection, search, and copy-paste work across all PDF viewers and Unicode scripts.
 */
export function buildToUnicodeCMap(usedGlyphs: ReadonlyMap<number, number>): string {
  const entries = [...usedGlyphs.entries()].sort((a, b) => a[0] - b[0]);
  const lines = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
  ];

  for (let i = 0; i < entries.length; i += MAX_CMAP_BFCHAR_BLOCK) {
    const batch = entries.slice(i, i + MAX_CMAP_BFCHAR_BLOCK);
    lines.push(`${batch.length} beginbfchar`);
    for (const [gid, cp] of batch) {
      const gidHex = (gid & 0xffff).toString(16).padStart(4, '0');
      lines.push(`<${gidHex}> <${codePointToUtf16BeHex(cp)}>`);
    }
    lines.push('endbfchar');
  }

  lines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
  return lines.join('\n');
}

/**
 * Builds a compact PDF CIDFont `/W` width array grouping consecutive glyph IDs.
 */
export function buildCidWidthsArray(
  font: ParsedTrueTypeFont,
  usedGlyphs: ReadonlyMap<number, number>,
): string {
  const gids = [...usedGlyphs.keys()].sort((a, b) => a - b);
  if (gids.length === 0) return '[]';

  const parts: string[] = [];
  let runStart = gids[0];
  let runWidths: number[] = [font.getAdvanceWidth1000(runStart)];

  for (let i = 1; i < gids.length; i++) {
    const gid = gids[i];
    if (gid === runStart + runWidths.length) {
      runWidths.push(font.getAdvanceWidth1000(gid));
    } else {
      parts.push(`${runStart} [${runWidths.join(' ')}]`);
      runStart = gid;
      runWidths = [font.getAdvanceWidth1000(gid)];
    }
  }
  parts.push(`${runStart} [${runWidths.join(' ')}]`);
  return `[ ${parts.join(' ')} ]`;
}
