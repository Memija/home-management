import { describe, expect, it } from 'vitest';
import {
  ConsumptionRecord,
  DynamicHeatingRecord,
  ElectricityRecord,
} from '../models/records.model';
import {
  calculateLinearRegression,
  computeIncrementalData,
  filterValidDateRecords,
} from './chart-calculation.utils';

describe('chart-calculation.utils', () => {
  describe('filterValidDateRecords', () => {
    it('should return the original array reference when all records have valid dates', () => {
      const records = [{ date: new Date('2025-01-01') }, { date: new Date('2025-02-01') }];
      expect(filterValidDateRecords(records)).toBe(records);
    });

    it('should filter out records with invalid or missing dates', () => {
      const valid = { date: new Date('2025-01-01') };
      const invalidDate = { date: new Date('invalid-date') };
      const missingDate = {} as { date: Date };

      const result = filterValidDateRecords([valid, invalidDate, missingDate]);
      expect(result).toEqual([valid]);
    });
  });

  describe('computeIncrementalData', () => {
    it('should return an empty array when fewer than 2 valid records are provided', () => {
      expect(computeIncrementalData([])).toEqual([]);
      expect(
        computeIncrementalData([{ date: new Date('2025-01-01'), value: 100 } as ElectricityRecord]),
      ).toEqual([]);
    });

    it('should calculate water deltas and clamp negative drops to 0', () => {
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2025-01-01'),
          kitchenWarm: 10,
          kitchenCold: 20,
          bathroomWarm: 30,
          bathroomCold: 40,
        },
        {
          date: new Date('2025-02-01'),
          kitchenWarm: 15,
          kitchenCold: 18, // drop -> clamped to 0
          bathroomWarm: 40,
          bathroomCold: 50,
        },
      ];

      const result = computeIncrementalData(records);
      expect(result).toEqual([
        {
          date: new Date('2025-02-01'),
          kitchenWarm: 5,
          kitchenCold: 0,
          bathroomWarm: 10,
          bathroomCold: 10,
        },
      ]);
    });

    it('should calculate electricity deltas and handle meter resets', () => {
      const records: ElectricityRecord[] = [
        { date: new Date('2025-01-01'), value: 1000 },
        { date: new Date('2025-02-01'), value: 1250 },
        { date: new Date('2025-03-01'), value: 120 }, // meter reset (< 1250) -> uses currVal (120)
      ];

      const result = computeIncrementalData(records);
      expect(result).toEqual([
        { date: new Date('2025-02-01'), value: 250 },
        { date: new Date('2025-03-01'), value: 120 },
      ]);
    });

    it('should calculate heating room deltas, handle meter resets, and zero out ignored spikes', () => {
      const records: DynamicHeatingRecord[] = [
        {
          date: new Date('2025-01-01'),
          rooms: { living: 100, bedroom: 50 },
        },
        {
          date: new Date('2025-02-01'),
          rooms: { living: 140, bedroom: 20, office: 500 },
        },
      ];

      const result = computeIncrementalData(records, [{ date: '2025-02-01', roomId: 'office' }]);
      expect(result).toEqual([
        {
          date: new Date('2025-02-01'),
          rooms: {
            living: 40,
            bedroom: 20, // currVal (20) < prevVal (50) -> uses currVal
            office: 0, // ignored spike
          },
        },
      ]);
    });
  });

  describe('calculateLinearRegression', () => {
    it('should return slope 0 for empty or single-element arrays', () => {
      expect(calculateLinearRegression([])).toEqual({ slope: 0, intercept: 0 });
      expect(calculateLinearRegression([42])).toEqual({ slope: 0, intercept: 42 });
    });

    it('should compute accurate slope and intercept for linear series', () => {
      const { slope, intercept } = calculateLinearRegression([10, 20, 30, 40]);
      expect(slope).toBeCloseTo(10);
      expect(intercept).toBeCloseTo(10);
    });
  });
});
