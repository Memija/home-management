import { ConsumptionRecord, parseSafeDate } from '../models/records.model';
import { decodeImagePixelsFromCanvas, registerDecodedImageForDataUrl } from './pdf-encoding';
import type { PdfSummaryCard } from './pdf-theme.utils';

const MS_PER_DAY = 86_400_000;
const imageBase64Cache = new WeakMap<typeof Image, Map<string, Promise<string>>>();
const numberFormatCache = new Map<string, Intl.NumberFormat>();

/**
 * Load an image and convert to base64 for PDF embedding
 */
export function loadImageAsBase64(url: string): Promise<string> {
  let urlCache = imageBase64Cache.get(Image);
  if (!urlCache) {
    urlCache = new Map<string, Promise<string>>();
    imageBase64Cache.set(Image, urlCache);
  }

  const cached = urlCache.get(url);
  if (cached) {
    return cached;
  }

  const promise = new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        const decoded = decodeImagePixelsFromCanvas(canvas);
        if (decoded) {
          registerDecodedImageForDataUrl(dataUrl, decoded);
        }
        resolve(dataUrl);
      } else {
        urlCache?.delete(url);
        reject(new Error('Could not get canvas context'));
      }
    };
    img.onerror = () => {
      urlCache?.delete(url);
      reject(new Error(`Failed to load image: ${url}`));
    };
    img.src = url;
  });

  urlCache.set(url, promise);
  return promise;
}

/**
 * Sort records ascending by date without mutating the input array.
 * Fast-paths in O(N) when records are already sorted chronologically.
 */
export function sortRecordsByDateAsc<T extends { date: Date }>(records: T[]): T[] {
  if (records.length <= 1) {
    return [...records];
  }
  let isAlreadySorted = true;
  let prevTime = parseSafeDate(records[0].date).getTime();
  for (let i = 1; i < records.length; i++) {
    const currTime = parseSafeDate(records[i].date).getTime();
    if (currTime < prevTime) {
      isAlreadySorted = false;
      break;
    }
    prevTime = currTime;
  }
  if (isAlreadySorted) {
    return [...records];
  }
  return [...records].sort(
    (a, b) => parseSafeDate(a.date).getTime() - parseSafeDate(b.date).getTime(),
  );
}

/**
 * Formats a numeric value with 2 decimal places and optional locale-aware grouping separators.
 * Normalizes narrow/non-breaking spaces to ASCII spaces for universal PDF font compatibility.
 */
export function formatPdfNumber(value: number, locale?: string | string[]): string {
  const normalizedValue = Object.is(value, -0) ? 0 : value;
  if (!locale) {
    return normalizedValue.toFixed(2);
  }
  const cacheKey = Array.isArray(locale) ? locale.join(',') : locale;
  let formatter = numberFormatCache.get(cacheKey);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      numberFormatCache.set(cacheKey, formatter);
    } catch {
      return normalizedValue.toFixed(2);
    }
  }
  return formatter.format(normalizedValue).replace(/[\u00a0\u202f]/g, ' ');
}

/**
 * Format a numeric difference with an explicit `+` sign for non-negative values
 */
export function formatSignedDiff(diff: number, locale?: string | string[]): string {
  const normalized = Object.is(diff, -0) ? 0 : diff;
  const prefix = normalized >= 0 ? '+' : '-';
  return prefix + formatPdfNumber(Math.abs(normalized), locale);
}

function computeMeterDelta(curr: number, prev: number): number {
  return curr < prev ? curr : curr - prev;
}

function computeOptionalMeterDelta(curr: unknown, prev: unknown): number {
  return typeof curr === 'number' && typeof prev === 'number' ? computeMeterDelta(curr, prev) : 0;
}

function calculateExtraMetersPdfDiff(
  currExtra: ConsumptionRecord['extraMeters'],
  prevExtra: ConsumptionRecord['extraMeters'],
): number {
  if (!currExtra || !prevExtra) return 0;
  let diff = 0;
  for (const [meterId, currM] of Object.entries(currExtra)) {
    const prevM = prevExtra[meterId];
    if (!currM || !prevM) continue;
    diff += computeOptionalMeterDelta(currM.warm, prevM.warm);
    diff += computeOptionalMeterDelta(currM.cold, prevM.cold);
  }
  return diff;
}

/**
 * Calculate numeric water consumption difference between two records, handling meter resets per field
 */
export function calculateWaterPdfDiffValue(
  record: ConsumptionRecord,
  prevRecord: ConsumptionRecord,
): number {
  const fields = ['kitchenWarm', 'kitchenCold', 'bathroomWarm', 'bathroomCold'] as const;
  let totalDiff = 0;

  for (const field of fields) {
    totalDiff += computeMeterDelta(record[field], prevRecord[field]);
  }

  return totalDiff + calculateExtraMetersPdfDiff(record.extraMeters, prevRecord.extraMeters);
}

/**
 * Calculate formatted total water consumption difference between two records
 */
export function calculateWaterPdfDiff(
  record: ConsumptionRecord,
  prevRecord: ConsumptionRecord,
  locale?: string | string[],
): string {
  return formatSignedDiff(calculateWaterPdfDiffValue(record, prevRecord), locale);
}

/**
 * Calculate numeric heating consumption difference between two records, handling meter resets per room
 */
export function calculateHeatingPdfDiffValue(
  record: { rooms: Record<string, number> },
  prevRecord: { rooms: Record<string, number> },
): number {
  let totalDiff = 0;
  const currRooms = record.rooms;
  const prevRooms = prevRecord.rooms;

  for (const roomId in currRooms) {
    if (Object.hasOwn(currRooms, roomId)) {
      const currVal = currRooms[roomId] || 0;
      const prevVal = prevRooms[roomId] || 0;
      totalDiff += currVal < prevVal ? currVal : currVal - prevVal;
    }
  }

  for (const roomId in prevRooms) {
    if (Object.hasOwn(prevRooms, roomId) && !Object.hasOwn(currRooms, roomId)) {
      const prevVal = prevRooms[roomId] || 0;
      totalDiff += 0 < prevVal ? 0 : -prevVal;
    }
  }

  return totalDiff;
}

/**
 * Calculate formatted total heating consumption difference between two records
 */
export function calculateHeatingPdfDiff(
  record: { rooms: Record<string, number> },
  prevRecord: { rooms: Record<string, number> },
  locale?: string | string[],
): string {
  return formatSignedDiff(calculateHeatingPdfDiffValue(record, prevRecord), locale);
}

/**
 * Formats a compact date range label (`start – end`) for a chronologically sorted record list.
 */
export function buildPdfPeriodLabel(
  sortedRecords: readonly { date: Date }[],
  formatShortDate: (date: Date) => string,
): string {
  if (sortedRecords.length === 0) return '—';
  const first = formatShortDate(sortedRecords[0].date);
  if (sortedRecords.length === 1) return first;
  const last = formatShortDate(sortedRecords[sortedRecords.length - 1].date);
  return first === last ? first : `${first} – ${last}`;
}

/**
 * Builds the four summary KPI cards (Period, Readings, Total Consumption, Daily Average).
 */
export function buildPdfSummaryCards(options: {
  sortedRecords: readonly { date: Date }[];
  totalConsumption: number;
  locale: string | string[];
  unitLabel?: string;
  formatShortDate: (date: Date) => string;
  translate: (key: string) => string;
}): PdfSummaryCard[] {
  const { sortedRecords, totalConsumption, locale, unitLabel, formatShortDate, translate } =
    options;
  const unitSuffix = unitLabel ? ` ${unitLabel}` : '';
  const periodText = buildPdfPeriodLabel(sortedRecords, formatShortDate);

  let totalValue = '—';
  let dailyAvgValue = '—';

  if (sortedRecords.length >= 2) {
    totalValue = `${formatPdfNumber(totalConsumption, locale)}${unitSuffix}`;
    const firstMs = parseSafeDate(sortedRecords[0].date).getTime();
    const lastMs = parseSafeDate(sortedRecords[sortedRecords.length - 1].date).getTime();
    const elapsedDays = (lastMs - firstMs) / MS_PER_DAY;
    if (elapsedDays > 0) {
      const dailyUnit = translate('PREDICTIONS.DAILY_UNIT');
      dailyAvgValue = `${formatPdfNumber(totalConsumption / elapsedDays, locale)}${unitSuffix}${dailyUnit}`;
    }
  }

  return [
    { label: translate('PDF.PERIOD'), value: periodText, weight: 1.55 },
    { label: translate('PDF.READINGS'), value: String(sortedRecords.length), weight: 0.65 },
    {
      label: translate('PDF.TOTAL_CONSUMPTION'),
      value: totalValue,
      weight: 0.95,
      highlight: true,
    },
    { label: translate('PREDICTIONS.DAILY_AVERAGE'), value: dailyAvgValue, weight: 0.95 },
  ];
}
