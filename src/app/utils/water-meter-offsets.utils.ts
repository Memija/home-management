import { ConsumptionRecord, WaterMeterReading, getIsoDateKey } from '../models/records.model';
import { WATER_FIELDS, filterValidDateRecords } from './chart-calculation.utils';

function hasExtraWaterMeterDrop(
  currExtra?: Record<string, WaterMeterReading>,
  prevExtra?: Record<string, WaterMeterReading>,
): boolean {
  if (!currExtra || !prevExtra) return false;
  for (const meterId in currExtra) {
    if (!Object.hasOwn(currExtra, meterId)) continue;
    const currM = currExtra[meterId];
    const prevM = prevExtra[meterId];
    if (!currM || !prevM) continue;
    if (
      typeof currM.warm === 'number' &&
      typeof prevM.warm === 'number' &&
      currM.warm < prevM.warm
    ) {
      return true;
    }
    if (
      typeof currM.cold === 'number' &&
      typeof prevM.cold === 'number' &&
      currM.cold < prevM.cold
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Detect potential meter changes (drops in cumulative readings) per field.
 * Returns array of date strings where ANY field had a drop.
 */
export function detectMeterDrops(records: ConsumptionRecord[]): string[] {
  const validRecords = filterValidDateRecords(records);
  if (validRecords.length < 2) return [];

  const changesSet = new Set<string>();

  for (let i = 1; i < validRecords.length; i++) {
    const prevRecord = validRecords[i - 1];
    const currRecord = validRecords[i];

    let dropped = false;
    for (const field of WATER_FIELDS) {
      if (currRecord[field] < prevRecord[field]) {
        dropped = true;
        break;
      }
    }
    if (!dropped && hasExtraWaterMeterDrop(currRecord.extraMeters, prevRecord.extraMeters)) {
      dropped = true;
    }
    if (dropped) {
      changesSet.add(getIsoDateKey(currRecord.date));
    }
  }
  return Array.from(changesSet);
}

function updateExtraMeterChangeOffsets(
  record: ConsumptionRecord,
  prevRecord: ConsumptionRecord,
  prevAdjusted: ConsumptionRecord,
  extraOffsets: Record<string, { warm: number; cold: number }>,
): void {
  const currExtra = record.extraMeters;
  const prevExtra = prevRecord.extraMeters;
  if (!currExtra || !prevExtra) return;

  for (const meterId in currExtra) {
    if (!Object.hasOwn(currExtra, meterId)) continue;
    const currM = currExtra[meterId];
    const prevM = prevExtra[meterId];
    const prevAdjM = prevAdjusted.extraMeters?.[meterId];
    if (!currM || !prevM || !prevAdjM) continue;

    extraOffsets[meterId] ??= { warm: 0, cold: 0 };
    if (
      typeof currM.warm === 'number' &&
      typeof prevM.warm === 'number' &&
      currM.warm < prevM.warm &&
      typeof prevAdjM.warm === 'number'
    ) {
      extraOffsets[meterId].warm = prevAdjM.warm;
    }
    if (
      typeof currM.cold === 'number' &&
      typeof prevM.cold === 'number' &&
      currM.cold < prevM.cold &&
      typeof prevAdjM.cold === 'number'
    ) {
      extraOffsets[meterId].cold = prevAdjM.cold;
    }
  }
}

function applyExtraMeterOffsetsToRecord(
  extra: Record<string, WaterMeterReading> | undefined,
  extraOffsets: Record<string, { warm: number; cold: number }>,
): Record<string, WaterMeterReading> | undefined {
  if (!extra) return undefined;
  const adjusted: Record<string, WaterMeterReading> = {};
  for (const meterId in extra) {
    if (!Object.hasOwn(extra, meterId)) continue;
    const reading = extra[meterId];
    const offset = extraOffsets[meterId];
    const nextReading: WaterMeterReading = {};
    if (typeof reading?.warm === 'number') {
      nextReading.warm = reading.warm + (offset?.warm ?? 0);
    }
    if (typeof reading?.cold === 'number') {
      nextReading.cold = reading.cold + (offset?.cold ?? 0);
    }
    adjusted[meterId] = nextReading;
  }
  return adjusted;
}

/**
 * Adjust water records for confirmed meter changes by applying per-field offsets.
 */
export function applyMeterChangeOffsets(
  records: ConsumptionRecord[],
  confirmedChangeDates: string[],
): ConsumptionRecord[] {
  const validRecords = filterValidDateRecords(records);
  if (validRecords.length < 2 || confirmedChangeDates.length === 0) return records;

  const confirmedDatesSet = new Set(confirmedChangeDates);
  const adjustedRecords: ConsumptionRecord[] = [];
  const offsets: Record<string, number> = {
    kitchenWarm: 0,
    kitchenCold: 0,
    bathroomWarm: 0,
    bathroomCold: 0,
  };
  const extraOffsets: Record<string, { warm: number; cold: number }> = {};

  for (let i = 0; i < validRecords.length; i++) {
    const record = validRecords[i];

    if (i > 0 && confirmedDatesSet.has(getIsoDateKey(record.date))) {
      const prevRecord = validRecords[i - 1];
      const prevAdjusted = adjustedRecords.at(-1)!;

      for (const field of WATER_FIELDS) {
        if (record[field] < prevRecord[field]) {
          offsets[field] = prevAdjusted[field];
        }
      }
      updateExtraMeterChangeOffsets(record, prevRecord, prevAdjusted, extraOffsets);
    }

    const adjustedExtra = applyExtraMeterOffsetsToRecord(record.extraMeters, extraOffsets);
    const adjustedRecord: ConsumptionRecord = {
      date: record.date,
      kitchenWarm: record.kitchenWarm + offsets['kitchenWarm'],
      kitchenCold: record.kitchenCold + offsets['kitchenCold'],
      bathroomWarm: record.bathroomWarm + offsets['bathroomWarm'],
      bathroomCold: record.bathroomCold + offsets['bathroomCold'],
      ...(adjustedExtra ? { extraMeters: adjustedExtra } : {}),
    };
    adjustedRecords.push(adjustedRecord);
  }

  return adjustedRecords;
}
