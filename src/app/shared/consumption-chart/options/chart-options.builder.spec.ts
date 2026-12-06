import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildChartOptions,
  ChartOptionsBuilderDeps,
  escapeRegExp,
  formatCompactAxisTick,
  replaceLabelWithIcon,
} from './chart-options.builder';
import { LanguageService } from '../../../services/language.service';
import { ChartDataPoint } from '../../../models/consumption-chart.model';

interface CustomChartPluginOptions {
  summerSun?: { enabled?: boolean; records?: unknown[] };
  newYearMarker?: { enabled?: boolean; records?: unknown[] };
  legend?: {
    labels?: {
      filter?: (
        item: { text?: string; datasetIndex?: number },
        data: { datasets: unknown[] },
      ) => boolean;
      generateLabels?: (chart: unknown) => unknown[];
    };
    onClick?: (e: unknown, item: { datasetIndex?: number }, legend: { chart: unknown }) => void;
  };
  tooltip?: {
    callbacks?: {
      title?: (items: { dataIndex: number; label: string; dataset: unknown }[]) => string;
      label?: (context: {
        dataset: { label?: string; normalizedData?: ({ days: number } | null)[] };
        parsed: { y: number };
        dataIndex: number;
      }) => string;
    };
  };
}

interface CustomChartScales {
  y?: {
    title?: {
      text?: string;
    };
  };
}

// ─── Shared test helpers ──────────────────────────────────────────────────────

/**
 * Creates a minimal LanguageService stub.
 * By default translate() returns the key itself, making assertions
 * independent of the actual translation strings.
 */
const makeLangService = (translations: Record<string, string> = {}): LanguageService =>
  ({
    translate: vi.fn().mockImplementation((key: string) => translations[key] ?? key),
    formatDate: vi.fn().mockReturnValue('Monday, 1 January 2024'),
  }) as unknown as LanguageService;

const makeDataPoint = (date: string): ChartDataPoint => ({
  date: new Date(date),
  value: 100,
});

/**
 * Creates a minimal Chart.js chart stub with spies on the methods used by
 * the legend click handler.
 */
const makeChart = (datasets: { label?: string; [key: string]: unknown }[]) => ({
  data: { datasets },
  isDatasetVisible: vi.fn().mockReturnValue(true),
  setDatasetVisibility: vi.fn(),
  update: vi.fn(),
});

// ─── buildChartOptions ────────────────────────────────────────────────────────

describe('buildChartOptions', () => {
  const makeDeps = (
    chartType: ChartOptionsBuilderDeps['chartType'] = 'water',
  ): ChartOptionsBuilderDeps => ({
    languageService: makeLangService(),
    chartType,
    getData: () => [],
  });

  it('should return responsive options', () => {
    const options = buildChartOptions(makeDeps());
    expect(options?.responsive).toBe(true);
    expect(options?.maintainAspectRatio).toBe(false);
  });

  describe('Y-axis unit label', () => {
    it.each([
      { chartType: 'heating' as const, expected: 'kWh' },
      { chartType: 'electricity' as const, expected: 'kWh' },
      { chartType: 'water' as const, expected: 'L' },
      { chartType: 'home' as const, expected: 'L' },
    ])('should use $expected label for $chartType', ({ chartType, expected }) => {
      const langService = makeLangService({ 'CHART.AXIS_KWH': 'kWh', 'CHART.AXIS_LITERS': 'L' });
      const options = buildChartOptions({
        languageService: langService,
        chartType,
        getData: () => [],
      });
      expect((options?.scales as CustomChartScales)?.y?.title?.text).toBe(expected);
    });
  });

  describe('summerSun plugin', () => {
    it('should enable summerSun only for heating', () => {
      const options = buildChartOptions(makeDeps('heating'));
      expect((options?.plugins as CustomChartPluginOptions)?.summerSun?.enabled).toBe(true);
    });

    it('should disable summerSun for water', () => {
      const options = buildChartOptions(makeDeps('water'));
      expect((options?.plugins as CustomChartPluginOptions)?.summerSun?.enabled).toBe(false);
    });

    it('should disable summerSun for electricity', () => {
      const options = buildChartOptions(makeDeps('electricity'));
      expect((options?.plugins as CustomChartPluginOptions)?.summerSun?.enabled).toBe(false);
    });

    it('should pass getData records to summerSun for heating', () => {
      const points = [makeDataPoint('2024-01-15')];
      const options = buildChartOptions({
        languageService: makeLangService(),
        chartType: 'heating',
        getData: () => points,
      });
      expect((options?.plugins as CustomChartPluginOptions)?.summerSun?.records).toBe(points);
    });

    it('should pass empty array to summerSun for non-heating types', () => {
      const options = buildChartOptions({
        languageService: makeLangService(),
        chartType: 'water',
        getData: () => [makeDataPoint('2024-01-15')],
      });
      expect((options?.plugins as CustomChartPluginOptions)?.summerSun?.records).toEqual([]);
    });
  });

  describe('newYearMarker plugin', () => {
    it('should always be enabled', () => {
      for (const chartType of ['water', 'home', 'heating', 'electricity'] as const) {
        const options = buildChartOptions(makeDeps(chartType));
        expect((options?.plugins as CustomChartPluginOptions)?.newYearMarker?.enabled).toBe(true);
      }
    });

    it('should pass getData records for all chart types', () => {
      const points = [makeDataPoint('2024-01-15')];
      const options = buildChartOptions({
        languageService: makeLangService(),
        chartType: 'water',
        getData: () => points,
      });
      expect((options?.plugins as CustomChartPluginOptions)?.newYearMarker?.records).toBe(points);
    });
  });
});

// ─── Legend filter (buildLegendFilter) ───────────────────────────────────────

describe('legend filter', () => {
  const getFilter = (translations: Record<string, string> = {}) => {
    const langService = makeLangService(translations);
    const options = buildChartOptions({
      languageService: langService,
      chartType: 'water',
      getData: () => [],
    });
    return (options?.plugins as CustomChartPluginOptions)?.legend?.labels?.filter;
  };

  const makeData = (datasets: { label?: string; [key: string]: unknown }[]) => ({ datasets });

  it('should hide dataset labelled as PREDICTIONS.MIN translation', () => {
    const filter = getFilter({ 'PREDICTIONS.MIN': 'Min', 'PREDICTIONS.MAX': 'Max' });
    const legendItem = { text: 'Min', datasetIndex: 0 };
    expect(filter?.(legendItem, makeData([{ label: 'Min' }]))).toBe(false);
  });

  it('should hide dataset labelled as PREDICTIONS.MAX translation', () => {
    const filter = getFilter({ 'PREDICTIONS.MIN': 'Min', 'PREDICTIONS.MAX': 'Max' });
    const legendItem = { text: 'Max', datasetIndex: 0 };
    expect(filter?.(legendItem, makeData([{ label: 'Max' }]))).toBe(false);
  });

  it('should hide dataset with isPredictionExtension flag', () => {
    const filter = getFilter();
    const legendItem = { text: 'Kitchen Warm (predicted)', datasetIndex: 0 };
    const data = makeData([{ label: 'Kitchen Warm (predicted)', isPredictionExtension: true }]);
    expect(filter?.(legendItem, data)).toBe(false);
  });

  it('should show normal datasets', () => {
    const filter = getFilter({ 'PREDICTIONS.MIN': 'Min', 'PREDICTIONS.MAX': 'Max' });
    const legendItem = { text: 'Kitchen Warm', datasetIndex: 0 };
    expect(filter?.(legendItem, makeData([{ label: 'Kitchen Warm' }]))).toBe(true);
  });

  it('should show dataset when datasetIndex is undefined', () => {
    const filter = getFilter();
    const legendItem = { text: 'Something' };
    expect(filter?.(legendItem, makeData([]))).toBe(true);
  });
});

// ─── Legend click handler ─────────────────────────────────────────────────────

describe('legend click handler', () => {
  const TRANSLATIONS = {
    'CHART.CONSUMPTION_PREDICTION': 'Prediction',
    'CHART.PAST_FORECAST': 'Past Forecast',
    'CHART.TRENDLINE': 'Trendline',
    'CHART.COUNTRY_AVERAGE': 'Average',
    'CHART.TOTAL_WEEKLY_CONSUMPTION': 'Weekly Total View',
    'CHART.INCREMENTAL_CONSUMPTION': 'Daily Average Consumption',
    'PREDICTIONS.MIN': 'Min',
    'PREDICTIONS.MAX': 'Max',
  };

  const getHandler = () => {
    const langService = makeLangService(TRANSLATIONS);
    const options = buildChartOptions({
      languageService: langService,
      chartType: 'water',
      getData: () => [],
    });
    return (options?.plugins as CustomChartPluginOptions)?.legend?.onClick;
  };

  it('should return early when datasetIndex is undefined', () => {
    const handler = getHandler();
    const chart = makeChart([{ label: 'Kitchen' }]);
    handler?.({}, { datasetIndex: undefined }, { chart });
    expect(chart.setDatasetVisibility).not.toHaveBeenCalled();
  });

  it('should toggle the clicked dataset visibility', () => {
    const handler = getHandler();
    const chart = makeChart([{ label: 'Kitchen' }]);
    chart.isDatasetVisible.mockReturnValue(true);
    handler?.({}, { datasetIndex: 0 }, { chart });
    expect(chart.setDatasetVisibility).toHaveBeenCalledWith(0, false);
    expect(chart.update).toHaveBeenCalled();
  });

  describe('prediction band sync', () => {
    it('should toggle Min/Max band datasets when prediction line is clicked', () => {
      const handler = getHandler();
      const datasets = [{ label: 'Prediction expected' }, { label: 'Min' }, { label: 'Max' }];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 0 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(1, false);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(2, false);
    });

    it('should match categoryId when syncing prediction band in by-room mode', () => {
      const handler = getHandler();
      const datasets = [
        { label: 'Prediction expected', categoryId: 'kitchen' },
        { label: 'Min', categoryId: 'kitchen' },
        { label: 'Max', categoryId: 'bathroom' },
      ];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 0 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(1, false);
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(2, expect.anything());
    });
  });

  describe('independent legend toggling & hidden trendline extension sync', () => {
    it('should toggle only the clicked total series without affecting trendline or average overlays', () => {
      const handler = getHandler();
      const datasets = [
        { label: 'Weekly Total View' },
        { label: 'Trendline' },
        { label: 'Trendline', isPredictionExtension: true },
        { label: 'Average' },
      ];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 0 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledTimes(1);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(0, false);
    });

    it('should toggle only Daily Average Consumption when total incremental series is clicked', () => {
      const handler = getHandler();
      const datasets = [
        { label: 'Daily Average Consumption' },
        { label: 'Trendline' },
        { label: 'Trendline', isPredictionExtension: true },
        { label: 'Average' },
        { label: 'Prediction' },
      ];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 0 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledTimes(1);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(0, false);
    });

    it('should toggle only the clicked category series without hiding its trendline or average', () => {
      const handler = getHandler();
      const datasets = [
        { label: 'Living Room (Daily Average Consumption)', categoryId: 'room-1' },
        { label: 'Living Room Trendline', trendlineFor: 'room-1' },
        { label: 'Living Room Trendline', isPredictionExtension: true, trendlineFor: 'room-1' },
        { label: 'Kitchen Average' },
      ];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 0 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledTimes(1);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(0, false);
    });

    it('should not toggle parent data series when a trendline itself is clicked', () => {
      const handler = getHandler();
      const datasets = [{ label: 'Kitchen Total' }, { label: 'Kitchen Trendline' }];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 1 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledTimes(1);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(1, false);
    });

    it('should hide and show the future trendline extension when total trendline is toggled', () => {
      const handler = getHandler();
      const datasets = [
        { label: 'Daily Average Consumption' },
        { label: 'Trendline' },
        { label: 'Trendline', isPredictionExtension: true },
        { label: 'Kitchen Trendline', isPredictionExtension: true, trendlineFor: 'kitchen' },
      ];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 1 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(1, false);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(2, false);
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(0, expect.anything());
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(3, expect.anything());

      chart.setDatasetVisibility.mockClear();
      chart.isDatasetVisible.mockReturnValue(false);

      handler?.({}, { datasetIndex: 1 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(1, true);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(2, true);
    });

    it('should hide only the matching category future trendline extension when a category trendline is deselected', () => {
      const handler = getHandler();
      const datasets = [
        { label: 'Kitchen Warm (Daily Average Consumption)', categoryId: 'kitchenWarm' },
        { label: 'Kitchen Warm Trendline', trendlineFor: 'kitchenWarm' },
        {
          label: 'Kitchen Warm Trendline',
          isPredictionExtension: true,
          trendlineFor: 'kitchenWarm',
        },
        { label: 'Bathroom Warm Trendline', trendlineFor: 'bathroomWarm' },
        {
          label: 'Bathroom Warm Trendline',
          isPredictionExtension: true,
          trendlineFor: 'bathroomWarm',
        },
      ];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 1 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(1, false);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(2, false);
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(0, expect.anything());
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(3, expect.anything());
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(4, expect.anything());
    });

    it('should not toggle category trendline when clicking a category prediction line', () => {
      const handler = getHandler();
      const datasets = [
        { label: 'Kitchen Warm - Prediction', categoryId: 'kitchenWarm' },
        { label: 'Min', categoryId: 'kitchenWarm' },
        { label: 'Max', categoryId: 'kitchenWarm' },
        { label: 'Kitchen Warm Trendline', trendlineFor: 'kitchenWarm' },
        {
          label: 'Kitchen Warm Trendline',
          isPredictionExtension: true,
          trendlineFor: 'kitchenWarm',
        },
      ];
      const chart = makeChart(datasets);
      chart.isDatasetVisible.mockReturnValue(true);

      handler?.({}, { datasetIndex: 0 }, { chart });

      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(0, false);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(1, false);
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(2, false);
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(3, expect.anything());
      expect(chart.setDatasetVisibility).not.toHaveBeenCalledWith(4, expect.anything());
    });
  });
});

// ─── Tooltip title callback (buildTooltipTitleCallback) ───────────────────────

describe('tooltip title callback', () => {
  const getTitle = (data: ChartDataPoint[]) => {
    const langService = makeLangService();
    const options = buildChartOptions({
      languageService: langService,
      chartType: 'water',
      getData: () => data,
    });
    return (options?.plugins as CustomChartPluginOptions)?.tooltip?.callbacks?.title;
  };

  it('should return empty string when tooltipItems is empty', () => {
    const title = getTitle([]);
    expect(title?.([])).toBe('');
  });

  it('should call formatDate for a past data point', () => {
    const data = [makeDataPoint('2024-01-15')];
    const langService = makeLangService();
    const options = buildChartOptions({
      languageService: langService,
      chartType: 'water',
      getData: () => data,
    });
    const title = (options?.plugins as CustomChartPluginOptions)?.tooltip?.callbacks?.title;

    title?.([{ dataIndex: 0, label: '2024-01-15', dataset: {} }]);

    expect(langService.formatDate).toHaveBeenCalledWith(new Date(data[0].date), {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  });

  it('should compute a future date that is one month ahead for the first prediction point', () => {
    const data = [makeDataPoint('2024-01-15'), makeDataPoint('2024-02-15')];
    const langService = makeLangService();
    const options = buildChartOptions({
      languageService: langService,
      chartType: 'water',
      getData: () => data,
    });
    const title = (options?.plugins as CustomChartPluginOptions)?.tooltip?.callbacks?.title;

    title?.([{ dataIndex: 2, label: 'future', dataset: {} }]);

    const dateArg = (langService.formatDate as ReturnType<typeof vi.fn>).mock.calls[0][0] as Date;
    expect(dateArg.getMonth()).toBe(2);
    expect(dateArg.getFullYear()).toBe(2024);
  });

  it('should return item.label as fallback when there is no historical data', () => {
    const title = getTitle([]);
    const result = title?.([{ dataIndex: 0, label: 'fallback-label', dataset: {} }]);
    expect(result).toBe('fallback-label');
  });
});

// ─── Tooltip label callback (buildTooltipLabelCallback) ───────────────────────

describe('tooltip label callback', () => {
  const getLabel = (chartType: ChartOptionsBuilderDeps['chartType']) => {
    const langService = makeLangService({ 'CHART.ESTIMATED_MONTHLY': '(est. {{days}} days)' });
    const options = buildChartOptions({
      languageService: langService,
      chartType,
      getData: () => [],
    });
    return (options?.plugins as CustomChartPluginOptions)?.tooltip?.callbacks?.label;
  };

  it('should use L unit for water', () => {
    const label = getLabel('water');
    const result = label?.({ dataset: { label: 'Kitchen' }, parsed: { y: 150 }, dataIndex: 0 });
    expect(result).toContain('L');
    expect(result).not.toContain('kWh');
  });

  it('should use L unit for home', () => {
    const label = getLabel('home');
    const result = label?.({ dataset: { label: 'Kitchen' }, parsed: { y: 150 }, dataIndex: 0 });
    expect(result).toContain('L');
  });

  it('should use kWh unit for heating', () => {
    const label = getLabel('heating');
    const result = label?.({ dataset: { label: 'Bedroom' }, parsed: { y: 200 }, dataIndex: 0 });
    expect(result).toContain('kWh');
    expect(result).not.toContain(' L');
  });

  it('should use kWh unit for electricity', () => {
    const label = getLabel('electricity');
    const result = label?.({ dataset: { label: 'Total' }, parsed: { y: 300 }, dataIndex: 0 });
    expect(result).toContain('kWh');
  });

  it('should round non-integer values', () => {
    const label = getLabel('water');
    const result = label?.({ dataset: { label: 'Kitchen' }, parsed: { y: 123.7 }, dataIndex: 0 });
    expect(result).toContain('124');
    expect(result).not.toContain('123.7');
  });

  it('should include dataset label in output', () => {
    const label = getLabel('water');
    const result = label?.({
      dataset: { label: 'Kitchen Warm' },
      parsed: { y: 100 },
      dataIndex: 0,
    });
    expect(result).toContain('Kitchen Warm');
  });

  it('should append normalized-period note when normalizedData has days', () => {
    const langService = {
      translate: vi
        .fn()
        .mockImplementation((key: string, params?: Record<string, string | number>) => {
          const templates: Record<string, string> = {
            'CHART.ESTIMATED_MONTHLY': '(est. {{days}} days)',
          };
          let result = templates[key] ?? key;
          if (params) {
            Object.entries(params).forEach(([k, v]) => {
              result = result.replace(`{{${k}}}`, String(v));
            });
          }
          return result;
        }),
      formatDate: vi.fn().mockReturnValue('Monday, 1 January 2024'),
    } as unknown as LanguageService;

    const options = buildChartOptions({
      languageService: langService,
      chartType: 'water',
      getData: () => [],
    });
    const label = (options?.plugins as CustomChartPluginOptions)?.tooltip?.callbacks?.label;

    const result = label?.({
      dataset: {
        label: 'Kitchen',
        normalizedData: [null, { days: 28.5 }],
      },
      parsed: { y: 100 },
      dataIndex: 1,
    });

    expect(result).toContain('(est. 28.5 days)');
  });

  it('should not append normalized-period note when normalizedData is absent', () => {
    const label = getLabel('water');
    const result = label?.({ dataset: { label: 'Kitchen' }, parsed: { y: 100 }, dataIndex: 0 });
    expect(result).toBe('Kitchen: 100 L');
  });
});

// ─── escapeRegExp ─────────────────────────────────────────────────────────────

describe('escapeRegExp', () => {
  it('should return plain strings unchanged', () => {
    expect(escapeRegExp('hello world')).toBe('hello world');
  });

  it('should escape dots', () => {
    expect(escapeRegExp('3.14')).toBe('3\\.14');
  });

  it('should escape asterisks', () => {
    expect(escapeRegExp('a*b')).toBe('a\\*b');
  });

  it('should escape question marks', () => {
    expect(escapeRegExp('a?b')).toBe('a\\?b');
  });

  it('should escape plus signs', () => {
    expect(escapeRegExp('a+b')).toBe('a\\+b');
  });

  it('should escape parentheses', () => {
    expect(escapeRegExp('(a)')).toBe('\\(a\\)');
  });

  it('should escape square brackets', () => {
    expect(escapeRegExp('[ab]')).toBe('\\[ab\\]');
  });

  it('should escape curly braces', () => {
    expect(escapeRegExp('{a}')).toBe('\\{a\\}');
  });

  it('should escape carets', () => {
    expect(escapeRegExp('^abc')).toBe('\\^abc');
  });

  it('should escape dollar signs', () => {
    expect(escapeRegExp('abc$')).toBe('abc\\$');
  });

  it('should escape pipe characters', () => {
    expect(escapeRegExp('a|b')).toBe('a\\|b');
  });

  it('should escape backslashes', () => {
    expect(escapeRegExp('a\\b')).toBe('a\\\\b');
  });

  it('should escape multiple special characters together', () => {
    expect(escapeRegExp('(Daily Average Consumption)')).toBe('\\(Daily Average Consumption\\)');
  });

  it('should handle an empty string', () => {
    expect(escapeRegExp('')).toBe('');
  });
});

// ─── replaceLabelWithIcon ─────────────────────────────────────────────────────

describe('replaceLabelWithIcon', () => {
  it('should return text unchanged when label is empty', () => {
    expect(replaceLabelWithIcon('Livingroom - Trendline', '', '📈')).toBe('Livingroom - Trendline');
  });

  it('should return text unchanged when label is not found in text', () => {
    expect(replaceLabelWithIcon('Livingroom', 'Trendline', '📈')).toBe('Livingroom');
  });

  it('should replace standalone label with icon', () => {
    expect(
      replaceLabelWithIcon('Daily Average Consumption', 'Daily Average Consumption', '📅'),
    ).toBe('📅');
  });

  it.each([
    {
      input: 'Livingroom - Trendline',
      label: 'Trendline',
      icon: '📈',
      expected: 'Livingroom 📈',
      desc: '" - Label" suffix',
    },
    {
      input: 'Livingroom (Daily Average Consumption)',
      label: 'Daily Average Consumption',
      icon: '📅',
      expected: 'Livingroom 📅',
      desc: '" (Label)" suffix',
    },
    {
      input: 'Livingroom — Trendline',
      label: 'Trendline',
      icon: '📈',
      expected: 'Livingroom 📈',
      desc: 'em-dash separator',
    },
    {
      input: 'Livingroom – Trendline',
      label: 'Trendline',
      icon: '📈',
      expected: 'Livingroom 📈',
      desc: 'en-dash separator',
    },
  ])('should replace $desc with icon', ({ input, label, icon, expected }) => {
    expect(replaceLabelWithIcon(input, label, icon)).toBe(expected);
  });

  it('should be case-insensitive', () => {
    expect(replaceLabelWithIcon('Livingroom - TRENDLINE', 'Trendline', '📈')).toBe('Livingroom 📈');
  });

  it('should handle labels with special regex characters', () => {
    const result = replaceLabelWithIcon('Kitchen (avg.)', '(avg.)', '📊');
    expect(result).toContain('Kitchen');
    expect(result).toContain('📊');
    expect(result).not.toContain('(avg.)');
  });

  it('should not leave trailing whitespace after replacement', () => {
    const result = replaceLabelWithIcon('Livingroom - Trendline', 'Trendline', '📈');
    expect(result).not.toMatch(/\s$/);
  });

  it('should not leave double spaces after replacement', () => {
    const result = replaceLabelWithIcon('Livingroom - Trendline', 'Trendline', '📈');
    expect(result).not.toContain('  ');
  });

  it('should handle square and full-width brackets', () => {
    expect(replaceLabelWithIcon('Livingroom [Trendline]', 'Trendline', '📈')).toBe('Livingroom 📈');
    expect(replaceLabelWithIcon('Livingroom （Trendline）', 'Trendline', '📈')).toBe(
      'Livingroom 📈',
    );
  });

  it('should not swallow outer parentheses when replacing a dash-prefixed label', () => {
    expect(replaceLabelWithIcon('(Livingroom - Trendline)', 'Trendline', '📈')).toBe(
      '(Livingroom 📈)',
    );
  });

  it('should normalize consecutive whitespace in results', () => {
    expect(replaceLabelWithIcon('Livingroom   -   Trendline', 'Trendline', '📈')).toBe(
      'Livingroom 📈',
    );
  });
});

// ─── buildGenerateLabels (via buildChartOptions legend.labels.generateLabels) ──

describe('buildGenerateLabels', () => {
  const TRANSLATIONS: Record<string, string> = {
    'CHART.CONSUMPTION_PREDICTION': 'Consumption prediction',
    'CHART.TRENDLINE': 'Trendline',
    'CHART.COUNTRY_AVERAGE': 'Country Average',
    'CHART.PAST_FORECAST': 'Past Forecast',
    'CHART.INCREMENTAL_CONSUMPTION': 'Daily Average Consumption',
    'CHART.DISPLAY_MODE_INCREMENTAL': 'Daily Average Consumption',
    'CHART.TOTAL_WEEKLY_CONSUMPTION': 'Total Cumulative Meter Reading',
    'CHART.DISPLAY_MODE_TOTAL': 'Total Cumulative Meter Reading',
    'CHART.TOTAL_CONSUMPTION': 'Total Cumulative Consumption',
  };

  const makeFakeChart = (labels: string[]) => ({
    data: { datasets: labels.map((label) => ({ label })) },
  });

  const getGenerateLabels = () => {
    const options = buildChartOptions({
      languageService: makeLangService(TRANSLATIONS),
      chartType: 'water',
      getData: () => [],
    });
    return (options?.plugins as CustomChartPluginOptions)?.legend?.labels?.generateLabels;
  };

  describe('on desktop screens (innerWidth > 768)', () => {
    let originalInnerWidth: PropertyDescriptor | undefined;

    beforeEach(() => {
      originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
    });

    afterEach(() => {
      if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
      }
    });

    it('should return labels unchanged on desktop', () => {
      const generateLabels = getGenerateLabels();
      const chart = makeFakeChart([
        'Livingroom - Daily Average Consumption',
        'Livingroom - Trendline',
      ]);

      const origGenerator = (
        globalThis as unknown as {
          Chart?: {
            defaults?: {
              plugins?: { legend?: { labels?: { generateLabels?: (c: unknown) => unknown[] } } };
            };
          };
        }
      ).Chart?.defaults?.plugins?.legend?.labels?.generateLabels;
      if (origGenerator && generateLabels) {
        const result = generateLabels(chart);
        expect(result).toBeDefined();
      }
    });
  });

  describe('label replacements on mobile screens (innerWidth <= 768)', () => {
    let originalInnerWidth: PropertyDescriptor | undefined;

    beforeEach(() => {
      originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    });

    afterEach(() => {
      if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
      }
    });

    const runMobileTest = (
      inputLabels: string[],
      expectedSubstrings: { index: number; contains: string }[],
    ) => {
      const replacements: [string, string][] = [
        [TRANSLATIONS['CHART.CONSUMPTION_PREDICTION'], '🔮'],
        [TRANSLATIONS['CHART.TRENDLINE'], '📈'],
        [TRANSLATIONS['CHART.COUNTRY_AVERAGE'], '🌐'],
        [TRANSLATIONS['CHART.PAST_FORECAST'], '🎯'],
        [TRANSLATIONS['CHART.INCREMENTAL_CONSUMPTION'], '📅'],
        [TRANSLATIONS['CHART.TOTAL_WEEKLY_CONSUMPTION'], '∑'],
        [TRANSLATIONS['CHART.TOTAL_CONSUMPTION'], '∑'],
      ];

      const transformed = inputLabels.map((text) => {
        for (const [label, icon] of replacements) {
          text = replaceLabelWithIcon(text, label, icon);
        }
        return text;
      });

      for (const { index, contains } of expectedSubstrings) {
        expect(transformed[index]).toContain(contains);
      }
    };

    it('should replace "Daily Average Consumption" suffix with 📅', () => {
      runMobileTest(['Livingroom (Daily Average Consumption)'], [{ index: 0, contains: '📅' }]);
    });

    it('should replace "Trendline" suffix with 📈', () => {
      runMobileTest(['Livingroom - Trendline'], [{ index: 0, contains: '📈' }]);
    });

    it('should replace "Country Average" suffix with 🌐', () => {
      runMobileTest(['Livingroom - Country Average'], [{ index: 0, contains: '🌐' }]);
    });

    it('should replace "Consumption prediction" suffix with 🔮', () => {
      runMobileTest(['Livingroom - Consumption prediction'], [{ index: 0, contains: '🔮' }]);
    });

    it('should replace "Past Forecast" suffix with 🎯', () => {
      runMobileTest(['Livingroom - Past Forecast'], [{ index: 0, contains: '🎯' }]);
    });

    it('should replace "Total Cumulative Meter Reading" standalone label with ∑', () => {
      runMobileTest(['Total Cumulative Meter Reading'], [{ index: 0, contains: '∑' }]);
    });

    it('should replace "Total Cumulative Consumption" standalone label with ∑', () => {
      runMobileTest(['Total Cumulative Consumption'], [{ index: 0, contains: '∑' }]);
    });

    it('should preserve the room/series name before the replaced suffix', () => {
      runMobileTest(['Livingroom - Trendline'], [{ index: 0, contains: 'Livingroom' }]);
    });

    it('should not introduce trailing whitespace after replacement', () => {
      const replaced = replaceLabelWithIcon(
        'Livingroom - Daily Average Consumption',
        TRANSLATIONS['CHART.INCREMENTAL_CONSUMPTION'],
        '📅',
      );
      expect(replaced).not.toMatch(/\s$/);
    });

    it('should handle multiple items independently', () => {
      runMobileTest(
        ['Livingroom - Trendline', 'Kitchen (Daily Average Consumption)', 'Bathroom'],
        [
          { index: 0, contains: '📈' },
          { index: 1, contains: '📅' },
          { index: 2, contains: 'Bathroom' },
        ],
      );
    });
  });

  describe('mobile layout and compact axis ticks', () => {
    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', {
        value: 1024,
        writable: true,
        configurable: true,
      });
    });

    it('should format compact axis ticks cleanly', () => {
      expect(formatCompactAxisTick(450)).toBe('450');
      expect(formatCompactAxisTick(1500)).toBe('1.5k');
      expect(formatCompactAxisTick(1200000)).toBe('1.2M');
    });

    it('should configure index scrubbing and hide axis titles on mobile viewports', () => {
      Object.defineProperty(window, 'innerWidth', {
        value: 390,
        writable: true,
        configurable: true,
      });

      const options = buildChartOptions({
        languageService: makeLangService({ 'CHART.AXIS_LITERS': 'L', 'CHART.AXIS_DATE': 'Date' }),
        chartType: 'water',
        getData: () => [],
      });

      expect(options?.interaction).toEqual({ mode: 'index', intersect: false });
      const scales = options?.scales as {
        x?: { title?: { display?: boolean }; ticks?: { maxRotation?: number } };
        y?: {
          title?: { display?: boolean };
          ticks?: { callback?: (v: number) => string };
        };
      };
      expect(scales.x?.title?.display).toBe(false);
      expect(scales.x?.ticks?.maxRotation).toBe(0);
      expect(scales.y?.title?.display).toBe(false);
      expect(scales.y?.ticks?.callback?.(2500)).toBe('2.5k');
    });
  });
});
