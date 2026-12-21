import { PdfColorInput, PdfFontStyle, PdfTextAlign, PdfWriter } from './pdf-document';
import { PDF_PT_TO_MM, PdfRgb } from './pdf-theme.utils';

export type PdfTableSection = 'head' | 'body' | 'foot';

export interface PdfTableColumnStyle {
  cellWidth?: 'auto' | number;
  halign?: PdfTextAlign;
  fontStyle?: PdfFontStyle;
  fillColor?: PdfColorInput;
  textColor?: PdfColorInput;
}

export interface PdfTableCellHookData {
  section: PdfTableSection;
  row: { index: number };
  column: { index: number };
  doc: PdfWriter;
  cell: { x: number; y: number; width: number; height: number };
  isFirstOnPage?: boolean;
}

export interface PdfTableOptions {
  head: string[][];
  body: string[][];
  foot?: string[][];
  startY?: number;
  marginX?: number;
  bottomMargin?: number;
  theme?: 'striped' | 'plain';
  borderRadius?: number;
  showOuterBorder?: boolean;
  emptyMessage?: string;
  headStyles?: {
    fillColor?: PdfColorInput;
    textColor?: PdfColorInput;
    fontStyle?: PdfFontStyle;
    fontSize?: number;
    paddingV?: number;
  };
  footStyles?: {
    fillColor?: PdfColorInput;
    textColor?: PdfColorInput;
    borderColor?: PdfColorInput;
    fontStyle?: PdfFontStyle;
  };
  styles?: {
    fontSize?: number;
    cellPadding?: number;
    cellPaddingV?: number;
    cellPaddingH?: number;
    stripeFillColor?: PdfColorInput;
    borderColor?: PdfColorInput;
    outerBorderColor?: PdfColorInput;
    textColor?: PdfColorInput;
  };
  columnStyles?: Record<string | number, PdfTableColumnStyle>;
  cellTextColor?: (
    section: PdfTableSection,
    rowIndex: number,
    colIndex: number,
    value: string,
  ) => PdfColorInput | null | undefined;
  onNewPage?: (doc: PdfWriter, pageNumber: number) => number;
  willDrawCell?: (data: PdfTableCellHookData) => void;
}

export interface MeasuredTableRow {
  readonly wrappedCols: string[][];
  readonly rowHeightMm: number;
  readonly lineHeightMm: number;
}

const LINE_HEIGHT_RATIO = 1.28;

export function toPdfRgbTuple(color: PdfColorInput | undefined, fallback: PdfRgb): PdfRgb {
  if (Array.isArray(color)) return color;
  if (typeof color === 'number') return [color, color, color];
  return fallback;
}

export function getTableColumnStyle(
  columnStyles: PdfTableOptions['columnStyles'],
  colIdx: number,
): PdfTableColumnStyle | undefined {
  return columnStyles?.[colIdx] ?? columnStyles?.[String(colIdx)];
}

export function wrapTableText(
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

function measureSectionColumnWidth(
  doc: PdfWriter,
  rows: readonly string[][] | undefined,
  colIdx: number,
  fontSizePt: number,
  isBold: boolean,
  paddingH: number,
  currentMax: number,
): number {
  if (!rows) return currentMax;
  let maxWidth = currentMax;
  for (const row of rows) {
    const w = doc.measureTextWidth(row[colIdx] ?? '', fontSizePt, isBold) + paddingH * 2 + 2;
    if (w > maxWidth) maxWidth = w;
  }
  return maxWidth;
}

export interface ComputeTableColumnWidthsParams {
  readonly doc: PdfWriter;
  readonly head: string[][];
  readonly body: string[][];
  readonly foot: string[][] | undefined;
  readonly fontSizePt: number;
  readonly headFontSizePt: number;
  readonly paddingH: number;
  readonly columnStyles: PdfTableOptions['columnStyles'];
  readonly availableWidthMm: number;
}

export function computeTableColumnWidths(params: ComputeTableColumnWidthsParams): number[] {
  const {
    doc,
    head,
    body,
    foot,
    fontSizePt,
    headFontSizePt,
    paddingH,
    columnStyles,
    availableWidthMm,
  } = params;
  const colCount = Math.max(
    head[0]?.length ?? 0,
    body.reduce((max, row) => Math.max(max, row.length), 0),
    foot?.reduce((max, row) => Math.max(max, row.length), 0) ?? 0,
  );
  if (colCount === 0) return [];

  const baseWidth = paddingH * 2 + 8;
  const desired = new Array<number>(colCount).fill(baseWidth);
  const fixedMask = new Array<boolean>(colCount).fill(false);

  for (let c = 0; c < colCount; c++) {
    const style = getTableColumnStyle(columnStyles, c);
    if (typeof style?.cellWidth === 'number') {
      desired[c] = style.cellWidth;
      fixedMask[c] = true;
      continue;
    }

    const isColBold = style?.fontStyle === 'bold' || style?.fontStyle === 'bolditalic';
    let width = measureSectionColumnWidth(doc, head, c, headFontSizePt, true, paddingH, desired[c]);
    width = measureSectionColumnWidth(doc, body, c, fontSizePt, isColBold, paddingH, width);
    desired[c] = measureSectionColumnWidth(doc, foot, c, fontSizePt, true, paddingH, width);
  }

  const fixedSum = desired.reduce((s, w, i) => (fixedMask[i] ? s + w : s), 0);
  const autoSum = desired.reduce((s, w, i) => (fixedMask[i] ? s : s + w), 0);
  const remainingWidth = Math.max(20, availableWidthMm - fixedSum);

  if (autoSum <= 0) return desired;

  const scale = remainingWidth / autoSum;
  return desired.map((w, i) => (fixedMask[i] ? w : w * scale));
}

export function measureTableRow(params: {
  doc: PdfWriter;
  section: PdfTableSection;
  cells: string[];
  colWidths: number[];
  fontSizePt: number;
  paddingV: number;
  paddingH: number;
  defaultFontStyle: PdfFontStyle;
  columnStyles: PdfTableOptions['columnStyles'];
}): MeasuredTableRow {
  const {
    doc,
    section,
    cells,
    colWidths,
    fontSizePt,
    paddingV,
    paddingH,
    defaultFontStyle,
    columnStyles,
  } = params;

  const lineHeightMm = fontSizePt * PDF_PT_TO_MM * LINE_HEIGHT_RATIO;
  const wrappedCols = colWidths.map((colW, colIdx) => {
    const colStyle = section === 'body' ? getTableColumnStyle(columnStyles, colIdx) : undefined;
    const style = colStyle?.fontStyle ?? defaultFontStyle;
    const isBold = style === 'bold' || style === 'bolditalic';
    return wrapTableText(doc, cells[colIdx] ?? '', colW - paddingH * 2, fontSizePt, isBold);
  });

  const maxLines = wrappedCols.reduce((m, lines) => Math.max(m, lines.length), 1);
  return { wrappedCols, rowHeightMm: maxLines * lineHeightMm + paddingV * 2, lineHeightMm };
}
