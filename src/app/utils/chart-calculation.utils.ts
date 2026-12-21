import {
  AnyConsumptionRecord,
  CombinedData,
  DynamicHeatingRecord,
  ElectricityRecord,
  WaterMeterReading,
  getIsoDateKey,
  parseSafeDate,
} from '../models/records.model';

export const WATER_FIELDS = ['kitchenWarm', 'kitchenCold', 'bathroomWarm', 'bathroomCold'] as const;

/**
 * Calculate incremental (delta) data between consecutive readings.
 */
export function computeIncrementalData(
  recs: AnyConsumptionRecord[],
  ignoredSpikes?: { date: string; roomId: string }[],
): CombinedData[] {
  const validRecs = filterValidDateRecords(recs);
  if (validRecs.length <= 1) return [];

  const spikeSet =
    ignoredSpikes && ignoredSpikes.length > 0
      ? new Set(ignoredSpikes.map((s) => `${s.date}:${s.roomId}`))
      : undefined;

  const incrementalData: CombinedData[] = new Array(validRecs.length - 1);
  for (let i = 1; i < validRecs.length; i++) {
    incrementalData[i - 1] = buildIncrementalEntry(validRecs[i], validRecs[i - 1], spikeSet);
  }
  return incrementalData;
}

function buildIncrementalEntry(
  current: AnyConsumptionRecord,
  previous: AnyConsumptionRecord,
  spikeSet?: Set<string>,
): CombinedData {
  const incremental: CombinedData = { date: current.date };

  if ('rooms' in current) {
    const currentDateStr = spikeSet ? getIsoDateKey(current.date) : '';
    incremental['rooms'] = calculateHeatingRoomDeltas(
      (current as DynamicHeatingRecord).rooms,
      (previous as DynamicHeatingRecord)?.rooms || {},
      currentDateStr,
      spikeSet,
    );
  } else if ('value' in current) {
    const prevVal =
      'value' in (previous as object) ? (previous as unknown as ElectricityRecord).value : 0;
    const currVal = (current as unknown as ElectricityRecord).value;
    incremental['value'] = currVal < prevVal ? currVal : currVal - prevVal;
  } else {
    populateWaterDeltas(
      incremental,
      current as unknown as Record<string, unknown>,
      (previous as unknown as Record<string, unknown>) || {},
    );
  }

  return incremental;
}

function calculateHeatingRoomDeltas(
  currRooms: Record<string, number>,
  prevRooms: Record<string, number>,
  currentDateStr: string,
  spikeSet?: Set<string>,
): Record<string, number> {
  const incRooms: Record<string, number> = {};

  for (const roomId in currRooms) {
    if (!Object.hasOwn(currRooms, roomId)) continue;
    if (spikeSet?.has(`${currentDateStr}:${roomId}`)) {
      incRooms[roomId] = 0;
      continue;
    }

    const currVal = currRooms[roomId] || 0;
    const prevVal = prevRooms[roomId] || 0;
    incRooms[roomId] = currVal < prevVal ? currVal : currVal - prevVal;
  }

  return incRooms;
}

function computeExtraWaterDeltas(
  currExtra: Record<string, WaterMeterReading>,
  prevExtra?: Record<string, WaterMeterReading>,
): Record<string, WaterMeterReading> {
  const incExtra: Record<string, WaterMeterReading> = {};
  for (const meterId in currExtra) {
    if (!Object.hasOwn(currExtra, meterId)) continue;
    const currM = currExtra[meterId];
    const prevM = prevExtra?.[meterId];
    const incM: WaterMeterReading = {};

    if (typeof currM?.warm === 'number') {
      // When a meter appears for the first time without a prior reading, treat it as baseline (delta 0)
      incM.warm = typeof prevM?.warm === 'number' ? Math.max(0, currM.warm - prevM.warm) : 0;
    }
    if (typeof currM?.cold === 'number') {
      incM.cold = typeof prevM?.cold === 'number' ? Math.max(0, currM.cold - prevM.cold) : 0;
    }
    if (incM.warm !== undefined || incM.cold !== undefined) {
      incExtra[meterId] = incM;
    }
  }
  return incExtra;
}

function populateWaterDeltas(
  incremental: CombinedData,
  currentObj: Record<string, unknown>,
  previousObj: Record<string, unknown>,
): void {
  for (const key in currentObj) {
    if (!Object.hasOwn(currentObj, key) || key === 'date') continue;
    if (key === 'extraMeters') {
      const currExtra = currentObj['extraMeters'] as Record<string, WaterMeterReading> | undefined;
      if (currExtra && typeof currExtra === 'object') {
        const prevExtra = previousObj['extraMeters'] as
          Record<string, WaterMeterReading> | undefined;
        incremental['extraMeters'] = computeExtraWaterDeltas(currExtra, prevExtra);
      }
      continue;
    }

    const currVal = currentObj[key];
    const prevVal = previousObj[key] ?? 0;

    if (typeof currVal === 'number') {
      incremental[key] = Math.max(0, currVal - (prevVal as number));
    }
  }
}

/**
 * Calculate linear regression (least squares method) for trendlines and predictions.
 */
export function calculateLinearRegression(dataPoints: number[]): {
  slope: number;
  intercept: number;
} {
  const n = dataPoints.length;
  if (n < 2) return { slope: 0, intercept: dataPoints[0] || 0 };

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += dataPoints[i];
    sumXY += i * dataPoints[i];
    sumX2 += i * i;
  }

  const denominator = n * sumX2 - sumX * sumX;
  if (denominator === 0) return { slope: 0, intercept: sumY / n };

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;

  return { slope, intercept };
}

/**
 * Filter consumption records with valid dates.
 */
export function filterValidDateRecords<T extends { date: Date }>(records: T[]): T[] {
  const isValid = (r: T): boolean =>
    Boolean(r?.date) && !Number.isNaN(parseSafeDate(r.date).getTime());
  return records.every(isValid) ? records : records.filter(isValid);
}
