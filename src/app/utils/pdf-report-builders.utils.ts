import {
  ConsumptionRecord,
  ElectricityRecord,
  calculateElectricityTotal,
  calculateWaterTotal,
} from '../models/records.model';
import {
  PDF_COLORS,
  PDF_REPORT_THEMES,
  PdfReportTheme,
  drawHeatingYearSeparator,
} from './pdf-layout.utils';
import type { PdfTableOptions } from './pdf-table';
import {
  calculateHeatingPdfDiffValue,
  calculateWaterPdfDiffValue,
  formatPdfNumber,
  formatSignedDiff,
  sortRecordsByDateAsc,
} from './pdf.utils';

export interface PdfReportFormatContext {
  readonly locale: string | string[];
  readonly translate: (key: string) => string;
  readonly formatDate: (date: Date) => string;
}

export interface PdfReportSpec {
  readonly orientation: 'landscape' | 'portrait';
  readonly titleKey: string;
  readonly theme: PdfReportTheme;
  readonly unitNoteKey?: string;
  readonly unitLabel?: string;
  readonly sampleText?: string;
  readonly sortedRecords: readonly { date: Date }[];
  readonly headers: string[];
  readonly body: string[][];
  readonly totalConsumption: number;
  readonly diffColIndex: number;
  readonly muteZeroColumns: ReadonlySet<number>;
  readonly columnStyles: NonNullable<PdfTableOptions['columnStyles']>;
  readonly styles?: PdfTableOptions['styles'];
  readonly willDrawCell?: PdfTableOptions['willDrawCell'];
}

/**
 * Builds the complete report specification for Water consumption PDF exports.
 */
export function buildWaterPdfReportSpec(
  records: ConsumptionRecord[],
  ctx: PdfReportFormatContext,
): PdfReportSpec {
  const sortedRecords = sortRecordsByDateAsc(records);
  const { locale, translate, formatDate } = ctx;

  const headers = [
    translate('PDF.DATE') || 'Date',
    `${translate('WATER.KITCHEN')} ${translate('WATER.WARM')}`,
    `${translate('WATER.KITCHEN')} ${translate('WATER.COLD')}`,
    `${translate('WATER.BATHROOM')} ${translate('WATER.WARM')}`,
    `${translate('WATER.BATHROOM')} ${translate('WATER.COLD')}`,
    translate('HOME.TOTAL'),
    translate('PDF.DIFFERENCE'),
  ];

  let totalConsumption = 0;
  const body = sortedRecords.map((record, index) => {
    const total = calculateWaterTotal(record);
    let difference = '-';
    if (index > 0) {
      const diffVal = calculateWaterPdfDiffValue(record, sortedRecords[index - 1]);
      totalConsumption += diffVal;
      difference = formatSignedDiff(diffVal, locale);
    }
    return [
      formatDate(record.date),
      formatPdfNumber(record.kitchenWarm, locale),
      formatPdfNumber(record.kitchenCold, locale),
      formatPdfNumber(record.bathroomWarm, locale),
      formatPdfNumber(record.bathroomCold, locale),
      formatPdfNumber(total, locale),
      difference,
    ];
  });

  return {
    orientation: 'landscape',
    titleKey: 'WATER.TITLE',
    theme: PDF_REPORT_THEMES.water,
    unitNoteKey: 'HOME.ALL_VALUES_IN_LITERS',
    unitLabel: translate('PDF.UNIT_LITERS'),
    sortedRecords,
    headers,
    body,
    totalConsumption,
    diffColIndex: 6,
    muteZeroColumns: new Set([1, 2, 3, 4]),
    columnStyles: {
      0: { cellWidth: 'auto', halign: 'left' },
      1: { cellWidth: 'auto', halign: 'right' },
      2: { cellWidth: 'auto', halign: 'right' },
      3: { cellWidth: 'auto', halign: 'right' },
      4: { cellWidth: 'auto', halign: 'right' },
      5: { cellWidth: 'auto', halign: 'right', fontStyle: 'bold', textColor: PDF_COLORS.inkDark },
      6: { cellWidth: 'auto', halign: 'right', fontStyle: 'bold' },
    },
  };
}

/**
 * Builds the complete report specification for Heating consumption PDF exports.
 */
export function buildHeatingPdfReportSpec(
  records: { date: Date; rooms: Record<string, number> }[],
  roomNames: string[],
  ctx: PdfReportFormatContext,
  roomIds?: string[],
): PdfReportSpec {
  const sortedRecords = sortRecordsByDateAsc(records);
  const { locale, translate, formatDate } = ctx;

  const headers = [
    translate('PDF.DATE') || 'Date',
    ...roomNames,
    translate('HOME.TOTAL'),
    translate('PDF.DIFFERENCE'),
  ];

  let totalConsumption = 0;
  const body = sortedRecords.map((record, index) => {
    const fallbackRoomKeys = Object.keys(record.rooms);
    let total = 0;
    for (const roomId of fallbackRoomKeys) {
      total += record.rooms[roomId] || 0;
    }
    const roomValues = roomNames.map((_, roomIdx) => {
      const roomId = roomIds?.[roomIdx] ?? fallbackRoomKeys[roomIdx];
      return formatPdfNumber(record.rooms[roomId] || 0, locale);
    });
    let difference = '-';
    if (index > 0) {
      const diffVal = calculateHeatingPdfDiffValue(record, sortedRecords[index - 1]);
      totalConsumption += diffVal;
      difference = formatSignedDiff(diffVal, locale);
    }
    return [formatDate(record.date), ...roomValues, formatPdfNumber(total, locale), difference];
  });

  const totalColIdx = roomNames.length + 1;
  const diffColIdx = roomNames.length + 2;
  const roomColIndices = new Set<number>();
  const columnStyles: NonNullable<PdfTableOptions['columnStyles']> = {
    '0': { cellWidth: 'auto', halign: 'left' },
  };
  roomNames.forEach((_, i) => {
    roomColIndices.add(i + 1);
    columnStyles[String(i + 1)] = { cellWidth: 'auto', halign: 'right' };
  });
  columnStyles[String(totalColIdx)] = {
    cellWidth: 'auto',
    halign: 'right',
    fontStyle: 'bold',
    textColor: PDF_COLORS.inkDark,
  };
  columnStyles[String(diffColIdx)] = { cellWidth: 'auto', halign: 'right', fontStyle: 'bold' };

  const isDense = roomNames.length >= 6;
  return {
    orientation: 'landscape',
    titleKey: 'HEATING.TITLE',
    theme: PDF_REPORT_THEMES.heating,
    sampleText: roomNames.join(' '),
    sortedRecords,
    headers,
    body,
    totalConsumption,
    diffColIndex: diffColIdx,
    muteZeroColumns: roomColIndices,
    columnStyles,
    styles: {
      fontSize: isDense ? 7.5 : 8.5,
      cellPaddingV: isDense ? 1.8 : 2,
      cellPaddingH: isDense ? 2 : 3,
    },
    willDrawCell: (cellData) => drawHeatingYearSeparator(cellData, sortedRecords),
  };
}

/**
 * Builds the complete report specification for Electricity consumption PDF exports.
 */
export function buildElectricityPdfReportSpec(
  records: ElectricityRecord[],
  ctx: PdfReportFormatContext,
): PdfReportSpec {
  const sortedRecords = sortRecordsByDateAsc(records);
  const { locale, translate, formatDate } = ctx;

  const valueLabel = translate('ELECTRICITY.VALUE') || 'Value';
  const unitLabel = translate('ELECTRICITY.UNIT') || 'kWh';
  const valueHeader = valueLabel.includes(unitLabel) ? valueLabel : `${valueLabel} (${unitLabel})`;

  const headers = [translate('PDF.DATE') || 'Date', valueHeader, translate('PDF.DIFFERENCE')];

  let totalConsumption = 0;
  const body = sortedRecords.map((record, index) => {
    const total = calculateElectricityTotal(record);
    let difference = '-';
    if (index > 0) {
      const diffVal = total - calculateElectricityTotal(sortedRecords[index - 1]);
      totalConsumption += diffVal;
      difference = formatSignedDiff(diffVal, locale);
    }
    return [formatDate(record.date), formatPdfNumber(total, locale), difference];
  });

  return {
    orientation: 'portrait',
    titleKey: 'ELECTRICITY.TITLE',
    theme: PDF_REPORT_THEMES.electricity,
    unitNoteKey: 'ELECTRICITY.ALL_VALUES_IN_KWH',
    unitLabel,
    sortedRecords,
    headers,
    body,
    totalConsumption,
    diffColIndex: 2,
    muteZeroColumns: new Set<number>(),
    styles: { fontSize: 8.5, cellPaddingV: 2.1, cellPaddingH: 3.5 },
    columnStyles: {
      0: { cellWidth: 'auto', halign: 'left' },
      1: { cellWidth: 'auto', halign: 'right', fontStyle: 'bold', textColor: PDF_COLORS.inkDark },
      2: { cellWidth: 'auto', halign: 'right', fontStyle: 'bold' },
    },
  };
}
