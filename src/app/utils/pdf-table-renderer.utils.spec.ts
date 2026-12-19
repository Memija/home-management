import { describe, expect, it, vi } from 'vitest';
import type { PdfWriter } from './pdf-document';
import { PDF_COLORS, PDF_REPORT_THEMES } from './pdf-theme.utils';
import { measureTableRow } from './pdf-table-layout.utils';
import {
  drawPdfTableEmptyRow,
  drawPdfTableFrame,
  drawPdfTableRow,
  resolvePdfTableConfig,
} from './pdf-table-renderer.utils';

function createMockWriter(withRoundedRect = true) {
  const setFontSize = vi.fn();
  const setFont = vi.fn();
  const setTextColor = vi.fn();
  const setFillColor = vi.fn();
  const setDrawColor = vi.fn();
  const setLineWidth = vi.fn();
  const text = vi.fn();
  const rect = vi.fn();
  const roundedRect = withRoundedRect ? vi.fn() : undefined;
  const line = vi.fn();

  const doc: PdfWriter = {
    internal: { pageSize: { width: 297, height: 210 } },
    addImage: vi.fn(),
    setFontSize,
    setFont,
    setTextColor,
    setFillColor,
    setDrawColor,
    setLineWidth,
    text,
    rect,
    ...(roundedRect ? { roundedRect } : {}),
    line,
    addPage: vi.fn(),
    setPage: vi.fn(),
    getNumberOfPages: vi.fn().mockReturnValue(1),
    measureTextWidth: vi.fn((content: string, size = 9) => content.length * size * 0.2),
    toBytes: vi.fn().mockReturnValue(new Uint8Array()),
    save: vi.fn(),
  };

  return {
    doc,
    setFontSize,
    setFont,
    setTextColor,
    setFillColor,
    setDrawColor,
    setLineWidth,
    text,
    rect,
    roundedRect,
    line,
  };
}

describe('pdf-table-renderer.utils', () => {
  describe('resolvePdfTableConfig', () => {
    it('should resolve defaults when optional style properties are omitted', () => {
      const mock = createMockWriter();
      const config = resolvePdfTableConfig(mock.doc, { head: [['A']], body: [] });

      expect(config.fontSizePt).toBe(8.5);
      expect(config.headFontSizePt).toBe(8.5);
      expect(config.marginX).toBe(14);
      expect(config.maxY).toBe(192);
      expect(config.headFill).toEqual(PDF_REPORT_THEMES.water.primary);
      expect(config.striped).toBe(true);
      expect(config.showOuterBorder).toBe(true);
    });

    it('should respect custom theme, margins, colors, and font options', () => {
      const mock = createMockWriter();
      const config = resolvePdfTableConfig(mock.doc, {
        head: [['A']],
        body: [],
        marginX: 10,
        bottomMargin: 25,
        theme: 'plain',
        showOuterBorder: false,
        headStyles: { fillColor: [10, 20, 30], textColor: 0, fontSize: 10, fontStyle: 'italic' },
        styles: { fontSize: 9, cellPaddingV: 1.5, cellPaddingH: 4 },
      });

      expect(config.marginX).toBe(10);
      expect(config.maxY).toBe(185);
      expect(config.striped).toBe(false);
      expect(config.showOuterBorder).toBe(false);
      expect(config.headFill).toEqual([10, 20, 30]);
      expect(config.headText).toEqual([0, 0, 0]);
      expect(config.headFontSizePt).toBe(10);
      expect(config.paddingH).toBe(4);
    });
  });

  describe('drawPdfTableRow', () => {
    it('should draw rounded top corners for header row 0 when roundedRect is supported', () => {
      const mock = createMockWriter(true);
      const options = { head: [['Date', 'Total']], body: [] };
      const config = resolvePdfTableConfig(mock.doc, options);
      const colWidths = [100, 100];
      const measured = measureTableRow({
        doc: mock.doc,
        section: 'head',
        cells: ['Date', 'Total'],
        colWidths,
        fontSizePt: config.headFontSizePt,
        paddingV: config.headPaddingV,
        paddingH: config.paddingH,
        defaultFontStyle: 'bold',
        columnStyles: undefined,
      });

      drawPdfTableRow({
        doc: mock.doc,
        config,
        options,
        colWidths,
        totalWidthMm: 200,
        section: 'head',
        rowIndex: 0,
        cells: ['Date', 'Total'],
        measured,
        y: 48,
        fontSizePt: config.headFontSizePt,
        fillRgb: config.headFill,
        defaultTextRgb: config.headText,
        defaultFontStyle: 'bold',
      });

      expect(mock.roundedRect).toHaveBeenCalledWith(14, 48, 200, measured.rowHeightMm, 1.6, 'F', {
        tl: true,
        tr: true,
        br: false,
        bl: false,
      });
    });

    it('should apply column tint fill, column text color, cellTextColor override, and footer top rule', () => {
      const mock = createMockWriter(false);
      const options = {
        head: [['Date', 'Total', 'Diff']],
        body: [['Jan 1', '100', '+10']],
        columnStyles: {
          1: {
            halign: 'right' as const,
            fillColor: [240, 245, 255] as [number, number, number],
            textColor: [15, 23, 42] as [number, number, number],
          },
          2: { halign: 'right' as const },
        },
        cellTextColor: (section: 'head' | 'body' | 'foot', _r: number, col: number) =>
          section === 'body' && col === 2 ? ([0, 64, 133] as [number, number, number]) : null,
      };
      const config = resolvePdfTableConfig(mock.doc, options);
      const colWidths = [80, 60, 60];

      const bodyMeasured = measureTableRow({
        doc: mock.doc,
        section: 'body',
        cells: ['Jan 1', '100', '+10'],
        colWidths,
        fontSizePt: config.fontSizePt,
        paddingV: config.paddingV,
        paddingH: config.paddingH,
        defaultFontStyle: 'normal',
        columnStyles: options.columnStyles,
      });

      drawPdfTableRow({
        doc: mock.doc,
        config,
        options,
        colWidths,
        totalWidthMm: 200,
        section: 'body',
        rowIndex: 0,
        cells: ['Jan 1', '100', '+10'],
        measured: bodyMeasured,
        y: 60,
        fontSizePt: config.fontSizePt,
        fillRgb: null,
        defaultTextRgb: config.bodyText,
        defaultFontStyle: 'normal',
      });

      expect(mock.setFillColor).toHaveBeenCalledWith(240, 245, 255);
      expect(mock.rect).toHaveBeenCalledWith(94, 60, 60, bodyMeasured.rowHeightMm, 'F');
      expect(mock.setTextColor).toHaveBeenCalledWith(15, 23, 42);
      expect(mock.setTextColor).toHaveBeenCalledWith(0, 64, 133);

      // Footer row draws accented top border
      drawPdfTableRow({
        doc: mock.doc,
        config,
        options,
        colWidths,
        totalWidthMm: 200,
        section: 'foot',
        rowIndex: 0,
        cells: ['Total', '', '+10'],
        measured: bodyMeasured,
        y: 70,
        fontSizePt: config.fontSizePt,
        fillRgb: config.footFill,
        defaultTextRgb: config.footText,
        defaultFontStyle: 'bold',
        footTopBorderRgb: [194, 65, 12],
      });

      expect(mock.setDrawColor).toHaveBeenCalledWith(194, 65, 12);
      expect(mock.setLineWidth).toHaveBeenCalledWith(0.35);
    });
  });

  describe('drawPdfTableFrame & drawPdfTableEmptyRow', () => {
    it('should draw left, right, and bottom border lines only when segment height is positive', () => {
      const mock = createMockWriter();

      drawPdfTableFrame(mock.doc, 14, 60, 60, 200, PDF_COLORS.borderFrame);
      expect(mock.line).not.toHaveBeenCalled();

      drawPdfTableFrame(mock.doc, 14, 60, 120, 200, PDF_COLORS.borderFrame);
      expect(mock.line).toHaveBeenCalledTimes(3);
      expect(mock.line).toHaveBeenNthCalledWith(1, 14, 60, 14, 120);
      expect(mock.line).toHaveBeenNthCalledWith(2, 214, 60, 214, 120);
      expect(mock.line).toHaveBeenNthCalledWith(3, 14, 120, 214, 120);
    });

    it('should render centered empty state message and return 14mm row height', () => {
      const mock = createMockWriter();

      const height = drawPdfTableEmptyRow(mock.doc, 14, 56, 200, 8.5, 'No records yet.');

      expect(height).toBe(14);
      expect(mock.rect).toHaveBeenCalledWith(14, 56, 200, 14, 'F');
      expect(mock.text).toHaveBeenCalledWith('No records yet.', 114, expect.any(Number), {
        align: 'center',
      });
    });
  });
});
