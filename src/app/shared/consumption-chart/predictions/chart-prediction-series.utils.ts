import { PredictionResult } from '../../../models/prediction.models';
import { ChartDataPoint } from '../../../models/consumption-chart.model';
import { parseSafeDate } from '../../../models/records.model';
import {
  DailyRates,
  PredictionPeriod,
  PredictionPoint,
  PredictionSeriesData,
} from './chart-prediction.types';

export function getPredictionMonths(predictionPeriod: PredictionPeriod): number {
  switch (predictionPeriod) {
    case 30:
      return 1;
    case 90:
      return 3;
    case 180:
      return 6;
    case 3650:
      return 120;
    default:
      return 12;
  }
}

export function findLastValueIndex(actualValues: (number | null)[]): {
  index: number;
  value: number;
} {
  for (let i = actualValues.length - 1; i >= 0; i--) {
    if (actualValues[i] !== null && actualValues[i] !== undefined) {
      return { index: i, value: actualValues[i] as number };
    }
  }
  return { index: -1, value: 0 };
}

export function getPredictionDailyRates(
  singlePred: PredictionResult,
  predictionPeriod: PredictionPeriod,
): DailyRates {
  switch (predictionPeriod) {
    case 30:
      return { rate: singlePred.daily30, min: singlePred.daily30Min, max: singlePred.daily30Max };
    case 90:
      return { rate: singlePred.daily90, min: singlePred.daily90Min, max: singlePred.daily90Max };
    case 180:
      return {
        rate: singlePred.dailyHalfYear,
        min: singlePred.dailyHalfYearMin,
        max: singlePred.dailyHalfYearMax,
      };
    case 3650:
      return {
        rate: singlePred.dailyDecade,
        min: singlePred.dailyDecadeMin,
        max: singlePred.dailyDecadeMax,
      };
    default:
      return {
        rate: singlePred.dailyYear,
        min: singlePred.dailyYearMin,
        max: singlePred.dailyYearMax,
      };
  }
}

export function calculatePredictionPoint(
  singlePred: PredictionResult,
  calendarMonth: number,
  rates: DailyRates,
  hasSeasonalData: boolean,
  chartType: string,
): PredictionPoint {
  if (
    chartType === 'heating' &&
    hasSeasonalData &&
    singlePred.monthlyRates![calendarMonth].expected === 0
  ) {
    return { expected: 0, min: 0, max: 0 };
  }

  if (hasSeasonalData) {
    const historicalAvg = singlePred.averageDaily || 1;
    const factor = rates.rate / historicalAvg;
    const factorMin = rates.min / historicalAvg;
    const factorMax = rates.max / historicalAvg;
    return {
      expected: Math.round(singlePred.monthlyRates![calendarMonth].expected * factor * 10) / 10,
      min: Math.round(singlePred.monthlyRates![calendarMonth].min * factorMin * 10) / 10,
      max: Math.round(singlePred.monthlyRates![calendarMonth].max * factorMax * 10) / 10,
    };
  }

  return {
    expected: Math.round(rates.rate * 10) / 10,
    min: Math.round(rates.min * 10) / 10,
    max: Math.round(rates.max * 10) / 10,
  };
}

export function generatePredictionData(
  actualValues: (number | null)[],
  singlePred: PredictionResult,
  originalLabelsLength: number,
  predictionMonths: number,
  lastRecordDate: Date,
  predictionPeriod: PredictionPeriod,
  chartType = 'water',
): PredictionSeriesData {
  const { index: lastValueIndex, value: lastValue } = findLastValueIndex(actualValues);
  const totalLength = originalLabelsLength + predictionMonths;
  const predDataExpected: (number | null)[] = new Array(totalLength).fill(null);
  const predDataMin: (number | null)[] = new Array(totalLength).fill(null);
  const predDataMax: (number | null)[] = new Array(totalLength).fill(null);

  if (lastValueIndex === -1) {
    return { predDataExpected, predDataMin, predDataMax };
  }

  predDataExpected[lastValueIndex] = lastValue;
  predDataMin[lastValueIndex] = lastValue;
  predDataMax[lastValueIndex] = lastValue;

  const hasSeasonalData = singlePred.monthlyRates?.length === 12;
  const rates = getPredictionDailyRates(singlePred, predictionPeriod);

  // Precompute the 12 monthly points (or single flat point) outside the loop
  const monthlyPoints: PredictionPoint[] | null = hasSeasonalData
    ? Array.from({ length: 12 }, (_, m) =>
        calculatePredictionPoint(singlePred, m, rates, true, chartType),
      )
    : null;
  const flatPoint: PredictionPoint | null = hasSeasonalData
    ? null
    : calculatePredictionPoint(singlePred, 0, rates, false, chartType);

  const baseMonth = lastRecordDate.getMonth();

  for (let i = lastValueIndex + 1; i < totalLength; i++) {
    const point: PredictionPoint = monthlyPoints
      ? monthlyPoints[(baseMonth + (i - lastValueIndex)) % 12]
      : flatPoint!;

    predDataExpected[i] = point.expected;
    predDataMin[i] = point.min;
    predDataMax[i] = point.max;
  }

  return { predDataExpected, predDataMin, predDataMax };
}

function filterValidDatePoints(records: ChartDataPoint[]): ChartDataPoint[] {
  const isValid = (record: ChartDataPoint): boolean =>
    Boolean(record?.date) && !Number.isNaN(parseSafeDate(record.date).getTime());
  return records.every(isValid) ? records : records.filter(isValid);
}

function copyPredictionsDirect(
  historicalPredictions: (number | null)[],
  historicalLimit: number,
  pastData: (number | null)[],
): void {
  for (let i = 0; i < historicalLimit; i++) {
    pastData[i] = historicalPredictions[i] ?? null;
  }
}

function alignPredictionsByTimestamp(
  historicalPredictions: (number | null)[],
  validSourceRecords: ChartDataPoint[],
  displayedRecords: ChartDataPoint[],
  historicalLimit: number,
  pastData: (number | null)[],
): void {
  const predictionByTimestamp = new Map<number, number | null>();
  for (let i = 0; i < validSourceRecords.length; i++) {
    const ts = parseSafeDate(validSourceRecords[i].date).getTime();
    if (!Number.isNaN(ts)) {
      predictionByTimestamp.set(ts, historicalPredictions[i] ?? null);
    }
  }

  for (let i = 0; i < historicalLimit; i++) {
    const ts = parseSafeDate(displayedRecords[i].date).getTime();
    pastData[i] = Number.isNaN(ts) ? null : (predictionByTimestamp.get(ts) ?? null);
  }
}

/**
 * Aligns historical backtest predictions to the chart's historical x-axis slots
 * (`0 .. originalLabelsLength - 1`) and keeps every future prediction slot
 * (`originalLabelsLength .. totalLabelsLength - 1`) strictly `null`.
 */
export function buildPastForecastSeries(
  historicalPredictions: (number | null)[],
  displayedRecords: ChartDataPoint[],
  fullRecords: ChartDataPoint[] | undefined,
  originalLabelsLength: number,
  totalLabelsLength: number,
): (number | null)[] {
  const pastData: (number | null)[] = new Array(totalLabelsLength).fill(null);
  const historicalLimit = Math.min(originalLabelsLength, totalLabelsLength);

  if (historicalLimit <= 0 || historicalPredictions.length === 0) {
    return pastData;
  }

  const validSourceRecords = filterValidDatePoints(fullRecords ?? displayedRecords);

  if (
    validSourceRecords.length === historicalPredictions.length &&
    displayedRecords.length === historicalLimit
  ) {
    if (validSourceRecords === displayedRecords) {
      copyPredictionsDirect(historicalPredictions, historicalLimit, pastData);
    } else {
      alignPredictionsByTimestamp(
        historicalPredictions,
        validSourceRecords,
        displayedRecords,
        historicalLimit,
        pastData,
      );
    }
    return pastData;
  }

  // Fallback when historicalPredictions length does not match source records:
  // align trailing historical predictions strictly within the historical range.
  const startOffset = Math.max(0, historicalPredictions.length - historicalLimit);
  const copyCount = Math.min(historicalPredictions.length, historicalLimit);
  for (let i = 0; i < copyCount; i++) {
    pastData[i] = historicalPredictions[startOffset + i] ?? null;
  }

  return pastData;
}
