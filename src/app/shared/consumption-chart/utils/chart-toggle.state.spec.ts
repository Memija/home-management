import { describe, it, expect, vi } from 'vitest';
import { ChartToggleState } from './chart-toggle.state';
import { LocalStorageService } from '../../../services/local-storage.service';

const makeStorage = (storedValue: string | null = null): LocalStorageService =>
  ({
    getPreference: vi.fn().mockReturnValue(storedValue),
    setPreference: vi.fn(),
    removePreference: vi.fn(),
  }) as unknown as LocalStorageService;

describe('ChartToggleState', () => {
  // ─── Trendline ────────────────────────────────────────────────────────────

  describe('getTrendlineVisibility', () => {
    it('should return true when no stored value', () => {
      const state = new ChartToggleState(makeStorage(null), 'water');
      expect(state.getTrendlineVisibility()).toBe(true);
    });

    it('should return true when stored value is "true"', () => {
      const state = new ChartToggleState(makeStorage('true'), 'water');
      expect(state.getTrendlineVisibility()).toBe(true);
    });

    it('should return false when stored value is "false"', () => {
      const state = new ChartToggleState(makeStorage('false'), 'water');
      expect(state.getTrendlineVisibility()).toBe(false);
    });

    it('should read from the correct key per chartType', () => {
      const storage = makeStorage(null);
      const state = new ChartToggleState(storage, 'heating');
      state.getTrendlineVisibility();
      expect(storage.getPreference).toHaveBeenCalledWith('heating_chart_trendline_visible');
    });
  });

  describe('saveTrendlineVisibility', () => {
    it('should write "true" to the correct key', () => {
      const storage = makeStorage();
      new ChartToggleState(storage, 'water').saveTrendlineVisibility(true);
      expect(storage.setPreference).toHaveBeenCalledWith('water_chart_trendline_visible', 'true');
    });

    it('should write "false" to the correct key', () => {
      const storage = makeStorage();
      new ChartToggleState(storage, 'electricity').saveTrendlineVisibility(false);
      expect(storage.setPreference).toHaveBeenCalledWith(
        'electricity_chart_trendline_visible',
        'false',
      );
    });
  });

  // ─── Average comparison ───────────────────────────────────────────────────

  describe('getAverageComparisonVisibility', () => {
    it.each([
      { chartType: 'water' as const, expected: true },
      { chartType: 'heating' as const, expected: false },
      { chartType: 'electricity' as const, expected: false },
      { chartType: 'home' as const, expected: false },
    ])(
      'should default to $expected for $chartType when no stored value',
      ({ chartType, expected }) => {
        const state = new ChartToggleState(makeStorage(null), chartType);
        expect(state.getAverageComparisonVisibility()).toBe(expected);
      },
    );

    it.each([
      { stored: 'true', chartType: 'heating' as const, expected: true },
      { stored: 'false', chartType: 'water' as const, expected: false },
    ])(
      'should return stored $expected value regardless of chartType default',
      ({ stored, chartType, expected }) => {
        const state = new ChartToggleState(makeStorage(stored), chartType);
        expect(state.getAverageComparisonVisibility()).toBe(expected);
      },
    );
  });

  describe('saveAverageComparisonVisibility', () => {
    it('should write to the correct key', () => {
      const storage = makeStorage();
      new ChartToggleState(storage, 'water').saveAverageComparisonVisibility(false);
      expect(storage.setPreference).toHaveBeenCalledWith('water_chart_average_visible', 'false');
    });
  });

  // ─── Predictions ──────────────────────────────────────────────────────────

  describe('getPredictionsVisibility', () => {
    it('should return true when no stored value (default on)', () => {
      const state = new ChartToggleState(makeStorage(null), 'water');
      expect(state.getPredictionsVisibility('total')).toBe(true);
    });

    it('should return false when stored value is "false"', () => {
      const state = new ChartToggleState(makeStorage('false'), 'water');
      expect(state.getPredictionsVisibility('total')).toBe(false);
    });

    it('should read from key containing chartType and view', () => {
      const storage = makeStorage(null);
      new ChartToggleState(storage, 'heating').getPredictionsVisibility('by-room');
      expect(storage.getPreference).toHaveBeenCalledWith('heating_by-room_show_predictions');
    });
  });

  describe('savePredictionsVisibility', () => {
    it('should write to key containing chartType and view', () => {
      const storage = makeStorage();
      new ChartToggleState(storage, 'water').savePredictionsVisibility('total', false);
      expect(storage.setPreference).toHaveBeenCalledWith('water_total_show_predictions', 'false');
    });
  });

  // ─── Past forecast ────────────────────────────────────────────────────────

  describe('getPastForecastVisibility', () => {
    it('should return false when no stored value (default off)', () => {
      const state = new ChartToggleState(makeStorage(null), 'water');
      expect(state.getPastForecastVisibility('total')).toBe(false);
    });

    it('should return true when stored value is "true"', () => {
      const state = new ChartToggleState(makeStorage('true'), 'water');
      expect(state.getPastForecastVisibility('total')).toBe(true);
    });

    it('should read from key containing chartType and view', () => {
      const storage = makeStorage(null);
      new ChartToggleState(storage, 'electricity').getPastForecastVisibility('total');
      expect(storage.getPreference).toHaveBeenCalledWith('electricity_total_show_past_forecast');
    });
  });

  describe('savePastForecastVisibility', () => {
    it('should write to key containing chartType and view', () => {
      const storage = makeStorage();
      new ChartToggleState(storage, 'heating').savePastForecastVisibility('by-room', true);
      expect(storage.setPreference).toHaveBeenCalledWith(
        'heating_by-room_show_past_forecast',
        'true',
      );
    });
  });

  describe('timeRange and granularity persistence', () => {
    it('should return null for missing or invalid stored time range and valid range when set', () => {
      expect(new ChartToggleState(makeStorage(null), 'water').getStoredTimeRange()).toBeNull();
      expect(new ChartToggleState(makeStorage('bad'), 'water').getStoredTimeRange()).toBeNull();
      expect(new ChartToggleState(makeStorage('6m'), 'water').getStoredTimeRange()).toBe('6m');
    });

    it('should save time range and granularity under chartType keys', () => {
      const storage = makeStorage();
      const state = new ChartToggleState(storage, 'electricity');
      state.saveTimeRange('1y');
      state.saveGranularity('monthly');

      expect(storage.setPreference).toHaveBeenCalledWith('electricity_chart_time_range', '1y');
      expect(storage.setPreference).toHaveBeenCalledWith(
        'electricity_chart_granularity',
        'monthly',
      );
    });

    it('should default granularity to raw when unset and return monthly when stored', () => {
      expect(new ChartToggleState(makeStorage(null), 'water').getGranularity()).toBe('raw');
      expect(new ChartToggleState(makeStorage('monthly'), 'water').getGranularity()).toBe(
        'monthly',
      );
    });
  });

  describe('cloud-synced persistence via StorageService', () => {
    it('should persist overlay toggles via StorageService.save with boolean values when provided', () => {
      const local = makeStorage();
      const syncedStorage = { save: vi.fn().mockResolvedValue(undefined) };
      const state = new ChartToggleState(local, 'water', syncedStorage);

      state.saveTrendlineVisibility(false);
      state.saveAverageComparisonVisibility(true);
      state.savePredictionsVisibility('total', false);
      state.savePastForecastVisibility('total', false);

      expect(syncedStorage.save).toHaveBeenCalledWith('water_chart_trendline_visible', false);
      expect(syncedStorage.save).toHaveBeenCalledWith('water_chart_average_visible', true);
      expect(syncedStorage.save).toHaveBeenCalledWith('water_total_show_predictions', false);
      expect(syncedStorage.save).toHaveBeenCalledWith('water_total_show_past_forecast', false);
      expect(local.setPreference).not.toHaveBeenCalled();
    });

    it('should parse legacy JSON-quoted boolean strings when reading preferences', () => {
      expect(
        new ChartToggleState(makeStorage('"true"'), 'water').getPastForecastVisibility('total'),
      ).toBe(true);
      expect(
        new ChartToggleState(makeStorage('"false"'), 'water').getPastForecastVisibility('total'),
      ).toBe(false);
    });
  });
});
