import { Injectable, signal, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Theme = 'light' | 'sand' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'sand' | 'dark';

export const THEME_ORDER: readonly Theme[] = ['light', 'sand', 'dark', 'system'];

export const THEME_LABEL_KEYS: Readonly<Record<Theme, string>> = {
  light: 'SETTINGS.THEME_LIGHT',
  sand: 'SETTINGS.THEME_SAND',
  dark: 'SETTINGS.THEME_DARK',
  system: 'SETTINGS.THEME_SYSTEM',
};

export function getNextTheme(current: Theme): Theme {
  const currentIndex = THEME_ORDER.indexOf(current);
  return THEME_ORDER[(currentIndex + 1) % THEME_ORDER.length];
}

/** Storage key for user's preferred theme (hm = homemanagement) */
const THEME_STORAGE_KEY = 'hm_theme';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly platformId = inject(PLATFORM_ID);

  private readonly mediaQuery =
    this.isBrowser && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  /** Current theme preference */
  readonly currentTheme = signal<Theme>(this.getStoredTheme());

  /** Resolved theme (light, sand, or dark; resolves system preference when 'system' is selected) */
  readonly resolvedTheme = signal<ResolvedTheme>(this.resolveTheme(this.currentTheme()));

  constructor() {
    if (this.mediaQuery) {
      // Setup media query listener for system preference changes
      this.mediaQuery.addEventListener('change', this.handleSystemThemeChange.bind(this));

      // Apply initial theme
      this.applyTheme(this.resolvedTheme());
    }
  }

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  /**
   * Get stored theme preference from localStorage
   */
  private getStoredTheme(): Theme {
    if (!this.isBrowser) return 'system';

    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'sand' || stored === 'dark' || stored === 'system') {
      return stored;
    }

    // Default to system preference
    return 'system';
  }

  /**
   * Resolve the actual theme based on preference and system settings
   */
  private resolveTheme(theme: Theme): ResolvedTheme {
    if (theme === 'system') {
      if (!this.isBrowser) return 'light';
      const mq =
        this.mediaQuery ??
        (typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-color-scheme: dark)')
          : null);
      return mq?.matches ? 'dark' : 'light';
    }
    return theme;
  }

  /**
   * Handle system theme preference changes
   */
  private handleSystemThemeChange(event: MediaQueryListEvent): void {
    if (this.currentTheme() === 'system') {
      const resolved: ResolvedTheme = event.matches ? 'dark' : 'light';
      this.resolvedTheme.set(resolved);
      this.applyTheme(resolved);
    }
  }

  /**
   * Apply theme to the document
   */
  private applyTheme(theme: ResolvedTheme): void {
    if (!this.isBrowser) return;

    document.documentElement.dataset['theme'] = theme;
  }

  /**
   * Set the theme preference
   */
  setTheme(theme: Theme): void {
    this.currentTheme.set(theme);

    const resolved = this.resolveTheme(theme);
    this.resolvedTheme.set(resolved);
    this.applyTheme(resolved);

    if (this.isBrowser) {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  }

  /**
   * Cycle through themes: light → sand → dark → system → light
   */
  cycleTheme(): void {
    const currentIndex = THEME_ORDER.indexOf(this.currentTheme());
    const nextIndex = (currentIndex + 1) % THEME_ORDER.length;
    this.setTheme(THEME_ORDER[nextIndex]);
  }

  /**
   * Toggle between light and dark themes
   */
  toggleTheme(): void {
    const current = this.resolvedTheme();
    this.setTheme(current === 'dark' ? 'light' : 'dark');
  }
}
