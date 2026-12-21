import { ChartConfiguration } from 'chart.js';
import { ConsumptionRecord, ComparisonData, AppChartDataset } from '../models/records.model';
import {
  sumNullable2,
  sumWaterColdTotal,
  sumWaterWarmTotal,
} from './water-chart-aggregation.utils';

export interface WaterCategoryConfig {
  key: 'bathroomWarm' | 'kitchenWarm' | 'bathroomCold' | 'kitchenCold';
  labelKey: string;
  avgLabelKey: string;
  color: string;
  bg: string;
  trendColor: string;
}

export interface PairedWaterCategoryConfig {
  categoryId: string;
  labelKey: string;
  trendPrefixKey: string;
  avgLabelKey: string;
  backgroundColor: string;
  borderColor: string;
  extractRecordSum: (r: ConsumptionRecord) => number | null;
  extractComparisonSum: (d: ComparisonData) => number | null;
}

export const WATER_DETAILED_CATEGORIES: WaterCategoryConfig[] = [
  {
    key: 'bathroomWarm',
    labelKey: 'CHART.BATHROOM_WARM',
    avgLabelKey: 'CHART.BATHROOM_WARM_AVG',
    color: '#ff9f40',
    bg: 'rgba(255, 159, 64, 0.1)',
    trendColor: '#ffcd56',
  },
  {
    key: 'kitchenWarm',
    labelKey: 'CHART.KITCHEN_WARM',
    avgLabelKey: 'CHART.KITCHEN_WARM_AVG',
    color: '#ff6384',
    bg: 'rgba(255, 99, 132, 0.1)',
    trendColor: '#ff6384',
  },
  {
    key: 'bathroomCold',
    labelKey: 'CHART.BATHROOM_COLD',
    avgLabelKey: 'CHART.BATHROOM_COLD_AVG',
    color: '#4bc0c0',
    bg: 'rgba(75, 192, 192, 0.1)',
    trendColor: '#4bc0c0',
  },
  {
    key: 'kitchenCold',
    labelKey: 'CHART.KITCHEN_COLD',
    avgLabelKey: 'CHART.KITCHEN_COLD_AVG',
    color: '#36a2eb',
    bg: 'rgba(54, 162, 235, 0.1)',
    trendColor: '#36a2eb',
  },
];

export const WATER_BY_ROOM_CATEGORIES: PairedWaterCategoryConfig[] = [
  {
    categoryId: 'kitchenTotal',
    labelKey: 'CHART.KITCHEN_TOTAL',
    trendPrefixKey: 'CHART.KITCHEN',
    avgLabelKey: 'CHART.KITCHEN_AVERAGE',
    backgroundColor: 'rgba(23, 162, 184, 0.5)',
    borderColor: '#17a2b8',
    extractRecordSum: (r) => sumNullable2(r.kitchenWarm, r.kitchenCold),
    extractComparisonSum: (d) => sumNullable2(d.kitchenWarm, d.kitchenCold),
  },
  {
    categoryId: 'bathroomTotal',
    labelKey: 'CHART.BATHROOM_TOTAL',
    trendPrefixKey: 'CHART.BATHROOM',
    avgLabelKey: 'CHART.BATHROOM_AVERAGE',
    backgroundColor: 'rgba(108, 117, 125, 0.5)',
    borderColor: '#6c757d',
    extractRecordSum: (r) => sumNullable2(r.bathroomWarm, r.bathroomCold),
    extractComparisonSum: (d) => sumNullable2(d.bathroomWarm, d.bathroomCold),
  },
];

export const WATER_BY_TYPE_CATEGORIES: PairedWaterCategoryConfig[] = [
  {
    categoryId: 'warmTotal',
    labelKey: 'CHART.WARM_WATER_TOTAL',
    trendPrefixKey: 'CHART.WARM_WATER_TOTAL',
    avgLabelKey: 'CHART.WARM_WATER_AVG',
    backgroundColor: 'rgba(255, 193, 7, 0.5)',
    borderColor: '#ffc107',
    extractRecordSum: (r) => sumWaterWarmTotal(r),
    extractComparisonSum: (d) => sumNullable2(d.kitchenWarm, d.bathroomWarm),
  },
  {
    categoryId: 'coldTotal',
    labelKey: 'CHART.COLD_WATER_TOTAL',
    trendPrefixKey: 'CHART.COLD_WATER_TOTAL',
    avgLabelKey: 'CHART.COLD_WATER_AVG',
    backgroundColor: 'rgba(108, 117, 125, 0.5)',
    borderColor: '#6c757d',
    extractRecordSum: (r) => sumWaterColdTotal(r),
    extractComparisonSum: (d) => sumNullable2(d.kitchenCold, d.bathroomCold),
  },
];

/**
 * Filter out datasets where all values are 0 (no data entered for that category).
 */
export function filterEmptyDatasets(
  datasets: ChartConfiguration['data']['datasets'],
): ChartConfiguration['data']['datasets'] {
  return datasets.filter((dataset) => {
    if (!dataset.data || !Array.isArray(dataset.data)) return true;
    return dataset.data.some(
      (value: unknown) =>
        value !== 0 &&
        value !== null &&
        value !== undefined &&
        !(typeof value === 'number' && Number.isNaN(value)),
    );
  });
}

interface PairedWaterSeriesItem {
  cat: PairedWaterCategoryConfig;
  data: (number | null)[];
  hasData: boolean;
}

function appendPairedTrendlines(
  datasets: AppChartDataset[],
  seriesList: readonly PairedWaterSeriesItem[],
  translateFn: (key: string) => string,
  generateTrendlineFn: (dataPoints: number[]) => number[],
): void {
  for (const { cat, data, hasData } of seriesList) {
    if (!hasData) continue;
    const trendData = generateTrendlineFn(data.map((v) => v || 0));
    datasets.push({
      data: trendData,
      label: `${translateFn(cat.trendPrefixKey)} ${translateFn('CHART.TRENDLINE')}`,
      type: 'line',
      borderColor: cat.borderColor,
      borderWidth: 2,
      borderDash: [3, 3],
      pointRadius: 0,
      fill: false,
      trendlineFor: cat.categoryId,
    } as AppChartDataset);
  }
}

function appendPairedComparisons(
  datasets: AppChartDataset[],
  seriesList: readonly PairedWaterSeriesItem[],
  comparisonData: ComparisonData[],
  translateFn: (key: string) => string,
): void {
  const firstComp = comparisonData[0];
  for (const { cat, hasData } of seriesList) {
    if (!hasData || !cat.avgLabelKey) continue;
    const avgVal = cat.extractComparisonSum(firstComp);
    if (avgVal === null) continue;
    datasets.push({
      type: 'line',
      label: translateFn(cat.avgLabelKey),
      data: new Array<number | null>(comparisonData.length).fill(avgVal),
      borderColor: cat.borderColor,
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      fill: false,
      tension: 0.4,
    });
  }
}

/**
 * Build datasets for a paired water chart view (by-room or by-type), including optional trendlines and comparisons.
 */
export function buildPairedWaterViewDatasets(params: {
  recs: ConsumptionRecord[];
  categories: PairedWaterCategoryConfig[];
  suffix: string;
  showComparison: boolean;
  comparisonData: ComparisonData[];
  showTrendline?: boolean;
  translateFn: (key: string) => string;
  generateTrendlineFn: (dataPoints: number[]) => number[];
}): ChartConfiguration['data']['datasets'] {
  const {
    recs,
    categories,
    suffix,
    showComparison,
    comparisonData,
    showTrendline,
    translateFn,
    generateTrendlineFn,
  } = params;

  const seriesList: PairedWaterSeriesItem[] = categories.map((cat) => {
    const data = recs.map((r) => cat.extractRecordSum(r));
    const hasData = data.some((val) => (val || 0) > 0);
    return { cat, data, hasData };
  });

  const datasets: AppChartDataset[] = seriesList.map(({ cat, data }) => ({
    data,
    label: translateFn(cat.labelKey) + suffix,
    backgroundColor: cat.backgroundColor,
    borderColor: cat.borderColor,
    borderWidth: 1,
    tension: 0.4,
    categoryId: cat.categoryId,
  }));

  if (showTrendline && recs.length >= 2) {
    appendPairedTrendlines(datasets, seriesList, translateFn, generateTrendlineFn);
  }

  if (showComparison && comparisonData.length > 0) {
    appendPairedComparisons(datasets, seriesList, comparisonData, translateFn);
  }

  return filterEmptyDatasets(datasets);
}
