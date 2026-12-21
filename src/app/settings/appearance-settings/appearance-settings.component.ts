import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LucideAngularModule, Palette, RotateCcw, Trees } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { NatureTreeNoticeComponent } from '../../shared/nature-tree-notice/nature-tree-notice.component';
import {
  BrandIconComponent,
  type BrandIconName,
} from '../../shared/brand-icon/brand-icon.component';
import {
  Season,
  SEASON_ORDER,
  SeasonService,
  getSeasonNameKey,
  getSeasonTaglineKey,
} from '../../services/season.service';
import { Theme, THEME_LABEL_KEYS, THEME_ORDER, ThemeService } from '../../services/theme.service';
import { NotificationService } from '../../services/notification.service';

interface SeasonOption {
  readonly id: Season;
  readonly labelKey: string;
}

interface ThemeOption {
  readonly id: Theme;
  readonly labelKey: string;
  readonly swatchClass: string;
}

const SEASON_OPTIONS: readonly SeasonOption[] = SEASON_ORDER.map((season) => ({
  id: season,
  labelKey: getSeasonNameKey(season),
}));

const THEME_OPTIONS: readonly ThemeOption[] = THEME_ORDER.map((theme) => ({
  id: theme,
  labelKey: THEME_LABEL_KEYS[theme],
  swatchClass: `theme-swatch--${theme}`,
}));

@Component({
  selector: 'app-appearance-settings',
  standalone: true,
  imports: [TranslatePipe, LucideAngularModule, NatureTreeNoticeComponent, BrandIconComponent],
  templateUrl: './appearance-settings.component.html',
  styleUrl: './appearance-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppearanceSettingsComponent {
  protected readonly seasonService = inject(SeasonService);
  protected readonly themeService = inject(ThemeService);
  private readonly notificationService = inject(NotificationService);

  protected readonly PaletteIcon = Palette;
  protected readonly TreesIcon = Trees;
  protected readonly ResetIcon = RotateCcw;
  protected readonly seasonOptions = SEASON_OPTIONS;
  protected readonly themeOptions = THEME_OPTIONS;

  protected readonly isNatureTreeActive = computed<boolean>(
    () => this.seasonService.isNatureTreeVisible?.() ?? this.seasonService.natureTreeEnabled(),
  );

  protected readonly isPausedForPerformance = computed<boolean>(
    () => this.seasonService.pausedForPerformance?.() ?? false,
  );

  protected readonly activeSeasonIcon = computed<BrandIconName>(
    () => this.seasonService.currentSeason() as Season,
  );

  protected readonly activeSeasonTaglineKey = computed<string>(() =>
    getSeasonTaglineKey(this.seasonService.currentSeason()),
  );

  protected selectTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  protected onNatureTreeToggle(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.checked) {
      this.notificationService.resetNatureTreePerformanceDismissal?.();
    }
    this.seasonService.setNatureTreeEnabled(input.checked);
  }

  protected retryNatureTree(): void {
    this.notificationService.resetNatureTreePerformanceDismissal?.();
    this.seasonService.setNatureTreeEnabled(true);
  }

  protected dismissPerformancePause(): void {
    this.seasonService.acknowledgePerformancePause?.();
  }

  protected selectSeason(season: Season): void {
    this.seasonService.setSeason(season);
  }

  protected resetSeason(): void {
    this.seasonService.resetToNaturalSeason();
  }
}
