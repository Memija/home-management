import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  buildCidWidthsArray,
  buildToUnicodeCMap,
  deflateForPdf,
  encodeTrueTypeGlyphHex,
  parseTrueTypeFont,
} from './pdf-truetype';

function toUint8Array(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

const ROBOTO_REGULAR_BYTES = toUint8Array(
  fs.readFileSync('public/assets/fonts/roboto-regular.ttf'),
);
const ROBOTO_BOLD_BYTES = toUint8Array(fs.readFileSync('public/assets/fonts/roboto-bold.ttf'));

/**
 * Builds a minimal valid TrueType binary containing a Format 12 cmap subtable
 * to test astral-plane (U+10000+) glyph lookups and surrogate-pair ToUnicode CMaps.
 */
function buildSyntheticFormat12Ttf(): Uint8Array {
  const tables: { tag: string; data: Uint8Array }[] = [];

  const head = new Uint8Array(54);
  const headV = new DataView(head.buffer);
  headV.setUint16(18, 1000, false); // unitsPerEm
  headV.setInt16(36, -100, false); // xMin
  headV.setInt16(38, -200, false); // yMin
  headV.setInt16(40, 1000, false); // xMax
  headV.setInt16(42, 900, false); // yMax
  tables.push({ tag: 'head', data: head });

  const hhea = new Uint8Array(36);
  const hheaV = new DataView(hhea.buffer);
  hheaV.setInt16(4, 800, false); // ascent
  hheaV.setInt16(6, -200, false); // descent
  hheaV.setUint16(34, 3, false); // numberOfHMetrics
  tables.push({ tag: 'hhea', data: hhea });

  const maxp = new Uint8Array(6);
  new DataView(maxp.buffer).setUint16(4, 4, false); // numGlyphs = 4 (> numberOfHMetrics)
  tables.push({ tag: 'maxp', data: maxp });

  const hmtx = new Uint8Array(12);
  const hmtxV = new DataView(hmtx.buffer);
  hmtxV.setUint16(0, 500, false); // gid 0
  hmtxV.setUint16(4, 600, false); // gid 1 ('A')
  hmtxV.setUint16(8, 900, false); // gid 2 (U+1F4A7 droplet) & gid 3 (inherited)
  tables.push({ tag: 'hmtx', data: hmtx });

  const post = new Uint8Array(16);
  const postV = new DataView(post.buffer);
  postV.setInt32(4, -12 * 65536, false); // italicAngle = -12
  postV.setUint32(12, 1, false); // isFixedPitch = true
  tables.push({ tag: 'post', data: post });

  // cmap with 1 Format 12 subtable (platform 3, encoding 10)
  const cmap = new Uint8Array(12 + 16 + 2 * 12);
  const cmapV = new DataView(cmap.buffer);
  cmapV.setUint16(2, 1, false); // numSubtables
  cmapV.setUint16(4, 3, false); // platformID = 3
  cmapV.setUint16(6, 10, false); // encodingID = 10
  cmapV.setUint32(8, 12, false); // subtable offset
  cmapV.setUint16(12, 12, false); // format = 12
  cmapV.setUint32(24, 2, false); // numGroups = 2
  // Group 1: 'A' (0x41) -> gid 1
  cmapV.setUint32(28, 0x41, false);
  cmapV.setUint32(32, 0x41, false);
  cmapV.setUint32(36, 1, false);
  // Group 2: U+1F4A7..U+1F4A8 -> gid 2..3
  cmapV.setUint32(40, 0x1f4a7, false);
  cmapV.setUint32(44, 0x1f4a8, false);
  cmapV.setUint32(48, 2, false);
  tables.push({ tag: 'cmap', data: cmap });

  const headerSize = 12 + tables.length * 16;
  const totalSize = headerSize + tables.reduce((s, t) => s + t.data.length, 0);
  const out = new Uint8Array(totalSize);
  const outV = new DataView(out.buffer);
  outV.setUint32(0, 0x00010000, false);
  outV.setUint16(4, tables.length, false);

  let dataOffset = headerSize;
  tables.forEach((t, idx) => {
    const rec = 12 + idx * 16;
    for (let i = 0; i < 4; i++) out[rec + i] = t.tag.charCodeAt(i);
    outV.setUint32(rec + 8, dataOffset, false);
    outV.setUint32(rec + 12, t.data.length, false);
    out.set(t.data, dataOffset);
    dataOffset += t.data.length;
  });

  return out;
}

describe('pdf-truetype', () => {
  it('should parse shipped Roboto Regular & Bold TTF fonts with full Serbian Cyrillic, Polish, Bosnian, German, and Greek glyph coverage', () => {
    const regular = parseTrueTypeFont(ROBOTO_REGULAR_BYTES);
    const bold = parseTrueTypeFont(ROBOTO_BOLD_BYTES);

    expect(regular.unitsPerEm).toBe(2048);
    expect(regular.ascent).toBeGreaterThan(700);
    expect(regular.descent).toBeLessThan(0);
    expect(regular.capHeight).toBeGreaterThan(500);
    expect(regular.flags).toBe(32);

    const multilingualSamples = [
      'Water Consumption 2026', // English
      'Wärmezähler Straße Öl', // German
      'Potrošnja vode ČčĆćĐđŠšŽž', // Bosnian
      'Праћење Потрошње Воде ЂђЈјЉљЊњЋћЏџ', // Serbian Cyrillic
      'Zużycie wody ĄąĆćĘęŁłŃńÓóŚśŹźŻż', // Polish
      'Κατανάλωση νερού', // Greek
      'Tiêu thụ nước Việt Nam', // Vietnamese
    ];

    for (const font of [regular, bold]) {
      for (const sample of multilingualSamples) {
        for (const ch of sample) {
          const cp = ch.codePointAt(0)!;
          expect(font.hasGlyph(cp), `Missing glyph "${ch}" (U+${cp.toString(16)})`).toBe(true);
        }
        expect(font.measureTextWidthMm(sample, 10)).toBeGreaterThan(0);
      }
    }
  });

  it('should parse Format 12 cmaps including astral Unicode code points and inherited hmtx widths', () => {
    const font = parseTrueTypeFont(buildSyntheticFormat12Ttf());

    expect(font.italicAngle).toBe(-12);
    expect(font.flags).toBe(32 | 1 | 64);
    expect(font.getGlyphId(0x41)).toBe(1);
    expect(font.getGlyphId(0x1f4a7)).toBe(2);
    expect(font.getGlyphId(0x1f4a8)).toBe(3);
    expect(font.getAdvanceWidth1000(1)).toBe(600);
    expect(font.getAdvanceWidth1000(2)).toBe(900);
    // Glyph 3 inherits last advance width from hmtx
    expect(font.getAdvanceWidth1000(3)).toBe(900);
    // Out-of-bounds glyph falls back to 500
    expect(font.getAdvanceWidth1000(999)).toBe(500);

    const used = new Map<number, number>();
    const hex = encodeTrueTypeGlyphHex(font, 'A💧', used);
    expect(hex).toBe('<00010002>');

    const cmap = buildToUnicodeCMap(used);
    expect(cmap).toContain('<0001> <0041>');
    // U+1F4A7 encodes as UTF-16BE surrogate pair D83D DCA7
    expect(cmap).toContain('<0002> <d83ddca7>');
  });

  it('should group consecutive glyph IDs into compact PDF /W width arrays and chunk ToUnicode blocks', () => {
    const regular = parseTrueTypeFont(ROBOTO_REGULAR_BYTES);
    const used = new Map<number, number>();
    encodeTrueTypeGlyphHex(regular, 'Праћење', used);

    const widths = buildCidWidthsArray(regular, used);
    expect(widths.startsWith('[ ')).toBe(true);
    expect(widths.endsWith(' ]')).toBe(true);
    expect(buildCidWidthsArray(regular, new Map())).toBe('[]');

    // Verify > 100 entries split into multiple beginbfchar blocks per PDF spec
    const many = new Map<number, number>();
    for (let i = 1; i <= 125; i++) {
      many.set(i, 0x0400 + i);
    }
    const bigCmap = buildToUnicodeCMap(many);
    expect(bigCmap).toContain('100 beginbfchar');
    expect(bigCmap).toContain('25 beginbfchar');
  });

  it('should compress font bytes into valid zlib RFC 1950 FlateDecode format and handle missing CompressionStream', async () => {
    const raw = ROBOTO_REGULAR_BYTES;
    const compressed = await deflateForPdf(raw);
    expect(compressed).toBeDefined();
    expect(compressed!.length).toBeLessThan(raw.length * 0.65);
    // RFC 1950 zlib header CMF byte (deflate = 0x78)
    expect(compressed![0]).toBe(0x78);

    const orig = globalThis.CompressionStream;
    vi.stubGlobal('CompressionStream', undefined);
    expect(await deflateForPdf(new Uint8Array([1, 2, 3]))).toBeUndefined();
    vi.stubGlobal('CompressionStream', orig);
  });

  it('should parse Format 4 BMP cmaps with both idDelta and idRangeOffset glyph arrays', () => {
    const tables: { tag: string; data: Uint8Array }[] = [];

    const head = new Uint8Array(54);
    new DataView(head.buffer).setUint16(18, 1000, false);
    tables.push({ tag: 'head', data: head });

    const hhea = new Uint8Array(36);
    const hheaV = new DataView(hhea.buffer);
    hheaV.setInt16(4, 800, false);
    hheaV.setInt16(6, -200, false);
    hheaV.setUint16(34, 4, false);
    tables.push({ tag: 'hhea', data: hhea });

    const maxp = new Uint8Array(6);
    new DataView(maxp.buffer).setUint16(4, 4, false);
    tables.push({ tag: 'maxp', data: maxp });

    const hmtx = new Uint8Array(16);
    const hmtxV = new DataView(hmtx.buffer);
    hmtxV.setUint16(0, 500, false);
    hmtxV.setUint16(4, 650, false);
    hmtxV.setUint16(8, 700, false);
    hmtxV.setUint16(12, 720, false);
    tables.push({ tag: 'hmtx', data: hmtx });

    // Format 4 cmap with 3 segments:
    // seg 0: 0x0410..0x0410 ('А') via idDelta (gid 1)
    // seg 1: 0x0411..0x0412 ('Б', 'В') via idRangeOffset glyphIdArray [2, 3]
    // seg 2: 0xFFFF sentinel
    const segCount = 3;
    const subtableLen = 14 + segCount * 2 + 2 + segCount * 6 + 4;
    const cmap = new Uint8Array(12 + subtableLen);
    const cv = new DataView(cmap.buffer);
    cv.setUint16(2, 1, false);
    cv.setUint16(4, 3, false); // platform 3
    cv.setUint16(6, 1, false); // encoding 1 (Unicode BMP)
    cv.setUint32(8, 12, false);
    cv.setUint16(12, 4, false); // format 4
    cv.setUint16(14, subtableLen, false);
    cv.setUint16(18, segCount * 2, false);
    // endCodes at 12 + 14 = 26
    cv.setUint16(26, 0x0410, false);
    cv.setUint16(28, 0x0412, false);
    cv.setUint16(30, 0xffff, false);
    // startCodes at 26 + 6 + 2 = 34
    cv.setUint16(34, 0x0410, false);
    cv.setUint16(36, 0x0411, false);
    cv.setUint16(38, 0xffff, false);
    // idDeltas at 34 + 6 = 40
    cv.setInt16(40, 1 - 0x0410, false);
    cv.setInt16(42, 0, false);
    cv.setInt16(44, 1, false);
    // idRangeOffsets at 40 + 6 = 46 (glyphIdArray starts at 52)
    cv.setUint16(46, 0, false);
    cv.setUint16(48, 4, false); // 48 + 4 = 52 -> glyphIdArray[0]
    cv.setUint16(50, 0, false);
    // glyphIdArray at 52
    cv.setUint16(52, 2, false);
    cv.setUint16(54, 3, false);
    tables.push({ tag: 'cmap', data: cmap });

    const headerSize = 12 + tables.length * 16;
    const out = new Uint8Array(headerSize + tables.reduce((s, t) => s + t.data.length, 0));
    const ov = new DataView(out.buffer);
    ov.setUint32(0, 0x74727565, false); // 'true' scaler tag
    ov.setUint16(4, tables.length, false);
    let dataOff = headerSize;
    tables.forEach((t, idx) => {
      const rec = 12 + idx * 16;
      for (let i = 0; i < 4; i++) out[rec + i] = t.tag.charCodeAt(i);
      ov.setUint32(rec + 8, dataOff, false);
      ov.setUint32(rec + 12, t.data.length, false);
      out.set(t.data, dataOff);
      dataOff += t.data.length;
    });

    const font = parseTrueTypeFont(out);
    expect(font.getGlyphId(0x0410)).toBe(1);
    expect(font.getGlyphId(0x0411)).toBe(2);
    expect(font.getGlyphId(0x0412)).toBe(3);
    expect(font.getAdvanceWidth1000(1)).toBe(650);
    expect(font.getAdvanceWidth1000(3)).toBe(720);
  });

  it('should reject malformed or unsupported font buffers with clear errors', () => {
    expect(() => parseTrueTypeFont(new Uint8Array([1, 2, 3]))).toThrow(/too short/i);
    expect(() => parseTrueTypeFont(new Uint8Array(20))).toThrow(/Unsupported font format/i);

    // Valid scaler type but truncated table directory
    const trunc = new Uint8Array(20);
    const tv = new DataView(trunc.buffer);
    tv.setUint32(0, 0x00010000, false);
    tv.setUint16(4, 10, false);
    expect(() => parseTrueTypeFont(trunc)).toThrow(/truncated table directory/i);

    // Valid directory with 0 tables -> missing head
    const empty = new Uint8Array(12);
    new DataView(empty.buffer).setUint32(0, 0x00010000, false);
    expect(() => parseTrueTypeFont(empty)).toThrow(/missing required table "head"/i);
  });
});
