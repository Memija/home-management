import { describe, expect, it } from 'vitest';
import {
  DecodedPdfImage,
  buildPdfFontEncodingDict,
  decodeImagePixelsFromCanvas,
  encodePdfText,
  getDecodedImageForDataUrl,
  measurePdfTextWidthMm,
  registerDecodedImageForDataUrl,
} from './pdf-encoding';

describe('pdf-encoding', () => {
  describe('buildPdfFontEncodingDict', () => {
    it('should emit a WinAnsi base encoding dictionary with unique Central European Differences slots', () => {
      const dict = buildPdfFontEncodingDict();

      expect(dict).toContain('/Type /Encoding');
      expect(dict).toContain('/BaseEncoding /WinAnsiEncoding');
      expect(dict).toContain('/Differences [');
      expect(dict).toContain('129 /Ccaron');
      expect(dict).toContain('141 /ccaron');
      expect(dict).toContain('131 /Lslash');
      expect(dict).toContain('132 /lslash');
      expect(dict).toContain('175 /zdotaccent');

      // Every mapped byte slot in /Differences should be distinct
      const slotMatches = [...dict.matchAll(/(\d+)\s+\/\w+/g)].map((m) => Number(m[1]));
      expect(slotMatches).toHaveLength(20);
      expect(new Set(slotMatches).size).toBe(20);
    });
  });

  describe('encodePdfText', () => {
    it('should encode empty and pure ASCII strings as escaped PDF literal strings', () => {
      expect(encodePdfText('')).toBe('()');
      expect(encodePdfText('Simple 123')).toBe('(Simple 123)');
      expect(encodePdfText('Hello (World) \\ 100%')).toBe('(Hello \\(World\\) \\\\ 100%)');
    });

    it('should encode Central European custom glyphs as hex byte strings', () => {
      expect(encodePdfText('ČčĆćĐđ')).toBe('<818d8f909d82>');
      expect(encodePdfText('ŁłĄąĘęŃńŚśŹźŻż')).toBe('<83848687888b9b9fa4a6a8aaacaf>');
    });

    it('should encode WinAnsi extra characters outside 0xA0..0xFF as hex strings', () => {
      expect(encodePdfText('€…ŠŽšž–—')).toBe('<80858a8e9a9e9697>');
    });

    it('should encode native Latin-1 characters such as German umlauts and sharp s directly', () => {
      expect(encodePdfText('ÄäÖöÜüß')).toBe('<c4e4d6f6dcfcdf>');
    });

    it('should fall back via NFKD or ? for overridden WinAnsi slots and unsupported Unicode', () => {
      // 0xA4 (¤) is overridden by /Sacute so it must not emit byte 0xa4
      expect(encodePdfText('¤')).toBe('(?)');
      // 0xAA (ª) normalizes via NFKD to ASCII 'a'
      expect(encodePdfText('ª')).toBe('(a)');
      // Latin char outside WinAnsi (ā -> a via NFKD)
      expect(encodePdfText('ā')).toBe('(a)');
      // Non-Latin glyphs without ASCII decomposition fall back to '?'
      expect(encodePdfText('水')).toBe('(?)');
      // Control character below 0x20 falls back to '?'
      expect(encodePdfText('\t')).toBe('(?)');
    });
  });

  describe('measurePdfTextWidthMm', () => {
    it('should return 0 for empty text and scale linearly with font size', () => {
      expect(measurePdfTextWidthMm('', 10)).toBe(0);
      const w10 = measurePdfTextWidthMm('Water', 10, false);
      const w20 = measurePdfTextWidthMm('Water', 20, false);
      expect(w20).toBeCloseTo(w10 * 2, 6);
    });

    it('should apply the 1.04 bold factor and reflect proportional Helvetica glyph widths', () => {
      const regular = measurePdfTextWidthMm('Hello World', 12, false);
      const bold = measurePdfTextWidthMm('Hello World', 12, true);
      expect(bold).toBeCloseTo(regular * 1.04, 6);

      const narrow = measurePdfTextWidthMm('iiiii', 12, false);
      const wide = measurePdfTextWidthMm('WWWWW', 12, false);
      expect(wide).toBeGreaterThan(narrow);
    });

    it('should measure custom Central European glyphs using their base ASCII metrics and fallback gracefully for non-Latin glyphs', () => {
      expect(measurePdfTextWidthMm('ČćĐł', 10, false)).toBeCloseTo(
        measurePdfTextWidthMm('CcDl', 10, false),
        6,
      );
      expect(measurePdfTextWidthMm('水', 10, false)).toBeCloseTo(
        measurePdfTextWidthMm('M', 10, false),
        6,
      );
    });
  });

  describe('decoded image cache', () => {
    it('should return undefined for unknown data URLs and retrieve registered images', () => {
      const key = 'data:image/png;base64,pdf-encoding-spec-unique';
      expect(getDecodedImageForDataUrl(`${key}-missing`)).toBeUndefined();

      const img: DecodedPdfImage = {
        width: 1,
        height: 1,
        rgb: new Uint8Array([255, 128, 0]),
      };
      registerDecodedImageForDataUrl(key, img);
      expect(getDecodedImageForDataUrl(key)).toBe(img);
    });
  });

  describe('decodeImagePixelsFromCanvas', () => {
    it('should return null when canvas has no 2D context, no getImageData, or non-positive dimensions', () => {
      const noCtx = {
        width: 10,
        height: 10,
        getContext: () => null,
      } as unknown as HTMLCanvasElement;
      const noGetImageData = {
        width: 10,
        height: 10,
        getContext: () => ({}),
      } as unknown as HTMLCanvasElement;
      const zeroWidth = {
        width: 0,
        height: 10,
        getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray() }) }),
      } as unknown as HTMLCanvasElement;
      const zeroHeight = {
        width: 10,
        height: 0,
        getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray() }) }),
      } as unknown as HTMLCanvasElement;

      expect(decodeImagePixelsFromCanvas(noCtx)).toBeNull();
      expect(decodeImagePixelsFromCanvas(noGetImageData)).toBeNull();
      expect(decodeImagePixelsFromCanvas(zeroWidth)).toBeNull();
      expect(decodeImagePixelsFromCanvas(zeroHeight)).toBeNull();
    });

    it('should omit the alpha channel when all decoded pixels are fully opaque', () => {
      const opaqueCanvas = {
        width: 2,
        height: 1,
        getContext: () => ({
          getImageData: () => ({
            data: new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255]),
          }),
        }),
      } as unknown as HTMLCanvasElement;

      const decoded = decodeImagePixelsFromCanvas(opaqueCanvas);
      expect(decoded).not.toBeNull();
      expect(decoded!.width).toBe(2);
      expect(decoded!.height).toBe(1);
      expect([...decoded!.rgb]).toEqual([10, 20, 30, 40, 50, 60]);
      expect(decoded!.alpha).toBeUndefined();
    });

    it('should include the alpha mask when any pixel is semi-transparent or transparent', () => {
      const transparentCanvas = {
        width: 2,
        height: 1,
        getContext: () => ({
          getImageData: () => ({
            data: new Uint8ClampedArray([255, 0, 128, 255, 10, 20, 30, 128]),
          }),
        }),
      } as unknown as HTMLCanvasElement;

      const decoded = decodeImagePixelsFromCanvas(transparentCanvas);
      expect(decoded).not.toBeNull();
      expect([...decoded!.rgb]).toEqual([255, 0, 128, 10, 20, 30]);
      expect([...decoded!.alpha!]).toEqual([255, 128]);
    });
  });
});
