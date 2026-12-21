import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ConsumptionMotivationService } from './consumption-motivation.service';
import { PredictionService } from './prediction.service';
import { MOTIVATION_MESSAGE_POOL_SIZE } from '../models/motivation.model';
import {
  ConsumptionRecord,
  DynamicHeatingRecord,
  ElectricityRecord,
} from '../models/records.model';

describe('ConsumptionMotivationService', () => {
  let service: ConsumptionMotivationService;
  let predictionService: PredictionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ConsumptionMotivationService, PredictionService],
    });
    service = TestBed.inject(ConsumptionMotivationService);
    predictionService = TestBed.inject(PredictionService);
  });

  describe('Insufficient or invalid data', () => {
    it('should return null when water records have fewer than 4 readings', () => {
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2026-01-01T12:00:00Z'),
          kitchenWarm: 10,
          kitchenCold: 20,
          bathroomWarm: 30,
          bathroomCold: 40,
        },
        {
          date: new Date('2026-01-11T12:00:00Z'),
          kitchenWarm: 20,
          kitchenCold: 40,
          bathroomWarm: 60,
          bathroomCold: 80,
        },
        {
          date: new Date('2026-01-21T12:00:00Z'),
          kitchenWarm: 30,
          kitchenCold: 60,
          bathroomWarm: 90,
          bathroomCold: 120,
        },
      ];

      expect(service.evaluateWater([])).toBeNull();
      expect(service.evaluateWater(records)).toBeNull();
    });

    it('should return null when records contain invalid dates leaving fewer than 4 valid entries', () => {
      const records: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 200 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 300 },
        { date: new Date('invalid-date'), value: 400 },
      ];

      expect(service.evaluateElectricity(records)).toBeNull();
    });

    it('should return null when duplicate dates produce fewer than 2 positive intervals', () => {
      const records: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-01T12:00:00Z'), value: 150 },
        { date: new Date('2026-01-01T12:00:00Z'), value: 200 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 300 },
      ];

      expect(service.evaluateElectricity(records)).toBeNull();
    });

    it('should return null when heating records omit rooms data', () => {
      const dateOnlyStubs = [
        { date: new Date('2026-01-01T12:00:00Z') },
        { date: new Date('2026-01-11T12:00:00Z') },
        { date: new Date('2026-01-21T12:00:00Z') },
        { date: new Date('2026-01-31T12:00:00Z') },
      ];

      expect(service.evaluateHeating(dateOnlyStubs)).toBeNull();
    });

    it('should return null safely when non-array input is passed', () => {
      expect(service.evaluateWater(null as unknown as ConsumptionRecord[])).toBeNull();
      expect(service.evaluateHeating(null as unknown as DynamicHeatingRecord[])).toBeNull();
      expect(service.evaluateElectricity(null as unknown as ElectricityRecord[])).toBeNull();
    });
  });

  describe('Aligned trend evaluation (matching Smart Predictions)', () => {
    it('should detect water savings when recent daily rate drops by 25% and sort unsorted input', () => {
      // 4 intervals of 10 days: 100, 100, 75, 75 L/day -> first half 100, second half 75 (-25%)
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2026-01-31T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 600,
          bathroomCold: 2150,
        },
        {
          date: new Date('2026-01-01T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 0,
        },
        {
          date: new Date('2026-02-10T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 850,
          bathroomCold: 2650,
        },
        {
          date: new Date('2026-01-11T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 300,
          bathroomCold: 700,
        },
        {
          date: new Date('2026-01-21T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 400,
          bathroomCold: 1600,
        },
      ];

      const insight = service.evaluateWater(records);
      const sorted = [...records].sort((a, b) => a.date.getTime() - b.date.getTime());
      const prediction = predictionService.predictWater(sorted);

      expect(insight).not.toBeNull();
      expect(insight?.state).toBe('saving');
      expect(insight?.changePercent).toBe(25);
      expect(insight?.changePercent).toBe(prediction?.total.trendPercentage);
      expect(prediction?.total.trend).toBe('falling');
      expect(insight?.latestDailyRate).toBe(75);
      expect(insight?.baselineDailyRate).toBe(100);
      expect(insight?.unit).toBe('L');
      expect(insight?.titleKey).toBe('MOTIVATION.WATER.SAVING_TITLE');
      expect(insight?.messageKey).toMatch(/^MOTIVATION\.WATER\.SAVING_\d+$/);
      expect(insight?.messageParams).toEqual({ percent: 25 });
    });

    it('should detect stable electricity consumption when change is within 3% threshold', () => {
      // 3 intervals of 10 days: 10, 10.2, 10.2 kWh/day -> first half 10, second half 10.2 (+2% <= 3%)
      const records: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 1000 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 1100 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 1202 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 1304 },
      ];

      const insight = service.evaluateElectricity(records);
      const prediction = predictionService.predictElectricity(records);

      expect(insight?.state).toBe('stable');
      expect(prediction?.total.trend).toBe('stable');
      expect(insight?.changePercent).toBe(prediction?.total.trendPercentage);
      expect(insight?.titleKey).toBe('MOTIVATION.ELECTRICITY.STABLE_TITLE');
      expect(insight?.messageKey).toMatch(/^MOTIVATION\.ELECTRICITY\.STABLE_\d+$/);
    });

    it('should match Smart Predictions trend percentage exactly for rising electricity usage', () => {
      // 4 intervals of 10 days each: 10, 10, 12, 14 kWh/day -> first half 10, second half 13 (+30%)
      const records: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 200 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 300 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 420 },
        { date: new Date('2026-02-10T12:00:00Z'), value: 560 },
      ];

      const insight = service.evaluateElectricity(records);
      const prediction = predictionService.predictElectricity(records);

      expect(insight?.state).toBe('spike');
      expect(insight?.changePercent).toBe(30);
      expect(prediction?.total.trend).toBe('rising');
      expect(prediction?.total.trendPercentage).toBe(30);
      expect(insight?.titleKey).toBe('MOTIVATION.ELECTRICITY.SPIKE_TITLE');
    });

    it('should match Smart Predictions trend percentage exactly for falling electricity usage', () => {
      // 4 intervals of 10 days each: 10, 10, 8, 6 kWh/day -> first half 10, second half 7 (-30%)
      const records: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 200 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 300 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 380 },
        { date: new Date('2026-02-10T12:00:00Z'), value: 440 },
      ];

      const insight = service.evaluateElectricity(records);
      const prediction = predictionService.predictElectricity(records);

      expect(insight?.state).toBe('saving');
      expect(insight?.changePercent).toBe(30);
      expect(prediction?.total.trend).toBe('falling');
      expect(prediction?.total.trendPercentage).toBe(30);
    });

    it('should adjust water consumption properly when confirmed meter changes exist', () => {
      // 3 intervals of 10 days: 100, 100, 100 L/day (meter resets before last reading)
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2026-01-01T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 1000,
        },
        {
          date: new Date('2026-01-11T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 2000,
        },
        {
          date: new Date('2026-01-21T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 3000,
        },
        {
          date: new Date('2026-01-31T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 1000,
        },
      ];

      const insight = service.evaluateWater(records, ['2026-01-31']);

      expect(insight?.state).toBe('stable');
      expect(insight?.changePercent).toBe(0);
      expect(insight?.latestDailyRate).toBe(100);
    });

    it('should exclude confirmed heating room spikes consistently with Smart Predictions', () => {
      const records: DynamicHeatingRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), rooms: { living: 100, spare: 0 } },
        { date: new Date('2026-01-11T12:00:00Z'), rooms: { living: 200, spare: 0 } },
        { date: new Date('2026-01-21T12:00:00Z'), rooms: { living: 300, spare: 0 } },
        { date: new Date('2026-01-31T12:00:00Z'), rooms: { living: 400, spare: 500 } },
        { date: new Date('2026-02-10T12:00:00Z'), rooms: { living: 500, spare: 500 } },
      ];
      const spikes = [{ date: '2026-01-31', roomId: 'spare' }];

      const rawInsight = service.evaluateHeating(records);
      const adjustedInsight = service.evaluateHeating(records, spikes);
      const adjustedPrediction = predictionService.predictHeating(records, spikes);

      expect(rawInsight?.state).toBe('spike');
      expect(adjustedInsight?.state).toBe('stable');
      expect(adjustedInsight?.changePercent).toBe(0);
      expect(adjustedPrediction?.total.trend).toBe('stable');
      expect(adjustedPrediction?.total.trendPercentage).toBe(0);
    });

    it('should classify summer off-season zero heating rate as stable in both Motivation and Predictions', () => {
      // 7 monthly readings across winter -> summer so off-season detection (>= 6 months) activates
      const records: DynamicHeatingRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), rooms: { living: 100 } },
        { date: new Date('2026-02-01T12:00:00Z'), rooms: { living: 250 } },
        { date: new Date('2026-03-01T12:00:00Z'), rooms: { living: 370 } },
        { date: new Date('2026-04-01T12:00:00Z'), rooms: { living: 430 } },
        { date: new Date('2026-05-01T12:00:00Z'), rooms: { living: 450 } },
        { date: new Date('2026-06-01T12:00:00Z'), rooms: { living: 450 } },
        { date: new Date('2026-07-01T12:00:00Z'), rooms: { living: 450 } },
      ];

      const insight = service.evaluateHeating(records);
      const prediction = predictionService.predictHeating(records);

      expect(insight?.state).toBe('stable');
      expect(insight?.changePercent).toBe(0);
      expect(prediction?.total.trend).toBe('stable');
      expect(prediction?.total.trendPercentage).toBe(0);
    });

    it('should handle zero historical baseline rate for both positive and zero recent rates', () => {
      const zeroToPositive: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 150 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 200 },
      ];
      const spikeFromZero = service.evaluateElectricity(zeroToPositive);
      expect(spikeFromZero?.state).toBe('spike');
      expect(spikeFromZero?.changePercent).toBe(100);

      const allZeroIntervals: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 100 },
      ];
      const stableZero = service.evaluateElectricity(allZeroIntervals);
      expect(stableZero?.state).toBe('stable');
      expect(stableZero?.changePercent).toBe(0);
    });

    it('should provide percentage-only messageParams without explicit daily rate or unit', () => {
      // 3 intervals of 10 days: 150, 124.6, 124.6 L/day -> -17%
      const highRateWater: ConsumptionRecord[] = [
        {
          date: new Date('2026-01-01T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 0,
        },
        {
          date: new Date('2026-01-11T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 1500,
        },
        {
          date: new Date('2026-01-21T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 2746,
        },
        {
          date: new Date('2026-01-31T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 3992,
        },
      ];

      const waterInsight = service.evaluateWater(highRateWater);
      expect(waterInsight?.messageParams).toEqual({ percent: 17 });
      expect(waterInsight?.messageParams).not.toHaveProperty('rate');
      expect(waterInsight?.messageParams).not.toHaveProperty('unit');

      // 3 intervals of 10 days: 10, 11.56, 11.56 kWh/day -> +16%
      const decimalElectricity: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 0 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 215.6 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 331.2 },
      ];
      const electricityInsight = service.evaluateElectricity(decimalElectricity);
      expect(electricityInsight?.messageParams).toEqual({ percent: 16 });
      expect(electricityInsight?.messageParams).not.toHaveProperty('rate');
      expect(electricityInsight?.messageParams).not.toHaveProperty('unit');
    });
  });

  describe('Tip cycling and automatic rotation', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('should cycle through the full message pool independently per tracker before wrapping', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-31T12:00:00Z'));

      const waterRecords: ConsumptionRecord[] = [
        {
          date: new Date('2026-01-01T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 0,
        },
        {
          date: new Date('2026-01-11T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 1000,
        },
        {
          date: new Date('2026-01-21T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 1800,
        },
        {
          date: new Date('2026-01-31T12:00:00Z'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 2600,
        },
      ];
      const electricityRecords: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 200 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 300 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 400 },
      ];

      const initialElectricityKey = service.evaluateElectricity(electricityRecords)?.messageKey;
      const seenWaterKeys = new Set<string>();
      const firstWaterKey = service.evaluateWater(waterRecords)!.messageKey;

      expect(service.getTipIndex('water')).toBe(0);

      for (let step = 0; step < MOTIVATION_MESSAGE_POOL_SIZE; step++) {
        const currentKey = service.evaluateWater(waterRecords)!.messageKey;
        seenWaterKeys.add(currentKey);
        service.nextTip('water');
      }

      // Cycled through all 10 distinct messages and wrapped back to the first key
      expect(seenWaterKeys.size).toBe(MOTIVATION_MESSAGE_POOL_SIZE);
      expect(service.getTipIndex('water')).toBe(0);
      expect(service.evaluateWater(waterRecords)?.messageKey).toBe(firstWaterKey);

      // Electricity tracker remained untouched while cycling water
      expect(service.evaluateElectricity(electricityRecords)?.messageKey).toBe(
        initialElectricityKey,
      );
    });

    it('should automatically rotate motivational messages across calendar days and when new readings are added', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-31T12:00:00Z'));

      const fourRecords: ElectricityRecord[] = [
        { date: new Date('2026-01-01T12:00:00Z'), value: 100 },
        { date: new Date('2026-01-11T12:00:00Z'), value: 200 },
        { date: new Date('2026-01-21T12:00:00Z'), value: 300 },
        { date: new Date('2026-01-31T12:00:00Z'), value: 400 },
      ];

      const dayOneKey = service.evaluateElectricity(fourRecords)?.messageKey;

      // Visiting the next day automatically advances to a fresh tip
      vi.setSystemTime(new Date('2026-02-01T12:00:00Z'));
      const dayTwoKey = service.evaluateElectricity(fourRecords)?.messageKey;
      expect(dayTwoKey).not.toBe(dayOneKey);

      // Adding a new reading on the same day also rotates to a fresh tip
      const fiveRecords: ElectricityRecord[] = [
        ...fourRecords,
        { date: new Date('2026-02-10T12:00:00Z'), value: 500 },
      ];
      const afterNewReadingKey = service.evaluateElectricity(fiveRecords)?.messageKey;
      expect(afterNewReadingKey).not.toBe(dayTwoKey);
    });
  });
});
