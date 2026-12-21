import { NatureTreeComponent } from './nature-tree.component';
import { ThemeService } from '../../services/theme.service';
import { Season } from '../../services/season.service';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';

describe('NatureTreeComponent', () => {
  let component: NatureTreeComponent;
  let mockSeasonService: {
    currentSeason: ReturnType<typeof signal<Season>>;
    setSeason: (s: Season) => void;
  };

  const mockThemeService = {
    isDarkTheme: signal(false),
    resolvedTheme: signal('light' as const),
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2023, 6, 15)); // Summer time by default

    mockSeasonService = {
      currentSeason: signal<Season>('summer'),
      setSeason: (s: Season) => mockSeasonService.currentSeason.set(s),
    };

    // Direct instantiation with manual season/tree setup since effect() requires Angular runtime
    component = Object.create(NatureTreeComponent.prototype);
    Object.assign(component, {
      branches: [],
      snowflakes: [],
      raindrops: [],
      season: 'summer',
      themeService: mockThemeService as unknown as ThemeService,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Weather Generation', () => {
    it('should generate snowflakes in winter', () => {
      component.season = 'winter';
      // Access private method via bracket notation for testing
      component['resetAndGenerate']();
      expect(component.snowflakes.length).toBeGreaterThan(0);
      expect(component.raindrops).toHaveLength(0);
    });

    it('should generate raindrops in autumn', () => {
      component.season = 'autumn';
      component['resetAndGenerate']();
      expect(component.raindrops.length).toBeGreaterThan(0);
      expect(component.snowflakes).toHaveLength(0);
    });

    it('should generate no weather in summer', () => {
      component.season = 'summer';
      component['resetAndGenerate']();
      expect(component.snowflakes).toHaveLength(0);
      expect(component.raindrops).toHaveLength(0);
    });

    it('should generate no weather in spring', () => {
      component.season = 'spring';
      component['resetAndGenerate']();
      expect(component.snowflakes).toHaveLength(0);
      expect(component.raindrops).toHaveLength(0);
    });
  });

  describe('Tree Generation', () => {
    it('should generate branches', () => {
      component.season = 'summer';
      component['resetAndGenerate']();
      expect(component.branches.length).toBeGreaterThan(0);
      // Main trunk should have children
      expect(component.branches[0].children.length).toBeGreaterThan(0);
    });

    interface BranchLike {
      children: BranchLike[];
      leaves?: unknown[];
      flowers?: unknown[];
    }

    it('should generate flowers only in spring', () => {
      component.season = 'spring';
      component['resetAndGenerate']();

      let hasFlowers = false;
      const scanFlowers = (branches: BranchLike[]) => {
        for (const branch of branches) {
          if (branch.flowers && branch.flowers.length > 0) hasFlowers = true;
          scanFlowers(branch.children);
        }
      };
      scanFlowers(component.branches as unknown as BranchLike[]);

      expect(hasFlowers).toBe(true);
    });

    it('should not generate leaves in winter', () => {
      component.season = 'winter';
      component['resetAndGenerate']();

      let hasLeaves = false;
      const scanLeaves = (branches: BranchLike[]) => {
        for (const branch of branches) {
          if (branch.leaves && branch.leaves.length > 0) hasLeaves = true;
          scanLeaves(branch.children);
        }
      };
      scanLeaves(component.branches as unknown as BranchLike[]);

      // Winter should not have leaves
      expect(hasLeaves).toBe(false);
    });

    it('should generate leaves in summer', () => {
      component.season = 'summer';
      component['resetAndGenerate']();

      let hasLeaves = false;
      const scanLeaves = (branches: BranchLike[]) => {
        for (const branch of branches) {
          if (branch.leaves && branch.leaves.length > 0) hasLeaves = true;
          scanLeaves(branch.children);
        }
      };
      scanLeaves(component.branches as unknown as BranchLike[]);

      expect(hasLeaves).toBe(true);
    });
  });

  describe('Performance Monitoring', () => {
    it('should disable the tree and notify SeasonService when visible FPS drops below 24', () => {
      const disableForPerformance = vi.fn();
      const markForCheck = vi.fn();
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      Object.assign(component, {
        seasonService: {
          ...mockSeasonService,
          disabled: signal(false),
          disableForPerformance,
        },
        cdr: { markForCheck },
        perfTimeoutId: null,
        perfRafId: null,
        visibilityHandler: null,
      });

      const rafQueue: FrameRequestCallback[] = [];
      const rafSpy = vi
        .spyOn(window, 'requestAnimationFrame')
        .mockImplementation((cb: FrameRequestCallback) => {
          rafQueue.push(cb);
          return rafQueue.length;
        });

      component['resetAndGenerate']();
      expect(component.branches.length).toBeGreaterThan(0);

      component['checkPerformance']();
      vi.advanceTimersByTime(1500);

      // Simulate 30 frames at ~10 FPS (100ms per frame)
      let timestamp = 0;
      while (rafQueue.length > 0) {
        const nextCb = rafQueue.shift();
        nextCb?.(timestamp);
        timestamp += 100;
      }

      expect(disableForPerformance).toHaveBeenCalledTimes(1);
      expect(component.branches).toHaveLength(0);
      expect(markForCheck).toHaveBeenCalled();

      rafSpy.mockRestore();
      warnSpy.mockRestore();
    });

    it('should pause sampling while the tab is hidden instead of falsely disabling the tree', () => {
      const disableForPerformance = vi.fn();
      const visibilitySpy = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

      Object.assign(component, {
        seasonService: {
          ...mockSeasonService,
          disabled: signal(false),
          disableForPerformance,
        },
        cdr: { markForCheck: vi.fn() },
        perfTimeoutId: null,
        perfRafId: null,
        visibilityHandler: null,
      });

      const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);

      component['checkPerformance']();
      vi.advanceTimersByTime(1500);

      expect(rafSpy).not.toHaveBeenCalled();
      expect(disableForPerformance).not.toHaveBeenCalled();

      component.ngOnDestroy();
      visibilitySpy.mockRestore();
      rafSpy.mockRestore();
    });
  });
});
