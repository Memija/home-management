import { describe, it, expect, vi } from 'vitest';
import { appendPredictionDatasets, PredictionBuilderDeps } from './chart-prediction.builder';
import { ChartConfiguration } from 'chart.js';
import { LanguageService } from '../../../services/language.service';
import { PredictionResult, MultiPredictionResult } from '../../../models/prediction.models';
import { ConsumptionRecord, AppChartDataset } from '../../../models/records.model';

interface ExtendedDataset {
  label?: string;
  data?: (number | null)[];
  borderColor?: string;
  borderDash?: number[];
  borderWidth?: number;
  isPredictionExtension?: boolean;
  categoryId?: string;
}

// ─── Test helpers ─────────────────────────────────────────────────────────────

const makeLangService = (): LanguageService =>
  ({
    translate: vi.fn().mockImplementation((key: string) => key),
    formatDate: vi
      .fn()
      .mockImplementation((_d: Date, opts: Intl.DateTimeFormatOptions) =>
        opts.year ? 'Feb 2024' : 'Feb',
      ),
  }) as unknown as LanguageService;

const makeRec = (dateStr: string): ConsumptionRecord => ({
  date: new Date(dateStr),
  kitchenWarm: 10,
  kitchenCold: 20,
  bathroomWarm: 5,
  bathroomCold: 15,
});

const makePrediction = (overrides: Partial<PredictionResult> = {}): PredictionResult => ({
  daily30: 50,
  daily30Min: 40,
  daily30Max: 60,
  daily90: 48,
  daily90Min: 38,
  daily90Max: 58,
  dailyHalfYear: 47,
  dailyHalfYearMin: 37,
  dailyHalfYearMax: 57,
  dailyYear: 46,
  dailyYearMin: 36,
  dailyYearMax: 56,
  dailyDecade: 45,
  dailyDecadeMin: 35,
  dailyDecadeMax: 55,
  monthlyRates: [],
  trend: 'stable',
  trendPercentage: 0,
  confidence: 'medium',
  averageDaily: 48,
  unit: 'L',
  ...overrides,
});

const makeMultiPrediction = (
  overrides?: Partial<PredictionResult>,
  categories?: Record<string, PredictionResult>,
): MultiPredictionResult => ({
  total: makePrediction(overrides),
  categories,
});

/** Minimal chart data with a single bar dataset */
const makeChartData = (
  dataValues: (number | null)[],
  labels?: string[],
): ChartConfiguration['data'] => ({
  labels: labels ?? dataValues.map((_, i) => `Label${i}`),
  datasets: [{ data: dataValues, label: 'Total' }],
});

const makeDeps = (overrides: Partial<PredictionBuilderDeps> = {}): PredictionBuilderDeps => ({
  languageService: makeLangService(),
  chartType: 'water',
  currentView: () => 'total',
  getData: () => [makeRec('2024-01-15'), makeRec('2024-02-15')],
  prediction: makeMultiPrediction(),
  predictionPeriod: 30,
  showPredictions: true,
  showPastForecast: false,
  ...overrides,
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('appendPredictionDatasets', () => {
  describe('early-exit conditions', () => {
    it('should return chart data unchanged when prediction is null', () => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(chartData, makeDeps({ prediction: null }));
      expect(result.datasets).toHaveLength(1);
      expect(result.labels).toHaveLength(2);
    });

    it('should return chart data unchanged when both showPredictions and showPastForecast are false', () => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(
        chartData,
        makeDeps({ showPredictions: false, showPastForecast: false }),
      );
      expect(result.datasets).toHaveLength(1);
    });

    it('should return chart data unchanged when datasets are empty', () => {
      const chartData: ChartConfiguration['data'] = { labels: [], datasets: [] };
      const result = appendPredictionDatasets(chartData, makeDeps());
      expect(result.datasets).toHaveLength(0);
    });
  });

  describe('showPredictions = true (total view)', () => {
    it('should add 3 prediction datasets (min, max, expected) for total view', () => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(chartData, makeDeps());
      // Original + min + max + expected
      expect(result.datasets).toHaveLength(4);
    });

    it.each([
      { period: 30, futureMonths: 1, total: 3 },
      { period: 90, futureMonths: 3, total: 5 },
      { period: 180, futureMonths: 6, total: 8 },
      { period: 365, futureMonths: 12, total: 14 },
      { period: 3650, futureMonths: 120, total: 122 },
    ] as const)(
      'should extend labels by $futureMonths month(s) for $period-day period',
      ({ period, total }) => {
        const chartData = makeChartData([10, 20]);
        const result = appendPredictionDatasets(chartData, makeDeps({ predictionPeriod: period }));
        expect(result.labels).toHaveLength(total);
      },
    );

    it.each([
      { chartType: 'electricity' as const, color: '#ffc107', desc: 'yellow' },
      { chartType: 'heating' as const, color: '#f57c00', desc: 'orange' },
      { chartType: 'water' as const, color: '#1976d2', desc: 'blue' },
    ])('should use $desc color for $chartType chart predictions', ({ chartType, color }) => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(
        chartData,
        makeDeps({ chartType, currentView: () => 'total' }),
      );
      const expectedDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      expect(expectedDataset?.borderColor).toBe(color);
    });

    it('expected dataset should have dashed border [4, 4]', () => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(chartData, makeDeps());
      const expectedDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      expect(expectedDataset?.borderDash).toEqual([4, 4]);
    });

    it('min dataset should be transparent', () => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(chartData, makeDeps());
      const minDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('PREDICTIONS.MIN'),
      );
      expect(minDataset?.borderColor).toBe('rgba(0, 0, 0, 0)');
    });

    it('prediction data arrays should start with null for past positions', () => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(chartData, makeDeps({ predictionPeriod: 30 }));
      const expectedDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      // First element at index 0 should be null (only index 1 = last actual, index 2 = future)
      expect((expectedDataset?.data as unknown[])[0]).toBeNull();
    });

    it('should anchor prediction at last actual data value', () => {
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(chartData, makeDeps({ predictionPeriod: 30 }));
      const expectedDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      // Index 1 = last actual value anchor
      expect((expectedDataset?.data as unknown[])[1]).toBe(20);
    });
  });

  describe('showPastForecast = true', () => {
    it('should add a past forecast dataset when historicalPredictions are available', () => {
      const pred = makeMultiPrediction();
      pred.total.historicalPredictions = [null, 45, 48];
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(
        chartData,
        makeDeps({ prediction: pred, showPredictions: false, showPastForecast: true }),
      );
      expect(result.datasets.some((ds) => ds.label?.includes('CHART.PAST_FORECAST'))).toBe(true);
    });

    it('should not add past forecast dataset when historicalPredictions are not available', () => {
      const pred = makeMultiPrediction();
      // No historicalPredictions set
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(
        chartData,
        makeDeps({ prediction: pred, showPredictions: false, showPastForecast: true }),
      );
      expect(result.datasets.every((ds) => !ds.label?.includes('CHART.PAST_FORECAST'))).toBe(true);
    });

    it('past forecast dataset should use purple color', () => {
      const pred = makeMultiPrediction();
      pred.total.historicalPredictions = [null, 45, 48];
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(
        chartData,
        makeDeps({ prediction: pred, showPredictions: false, showPastForecast: true }),
      );
      const pastDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.PAST_FORECAST'),
      );
      expect(pastDataset?.borderColor).toBe('#9333ea');
    });

    it('should align trailing historicalPredictions strictly within historical indices when lengths differ', () => {
      const pred = makeMultiPrediction();
      pred.total.historicalPredictions = [null, 45, 48];
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(
        chartData,
        makeDeps({ prediction: pred, showPredictions: false, showPastForecast: true }),
      );
      const pastDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.PAST_FORECAST'),
      );
      expect(pastDataset?.data).toEqual([45, 48]);
    });

    it('should keep past forecast strictly null in future prediction slots when showPredictions is true', () => {
      const fullRecords = [
        makeRec('2024-01-15'),
        makeRec('2024-02-15'),
        makeRec('2024-03-15'),
        makeRec('2024-04-15'),
        makeRec('2024-05-15'),
        makeRec('2024-06-15'),
      ];
      const pred = makeMultiPrediction();
      pred.total.historicalPredictions = [null, null, null, null, null, 52];
      const chartData = makeChartData([40, 42, 44, 46, 48, 50]);

      const result = appendPredictionDatasets(
        chartData,
        makeDeps({
          getData: () => fullRecords,
          getFullData: () => fullRecords,
          prediction: pred,
          predictionPeriod: 90,
          showPredictions: true,
          showPastForecast: true,
        }),
      );

      const pastDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.PAST_FORECAST'),
      );
      // 6 historical labels + 3 future months = 9 points; future indices [6, 7, 8] must be null
      expect(pastDataset?.data).toEqual([null, null, null, null, null, 52, null, null, null]);
    });

    it('should align past forecast to windowed records without spilling into future slots', () => {
      const fullRecords = [
        makeRec('2024-01-15'),
        makeRec('2024-02-15'),
        makeRec('2024-03-15'),
        makeRec('2024-04-15'),
        makeRec('2024-05-15'),
        makeRec('2024-06-15'),
        makeRec('2024-07-15'),
        makeRec('2024-08-15'),
      ];
      const windowedRecords = fullRecords.slice(5); // Jun, Jul, Aug (3 historical points)
      const pred = makeMultiPrediction();
      pred.total.historicalPredictions = [null, null, null, null, null, 51, 52, 53];
      const chartData = makeChartData([48, 50, 54]);

      const result = appendPredictionDatasets(
        chartData,
        makeDeps({
          getData: () => windowedRecords,
          getFullData: () => fullRecords,
          prediction: pred,
          predictionPeriod: 90, // 3 future months
          showPredictions: true,
          showPastForecast: true,
        }),
      );

      const pastDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.PAST_FORECAST'),
      );
      expect(result.labels).toHaveLength(6);
      expect(pastDataset?.data).toEqual([51, 52, 53, null, null, null]);
    });

    it('should align past forecast to monthly-aggregated records without spilling into future slots', () => {
      const fullRecords = [
        makeRec('2024-01-07'),
        makeRec('2024-01-28'),
        makeRec('2024-02-07'),
        makeRec('2024-02-28'),
        makeRec('2024-03-07'),
        makeRec('2024-03-28'),
      ];
      // Monthly aggregation keeps the last reading of each month
      const monthlyRecords = [fullRecords[1], fullRecords[3], fullRecords[5]];
      const pred = makeMultiPrediction();
      pred.total.historicalPredictions = [null, null, null, 41, 43, 47];
      const chartData = makeChartData([40, 42, 46]);

      const result = appendPredictionDatasets(
        chartData,
        makeDeps({
          getData: () => monthlyRecords,
          getFullData: () => fullRecords,
          prediction: pred,
          predictionPeriod: 90,
          showPredictions: true,
          showPastForecast: true,
        }),
      );

      const pastDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.PAST_FORECAST'),
      );
      expect(pastDataset?.data).toEqual([null, 41, 47, null, null, null]);
    });

    it('should never spill past forecast into future slots in fallback mode when getFullData is omitted', () => {
      const pred = makeMultiPrediction();
      pred.total.historicalPredictions = [null, null, 35, 40, 45, 48];
      const chartData = makeChartData([10, 20]);

      const result = appendPredictionDatasets(
        chartData,
        makeDeps({
          prediction: pred,
          predictionPeriod: 90,
          showPredictions: true,
          showPastForecast: true,
        }),
      );

      const pastDataset = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.PAST_FORECAST'),
      );
      expect(pastDataset?.data).toEqual([45, 48, null, null, null]);
    });
  });

  describe('trendline extension', () => {
    it('should extend trendline dataset into the prediction zone', () => {
      const trendlineLabel = 'CHART.TRENDLINE';
      const chartData: ChartConfiguration['data'] = {
        labels: ['Jan', 'Feb'],
        datasets: [
          { data: [10, 20], label: 'Total' },
          {
            data: [12, 18],
            label: trendlineLabel,
            borderColor: '#ff0000',
            borderWidth: 1.5,
          },
        ],
      };
      const deps = makeDeps({
        predictionPeriod: 30,
        showPredictions: true,
      });
      // Make translate return the key so trendline detection works
      (deps.languageService.translate as ReturnType<typeof vi.fn>).mockImplementation(
        (k: string) => k,
      );

      const result = appendPredictionDatasets(chartData, deps);
      const extensions = (result.datasets as ExtendedDataset[]).filter(
        (ds) => ds.isPredictionExtension,
      );
      expect(extensions).toHaveLength(1);
    });

    it('trendline extension should have a semi-transparent color (hex + 80)', () => {
      const chartData: ChartConfiguration['data'] = {
        labels: ['Jan', 'Feb'],
        datasets: [
          { data: [10, 20], label: 'Total' },
          {
            data: [12, 18],
            label: 'CHART.TRENDLINE',
            borderColor: '#ff0000',
            borderWidth: 1.5,
          },
        ],
      };
      const deps = makeDeps({ predictionPeriod: 30 });
      (deps.languageService.translate as ReturnType<typeof vi.fn>).mockImplementation(
        (k: string) => k,
      );

      const result = appendPredictionDatasets(chartData, deps);
      const ext = (result.datasets as ExtendedDataset[]).find((ds) => ds.isPredictionExtension);
      expect(ext?.borderColor).toBe('#ff000080');
    });

    it('trendline extension should use wider dash pattern [3, 6]', () => {
      const chartData: ChartConfiguration['data'] = {
        labels: ['Jan', 'Feb'],
        datasets: [
          { data: [10, 20], label: 'Total' },
          { data: [12, 18], label: 'CHART.TRENDLINE', borderColor: '#ff0000' },
        ],
      };
      const deps = makeDeps({ predictionPeriod: 30 });
      (deps.languageService.translate as ReturnType<typeof vi.fn>).mockImplementation(
        (k: string) => k,
      );

      const result = appendPredictionDatasets(chartData, deps);
      const ext = (result.datasets as ExtendedDataset[]).find((ds) => ds.isPredictionExtension);
      expect(ext?.borderDash).toEqual([3, 6]);
    });
  });

  describe('dataset isolation — original data not mutated', () => {
    it('should not mutate the input chartData object', () => {
      const original = makeChartData([10, 20]);
      const originalDatasetCount = original.datasets.length;
      const originalLabelCount = (original.labels as string[]).length;

      appendPredictionDatasets(original, makeDeps());

      expect(original.datasets).toHaveLength(originalDatasetCount);
      expect(original.labels).toHaveLength(originalLabelCount);
    });
  });

  describe('seasonal prediction rates', () => {
    it('should use seasonal monthly rates when available', () => {
      const monthlyRates = Array.from({ length: 12 }, (_, i) => ({
        expected: 40 + i,
        min: 30 + i,
        max: 50 + i,
      }));
      const pred = makeMultiPrediction({ monthlyRates, averageDaily: 48 });
      const chartData = makeChartData([10, 20]);
      const result = appendPredictionDatasets(
        chartData,
        makeDeps({ prediction: pred, predictionPeriod: 30 }),
      );
      // Should have prediction datasets added — seasonal path taken
      expect(result.datasets.length).toBeGreaterThan(1);
    });
  });

  describe('heating off-season in chart predictions', () => {
    it('should force prediction values to zero for months flagged as off-season in monthlyRates', () => {
      const monthlyRates = Array.from({ length: 12 }, (_, i) => ({
        expected: [4, 5, 6, 7, 8].includes(i) ? 0 : 50,
        min: [4, 5, 6, 7, 8].includes(i) ? 0 : 40,
        max: [4, 5, 6, 7, 8].includes(i) ? 0 : 60,
      }));

      // Use a yearly prediction (12 future months) so we cover all calendar months
      const pred = makeMultiPrediction({
        dailyYear: 50,
        dailyYearMin: 40,
        dailyYearMax: 60,
        averageDaily: 48,
        unit: 'kWh',
        monthlyRates,
      });

      // Start data in January so future months cover Feb through Jan next year
      const getData = () => [
        { ...makeRec('2024-01-15'), date: new Date(2024, 0, 15) },
        { ...makeRec('2024-02-15'), date: new Date(2024, 1, 15) },
      ];
      const chartData = makeChartData([10, 20]);
      const deps = makeDeps({
        chartType: 'heating',
        prediction: pred,
        predictionPeriod: 365,
        showPredictions: true,
        getData,
      });

      const result = appendPredictionDatasets(chartData, deps);

      // Find the expected prediction dataset
      const expectedDs = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      expect(expectedDs).toBeDefined();

      // The prediction dataset has: [null, anchor(20), then 12 future months]
      // Future months start from March 2024 (index 2) through Feb 2025 (index 13)
      // March=2, April=3, May=4(idx 4), Jun=5(idx 5), Jul=6(idx 6), Aug=7(idx 7), Sep=8(idx 8)
      // The future date for index i is Feb 2024 + (i - 1) months
      const data = expectedDs!.data as (number | null)[];

      // Check that off-season months have zero values
      for (let i = 2; i < data.length; i++) {
        if (data[i] === null) continue;
        const futureDate = new Date(2024, 1, 15); // last record date
        futureDate.setMonth(futureDate.getMonth() + (i - 1));
        const calMonth = futureDate.getMonth();

        if ([4, 5, 6, 7, 8].includes(calMonth)) {
          expect(data[i]).toBe(0);
        } else {
          expect(data[i]).toBeGreaterThan(0);
        }
      }
    });

    it('should NOT force prediction values to zero if monthlyRates are not zero (e.g. water)', () => {
      // Mock seasonal monthly rates: all > 0
      const monthlyRates = Array.from({ length: 12 }, () => ({
        expected: 50,
        min: 40,
        max: 60,
      }));

      const pred = makeMultiPrediction({
        dailyYear: 50,
        dailyYearMin: 40,
        dailyYearMax: 60,
        averageDaily: 48,
        monthlyRates,
      });
      const chartData = makeChartData([10, 20]);
      const deps = makeDeps({
        chartType: 'water',
        prediction: pred,
        predictionPeriod: 365,
        showPredictions: true,
      });

      const result = appendPredictionDatasets(chartData, deps);
      const expectedDs = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      expect(expectedDs).toBeDefined();

      const data = expectedDs!.data as (number | null)[];
      // All future prediction values should be non-zero
      const futureValues = data.slice(2).filter((v) => v !== null) as number[];
      expect(futureValues.every((v) => v > 0)).toBe(true);
    });
  });

  describe('country average comparison line extension', () => {
    it('should extend country average dataset with constant value into prediction zone', () => {
      const chartData: ChartConfiguration['data'] = {
        labels: ['Jan', 'Feb'],
        datasets: [
          { data: [10, 20], label: 'Total' },
          {
            data: [15, 15],
            label: 'Country Average',
            borderDash: [5, 5],
          },
        ],
      };
      const deps = makeDeps({ predictionPeriod: 30, showPredictions: true });
      const result = appendPredictionDatasets(chartData, deps);
      const avgDs = result.datasets.find((ds) => ds.label === 'Country Average');
      expect(avgDs).toBeDefined();
      expect(avgDs!.data).toEqual([15, 15, 15]);
    });
  });

  describe('subcategory predictions (non-total view)', () => {
    const makeSubcategoryChartData = () => ({
      labels: ['Jan', 'Feb'],
      datasets: [
        {
          data: [10, 20],
          label: 'Kitchen Warm (L)',
          borderColor: '#ff6384',
          categoryId: 'kitchenWarm',
        },
        {
          data: [5, 15],
          label: 'Kitchen Cold (L)',
          borderColor: '#36a2eb',
          categoryId: 'kitchenCold',
        },
      ],
    });

    it('should append prediction datasets (min, max, expected) for each subcategory', () => {
      const chartData = makeSubcategoryChartData();
      const pred = makeMultiPrediction(
        {},
        {
          kitchenWarm: makePrediction({ daily30: 25, daily30Min: 20, daily30Max: 30 }),
          kitchenCold: makePrediction({ daily30: 18, daily30Min: 15, daily30Max: 22 }),
        },
      );
      const deps = makeDeps({
        chartType: 'water',
        currentView: () => 'separate',
        prediction: pred,
        predictionPeriod: 30,
        showPredictions: true,
      });

      const result = appendPredictionDatasets(chartData, deps);

      // Each category gets: original + min + max + expected = 4 datasets per category (8 total)
      expect(result.datasets).toHaveLength(8);

      const kitchenWarmExpected = (result.datasets as ExtendedDataset[]).find(
        (ds) =>
          ds.categoryId === 'kitchenWarm' && ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      expect(kitchenWarmExpected).toBeDefined();
      expect(kitchenWarmExpected?.borderColor).toBe('#ff6384');
      // Starts with null, anchors at 20, then prediction
      expect((kitchenWarmExpected?.data as unknown[])[0]).toBeNull();
      expect((kitchenWarmExpected?.data as unknown[])[1]).toBe(20);
      expect((kitchenWarmExpected?.data as unknown[])[2]).toBe(25);
    });

    it('should use fallback category color from WATER_CATEGORY_COLORS when borderColor is absent', () => {
      const chartData = {
        labels: ['Jan', 'Feb'],
        datasets: [
          {
            data: [10, 20],
            label: 'Kitchen Warm',
            categoryId: 'kitchenWarm',
          },
        ],
      };
      const pred = makeMultiPrediction(
        {},
        {
          kitchenWarm: makePrediction({ daily30: 25 }),
        },
      );
      const deps = makeDeps({
        chartType: 'water',
        currentView: () => 'separate',
        prediction: pred,
        predictionPeriod: 30,
        showPredictions: true,
      });

      const result = appendPredictionDatasets(chartData, deps);
      const kwExpected = (result.datasets as ExtendedDataset[]).find(
        (ds) =>
          ds.categoryId === 'kitchenWarm' && ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      expect(kwExpected?.borderColor).toBe('#ff6384');
    });

    it('should add past forecast dataset for each subcategory when showPastForecast is true', () => {
      const chartData = makeSubcategoryChartData();
      const kwPred = makePrediction();
      kwPred.historicalPredictions = [null, 18, 22];
      const pred = makeMultiPrediction({}, { kitchenWarm: kwPred });
      const deps = makeDeps({
        chartType: 'water',
        currentView: () => 'separate',
        prediction: pred,
        showPredictions: false,
        showPastForecast: true,
      });

      const result = appendPredictionDatasets(chartData, deps);
      const pastDs = (result.datasets as ExtendedDataset[]).find(
        (ds) => ds.categoryId === 'kitchenWarm' && ds.label?.includes('CHART.PAST_FORECAST'),
      );
      expect(pastDs).toBeDefined();
      expect((pastDs?.data as unknown[])[0]).toBe(18);
      expect((pastDs?.data as unknown[])[1]).toBe(22);
    });

    it('should keep subcategory past forecast aligned to windowed records and null in future slots', () => {
      const fullRecords = [
        makeRec('2024-01-15'),
        makeRec('2024-02-15'),
        makeRec('2024-03-15'),
        makeRec('2024-04-15'),
        makeRec('2024-05-15'),
        makeRec('2024-06-15'),
      ];
      const windowedRecords = fullRecords.slice(4); // May, Jun (2 historical points)
      const chartData = makeSubcategoryChartData();
      const kwPred = makePrediction({ daily90: 24, daily90Min: 20, daily90Max: 28 });
      kwPred.historicalPredictions = [null, null, null, null, 19, 23];
      const pred = makeMultiPrediction({}, { kitchenWarm: kwPred });

      const result = appendPredictionDatasets(
        chartData,
        makeDeps({
          chartType: 'water',
          currentView: () => 'separate',
          getData: () => windowedRecords,
          getFullData: () => fullRecords,
          prediction: pred,
          predictionPeriod: 90,
          showPredictions: true,
          showPastForecast: true,
        }),
      );

      const pastDs = (result.datasets as ExtendedDataset[]).find(
        (ds) => ds.categoryId === 'kitchenWarm' && ds.label?.includes('CHART.PAST_FORECAST'),
      );
      expect(pastDs).toBeDefined();
      expect(pastDs?.data).toEqual([19, 23, null, null, null]);
    });

    it('should skip datasets with borderDash or type line or missing categoryId', () => {
      const chartData: ChartConfiguration['data'] = {
        labels: ['Jan', 'Feb'],
        datasets: [
          { data: [10, 20], label: 'Total', categoryId: undefined },
          { data: [10, 20], label: 'Line Item', type: 'line', categoryId: 'kitchenWarm' },
          { data: [10, 20], label: 'Dashed Item', borderDash: [5, 5], categoryId: 'kitchenWarm' },
          { data: [10, 20], label: 'Unmatched Category', categoryId: 'unknownCategory' },
        ] as AppChartDataset[],
      };
      const pred = makeMultiPrediction({}, { kitchenWarm: makePrediction() });
      const deps = makeDeps({
        chartType: 'water',
        currentView: () => 'separate',
        prediction: pred,
        showPredictions: true,
      });

      const result = appendPredictionDatasets(chartData, deps);
      // No valid category bar dataset matched, so no prediction datasets added
      expect(result.datasets).toHaveLength(4);
    });

    it('should reorder datasets so matching category and trendlines are grouped together', () => {
      const chartData = {
        labels: ['Jan', 'Feb'],
        datasets: [
          { data: [10, 20], label: 'Cat B', categoryId: 'catB' },
          { data: [5, 15], label: 'Cat A', categoryId: 'catA' },
          { data: [6, 14], label: 'Trendline A', trendlineFor: 'catA' },
          { data: [100, 100], label: 'Global Average' },
        ],
      };
      const pred = makeMultiPrediction(
        {},
        {
          catA: makePrediction(),
          catB: makePrediction(),
        },
      );
      const deps = makeDeps({
        chartType: 'water',
        currentView: () => 'separate',
        prediction: pred,
        showPredictions: false,
        showPastForecast: true,
      });

      const result = appendPredictionDatasets(chartData, deps);

      const labels = result.datasets.map((d) => d.label);
      const catAIndex = labels.indexOf('Cat A');
      const trendlineAIndex = labels.indexOf('Trendline A');
      expect(Math.abs(catAIndex - trendlineAIndex)).toBe(1);
      expect(labels[labels.length - 1]).toBe('Global Average');
    });
  });

  describe('edge cases', () => {
    it('should handle all-null actual data values gracefully without throwing', () => {
      const chartData = makeChartData([null, null]);
      const deps = makeDeps({ predictionPeriod: 30 });
      const result = appendPredictionDatasets(chartData, deps);
      const expectedDs = (result.datasets as ExtendedDataset[]).find((ds) =>
        ds.label?.includes('CHART.CONSUMPTION_PREDICTION'),
      );
      expect(expectedDs).toBeDefined();
      expect(expectedDs?.data?.every((v) => v === null)).toBe(true);
    });
  });
});
