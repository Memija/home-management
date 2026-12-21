/**
 * Font metrics, WinAnsi + Central European PDF encoding, and PNG canvas decoding
 * for the zero-dependency PDF 1.4 writer.
 */

const PT_TO_MM = 25.4 / 72;

// Standard Helvetica (AFM) character widths in 1/1000 em units for ASCII 32..126
const HELVETICA_ASCII_WIDTHS: readonly number[] = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

// Custom PDF Differences mapping Central European (Bosnian/Serbian/Polish) characters
// onto unused/rare WinAnsi byte slots so Standard Helvetica renders them accurately.
interface CustomGlyphSlot {
  codePoint: number;
  byte: number;
  glyphName: string;
  baseAscii: string;
}

const CUSTOM_GLYPH_SLOTS: readonly CustomGlyphSlot[] = [
  { codePoint: 0x010c, byte: 0x81, glyphName: 'Ccaron', baseAscii: 'C' }, // Č
  { codePoint: 0x010d, byte: 0x8d, glyphName: 'ccaron', baseAscii: 'c' }, // č
  { codePoint: 0x0106, byte: 0x8f, glyphName: 'Cacute', baseAscii: 'C' }, // Ć
  { codePoint: 0x0107, byte: 0x90, glyphName: 'cacute', baseAscii: 'c' }, // ć
  { codePoint: 0x0110, byte: 0x9d, glyphName: 'Dcroat', baseAscii: 'D' }, // Đ
  { codePoint: 0x0111, byte: 0x82, glyphName: 'dcroat', baseAscii: 'd' }, // đ
  { codePoint: 0x0141, byte: 0x83, glyphName: 'Lslash', baseAscii: 'L' }, // Ł
  { codePoint: 0x0142, byte: 0x84, glyphName: 'lslash', baseAscii: 'l' }, // ł
  { codePoint: 0x0104, byte: 0x86, glyphName: 'Aogonek', baseAscii: 'A' }, // Ą
  { codePoint: 0x0105, byte: 0x87, glyphName: 'aogonek', baseAscii: 'a' }, // ą
  { codePoint: 0x0118, byte: 0x88, glyphName: 'Eogonek', baseAscii: 'E' }, // Ę
  { codePoint: 0x0119, byte: 0x8b, glyphName: 'eogonek', baseAscii: 'e' }, // ę
  { codePoint: 0x0143, byte: 0x9b, glyphName: 'Nacute', baseAscii: 'N' }, // Ń
  { codePoint: 0x0144, byte: 0x9f, glyphName: 'nacute', baseAscii: 'n' }, // ń
  { codePoint: 0x015a, byte: 0xa4, glyphName: 'Sacute', baseAscii: 'S' }, // Ś
  { codePoint: 0x015b, byte: 0xa6, glyphName: 'sacute', baseAscii: 's' }, // ś
  { codePoint: 0x0179, byte: 0xa8, glyphName: 'Zacute', baseAscii: 'Z' }, // Ź
  { codePoint: 0x017a, byte: 0xaa, glyphName: 'zacute', baseAscii: 'z' }, // ź
  { codePoint: 0x017b, byte: 0xac, glyphName: 'Zdotaccent', baseAscii: 'Z' }, // Ż
  { codePoint: 0x017c, byte: 0xaf, glyphName: 'zdotaccent', baseAscii: 'z' }, // ż
];

// Native WinAnsi codepoints outside 0xA0..0xFF
const WIN_ANSI_EXTRAS: ReadonlyMap<number, number> = new Map([
  [0x20ac, 0x80], // €
  [0x2026, 0x85], // …
  [0x2030, 0x89], // ‰
  [0x0160, 0x8a], // Š
  [0x0152, 0x8c], // Œ
  [0x017d, 0x8e], // Ž
  [0x2018, 0x91], // ‘
  [0x2019, 0x92], // ’
  [0x201c, 0x93], // “
  [0x201d, 0x94], // ”
  [0x2022, 0x95], // •
  [0x2013, 0x96], // –
  [0x2014, 0x97], // —
  [0x02dc, 0x98], // ˜
  [0x2122, 0x99], // ™
  [0x0161, 0x9a], // š
  [0x0153, 0x9c], // œ
  [0x017e, 0x9e], // ž
]);

const CUSTOM_BY_CODEPOINT = new Map<number, CustomGlyphSlot>(
  CUSTOM_GLYPH_SLOTS.map((slot) => [slot.codePoint, slot]),
);

const OVERRIDDEN_WINANSI_BYTES = new Set<number>(CUSTOM_GLYPH_SLOTS.map((slot) => slot.byte));

/**
 * Returns the PDF `/Encoding` dictionary for Standard Helvetica with Central European support.
 */
export function buildPdfFontEncodingDict(): string {
  const diffs = CUSTOM_GLYPH_SLOTS.map((s) => `${s.byte} /${s.glyphName}`).join(' ');
  return `<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [ ${diffs} ] >>`;
}

function appendEncodedPdfChar(ch: string, bytes: number[]): boolean {
  const cp = ch.codePointAt(0) ?? 0x3f;
  if (cp >= 0x20 && cp <= 0x7e) {
    bytes.push(cp);
    return false;
  }

  const mappedByte =
    CUSTOM_BY_CODEPOINT.get(cp)?.byte ??
    WIN_ANSI_EXTRAS.get(cp) ??
    (cp >= 0xa0 && cp <= 0xff && !OVERRIDDEN_WINANSI_BYTES.has(cp) ? cp : undefined);
  if (mappedByte !== undefined) {
    bytes.push(mappedByte);
    return true;
  }

  // Strip diacritics as last-resort ASCII fallback
  const fallback = ch.normalize('NFKD').replace(/[^\x20-\x7e]/g, '') || '?';
  for (let i = 0; i < fallback.length; i++) {
    bytes.push(fallback.codePointAt(i) ?? 0x3f);
  }
  return false;
}

function formatAsciiPdfLiteral(bytes: readonly number[]): string {
  let escaped = '';
  for (const b of bytes) {
    const char = String.fromCodePoint(b);
    escaped += char === '\\' || char === '(' || char === ')' ? `\\${char}` : char;
  }
  return `(${escaped})`;
}

/**
 * Encodes a string into a PDF string literal (`(...)` for pure ASCII, `<HEX>` when non-ASCII).
 */
export function encodePdfText(text: string): string {
  const bytes: number[] = [];
  let hasHighBytes = false;

  for (const ch of text) {
    if (appendEncodedPdfChar(ch, bytes)) {
      hasHighBytes = true;
    }
  }

  if (hasHighBytes) {
    return `<${bytes.map((b) => b.toString(16).padStart(2, '0')).join('')}>`;
  }

  return formatAsciiPdfLiteral(bytes);
}

/**
 * Estimates the rendered width of `text` in millimeters for Helvetica / Helvetica-Bold.
 */
export function measurePdfTextWidthMm(text: string, fontSizePt: number, isBold = false): number {
  let units = 0;
  for (const ch of text) {
    const custom = CUSTOM_BY_CODEPOINT.get(ch.codePointAt(0) ?? 0);
    const normalized = custom
      ? custom.baseAscii
      : ch.normalize('NFKD').replace(/[^\x20-\x7e]/g, '') || 'M';
    const cp = normalized.codePointAt(0) ?? 0;
    const w = cp >= 32 && cp <= 126 ? HELVETICA_ASCII_WIDTHS[cp - 32] : 556;
    units += w;
  }

  const boldFactor = isBold ? 1.04 : 1;
  return (units / 1000) * fontSizePt * boldFactor * PT_TO_MM;
}

export interface DecodedPdfImage {
  width: number;
  height: number;
  rgb: Uint8Array;
  alpha?: Uint8Array;
}

const decodedImageCache = new Map<string, DecodedPdfImage>();

export function registerDecodedImageForDataUrl(dataUrl: string, image: DecodedPdfImage): void {
  decodedImageCache.set(dataUrl, image);
}

export function getDecodedImageForDataUrl(dataUrl: string): DecodedPdfImage | undefined {
  return decodedImageCache.get(dataUrl);
}

/**
 * Extracts raw RGB (and optional alpha) pixel bytes from a canvas.
 * Returns null in non-browser or mocked environments without image decoding support.
 */
export function decodeImagePixelsFromCanvas(canvas: HTMLCanvasElement): DecodedPdfImage | null {
  const ctx = canvas.getContext?.('2d');
  if (!ctx || typeof ctx.getImageData !== 'function' || canvas.width <= 0 || canvas.height <= 0) {
    return null;
  }

  const { width, height } = canvas;
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const pixelCount = width * height;
  const rgb = new Uint8Array(pixelCount * 3);
  const alpha = new Uint8Array(pixelCount);
  let hasTransparency = false;

  for (let i = 0; i < pixelCount; i++) {
    rgb[i * 3] = rgba[i * 4];
    rgb[i * 3 + 1] = rgba[i * 4 + 1];
    rgb[i * 3 + 2] = rgba[i * 4 + 2];
    const a = rgba[i * 4 + 3];
    alpha[i] = a;
    if (a < 255) hasTransparency = true;
  }

  return hasTransparency ? { width, height, rgb, alpha } : { width, height, rgb };
}
