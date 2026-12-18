import { describe, expect, it } from 'vitest';
import { ConsumptionRecord } from '../models/records.model';
import { computeIncrementalData } from './chart-calculation.utils';
import { normalizeToDailyAverage } from './chart-normalization.utils';
import { applyMeterChangeOffsets, detectMeterDrops } from './water-meter-offsets.utils';

describe('water-meter-offsets.utils', () => {
  describe('detectMeterDrops', () => {
    it('should return empty array when fewer than 2 valid records exist or no drops occur', () => {
      const single: ConsumptionRecord[] = [
        {
          date: new Date('2025-01-01'),
          kitchenWarm: 10,
          kitchenCold: 10,
          bathroomWarm: 10,
          bathroomCold: 10,
        },
      ];
      expect(detectMeterDrops(single)).toEqual([]);

      const increasing: ConsumptionRecord[] = [
        ...single,
        {
          date: new Date('2025-02-01'),
          kitchenWarm: 12,
          kitchenCold: 15,
          bathroomWarm: 14,
          bathroomCold: 20,
        },
      ];
      expect(detectMeterDrops(increasing)).toEqual([]);
    });

    it('should return ISO date strings where any water meter reading decreased', () => {
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2025-01-01'),
          kitchenWarm: 50,
          kitchenCold: 50,
          bathroomWarm: 50,
          bathroomCold: 50,
        },
        {
          date: new Date('2025-02-01'),
          kitchenWarm: 5,
          kitchenCold: 2,
          bathroomWarm: 55,
          bathroomCold: 60,
        },
      ];

      expect(detectMeterDrops(records)).toEqual(['2025-02-01']);
    });
  });

  describe('applyMeterChangeOffsets', () => {
    it('should return original records if fewer than 2 records or no confirmed dates', () => {
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2025-01-01'),
          kitchenWarm: 50,
          kitchenCold: 50,
          bathroomWarm: 50,
          bathroomCold: 50,
        },
      ];
      expect(applyMeterChangeOffsets(records, ['2025-02-01'])).toBe(records);

      const twoRecords: ConsumptionRecord[] = [
        ...records,
        {
          date: new Date('2025-02-01'),
          kitchenWarm: 5,
          kitchenCold: 55,
          bathroomWarm: 55,
          bathroomCold: 55,
        },
      ];
      expect(applyMeterChangeOffsets(twoRecords, [])).toBe(twoRecords);
    });

    it('should apply per-field cumulative offsets only to fields that dropped on confirmed dates', () => {
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2025-01-01'),
          kitchenWarm: 100,
          kitchenCold: 200,
          bathroomWarm: 300,
          bathroomCold: 400,
        },
        {
          date: new Date('2025-02-01'),
          kitchenWarm: 10, // dropped from 100 -> offset +100
          kitchenCold: 220, // did not drop -> offset 0
          bathroomWarm: 310,
          bathroomCold: 420,
        },
        {
          date: new Date('2025-03-01'),
          kitchenWarm: 25,
          kitchenCold: 240,
          bathroomWarm: 320,
          bathroomCold: 440,
        },
      ];

      const adjusted = applyMeterChangeOffsets(records, ['2025-02-01']);
      expect(adjusted[1].kitchenWarm).toBe(110);
      expect(adjusted[1].kitchenCold).toBe(220);
      expect(adjusted[2].kitchenWarm).toBe(125);
    });

    it('should detect drops, adjust offsets, and compute baseline-safe deltas for extra water meters', () => {
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2025-01-01'),
          kitchenWarm: 100,
          kitchenCold: 100,
          bathroomWarm: 100,
          bathroomCold: 100,
        },
        {
          date: new Date('2025-01-11'),
          kitchenWarm: 110,
          kitchenCold: 110,
          bathroomWarm: 110,
          bathroomCold: 110,
          extraMeters: { meter_1: { cold: 5000 } }, // First appearance -> baseline (delta 0)
        },
        {
          date: new Date('2025-01-21'),
          kitchenWarm: 120,
          kitchenCold: 120,
          bathroomWarm: 120,
          bathroomCold: 120,
          extraMeters: { meter_1: { cold: 5100 } }, // Delta = 100
        },
        {
          date: new Date('2025-01-31'),
          kitchenWarm: 130,
          kitchenCold: 130,
          bathroomWarm: 130,
          bathroomCold: 130,
          extraMeters: { meter_1: { cold: 20 } }, // Meter replaced -> drop detected
        },
      ];

      expect(detectMeterDrops(records)).toEqual(['2025-01-31']);

      const adjusted = applyMeterChangeOffsets(records, ['2025-01-31']);
      expect(adjusted[3].extraMeters?.['meter_1']?.cold).toBe(5120);

      const incremental = computeIncrementalData(adjusted);
      expect(
        (incremental[0]['extraMeters'] as Record<string, { cold?: number }>)['meter_1'].cold,
      ).toBe(0);
      expect(
        (incremental[1]['extraMeters'] as Record<string, { cold?: number }>)['meter_1'].cold,
      ).toBe(100);
      expect(
        (incremental[2]['extraMeters'] as Record<string, { cold?: number }>)['meter_1'].cold,
      ).toBe(20);

      const normalized = normalizeToDailyAverage(incremental, adjusted, 'water');
      // Index 2 corresponds to incremental[1] (100 over 10 days = 10/day)
      expect(
        (normalized[2]['extraMeters'] as Record<string, { cold?: number }>)['meter_1'].cold,
      ).toBe(10);
    });
  });
});
