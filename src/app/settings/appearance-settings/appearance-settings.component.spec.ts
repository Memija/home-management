import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AppearanceSettingsComponent } from './appearance-settings.component';
import { Season, SeasonService } from '../../services/season.service';
import { ResolvedTheme, Theme, ThemeService } from '../../services/theme.service';
import { LanguageService } from '../../services/language.service';

describe('AppearanceSettingsComponent', () => {
  let fixture: ComponentFixture<AppearanceSettingsComponent>;
  let natureTreeEnabledSignal: import('@angular/core').WritableSignal<boolean>;
  let currentSeasonSignal: import('@angular/core').WritableSignal<Season>;
  let currentThemeSignal: import('@angular/core').WritableSignal<Theme>;
  let mockSeasonService: {
    natureTreeEnabled: import('@angular/core').WritableSignal<boolean>;
    currentSeason: import('@angular/core').WritableSignal<Season>;
    setNatureTreeEnabled: ReturnType<typeof vi.fn>;
    setSeason: ReturnType<typeof vi.fn>;
    resetToNaturalSeason: ReturnType<typeof vi.fn>;
  };
  let mockThemeService: {
    currentTheme: import('@angular/core').WritableSignal<Theme>;
    resolvedTheme: import('@angular/core').WritableSignal<ResolvedTheme>;
    setTheme: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    natureTreeEnabledSignal = signal(false);
    currentSeasonSignal = signal<Season>('summer');
    currentThemeSignal = signal<Theme>('light');

    mockSeasonService = {
      natureTreeEnabled: natureTreeEnabledSignal,
      currentSeason: currentSeasonSignal,
      setNatureTreeEnabled: vi.fn((enabled: boolean) => natureTreeEnabledSignal.set(enabled)),
      setSeason: vi.fn((season: Season) => currentSeasonSignal.set(season)),
      resetToNaturalSeason: vi.fn(),
    };

    mockThemeService = {
      currentTheme: currentThemeSignal,
      resolvedTheme: signal<ResolvedTheme>('light'),
      setTheme: vi.fn((theme: Theme) => currentThemeSignal.set(theme)),
    };

    await TestBed.configureTestingModule({
      imports: [AppearanceSettingsComponent],
      providers: [
        { provide: SeasonService, useValue: mockSeasonService },
        { provide: ThemeService, useValue: mockThemeService },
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
  });

  it('should enable nature tree and display season selector when toggled on', () => {
    const checkbox = fixture.nativeElement.querySelector('#nature-tree-toggle') as HTMLInputElement;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(mockSeasonService.setNatureTreeEnabled).toHaveBeenCalledWith(true);
    const seasonButtons = fixture.nativeElement.querySelectorAll('.season-picker-row .season-btn');
    expect(seasonButtons).toHaveLength(4);
  });

  it('should delegate season selection and natural season reset to SeasonService', () => {
    natureTreeEnabledSignal.set(true);
    fixture.detectChanges();

    const seasonButtons = fixture.nativeElement.querySelectorAll(
      '.season-picker-row .season-btn',
    ) as NodeListOf<HTMLButtonElement>;
    seasonButtons[3].click();
    expect(mockSeasonService.setSeason).toHaveBeenCalledWith('winter');

    const resetBtn = fixture.nativeElement.querySelector('.season-reset-btn') as HTMLButtonElement;
    resetBtn.click();
    expect(mockSeasonService.resetToNaturalSeason).toHaveBeenCalledTimes(1);
  });
});
