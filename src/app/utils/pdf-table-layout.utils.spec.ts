import { describe, expect, it, vi } from 'vitest';
import type { PdfWriter } from './pdf-document';
import {
  computeTableColumnWidths,
  getTableColumnStyle,
  measureTableRow,
  toPdfRgbTuple,
  wrapTableText,
} from './pdf-table-layout.utils';

function createMeasureWriter(): PdfWriter {
  return {
    internal: { pageSize: { width: 297, height: 210 } },
    addImage: vi.fn(),
    setFontSize: vi.fn(),
    setFont: vi.fn(),
    setTextColor: vi.fn(),
    setFillColor: vi.fn(),
    setDrawColor: vi.fn(),
    setLineWidth: vi.fn(),
    text: vi.fn(),
    rect: vi.fn(),
    line: vi.fn(),
    addPage: vi.fn(),
    setPage: vi.fn(),
    getNumberOfPages: vi.fn().mockReturnValue(1),
    measureTextWidth: vi.fn(
      (content: string, fontSizePt = 9, isBold = false) =>
        content.length * fontSizePt * 0.22 * (isBold ? 1.05 : 1),
    ),
    toBytes: vi.fn().mockReturnValue(new Uint8Array()),
    save: vi.fn(),
  };
}

describe('pdf-table-layout.utils', () => {
  describe('toPdfRgbTuple', () => {
    it('should convert RGB tuples, grayscale numbers, and undefined to RGB tuples', () => {
      expect(toPdfRgbTuple([10, 20, 30], [0, 0, 0])).toEqual([10, 20, 30]);
      expect(toPdfRgbTuple(180, [0, 0, 0])).toEqual([180, 180, 180]);
      expect(toPdfRgbTuple(undefined, [1, 2, 3])).toEqual([1, 2, 3]);
    });
  });

  describe('getTableColumnStyle', () => {
    it('should look up styles by both numeric and string column keys', () => {
      const styles = {
        0: { halign: 'left' as const },
        '1': { halign: 'right' as const, fontStyle: 'bold' as const },
      };

      expect(getTableColumnStyle(styles, 0)).toEqual({ halign: 'left' });
      expect(getTableColumnStyle(styles, 1)).toEqual({ halign: 'right', fontStyle: 'bold' });
      expect(getTableColumnStyle(styles, 2)).toBeUndefined();
      expect(getTableColumnStyle(undefined, 0)).toBeUndefined();
    });
  });

  describe('wrapTableText', () => {
    it('should return single-line array for empty text, non-positive maxWidth, or fitting text', () => {
      const doc = createMeasureWriter();
      expect(wrapTableText(doc, '', 20, 9, false)).toEqual(['']);
      expect(wrapTableText(doc, 'Hello', 0, 9, false)).toEqual(['Hello']);
      expect(wrapTableText(doc, 'Hello', 50, 9, false)).toEqual(['Hello']);
    });

    it('should wrap multi-word text across lines and keep unbreakable tokens intact', () => {
      const doc = createMeasureWriter();
      const lines = wrapTableText(doc, 'Alpha Beta Gamma Delta', 20, 9, false);
      expect(lines.length).toBeGreaterThan(1);
      expect(lines.join(' ')).toBe('Alpha Beta Gamma Delta');

      expect(wrapTableText(doc, 'UnbreakableSuperLongToken', 10, 9, false)).toEqual([
        'UnbreakableSuperLongToken',
      ]);
    });
  });

  describe('computeTableColumnWidths', () => {
    it('should return empty array when no columns exist', () => {
      const doc = createMeasureWriter();
      expect(
        computeTableColumnWidths({
          doc,
          head: [],
          body: [],
          foot: undefined,
          fontSizePt: 9,
          headFontSizePt: 9,
          paddingH: 3,
          columnStyles: undefined,
          availableWidthMm: 269,
        }),
      ).toEqual([]);
    });

    it('should respect fixed widths, measure head/body/foot content, and scale auto columns to available width', () => {
      const doc = createMeasureWriter();
      const widths = computeTableColumnWidths({
        doc,
        head: [['Date', 'Value']],
        body: [['2026-01-01', '100.00']],
        foot: [['Total Consumption (120)', '+12,345.00']],
        fontSizePt: 8.5,
        headFontSizePt: 8.5,
        paddingH: 3,
        columnStyles: { 0: { cellWidth: 60 }, 1: { cellWidth: 'auto', fontStyle: 'bold' } },
        availableWidthMm: 200,
      });

      expect(widths).toEqual([60, 140]);
    });
  });

  describe('measureTableRow', () => {
    it('should grow rowHeightMm proportionally when cells wrap onto multiple lines', () => {
      const doc = createMeasureWriter();
      const singleLine = measureTableRow({
        doc,
        section: 'body',
        cells: ['Short'],
        colWidths: [40],
        fontSizePt: 9,
        paddingV: 2,
        paddingH: 3,
        defaultFontStyle: 'normal',
        columnStyles: undefined,
      });
      const multiLine = measureTableRow({
        doc,
        section: 'body',
        cells: ['Alpha Beta Gamma Delta Epsilon Zeta'],
        colWidths: [25],
        fontSizePt: 9,
        paddingV: 2,
        paddingH: 3,
        defaultFontStyle: 'normal',
        columnStyles: { 0: { fontStyle: 'bold' } },
      });

      expect(singleLine.wrappedCols[0]).toHaveLength(1);
      expect(multiLine.wrappedCols[0].length).toBeGreaterThan(1);
      expect(multiLine.rowHeightMm).toBeGreaterThan(singleLine.rowHeightMm);
    });
  });
});
