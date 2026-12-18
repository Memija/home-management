import { Injectable, inject } from '@angular/core';
import {
  ConsumptionRecord,
  ElectricityRecord,
  WaterMeterConfig,
  parseSafeDate,
} from '../models/records.model';
import { LanguageService } from './language.service';
import {
  buildPdfPeriodLabel,
  buildPdfSummaryCards,
  formatPdfNumber,
  formatSignedDiff,
  loadImageAsBase64,
} from '../utils/pdf.utils';
import {
  PDF_COLORS,
  createPdfCellTextColorResolver,
  renderPdfContinuationHeader,
  renderPdfPageNumbers,
  renderPdfReportHeader,
  renderPdfSummaryCards,
} from '../utils/pdf-layout.utils';
import {
  PdfReportFormatContext,
  PdfReportSpec,
  buildElectricityPdfReportSpec,
  buildHeatingPdfReportSpec,
  buildWaterPdfReportSpec,
} from '../utils/pdf-report-builders.utils';

interface PdfLibs {
  PdfDocument: (typeof import('../utils/pdf-document'))['PdfDocument'];
  renderPdfTable: (typeof import('../utils/pdf-table'))['renderPdfTable'];
  loadPdfFontPair?: (typeof import('../utils/pdf-font-loader'))['loadPdfFontPair'];
}

/**
 * Service for generating PDF exports of consumption records.
 * Dynamically loads the zero-dependency PDF writer to minimize initial bundle size.
 */
@Injectable({ providedIn: 'root' })
export class PdfService {
  private readonly languageService = inject(LanguageService);
  private pdfLibsPromise: Promise<PdfLibs> | null = null;

  private getPdfLibs(): Promise<PdfLibs> {
    this.pdfLibsPromise ??= Promise.all([
      import('../utils/pdf-document'),
      import('../utils/pdf-table'),
      import('../utils/pdf-font-loader'),
    ]).then(([{ PdfDocument }, { renderPdfTable }, { loadPdfFontPair }]) => ({
      PdfDocument,
      renderPdfTable,
      loadPdfFontPair,
    }));
    return this.pdfLibsPromise;
  }

  private formatDate(date: Date, month: 'long' | 'short'): string {
    const d = date instanceof Date ? date : parseSafeDate(date);
    return this.languageService.formatDate(d, { day: 'numeric', month, year: 'numeric' });
  }

  private createFormatContext(): PdfReportFormatContext {
    return {
      locale: this.languageService.currentLocale(),
      translate: (key: string) => this.languageService.translate(key),
      formatDate: (date: Date) => this.formatDate(date, 'long'),
    };
  }

  private async exportReport(spec: PdfReportSpec, filename: string): Promise<void> {
    const logoPromise = loadImageAsBase64('/assets/logo-128.png');
    logoPromise.catch(() => undefined);

    const { PdfDocument, renderPdfTable, loadPdfFontPair } = await this.getPdfLibs();
    const doc = new PdfDocument(spec.orientation);
    const locale = this.languageService.currentLocale();
    const translate = (key: string): string => this.languageService.translate(key);
    const formatShort = (date: Date): string => this.formatDate(date, 'short');

    const title = translate(spec.titleKey);
    const appName = translate('FOOTER.APP_NAME');
    const unitNote = spec.unitNoteKey ? translate(spec.unitNoteKey) : undefined;
    const fontSample = [appName, title, unitNote ?? '', spec.sampleText ?? ''].join(' ');
    const fonts = loadPdfFontPair
      ? await loadPdfFontPair(this.languageService.currentLang(), fontSample)
      : null;

    if (fonts) {
      doc.registerFont?.('regular', fonts.regular);
      if (fonts.bold) {
        doc.registerFont?.('bold', fonts.bold);
      }
    }

    const generatedText = `${translate('PDF.GENERATED_ON')}: ${new Date().toLocaleDateString(locale)}`;
    const headerBottomY = await renderPdfReportHeader(doc, {
      appName,
      title,
      generatedText,
      themeColor: spec.theme.primary,
      softBg: spec.theme.softBg,
      borderTint: spec.theme.borderTint,
      unitNote,
      logoPromise,
    });

    const { sortedRecords, totalConsumption, headers, theme } = spec;
    const startY =
      sortedRecords.length > 0
        ? renderPdfSummaryCards(
            doc,
            buildPdfSummaryCards({
              sortedRecords,
              totalConsumption,
              locale,
              unitLabel: spec.unitLabel,
              formatShortDate: formatShort,
              translate,
            }),
            { startY: headerBottomY, theme },
          )
        : headerBottomY;

    let foot: string[][] | undefined;
    if (sortedRecords.length >= 2) {
      const row = new Array<string>(headers.length).fill('');
      row[0] = `${translate('PDF.TOTAL_CONSUMPTION')} (${sortedRecords.length})`;
      row[headers.length - 1] = formatSignedDiff(totalConsumption, locale);
      foot = [row];
    }

    const periodLabel = buildPdfPeriodLabel(sortedRecords, formatShort);
    renderPdfTable(doc, {
      head: [headers],
      body: spec.body,
      foot,
      startY,
      theme: 'striped',
      emptyMessage: translate('HOME.NO_RECORDS'),
      headStyles: { fillColor: theme.primary, textColor: 255, fontStyle: 'bold' },
      footStyles: {
        fillColor: theme.softBg,
        textColor: PDF_COLORS.inkDark,
        borderColor: theme.primary,
        fontStyle: 'bold',
      },
      styles: spec.styles ?? { fontSize: 8.5, cellPaddingV: 2, cellPaddingH: 3 },
      columnStyles: spec.columnStyles,
      cellTextColor: createPdfCellTextColorResolver({
        theme,
        diffColIndex: spec.diffColIndex,
        muteZeroColumns: spec.muteZeroColumns,
        zeroFormatted: formatPdfNumber(0, locale),
        plusZeroFormatted: formatSignedDiff(0, locale),
      }),
      onNewPage: (d) =>
        renderPdfContinuationHeader(d, {
          appName,
          title,
          rightText: sortedRecords.length > 0 ? periodLabel : generatedText,
          themeColor: theme.primary,
        }),
      willDrawCell: spec.willDrawCell,
    });

    renderPdfPageNumbers(doc, { leftText: `${appName}  ·  ${title}` });
    doc.save(filename);
  }

  /**
   * Export water consumption records to PDF
   */
  async exportWaterToPdf(
    records: ConsumptionRecord[],
    filename = 'water-consumption.pdf',
    extraMeters?: readonly WaterMeterConfig[],
  ): Promise<void> {
    const spec = buildWaterPdfReportSpec(records, this.createFormatContext(), extraMeters);
    await this.exportReport(spec, filename);
  }

  /**
   * Export heating consumption records to PDF
   */
  async exportHeatingToPdf(
    records: { date: Date; rooms: Record<string, number> }[],
    roomNames: string[],
    filename = 'heating-consumption.pdf',
    roomIds?: string[],
  ): Promise<void> {
    const spec = buildHeatingPdfReportSpec(records, roomNames, this.createFormatContext(), roomIds);
    await this.exportReport(spec, filename);
  }

  /**
   * Export electricity consumption records to PDF
   */
  async exportElectricityToPdf(
    records: ElectricityRecord[],
    filename = 'electricity-consumption.pdf',
  ): Promise<void> {
    const spec = buildElectricityPdfReportSpec(records, this.createFormatContext());
    await this.exportReport(spec, filename);
  }
}
