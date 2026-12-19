/**
 * Shared record interfaces for consumption tracking
 *
 * Per coding-principles.md: "For shared type definitions, use src/app/models/"
 */
import type { ChartDataset, ChartTypeRegistry, BubbleDataPoint, Point } from 'chart.js';

/**
 * Extension of Chart.js ChartDataset with custom metadata properties
 * used for grouping, trendline association, and prediction display.
 *
 * Explicitly parameterized to match the element type of
 * `ChartConfiguration['data']['datasets']`, making it directly assignable
 * without type-unsafe casts.
 */
export type AppChartDataset = ChartDataset<
  keyof ChartTypeRegistry,
  (number | [number, number] | Point | BubbleDataPoint | null)[]
> & {
  /**
   * Explicitly re-declared from ChartDataset to resolve TypeScript excess property
   * checking failures caused by `keyof ChartTypeRegistry` resolving to a large
   * discriminated union where `data` and `label` become ambiguous at object literal sites.
   */
  label?: string;
  /** Re-declared to unblock excess property checking on object literals */
  data: (number | [number, number] | Point | BubbleDataPoint | null)[];
  // ─── Visual properties re-declared to fix excess-property-checking at object
  //     literal sites. When ChartDataset is parameterized with `keyof ChartTypeRegistry`
  //     TypeScript intersects all chart-type variants; properties that only exist on
  //     some variants (e.g. borderColor on 'line' but not 'bar') are dropped from the
  //     intersection, causing "does not exist in type" errors in object literals. ───
  /** Border/stroke color of the dataset */
  borderColor?: string | string[];
  /** Fill/background color of the dataset */
  backgroundColor?: string | string[];
  /** Point fill color (line charts) */
  pointBackgroundColor?: string | string[];
  /** Point stroke color (line charts) */
  pointBorderColor?: string | string[];
  /** Whether to fill the area under the line */
  fill?: boolean | string | number;
  /** Bézier curve tension (0 = straight lines) */
  tension?: number;
  /** Stroke width in pixels */
  borderWidth?: number;
  /** Dash pattern for dashed lines */
  borderDash?: number[];
  /** Radius of data-point dots (0 = hidden) */
  pointRadius?: number | number[];
  /** Chart type override for mixed charts */
  type?: keyof ChartTypeRegistry;
  // ─── Custom app-level metadata ───────────────────────────────────────────
  /** Groups this dataset with a logical category (e.g. room ID, water type) */
  categoryId?: string;
  /** Links a trendline dataset back to its source dataset's category */
  trendlineFor?: string;
  /** Marks a dataset as a prediction extension (hidden from legend) */
  isPredictionExtension?: boolean;
  /** Normalized values for incremental-mode tooltip display */
  normalizedData?: unknown[];
};

/**
 * Water temperature tracking mode for a custom water meter/location
 */
export type WaterMeterMode = 'cold' | 'warm' | 'both';

/**
 * Configuration for an additional user-defined water meter/location
 */
export interface WaterMeterConfig {
  id: string; // Unique identifier (e.g., 'meter_1')
  name: string; // Display name (e.g., 'Washing Machine (Basement)')
  mode: WaterMeterMode; // 'cold' | 'warm' | 'both'
  presetKey?: string; // Optional i18n preset key (cleared when user customizes name)
}

/**
 * Reading values (in liters) for a single additional water meter/location
 */
export interface WaterMeterReading {
  warm?: number;
  cold?: number;
}

/**
 * Water consumption record with readings by room and temperature
 */
export interface ConsumptionRecord {
  date: Date;
  kitchenWarm: number;
  kitchenCold: number;
  bathroomWarm: number;
  bathroomCold: number;
  /** Optional readings for user-configured additional water meters, keyed by meter ID */
  extraMeters?: Record<string, WaterMeterReading>;
}

/**
 * Alias for ConsumptionRecord (used by ExcelService)
 */
export type WaterRecord = ConsumptionRecord;

/**
 * Heating consumption record with dynamic rooms
 */
export interface DynamicHeatingRecord {
  date: Date;
  rooms: Record<string, number>; // key: room ID, value: kWh
}

/**
 * Merged chart data interface for calculations that handle both Water and Heating
 */
export type CombinedRecord = ConsumptionRecord | DynamicHeatingRecord;

export interface CombinedData extends Partial<ConsumptionRecord> {
  date: Date;
  normalized?: { days: number; raw?: number; [key: string]: number | undefined };
  [key: string]: number | Date | object | undefined; // Allow indexing and nested objects
}

/**
 * Interface for comparison averages
 */
export interface ComparisonData {
  date: Date;
  kitchenWarm?: number;
  kitchenCold?: number;
  bathroomWarm?: number;
  bathroomCold?: number;
  livingRoom?: number;
  bedroom?: number;
  kitchen?: number;
  bathroom?: number;
  [key: string]: number | Date | undefined;
}

/**
 * Builds the canonical form/chart/export field key for an extra water meter reading.
 */
export function buildExtraWaterFieldKey(meterId: string, temp: 'warm' | 'cold'): string {
  return `extra:${meterId}:${temp}`;
}

/**
 * Parses an extra water meter field key (`extra:<meterId>:warm|cold`).
 */
export function parseExtraWaterFieldKey(
  key: string,
): { meterId: string; temp: 'warm' | 'cold' } | null {
  if (!key.startsWith('extra:')) return null;
  const lastColon = key.lastIndexOf(':');
  if (lastColon <= 6) return null;
  const temp = key.slice(lastColon + 1);
  if (temp !== 'warm' && temp !== 'cold') return null;
  const meterId = key.slice(6, lastColon);
  if (!meterId) return null;
  return { meterId, temp };
}

/**
 * Calculates total warm water across all extra water meters in a record.
 */
export function calculateWaterExtraWarmTotal(
  record: Pick<ConsumptionRecord, 'extraMeters'>,
): number {
  const extra = record.extraMeters;
  if (!extra) return 0;
  let sum = 0;
  for (const id in extra) {
    if (Object.hasOwn(extra, id)) {
      sum += extra[id]?.warm || 0;
    }
  }
  return sum;
}

/**
 * Calculates total cold water across all extra water meters in a record.
 */
export function calculateWaterExtraColdTotal(
  record: Pick<ConsumptionRecord, 'extraMeters'>,
): number {
  const extra = record.extraMeters;
  if (!extra) return 0;
  let sum = 0;
  for (const id in extra) {
    if (Object.hasOwn(extra, id)) {
      sum += extra[id]?.cold || 0;
    }
  }
  return sum;
}

/**
 * Calculates total water (warm + cold) for a single extra water meter in a record.
 */
export function calculateWaterMeterTotal(
  record: Pick<ConsumptionRecord, 'extraMeters'>,
  meterId: string,
): number {
  const reading = record.extraMeters?.[meterId];
  if (!reading) return 0;
  return (reading.warm || 0) + (reading.cold || 0);
}

/**
 * Utility functions for record calculations
 */
export function calculateWaterTotal(record: ConsumptionRecord): number {
  return (
    record.kitchenWarm +
    record.kitchenCold +
    record.bathroomWarm +
    record.bathroomCold +
    calculateWaterExtraWarmTotal(record) +
    calculateWaterExtraColdTotal(record)
  );
}

export function calculateKitchenTotal(record: ConsumptionRecord): number {
  return record.kitchenWarm + record.kitchenCold;
}

export function calculateBathroomTotal(record: ConsumptionRecord): number {
  return record.bathroomWarm + record.bathroomCold;
}

/**
 * Electricity consumption record (single value per date)
 */
export interface ElectricityRecord {
  date: Date;
  value: number; // kWh
}

/**
 * Union of all consumption record types
 */
export type AnyConsumptionRecord = ConsumptionRecord | DynamicHeatingRecord | ElectricityRecord;

/**
 * Calculate total electricity (just returns the value, for consistency with other types)
 */
export function calculateElectricityTotal(record: ElectricityRecord): number {
  return record.value;
}

/**
 * Calculate total heating consumption for dynamic room records
 */
export function calculateDynamicHeatingTotal(record: DynamicHeatingRecord): number {
  let sum = 0;
  const rooms = record.rooms;
  for (const roomId in rooms) {
    if (Object.hasOwn(rooms, roomId)) {
      sum += rooms[roomId] || 0;
    }
  }
  return sum;
}

const dateKeyCache = new WeakMap<Date, string>();
const isoDateKeyCache = new WeakMap<Date, string>();

export function getDateKey(date: Date): string {
  if (date instanceof Date) {
    const cached = dateKeyCache.get(date);
    if (cached !== undefined) return cached;
  }
  const d = parseSafeDate(date);
  if (Number.isNaN(d.getTime())) return '';
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (date instanceof Date) {
    dateKeyCache.set(date, key);
  }
  return key;
}

export function getIsoDateKey(dateRaw: unknown): string {
  if (dateRaw instanceof Date) {
    const cached = isoDateKeyCache.get(dateRaw);
    if (cached !== undefined) return cached;
  }
  const d = parseSafeDate(dateRaw);
  if (Number.isNaN(d.getTime())) return '';
  const key = d.toISOString().slice(0, 10);
  if (dateRaw instanceof Date) {
    isoDateKeyCache.set(dateRaw, key);
  }
  return key;
}

/**
 * Safely parse a date that might be a string, a Date object, or a Firebase Timestamp
 */
export function parseSafeDate(dateRaw: unknown): Date {
  if (!dateRaw) return new Date(Number.NaN);

  if (dateRaw instanceof Date) {
    return dateRaw;
  }

  // Check for Firebase Timestamp-like objects
  if (typeof dateRaw === 'object' && dateRaw !== null) {
    const rawObj = dateRaw as Record<string, unknown>;
    if (typeof rawObj['toDate'] === 'function') {
      return (rawObj['toDate'] as () => Date)();
    }
    if (typeof rawObj['seconds'] === 'number') {
      return new Date(rawObj['seconds'] * 1000);
    }
  }

  // Fallback for strings/numbers
  return new Date(dateRaw as string | number);
}

/**
 * Check if a water record has all consumption values set to zero
 */
export function isWaterRecordAllZero(record: ConsumptionRecord): boolean {
  if (
    record.kitchenWarm !== 0 ||
    record.kitchenCold !== 0 ||
    record.bathroomWarm !== 0 ||
    record.bathroomCold !== 0
  ) {
    return false;
  }
  const extra = record.extraMeters;
  if (extra) {
    for (const id in extra) {
      if (Object.hasOwn(extra, id)) {
        const reading = extra[id];
        if ((reading?.warm || 0) !== 0 || (reading?.cold || 0) !== 0) {
          return false;
        }
      }
    }
  }
  return true;
}

/**
 * Check if an electricity record has zero value
 */
export function isElectricityRecordAllZero(record: ElectricityRecord): boolean {
  return record.value === 0;
}

/**
 * Check if a dynamic heating record has all consumption values set to zero
 */
export function isDynamicHeatingRecordAllZero(record: DynamicHeatingRecord): boolean {
  const rooms = record.rooms;
  for (const roomId in rooms) {
    if (Object.hasOwn(rooms, roomId)) {
      const val = rooms[roomId];
      if (val !== 0 && val !== undefined) return false;
    }
  }
  return true;
}

/**
 * Filter out records that have all-zero or empty values.
 * This prevents importing placeholder entries that have just a date but no actual data.
 * Originally only filtered records on the freshest date, now filters ALL empty records.
 *
 * @param records The records to filter
 * @param isAllZero Function to check if a record has all-zero values
 * @returns Object with filtered records and count of skipped placeholders
 */
export function filterZeroPlaceholders<T extends { date: Date }>(
  records: T[],
  isAllZero: (record: T) => boolean,
): { filtered: T[]; skippedCount: number } {
  if (records.length === 0) {
    return { filtered: [], skippedCount: 0 };
  }

  let skippedCount = 0;
  const filtered = records.filter((r) => {
    if (isAllZero(r)) {
      skippedCount++;
      return false;
    }
    return true;
  });

  return { filtered, skippedCount };
}

/**
 * Merge new records into existing records, ensuring uniqueness by date.
 * New records overwrite existing ones with the same date (ignoring time component).
 * Result is sorted by date ascending.
 *
 * @param existing Existing records array
 * @param incoming New records to merge
 * @returns New array of merged and sorted records
 */
export function mergeRecords<T extends { date: Date }>(existing: T[], incoming: T[]): T[] {
  const uniqueMap = new Map<string, T>();
  // Use date string as key to ignore time component differences
  for (const r of existing) {
    uniqueMap.set(getDateKey(r.date), r);
  }
  for (const r of incoming) {
    uniqueMap.set(getDateKey(r.date), r);
  }
  return Array.from(uniqueMap.values()).sort(
    (a, b) =>
      (a.date instanceof Date ? a.date.getTime() : new Date(a.date).getTime()) -
      (b.date instanceof Date ? b.date.getTime() : new Date(b.date).getTime()),
  );
}
