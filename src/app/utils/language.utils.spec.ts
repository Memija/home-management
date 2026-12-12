import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  capitalize,
  detectBrowserLanguage,
  formatLocalizedDate,
  getUrlPathLanguage,
  interpolateTranslationParams,
  isSupportedLanguage,
  readStoredLanguage,
  resolveInitialLanguage,
  resolveTranslationKey,
  syncDocumentLocale,
} from './language.utils';

describe('language.utils', () => {
  const originalLocalStorage = window.localStorage;
  const originalNavigator = window.navigator;

  afterEach(() => {
    window.history.pushState({}, '', '/');
    Object.defineProperty(window, 'localStorage', {
      value: originalLocalStorage,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'navigator', {
      value: originalNavigator,
      writable: true,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  describe('isSupportedLanguage', () => {
    it('should validate supported language codes', () => {
      expect(isSupportedLanguage('en')).toBe(true);
      expect(isSupportedLanguage('de')).toBe(true);
      expect(isSupportedLanguage('bs')).toBe(true);
      expect(isSupportedLanguage('fr')).toBe(false);
      expect(isSupportedLanguage(null)).toBe(false);
    });
  });

  describe('getUrlPathLanguage', () => {
    it('should return language when pathname begins with a supported language prefix', () => {
      window.history.pushState({}, '', '/de');
      expect(getUrlPathLanguage(document)).toBe('de');
    });

    it('should return null for non-language routes', () => {
      window.history.pushState({}, '', '/dashboard/water');
      expect(getUrlPathLanguage(document)).toBeNull();
    });
  });

  describe('readStoredLanguage & resolveInitialLanguage', () => {
    let getItem: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      getItem = vi.fn().mockReturnValue(null);
      Object.defineProperty(window, 'localStorage', {
        value: { getItem, setItem: vi.fn(), removeItem: vi.fn() },
        writable: true,
        configurable: true,
      });
      Object.defineProperty(window, 'navigator', {
        value: { language: 'en-US' },
        writable: true,
        configurable: true,
      });
    });

    it('should read plain and JSON-quoted stored language values', () => {
      getItem.mockReturnValue('pl');
      expect(readStoredLanguage('hm_preferred_language')).toBe('pl');

      getItem.mockReturnValue('"sr"');
      expect(readStoredLanguage('hm_preferred_language')).toBe('sr');

      getItem.mockReturnValue('invalid');
      expect(readStoredLanguage('hm_preferred_language')).toBeNull();
    });

    it('should prioritize URL path over localStorage and browser language', () => {
      window.history.pushState({}, '', '/bs');
      getItem.mockReturnValue('de');
      Object.defineProperty(window, 'navigator', {
        value: { language: 'pl-PL' },
        writable: true,
        configurable: true,
      });

      expect(resolveInitialLanguage(document, 'hm_preferred_language')).toBe('bs');
    });

    it('should detect supported browser language when storage is empty', () => {
      Object.defineProperty(window, 'navigator', {
        value: { language: 'id-ID' },
        writable: true,
        configurable: true,
      });

      expect(detectBrowserLanguage()).toBe('id');
      expect(resolveInitialLanguage(document, 'hm_preferred_language')).toBe('id');
    });
  });

  describe('syncDocumentLocale', () => {
    it('should update html lang and Content-Language meta tag', () => {
      document.head.innerHTML = '';
      syncDocumentLocale(document, ['bs-Latn-BA', 'hr-HR']);

      expect(document.documentElement.lang).toBe('bs-Latn-BA');
      const meta = document.head.querySelector('meta[http-equiv="Content-Language"]');
      expect(meta?.getAttribute('content')).toBe('bs-Latn-BA');
    });
  });

  describe('capitalize & formatLocalizedDate', () => {
    it('should capitalize non-empty strings', () => {
      expect(capitalize('monday')).toBe('Monday');
      expect(capitalize('')).toBe('');
    });

    it('should format localized dates with dot notation for dot-languages', () => {
      const cache = new Map<string, Intl.DateTimeFormat>();
      const date = new Date(2026, 0, 5); // Monday, Jan 5, 2026
      const dict: Record<string, string> = {
        'DAYS.MONDAY': 'Montag',
        'MONTHS.JANUARY': 'Januar',
      };

      const formatted = formatLocalizedDate(
        date,
        { weekday: 'short', day: 'numeric', month: 'short' },
        'de',
        'de-DE',
        (key) => dict[key] ?? key,
        cache,
      );

      expect(formatted).toBe('Mon., 5. Jan.');
    });

    it('should cache Intl.DateTimeFormat for numeric-only options', () => {
      const cache = new Map<string, Intl.DateTimeFormat>();
      const date = new Date(2026, 0, 5);
      const options = { day: 'numeric', year: 'numeric' } as const;

      const first = formatLocalizedDate(date, options, 'en', 'en-US', (k) => k, cache);
      const second = formatLocalizedDate(date, options, 'en', 'en-US', (k) => k, cache);

      expect(first).toBe(second);
      expect(cache.size).toBe(1);
    });
  });

  describe('resolveTranslationKey & interpolateTranslationParams', () => {
    it('should resolve nested string keys and return null for missing or non-string paths', () => {
      const dict = { NESTED: { KEY: 'Value', NUM: 42 } };

      expect(resolveTranslationKey(dict, 'NESTED.KEY')).toBe('Value');
      expect(resolveTranslationKey(dict, 'NESTED.NUM')).toBeNull();
      expect(resolveTranslationKey(dict, 'NESTED.MISSING')).toBeNull();
    });

    it('should interpolate mustache placeholders', () => {
      expect(
        interpolateTranslationParams('Hello {{name}} ({{count}})', { name: 'A', count: 3 }),
      ).toBe('Hello A (3)');
      expect(interpolateTranslationParams('Static')).toBe('Static');
    });
  });
});
