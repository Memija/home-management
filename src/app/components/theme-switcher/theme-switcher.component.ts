import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import {
  Check,
  ChevronDown,
  LucideAngularModule,
  LucideIconData,
  Monitor,
  Moon,
  Sun,
  Sunset,
} from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageService } from '../../services/language.service';
import { Theme, THEME_LABEL_KEYS, THEME_ORDER, ThemeService } from '../../services/theme.service';

export interface ThemeDropdownOption {
  readonly id: Theme;
  readonly labelKey: string;
  readonly icon: LucideIconData;
  readonly swatchClass: string;
}

const THEME_ICONS: Readonly<Record<Theme, LucideIconData>> = {
  light: Sun,
  sand: Sunset,
  dark: Moon,
  system: Monitor,
};

const THEME_DROPDOWN_OPTIONS: readonly ThemeDropdownOption[] = THEME_ORDER.map((id) => ({
  id,
  labelKey: THEME_LABEL_KEYS[id],
  icon: THEME_ICONS[id],
  swatchClass: `theme-swatch--${id}`,
}));

@Component({
  selector: 'app-theme-switcher',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe],
  templateUrl: './theme-switcher.component.html',
  styleUrl: './theme-switcher.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeSwitcherComponent {
  protected readonly themeService = inject(ThemeService);
  private readonly languageService = inject(LanguageService);
  private readonly elementRef = inject(ElementRef);
  private readonly document = inject(DOCUMENT, { optional: true });

  protected readonly themeOptions = THEME_DROPDOWN_OPTIONS;
  protected readonly isDropdownOpen = signal(false);

  protected readonly SunIcon = Sun;
  protected readonly SunsetIcon = Sunset;
  protected readonly MoonIcon = Moon;
  protected readonly MonitorIcon = Monitor;
  protected readonly ChevronDownIcon = ChevronDown;
  protected readonly CheckIcon = Check;

  protected readonly activeIcon = computed<LucideIconData>(() => {
    const current = this.themeService.currentTheme();
    if (current === 'system') {
      return Monitor;
    }
    return THEME_ICONS[current];
  });

  protected readonly triggerTitle = computed<string>(() => {
    this.languageService.currentLang();
    this.languageService.translationVersion?.();
    const current = this.themeService.currentTheme();
    const label = this.languageService.translate('SETTINGS.THEME_LABEL');
    const currentName = this.languageService.translate(THEME_LABEL_KEYS[current]);

    if (current === 'system') {
      const resolved = this.themeService.resolvedTheme();
      const resolvedName = this.languageService.translate(THEME_LABEL_KEYS[resolved]);
      return `${label}: ${currentName} (${resolvedName})`;
    }
    return `${label}: ${currentName}`;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.isDropdownOpen() || !this.document) return;

      const onOutside = (event: Event): void => {
        if (!this.elementRef.nativeElement.contains(event.target as Node)) {
          this.isDropdownOpen.set(false);
        }
      };

      const onKeydown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
          this.isDropdownOpen.set(false);
        }
      };

      this.document.addEventListener('pointerdown', onOutside);
      this.document.addEventListener('click', onOutside);
      this.document.addEventListener('keydown', onKeydown);
      onCleanup(() => {
        this.document?.removeEventListener('pointerdown', onOutside);
        this.document?.removeEventListener('click', onOutside);
        this.document?.removeEventListener('keydown', onKeydown);
      });
    });
  }

  protected toggleDropdown(): void {
    this.isDropdownOpen.update((open) => !open);
  }

  protected selectTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
    this.isDropdownOpen.set(false);
  }
}
