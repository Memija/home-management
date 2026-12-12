import { describe, expect, it, vi } from 'vitest';
import type { PdfWriter } from './pdf-document';
import {
  PDF_CAP_HEIGHT_RATIO,
  PDF_COLORS,
  PDF_MARGIN_X_MM,
  PDF_PT_TO_MM,
  PDF_REPORT_THEMES,
  createPdfCellTextColorResolver,
  drawPdfBox,
  fitPdfFontSize,
} from './pdf-theme.utils';

function createStubWriter(overrides: Partial<PdfWriter> = {}): {
  doc: PdfWriter;
  rect: ReturnType<typeof vi.fn>;
  roundedRect: ReturnType<typeof vi.fn>;
  measureTextWidth: ReturnType<typeof vi.fn>;
} {
  const rect = vi.fn();
  const roundedRect = vi.fn();
  const measureTextWidth = vi.fn(
    (content: string, fontSizePt = 10, isBold = false) =>
      content.length * fontSizePt * 0.22 * (isBold ? 1.05 : 1),
  );

  const doc = {
    internal: { pageSize: { width: 297, height: 210 } },
    addImage: vi.fn(),
    setFontSize: vi.fn(),
    setFont: vi.fn(),
    setTextColor: vi.fn(),
    setFillColor: vi.fn(),
    setDrawColor: vi.fn(),
    setLineWidth: vi.fn(),
    text: vi.fn(),
    rect,
    roundedRect,
    line: vi.fn(),
    addPage: vi.fn(),
    setPage: vi.fn(),
    getNumberOfPages: vi.fn().mockReturnValue(1),
    measureTextWidth,
    toBytes: vi.fn().mockReturnValue(new Uint8Array()),
    save: vi.fn(),
    ...overrides,
  } as unknown as PdfWriter;

  return { doc, rect, roundedRect, measureTextWidth };
}

describe('pdf-theme.utils', () => {
  describe('theme constants and palettes', () => {
    it('should expose valid RGB tuples for all utility themes and layout constants', () => {
      expect(PDF_MARGIN_X_MM).toBe(14);
      expect(PDF_PT_TO_MM).toBeCloseTo(25.4 / 72, 6);
      expect(PDF_CAP_HEIGHT_RATIO).toBe(0.72);

      for (const themeKey of ['water', 'heating', 'electricity'] as const) {
        const theme = PDF_REPORT_THEMES[themeKey];
        for (const tuple of [theme.primary, theme.darkAccent, theme.softBg, theme.borderTint]) {
          expect(tuple).toHaveLength(3);
          for (const channel of tuple) {
            expect(channel).toBeGreaterThanOrEqual(0);
            expect(channel).toBeLessThanOrEqual(255);
          }
        }
      }
    });
  });

  describe('fitPdfFontSize', () => {
    it('should return preferred font size when text already fits within maxWidthMm', () => {
      const { doc } = createStubWriter();
      expect(fitPdfFontSize(doc, 'Short', 60, 10.5, 7.5, true)).toBe(10.5);
    });

    it('should scale down font size in 0.5pt increments and clamp at minPt for long strings', () => {
      const { doc } = createStubWriter();

      const fitted = fitPdfFontSize(doc, 'Dec 21, 2021 – Mar 1, 2026', 45, 10.5, 7.5, true);
      expect(fitted).toBeLessThan(10.5);
      expect(fitted).toBeGreaterThanOrEqual(7.5);
      expect((fitted * 2) % 1).toBe(0);

      const clamped = fitPdfFontSize(
        doc,
        'Extremely Long Localized Metric String That Cannot Fit',
        15,
        10.5,
        7.5,
        true,
      );
      expect(clamped).toBe(7.5);
    });

    it('should return preferredPt for empty text, non-positive maxWidth, zero width, or missing measureTextWidth', () => {
      const { doc } = createStubWriter();
      expect(fitPdfFontSize(doc, '', 30, 10, 7, false)).toBe(10);
      expect(fitPdfFontSize(doc, 'Text', 0, 10, 7, false)).toBe(10);
      expect(fitPdfFontSize(doc, 'Text', -5, 10, 7, false)).toBe(10);

      const zeroWidthWriter = createStubWriter({ measureTextWidth: vi.fn().mockReturnValue(0) });
      expect(fitPdfFontSize(zeroWidthWriter.doc, 'Text', 5, 10, 7, false)).toBe(10);

      const noMeasureWriter = createStubWriter({
        measureTextWidth: undefined as unknown as PdfWriter['measureTextWidth'],
      });
      expect(fitPdfFontSize(noMeasureWriter.doc, 'Text', 5, 10, 7, false)).toBe(10);
    });
  });

  describe('drawPdfBox', () => {
    it('should invoke roundedRect when supported and radius is positive', () => {
      const { doc, roundedRect, rect } = createStubWriter();

      drawPdfBox(doc, 10, 20, 50, 15, 2, 'FD');

      expect(roundedRect).toHaveBeenCalledWith(10, 20, 50, 15, 2, 'FD');
      expect(rect).not.toHaveBeenCalled();
    });

    it('should fall back to rect when radius is zero or roundedRect is unavailable', () => {
      const { doc, roundedRect, rect } = createStubWriter();
      drawPdfBox(doc, 10, 20, 50, 15, 0, 'F');
      expect(rect).toHaveBeenCalledWith(10, 20, 50, 15, 'F');
      expect(roundedRect).not.toHaveBeenCalled();

      const plainWriter = createStubWriter({ roundedRect: undefined });
      drawPdfBox(plainWriter.doc, 5, 6, 30, 12, 2, 'S');
      expect(plainWriter.rect).toHaveBeenCalledWith(5, 6, 30, 12, 'S');
    });

    it('should be a safe no-op when neither roundedRect nor rect exists on the writer', () => {
      const minimalWriter = createStubWriter({
        roundedRect: undefined,
        rect: undefined as unknown as PdfWriter['rect'],
      });
      expect(() => drawPdfBox(minimalWriter.doc, 0, 0, 10, 10, 1, 'F')).not.toThrow();
    });
  });

  describe('createPdfCellTextColorResolver', () => {
    const resolver = createPdfCellTextColorResolver({
      theme: PDF_REPORT_THEMES.water,
      diffColIndex: 6,
      muteZeroColumns: new Set([1, 2, 3, 4]),
      zeroFormatted: '0.00',
      plusZeroFormatted: '+0.00',
    });

    it('should highlight only the diff column in footer rows and return null for headers', () => {
      expect(resolver('head', 0, 6, 'Difference')).toBeNull();
      expect(resolver('foot', 0, 0, 'Total Consumption (10)')).toBeNull();
      expect(resolver('foot', 0, 6, '+1,234.00')).toEqual(PDF_REPORT_THEMES.water.primary);
    });

    it('should resolve muted, negative, and positive semantic colors for body diff cells', () => {
      expect(resolver('body', 0, 6, '-')).toEqual(PDF_COLORS.inkMuted);
      expect(resolver('body', 1, 6, '+0.00')).toEqual(PDF_COLORS.inkMuted);
      expect(resolver('body', 2, 6, '-12.50')).toEqual(PDF_COLORS.diffNegative);
      expect(resolver('body', 3, 6, '+45.00')).toEqual(PDF_REPORT_THEMES.water.darkAccent);
    });

    it('should mute zero readings only in configured columns and leave other cells unstyled', () => {
      expect(resolver('body', 0, 1, '0.00')).toEqual(PDF_COLORS.inkMuted);
      expect(resolver('body', 0, 1, '12.00')).toBeNull();
      expect(resolver('body', 0, 5, '0.00')).toBeNull();
      expect(resolver('body', 0, 0, 'January 1, 2026')).toBeNull();
    });

    it('should support locale-formatted comma decimals (e.g. German)', () => {
      const deResolver = createPdfCellTextColorResolver({
        theme: PDF_REPORT_THEMES.heating,
        diffColIndex: 3,
        muteZeroColumns: new Set([1]),
        zeroFormatted: '0,00',
        plusZeroFormatted: '+0,00',
      });

      expect(deResolver('body', 0, 1, '0,00')).toEqual(PDF_COLORS.inkMuted);
      expect(deResolver('body', 1, 3, '+0,00')).toEqual(PDF_COLORS.inkMuted);
      expect(deResolver('body', 2, 3, '+12,50')).toEqual(PDF_REPORT_THEMES.heating.darkAccent);
    });
  });
});
