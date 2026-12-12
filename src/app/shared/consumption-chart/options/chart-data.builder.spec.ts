import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildConsumptionChartData, BuildChartDataParams } from './chart-data.builder';
import type { ChartDataService } from '../../../services/chart-data.service';
import type { LanguageService } from '../../../services/language.service';
import type { ChartDataPoint } from '../../../models/consumption-chart.model';
import type { MultiPredictionResult, PredictionResult } from '../../../models/prediction.models';

describe('chart-data.builder', () => {
  let chartDataServiceMock: {
    calculateIncrementalData: ReturnType<typeof vi.fn>;
    getWaterChartData: ReturnType<typeof vi.fn>;
    getElectricityChartData: ReturnType<typeof vi.fn>;
    getHeatingChartData: ReturnType<typeof vi.fn>;
  };
  let languageServiceMock: {
    formatDate: ReturnType<typeof vi.fn>;
    translate: ReturnType<typeof vi.fn>;
  };
  let baseParams: BuildChartDataParams;

  const sampleRecords: ChartDataPoint[] = [
    {
      date: new Date('2024-01-15'),
      kitchenWarm: 10,
      kitchenCold: 20,
      bathroomWarm: 5,
      bathroomCold: 15,
    },
    {
      date: new Date('2024-02-15'),
      kitchenWarm: 15,
      kitchenCold: 25,
      bathroomWarm: 8,
      bathroomCold: 18,
    },
  ];

  beforeEach(() => {
    chartDataServiceMock = {
      calculateIncrementalData: vi.fn().mockReturnValue(sampleRecords),
      getWaterChartData: vi.fn().mockReturnValue({ labels: ['Jan', 'Feb'], datasets: [] }),
      getElectricityChartData: vi.fn().mockReturnValue({ labels: ['Jan', 'Feb'], datasets: [] }),
      getHeatingChartData: vi.fn().mockReturnValue({ labels: ['Jan', 'Feb'], datasets: [] }),
    };

    languageServiceMock = {
      formatDate: vi.fn().mockReturnValue('Jan 15'),
      translate: vi.fn((key: string) => key),
    };

    baseParams = {
      chartDataService: chartDataServiceMock as unknown as ChartDataService,
      languageService: languageServiceMock as unknown as LanguageService,
      chartType: 'water',
      records: sampleRecords,
      view: 'total',
      mode: 'total',
      ignoredSpikes: [],
      showTrendline: true,
      showAverageComparison: true,
      country: 'DE',
      familySize: 3,
      roomNames: ['Living Room'],
      roomIds: ['living'],
      roomColors: [{ border: '#f00', bg: 'rgba(255,0,0,0.2)' }],
      prediction: null,
      predictionPeriod: 30,
      showPredictions: false,
      showPastForecast: false,
    };
  });

  it('should build water chart data in total mode without calling calculateIncrementalData', () => {
    const result = buildConsumptionChartData(baseParams);

    expect(chartDataServiceMock.calculateIncrementalData).not.toHaveBeenCalled();
    expect(chartDataServiceMock.getWaterChartData).toHaveBeenCalledWith(
      expect.objectContaining({
        view: 'total',
        mode: 'total',
        showTrendline: true,
        showAverageComparison: true,
        country: 'DE',
        familySize: 3,
      }),
    );
    expect(result.labels).toEqual(['Jan', 'Feb']);
  });

  it('should build electricity chart data in total mode', () => {
    buildConsumptionChartData({ ...baseParams, chartType: 'electricity' });

    expect(chartDataServiceMock.getElectricityChartData).toHaveBeenCalledWith(
      expect.objectContaining({
        view: 'total',
        mode: 'total',
        country: 'DE',
        familySize: 3,
      }),
    );
  });

  it('should build home chart data using getWaterChartData with trendline and average disabled', () => {
    buildConsumptionChartData({ ...baseParams, chartType: 'home' });

    expect(chartDataServiceMock.getWaterChartData).toHaveBeenCalledWith(
      expect.objectContaining({
        showTrendline: false,
        showAverageComparison: false,
        country: '',
        familySize: 0,
      }),
    );
  });

  it('should build heating chart data with room metadata', () => {
    buildConsumptionChartData({ ...baseParams, chartType: 'heating' });

    expect(chartDataServiceMock.getHeatingChartData).toHaveBeenCalledWith(
      expect.objectContaining({
        roomNames: ['Living Room'],
        roomIds: ['living'],
        roomColors: [{ border: '#f00', bg: 'rgba(255,0,0,0.2)' }],
        country: 'DE',
      }),
    );
  });

  it('should call calculateIncrementalData when mode is incremental', () => {
    const spikes = [{ date: '2024-02-15', roomId: 'living' }];
    buildConsumptionChartData({
      ...baseParams,
      mode: 'incremental',
      ignoredSpikes: spikes,
    });

    expect(chartDataServiceMock.calculateIncrementalData).toHaveBeenCalledWith(
      sampleRecords,
      spikes,
    );
  });

  it('should align past forecast using fullRecords and leave future prediction slots null', () => {
    const fullRecords: ChartDataPoint[] = [
      {
        date: new Date('2024-01-15'),
        kitchenWarm: 10,
        kitchenCold: 20,
        bathroomWarm: 5,
        bathroomCold: 15,
      },
      {
        date: new Date('2024-02-15'),
        kitchenWarm: 15,
        kitchenCold: 25,
        bathroomWarm: 8,
        bathroomCold: 18,
      },
      {
        date: new Date('2024-03-15'),
        kitchenWarm: 20,
        kitchenCold: 30,
        bathroomWarm: 10,
        bathroomCold: 20,
      },
      {
        date: new Date('2024-04-15'),
        kitchenWarm: 25,
        kitchenCold: 35,
        bathroomWarm: 12,
        bathroomCold: 22,
      },
      {
        date: new Date('2024-05-15'),
        kitchenWarm: 30,
        kitchenCold: 40,
        bathroomWarm: 14,
        bathroomCold: 24,
      },
      {
        date: new Date('2024-06-15'),
        kitchenWarm: 35,
        kitchenCold: 45,
        bathroomWarm: 16,
        bathroomCold: 26,
      },
    ];
    const windowedRecords = fullRecords.slice(4); // May, Jun
    chartDataServiceMock.getWaterChartData.mockReturnValue({
      labels: ['May 15', 'Jun 15'],
      datasets: [{ label: 'Total', data: [48, 52] }],
    });

    const totalPrediction: PredictionResult = {
      daily30: 50,
      daily30Min: 40,
      daily30Max: 60,
      daily90: 49,
      daily90Min: 39,
      daily90Max: 59,
      dailyHalfYear: 48,
      dailyHalfYearMin: 38,
      dailyHalfYearMax: 58,
      dailyYear: 47,
      dailyYearMin: 37,
      dailyYearMax: 57,
      dailyDecade: 46,
      dailyDecadeMin: 36,
      dailyDecadeMax: 56,
      monthlyRates: [],
      trend: 'stable',
      trendPercentage: 0,
      confidence: 'medium',
      averageDaily: 48,
      unit: 'L',
      historicalPredictions: [null, null, null, null, 45, 51],
    };
    const prediction: MultiPredictionResult = { total: totalPrediction };

    const result = buildConsumptionChartData({
      ...baseParams,
      mode: 'incremental',
      records: windowedRecords,
      fullRecords,
      prediction,
      predictionPeriod: 90,
      showPredictions: true,
      showPastForecast: true,
    });

    const pastDataset = result.datasets.find((ds) => ds.label?.includes('CHART.PAST_FORECAST'));
    expect(pastDataset).toBeDefined();
    expect(pastDataset?.data).toEqual([45, 51, null, null, null]);
  });
});
