import { LocalStorageService } from '../../../services/local-storage.service';
import { StorageService } from '../../../services/storage-base';
import { parseStoredBoolean, saveSyncedPreference } from '../../../utils/storage-sync.utils';
import {
  ChartGranularity,
  ChartTimeRange,
  isChartGranularity,
  isChartTimeRange,
} from './chart-series-window.utils';

export type ChartTypeKey = 'water' | 'home' | 'heating' | 'electricity';

/**
 * Reads and writes chart toggle preferences.
 *
 * Overlay toggles (trendline, average comparison, predictions, past forecast)
 * persist through `StorageService` (HybridStorageService) when provided so
 * changes sync across devices in cloud mode. Viewport-specific controls
 * (time range, granularity) remain local to the device.
 */
export class ChartToggleState {
  constructor(
    private readonly localStorageService: LocalStorageService,
    private readonly chartType: ChartTypeKey,
    private readonly storageService?: Pick<StorageService, 'save'>,
  ) {}

  private parseBooleanPreference(key: string): boolean | null {
    return parseStoredBoolean(this.localStorageService.getPreference(key));
  }

  private saveSyncedBoolean(key: string, visible: boolean): void {
    saveSyncedPreference(key, visible, this.localStorageService, this.storageService);
  }

  // ─── Trendline ────────────────────────────────────────────────────────────

  getTrendlineVisibility(): boolean {
    const key = `${this.chartType}_chart_trendline_visible`;
    return this.parseBooleanPreference(key) ?? true;
  }

  saveTrendlineVisibility(visible: boolean): void {
    const key = `${this.chartType}_chart_trendline_visible`;
    this.saveSyncedBoolean(key, visible);
  }

  // ─── Average comparison ───────────────────────────────────────────────────

  getAverageComparisonVisibility(): boolean {
    const key = `${this.chartType}_chart_average_visible`;
    const parsed = this.parseBooleanPreference(key);
    // Default: true for water, false for others
    return parsed ?? this.chartType === 'water';
  }

  saveAverageComparisonVisibility(visible: boolean): void {
    const key = `${this.chartType}_chart_average_visible`;
    this.saveSyncedBoolean(key, visible);
  }

  // ─── Predictions ──────────────────────────────────────────────────────────

  getPredictionsVisibility(view: string): boolean {
    const key = `${this.chartType}_${view}_show_predictions`;
    return this.parseBooleanPreference(key) ?? true;
  }

  savePredictionsVisibility(view: string, visible: boolean): void {
    const key = `${this.chartType}_${view}_show_predictions`;
    this.saveSyncedBoolean(key, visible);
  }

  // ─── Past forecast ────────────────────────────────────────────────────────

  getPastForecastVisibility(view: string): boolean {
    const key = `${this.chartType}_${view}_show_past_forecast`;
    return this.parseBooleanPreference(key) ?? false;
  }

  savePastForecastVisibility(view: string, visible: boolean): void {
    const key = `${this.chartType}_${view}_show_past_forecast`;
    this.saveSyncedBoolean(key, visible);
  }

  // ─── Time range & granularity ─────────────────────────────────────────────

  getStoredTimeRange(): ChartTimeRange | null {
    const stored = this.localStorageService.getPreference(`${this.chartType}_chart_time_range`);
    return isChartTimeRange(stored) ? stored : null;
  }

  saveTimeRange(range: ChartTimeRange): void {
    this.localStorageService.setPreference(`${this.chartType}_chart_time_range`, range);
  }

  getGranularity(): ChartGranularity {
    const stored = this.localStorageService.getPreference(`${this.chartType}_chart_granularity`);
    return isChartGranularity(stored) ? stored : 'raw';
  }

  saveGranularity(granularity: ChartGranularity): void {
    this.localStorageService.setPreference(`${this.chartType}_chart_granularity`, granularity);
  }
}
