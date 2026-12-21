import { Injectable } from '@angular/core';
import {
  STABLE_THRESHOLD,
  HEATING_OFF_SEASON_THRESHOLD,
  type PredictionConfidence,
  type PredictionTrend,
} from '../models/prediction.models';

/**
 * Pure statistical helper functions used by PredictionCalculationService.
 * Has no external Angular service dependencies.
 */
@Injectable({
  providedIn: 'root',
})
export class PredictionStatsService {
  /**
   * Weighted moving average that gives more importance to recent data
   * and blends with the regression prediction.
   */
  weightedMovingAverage(rates: number[], regressionPrediction: number): number {
    if (rates.length === 0) return regressionPrediction;

    // Take last N rates for the moving average (up to 6) without allocating a slice
    const windowSize = Math.min(rates.length, 6);
    const startIndex = rates.length - windowSize;

    // Linear weights: more recent = higher weight
    let weightedSum = 0;
    let totalWeight = 0;

    for (let i = 0; i < windowSize; i++) {
      const weight = i + 1; // 1, 2, 3, ... (latest has highest weight)
      weightedSum += rates[startIndex + i] * weight;
      totalWeight += weight;
    }

    const movingAvg = weightedSum / totalWeight;

    // Blend: 60% moving average + 40% regression for stability
    return movingAvg * 0.6 + regressionPrediction * 0.4;
  }

  /**
   * Calculate trend direction and percentage change.
   */
  calculateTrend(dailyRates: readonly number[]): {
    trend: PredictionTrend;
    trendPercentage: number;
  } {
    if (dailyRates.length < 2) {
      return { trend: 'stable', trendPercentage: 0 };
    }

    // Compare first half average to second half average without allocating slices
    const midpoint = Math.floor(dailyRates.length / 2);
    let firstSum = 0;
    for (let i = 0; i < midpoint; i++) {
      firstSum += dailyRates[i];
    }
    let secondSum = 0;
    for (let i = midpoint; i < dailyRates.length; i++) {
      secondSum += dailyRates[i];
    }

    const firstAvg = firstSum / midpoint;
    const secondAvg = secondSum / (dailyRates.length - midpoint);

    if (firstAvg === 0) {
      return {
        trend: secondAvg > 0 ? 'rising' : 'stable',
        trendPercentage: secondAvg > 0 ? 100 : 0,
      };
    }

    const percentageChange = ((secondAvg - firstAvg) / firstAvg) * 100;
    const roundedPercentage = Math.round(Math.abs(percentageChange));

    let trend: PredictionTrend;
    if (percentageChange > STABLE_THRESHOLD) {
      trend = 'rising';
    } else if (percentageChange < -STABLE_THRESHOLD) {
      trend = 'falling';
    } else {
      trend = 'stable';
    }

    return { trend, trendPercentage: roundedPercentage };
  }

  /**
   * Calculate trend direction, percentage change, and baseline daily rate,
   * accounting for heating off-season months when evaluating heating data.
   * Shared by Smart Predictions and Consumption Motivation so both always agree.
   */
  calculateTrendWithSeasonality(
    ratesWithMonths: readonly { rate: number; month: number }[],
    isHeating = false,
    offSeasonMonths?: ReadonlySet<number>,
  ): {
    trend: PredictionTrend;
    trendPercentage: number;
    baselineRate: number;
    isOffSeasonZero: boolean;
  } {
    if (ratesWithMonths.length < 2) {
      return { trend: 'stable', trendPercentage: 0, baselineRate: 0, isOffSeasonZero: false };
    }

    let pool = ratesWithMonths;
    if (isHeating) {
      const resolvedOffSeason = offSeasonMonths ?? this.detectOffSeasonMonths(ratesWithMonths);
      const latest = ratesWithMonths.at(-1)!;
      if (resolvedOffSeason.has(latest.month) && latest.rate === 0) {
        return { trend: 'stable', trendPercentage: 0, baselineRate: 0, isOffSeasonZero: true };
      }
      const activeEntries = ratesWithMonths.filter((entry) => !resolvedOffSeason.has(entry.month));
      if (activeEntries.length >= 2) {
        pool = activeEntries;
      }
    }

    const rates = pool.map((entry) => entry.rate);
    const midpoint = Math.floor(rates.length / 2);
    let firstSum = 0;
    for (let i = 0; i < midpoint; i++) {
      firstSum += rates[i];
    }
    const baselineRate = midpoint > 0 ? firstSum / midpoint : 0;
    const { trend, trendPercentage } = this.calculateTrend(rates);

    return { trend, trendPercentage, baselineRate, isOffSeasonZero: false };
  }

  /**
   * Calculate confidence level based on data density and variance.
   */
  calculateConfidence(
    dailyRates: number[],
    records: { date: Date | string }[],
  ): PredictionConfidence {
    // Factor 1: Number of data points
    let dataScore = 1;
    if (dailyRates.length >= 10) {
      dataScore = 3;
    } else if (dailyRates.length >= 6) {
      dataScore = 2;
    }

    // Factor 2: Variance (coefficient of variation)
    const mean = dailyRates.reduce((s, v) => s + v, 0) / dailyRates.length;
    let varianceScore = 1;
    if (mean > 0) {
      const variance =
        dailyRates.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / dailyRates.length;
      const cv = Math.sqrt(variance) / mean;
      if (cv < 0.3) {
        varianceScore = 3;
      } else if (cv < 0.6) {
        varianceScore = 2;
      }
    }

    // Factor 3: Recency (how recent is the last data point)
    const lastDate = new Date(records.at(-1)!.date);
    const daysSinceLastRecord = (Date.now() - lastDate.getTime()) / (1000 * 3600 * 24);
    let recencyScore = 1;
    if (daysSinceLastRecord < 45) {
      recencyScore = 3;
    } else if (daysSinceLastRecord < 90) {
      recencyScore = 2;
    }

    const totalScore = dataScore + varianceScore + recencyScore;

    if (totalScore >= 7) return 'high';
    if (totalScore >= 5) return 'medium';
    return 'low';
  }

  /**
   * Calculate per-month seasonal daily rates from historical data.
   * For each calendar month (0=Jan … 11=Dec), computes the average daily rate
   * from all readings that fall in that month. For months with no data,
   * interpolates from neighboring months. Returns an array of 12 entries
   * with expected/min/max.
   */
  calculateMonthlyRates(
    ratesWithMonths: { rate: number; month: number }[],
    overallMean: number,
    overallSd: number,
  ): { expected: number; min: number; max: number }[] {
    const format = (v: number): number => {
      if (v < 100) return Math.round(v * 10) / 10;
      return Math.round(v);
    };

    // Group rates by month
    const monthBuckets: number[][] = Array.from({ length: 12 }, () => []);
    for (const { rate, month } of ratesWithMonths) {
      monthBuckets[month].push(rate);
    }

    // Count how many months have data
    const monthsWithData = monthBuckets.filter((b) => b.length > 0).length;

    // If fewer than 6 months have data, seasonal patterns aren't reliable —
    // fall back to flat rate for all months
    if (monthsWithData < 6) {
      const effectiveSd = Math.min(Math.max(overallSd, overallMean * 0.1), overallMean * 0.5);
      return Array.from({ length: 12 }, () => ({
        expected: format(overallMean),
        min: format(Math.max(0, overallMean - effectiveSd)),
        max: format(overallMean + effectiveSd),
      }));
    }

    // Compute raw monthly averages (null for months with no data)
    const rawMonthlyAvg: (number | null)[] = monthBuckets.map((bucket) =>
      bucket.length > 0 ? bucket.reduce((s, v) => s + v, 0) / bucket.length : null,
    );

    // Interpolate missing months from nearest neighbors (circular)
    const monthlyAvg: number[] = rawMonthlyAvg.map((avg, i) => {
      if (avg !== null) return avg;

      // Find nearest non-null neighbors in both directions
      let leftDist = 0;
      let rightDist = 0;
      let leftVal = overallMean;
      let rightVal = overallMean;

      for (let d = 1; d <= 6; d++) {
        const li = (i - d + 12) % 12;
        if (rawMonthlyAvg[li] !== null) {
          leftVal = rawMonthlyAvg[li]!;
          leftDist = d;
          break;
        }
      }
      for (let d = 1; d <= 6; d++) {
        const ri = (i + d) % 12;
        if (rawMonthlyAvg[ri] !== null) {
          rightVal = rawMonthlyAvg[ri]!;
          rightDist = d;
          break;
        }
      }

      if (leftDist === 0 && rightDist === 0) return overallMean;
      if (leftDist === 0) return rightVal;
      if (rightDist === 0) return leftVal;

      // Weighted interpolation based on distance
      const totalDist = leftDist + rightDist;
      return (leftVal * rightDist + rightVal * leftDist) / totalDist;
    });

    // Compute per-month standard deviations for min/max bounds
    return monthlyAvg.map((avg, i) => {
      const bucket = monthBuckets[i];
      let monthSd: number;

      if (bucket.length >= 2) {
        const variance = bucket.reduce((s, v) => s + Math.pow(v - avg, 2), 0) / bucket.length;
        monthSd = Math.sqrt(variance);
      } else {
        // Use overall SD scaled proportionally
        monthSd = overallSd * (avg / (overallMean || 1));
      }

      // Clamp the SD
      const effectiveSd = Math.min(Math.max(monthSd, avg * 0.1), avg * 0.5);

      return {
        expected: format(avg),
        min: format(Math.max(0, avg - effectiveSd)),
        max: format(avg + effectiveSd),
      };
    });
  }

  /**
   * Detect heating off-season months from historical data.
   * Groups daily rates by calendar month and flags any month whose average rate
   * is below HEATING_OFF_SEASON_THRESHOLD (5%) of the peak month's rate.
   * Requires at least 6 months with data to avoid false detection.
   * Works for both hemispheres since detection is purely data-driven.
   */
  detectOffSeasonMonths(ratesWithMonths: readonly { rate: number; month: number }[]): Set<number> {
    const monthBuckets: number[][] = Array.from({ length: 12 }, () => []);
    for (const { rate, month } of ratesWithMonths) {
      monthBuckets[month].push(rate);
    }

    const monthsWithData = monthBuckets.filter((b) => b.length > 0).length;
    if (monthsWithData < 6) return new Set();

    const monthlyAvgs = monthBuckets.map((bucket) =>
      bucket.length > 0 ? bucket.reduce((s, v) => s + v, 0) / bucket.length : null,
    );

    const validAvgs = monthlyAvgs.filter((v): v is number => v !== null && v > 0);
    if (validAvgs.length === 0) return new Set();

    const peakRate = Math.max(...validAvgs);
    const offSeasonMonths = new Set<number>();

    for (let m = 0; m < 12; m++) {
      const avg = monthlyAvgs[m];
      if (avg !== null && avg < peakRate * HEATING_OFF_SEASON_THRESHOLD) {
        offSeasonMonths.add(m);
      }
    }

    return offSeasonMonths;
  }
}
