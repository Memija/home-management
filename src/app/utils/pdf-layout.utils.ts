import { parseSafeDate } from '../models/records.model';
import type { PdfWriter } from './pdf-document';
import {
  PDF_CAP_HEIGHT_RATIO,
  PDF_COLORS,
  PDF_MARGIN_X_MM,
  PDF_PT_TO_MM,
  PdfReportTheme,
  PdfRgb,
  PdfSummaryCard,
  drawPdfBox,
  fitPdfFontSize,
} from './pdf-theme.utils';
import { loadImageAsBase64 } from './pdf.utils';

export {
  PDF_COLORS,
  PDF_MARGIN_X_MM,
  PDF_REPORT_THEMES,
  createPdfCellTextColorResolver,
  drawPdfBox,
  fitPdfFontSize,
} from './pdf-theme.utils';
export type { PdfReportTheme, PdfRgb, PdfSummaryCard } from './pdf-theme.utils';

function renderUnitPillBadge(
  doc: PdfWriter,
  unitNote: string,
  rightX: number,
  themeColor: PdfRgb,
  softBg?: PdfRgb,
  borderTint?: PdfRgb,
): void {
  const pillFontPt = 7.6;
  const textWidth =
    typeof doc.measureTextWidth === 'function'
      ? doc.measureTextWidth(unitNote, pillFontPt, true)
      : unitNote.length * 1.6;
  const pillW = textWidth + 5.6;
  const pillH = 5.4;
  const pillX = rightX - pillW;
  const pillY = 14.8;

  if (typeof doc.setFillColor === 'function' && typeof doc.setDrawColor === 'function') {
    doc.setFillColor(...(softBg ?? PDF_COLORS.surfaceMuted));
    doc.setDrawColor(...(borderTint ?? PDF_COLORS.borderLight));
    doc.setLineWidth(0.2);
    drawPdfBox(doc, pillX, pillY, pillW, pillH, 2.5, 'FD');
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(pillFontPt);
  doc.setTextColor(...themeColor);
  const capH = pillFontPt * PDF_PT_TO_MM * PDF_CAP_HEIGHT_RATIO;
  doc.text(unitNote, pillX + pillW / 2, pillY + (pillH - capH) / 2 + capH, { align: 'center' });
}

/**
 * Renders the styled PDF report header (top accent bar, logo, brand name, title, generated date,
 * optional unit pill badge, and crisp divider line).
 * Returns the Y position below the header divider.
 */
export async function renderPdfReportHeader(
  doc: PdfWriter,
  options: {
    appName: string;
    title: string;
    generatedText: string;
    themeColor: PdfRgb;
    softBg?: PdfRgb;
    borderTint?: PdfRgb;
    unitNote?: string;
    logoPromise?: Promise<string>;
  },
): Promise<number> {
  const pageWidth = doc.internal.pageSize.width;
  const marginX = PDF_MARGIN_X_MM;

  if (typeof doc.setFillColor === 'function' && typeof doc.rect === 'function') {
    doc.setFillColor(...options.themeColor);
    doc.rect(0, 0, pageWidth, 2.6, 'F');
  }

  let hasLogo = false;
  try {
    const logoBase64 = await (options.logoPromise ?? loadImageAsBase64('/assets/logo-128.png'));
    doc.addImage(logoBase64, 'PNG', marginX, 7.5, 13, 13);
    hasLogo = true;
  } catch (error) {
    console.warn('Could not load logo for PDF:', error);
  }

  const titleStartX = hasLogo ? marginX + 16.5 : marginX;
  const rightX = pageWidth - marginX;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...options.themeColor);
  doc.text(options.appName, titleStartX, 12);

  doc.setFontSize(15.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...PDF_COLORS.inkDark);
  doc.text(options.title, titleStartX, 19.2);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...PDF_COLORS.inkSecondary);
  doc.text(options.generatedText, rightX, 12, { align: 'right' });

  if (options.unitNote) {
    renderUnitPillBadge(
      doc,
      options.unitNote,
      rightX,
      options.themeColor,
      options.softBg,
      options.borderTint,
    );
  }

  doc.setDrawColor(...PDF_COLORS.borderLight);
  doc.setLineWidth(0.25);
  doc.line(marginX, 24.5, rightX, 24.5);

  doc.setTextColor(...PDF_COLORS.inkDark);
  return 28.5;
}

/**
 * Renders a horizontal strip of executive KPI summary cards below the report header.
 * Returns the vertical cursor position (in mm) where subsequent content should start.
 */
export function renderPdfSummaryCards(
  doc: PdfWriter,
  cards: readonly PdfSummaryCard[],
  options: { startY: number; theme: PdfReportTheme; marginX?: number },
): number {
  if (cards.length === 0) {
    return options.startY;
  }

  const marginX = options.marginX ?? PDF_MARGIN_X_MM;
  const gapMm = 3.5;
  const cardHeightMm = 15.5;
  const cardRadiusMm = 1.8;
  const padLeftMm = 3.5;
  const padRightMm = 3;
  const totalWidth = doc.internal.pageSize.width - marginX * 2;
  const usableWidth = totalWidth - gapMm * (cards.length - 1);
  const totalWeight = cards.reduce((sum, c) => sum + (c.weight ?? 1), 0);

  let cursorX = marginX;
  const y = options.startY;

  for (const card of cards) {
    const cardW = (usableWidth * (card.weight ?? 1)) / totalWeight;
    const isHighlight = Boolean(card.highlight);

    doc.setFillColor(...(isHighlight ? options.theme.softBg : PDF_COLORS.surfaceMuted));
    doc.setDrawColor(...(isHighlight ? options.theme.borderTint : PDF_COLORS.borderLight));
    doc.setLineWidth(0.25);
    drawPdfBox(doc, cursorX, y, cardW, cardHeightMm, cardRadiusMm, 'FD');

    if (isHighlight) {
      doc.setFillColor(...options.theme.primary);
      drawPdfBox(doc, cursorX + 1.8, y + 2.6, 1.1, cardHeightMm - 5.2, 0.55, 'F');
    }

    const innerLeftX = cursorX + (isHighlight ? padLeftMm + 1.4 : padLeftMm);
    const maxTextW = Math.max(10, cardW - (innerLeftX - cursorX) - padRightMm);

    const labelSizePt = fitPdfFontSize(doc, card.label, maxTextW, 7.5, 6.5, false);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(labelSizePt);
    doc.setTextColor(...(isHighlight ? options.theme.darkAccent : PDF_COLORS.inkSecondary));
    doc.text(card.label, innerLeftX, y + 3.2 + labelSizePt * PDF_PT_TO_MM * PDF_CAP_HEIGHT_RATIO);

    const valueSizePt = fitPdfFontSize(doc, card.value, maxTextW, 10.5, 7.5, true);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(valueSizePt);
    doc.setTextColor(...(isHighlight ? options.theme.primary : PDF_COLORS.inkDark));
    doc.text(card.value, innerLeftX, y + 8.6 + valueSizePt * PDF_PT_TO_MM * PDF_CAP_HEIGHT_RATIO);

    cursorX += cardW + gapMm;
  }

  doc.setTextColor(...PDF_COLORS.inkDark);
  return y + cardHeightMm + 4.5;
}

/**
 * Renders a compact running header strip on continuation pages (pages 2..N).
 * Returns the vertical position where the repeated table header should begin.
 */
export function renderPdfContinuationHeader(
  doc: PdfWriter,
  options: {
    appName: string;
    title: string;
    rightText?: string;
    themeColor: PdfRgb;
    marginX?: number;
  },
): number {
  const marginX = options.marginX ?? PDF_MARGIN_X_MM;
  const pageWidth = doc.internal.pageSize.width;

  doc.setFillColor(...options.themeColor);
  if (typeof doc.rect === 'function') {
    doc.rect(0, 0, pageWidth, 1.6, 'F');
  }

  doc.setFillColor(...options.themeColor);
  drawPdfBox(doc, marginX, 6.9, 2.2, 2.2, 0.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...options.themeColor);
  doc.text(options.appName, marginX + 3.8, 8.9);

  const appNameWidth =
    typeof doc.measureTextWidth === 'function'
      ? doc.measureTextWidth(options.appName, 8.2, true)
      : 30;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...PDF_COLORS.inkSecondary);
  doc.text(`  ·  ${options.title}`, marginX + 3.8 + appNameWidth, 8.9);

  if (options.rightText) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...PDF_COLORS.inkMuted);
    doc.text(options.rightText, pageWidth - marginX, 8.9, { align: 'right' });
  }

  doc.setDrawColor(...PDF_COLORS.borderLight);
  doc.setLineWidth(0.2);
  doc.line(marginX, 12, pageWidth - marginX, 12);

  doc.setTextColor(...PDF_COLORS.inkDark);
  return 15.5;
}

/**
 * Renders clean page footers across all pages (hairline rule, optional left context, page counter).
 */
export function renderPdfPageNumbers(doc: PdfWriter, options?: { leftText?: string }): void {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const marginX = PDF_MARGIN_X_MM;
  const dividerY = pageHeight - 13;
  const textY = pageHeight - 8;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...PDF_COLORS.borderLight);
    doc.setLineWidth(0.2);
    doc.line(marginX, dividerY, pageWidth - marginX, dividerY);

    if (options?.leftText) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_COLORS.inkMuted);
      doc.text(options.leftText, marginX, textY);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...PDF_COLORS.inkSecondary);
      doc.text(`${i} / ${pageCount}`, pageWidth - marginX, textY, { align: 'right' });
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...PDF_COLORS.inkSecondary);
      doc.text(`${i} / ${pageCount}`, pageWidth / 2, textY, { align: 'center' });
    }
  }
}

/**
 * Draws an accented horizontal separator line across the table when the record year changes.
 */
export function drawHeatingYearSeparator(
  data: {
    section: string;
    row: { index: number };
    column: { index: number };
    doc: PdfWriter;
    cell: { y: number };
    isFirstOnPage?: boolean;
  },
  sortedRecords: { date: Date }[],
): void {
  if (
    data.section === 'body' &&
    data.row.index > 0 &&
    data.column.index === 0 &&
    !data.isFirstOnPage
  ) {
    const currentYear = parseSafeDate(sortedRecords[data.row.index].date).getFullYear();
    const prevYear = parseSafeDate(sortedRecords[data.row.index - 1].date).getFullYear();

    if (currentYear !== prevYear) {
      const doc = data.doc;
      doc.setDrawColor(194, 65, 12);
      doc.setLineWidth(0.45);
      doc.line(
        PDF_MARGIN_X_MM,
        data.cell.y,
        doc.internal.pageSize.width - PDF_MARGIN_X_MM,
        data.cell.y,
      );
    }
  }
}
