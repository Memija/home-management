import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { LanguageService } from './language.service';
import { STORAGE_SERVICE } from './storage.service';
import { describe, it, expect, beforeEach, vi, afterEach, afterAll } from 'vitest';
import { ApplicationRef } from '@angular/core';

describe('LanguageService', () => {
  const originalLocalStorage = window.localStorage;
  let service: LanguageService;
  let mockLocalStorage: {
    getItem: ReturnType<typeof vi.fn>;
    setItem: ReturnType<typeof vi.fn>;
    removeItem: ReturnType<typeof vi.fn>;
  };
  let mockApplicationRef: Record<string, unknown>;
  let dataRefreshedSubject: Subject<void>;
  let mockStorageService: {
    save: ReturnType<typeof vi.fn>;
    dataRefreshed$: ReturnType<Subject<void>['asObservable']>;
  };

  beforeEach(() => {
    // Mock localStorage
    mockLocalStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };

    Object.defineProperty(window, 'localStorage', {
      value: mockLocalStorage,
      writable: true,
      configurable: true,
    });

    Object.defineProperty(window, 'navigator', {
      value: { language: 'en-US', userAgent: 'node.js' },
      writable: true,
      configurable: true,
    });

    // Mock document
    document.documentElement.lang = '';

    mockApplicationRef = {};
    dataRefreshedSubject = new Subject<void>();
    mockStorageService = {
      save: vi.fn().mockResolvedValue(undefined),
      dataRefreshed$: dataRefreshedSubject.asObservable(),
    };

    vi.spyOn(
      LanguageService.prototype as unknown as { loadLanguage: (lang: string) => Promise<void> },
      'loadLanguage',
    ).mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        LanguageService,
        { provide: ApplicationRef, useValue: mockApplicationRef },
        { provide: STORAGE_SERVICE, useValue: mockStorageService },
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(() => {
    Object.defineProperty(window, 'localStorage', {
      value: originalLocalStorage,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'navigator', {
      value: { userAgent: 'node.js', language: 'en-US' },
      writable: true,
      configurable: true,
    });
  });

  it('should be created and default to English if no storage or browser match', () => {
    mockLocalStorage.getItem.mockReturnValue(null);
    service = TestBed.inject(LanguageService);
    expect(service).toBeTruthy();
    expect(service.currentLang()).toBe('en');
  });

  it('should load language from local storage', () => {
    mockLocalStorage.getItem.mockReturnValue('de');
    service = TestBed.inject(LanguageService);
    expect(service.currentLang()).toBe('de');
  });

  it('should detect browser language', () => {
    mockLocalStorage.getItem.mockReturnValue(null);
    Object.defineProperty(window, 'navigator', {
      value: { language: 'de-DE', userAgent: 'node.js' },
      writable: true,
      configurable: true,
    });
    service = TestBed.inject(LanguageService);
    expect(service.currentLang()).toBe('de');
  });

  it('should detect other supported browser languages (sr, id, pl, bs)', () => {
    mockLocalStorage.getItem.mockReturnValue(null);
    const testCases = [
      { browser: 'sr-RS', expected: 'sr' },
      { browser: 'id-ID', expected: 'id' },
      { browser: 'pl-PL', expected: 'pl' },
      { browser: 'bs-Latn-BA', expected: 'bs' },
    ];

    for (const { browser, expected } of testCases) {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          LanguageService,
          { provide: ApplicationRef, useValue: mockApplicationRef },
          { provide: STORAGE_SERVICE, useValue: mockStorageService },
        ],
      });
      Object.defineProperty(window, 'navigator', {
        value: { language: browser, userAgent: 'node.js' },
        writable: true,
        configurable: true,
      });
      const s = TestBed.inject(LanguageService);
      expect(s.currentLang()).toBe(expected);
    }
  });

  it('should fallback to en if stored language is invalid', () => {
    mockLocalStorage.getItem.mockReturnValue('unsupported-lang');
    service = TestBed.inject(LanguageService);
    expect(service.currentLang()).toBe('en');
  });

  it('should load JSON-quoted language from local storage', () => {
    mockLocalStorage.getItem.mockReturnValue('"de"');
    service = TestBed.inject(LanguageService);
    expect(service.currentLang()).toBe('de');
  });

  it('should set language and persist via StorageService and update document', async () => {
    service = TestBed.inject(LanguageService);

    // Mock loadLanguage to avoid actual import
    vi.spyOn(
      service as unknown as { loadLanguage: (lang: string) => Promise<void> },
      'loadLanguage',
    ).mockResolvedValue(undefined);

    await service.setLanguage('de');

    expect(service.currentLang()).toBe('de');
    expect(mockStorageService.save).toHaveBeenCalledWith('preferred_language', 'de');
    expect(document.documentElement.lang).toBe('de-DE');
  });

  it('should fall back to localStorage.setItem when StorageService is unavailable', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        LanguageService,
        { provide: ApplicationRef, useValue: mockApplicationRef },
        { provide: STORAGE_SERVICE, useValue: null },
      ],
    });
    const fallbackService = TestBed.inject(LanguageService);

    await fallbackService.setLanguage('pl');

    expect(fallbackService.currentLang()).toBe('pl');
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('hm_preferred_language', 'pl');
  });

  it('should sync language on dataRefreshed$ without re-saving to cloud', async () => {
    mockLocalStorage.getItem.mockReturnValue(null);
    service = TestBed.inject(LanguageService);
    expect(service.currentLang()).toBe('en');

    mockLocalStorage.getItem.mockReturnValue('de');
    dataRefreshedSubject.next();
    await Promise.resolve();

    expect(service.currentLang()).toBe('de');
    expect(document.documentElement.lang).toBe('de-DE');
    expect(mockStorageService.save).not.toHaveBeenCalled();
  });

  it('should keep URL route language on dataRefreshed$ for localized landing paths', async () => {
    window.history.pushState({}, '', '/de');
    try {
      mockLocalStorage.getItem.mockReturnValue('en');
      service = TestBed.inject(LanguageService);
      expect(service.currentLang()).toBe('de');

      mockLocalStorage.getItem.mockReturnValue('pl');
      dataRefreshedSubject.next();
      await Promise.resolve();

      expect(service.currentLang()).toBe('de');
      expect(mockStorageService.save).not.toHaveBeenCalled();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('should create meta tag if not exists', async () => {
    service = TestBed.inject(LanguageService);
    vi.spyOn(
      service as unknown as { loadLanguage: (lang: string) => Promise<void> },
      'loadLanguage',
    ).mockResolvedValue(undefined);
    document.head.innerHTML = ''; // Clear head
    await service.setLanguage('de');
    const meta = document.querySelector('meta[http-equiv="Content-Language"]');
    expect(meta).toBeTruthy();
    expect(meta?.getAttribute('content')).toBe('de-DE');
  });

  it('should update existing meta tag', async () => {
    service = TestBed.inject(LanguageService);
    vi.spyOn(
      service as unknown as { loadLanguage: (lang: string) => Promise<void> },
      'loadLanguage',
    ).mockResolvedValue(undefined);
    document.head.innerHTML = '<meta http-equiv="Content-Language" content="en-US">';
    await service.setLanguage('de');
    const meta = document.querySelector('meta[http-equiv="Content-Language"]');
    expect(meta?.getAttribute('content')).toBe('de-DE');
  });

  it('should not reload if language is already current', async () => {
    service = TestBed.inject(LanguageService);
    // Initial is en
    await service.setLanguage('en');
    expect(mockStorageService.save).not.toHaveBeenCalled();
    expect(mockLocalStorage.setItem).not.toHaveBeenCalled();
  });

  it('should translate', () => {
    service = TestBed.inject(LanguageService);

    // Manually inject translations
    service['translations']['en'] = {
      TEST: { KEY: 'Test Value' },
    };

    expect(service.translate('TEST.KEY')).toBe('Test Value');
  });

  it('should translate with params', () => {
    service = TestBed.inject(LanguageService);
    service['translations']['en'] = {
      TEST: { PARAM: 'Value: {{value}}' },
    };

    expect(service.translate('TEST.PARAM', { value: 123 })).toBe('Value: 123');
  });

  it('should return key if translation missing', () => {
    service = TestBed.inject(LanguageService);
    expect(service.translate('MISSING.KEY')).toBe('MISSING.KEY');
  });

  it('should translate for specific language', () => {
    service = TestBed.inject(LanguageService);
    service['translations']['en'] = { KEY: 'Value EN' };
    service['translations']['de'] = { KEY: 'Value DE' };

    expect(service.translateForLanguage('KEY', 'en')).toBe('Value EN');
    expect(service.translateForLanguage('KEY', 'de')).toBe('Value DE');
  });

  describe('getLocale', () => {
    it('should return correct locale for German', () => {
      service = TestBed.inject(LanguageService);
      expect(service.getLocale('de')).toBe('de-DE');
    });

    it('should return array of locales for Bosnian', () => {
      service = TestBed.inject(LanguageService);
      const locale = service.getLocale('bs');
      expect(Array.isArray(locale)).toBe(true);
      expect(locale).toContain('bs-Latn-BA');
    });

    it('should return correct locale for Serbian', () => {
      service = TestBed.inject(LanguageService);
      expect(service.getLocale('sr')).toBe('sr-RS');
    });

    it('should return correct locale for Indonesian', () => {
      service = TestBed.inject(LanguageService);
      expect(service.getLocale('id')).toBe('id-ID');
    });

    it('should return correct locale for Polish', () => {
      service = TestBed.inject(LanguageService);
      expect(service.getLocale('pl')).toBe('pl-PL');
    });

    it('should return default locale for English', () => {
      service = TestBed.inject(LanguageService);
      expect(service.getLocale('en')).toBe('en-US');
    });
  });

  describe('capitalize', () => {
    it('should capitalize first letter', () => {
      service = TestBed.inject(LanguageService);
      expect(service.capitalize('hello')).toBe('Hello');
    });

    it('should not change already capitalized string', () => {
      service = TestBed.inject(LanguageService);
      expect(service.capitalize('Hello')).toBe('Hello');
    });

    it('should return empty string for empty input', () => {
      service = TestBed.inject(LanguageService);
      expect(service.capitalize('')).toBe('');
    });

    it('should handle single character strings', () => {
      service = TestBed.inject(LanguageService);
      expect(service.capitalize('a')).toBe('A');
    });
  });

  describe('formatDate', () => {
    let date: Date;

    beforeEach(() => {
      service = TestBed.inject(LanguageService);
      date = new Date(2026, 0, 5); // Monday, January 5, 2026

      // Mock translations needed for formatDate
      service['translations']['en'] = {
        DAYS: { MONDAY: 'monday' },
        MONTHS: { JANUARY: 'january' },
      };
      service['translations']['de'] = {
        DAYS: { MONDAY: 'Montag' },
        MONTHS: { JANUARY: 'Januar' },
      };
    });

    it('should use native formatting if no weekday or month specified', () => {
      const options = { day: 'numeric', year: 'numeric' } as const;
      const result = service.formatDate(date, options);
      expect(result).toBe(new Intl.DateTimeFormat(service.currentLocale(), options).format(date));
    });

    it('should format full date in English', () => {
      service.currentLang.set('en');
      const result = service.formatDate(date, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      expect(result).toBe('Monday, 5 january 2026');
    });

    it('should format short date with dots for German', () => {
      service.currentLang.set('de');
      const result = service.formatDate(date, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      expect(result).toBe('Mon., 5. Jan.');
    });

    it('should format date with dots for Bosnian', () => {
      service.currentLang.set('bs');
      // Mock Bosnian translations
      service['translations']['bs'] = {
        DAYS: { MONDAY: 'ponedjeljak' },
        MONTHS: { JANUARY: 'januar' },
      };

      const result = service.formatDate(date, {
        day: 'numeric',
        month: 'long',
      });
      expect(result).toBe('5. januar');
    });

    it('should handle year only', () => {
      const result = service.formatDate(date, {
        year: 'numeric',
        month: 'long',
      });
      expect(result).toContain('2026');
    });

    it('should capitalize translated day names', () => {
      service.currentLang.set('en');
      const result = service.formatDate(date, { weekday: 'long' });
      expect(result).toBe('Monday,');
    });
  });

  describe('loadLanguage', () => {
    it('should skip loading if translations for language are already loaded', async () => {
      service = TestBed.inject(LanguageService);
      service['translations']['de'] = { ALREADY: 'loaded' };

      // Spy on unmocked loadLanguage by restoring and re-calling
      vi.restoreAllMocks();
      const loadMethod = service['loadLanguage'].bind(service);
      await loadMethod('de');

      expect(service['translations']['de']).toEqual({ ALREADY: 'loaded' });
    });

    it('should successfully load translations from module', async () => {
      service = TestBed.inject(LanguageService);
      service['translations']['de'] = {};

      vi.restoreAllMocks();
      const loadMethod = service['loadLanguage'].bind(service);
      await loadMethod('de');

      expect(Object.keys(service['translations']['de']).length).toBeGreaterThan(0);
    });

    it('should handle error when loading fails gracefully', async () => {
      service = TestBed.inject(LanguageService);
      service['translations']['de'] = {};

      vi.restoreAllMocks();
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      // Call with an invalid language to trigger loader catch
      const loadMethod = service['loadLanguage'].bind(service);
      await loadMethod('nonexistent' as unknown as import('./language.service').Language);

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('loadFacts', () => {
    it('should update factsVersion without bumping translationVersion or clearing lookup cache', async () => {
      service = TestBed.inject(LanguageService);
      service['translations']['en'] = { GREETING: 'Hello' };
      expect(service.translate('GREETING')).toBe('Hello');

      const initialTranslationVersion = service.translationVersion();
      const initialFactsVersion = service.factsVersion();

      await service.loadFacts('en', 'COUNTRY_FACTS');

      expect(service.factsVersion()).toBe(initialFactsVersion + 1);
      expect(service.translationVersion()).toBe(initialTranslationVersion);
      expect(service.translate('GREETING')).toBe('Hello');
      expect(service.getTranslations('en', 'COUNTRY_FACTS')['COUNTRY_FACTS']).toBeTruthy();
    });
  });
});
