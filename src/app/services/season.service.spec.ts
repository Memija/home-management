import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { Subject } from 'rxjs';
import { SeasonService, Season } from './season.service';
import { STORAGE_SERVICE } from './storage.service';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('SeasonService', () => {
  describe('Browser Platform Environment', () => {
    let dataRefreshedSubject: Subject<void>;
    let mockSyncedStorage: {
      save: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
      dataRefreshed$: Subject<void>;
    };

    beforeEach(() => {
      const store: Record<string, string> = {};
      const mockStorage: Storage = {
        getItem: (key: string) => store[key] || null,
        setItem: (key: string, value: string) => {
          store[key] = value;
        },
        removeItem: (key: string) => {
          delete store[key];
        },
        clear: () => {
          for (const k in store) delete store[k];
        },
        key: (index: number) => Object.keys(store)[index] || null,
        get length() {
          return Object.keys(store).length;
        },
      };
      vi.stubGlobal('localStorage', mockStorage);
      localStorage.clear();
      vi.useFakeTimers();

      dataRefreshedSubject = new Subject<void>();
      mockSyncedStorage = {
        save: vi.fn((key: string, data: unknown) => {
          localStorage.setItem(`hm_${key}`, typeof data === 'string' ? data : JSON.stringify(data));
          return Promise.resolve();
        }),
        delete: vi.fn((key: string) => {
          localStorage.removeItem(`hm_${key}`);
          return Promise.resolve();
        }),
        dataRefreshed$: dataRefreshedSubject,
      };

      TestBed.configureTestingModule({
        providers: [
          { provide: PLATFORM_ID, useValue: 'browser' },
          { provide: STORAGE_SERVICE, useValue: mockSyncedStorage },
        ],
      });
    });

    afterEach(() => {
      vi.useRealTimers();
      localStorage.clear();
    });

    it('should be created', () => {
      const service = TestBed.inject(SeasonService);
      expect(service).toBeTruthy();
    });

    describe('getNaturalSeason mapping (edge cases)', () => {
      const testCases: { date: Date; expected: Season }[] = [
        { date: new Date(2023, 2, 19), expected: 'winter' }, // Mar 19 (last day of winter)
        { date: new Date(2023, 2, 20), expected: 'spring' }, // Mar 20 (first day of spring)
        { date: new Date(2023, 5, 20), expected: 'spring' }, // Jun 20 (last day of spring)
        { date: new Date(2023, 5, 21), expected: 'summer' }, // Jun 21 (first day of summer)
        { date: new Date(2023, 8, 2), expected: 'summer' }, // Sep 2 (early September)
        { date: new Date(2023, 8, 22), expected: 'summer' }, // Sep 22 (last day of summer)
        { date: new Date(2023, 8, 23), expected: 'autumn' }, // Sep 23 (first day of autumn)
        { date: new Date(2023, 11, 20), expected: 'autumn' }, // Dec 20 (last day of autumn)
        { date: new Date(2023, 11, 21), expected: 'winter' }, // Dec 21 (first day of winter)
      ];

      testCases.forEach(({ date, expected }) => {
        it(`should return ${expected} for ${date.toDateString()}`, () => {
          vi.setSystemTime(date);
          const service = TestBed.inject(SeasonService);
          expect(service.currentSeason()).toBe(expected);
        });
      });
    });

    describe('localStorage initialization', () => {
      it('should load season from localStorage if valid and same day', () => {
        const todayStr = new Date().toISOString().split('T')[0];
        localStorage.setItem('hm_season', 'autumn');
        localStorage.setItem('hm_season_sync', todayStr);
        const service = TestBed.inject(SeasonService);
        expect(service.currentSeason()).toBe('autumn');
      });

      it('should fallback to natural season if localStorage has an invalid value', () => {
        vi.setSystemTime(new Date(2023, 6, 15)); // July -> summer
        localStorage.setItem('hm_season', 'invalid-season');
        const service = TestBed.inject(SeasonService);
        expect(service.currentSeason()).toBe('summer');
      });

      it('should fallback to natural season if localStorage is empty', () => {
        vi.setSystemTime(new Date(2023, 3, 15)); // April -> spring
        const service = TestBed.inject(SeasonService);
        expect(service.currentSeason()).toBe('spring');
      });
    });

    describe('Season cycling bounds', () => {
      it('nextSeason should cycle from winter to spring (wrap around forward)', () => {
        const todayStr = new Date().toISOString().split('T')[0];
        localStorage.setItem('hm_season', 'winter');
        localStorage.setItem('hm_season_sync', todayStr);
        const service = TestBed.inject(SeasonService);
        service.nextSeason();
        expect(service.currentSeason()).toBe('spring');
        expect(localStorage.getItem('hm_season')).toBe('spring');
      });

      it('previousSeason should cycle from spring to winter (wrap around backward)', () => {
        const todayStr = new Date().toISOString().split('T')[0];
        localStorage.setItem('hm_season', 'spring');
        localStorage.setItem('hm_season_sync', todayStr);
        const service = TestBed.inject(SeasonService);
        service.previousSeason();
        expect(service.currentSeason()).toBe('winter');
        expect(localStorage.getItem('hm_season')).toBe('winter');
      });

      it('nextSeason and previousSeason should handle regular cycles seamlessly', () => {
        const todayStr = new Date().toISOString().split('T')[0];
        localStorage.setItem('hm_season', 'spring');
        localStorage.setItem('hm_season_sync', todayStr);
        const service = TestBed.inject(SeasonService);

        service.nextSeason();
        expect(service.currentSeason()).toBe('summer');
        service.nextSeason();
        expect(service.currentSeason()).toBe('autumn');

        service.previousSeason();
        expect(service.currentSeason()).toBe('summer'); // Back down
      });
    });

    describe('State operations', () => {
      it('setSeason should update the signal and localStorage', () => {
        const service = TestBed.inject(SeasonService);
        service.setSeason('winter');
        expect(service.currentSeason()).toBe('winter');
        expect(localStorage.getItem('hm_season')).toBe('winter');
      });

      it('resetToNaturalSeason should set natural season and remove localStorage config', () => {
        vi.setSystemTime(new Date(2023, 9, 15)); // Oct -> autumn
        const todayStr = new Date(2023, 9, 15).toISOString().split('T')[0];
        localStorage.setItem('hm_season', 'summer');
        localStorage.setItem('hm_season_sync', todayStr);
        const service = TestBed.inject(SeasonService);

        expect(service.currentSeason()).toBe('summer'); // Read from setup localStorage

        service.resetToNaturalSeason();
        expect(service.currentSeason()).toBe('autumn'); // Reset using natural (mocked) Date
        expect(localStorage.getItem('hm_season')).toBeNull(); // localStorage value cleared
      });

      describe('Daily reset functionality', () => {
        it('should reset season to natural if the day has changed', () => {
          const today = new Date(2023, 3, 15); // April -> spring
          const yesterday = new Date(2023, 3, 14);
          const yesterdayStr = yesterday.toISOString().split('T')[0];

          vi.setSystemTime(today);
          localStorage.setItem('hm_season', 'winter');
          localStorage.setItem('hm_season_sync', yesterdayStr);

          const service = TestBed.inject(SeasonService);
          expect(service.currentSeason()).toBe('spring');
          expect(localStorage.getItem('hm_season')).toBeNull();
          expect(localStorage.getItem('hm_season_sync')).toBe(today.toISOString().split('T')[0]);
        });

        it('should keep season override if it is still the same day', () => {
          const today = new Date(2023, 2, 15);
          const todayStr = today.toISOString().split('T')[0];

          vi.setSystemTime(today);
          localStorage.setItem('hm_season', 'winter');
          localStorage.setItem('hm_season_sync', todayStr);

          const service = TestBed.inject(SeasonService);
          expect(service.currentSeason()).toBe('winter');
          expect(localStorage.getItem('hm_season')).toBe('winter');
        });
      });

      describe('Nature tree opt-in preference', () => {
        it('should disable nature tree by default when preference is unset', () => {
          const service = TestBed.inject(SeasonService);
          expect(service.natureTreeEnabled()).toBe(false);
          expect(service.isNatureTreeVisible()).toBe(false);
        });

        it('should hydrate nature tree enabled state from localStorage', () => {
          localStorage.setItem('hm_nature_tree_enabled', 'true');
          const service = TestBed.inject(SeasonService);
          expect(service.natureTreeEnabled()).toBe(true);
        });

        it('should persist preference and clear performance disablement when explicitly enabled', () => {
          localStorage.setItem('hm_nature_tree_disabled', 'true');
          const service = TestBed.inject(SeasonService);
          expect(service.disabled()).toBe(true);

          service.setNatureTreeEnabled(true);
          expect(service.natureTreeEnabled()).toBe(true);
          expect(service.disabled()).toBe(false);
          expect(service.isNatureTreeVisible()).toBe(true);
          expect(localStorage.getItem('hm_nature_tree_enabled')).toBe('true');
          expect(localStorage.getItem('hm_nature_tree_disabled')).toBeNull();

          service.toggleNatureTree();
          expect(service.natureTreeEnabled()).toBe(false);
          expect(service.isNatureTreeVisible()).toBe(false);
          expect(localStorage.getItem('hm_nature_tree_enabled')).toBe('false');
        });

        it('should expose pausedForPerformance and live toast when disableForPerformance is triggered', () => {
          const service = TestBed.inject(SeasonService);
          service.setNatureTreeEnabled(true);

          service.disableForPerformance();
          expect(service.disabled()).toBe(true);
          expect(service.pausedForPerformance()).toBe(true);
          expect(service.performanceNoticeVisible()).toBe(true);
          expect(service.isNatureTreeVisible()).toBe(false);
          expect(localStorage.getItem('hm_nature_tree_disabled')).toBe('true');

          service.dismissPerformanceNotice();
          expect(service.performanceNoticeVisible()).toBe(false);
          expect(service.pausedForPerformance()).toBe(true);

          service.acknowledgePerformancePause();
          expect(service.natureTreeEnabled()).toBe(false);
          expect(service.pausedForPerformance()).toBe(false);
          expect(localStorage.getItem('hm_nature_tree_enabled')).toBe('false');
          expect(localStorage.getItem('hm_nature_tree_disabled')).toBeNull();
        });

        it('should hydrate pausedForPerformance on reload without showing the live toast', () => {
          localStorage.setItem('hm_nature_tree_enabled', 'true');
          localStorage.setItem('hm_nature_tree_disabled', 'true');

          const service = TestBed.inject(SeasonService);
          expect(service.pausedForPerformance()).toBe(true);
          expect(service.performanceNoticeVisible()).toBe(false);
          expect(service.seasonToastVisible()).toBe(false);
          expect(service.isNatureTreeVisible()).toBe(false);
        });

        it('should show one-time seasonal toast on activation, re-activation, and season change only when tree is active', () => {
          localStorage.setItem('hm_nature_tree_enabled', 'true');
          const service = TestBed.inject(SeasonService);
          // Reloading with the tree already enabled does not auto-popup the one-time toast
          expect(service.seasonToastVisible()).toBe(false);

          // Changing season while tree is active triggers the toast
          service.setSeason('winter');
          expect(service.seasonToastVisible()).toBe(true);
          const firstRev = service.seasonToastRevision();

          // Dismissing hides it until the next season change or re-activation
          service.dismissSeasonToast();
          expect(service.seasonToastVisible()).toBe(false);

          service.nextSeason();
          expect(service.seasonToastVisible()).toBe(true);
          expect(service.seasonToastRevision()).toBeGreaterThan(firstRev);

          // Turning off clears toast; changing season while off does not show it
          service.setNatureTreeEnabled(false);
          expect(service.seasonToastVisible()).toBe(false);
          service.setSeason('autumn');
          expect(service.seasonToastVisible()).toBe(false);

          // Re-activating repeats the toast
          service.setNatureTreeEnabled(true);
          expect(service.seasonToastVisible()).toBe(true);

          // Performance shutdown replaces seasonal toast with performance notice
          service.disableForPerformance();
          expect(service.seasonToastVisible()).toBe(false);
          expect(service.performanceNoticeVisible()).toBe(true);
        });

        it('should sync nature_tree_enabled and season through STORAGE_SERVICE and react to cloud dataRefreshed$', () => {
          vi.setSystemTime(new Date(2023, 6, 15)); // July -> summer
          const service = TestBed.inject(SeasonService);

          service.setNatureTreeEnabled(true);
          expect(mockSyncedStorage.save).toHaveBeenCalledWith('nature_tree_enabled', true);

          service.setSeason('winter');
          expect(mockSyncedStorage.save).toHaveBeenCalledWith('season', 'winter');

          service.resetToNaturalSeason();
          expect(mockSyncedStorage.delete).toHaveBeenCalledWith('season');

          // Simulate another device syncing nature_tree_enabled=true and season=autumn via cloud pull
          service.dismissSeasonToast();
          localStorage.setItem('hm_nature_tree_enabled', 'true');
          localStorage.setItem('hm_season', '"autumn"');
          dataRefreshedSubject.next();

          expect(service.natureTreeEnabled()).toBe(true);
          expect(service.currentSeason()).toBe('autumn');
          // Background cloud sync must not pop up the ephemeral toast
          expect(service.seasonToastVisible()).toBe(false);

          // Simulate another device disabling the tree while this device has local performance disablement
          localStorage.setItem('hm_nature_tree_enabled', 'false');
          localStorage.removeItem('hm_season');
          dataRefreshedSubject.next();

          expect(service.natureTreeEnabled()).toBe(false);
          expect(service.currentSeason()).toBe('summer');
        });
      });
    });
  });

  describe('Server Platform Environment', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
      });
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('should initialize with summer without attempting to access localStorage', () => {
      const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
      const service = TestBed.inject(SeasonService);

      expect(service.currentSeason()).toBe('summer');
      expect(getItemSpy).not.toHaveBeenCalled();
    });

    it('setSeason should update the active signal but avoid engaging localStorage', () => {
      const service = TestBed.inject(SeasonService);
      const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

      service.setSeason('winter');
      expect(service.currentSeason()).toBe('winter');
      expect(setItemSpy).not.toHaveBeenCalled();
    });

    it('resetToNaturalSeason should resolve to active Date mapping without engaging localStorage', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2023, 11, 25)); // Dec -> winter

      const service = TestBed.inject(SeasonService);
      const removeItemSpy = vi.spyOn(Storage.prototype, 'removeItem');

      service.resetToNaturalSeason();
      expect(service.currentSeason()).toBe('winter');
      expect(removeItemSpy).not.toHaveBeenCalled();
    });
  });
});
