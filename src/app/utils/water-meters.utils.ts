import { ConsumptionRecord, WaterMeterConfig, WaterMeterMode } from '../models/records.model';

export interface WaterMeterColorPalette {
  readonly total: { readonly border: string; readonly bg: string };
  readonly warm: { readonly color: string; readonly bg: string; readonly trendColor: string };
  readonly cold: { readonly color: string; readonly bg: string; readonly trendColor: string };
}

const EXTRA_WATER_METER_PALETTES: readonly WaterMeterColorPalette[] = [
  {
    total: { border: '#7c3aed', bg: 'rgba(124, 58, 237, 0.45)' },
    warm: { color: '#ec4899', bg: 'rgba(236, 72, 153, 0.1)', trendColor: '#f472b6' },
    cold: { color: '#7c3aed', bg: 'rgba(124, 58, 237, 0.1)', trendColor: '#8b5cf6' },
  },
  {
    total: { border: '#10b981', bg: 'rgba(16, 185, 129, 0.45)' },
    warm: { color: '#f97316', bg: 'rgba(249, 115, 22, 0.1)', trendColor: '#fb923c' },
    cold: { color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)', trendColor: '#34d399' },
  },
  {
    total: { border: '#6366f1', bg: 'rgba(99, 102, 241, 0.45)' },
    warm: { color: '#e11d48', bg: 'rgba(225, 29, 72, 0.1)', trendColor: '#fb7185' },
    cold: { color: '#6366f1', bg: 'rgba(99, 102, 241, 0.1)', trendColor: '#818cf8' },
  },
  {
    total: { border: '#0891b2', bg: 'rgba(8, 145, 178, 0.45)' },
    warm: { color: '#d97706', bg: 'rgba(217, 119, 6, 0.1)', trendColor: '#fbbf24' },
    cold: { color: '#0891b2', bg: 'rgba(8, 145, 178, 0.1)', trendColor: '#22d3ee' },
  },
  {
    total: { border: '#0d9488', bg: 'rgba(13, 148, 136, 0.45)' },
    warm: { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.1)', trendColor: '#f87171' },
    cold: { color: '#0d9488', bg: 'rgba(13, 148, 136, 0.1)', trendColor: '#2dd4bf' },
  },
  {
    total: { border: '#4f46e5', bg: 'rgba(79, 70, 229, 0.45)' },
    warm: { color: '#c026d3', bg: 'rgba(192, 38, 211, 0.1)', trendColor: '#e879f9' },
    cold: { color: '#4f46e5', bg: 'rgba(79, 70, 229, 0.1)', trendColor: '#6366f1' },
  },
  {
    total: { border: '#059669', bg: 'rgba(5, 150, 105, 0.45)' },
    warm: { color: '#ea580c', bg: 'rgba(234, 88, 12, 0.1)', trendColor: '#fb923c' },
    cold: { color: '#059669', bg: 'rgba(5, 150, 105, 0.1)', trendColor: '#34d399' },
  },
  {
    total: { border: '#0284c7', bg: 'rgba(2, 132, 199, 0.45)' },
    warm: { color: '#be123c', bg: 'rgba(190, 18, 60, 0.1)', trendColor: '#f43f5e' },
    cold: { color: '#0284c7', bg: 'rgba(2, 132, 199, 0.1)', trendColor: '#38bdf8' },
  },
  {
    total: { border: '#9333ea', bg: 'rgba(147, 51, 234, 0.45)' },
    warm: { color: '#b45309', bg: 'rgba(180, 83, 9, 0.1)', trendColor: '#f59e0b' },
    cold: { color: '#9333ea', bg: 'rgba(147, 51, 234, 0.1)', trendColor: '#a855f7' },
  },
  {
    total: { border: '#475569', bg: 'rgba(71, 85, 105, 0.45)' },
    warm: { color: '#9f1239', bg: 'rgba(159, 18, 57, 0.1)', trendColor: '#fb7185' },
    cold: { color: '#475569', bg: 'rgba(71, 85, 105, 0.1)', trendColor: '#94a3b8' },
  },
];

export const MAX_WATER_METER_NAME_LENGTH = 125;

/**
 * Returns a consistent color palette for an extra water meter by index.
 */
export function getExtraWaterMeterColors(index: number): WaterMeterColorPalette {
  const safeIndex = Math.abs(index) % EXTRA_WATER_METER_PALETTES.length;
  return EXTRA_WATER_METER_PALETTES[safeIndex];
}

/**
 * Type guard validating whether a value is a valid WaterMeterMode.
 */
export function isValidWaterMeterMode(value: unknown): value is WaterMeterMode {
  return value === 'cold' || value === 'warm' || value === 'both';
}

/**
 * Returns the localized display name for an extra water meter.
 * Uses the preset translation when the user has not customized the name.
 */
export function resolveWaterMeterDisplayName(
  meter: WaterMeterConfig,
  translateFn: (key: string) => string,
): string {
  if (meter.presetKey) {
    const translated = translateFn(meter.presetKey);
    if (translated && translated !== meter.presetKey) {
      return translated;
    }
  }
  return meter.name;
}

/**
 * Returns extra meter IDs that have at least one non-zero reading across records.
 * Used to lock meters with existing historical data in the configuration modal.
 */
export function getWaterMeterIdsWithData(records: readonly ConsumptionRecord[]): string[] {
  const meterIds = new Set<string>();
  for (const record of records) {
    const extra = record.extraMeters;
    if (!extra) continue;
    for (const id in extra) {
      if (!Object.hasOwn(extra, id)) continue;
      const reading = extra[id];
      if ((reading?.warm || 0) > 0 || (reading?.cold || 0) > 0) {
        meterIds.add(id);
      }
    }
  }
  return Array.from(meterIds);
}

/**
 * Collects all unique extra meter IDs referenced in a list of water records.
 */
export function collectWaterRecordExtraMeterIds(records: readonly ConsumptionRecord[]): string[] {
  const meterIds = new Set<string>();
  for (const record of records) {
    const extra = record.extraMeters;
    if (!extra) continue;
    for (const id of Object.keys(extra)) {
      meterIds.add(id);
    }
  }
  return Array.from(meterIds);
}

/**
 * Validates an extra water meter name and returns an i18n error key or null if valid.
 */
export function validateWaterMeterName(
  name: string,
  normalizedNameCounts?: ReadonlyMap<string, number>,
): string | null {
  const trimmed = (name || '').trim();
  if (trimmed.length === 0) {
    return 'WATER.METERS.ERROR_NAME_REQUIRED';
  }
  if (name.length > MAX_WATER_METER_NAME_LENGTH) {
    return 'WATER.METERS.ERROR_NAME_TOO_LONG';
  }
  if (!/[\p{L}\p{N}]/u.test(trimmed)) {
    return 'WATER.METERS.ERROR_NAME_INVALID_CHARS';
  }
  if (normalizedNameCounts && (normalizedNameCounts.get(trimmed.toLowerCase()) ?? 0) > 1) {
    return 'WATER.METERS.ERROR_NAME_DUPLICATE';
  }
  return null;
}

/**
 * Builds the default Excel column header name for an extra water meter field.
 */
export function getDefaultExtraWaterExcelColumn(
  meterName: string,
  mode: WaterMeterMode,
  temp: 'warm' | 'cold',
  tempLabel: string,
): string {
  if (mode === 'both') {
    return `${meterName} (${tempLabel})`;
  }
  return meterName;
}

export interface EffectiveExtraWaterMeter {
  readonly id: string;
  readonly name: string;
  readonly mode: WaterMeterMode;
  readonly presetKey?: string;
  readonly hasWarm: boolean;
  readonly hasCold: boolean;
}

function isValidMeterNumber(value: unknown): value is number {
  return typeof value === 'number' && !Number.isNaN(value);
}

function scanRecordExtraMeterTemps(recs: readonly ConsumptionRecord[]): {
  warmIds: Set<string>;
  coldIds: Set<string>;
  recordOrderIds: string[];
} {
  const warmIds = new Set<string>();
  const coldIds = new Set<string>();
  const recordOrderIds: string[] = [];
  const seenRecordIds = new Set<string>();

  for (const r of recs) {
    if (!r.extraMeters) continue;
    for (const [id, reading] of Object.entries(r.extraMeters)) {
      if (!seenRecordIds.has(id)) {
        seenRecordIds.add(id);
        recordOrderIds.push(id);
      }
      if (isValidMeterNumber(reading?.warm)) warmIds.add(id);
      if (isValidMeterNumber(reading?.cold)) coldIds.add(id);
    }
  }

  return { warmIds, coldIds, recordOrderIds };
}

function inferWaterMeterMode(hasWarm: boolean, hasCold: boolean): WaterMeterMode {
  if (hasWarm && hasCold) return 'both';
  return hasWarm ? 'warm' : 'cold';
}

/**
 * Combines configured extra meters with any extra meter IDs present in historical records.
 */
export function resolveEffectiveExtraWaterMeters(
  recs: readonly ConsumptionRecord[],
  configuredMeters?: readonly WaterMeterConfig[],
): EffectiveExtraWaterMeter[] {
  const { warmIds, coldIds, recordOrderIds } = scanRecordExtraMeterTemps(recs);
  const result: EffectiveExtraWaterMeter[] = [];
  const addedIds = new Set<string>();

  for (const meter of configuredMeters ?? []) {
    addedIds.add(meter.id);
    result.push({
      id: meter.id,
      name: meter.name,
      mode: meter.mode,
      presetKey: meter.presetKey,
      hasWarm: meter.mode === 'warm' || meter.mode === 'both' || warmIds.has(meter.id),
      hasCold: meter.mode === 'cold' || meter.mode === 'both' || coldIds.has(meter.id),
    });
  }

  for (const id of recordOrderIds) {
    if (addedIds.has(id)) continue;
    const hasWarm = warmIds.has(id);
    const hasCold = coldIds.has(id);
    result.push({ id, name: id, mode: inferWaterMeterMode(hasWarm, hasCold), hasWarm, hasCold });
  }

  return result;
}
