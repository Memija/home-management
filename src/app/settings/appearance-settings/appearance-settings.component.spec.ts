import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AppearanceSettingsComponent } from './appearance-settings.component';
import { Season, SeasonService } from '../../services/season.service';
import { ResolvedTheme, Theme, ThemeService } from '../../services/theme.service';
import { LanguageService } from '../../services/language.service';
import { NotificationService } from '../../services/notification.service';

describe('AppearanceSettingsComponent', () => {
  let fixture: ComponentFixture<AppearanceSettingsComponent>;
  let natureTreeEnabledSignal: import('@angular/core').WritableSignal<boolean>;
  let pausedForPerformanceSignal: import('@angular/core').WritableSignal<boolean>;
  let currentSeasonSignal: import('@angular/core').WritableSignal<Season>;
  let currentThemeSignal: import('@angular/core').WritableSignal<Theme>;
  let mockSeasonService: {
    natureTreeEnabled: import('@angular/core').WritableSignal<boolean>;
    pausedForPerformance: import('@angular/core').WritableSignal<boolean>;
    isNatureTreeVisible: import('@angular/core').Signal<boolean>;
    currentSeason: import('@angular/core').WritableSignal<Season>;
    setNatureTreeEnabled: ReturnType<typeof vi.fn>;
    acknowledgePerformancePause: ReturnType<typeof vi.fn>;
    setSeason: ReturnType<typeof vi.fn>;
    resetToNaturalSeason: ReturnType<typeof vi.fn>;
  };
  let mockThemeService: {
    currentTheme: import('@angular/core').WritableSignal<Theme>;
    resolvedTheme: import('@angular/core').WritableSignal<ResolvedTheme>;
    setTheme: ReturnType<typeof vi.fn>;
  };
  let mockNotificationService: {
    resetNatureTreePerformanceDismissal: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    natureTreeEnabledSignal = signal(false);
    pausedForPerformanceSignal = signal(false);
    currentSeasonSignal = signal<Season>('summer');
    currentThemeSignal = signal<Theme>('light');

    mockSeasonService = {
      natureTreeEnabled: natureTreeEnabledSignal,
      pausedForPerformance: pausedForPerformanceSignal,
      isNatureTreeVisible: computed(
        () => natureTreeEnabledSignal() && !pausedForPerformanceSignal(),
      ),
      currentSeason: currentSeasonSignal,
      setNatureTreeEnabled: vi.fn((enabled: boolean) => {
        natureTreeEnabledSignal.set(enabled);
        pausedForPerformanceSignal.set(false);
      }),
      acknowledgePerformancePause: vi.fn(() => {
        natureTreeEnabledSignal.set(false);
        pausedForPerformanceSignal.set(false);
      }),
      setSeason: vi.fn((season: Season) => currentSeasonSignal.set(season)),
      resetToNaturalSeason: vi.fn(),
    };

    mockThemeService = {
      currentTheme: currentThemeSignal,
      resolvedTheme: signal<ResolvedTheme>('light'),
      setTheme: vi.fn((theme: Theme) => currentThemeSignal.set(theme)),
    };

    mockNotificationService = {
      resetNatureTreePerformanceDismissal: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AppearanceSettingsComponent],
      providers: [
        { provide: SeasonService, useValue: mockSeasonService },
        { provide: ThemeService, useValue: mockThemeService },
        { provide: NotificationService, useValue: mockNotificationService },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppearanceSettingsComponent);
    fixture.detectChanges();
  });

  it('should render all four theme options and switch to sand when selected', () => {
    const themeButtons = fixture.nativeElement.querySelectorAll(
      '.theme-btn',
    ) as NodeListOf<HTMLButtonElement>;
    expect(themeButtons).toHaveLength(4);

    themeButtons[1].click();
    fixture.detectChanges();

    expect(mockThemeService.setTheme).toHaveBeenCalledWith('sand');
    expect(themeButtons[1].classList.contains('active')).toBe(true);
  });

  it('should render nature tree toggle unchecked by default and hide season controls', () => {
    const checkbox = fixture.nativeElement.querySelector('#nature-tree-toggle') as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    expect(checkbox.checked).toBe(false);
    expect(fixture.nativeElement.querySelector('.season-picker-row')).toBeNull();
    expect(fixture.nativeElement.querySelector('.performance-notice')).toBeNull();
  });

  it('should enable nature tree and display season selector when toggled on', () => {
    const checkbox = fixture.nativeElement.querySelector('#nature-tree-toggle') as HTMLInputElement;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(mockNotificationService.resetNatureTreePerformanceDismissal).toHaveBeenCalledTimes(1);
    expect(mockSeasonService.setNatureTreeEnabled).toHaveBeenCalledWith(true);
    const seasonButtons = fixture.nativeElement.querySelectorAll('.season-picker-row .season-btn');
    expect(seasonButtons).toHaveLength(4);
  });

  it('should show inline performance notice with Try Again and Dismiss actions when paused for performance', () => {
    natureTreeEnabledSignal.set(true);
    pausedForPerformanceSignal.set(true);
    fixture.detectChanges();

    const checkbox = fixture.nativeElement.querySelector('#nature-tree-toggle') as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    expect(fixture.nativeElement.querySelector('.season-picker-row')).toBeNull();

    const notice = fixture.nativeElement.querySelector('.performance-notice') as HTMLElement;
    expect(notice).toBeTruthy();
    expect(notice.textContent).toContain('SETTINGS.NATURE_TREE_PAUSED_TITLE');
    expect(notice.textContent).toContain('SETTINGS.NATURE_TREE_PAUSED_MESSAGE');

    const retryBtn = notice.querySelector('.performance-retry-btn') as HTMLButtonElement;
    retryBtn.click();
    fixture.detectChanges();
    expect(mockNotificationService.resetNatureTreePerformanceDismissal).toHaveBeenCalled();
    expect(mockSeasonService.setNatureTreeEnabled).toHaveBeenCalledWith(true);

    pausedForPerformanceSignal.set(true);
    fixture.detectChanges();
    const dismissBtn = fixture.nativeElement.querySelector(
      '.performance-dismiss-btn',
    ) as HTMLButtonElement;
    dismissBtn.click();
    expect(mockSeasonService.acknowledgePerformancePause).toHaveBeenCalledTimes(1);
  });

  it('should delegate season selection and natural season reset to SeasonService', () => {
    natureTreeEnabledSignal.set(true);
    fixture.detectChanges();

    const captionEl = fixture.nativeElement.querySelector('.season-caption') as HTMLElement;
    expect(captionEl?.textContent).toContain('SEASONS.SUMMER.TAGLINE');

    const seasonButtons = fixture.nativeElement.querySelectorAll(
      '.season-picker-row .season-btn',
    ) as NodeListOf<HTMLButtonElement>;
    seasonButtons[3].click();
    fixture.detectChanges();
    expect(mockSeasonService.setSeason).toHaveBeenCalledWith('winter');
    expect(captionEl?.textContent).toContain('SEASONS.WINTER.TAGLINE');

    const resetBtn = fixture.nativeElement.querySelector('.season-reset-btn') as HTMLButtonElement;
    resetBtn.click();
    expect(mockSeasonService.resetToNaturalSeason).toHaveBeenCalledTimes(1);
  });
});
