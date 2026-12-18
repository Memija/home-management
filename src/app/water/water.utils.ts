import { Droplet } from 'lucide-angular';
import {
  ConsumptionRecord,
  WaterMeterConfig,
  buildExtraWaterFieldKey,
  calculateWaterExtraColdTotal,
  calculateWaterExtraWarmTotal,
} from '../models/records.model';
import {
  ConsumptionField,
  ConsumptionGroup,
} from '../shared/consumption-input/consumption-input.component';
import { resolveWaterMeterDisplayName } from '../utils/water-meters.utils';

export type WaterFactContext = 'total' | 'kitchen' | 'bathroom' | 'warm' | 'cold';

export interface WaterRoomTotals {
  kitchen: number;
  bathroom: number;
  warm: number;
  cold: number;
  total: number;
}

const BASE_WATER_CATEGORY_NAMES: Readonly<Record<string, string>> = {
  kitchenWarm: 'CHART.KITCHEN_WARM',
  kitchenCold: 'CHART.KITCHEN_COLD',
  bathroomWarm: 'CHART.BATHROOM_WARM',
  bathroomCold: 'CHART.BATHROOM_COLD',
  kitchenTotal: 'CHART.KITCHEN_TOTAL',
  bathroomTotal: 'CHART.BATHROOM_TOTAL',
  warmTotal: 'CHART.WARM_WATER_TOTAL',
  coldTotal: 'CHART.COLD_WATER_TOTAL',
};

/**
 * Builds the category key-to-label map for water predictions, including extra meters.
 */
export function buildWaterCategoryNames(
  extraMeters: readonly WaterMeterConfig[],
  translateFn: (key: string) => string,
): Record<string, string> {
  const names: Record<string, string> = { ...BASE_WATER_CATEGORY_NAMES };
  const warmLabel = translateFn('WATER.WARM');
  const coldLabel = translateFn('WATER.COLD');

  for (const meter of extraMeters) {
    const displayName = resolveWaterMeterDisplayName(meter, translateFn);
    names[`extra:${meter.id}`] = displayName;
    names[buildExtraWaterFieldKey(meter.id, 'warm')] = `${displayName} (${warmLabel})`;
    names[buildExtraWaterFieldKey(meter.id, 'cold')] = `${displayName} (${coldLabel})`;
  }

  return names;
}

/**
 * Builds input groups for Kitchen, Bathroom, and all configured additional water meters.
 */
export function buildWaterConsumptionGroups(params: {
  coldOnly: boolean;
  kitchenWarm: number | null;
  kitchenCold: number | null;
  bathroomWarm: number | null;
  bathroomCold: number | null;
  extraMeters: readonly WaterMeterConfig[];
  getExtraValue: (meterId: string, temp: 'warm' | 'cold') => number | null;
}): ConsumptionGroup[] {
  const {
    coldOnly,
    kitchenWarm,
    kitchenCold,
    bathroomWarm,
    bathroomCold,
    extraMeters,
    getExtraValue,
  } = params;

  const groups: ConsumptionGroup[] = coldOnly
    ? [
        {
          id: 'kitchen',
          title: 'WATER.KITCHEN',
          fields: [
            {
              key: 'kitchenCold',
              label: 'WATER.TOTAL_LABEL',
              icon: Droplet,
              value: kitchenCold,
            },
          ],
        },
        {
          id: 'bathroom',
          title: 'WATER.BATHROOM',
          fields: [
            {
              key: 'bathroomCold',
              label: 'WATER.TOTAL_LABEL',
              icon: Droplet,
              value: bathroomCold,
            },
          ],
        },
      ]
    : [
        {
          id: 'kitchen',
          title: 'WATER.KITCHEN',
          fields: [
            {
              key: 'kitchenWarm',
              label: 'WATER.WARM',
              icon: Droplet,
              value: kitchenWarm,
            },
            {
              key: 'kitchenCold',
              label: 'WATER.COLD',
              icon: Droplet,
              value: kitchenCold,
            },
          ],
        },
        {
          id: 'bathroom',
          title: 'WATER.BATHROOM',
          fields: [
            {
              key: 'bathroomWarm',
              label: 'WATER.WARM',
              icon: Droplet,
              value: bathroomWarm,
            },
            {
              key: 'bathroomCold',
              label: 'WATER.COLD',
              icon: Droplet,
              value: bathroomCold,
            },
          ],
        },
      ];

  for (const meter of extraMeters) {
    const fields: ConsumptionField[] = [];
    if (meter.mode === 'warm' || meter.mode === 'both') {
      fields.push({
        key: buildExtraWaterFieldKey(meter.id, 'warm'),
        label: 'WATER.WARM',
        icon: Droplet,
        value: getExtraValue(meter.id, 'warm'),
      });
    }
    if (meter.mode === 'cold' || meter.mode === 'both') {
      fields.push({
        key: buildExtraWaterFieldKey(meter.id, 'cold'),
        label: 'WATER.COLD',
        icon: Droplet,
        value: getExtraValue(meter.id, 'cold'),
      });
    }
    groups.push({
      id: meter.id,
      title: meter.presetKey ?? meter.name,
      fields,
    });
  }

  return groups;
}

/**
 * Computes room, temperature, and grand totals for a water record (including extra meters).
 */
export function calculateWaterRecordTotals(record: ConsumptionRecord): WaterRoomTotals {
  const kitchen = record.kitchenWarm + record.kitchenCold;
  const bathroom = record.bathroomWarm + record.bathroomCold;
  const extraWarm = calculateWaterExtraWarmTotal(record);
  const extraCold = calculateWaterExtraColdTotal(record);
  const warm = record.kitchenWarm + record.bathroomWarm + extraWarm;
  const cold = record.kitchenCold + record.bathroomCold + extraCold;
  return {
    kitchen,
    bathroom,
    warm,
    cold,
    total: warm + cold,
  };
}

function selectPairedContext(
  primaryKey: 'kitchen' | 'bathroom' | 'warm' | 'cold',
  secondaryKey: 'kitchen' | 'bathroom' | 'warm' | 'cold',
  totals: WaterRoomTotals,
): { context: WaterFactContext; liters: number } {
  if (totals[primaryKey] > 0) {
    return { context: primaryKey, liters: totals[primaryKey] };
  }
  if (totals[secondaryKey] > 0) {
    return { context: secondaryKey, liters: totals[secondaryKey] };
  }
  return { context: 'total', liters: totals.total };
}

/**
 * Selects a water fun-fact context matching the active chart view.
 */
export function resolveWaterFactContext(
  chartView: string,
  seed: number,
  totals: WaterRoomTotals,
): { context: WaterFactContext; liters: number } {
  if (chartView === 'by-room') {
    return seed > 0.5
      ? selectPairedContext('kitchen', 'bathroom', totals)
      : selectPairedContext('bathroom', 'kitchen', totals);
  }
  if (chartView === 'by-type') {
    return seed > 0.5
      ? selectPairedContext('warm', 'cold', totals)
      : selectPairedContext('cold', 'warm', totals);
  }
  return { context: 'total', liters: totals.total };
}
