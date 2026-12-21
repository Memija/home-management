import { AppChartDataset } from '../../../models/records.model';
import { ChartDataPoint } from '../../../models/consumption-chart.model';
import { MultiPredictionResult } from '../../../models/prediction.models';
import { LanguageService } from '../../../services/language.service';
import { buildPastForecastSeries, generatePredictionData } from './chart-prediction-series.utils';
import {
  WATER_CATEGORY_COLORS,
  PREDICTION_THEME_COLORS,
  PAST_FORECAST_COLOR,
} from './chart-prediction.constants';
import {
  PredictionBuilderDeps,
  PredictionSeriesData,
  SubcategoryPredictionContext,
} from './chart-prediction.types';

export function drawTotalPredictions(
  datasets: AppChartDataset[],
  labels: string[],
  pred: MultiPredictionResult,
  deps: PredictionBuilderDeps,
  originalLabelsLength: number,
  predictionMonths: number,
  lastRecordDate: Date,
): void {
  const theme = PREDICTION_THEME_COLORS[deps.chartType] ?? PREDICTION_THEME_COLORS.water;
  const color = theme.primary;
  const fillBgColor = theme.fill;

  const { predDataExpected, predDataMin, predDataMax } = generatePredictionData(
    datasets[0].data as (number | null)[],
    pred.total,
    originalLabelsLength,
    predictionMonths,
    lastRecordDate,
    deps.predictionPeriod,
    deps.chartType,
  );

  if (deps.showPredictions) {
    datasets.push(
      {
        label: deps.languageService.translate('PREDICTIONS.MIN'),
        data: predDataMin as (number | null)[],
        type: 'line',
        borderColor: 'rgba(0, 0, 0, 0)',
        backgroundColor: 'rgba(0, 0, 0, 0)',
        borderWidth: 0,
        pointRadius: 0,
        pointHitRadius: 0,
        fill: false,
        tension: 0.4,
        spanGaps: true,
      },
      {
        label: deps.languageService.translate('PREDICTIONS.MAX'),
        data: predDataMax as (number | null)[],
        type: 'line',
        borderColor: 'rgba(0, 0, 0, 0)',
        backgroundColor: fillBgColor,
        borderWidth: 0,
        pointRadius: 0,
        pointHitRadius: 0,
        fill: '-1',
        tension: 0.4,
        spanGaps: true,
      },
      {
        label: deps.languageService.translate('CHART.CONSUMPTION_PREDICTION'),
        data: predDataExpected as (number | null)[],
        type: 'line',
        borderColor: color,
        backgroundColor: 'rgba(0, 0, 0, 0)',
        borderDash: [4, 4],
        borderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: color,
        pointBorderColor: '#fff',
        fill: false,
        tension: 0.4,
        spanGaps: true,
      },
    );
  }

  if (deps.showPastForecast && pred.total.historicalPredictions) {
    const pastData = buildPastForecastSeries(
      pred.total.historicalPredictions,
      deps.getData(),
      deps.getFullData?.(),
      originalLabelsLength,
      labels.length,
    );

    datasets.push({
      label: deps.languageService.translate('CHART.PAST_FORECAST'),
      data: pastData as (number | null)[],
      type: 'line',
      borderColor: PAST_FORECAST_COLOR,
      backgroundColor: 'rgba(0, 0, 0, 0)',
      borderDash: [2, 2],
      borderWidth: 2,
      pointRadius: 2,
      pointHoverRadius: 4,
      pointBackgroundColor: PAST_FORECAST_COLOR,
      pointBorderColor: '#fff',
      fill: false,
      tension: 0.4,
      spanGaps: true,
    });
  }
}

export interface CategoryPredictionDatasetOptions {
  datasets: AppChartDataset[];
  categoryKey: string;
  color: string;
  shortLabel: string;
  predData: PredictionSeriesData;
  fillBgColor: string;
  deps: PredictionBuilderDeps;
  labels?: { minLabel?: string; maxLabel?: string; predictionLabel?: string };
}

export interface CategoryPastForecastDatasetOptions {
  datasets: AppChartDataset[];
  categoryKey: string;
  color: string;
  shortLabel: string;
  historicalPredictions: (number | null)[];
  displayedRecords: ChartDataPoint[];
  fullRecords?: ChartDataPoint[];
  originalLabelsLength: number;
  labelsLength: number;
  languageService: LanguageService;
  pastForecastLabel?: string;
}

export function pushCategoryPredictionDatasets(options: CategoryPredictionDatasetOptions): void {
  const { datasets, categoryKey, color, shortLabel, predData, fillBgColor, deps, labels } = options;
  const minLabel = labels?.minLabel ?? deps.languageService.translate('PREDICTIONS.MIN');
  const maxLabel = labels?.maxLabel ?? deps.languageService.translate('PREDICTIONS.MAX');
  const predictionLabel =
    labels?.predictionLabel ?? deps.languageService.translate('CHART.CONSUMPTION_PREDICTION');

  datasets.push(
    {
      label: minLabel,
      data: predData.predDataMin as (number | null)[],
      type: 'line',
      borderColor: 'rgba(0, 0, 0, 0)',
      backgroundColor: 'rgba(0, 0, 0, 0)',
      borderWidth: 0,
      pointRadius: 0,
      pointHitRadius: 0,
      fill: false,
      tension: 0.4,
      spanGaps: true,
      categoryId: categoryKey,
    } as AppChartDataset,
    {
      label: maxLabel,
      data: predData.predDataMax as (number | null)[],
      type: 'line',
      borderColor: 'rgba(0, 0, 0, 0)',
      backgroundColor: fillBgColor,
      borderWidth: 0,
      pointRadius: 0,
      pointHitRadius: 0,
      fill: '-1',
      tension: 0.4,
      spanGaps: true,
      categoryId: categoryKey,
    } as AppChartDataset,
    {
      label: `${shortLabel} - ${predictionLabel}`,
      data: predData.predDataExpected as (number | null)[],
      type: 'line',
      borderColor: color,
      backgroundColor: 'rgba(0, 0, 0, 0)',
      borderDash: [4, 4],
      borderWidth: 2,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointBackgroundColor: color,
      pointBorderColor: '#fff',
      fill: false,
      tension: 0.4,
      spanGaps: true,
      categoryId: categoryKey,
    } as AppChartDataset,
  );
}

export function pushCategoryPastForecastDataset(options: CategoryPastForecastDatasetOptions): void {
  const {
    datasets,
    categoryKey,
    color,
    shortLabel,
    historicalPredictions,
    displayedRecords,
    fullRecords,
    originalLabelsLength,
    labelsLength,
    languageService,
    pastForecastLabel,
  } = options;
  const pastData = buildPastForecastSeries(
    historicalPredictions,
    displayedRecords,
    fullRecords,
    originalLabelsLength,
    labelsLength,
  );

  const resolvedPastForecastLabel =
    pastForecastLabel ?? languageService.translate('CHART.PAST_FORECAST');

  datasets.push({
    label: `${shortLabel} - ${resolvedPastForecastLabel}`,
    data: pastData as (number | null)[],
    type: 'line',
    borderColor: color,
    backgroundColor: 'rgba(0, 0, 0, 0)',
    borderDash: [2, 2],
    borderWidth: 1,
    pointRadius: 2,
    pointHoverRadius: 4,
    pointBackgroundColor: color,
    pointBorderColor: '#fff',
    fill: false,
    tension: 0.4,
    spanGaps: true,
    categoryId: categoryKey,
  } as AppChartDataset);
}

export function processSubcategoryDataset(
  ds: AppChartDataset,
  ctx: SubcategoryPredictionContext,
): void {
  if (ds.borderDash || ds.type === 'line' || !ds.categoryId) {
    return;
  }

  const categoryKey = ds.categoryId as string;
  const categoryPred = ctx.categories[categoryKey];
  if (!categoryPred) {
    return;
  }

  const color = (ds.borderColor as string) || WATER_CATEGORY_COLORS[categoryKey] || '#000';
  const shortLabel = ds.label ? ds.label.split('(')[0].trim() : '';

  if (ctx.deps.showPredictions) {
    const predData = generatePredictionData(
      ds.data as (number | null)[],
      categoryPred,
      ctx.originalLabelsLength,
      ctx.predictionMonths,
      ctx.lastRecordDate,
      ctx.deps.predictionPeriod,
      ctx.deps.chartType,
    );
    const fillBgColor = (ds.backgroundColor as string) || color + '20';
    pushCategoryPredictionDatasets({
      datasets: ctx.datasets,
      categoryKey,
      color,
      shortLabel,
      predData,
      fillBgColor,
      deps: ctx.deps,
      labels: ctx,
    });
  }

  if (ctx.deps.showPastForecast && categoryPred.historicalPredictions) {
    pushCategoryPastForecastDataset({
      datasets: ctx.datasets,
      categoryKey,
      color,
      shortLabel,
      historicalPredictions: categoryPred.historicalPredictions,
      displayedRecords: ctx.deps.getData(),
      fullRecords: ctx.deps.getFullData?.(),
      originalLabelsLength: ctx.originalLabelsLength,
      labelsLength: ctx.labels.length,
      languageService: ctx.deps.languageService,
      pastForecastLabel: ctx.pastForecastLabel,
    });
  }
}

export function drawSubcategoryPredictions(
  datasets: AppChartDataset[],
  labels: string[],
  pred: MultiPredictionResult,
  deps: PredictionBuilderDeps,
  originalLabelsLength: number,
  predictionMonths: number,
  lastRecordDate: Date,
): void {
  const categories = pred.categories || {};
  const ctx: SubcategoryPredictionContext = {
    datasets,
    labels,
    categories,
    deps,
    originalLabelsLength,
    predictionMonths,
    lastRecordDate,
    minLabel: deps.showPredictions ? deps.languageService.translate('PREDICTIONS.MIN') : undefined,
    maxLabel: deps.showPredictions ? deps.languageService.translate('PREDICTIONS.MAX') : undefined,
    predictionLabel: deps.showPredictions
      ? deps.languageService.translate('CHART.CONSUMPTION_PREDICTION')
      : undefined,
    pastForecastLabel: deps.showPastForecast
      ? deps.languageService.translate('CHART.PAST_FORECAST')
      : undefined,
  };

  const initialDatasetCount = datasets.length;
  for (let i = 0; i < initialDatasetCount; i++) {
    processSubcategoryDataset(datasets[i], ctx);
  }
}
