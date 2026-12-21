import { describe, it, expect } from 'vitest';
import {
  buildWaterCategoryNames,
  buildWaterConsumptionGroups,
  calculateWaterRecordTotals,
  resolveWaterFactContext,
} from './water.utils';
import { ConsumptionRecord, WaterMeterConfig } from '../models/records.model';

describe('water.utils', () => {
  const washingMachineMeter: WaterMeterConfig = {
    id: 'meter_1',
    name: 'Waschmaschine (Keller)',
    mode: 'cold',
  };
  const secondBathMeter: WaterMeterConfig = {
    id: 'meter_2',
    name: 'Second Bathroom',
    mode: 'both',
  };

  describe('buildWaterCategoryNames', () => {
    it('should include built-in and extra meter labels', () => {
      const translate = (key: string) =>
        ({ 'WATER.WARM': 'Warm', 'WATER.COLD': 'Cold' })[key] ?? key;

      const names = buildWaterCategoryNames([washingMachineMeter, secondBathMeter], translate);

      expect(names['kitchenCold']).toBe('CHART.KITCHEN_COLD');
      expect(names['extra:meter_1']).toBe('Waschmaschine (Keller)');
      expect(names['extra:meter_1:cold']).toBe('Waschmaschine (Keller) (Cold)');
      expect(names['extra:meter_2:warm']).toBe('Second Bathroom (Warm)');
    });
  });

  describe('buildWaterConsumptionGroups', () => {
    it('should append cold-only and dual-temp extra meter groups after Kitchen and Bathroom', () => {
      const groups = buildWaterConsumptionGroups({
        coldOnly: false,
        kitchenWarm: 10,
        kitchenCold: 20,
        bathroomWarm: 30,
        bathroomCold: 40,
        extraMeters: [washingMachineMeter, secondBathMeter],
        getExtraValue: (id, temp) => (id === 'meter_1' && temp === 'cold' ? 500 : null),
      });

      expect(groups).toHaveLength(4);
      expect(groups[2].id).toBe('meter_1');
      expect(groups[2].fields).toHaveLength(1);
      expect(groups[2].fields[0].key).toBe('extra:meter_1:cold');
      expect(groups[2].fields[0].value).toBe(500);

      expect(groups[3].id).toBe('meter_2');
      expect(groups[3].fields.map((f) => f.key)).toEqual([
        'extra:meter_2:warm',
        'extra:meter_2:cold',
      ]);
    });
  });

  describe('calculateWaterRecordTotals & resolveWaterFactContext', () => {
    it('should include extra meters in warm, cold, and total sums', () => {
      const record: ConsumptionRecord = {
        date: new Date('2025-05-01'),
        kitchenWarm: 10,
        kitchenCold: 20,
        bathroomWarm: 30,
        bathroomCold: 40,
        extraMeters: {
          meter_1: { cold: 100 },
          meter_2: { warm: 25, cold: 50 },
        },
      };

      const totals = calculateWaterRecordTotals(record);
      expect(totals).toEqual({
        kitchen: 30,
        bathroom: 70,
        warm: 65,
        cold: 210,
        total: 275,
      });

      expect(resolveWaterFactContext('by-type', 0.2, totals)).toEqual({
        context: 'cold',
        liters: 210,
      });
      expect(resolveWaterFactContext('total', 0.5, totals)).toEqual({
        context: 'total',
        liters: 275,
      });
    });
  });
});
