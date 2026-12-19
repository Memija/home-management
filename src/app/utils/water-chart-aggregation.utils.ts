import {
  ConsumptionRecord,
  calculateWaterExtraColdTotal,
  calculateWaterExtraWarmTotal,
} from '../models/records.model';

function isValidNumber(value: unknown): value is number {
  return typeof value === 'number' && !Number.isNaN(value);
}

/**
 * Fast two-argument nullable sum without rest-array allocation.
 */
export function sumNullable2(
  a: number | undefined | null,
  b: number | undefined | null,
): number | null {
  let sum = 0;
  let hasValid = false;
  if (isValidNumber(a)) {
    sum += a;
    hasValid = true;
  }
  if (isValidNumber(b)) {
    sum += b;
    hasValid = true;
  }
  return hasValid ? sum : null;
}

/**
 * Fast four-argument nullable sum without rest-array allocation.
 */
export function sumNullable4(
  a: number | undefined | null,
  b: number | undefined | null,
  c: number | undefined | null,
  d: number | undefined | null,
): number | null {
  let sum = 0;
  let hasValid = false;
  if (isValidNumber(a)) {
    sum += a;
    hasValid = true;
  }
  if (isValidNumber(b)) {
    sum += b;
    hasValid = true;
  }
  if (isValidNumber(c)) {
    sum += c;
    hasValid = true;
  }
  if (isValidNumber(d)) {
    sum += d;
    hasValid = true;
  }
  return hasValid ? sum : null;
}

/**
 * Sum nullable numeric values, returning null if all inputs are null/undefined/NaN.
 */
export function sumNullable(...values: (number | undefined | null)[]): number | null {
  let sum = 0;
  let hasValid = false;
  for (const v of values) {
    if (isValidNumber(v)) {
      sum += v;
      hasValid = true;
    }
  }
  return hasValid ? sum : null;
}

function hasAnyExtraMeterValue(r: ConsumptionRecord, temp: 'warm' | 'cold'): boolean {
  const extra = r.extraMeters;
  if (!extra) return false;
  for (const id in extra) {
    if (!Object.hasOwn(extra, id)) continue;
    if (isValidNumber(extra[id]?.[temp])) {
      return true;
    }
  }
  return false;
}

/**
 * Sums all warm water values (Kitchen + Bathroom + extra meters) for chart plotting.
 */
export function sumWaterWarmTotal(r: ConsumptionRecord): number | null {
  const base = sumNullable2(r.kitchenWarm, r.bathroomWarm);
  const hasExtraWarm = hasAnyExtraMeterValue(r, 'warm');
  if (base === null && !hasExtraWarm) return null;
  return (base ?? 0) + calculateWaterExtraWarmTotal(r);
}

/**
 * Sums all cold water values (Kitchen + Bathroom + extra meters) for chart plotting.
 */
export function sumWaterColdTotal(r: ConsumptionRecord): number | null {
  const base = sumNullable2(r.kitchenCold, r.bathroomCold);
  const hasExtraCold = hasAnyExtraMeterValue(r, 'cold');
  if (base === null && !hasExtraCold) return null;
  return (base ?? 0) + calculateWaterExtraColdTotal(r);
}

/**
 * Sums all water values (Kitchen + Bathroom + extra meters) for the Total chart view.
 */
export function sumWaterRecordTotal(r: ConsumptionRecord): number | null {
  const base = sumNullable4(r.kitchenWarm, r.kitchenCold, r.bathroomWarm, r.bathroomCold);
  const hasExtra = hasAnyExtraMeterValue(r, 'warm') || hasAnyExtraMeterValue(r, 'cold');
  if (base === null && !hasExtra) return null;
  return (base ?? 0) + calculateWaterExtraWarmTotal(r) + calculateWaterExtraColdTotal(r);
}
