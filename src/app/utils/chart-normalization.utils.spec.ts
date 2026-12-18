import { describe, expect, it } from 'vitest';
import { AnyConsumptionRecord, CombinedData } from '../models/records.model';
import { normalizeToDailyAverage } from './chart-normalization.utils';

describe('chart-normalization.utils', () => {
  describe('normalizeToDailyAverage', () => {
    it('should return empty array when incrementalData is empty', () => {
      expect(normalizeToDailyAverage([], [], 'water')).toEqual([]);
    });

    it('should normalize electricity, water, and heating data to daily averages and pad the initial entry', () => {
      const origDates: AnyConsumptionRecord[] = [
        { date: new Date('2025-01-01'), value: 100 },
        { date: new Date('2025-01-11'), value: 200 }, // 10 days
      ];

      const elecInc: CombinedData[] = [{ date: new Date('2025-01-11'), value: 100 }];
      const elecNorm = normalizeToDailyAverage(elecInc, origDates, 'electricity');
      expect(elecNorm).toHaveLength(2);
      expect(elecNorm[0].date).toEqual(new Date('2025-01-01'));
      expect(elecNorm[1]['value']).toBe(10);
      expect(elecNorm[1].normalized).toEqual({ days: 10, raw: 100 });

      const waterInc: CombinedData[] = [
        {
          date: new Date('2025-01-11'),
          kitchenWarm: 20,
          kitchenCold: 30,
          bathroomWarm: 40,
          bathroomCold: 50,
        },
      ];
      const waterNorm = normalizeToDailyAverage(waterInc, origDates, 'water');
      expect(waterNorm[1]['kitchenWarm']).toBe(2);
      expect(waterNorm[1]['bathroomCold']).toBe(5);

      const heatingInc: CombinedData[] = [
        { date: new Date('2025-01-11'), rooms: { living: 50, bedroom: 20 } },
      ];
      const heatingNorm = normalizeToDailyAverage(heatingInc, origDates, 'heating');
      expect((heatingNorm[1]['rooms'] as Record<string, number>)['living']).toBe(5);
      expect((heatingNorm[0]['rooms'] as Record<string, number>)['living']).toBe(5);
    });

    it('should clamp daysDiff <= 0.5 to 1 day and handle missing originalData padding', () => {
      const sameDayOrig: AnyConsumptionRecord[] = [
        { date: new Date('2025-01-01T10:00:00Z'), value: 100 },
        { date: new Date('2025-01-01T12:00:00Z'), value: 125 },
      ];
      const inc: CombinedData[] = [{ date: new Date('2025-01-01T12:00:00Z'), value: 25 }];
      const norm = normalizeToDailyAverage(inc, sameDayOrig, 'electricity');
      expect(norm[1].normalized?.days).toBe(1);
      expect(norm[1]['value']).toBe(25);

      const noOrig = normalizeToDailyAverage(inc, [], 'electricity');
      expect(noOrig).toHaveLength(1);
    });
  });
});
