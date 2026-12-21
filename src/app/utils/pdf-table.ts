import { PdfWriter } from './pdf-document';
import {
  PdfTableOptions,
  computeTableColumnWidths,
  measureTableRow,
} from './pdf-table-layout.utils';
import {
  drawPdfTableEmptyRow,
  drawPdfTableFrame,
  drawPdfTableRow,
  resolvePdfTableConfig,
} from './pdf-table-renderer.utils';

export type {
  PdfTableCellHookData,
  PdfTableColumnStyle,
  PdfTableOptions,
} from './pdf-table-layout.utils';

const TOP_CONTINUATION_MARGIN_MM = 14;

/**
 * Renders a multi-page styled table into a `PdfWriter` instance.
 * Replaces `jspdf-autotable` with zero external dependencies.
 */
export function renderPdfTable(doc: PdfWriter, options: PdfTableOptions): void {
  const config = resolvePdfTableConfig(doc, options);
  const colWidths = computeTableColumnWidths({
    doc,
    head: options.head,
    body: options.body,
    foot: options.foot,
    fontSizePt: config.fontSizePt,
    headFontSizePt: config.headFontSizePt,
    paddingH: config.paddingH,
    columnStyles: options.columnStyles,
    availableWidthMm: doc.internal.pageSize.width - config.marginX * 2,
  });
  if (colWidths.length === 0) return;

  const totalWidthMm = colWidths.reduce((s, w) => s + w, 0);
  let cursorY = options.startY ?? 48;
  let segmentBodyStartY = cursorY;

  const drawHeaders = (): void => {
    for (let hi = 0; hi < options.head.length; hi++) {
      const cells = options.head[hi];
      const measured = measureTableRow({
        doc,
        section: 'head',
        cells,
        colWidths,
        fontSizePt: config.headFontSizePt,
        paddingV: config.headPaddingV,
        paddingH: config.paddingH,
        defaultFontStyle: config.headFontStyle,
        columnStyles: options.columnStyles,
      });
      cursorY += drawPdfTableRow({
        doc,
        config,
        options,
        colWidths,
        totalWidthMm,
        section: 'head',
        rowIndex: hi,
        cells,
        measured,
        y: cursorY,
        fontSizePt: config.headFontSizePt,
        fillRgb: config.headFill,
        defaultTextRgb: config.headText,
        defaultFontStyle: config.headFontStyle,
      });
    }
    segmentBodyStartY = cursorY;
  };

  const advanceToNextPage = (): void => {
    if (config.showOuterBorder) {
      drawPdfTableFrame(
        doc,
        config.marginX,
        segmentBodyStartY,
        cursorY,
        totalWidthMm,
        config.outerBorder,
      );
    }
    doc.addPage();
    cursorY = options.onNewPage
      ? options.onNewPage(doc, doc.getNumberOfPages())
      : TOP_CONTINUATION_MARGIN_MM;
    drawHeaders();
  };

  drawHeaders();

  if (options.body.length === 0 && options.emptyMessage) {
    cursorY += drawPdfTableEmptyRow(
      doc,
      config.marginX,
      cursorY,
      totalWidthMm,
      config.fontSizePt,
      options.emptyMessage,
    );
  }

  let isFirstBodyRowOnPage = true;
  for (let ri = 0; ri < options.body.length; ri++) {
    const cells = options.body[ri];
    const measured = measureTableRow({
      doc,
      section: 'body',
      cells,
      colWidths,
      fontSizePt: config.fontSizePt,
      paddingV: config.paddingV,
      paddingH: config.paddingH,
      defaultFontStyle: 'normal',
      columnStyles: options.columnStyles,
    });

    if (cursorY + measured.rowHeightMm > config.maxY) {
      advanceToNextPage();
      isFirstBodyRowOnPage = true;
    }

    cursorY += drawPdfTableRow({
      doc,
      config,
      options,
      colWidths,
      totalWidthMm,
      section: 'body',
      rowIndex: ri,
      cells,
      measured,
      y: cursorY,
      fontSizePt: config.fontSizePt,
      fillRgb: config.striped && ri % 2 === 1 ? config.stripeFill : null,
      defaultTextRgb: config.bodyText,
      defaultFontStyle: 'normal',
      isFirstOnPage: isFirstBodyRowOnPage,
    });
    isFirstBodyRowOnPage = false;
  }

  for (let fi = 0; fi < (options.foot?.length ?? 0); fi++) {
    const cells = options.foot![fi];
    const measured = measureTableRow({
      doc,
      section: 'foot',
      cells,
      colWidths,
      fontSizePt: config.fontSizePt,
      paddingV: config.footPaddingV,
      paddingH: config.paddingH,
      defaultFontStyle: config.footFontStyle,
      columnStyles: options.columnStyles,
    });

    if (cursorY + measured.rowHeightMm > config.maxY) {
      advanceToNextPage();
    }

    cursorY += drawPdfTableRow({
      doc,
      config,
      options,
      colWidths,
      totalWidthMm,
      section: 'foot',
      rowIndex: fi,
      cells,
      measured,
      y: cursorY,
      fontSizePt: config.fontSizePt,
      fillRgb: config.footFill,
      defaultTextRgb: config.footText,
      defaultFontStyle: config.footFontStyle,
      footTopBorderRgb: config.footBorder,
    });
  }

  if (config.showOuterBorder) {
    drawPdfTableFrame(
      doc,
      config.marginX,
      segmentBodyStartY,
      cursorY,
      totalWidthMm,
      config.outerBorder,
    );
  }
}
