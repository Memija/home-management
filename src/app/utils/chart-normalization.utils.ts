import {
  AnyConsumptionRecord,
  CombinedData,
  WaterMeterReading,
  buildExtraWaterFieldKey,
  parseSafeDate,
} from '../models/records.model';
import { WATER_FIELDS } from './chart-calculation.utils';

/**
 * Normalize incremental data to daily average across electricity, water, and heating records.
 */
export function normalizeToDailyAverage(
  incrementalData: CombinedData[],
  originalData: AnyConsumptionRecord[],
  type: 'electricity' | 'water' | 'heating',
): CombinedData[] {
  if (incrementalData.length === 0) return incrementalData;

  const hasOriginalPadding = originalData.length > 0;
  const offset = hasOriginalPadding ? 1 : 0;
  const normalized = new Array<CombinedData>(incrementalData.length + offset);

  for (let i = 0; i < incrementalData.length; i++) {
    const record = cloneCombinedRecord(incrementalData[i]);
    normalized[i + offset] = record;

    const daysDiff = computeNormalizedDaysDiff(originalData[i], originalData[i + 1]);
    if (daysDiff !== null) {
      applyRecordNormalization(record, daysDiff, type);
    }
  }

  if (hasOriginalPadding) {
    normalized[0] = cloneCombinedRecord(normalized[1], originalData[0].date);
  }

  return normalized;
}

function cloneExtraMeters(
  extra: Record<string, WaterMeterReading>,
): Record<string, WaterMeterReading> {
  const cloned: Record<string, WaterMeterReading> = {};
  for (const id in extra) {
    if (Object.hasOwn(extra, id)) {
      cloned[id] = { ...extra[id] };
    }
  }
  return cloned;
}

function cloneCombinedRecord(source: CombinedData, overrideDate?: Date): CombinedData {
  const extraMeters = source['extraMeters'] as Record<string, WaterMeterReading> | undefined;
  return {
    ...source,
    ...(overrideDate === undefined ? {} : { date: overrideDate }),
    ...(source['rooms'] ? { rooms: { ...(source['rooms'] as Record<string, number>) } } : {}),
    ...(extraMeters ? { extraMeters: cloneExtraMeters(extraMeters) } : {}),
    ...(source.normalized ? { normalized: { ...source.normalized } } : {}),
  };
}

function computeNormalizedDaysDiff(
  startRecord: AnyConsumptionRecord | undefined,
  endRecord: AnyConsumptionRecord | undefined,
): number | null {
  if (!endRecord?.date || !startRecord?.date) return null;

  const endTime = parseSafeDate(endRecord.date).getTime();
  const startTime = parseSafeDate(startRecord.date).getTime();
  if (Number.isNaN(endTime) || Number.isNaN(startTime)) return null;

  const daysDiff = (endTime - startTime) / (1000 * 3600 * 24);
  return daysDiff <= 0.5 ? 1 : daysDiff;
}

function applyRecordNormalization(
  record: CombinedData,
  daysDiff: number,
  type: 'electricity' | 'water' | 'heating',
): void {
  record.normalized = { days: daysDiff };
  switch (type) {
    case 'electricity':
      normalizeElectricityRecord(record, daysDiff);
      break;
    case 'water':
      normalizeWaterRecord(record, daysDiff);
      break;
    case 'heating':
      normalizeHeatingRecord(record, daysDiff);
      break;
  }
}

function normalizeElectricityRecord(
  record: { value?: unknown; normalized?: Record<string, unknown>; [key: string]: unknown },
  daysDiff: number,
): void {
  const val = record['value'];
  if (typeof val === 'number') {
    record['value'] = Math.round(val / daysDiff);
    record['normalized'] ??= {};
    record['normalized']['raw'] = val;
  }
}

function normalizeExtraMeterTemp(
  record: { normalized?: Record<string, unknown> },
  reading: WaterMeterReading,
  meterId: string,
  temp: 'warm' | 'cold',
  daysDiff: number,
): void {
  const raw = reading[temp];
  if (typeof raw !== 'number') return;
  reading[temp] = Math.round(raw / daysDiff);
  record.normalized ??= {};
  record.normalized[buildExtraWaterFieldKey(meterId, temp)] = raw;
}

function normalizeExtraWaterMeters(
  record: { normalized?: Record<string, unknown>; [key: string]: unknown },
  daysDiff: number,
): void {
  const extra = record['extraMeters'] as Record<string, WaterMeterReading> | undefined;
  if (!extra || typeof extra !== 'object') return;

  for (const [meterId, reading] of Object.entries(extra)) {
    if (!reading) continue;
    normalizeExtraMeterTemp(record, reading, meterId, 'warm', daysDiff);
    normalizeExtraMeterTemp(record, reading, meterId, 'cold', daysDiff);
  }
}

function normalizeWaterRecord(
  record: { normalized?: Record<string, unknown>; [key: string]: unknown },
  daysDiff: number,
): void {
  for (const field of WATER_FIELDS) {
    if (typeof record[field] === 'number') {
      const rawVal = record[field];
      record[field] = Math.round(rawVal / daysDiff);
      record['normalized'] ??= {};
      record['normalized'][field] = rawVal;
    }
  }

  normalizeExtraWaterMeters(record, daysDiff);
}

function normalizeHeatingRecord(
  record: {
    rooms?: Record<string, unknown>;
    normalized?: Record<string, unknown>;
    [key: string]: unknown;
  },
  daysDiff: number,
): void {
  const rooms = record.rooms;
  if (rooms) {
    for (const roomId in rooms) {
      if (!Object.hasOwn(rooms, roomId)) continue;
      const rawVal = rooms[roomId];
      if (typeof rawVal === 'number') {
        rooms[roomId] = Math.round(rawVal / daysDiff);
        record['normalized'] ??= {};
        record['normalized'][roomId] = rawVal;
      }
    }
  }
}
