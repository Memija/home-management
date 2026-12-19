import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LocalStorageService } from './local-storage.service';
import { STORAGE_SERVICE } from './storage.service';
import { ElectricityRecord, parseSafeDate } from '../models/records.model';
import { saveSyncedPreference } from '../utils/storage-sync.utils';

const CONFIRMED_METER_CHANGES_KEY = 'electricity_confirmed_meter_changes';
const DISMISSED_METER_CHANGES_KEY = 'electricity_dismissed_meter_changes';

@Injectable({
  providedIn: 'root',
})
export class ElectricityMeterService {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly storageService = inject(STORAGE_SERVICE, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly meterChangesCache = new WeakMap<
    ElectricityRecord[],
    { length: number; changes: string[] }
  >();

  // Signals for stored state
  readonly confirmedMeterChanges = signal<string[]>(
    this.loadStoredMeterChanges(CONFIRMED_METER_CHANGES_KEY),
  );
  readonly dismissedMeterChanges = signal<string[]>(
    this.loadStoredMeterChanges(DISMISSED_METER_CHANGES_KEY),
  );

  constructor() {
    this.storageService?.dataRefreshed$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reloadFromStorage());
  }

  /**
   * Detects meter changes (drops in value) in the provided records.
   * Returns an array of dates (ISO strings) where a drop occurred.
   */
  detectMeterChanges(records: ElectricityRecord[]): string[] {
    const cached = this.meterChangesCache.get(records);
    if (cached?.length === records.length) {
      return cached.changes;
    }

    const changes: string[] = [];
    for (let i = 1; i < records.length; i++) {
      const curr = records[i];
      const prev = records[i - 1];
      if (curr.value < prev.value) {
        changes.push(parseSafeDate(curr.date).toISOString());
      }
    }

    this.meterChangesCache.set(records, { length: records.length, changes });
    return changes;
  }

  /**
   * filters detected changes against confirmed and dismissed changes.
   */
  filterUnconfirmed(detectedChanges: string[]): string[] {
    if (detectedChanges.length === 0) return [];
    const ignored = new Set<string>([
      ...this.confirmedMeterChanges(),
      ...this.dismissedMeterChanges(),
    ]);
    return detectedChanges.filter((d) => !ignored.has(d));
  }

  confirmMeterChange(date: string): void {
    this.confirmedMeterChanges.update((changes) => [...changes, date]);
    saveSyncedPreference(
      CONFIRMED_METER_CHANGES_KEY,
      this.confirmedMeterChanges(),
      this.localStorageService,
      this.storageService,
    );
  }

  dismissMeterChange(date: string): void {
    this.dismissedMeterChanges.update((changes) => [...changes, date]);
    saveSyncedPreference(
      DISMISSED_METER_CHANGES_KEY,
      this.dismissedMeterChanges(),
      this.localStorageService,
      this.storageService,
    );
  }

  // --- Private Storage Logic ---

  private reloadFromStorage(): void {
    this.confirmedMeterChanges.set(this.loadStoredMeterChanges(CONFIRMED_METER_CHANGES_KEY));
    this.dismissedMeterChanges.set(this.loadStoredMeterChanges(DISMISSED_METER_CHANGES_KEY));
  }

  private loadStoredMeterChanges(key: string): string[] {
    const stored = this.localStorageService.getPreference(key);
    if (!stored) return [];
    try {
      const parsed: unknown = JSON.parse(stored);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  }
}
