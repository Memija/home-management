import { describe, expect, it } from 'vitest';
import { fmtPdfNumber, serializePdfDocument } from './pdf-serializer';
import { ParsedTrueTypeFont } from './pdf-truetype';

function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) {
    out += String.fromCharCode(byte);
  }
  return out;
}

function createStubFont(options?: { compressed?: boolean }): ParsedTrueTypeFont {
  const rawBytes = new Uint8Array([0, 1, 0, 0, 10, 20, 30, 40]);
  return {
    rawBytes,
    compressedBytes: options?.compressed ? new Uint8Array([0x78, 0x9c, 1, 2]) : undefined,
    unitsPerEm: 1000,
    bbox: [-100, -200, 900, 800],
    ascent: 800,
    descent: -200,
    capHeight: 700,
    italicAngle: 0,
    flags: 32,
    getGlyphId: () => 1,
    hasGlyph: () => true,
    getAdvanceWidth1000: () => 600,
    measureTextWidthMm: () => 10,
  };
}

describe('pdf-serializer', () => {
  it('should format integer and fractional PDF numbers without trailing zeroes', () => {
    expect(fmtPdfNumber(12)).toBe('12');
    expect(fmtPdfNumber(12.5)).toBe('12.5');
    expect(fmtPdfNumber(12.345)).toBe('12.35');
    expect(fmtPdfNumber(12.001)).toBe('12');
  });

  it('should serialize multi-page Standard 14 Helvetica documents with exact xref byte offsets', () => {
    const bytes = serializePdfDocument({
      pageWidthPt: 841.89,
      pageHeightPt: 595.28,
      pages: [['BT /F1 12 Tf (Page 1) Tj ET'], ['BT /F2 12 Tf (Page 2) Tj ET']],
      images: [],
      usedRegularGlyphs: new Map(),
      usedBoldGlyphs: new Map(),
    });
    const text = bytesToLatin1(bytes);

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text).toContain('/BaseFont /Helvetica');
    expect(text).toContain('/BaseFont /Helvetica-Bold');
    expect(text).toContain('(Page 1) Tj');
    expect(text).toContain('(Page 2) Tj');

    const startxrefMatch = /startxref\n(\d+)\n%%EOF/.exec(text);
    expect(startxrefMatch).not.toBeNull();
    const xrefOffset = Number(startxrefMatch![1]);
    expect(text.slice(xrefOffset, xrefOffset + 4)).toBe('xref');
  });

  it('should serialize uncompressed and FlateDecode TrueType fonts and omit unused bold fonts', () => {
    const regular = createStubFont({ compressed: false });
    const bold = createStubFont({ compressed: true });

    // Unused bold font is omitted when regular font is present
    const withoutBoldUse = bytesToLatin1(
      serializePdfDocument({
        pageWidthPt: 595.28,
        pageHeightPt: 841.89,
        pages: [['BT /F1 10 Tf <0001> Tj ET']],
        images: [],
        regularFont: regular,
        boldFont: bold,
        usedRegularGlyphs: new Map([[1, 0x041f]]),
        usedBoldGlyphs: new Map(),
      }),
    );
    expect(withoutBoldUse).toContain('/BaseFont /HomeMgmtUnicodeRegular');
    expect(withoutBoldUse).not.toContain('/BaseFont /HomeMgmtUnicodeBold');
    expect(withoutBoldUse).not.toContain('/Filter /FlateDecode');

    // When bold glyphs are used, compressed bold font is included with FlateDecode
    const withBoldUse = bytesToLatin1(
      serializePdfDocument({
        pageWidthPt: 595.28,
        pageHeightPt: 841.89,
        pages: [['BT /F2 10 Tf <0001> Tj ET']],
        images: [],
        regularFont: regular,
        boldFont: bold,
        usedRegularGlyphs: new Map([[1, 0x041f]]),
        usedBoldGlyphs: new Map([[1, 0x0410]]),
      }),
    );
    expect(withBoldUse).toContain('/BaseFont /HomeMgmtUnicodeRegular');
    expect(withBoldUse).toContain('/BaseFont /HomeMgmtUnicodeBold');
    expect(withBoldUse).toContain('/Filter /FlateDecode');
    expect(withBoldUse).toContain('/Length1 8');
  });

  it('should serialize opaque and alpha-masked Image XObjects cleanly', () => {
    const text = bytesToLatin1(
      serializePdfDocument({
        pageWidthPt: 595.28,
        pageHeightPt: 841.89,
        pages: [['/Im1 Do /Im2 Do']],
        images: [
          { name: 'Im1', image: { width: 1, height: 1, rgb: new Uint8Array([1, 2, 3]) } },
          {
            name: 'Im2',
            image: {
              width: 1,
              height: 1,
              rgb: new Uint8Array([4, 5, 6]),
              alpha: new Uint8Array([128]),
            },
          },
        ],
        usedRegularGlyphs: new Map(),
        usedBoldGlyphs: new Map(),
      }),
    );

    expect(text).toContain('/XObject << /Im1');
    expect(text).toContain('/Im2 ');
    expect(text).toContain('/ColorSpace /DeviceGray');
    expect(text).toContain('/SMask ');
  });
});
