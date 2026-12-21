import { Injectable, DestroyRef, signal, computed, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { LocalStorageService } from './local-storage.service';
import { STORAGE_SERVICE } from './storage.service';
import { parseStoredBoolean, saveSyncedPreference } from '../utils/storage-sync.utils';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** Storage key for user's preferred season override (hm = homemanagement) */
const SEASON_STORAGE_KEY = 'season';
/** Storage key for last synced day to detect new days */
const SEASON_SYNC_KEY = 'season_sync';
/** Storage key for opt-in background nature tree visibility */
const NATURE_TREE_ENABLED_KEY = 'nature_tree_enabled';
/** Storage key for automatic low-FPS performance disablement */
const NATURE_TREE_DISABLED_KEY = 'nature_tree_disabled';

/** Ordered list of seasons for cycling */
export const SEASON_ORDER: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** Returns the i18n translation key for a season's display name. */
export function getSeasonNameKey(season: Season): string {
  return `SEASONS.${season.toUpperCase()}.NAME`;
}

/** Returns the i18n translation key for a season's editorial tagline. */
export function getSeasonTaglineKey(season: Season): string {
  return `SEASONS.${season.toUpperCase()}.TAGLINE`;
}

@Injectable({
  providedIn: 'root',
})
export class SeasonService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly storage = inject(STORAGE_SERVICE, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  /** Current active season */
  readonly currentSeason = signal<Season>(this.getInitialSeason());

  /** Opt-in user preference for the background nature tree (off by default) */
  readonly natureTreeEnabled = signal<boolean>(this.getInitialNatureTreeEnabled());

  /** When true, tree + switcher are disabled due to poor browser performance */
  readonly disabled = signal(this.getInitialDisabled());

  /** True when the user enabled the tree but it was paused automatically for performance */
  readonly pausedForPerformance = signal<boolean>(this.getInitialPausedForPerformance());

  /** Ephemeral live notice shown immediately when a runtime performance shutdown occurs */
  readonly performanceNoticeVisible = signal<boolean>(false);

  /** Ephemeral one-time seasonal message toast shown on tree activation or season change */
  readonly seasonToastVisible = signal<boolean>(false);

  /** Incremented on each toast trigger so auto-dismiss timers reset on consecutive changes */
  readonly seasonToastRevision = signal<number>(0);

  /** True only when explicitly opted-in and not performance-disabled */
  readonly isNatureTreeVisible = computed(() => this.natureTreeEnabled() && !this.disabled());

  constructor() {
    const sub = this.storage?.dataRefreshed$?.subscribe(() => this.refreshFromStorage());
    if (sub) {
      this.destroyRef.onDestroy(() => sub.unsubscribe());
    }
  }

  private getInitialNatureTreeEnabled(): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    try {
      return (
        parseStoredBoolean(this.localStorageService.getPreference(NATURE_TREE_ENABLED_KEY)) === true
      );
    } catch {
      return false;
    }
  }

  private parseStoredSeason(raw: string | null): Season | null {
    if (!raw) return null;
    const normalized = raw.replace(/^"|"$/g, '');
    return SEASON_ORDER.includes(normalized as Season) ? (normalized as Season) : null;
  }

  /**
   * Re-hydrates synced preferences after a cloud pull without firing ephemeral toasts
   * or overriding this device's local performance safeguard.
   */
  private refreshFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const syncedEnabled = this.getInitialNatureTreeEnabled();
    this.natureTreeEnabled.set(syncedEnabled);
    this.pausedForPerformance.set(this.getInitialPausedForPerformance());
    if (!syncedEnabled) {
      this.seasonToastVisible.set(false);
    }

    const syncedSeason = this.parseStoredSeason(
      this.localStorageService.getPreference(SEASON_STORAGE_KEY),
    );
    if (syncedSeason) {
      this.currentSeason.set(syncedSeason);
      const today = new Date().toISOString().split('T')[0];
      this.localStorageService.setPreference(SEASON_SYNC_KEY, today);
    } else {
      this.currentSeason.set(this.getNaturalSeason());
    }
  }

  private getInitialPausedForPerformance(): boolean {
    if (!isPlatformBrowser(this.platformId) || !this.natureTreeEnabled()) return false;
    try {
      return this.localStorageService.getPreference(NATURE_TREE_DISABLED_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private getInitialDisabled(): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    try {
      if (this.localStorageService.getPreference(NATURE_TREE_DISABLED_KEY) === 'true') {
        return true;
      }
      if (
        typeof navigator !== 'undefined' &&
        (navigator as Navigator & { webdriver?: boolean }).webdriver
      ) {
        return true;
      }
    } catch {
      // Ignore
    }
    return false;
  }

  /**
   * Determine the natural season based on astronomical seasons (Northern Hemisphere).
   * - Spring: March 20 – June 20
   * - Summer: June 21 – September 22
   * - Autumn: September 23 – December 20
   * - Winter: December 21 – March 19
   */
  private getNaturalSeason(date: Date = new Date()): Season {
    const md = (date.getMonth() + 1) * 100 + date.getDate();
    if (md >= 320 && md <= 620) return 'spring';
    if (md >= 621 && md <= 922) return 'summer';
    if (md >= 923 && md <= 1220) return 'autumn';
    return 'winter';
  }

  /**
   * Get the stored season override, or fall back to the natural season.
   */
  private getInitialSeason(): Season {
    if (!isPlatformBrowser(this.platformId)) return 'summer';

    const today = new Date().toISOString().split('T')[0];
    const lastSync = this.localStorageService.getPreference(SEASON_SYNC_KEY);

    // If it's a new day, we reset the preference to revert to natural season
    if (lastSync !== today) {
      this.localStorageService.removePreference(SEASON_STORAGE_KEY);
      this.localStorageService.setPreference(SEASON_SYNC_KEY, today);
      return this.getNaturalSeason();
    }

    const stored = this.parseStoredSeason(
      this.localStorageService.getPreference(SEASON_STORAGE_KEY),
    );
    return stored ?? this.getNaturalSeason();
  }

  /**
   * Set the season and persist the preference (synced via Firebase in cloud mode).
   */
  setSeason(season: Season): void {
    this.currentSeason.set(season);
    if (isPlatformBrowser(this.platformId)) {
      saveSyncedPreference(SEASON_STORAGE_KEY, season, this.localStorageService, this.storage);
      // Ensure sync date is updated when user makes a manual choice
      const today = new Date().toISOString().split('T')[0];
      this.localStorageService.setPreference(SEASON_SYNC_KEY, today);
    }
    if (this.isNatureTreeVisible()) {
      this.triggerSeasonToast();
    }
  }

  /**
   * Cycle to the next season.
   */
  nextSeason(): void {
    const current = this.currentSeason();
    const currentIndex = SEASON_ORDER.indexOf(current);
    const nextIndex = (currentIndex + 1) % SEASON_ORDER.length;
    this.setSeason(SEASON_ORDER[nextIndex]);
  }

  /**
   * Cycle to the previous season.
   */
  previousSeason(): void {
    const current = this.currentSeason();
    const currentIndex = SEASON_ORDER.indexOf(current);
    const prevIndex = (currentIndex - 1 + SEASON_ORDER.length) % SEASON_ORDER.length;
    this.setSeason(SEASON_ORDER[prevIndex]);
  }

  /**
   * Reset to the natural season based on the current date.
   */
  resetToNaturalSeason(): void {
    const natural = this.getNaturalSeason();
    this.currentSeason.set(natural);
    if (isPlatformBrowser(this.platformId)) {
      if (this.storage) {
        void this.storage.delete(SEASON_STORAGE_KEY);
      } else {
        this.localStorageService.removePreference(SEASON_STORAGE_KEY);
      }
    }
    if (this.isNatureTreeVisible()) {
      this.triggerSeasonToast();
    }
  }

  /**
   * Enable or disable the opt-in background nature tree and persist the preference.
   */
  setNatureTreeEnabled(enabled: boolean): void {
    this.natureTreeEnabled.set(enabled);
    this.pausedForPerformance.set(false);
    this.performanceNoticeVisible.set(false);
    if (enabled && this.disabled()) {
      this.disabled.set(false);
    }
    if (isPlatformBrowser(this.platformId)) {
      saveSyncedPreference(
        NATURE_TREE_ENABLED_KEY,
        enabled,
        this.localStorageService,
        this.storage,
      );
      this.localStorageService.removePreference(NATURE_TREE_DISABLED_KEY);
    }
    if (enabled) {
      this.triggerSeasonToast();
    } else {
      this.seasonToastVisible.set(false);
    }
  }

  /**
   * Toggle the background nature tree visibility preference.
   */
  toggleNatureTree(): void {
    this.setNatureTreeEnabled(!this.isNatureTreeVisible());
  }

  /**
   * Disable the nature tree due to high compute load and notify the user.
   */
  disableForPerformance(): void {
    this.disabled.set(true);
    this.pausedForPerformance.set(true);
    this.seasonToastVisible.set(false);
    this.performanceNoticeVisible.set(true);
    if (isPlatformBrowser(this.platformId)) {
      this.localStorageService.setPreference(NATURE_TREE_DISABLED_KEY, 'true');
    }
  }

  /**
   * Dismiss the ephemeral seasonal toast until the next activation or season change.
   */
  dismissSeasonToast(): void {
    this.seasonToastVisible.set(false);
  }

  private triggerSeasonToast(): void {
    this.seasonToastVisible.set(true);
    this.seasonToastRevision.update((rev) => rev + 1);
  }

  /**
   * Dismiss the ephemeral live toast while preserving the Settings status explanation.
   */
  dismissPerformanceNotice(): void {
    this.performanceNoticeVisible.set(false);
  }

  /**
   * Acknowledge the performance pause and turn the preference off cleanly.
   */
  acknowledgePerformancePause(): void {
    this.setNatureTreeEnabled(false);
  }
}
