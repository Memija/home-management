import { describe, expect, it, vi } from 'vitest';
import { PdfDocument, PdfWriter } from './pdf-document';
import { PdfTableCellHookData, renderPdfTable } from './pdf-table';

interface MockWriterBundle {
  doc: PdfWriter;
  setFontSize: ReturnType<typeof vi.fn>;
  setFont: ReturnType<typeof vi.fn>;
  setTextColor: ReturnType<typeof vi.fn>;
  setFillColor: ReturnType<typeof vi.fn>;
  setDrawColor: ReturnType<typeof vi.fn>;
  setLineWidth: ReturnType<typeof vi.fn>;
  text: ReturnType<typeof vi.fn>;
  rect: ReturnType<typeof vi.fn>;
  line: ReturnType<typeof vi.fn>;
  addPage: ReturnType<typeof vi.fn>;
  measureTextWidth: ReturnType<typeof vi.fn>;
}

function createMockPdfWriter(pageWidth = 297, pageHeight = 210): MockWriterBundle {
  const setFontSize = vi.fn();
  const setFont = vi.fn();
  const setTextColor = vi.fn();
  const setFillColor = vi.fn();
  const setDrawColor = vi.fn();
  const setLineWidth = vi.fn();
  const text = vi.fn();
  const rect = vi.fn();
  const line = vi.fn();
  const addPage = vi.fn();
  const measureTextWidth = vi.fn(
    (content: string, fontSizePt = 9, isBold = false) =>
      content.length * fontSizePt * 0.22 * (isBold ? 1.05 : 1),
  );

  const doc: PdfWriter = {
    internal: { pageSize: { width: pageWidth, height: pageHeight } },
    addImage: vi.fn(),
    setFontSize,
    setFont,
    setTextColor,
    setFillColor,
    setDrawColor,
    setLineWidth,
    text,
    rect,
    line,
    addPage,
    setPage: vi.fn(),
    getNumberOfPages: vi.fn().mockReturnValue(1),
    measureTextWidth,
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
    line,
    addPage,
    measureTextWidth,
  };
}

describe('renderPdfTable', () => {
  it('should do nothing when head and body contain no columns', () => {
    const mock = createMockPdfWriter();

    renderPdfTable(mock.doc, { head: [], body: [] });
    renderPdfTable(mock.doc, { head: [[]], body: [] });

    expect(mock.rect).not.toHaveBeenCalled();
    expect(mock.text).not.toHaveBeenCalled();
    expect(mock.line).not.toHaveBeenCalled();
    expect(mock.addPage).not.toHaveBeenCalled();
  });

  it('should apply default colors, font size, startY, and striped theme when options are omitted', () => {
    const mock = createMockPdfWriter();

    renderPdfTable(mock.doc, {
      head: [['Date', 'Total']],
      body: [
        ['2025-01-01', '10.00'],
        ['2025-01-02', '20.00'],
      ],
    });

    // Header fill uses default water blue [0, 92, 191] at default startY = 48
    expect(mock.setFillColor).toHaveBeenNthCalledWith(1, 0, 92, 191);
    expect(mock.rect).toHaveBeenNthCalledWith(1, 14, 48, 269, expect.any(Number), 'F');
    expect(mock.setTextColor).toHaveBeenCalledWith(255, 255, 255);
    expect(mock.setFont).toHaveBeenCalledWith('helvetica', 'bold');
    expect(mock.setFontSize).toHaveBeenCalledWith(8.5);

    // Odd body row (index 1) gets striped fill [248, 250, 252]; even row (index 0) does not
    expect(mock.setFillColor).toHaveBeenCalledTimes(2);
    expect(mock.setFillColor).toHaveBeenNthCalledWith(2, 248, 250, 252);
  });

  it('should support grayscale numeric headStyles colors and plain theme without striping', () => {
    const mock = createMockPdfWriter();

    renderPdfTable(mock.doc, {
      head: [['Col A', 'Col B']],
      body: [
        ['r0c0', 'r0c1'],
        ['r1c0', 'r1c1'],
        ['r2c0', 'r2c1'],
      ],
      theme: 'plain',
      headStyles: { fillColor: 200, textColor: 0, fontStyle: 'italic' },
      styles: { fontSize: 11, cellPadding: 4 },
    });

    // Only the header rectangle is filled; body rows are unstriped in plain theme
    expect(mock.setFillColor).toHaveBeenCalledTimes(1);
    expect(mock.setFillColor).toHaveBeenCalledWith(200, 200, 200);
    expect(mock.setTextColor).toHaveBeenCalledWith(0, 0, 0);
    expect(mock.setFont).toHaveBeenCalledWith('helvetica', 'italic');
    expect(mock.setFontSize).toHaveBeenCalledWith(11);
  });

  it('should draw light horizontal borders after body rows and a crisp outer frame', () => {
    const mock = createMockPdfWriter();

    renderPdfTable(mock.doc, {
      head: [['Date', 'Value']],
      body: [
        ['2025-01-01', '100'],
        ['2025-01-02', '200'],
      ],
    });

    expect(mock.setDrawColor).toHaveBeenCalledWith(226, 232, 240);
    expect(mock.setLineWidth).toHaveBeenCalledWith(0.15);
    expect(mock.setDrawColor).toHaveBeenCalledWith(203, 213, 225);
    expect(mock.setLineWidth).toHaveBeenCalledWith(0.22);
    // 2 horizontal row borders + 3 outer frame lines (left, right, bottom)
    expect(mock.line).toHaveBeenCalledTimes(5);
    expect(mock.line).toHaveBeenNthCalledWith(1, 14, expect.any(Number), 283, expect.any(Number));
  });

  it('should preserve fixed numeric column widths and scale remaining auto columns proportionally', () => {
    const mock = createMockPdfWriter(297, 210); // availableWidth = 269
    const headCells: PdfTableCellHookData[] = [];

    renderPdfTable(mock.doc, {
      head: [['Fixed', 'Auto A', 'Auto B']],
      body: [['x', 'short', 'much longer text value']],
      columnStyles: {
        0: { cellWidth: 50 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 'auto' },
      },
      willDrawCell: (data) => {
        if (data.section === 'head') headCells.push(data);
      },
    });

    expect(headCells).toHaveLength(3);
    expect(headCells[0].cell.width).toBe(50);
    expect(headCells[0].cell.x).toBe(14);
    expect(headCells[1].cell.x).toBe(64);
    expect(headCells[2].cell.width).toBeGreaterThan(headCells[1].cell.width);
    expect(headCells[0].cell.width + headCells[1].cell.width + headCells[2].cell.width).toBeCloseTo(
      269,
      5,
    );
  });

  it('should handle tables where every column has a fixed numeric width', () => {
    const mock = createMockPdfWriter();
    const widths: number[] = [];

    renderPdfTable(mock.doc, {
      head: [['A', 'B']],
      body: [['1', '2']],
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 60 },
      },
      willDrawCell: (data) => {
        if (data.section === 'head') widths.push(data.cell.width);
      },
    });

    expect(widths).toEqual([40, 60]);
    expect(mock.rect).toHaveBeenCalledWith(14, 48, 100, expect.any(Number), 'F');
  });

  it('should apply alignment on both header and body cells and fontStyle on body cells', () => {
    const mock = createMockPdfWriter();

    renderPdfTable(mock.doc, {
      head: [['Date', 'Center', 'Total']],
      body: [['2025-01-01', 'Mid', '42.00']],
      columnStyles: {
        0: { cellWidth: 60, halign: 'left' },
        '1': { cellWidth: 60, halign: 'center', fontStyle: 'bolditalic' },
        '2': { cellWidth: 60, halign: 'right', fontStyle: 'bold' },
      },
      styles: { cellPadding: 3 },
    });

    // Header cells inherit column halign so headers line up directly over values
    const headTextCalls = mock.text.mock.calls.slice(0, 3);
    expect(headTextCalls[0]).toEqual(['Date', 14 + 3, expect.any(Number), { align: 'left' }]);
    expect(headTextCalls[1]).toEqual(['Center', 74 + 30, expect.any(Number), { align: 'center' }]);
    expect(headTextCalls[2]).toEqual([
      'Total',
      134 + 60 - 3,
      expect.any(Number),
      { align: 'right' },
    ]);

    // Body text calls come after the 3 header cells
    const bodyTextCalls = mock.text.mock.calls.slice(3);
    expect(bodyTextCalls[0]).toEqual(['2025-01-01', 14 + 3, expect.any(Number), { align: 'left' }]);
    expect(bodyTextCalls[1]).toEqual(['Mid', 74 + 30, expect.any(Number), { align: 'center' }]);
    expect(bodyTextCalls[2]).toEqual([
      '42.00',
      134 + 60 - 3,
      expect.any(Number),
      { align: 'right' },
    ]);

    expect(mock.setFont).toHaveBeenCalledWith('helvetica', 'bolditalic');
    expect(mock.setFont).toHaveBeenCalledWith('helvetica', 'bold');
  });

  it('should wrap multi-word cell text within narrow columns and grow row height accordingly', () => {
    const mock = createMockPdfWriter();
    const rowHeights: number[] = [];

    renderPdfTable(mock.doc, {
      head: [['Description']],
      body: [['Short'], ['Alpha Beta Gamma Delta Epsilon Zeta Eta']],
      columnStyles: {
        0: { cellWidth: 25 },
      },
      styles: { fontSize: 10, cellPadding: 2 },
      willDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 0) {
          rowHeights.push(data.cell.height);
        }
      },
    });

    expect(rowHeights).toHaveLength(2);
    expect(rowHeights[1]).toBeGreaterThan(rowHeights[0]);
    // Wrapped lines should emit multiple doc.text calls for the long second row
    const drawnTexts = mock.text.mock.calls.map((call) => call[0] as string);
    expect(drawnTexts).toContain('Short');
    expect(drawnTexts.length).toBeGreaterThan(3);
  });

  it('should handle empty cells, unbreakable single words, and jagged row lengths safely', () => {
    const mock = createMockPdfWriter();

    renderPdfTable(mock.doc, {
      head: [['Col 1']],
      body: [['', 'ExtraColumnValue'], ['SuperLongUnbreakableTokenWithoutAnySpaces']],
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 40 },
      },
    });

    const drawnTexts = mock.text.mock.calls.map((call) => call[0] as string);
    expect(drawnTexts).toContain('ExtraColumnValue');
    expect(drawnTexts).toContain('SuperLongUnbreakableTokenWithoutAnySpaces');
    expect(drawnTexts).toContain('');
  });

  it('should paginate onto new pages and repeat all header rows when rows exceed page height', () => {
    const mock = createMockPdfWriter(297, 100); // Small page height (maxY = 82) to force pagination
    const headDrawYs: number[] = [];

    renderPdfTable(mock.doc, {
      head: [['Date', 'Amount']],
      body: [
        ['Row 1', '10'],
        ['Row 2', '20'],
        ['Row 3', '30'],
        ['Row 4', '40'],
        ['Row 5', '50'],
      ],
      startY: 55,
      styles: { fontSize: 10, cellPadding: 4 },
      willDrawCell: (data) => {
        if (data.section === 'head' && data.column.index === 0) {
          headDrawYs.push(data.cell.y);
        }
      },
    });

    expect(mock.addPage).toHaveBeenCalledTimes(1);
    expect(headDrawYs).toEqual([55, 14]);
  });

  it('should pass accurate cell coordinates to willDrawCell and integrate cleanly with PdfDocument', () => {
    const doc = new PdfDocument('landscape');
    const hookCalls: PdfTableCellHookData[] = [];

    renderPdfTable(doc, {
      head: [['Date', 'Total']],
      body: [
        ['2024-12-31', '100.00'],
        ['2025-01-01', '120.00'],
      ],
      startY: 48,
      willDrawCell: (data) => {
        hookCalls.push(data);
        if (data.section === 'body' && data.row.index === 1 && data.column.index === 0) {
          data.doc.setDrawColor(150, 150, 150);
          data.doc.setLineWidth(0.5);
          data.doc.line(14, data.cell.y, data.doc.internal.pageSize.width - 14, data.cell.y);
        }
      },
    });

    // 1 header row * 2 cols + 2 body rows * 2 cols = 6 hook invocations
    expect(hookCalls).toHaveLength(6);
    expect(hookCalls[0]).toMatchObject({
      section: 'head',
      row: { index: 0 },
      column: { index: 0 },
    });
    expect(hookCalls[4]).toMatchObject({
      section: 'body',
      row: { index: 1 },
      column: { index: 0 },
    });
    expect(hookCalls[4].cell.y).toBeGreaterThan(hookCalls[2].cell.y);

    const bytes = doc.toBytes();
    expect(bytes.length).toBeGreaterThan(0);
  });

  it('should render summary footer rows, semantic cellTextColor, empty states, and custom onNewPage continuation Y', () => {
    const mock = createMockPdfWriter(297, 92);
    const onNewPage = vi.fn().mockReturnValue(18);
    const firstOnPageFlags: boolean[] = [];

    renderPdfTable(mock.doc, {
      head: [['Date', 'Diff']],
      body: [
        ['Row 1', '-'],
        ['Row 2', '+10.00'],
        ['Row 3', '+20.00'],
        ['Row 4', '+30.00'],
      ],
      foot: [['Total Consumption (4)', '+60.00']],
      startY: 50,
      styles: { fontSize: 9, cellPaddingV: 3, cellPaddingH: 3 },
      columnStyles: {
        0: { halign: 'left' },
        1: { halign: 'right' },
      },
      cellTextColor: (section, _r, col, value) => {
        if (section === 'body' && col === 1 && value === '-') return [148, 163, 184];
        if (section === 'foot' && col === 1) return [0, 92, 191];
        return null;
      },
      onNewPage,
      willDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 0) {
          firstOnPageFlags.push(Boolean(data.isFirstOnPage));
        }
      },
    });

    expect(onNewPage).toHaveBeenCalled();
    expect(firstOnPageFlags[0]).toBe(true);
    expect(firstOnPageFlags.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    expect(mock.setTextColor).toHaveBeenCalledWith(148, 163, 184);
    expect(mock.setTextColor).toHaveBeenCalledWith(0, 92, 191);
    const drawnTexts = mock.text.mock.calls.map((c) => c[0] as string);
    expect(drawnTexts).toContain('Total Consumption (4)');
    expect(drawnTexts).toContain('+60.00');

    // Verify centered empty state rendering
    const emptyMock = createMockPdfWriter();
    renderPdfTable(emptyMock.doc, {
      head: [['Date', 'Value']],
      body: [],
      emptyMessage: 'No records yet.',
    });
    expect(emptyMock.text).toHaveBeenCalledWith(
      'No records yet.',
      expect.any(Number),
      expect.any(Number),
      { align: 'center' },
    );
  });
});
