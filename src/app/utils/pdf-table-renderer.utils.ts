import { PdfFontStyle, PdfTextAlign, PdfWriter } from './pdf-document';
import {
  PDF_CAP_HEIGHT_RATIO,
  PDF_COLORS,
  PDF_MARGIN_X_MM,
  PDF_PT_TO_MM,
  PDF_REPORT_THEMES,
  PdfRgb,
} from './pdf-theme.utils';
import {
  MeasuredTableRow,
  PdfTableCellHookData,
  PdfTableOptions,
  PdfTableSection,
  getTableColumnStyle,
  toPdfRgbTuple,
} from './pdf-table-layout.utils';

export interface ResolvedPdfTableConfig {
  readonly fontSizePt: number;
  readonly headFontSizePt: number;
  readonly paddingV: number;
  readonly paddingH: number;
  readonly headPaddingV: number;
  readonly footPaddingV: number;
  readonly marginX: number;
  readonly maxY: number;
  readonly borderRadius: number;
  readonly showOuterBorder: boolean;
  readonly headFill: PdfRgb;
  readonly headText: PdfRgb;
  readonly headFontStyle: PdfFontStyle;
  readonly bodyText: PdfRgb;
  readonly stripeFill: PdfRgb;
  readonly rowBorder: PdfRgb;
  readonly outerBorder: PdfRgb;
  readonly footFill: PdfRgb;
  readonly footText: PdfRgb;
  readonly footBorder: PdfRgb;
  readonly footFontStyle: PdfFontStyle;
  readonly striped: boolean;
}

export interface DrawPdfTableRowInput {
  readonly doc: PdfWriter;
  readonly config: ResolvedPdfTableConfig;
  readonly options: PdfTableOptions;
  readonly colWidths: number[];
  readonly totalWidthMm: number;
  readonly section: PdfTableSection;
  readonly rowIndex: number;
  readonly cells: string[];
  readonly measured: MeasuredTableRow;
  readonly y: number;
  readonly fontSizePt: number;
  readonly fillRgb: PdfRgb | null;
  readonly defaultTextRgb: PdfRgb;
  readonly defaultFontStyle: PdfFontStyle;
  readonly footTopBorderRgb?: PdfRgb;
  readonly isFirstOnPage?: boolean;
}

const DEFAULT_BOTTOM_MARGIN_MM = 18;
const DEFAULT_BORDER_RADIUS_MM = 1.6;
const DEFAULT_FOOT_FILL_RGB: PdfRgb = [241, 245, 249];

/**
 * Resolves defaults for all table typography, spacing, border, and color options.
 */
export function resolvePdfTableConfig(
  doc: PdfWriter,
  options: PdfTableOptions,
): ResolvedPdfTableConfig {
  const fontSizePt = options.styles?.fontSize ?? 8.5;
  const fallbackPadding = options.styles?.cellPadding ?? 2.4;
  const paddingV = options.styles?.cellPaddingV ?? fallbackPadding;
  const headFill = toPdfRgbTuple(options.headStyles?.fillColor, PDF_REPORT_THEMES.water.primary);

  return {
    fontSizePt,
    headFontSizePt: options.headStyles?.fontSize ?? fontSizePt,
    paddingV,
    paddingH: options.styles?.cellPaddingH ?? Math.max(fallbackPadding, 3),
    headPaddingV: options.headStyles?.paddingV ?? Math.max(paddingV + 0.6, 2.6),
    footPaddingV: Math.max(paddingV + 0.5, 2.5),
    marginX: options.marginX ?? PDF_MARGIN_X_MM,
    maxY: doc.internal.pageSize.height - (options.bottomMargin ?? DEFAULT_BOTTOM_MARGIN_MM),
    borderRadius: options.borderRadius ?? DEFAULT_BORDER_RADIUS_MM,
    showOuterBorder: options.showOuterBorder ?? true,
    headFill,
    headText: toPdfRgbTuple(options.headStyles?.textColor, PDF_COLORS.white),
    headFontStyle: options.headStyles?.fontStyle ?? 'bold',
    bodyText: toPdfRgbTuple(options.styles?.textColor, PDF_COLORS.inkBody),
    stripeFill: toPdfRgbTuple(options.styles?.stripeFillColor, PDF_COLORS.surfaceMuted),
    rowBorder: toPdfRgbTuple(options.styles?.borderColor, PDF_COLORS.borderLight),
    outerBorder: toPdfRgbTuple(options.styles?.outerBorderColor, PDF_COLORS.borderFrame),
    footFill: toPdfRgbTuple(options.footStyles?.fillColor, DEFAULT_FOOT_FILL_RGB),
    footText: toPdfRgbTuple(options.footStyles?.textColor, PDF_COLORS.inkDark),
    footBorder: toPdfRgbTuple(options.footStyles?.borderColor, headFill),
    footFontStyle: options.footStyles?.fontStyle ?? 'bold',
    striped: (options.theme ?? 'striped') === 'striped',
  };
}

function drawRowBackground(input: DrawPdfTableRowInput): void {
  const { doc, config, options, colWidths, totalWidthMm, section, rowIndex, measured, y, fillRgb } =
    input;
  const { marginX, borderRadius } = config;
  const { rowHeightMm } = measured;

  if (fillRgb) {
    doc.setFillColor(...fillRgb);
    if (section === 'head' && rowIndex === 0 && borderRadius > 0 && doc.roundedRect) {
      doc.roundedRect(marginX, y, totalWidthMm, rowHeightMm, borderRadius, 'F', {
        tl: true,
        tr: true,
        br: false,
        bl: false,
      });
    } else {
      doc.rect(marginX, y, totalWidthMm, rowHeightMm, 'F');
    }
  }

  if (section === 'body') {
    let tintX = marginX;
    for (let colIdx = 0; colIdx < colWidths.length; colIdx++) {
      const colStyle = getTableColumnStyle(options.columnStyles, colIdx);
      const colW = colWidths[colIdx];
      if (colStyle?.fillColor !== undefined) {
        doc.setFillColor(...toPdfRgbTuple(colStyle.fillColor, PDF_COLORS.surfaceMuted));
        doc.rect(tintX, y, colW, rowHeightMm, 'F');
      }
      tintX += colW;
    }
  }

  if (section === 'foot' && rowIndex === 0 && input.footTopBorderRgb) {
    doc.setDrawColor(...input.footTopBorderRgb);
    doc.setLineWidth(0.35);
    doc.line(marginX, y, marginX + totalWidthMm, y);
  }
}

function resolveCellTextRgb(
  input: DrawPdfTableRowInput,
  colIdx: number,
  colStyle: ReturnType<typeof getTableColumnStyle>,
): PdfRgb {
  const { options, section, rowIndex, cells, defaultTextRgb } = input;
  const overrideColor = options.cellTextColor?.(section, rowIndex, colIdx, cells[colIdx] ?? '');
  if (overrideColor !== null && overrideColor !== undefined) {
    return toPdfRgbTuple(overrideColor, defaultTextRgb);
  }
  if (section === 'body' && colStyle?.textColor !== undefined) {
    return toPdfRgbTuple(colStyle.textColor, defaultTextRgb);
  }
  return defaultTextRgb;
}

function resolveCellTextX(
  cursorX: number,
  colW: number,
  paddingH: number,
  align: PdfTextAlign,
): number {
  if (align === 'right') return cursorX + colW - paddingH;
  if (align === 'center') return cursorX + colW / 2;
  return cursorX + paddingH;
}

function drawPdfTableCell(
  input: DrawPdfTableRowInput,
  colIdx: number,
  cursorX: number,
  capHeightMm: number,
): void {
  const {
    doc,
    config,
    options,
    colWidths,
    section,
    rowIndex,
    measured,
    y,
    fontSizePt,
    defaultFontStyle,
    isFirstOnPage,
  } = input;
  const colW = colWidths[colIdx];
  const colStyle = getTableColumnStyle(options.columnStyles, colIdx);
  const fontStyle =
    section === 'body' ? (colStyle?.fontStyle ?? defaultFontStyle) : defaultFontStyle;
  const align: PdfTextAlign = colStyle?.halign ?? 'left';

  const hookData: PdfTableCellHookData = {
    section,
    row: { index: rowIndex },
    column: { index: colIdx },
    doc,
    cell: { x: cursorX, y, width: colW, height: measured.rowHeightMm },
    isFirstOnPage,
  };
  options.willDrawCell?.(hookData);

  doc.setFont('helvetica', fontStyle);
  doc.setFontSize(fontSizePt);
  doc.setTextColor(...resolveCellTextRgb(input, colIdx, colStyle));

  const lines = measured.wrappedCols[colIdx];
  const textX = resolveCellTextX(cursorX, colW, config.paddingH, align);
  const blockHeightMm = (lines.length - 1) * measured.lineHeightMm + capHeightMm;
  const firstBaselineY = y + (measured.rowHeightMm - blockHeightMm) / 2 + capHeightMm;
  for (let li = 0; li < lines.length; li++) {
    doc.text(lines[li], textX, firstBaselineY + li * measured.lineHeightMm, { align });
  }
}

/**
 * Draws a single measured table row (background, optional cell hook, aligned text, bottom rule).
 */
export function drawPdfTableRow(input: DrawPdfTableRowInput): number {
  const { doc, config, colWidths, totalWidthMm, section, measured, y, fontSizePt } = input;

  drawRowBackground(input);

  const capHeightMm = fontSizePt * PDF_PT_TO_MM * PDF_CAP_HEIGHT_RATIO;
  let cursorX = config.marginX;

  for (let colIdx = 0; colIdx < colWidths.length; colIdx++) {
    drawPdfTableCell(input, colIdx, cursorX, capHeightMm);
    cursorX += colWidths[colIdx];
  }

  if (section === 'body') {
    doc.setDrawColor(...config.rowBorder);
    doc.setLineWidth(0.15);
    doc.line(
      config.marginX,
      y + measured.rowHeightMm,
      config.marginX + totalWidthMm,
      y + measured.rowHeightMm,
    );
  }

  return measured.rowHeightMm;
}

/**
 * Draws left, right, and bottom outer borders enclosing a page's rendered table segment.
 */
export function drawPdfTableFrame(
  doc: PdfWriter,
  marginX: number,
  bodyStartY: number,
  bottomY: number,
  totalWidthMm: number,
  borderRgb: PdfRgb,
): void {
  if (bottomY <= bodyStartY) return;
  doc.setDrawColor(...borderRgb);
  doc.setLineWidth(0.22);
  doc.line(marginX, bodyStartY, marginX, bottomY);
  doc.line(marginX + totalWidthMm, bodyStartY, marginX + totalWidthMm, bottomY);
  doc.line(marginX, bottomY, marginX + totalWidthMm, bottomY);
}

/**
 * Renders a centered muted empty-state banner below the table header when body has no rows.
 */
export function drawPdfTableEmptyRow(
  doc: PdfWriter,
  marginX: number,
  cursorY: number,
  totalWidthMm: number,
  fontSizePt: number,
  message: string,
): number {
  const emptyRowHeight = 14;
  doc.setFillColor(...PDF_COLORS.surfaceMuted);
  doc.rect(marginX, cursorY, totalWidthMm, emptyRowHeight, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  doc.setTextColor(...PDF_COLORS.inkSecondary);
  const capH = fontSizePt * PDF_PT_TO_MM * PDF_CAP_HEIGHT_RATIO;
  doc.text(message, marginX + totalWidthMm / 2, cursorY + (emptyRowHeight - capH) / 2 + capH, {
    align: 'center',
  });
  return emptyRowHeight;
}
