import { describe, it, expect } from 'vitest';
import {
  buildExtraWaterByRoomCategories,
  buildExtraWaterDetailedSeries,
} from './water-chart-extra.utils';
import { EffectiveExtraWaterMeter } from './water-meters.utils';
import { ConsumptionRecord } from '../models/records.model';

describe('water-chart-extra.utils', () => {
  const effectiveMeters: readonly EffectiveExtraWaterMeter[] = [
    {
      id: 'meter_1',
      name: 'Washing Machine',
      mode: 'cold',
      presetKey: 'WATER.METERS.PRESET_WASHING_MACHINE',
      hasWarm: false,
      hasCold: true,
    },
    {
      id: 'meter_2',
      name: 'Guest Bath',
      mode: 'both',
      hasWarm: true,
      hasCold: true,
    },
  ];

  const sampleRecord: ConsumptionRecord = {
    date: new Date('2025-06-01'),
    kitchenWarm: 10,
    kitchenCold: 20,
    bathroomWarm: 30,
    bathroomCold: 40,
    extraMeters: {
      meter_1: { cold: 18 },
      meter_2: { warm: 12, cold: 22 },
    },
  };

  it('should build by-room paired categories with presetKey fallback and record sums', () => {
    const categories = buildExtraWaterByRoomCategories(effectiveMeters);

    expect(categories).toHaveLength(2);
    expect(categories[0].categoryId).toBe('extra:meter_1');
    expect(categories[0].labelKey).toBe('WATER.METERS.PRESET_WASHING_MACHINE');
    expect(categories[0].extractRecordSum(sampleRecord)).toBe(18);
    expect(categories[0].extractComparisonSum({} as never)).toBeNull();

    expect(categories[1].categoryId).toBe('extra:meter_2');
    expect(categories[1].labelKey).toBe('Guest Bath');
    expect(categories[1].extractRecordSum(sampleRecord)).toBe(34);
  });

  it('should build detailed series specs using extra:<id> for single-mode and field keys for dual-mode meters', () => {
    const translate = (key: string) => {
      const dict: Record<string, string> = {
        'WATER.WARM': 'Warm',
        'WATER.COLD': 'Cold',
        'WATER.METERS.PRESET_WASHING_MACHINE': 'Waschmaschine (Keller)',
      };
      return dict[key] ?? key;
    };

    const specs = buildExtraWaterDetailedSeries(effectiveMeters, translate);

    expect(specs).toHaveLength(3);
    expect(specs[0].categoryId).toBe('extra:meter_1');
    expect(specs[0].label).toBe('Waschmaschine (Keller) (Cold)');
    expect(specs[0].extractValue(sampleRecord)).toBe(18);

    expect(specs[1].categoryId).toBe('extra:meter_2:warm');
    expect(specs[1].label).toBe('Guest Bath (Warm)');
    expect(specs[1].extractValue(sampleRecord)).toBe(12);

    expect(specs[2].categoryId).toBe('extra:meter_2:cold');
    expect(specs[2].label).toBe('Guest Bath (Cold)');
    expect(specs[2].extractValue(sampleRecord)).toBe(22);
  });
});
