import { Injectable, inject } from '@angular/core';
import { ChartCalculationService } from './chart-calculation.service';
import { PredictionCalculationService } from './prediction-calculation.service';
import {
  ConsumptionRecord,
  ElectricityRecord,
  DynamicHeatingRecord,
  buildExtraWaterFieldKey,
} from '../models/records.model';
import { MultiPredictionResult, MIN_RECORDS_FOR_PREDICTION } from '../models/prediction.models';

// Re-export models so existing consumers keep their import paths unchanged.
export type { PredictionResult, MultiPredictionResult } from '../models/prediction.models';

/**
 * Public API for consumption predictions.
 * Delegates all math to PredictionCalculationService and PredictionStatsService.
 */
@Injectable({
  providedIn: 'root',
})
export class PredictionService {
  private readonly calculationService = inject(ChartCalculationService);
  private readonly predictionCalculation = inject(PredictionCalculationService);
  private readonly waterCache = new WeakMap<
    ConsumptionRecord[],
    { length: number; result: MultiPredictionResult | null }
  >();
  private readonly electricityCache = new WeakMap<
    ElectricityRecord[],
    { length: number; result: MultiPredictionResult | null }
  >();
  private readonly heatingCache = new WeakMap<
    DynamicHeatingRecord[],
    Map<string, MultiPredictionResult | null>
  >();

  /**
   * Generate predictions for water consumption.
   * @param records - Historical water consumption records (sorted by date ascending)
   * @returns MultiPredictionResult or null if insufficient data
   */
  predictWater(records: ConsumptionRecord[]): MultiPredictionResult | null {
    if (records.length < MIN_RECORDS_FOR_PREDICTION) return null;

    const cached = this.waterCache.get(records);
    if (cached?.length === records.length) {
      return cached.result;
    }

    const validRecords = this.filterValidDates(records);
    if (validRecords.length < MIN_RECORDS_FOR_PREDICTION) {
      this.waterCache.set(records, { length: records.length, result: null });
      return null;
    }

    const incrementalData = this.calculationService.calculateIncrementalData(validRecords);

    // Total prediction
    const ratesWithMonths = this.predictionCalculation.calculateDailyRatesWithMonths(
      validRecords,
      incrementalData,
      'total',
    );
    const dailyRates = ratesWithMonths.map((r) => r.rate);
    if (dailyRates.length < 2) {
      this.waterCache.set(records, { length: records.length, result: null });
      return null;
    }

    const accuracyData = this.predictionCalculation.calculateHistoricalAccuracy(
      validRecords,
      incrementalData,
      'total',
    );
    const total = this.predictionCalculation.buildPrediction(
      dailyRates,
      ratesWithMonths,
      validRecords,
      'L',
      accuracyData,
    );

    // Category predictions
    const keys = [
      'bathroomWarm',
      'kitchenWarm',
      'bathroomCold',
      'kitchenCold',
      'bathroomTotal',
      'kitchenTotal',
      'warmTotal',
      'coldTotal',
      ...this.collectWaterExtraKeys(validRecords),
    ];
    const categories = this.buildCategoryPredictions(validRecords, incrementalData, keys, 'L');

    const result: MultiPredictionResult = { total, categories };
    this.waterCache.set(records, { length: records.length, result });
    return result;
  }

  /**
   * Generate predictions for electricity consumption.
   * @param records - Historical electricity consumption records (sorted by date ascending)
   * @returns MultiPredictionResult or null if insufficient data
   */
  predictElectricity(records: ElectricityRecord[]): MultiPredictionResult | null {
    if (records.length < MIN_RECORDS_FOR_PREDICTION) return null;

    const cached = this.electricityCache.get(records);
    if (cached?.length === records.length) {
      return cached.result;
    }

    const validRecords = this.filterValidDates(records);
    if (validRecords.length < MIN_RECORDS_FOR_PREDICTION) {
      this.electricityCache.set(records, { length: records.length, result: null });
      return null;
    }

    const incrementalData = this.calculationService.calculateIncrementalData(validRecords);
    const ratesWithMonths = this.predictionCalculation.calculateDailyRatesWithMonths(
      validRecords,
      incrementalData,
      'total',
    );
    const dailyRates = ratesWithMonths.map((r) => r.rate);

    if (dailyRates.length < 2) {
      this.electricityCache.set(records, { length: records.length, result: null });
      return null;
    }

    const accuracyData = this.predictionCalculation.calculateHistoricalAccuracy(
      validRecords,
      incrementalData,
      'total',
    );
    const total = this.predictionCalculation.buildPrediction(
      dailyRates,
      ratesWithMonths,
      validRecords,
      'kWh',
      accuracyData,
    );
    const result: MultiPredictionResult = { total };
    this.electricityCache.set(records, { length: records.length, result });
    return result;
  }

  /**
   * Generate predictions for heating consumption.
   * @param records - Historical heating consumption records (sorted by date ascending)
   * @param ignoredSpikes - Optional confirmed new-room spike entries to exclude from deltas
   * @returns MultiPredictionResult or null if insufficient data
   */
  predictHeating(
    records: DynamicHeatingRecord[],
    ignoredSpikes?: { date: string; roomId: string }[],
  ): MultiPredictionResult | null {
    if (records.length < MIN_RECORDS_FOR_PREDICTION) return null;

    const spikesKey =
      ignoredSpikes && ignoredSpikes.length > 0
        ? ignoredSpikes.map((s) => `${s.date}:${s.roomId}`).join('|')
        : '';
    const cacheKey = `${records.length}:${spikesKey}`;
    let cachedByRecs = this.heatingCache.get(records);
    if (cachedByRecs?.has(cacheKey)) {
      return cachedByRecs.get(cacheKey) ?? null;
    }

    const setHeatingCache = (
      result: MultiPredictionResult | null,
    ): MultiPredictionResult | null => {
      if (!cachedByRecs) {
        cachedByRecs = new Map<string, MultiPredictionResult | null>();
        this.heatingCache.set(records, cachedByRecs);
      }
      cachedByRecs.set(cacheKey, result);
      return result;
    };

    const validRecords = this.filterValidDates(records);
    if (validRecords.length < MIN_RECORDS_FOR_PREDICTION) {
      return setHeatingCache(null);
    }

    const incrementalData = this.calculationService.calculateIncrementalData(
      validRecords,
      ignoredSpikes,
    );

    // Total prediction
    const ratesWithMonths = this.predictionCalculation.calculateDailyRatesWithMonths(
      validRecords,
      incrementalData,
      'total',
    );
    const dailyRates = ratesWithMonths.map((r) => r.rate);
    if (dailyRates.length < 2) {
      return setHeatingCache(null);
    }

    const accuracyData = this.predictionCalculation.calculateHistoricalAccuracy(
      validRecords,
      incrementalData,
      'total',
    );
    const total = this.predictionCalculation.buildPrediction(
      dailyRates,
      ratesWithMonths,
      validRecords,
      'kWh',
      accuracyData,
      true,
    );

    // Category predictions (rooms)
    const roomIds = this.collectRoomIds(validRecords);
    const categories = this.buildCategoryPredictions(
      validRecords,
      incrementalData,
      roomIds,
      'kWh',
      true,
    );

    return setHeatingCache({ total, categories });
  }

  private recordExtraMeterTemperatures(
    extra: NonNullable<ConsumptionRecord['extraMeters']>,
    meterTemps: Map<string, { hasWarm: boolean; hasCold: boolean }>,
  ): void {
    for (const [id, reading] of Object.entries(extra)) {
      let entry = meterTemps.get(id);
      if (!entry) {
        entry = { hasWarm: false, hasCold: false };
        meterTemps.set(id, entry);
      }
      if (typeof reading?.warm === 'number' && !Number.isNaN(reading.warm)) {
        entry.hasWarm = true;
      }
      if (typeof reading?.cold === 'number' && !Number.isNaN(reading.cold)) {
        entry.hasCold = true;
      }
    }
  }

  private collectWaterExtraKeys(records: ConsumptionRecord[]): string[] {
    const meterTemps = new Map<string, { hasWarm: boolean; hasCold: boolean }>();
    for (const record of records) {
      if (record.extraMeters) {
        this.recordExtraMeterTemperatures(record.extraMeters, meterTemps);
      }
    }

    const keys: string[] = [];
    for (const [id, { hasWarm, hasCold }] of meterTemps.entries()) {
      keys.push(`extra:${id}`);
      if (hasWarm && hasCold) {
        keys.push(buildExtraWaterFieldKey(id, 'warm'), buildExtraWaterFieldKey(id, 'cold'));
      }
    }
    return keys;
  }

  private collectRoomIds(records: DynamicHeatingRecord[]): Set<string> {
    const roomIds = new Set<string>();
    for (const record of records) {
      if (!record.rooms) continue;
      for (const id of Object.keys(record.rooms)) {
        roomIds.add(id);
      }
    }
    return roomIds;
  }

  private buildCategoryPredictions(
    validRecords: { date: Date | string }[],
    incrementalData: unknown[],
    keys: Iterable<string>,
    unit: string,
    isHeating = false,
  ): NonNullable<MultiPredictionResult['categories']> {
    const categories: NonNullable<MultiPredictionResult['categories']> = {};
    for (const key of keys) {
      const catRatesWithMonths = this.predictionCalculation.calculateDailyRatesWithMonths(
        validRecords,
        incrementalData,
        key,
      );
      const catDailyRates = catRatesWithMonths.map((r) => r.rate);
      if (catDailyRates.length >= 2) {
        const catAccuracy = this.predictionCalculation.calculateHistoricalAccuracy(
          validRecords,
          incrementalData,
          key,
        );
        categories[key] = this.predictionCalculation.buildPrediction(
          catDailyRates,
          catRatesWithMonths,
          validRecords,
          unit,
          catAccuracy,
          isHeating,
        );
      }
    }
    return categories;
  }

  private filterValidDates<T extends { date?: string | Date }>(records: T[]): T[] {
    const isValid = (r: T): boolean =>
      Boolean(
        r?.date &&
        !Number.isNaN(r.date instanceof Date ? r.date.getTime() : new Date(r.date).getTime()),
      );
    return records.every(isValid) ? records : records.filter(isValid);
  }
}
