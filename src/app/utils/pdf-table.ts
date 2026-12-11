import { PdfColorInput, PdfFontStyle, PdfTextAlign, PdfWriter } from './pdf-document';

export interface PdfTableColumnStyle {
  cellWidth?: 'auto' | number;
  halign?: PdfTextAlign;
  fontStyle?: PdfFontStyle;
}

export interface PdfTableCellHookData {
  section: 'head' | 'body';
  row: { index: number };
  column: { index: number };
  doc: PdfWriter;
  cell: { x: number; y: number; width: number; height: number };
}

export interface PdfTableOptions {
  head: string[][];
  body: string[][];
  startY?: number;
  theme?: 'striped' | 'plain';
  headStyles?: {
    fillColor?: PdfColorInput;
    textColor?: PdfColorInput;
    fontStyle?: PdfFontStyle;
  };
  styles?: {
    fontSize?: number;
    cellPadding?: number;
  };
  columnStyles?: Record<string | number, PdfTableColumnStyle>;
  willDrawCell?: (data: PdfTableCellHookData) => void;
}

const MARGIN_X_MM = 14;
const TOP_CONTINUATION_MARGIN_MM = 14;
const BOTTOM_MARGIN_MM = 18;
const PT_TO_MM = 25.4 / 72;
const LINE_HEIGHT_RATIO = 1.3;
const STRIPE_FILL_RGB: [number, number, number] = [245, 245, 245];
const ROW_BORDER_RGB: [number, number, number] = [226, 232, 240];

function toRgbTuple(
  color: PdfColorInput | undefined,
  fallback: [number, number, number],
): [number, number, number] {
  if (Array.isArray(color)) return color;
  if (typeof color === 'number') return [color, color, color];
  return fallback;
}

function getColumnStyle(
  columnStyles: PdfTableOptions['columnStyles'],
  colIdx: number,
): PdfTableColumnStyle | undefined {
  return columnStyles?.[colIdx] ?? columnStyles?.[String(colIdx)];
}

function wrapTextToWidth(
  doc: PdfWriter,
  text: string,
  maxWidthMm: number,
  fontSizePt: number,
  isBold: boolean,
): string[] {
  if (!text) return [''];
  if (maxWidthMm <= 0 || doc.measureTextWidth(text, fontSizePt, isBold) <= maxWidthMm) {
    return [text];
  }

  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (doc.measureTextWidth(candidate, fontSizePt, isBold) <= maxWidthMm || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function computeColumnWidths(
  doc: PdfWriter,
  head: string[][],
  body: string[][],
  fontSizePt: number,
  paddingMm: number,
  columnStyles: PdfTableOptions['columnStyles'],
  availableWidthMm: number,
): number[] {
  const colCount = Math.max(
    head[0]?.length ?? 0,
    body.reduce((max, row) => Math.max(max, row.length), 0),
  );
  if (colCount === 0) return [];

  const desired = new Array<number>(colCount).fill(paddingMm * 2 + 8);
  const fixedMask = new Array<boolean>(colCount).fill(false);

  for (let c = 0; c < colCount; c++) {
    const style = getColumnStyle(columnStyles, c);
    if (typeof style?.cellWidth === 'number') {
      desired[c] = style.cellWidth;
      fixedMask[c] = true;
      continue;
    }

    for (const row of head) {
      const w = doc.measureTextWidth(row[c] ?? '', fontSizePt, true) + paddingMm * 2 + 2;
      if (w > desired[c]) desired[c] = w;
    }
    const isColBold = style?.fontStyle === 'bold' || style?.fontStyle === 'bolditalic';
    for (const row of body) {
      const w = doc.measureTextWidth(row[c] ?? '', fontSizePt, isColBold) + paddingMm * 2 + 2;
      if (w > desired[c]) desired[c] = w;
    }
  }

  const fixedSum = desired.reduce((s, w, i) => (fixedMask[i] ? s + w : s), 0);
  const autoSum = desired.reduce((s, w, i) => (!fixedMask[i] ? s + w : s), 0);
  const remainingWidth = Math.max(20, availableWidthMm - fixedSum);

  if (autoSum <= 0) return desired;

  const scale = remainingWidth / autoSum;
  return desired.map((w, i) => (fixedMask[i] ? w : w * scale));
}

function drawTableRow(params: {
  doc: PdfWriter;
  section: 'head' | 'body';
  rowIndex: number;
  cells: string[];
  colWidths: number[];
  y: number;
  fontSizePt: number;
  paddingMm: number;
  fillRgb: [number, number, number] | null;
  defaultTextRgb: [number, number, number];
  defaultFontStyle: PdfFontStyle;
  columnStyles: PdfTableOptions['columnStyles'];
  willDrawCell?: (data: PdfTableCellHookData) => void;
}): number {
  const {
    doc,
    section,
    rowIndex,
    cells,
    colWidths,
    y,
    fontSizePt,
    paddingMm,
    fillRgb,
    defaultTextRgb,
    defaultFontStyle,
    columnStyles,
    willDrawCell,
  } = params;

  const lineHeightMm = fontSizePt * PT_TO_MM * LINE_HEIGHT_RATIO;
  const wrappedCols = colWidths.map((colW, colIdx) => {
    const colStyle = section === 'body' ? getColumnStyle(columnStyles, colIdx) : undefined;
    const style = colStyle?.fontStyle ?? defaultFontStyle;
    const isBold = style === 'bold' || style === 'bolditalic';
    return wrapTextToWidth(doc, cells[colIdx] ?? '', colW - paddingMm * 2, fontSizePt, isBold);
  });

  const maxLines = wrappedCols.reduce((m, lines) => Math.max(m, lines.length), 1);
  const rowHeightMm = maxLines * lineHeightMm + paddingMm * 2;
  const totalWidthMm = colWidths.reduce((s, w) => s + w, 0);

  if (fillRgb) {
    doc.setFillColor(...fillRgb);
    doc.rect(MARGIN_X_MM, y, totalWidthMm, rowHeightMm, 'F');
  }

  let cursorX = MARGIN_X_MM;
  for (let colIdx = 0; colIdx < colWidths.length; colIdx++) {
    const colW = colWidths[colIdx];
    const colStyle = section === 'body' ? getColumnStyle(columnStyles, colIdx) : undefined;
    const fontStyle = colStyle?.fontStyle ?? defaultFontStyle;
    const align: PdfTextAlign = colStyle?.halign ?? 'left';

    willDrawCell?.({
      section,
      row: { index: rowIndex },
      column: { index: colIdx },
      doc,
      cell: { x: cursorX, y, width: colW, height: rowHeightMm },
    });

    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSizePt);
    doc.setTextColor(...defaultTextRgb);

    const lines = wrappedCols[colIdx];
    const textX =
      align === 'right'
        ? cursorX + colW - paddingMm
        : align === 'center'
          ? cursorX + colW / 2
          : cursorX + paddingMm;

    const firstBaselineY = y + paddingMm + fontSizePt * PT_TO_MM * 0.85;
    for (let li = 0; li < lines.length; li++) {
      doc.text(lines[li], textX, firstBaselineY + li * lineHeightMm, { align });
    }

    cursorX += colW;
  }

  if (section === 'body') {
    doc.setDrawColor(...ROW_BORDER_RGB);
    doc.setLineWidth(0.1);
    doc.line(MARGIN_X_MM, y + rowHeightMm, MARGIN_X_MM + totalWidthMm, y + rowHeightMm);
  }

  return rowHeightMm;
}

/**
 * Renders a multi-page styled table into a `PdfWriter` instance.
 * Replaces `jspdf-autotable` with zero external dependencies.
 */
export function renderPdfTable(doc: PdfWriter, options: PdfTableOptions): void {
  const fontSizePt = options.styles?.fontSize ?? 9;
  const paddingMm = options.styles?.cellPadding ?? 3;
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const availableWidth = pageWidth - MARGIN_X_MM * 2;
  const maxY = pageHeight - BOTTOM_MARGIN_MM;

  const colWidths = computeColumnWidths(
    doc,
    options.head,
    options.body,
    fontSizePt,
    paddingMm,
    options.columnStyles,
    availableWidth,
  );
  if (colWidths.length === 0) return;

  const headFill = toRgbTuple(options.headStyles?.fillColor, [59, 130, 246]);
  const headText = toRgbTuple(options.headStyles?.textColor, [255, 255, 255]);
  const headFontStyle = options.headStyles?.fontStyle ?? 'bold';
  const striped = (options.theme ?? 'striped') === 'striped';

  let cursorY = options.startY ?? 48;

  const drawHeaders = (): void => {
    for (let hi = 0; hi < options.head.length; hi++) {
      cursorY += drawTableRow({
        doc,
        section: 'head',
        rowIndex: hi,
        cells: options.head[hi],
        colWidths,
        y: cursorY,
        fontSizePt,
        paddingMm,
        fillRgb: headFill,
        defaultTextRgb: headText,
        defaultFontStyle: headFontStyle,
        columnStyles: options.columnStyles,
        willDrawCell: options.willDrawCell,
      });
    }
  };

  drawHeaders();

  const estimatedRowMinHeight = fontSizePt * PT_TO_MM * LINE_HEIGHT_RATIO + paddingMm * 2;
  for (let ri = 0; ri < options.body.length; ri++) {
    if (cursorY + estimatedRowMinHeight > maxY) {
      doc.addPage();
      cursorY = TOP_CONTINUATION_MARGIN_MM;
      drawHeaders();
    }

    const rowFill = striped && ri % 2 === 1 ? STRIPE_FILL_RGB : null;
    cursorY += drawTableRow({
      doc,
      section: 'body',
      rowIndex: ri,
      cells: options.body[ri],
      colWidths,
      y: cursorY,
      fontSizePt,
      paddingMm,
      fillRgb: rowFill,
      defaultTextRgb: [30, 30, 30],
      defaultFontStyle: 'normal',
      columnStyles: options.columnStyles,
      willDrawCell: options.willDrawCell,
    });
  }
}
