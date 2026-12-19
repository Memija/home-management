import { describe, it, expect } from 'vitest';
import {
  sumNullable,
  sumNullable2,
  sumNullable4,
  sumWaterColdTotal,
  sumWaterRecordTotal,
  sumWaterWarmTotal,
} from './water-chart-aggregation.utils';
import { ConsumptionRecord } from '../models/records.model';

describe('water-chart-aggregation.utils', () => {
  describe('nullable sum helpers', () => {
    it('should return null when all inputs are null, undefined, or NaN', () => {
      expect(sumNullable2(null, undefined)).toBeNull();
      expect(sumNullable2(Number.NaN, undefined)).toBeNull();
      expect(sumNullable4(null, undefined, Number.NaN, null)).toBeNull();
      expect(sumNullable(undefined, null, Number.NaN)).toBeNull();
    });

    it('should sum valid numbers while ignoring invalid inputs', () => {
      expect(sumNullable2(10, null)).toBe(10);
      expect(sumNullable2(10, 25)).toBe(35);
      expect(sumNullable4(1, undefined, 3, Number.NaN)).toBe(4);
      expect(sumNullable(0, null, 5, 10)).toBe(15);
    });
  });

  describe('water record totals', () => {
    it('should include built-in and extra meters in warm, cold, and total sums', () => {
      const record: ConsumptionRecord = {
        date: new Date('2025-05-01'),
        kitchenWarm: 10,
        kitchenCold: 20,
        bathroomWarm: 30,
        bathroomCold: 40,
        extraMeters: {
          meter_1: { cold: 15 },
          meter_2: { warm: 5, cold: 10 },
        },
      };

      expect(sumWaterWarmTotal(record)).toBe(45);
      expect(sumWaterColdTotal(record)).toBe(85);
      expect(sumWaterRecordTotal(record)).toBe(130);
    });

    it('should return null when neither built-in nor extra meter values are present', () => {
      const emptyRecord = { date: new Date('2025-05-01') } as unknown as ConsumptionRecord;

      expect(sumWaterWarmTotal(emptyRecord)).toBeNull();
      expect(sumWaterColdTotal(emptyRecord)).toBeNull();
      expect(sumWaterRecordTotal(emptyRecord)).toBeNull();
    });

    it('should sum extra meters even when built-in values are missing', () => {
      const extraOnly = {
        date: new Date('2025-05-01'),
        extraMeters: { meter_1: { cold: 25 } },
      } as unknown as ConsumptionRecord;

      expect(sumWaterWarmTotal(extraOnly)).toBeNull();
      expect(sumWaterColdTotal(extraOnly)).toBe(25);
      expect(sumWaterRecordTotal(extraOnly)).toBe(25);
    });
  });
});
