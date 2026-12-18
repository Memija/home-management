import { ConsumptionRecord, buildExtraWaterFieldKey } from '../models/records.model';
import {
  EffectiveExtraWaterMeter,
  getExtraWaterMeterColors,
  resolveWaterMeterDisplayName,
} from './water-meters.utils';
import { sumNullable2 } from './water-chart-aggregation.utils';
import type { PairedWaterCategoryConfig } from './water-chart.utils';

export interface ExtraDetailedSeriesSpec {
  readonly categoryId: string;
  readonly label: string;
  readonly color: string;
  readonly bg: string;
  readonly trendColor: string;
  readonly extractValue: (r: ConsumptionRecord) => number | null;
}

/**
 * Builds paired-view category configs for extra water meters in the "By Room" chart view.
 */
export function buildExtraWaterByRoomCategories(
  effectiveMeters: readonly EffectiveExtraWaterMeter[],
): PairedWaterCategoryConfig[] {
  return effectiveMeters.map((meter, index) => {
    const palette = getExtraWaterMeterColors(index);
    const labelKey = meter.presetKey ?? meter.name;
    return {
      categoryId: `extra:${meter.id}`,
      labelKey,
      trendPrefixKey: labelKey,
      avgLabelKey: '',
      backgroundColor: palette.total.bg,
      borderColor: palette.total.border,
      extractRecordSum: (r) =>
        sumNullable2(r.extraMeters?.[meter.id]?.warm, r.extraMeters?.[meter.id]?.cold),
      extractComparisonSum: () => null,
    };
  });
}

/**
 * Builds detailed-view series specs for extra water meters.
 * Single-temperature meters reuse `extra:<id>` as categoryId so predictions match cleanly.
 */
export function buildExtraWaterDetailedSeries(
  effectiveMeters: readonly EffectiveExtraWaterMeter[],
  translateFn: (key: string) => string,
): ExtraDetailedSeriesSpec[] {
  const specs: ExtraDetailedSeriesSpec[] = [];
  const warmLabel = translateFn('WATER.WARM');
  const coldLabel = translateFn('WATER.COLD');

  effectiveMeters.forEach((meter, index) => {
    const palette = getExtraWaterMeterColors(index);
    const displayName = resolveWaterMeterDisplayName(meter, translateFn);
    const isDual = meter.hasWarm && meter.hasCold;

    if (meter.hasWarm) {
      specs.push({
        categoryId: isDual ? buildExtraWaterFieldKey(meter.id, 'warm') : `extra:${meter.id}`,
        label: `${displayName} (${warmLabel})`,
        color: palette.warm.color,
        bg: palette.warm.bg,
        trendColor: palette.warm.trendColor,
        extractValue: (r) => {
          const v = r.extraMeters?.[meter.id]?.warm;
          return typeof v === 'number' && !Number.isNaN(v) ? v : null;
        },
      });
    }

    if (meter.hasCold) {
      specs.push({
        categoryId: isDual ? buildExtraWaterFieldKey(meter.id, 'cold') : `extra:${meter.id}`,
        label: `${displayName} (${coldLabel})`,
        color: palette.cold.color,
        bg: palette.cold.bg,
        trendColor: palette.cold.trendColor,
        extractValue: (r) => {
          const v = r.extraMeters?.[meter.id]?.cold;
          return typeof v === 'number' && !Number.isNaN(v) ? v : null;
        },
      });
    }
  });

  return specs;
}
