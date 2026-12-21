import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideAngularModule, Palette, RotateCcw, Trees } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { Season, SEASON_ORDER, SeasonService } from '../../services/season.service';
import { Theme, THEME_LABEL_KEYS, THEME_ORDER, ThemeService } from '../../services/theme.service';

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
  labelKey: `SEASONS.${season.toUpperCase()}.NAME`,
}));

const THEME_OPTIONS: readonly ThemeOption[] = THEME_ORDER.map((theme) => ({
  id: theme,
  labelKey: THEME_LABEL_KEYS[theme],
  swatchClass: `theme-swatch--${theme}`,
}));

@Component({
  selector: 'app-appearance-settings',
  standalone: true,
  imports: [TranslatePipe, LucideAngularModule],
  templateUrl: './appearance-settings.component.html',
  styleUrl: './appearance-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppearanceSettingsComponent {
  protected readonly seasonService = inject(SeasonService);
  protected readonly themeService = inject(ThemeService);

  protected readonly PaletteIcon = Palette;
  protected readonly TreesIcon = Trees;
  protected readonly ResetIcon = RotateCcw;
  protected readonly seasonOptions = SEASON_OPTIONS;
  protected readonly themeOptions = THEME_OPTIONS;

  protected selectTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  protected onNatureTreeToggle(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.seasonService.setNatureTreeEnabled(input.checked);
  }

  protected selectSeason(season: Season): void {
    this.seasonService.setSeason(season);
  }

  protected resetSeason(): void {
    this.seasonService.resetToNaturalSeason();
  }
}
