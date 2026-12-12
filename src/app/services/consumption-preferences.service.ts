import { Injectable, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { STORAGE_SERVICE } from './storage.service';
import { NotificationService } from './notification.service';
import { ChartView, DisplayMode } from '../shared/consumption-chart/consumption-chart.component';

export type { ChartView, DisplayMode };
export type ChartType = 'water' | 'heating' | 'home' | 'electricity';

@Injectable({
  providedIn: 'root',
})
export class ConsumptionPreferencesService {
  private readonly storage = inject(STORAGE_SERVICE);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notificationService = inject(NotificationService);

  // Water-specific signals (for backwards compatibility)
  readonly chartView = signal<ChartView>('total');
  readonly displayMode = signal<DisplayMode>('incremental');

  // Heating-specific signals
  readonly heatingChartView = signal<ChartView>('total');
  readonly heatingDisplayMode = signal<DisplayMode>('total');

  // Electricity-specific signals
  readonly electricityChartView = signal<ChartView>('total');
  readonly electricityDisplayMode = signal<DisplayMode>('total');

  // Water Mode Preferences
  readonly coldWaterOnlyMode = signal<boolean>(false);

  // Meter Change Preferences (Water)
  readonly confirmedMeterChanges = signal<string[]>([]);
  readonly dismissedMeterChanges = signal<string[]>([]);

  constructor() {
    if (typeof this.storage?.loadSync === 'function') {
      this.loadPreferencesSync();
    } else {
      queueMicrotask(() => {
        void this.loadPreferences();
      });
    }
    this.storage.dataRefreshed$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.loadPreferences());
  }

  private loadPreferencesSync(): void {
    try {
      this.loadPreferenceSync('water', 'total', 'incremental');
      this.loadPreferenceSync('heating', 'total', 'total');
      this.loadPreferenceSync('electricity', 'total', 'total');

      const confirmed = this.storage.loadSync!<string[]>('water_confirmed_meter_changes');
      if (confirmed && Array.isArray(confirmed)) {
        this.confirmedMeterChanges.set(confirmed);
      }

      const dismissed = this.storage.loadSync!<string[]>('water_dismissed_meter_changes');
      if (dismissed && Array.isArray(dismissed)) {
        this.dismissedMeterChanges.set(dismissed);
      }

      const coldOnly = this.storage.loadSync!<boolean>('water_cold_only_mode');
      if (coldOnly !== null && coldOnly !== undefined) {
        this.coldWaterOnlyMode.set(coldOnly);
      }
    } catch (error) {
      console.warn('Failed to load preferences synchronously from storage:', error);
    }
  }

  private loadPreferenceSync(
    type: ChartType,
    defaultView: ChartView,
    defaultMode: DisplayMode,
  ): void {
    const storedView = this.storage.loadSync!<ChartView>(`${type}_chart_view`);
    const storedMode = this.storage.loadSync!<DisplayMode>(`${type}_display_mode`);
    const finalView = storedView ?? defaultView;
    const finalMode = storedMode ?? defaultMode;

    switch (type) {
      case 'water':
        if (finalView) this.chartView.set(finalView);
        if (finalMode) this.displayMode.set(finalMode);
        break;
      case 'heating':
        if (finalView) this.heatingChartView.set(finalView);
        if (finalMode) this.heatingDisplayMode.set(finalMode);
        break;
      case 'electricity':
        if (finalView) this.electricityChartView.set(finalView);
        if (finalMode) this.electricityDisplayMode.set(finalMode);
        break;
    }
  }

  private async loadPreferences() {
    try {
      await Promise.all([
        this.loadPreference('water', 'total', 'incremental'),
        this.loadPreference('heating', 'total', 'total'),
        this.loadPreference('electricity', 'total', 'total'),
        this.loadMeterChanges(),
        this.loadColdWaterOnlyMode(),
      ]);
    } catch (error) {
      console.warn('Failed to load preferences from storage:', error);
      // Verify defaults are set (they are initialized with defaults in signal declaration)
    }
  }

  private async loadColdWaterOnlyMode() {
    const stored = await this.storage.load<boolean>('water_cold_only_mode');
    if (stored !== null && stored !== undefined) {
      this.coldWaterOnlyMode.set(stored);
    }
  }

  private async loadMeterChanges() {
    const confirmed = await this.storage.load<string[]>('water_confirmed_meter_changes');
    const dismissed = await this.storage.load<string[]>('water_dismissed_meter_changes');

    if (confirmed && Array.isArray(confirmed)) {
      // Normalize dates if needed, though storage should have them correct
      this.confirmedMeterChanges.set(confirmed);
    }

    if (dismissed && Array.isArray(dismissed)) {
      this.dismissedMeterChanges.set(dismissed);
    }
  }

  private async loadPreference(type: ChartType, defaultView: ChartView, defaultMode: DisplayMode) {
    const viewKey = `${type}_chart_view`;
    const modeKey = `${type}_display_mode`;

    const storedView = await this.storage.load<ChartView>(viewKey);
    const storedMode = await this.storage.load<DisplayMode>(modeKey);

    const finalView = storedView ?? defaultView;
    const finalMode = storedMode ?? defaultMode;

    switch (type) {
      case 'water':
        if (finalView) this.chartView.set(finalView);
        if (finalMode) this.displayMode.set(finalMode);
        break;
      case 'heating':
        if (finalView) this.heatingChartView.set(finalView);
        if (finalMode) this.heatingDisplayMode.set(finalMode);
        break;
      case 'electricity':
        if (finalView) this.electricityChartView.set(finalView);
        if (finalMode) this.electricityDisplayMode.set(finalMode);
        break;
    }
  }

  setMeterChangeConfirmed(date: string) {
    const unique = [...new Set([...this.confirmedMeterChanges(), date])];
    this.confirmedMeterChanges.set(unique);
    void this.storage.save('water_confirmed_meter_changes', unique);
    this.notificationService.setConfirmedMeterChanges(unique);
  }

  setMeterChangeDismissed(date: string) {
    const unique = [...new Set([...this.dismissedMeterChanges(), date])];
    this.dismissedMeterChanges.set(unique);
    void this.storage.save('water_dismissed_meter_changes', unique);
  }

  setColdWaterOnlyMode(enabled: boolean) {
    this.coldWaterOnlyMode.set(enabled);
    void this.storage.save('water_cold_only_mode', enabled);
  }

  setChartView(view: ChartView, chartType: ChartType = 'water') {
    const key = `${chartType}_chart_view`;
    void this.storage.save(key, view);

    if (chartType === 'water') {
      this.chartView.set(view);
    } else if (chartType === 'heating') {
      this.heatingChartView.set(view);
    } else if (chartType === 'electricity') {
      this.electricityChartView.set(view);
    }
  }

  setDisplayMode(mode: DisplayMode, chartType: ChartType = 'water') {
    const key = `${chartType}_display_mode`;
    void this.storage.save(key, mode);

    if (chartType === 'water') {
      this.displayMode.set(mode);
    } else if (chartType === 'heating') {
      this.heatingDisplayMode.set(mode);
    } else if (chartType === 'electricity') {
      this.electricityDisplayMode.set(mode);
    }
  }
}
