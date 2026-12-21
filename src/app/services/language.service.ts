import { DOCUMENT, registerLocaleData } from '@angular/common';
import { Injectable, DestroyRef, signal, inject, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { STORAGE_SERVICE } from './storage.service';
import {
  ALL_FACT_KEYS,
  FACT_KEY_LOADERS,
  FactKey,
  LANGUAGE_LOADERS,
  LANGUAGE_LOCALES,
  LOCALE_LOADERS,
  Language,
  SUPPORTED_LANGUAGES,
} from '../i18n/language-loaders';
import {
  DateFormatOptions,
  capitalize,
  formatLocalizedDate,
  getUrlPathLanguage,
  interpolateTranslationParams,
  readStoredLanguage,
  resolveInitialLanguage,
  resolveTranslationKey,
  syncDocumentLocale,
} from '../utils/language.utils';

export { SUPPORTED_LANGUAGES };
export type { Language, FactKey };

/** Preference key for user's preferred language in StorageService / Firestore user_settings */
const LANGUAGE_PREF_KEY = 'preferred_language';
/** Storage key for user's preferred language (hm = homemanagement) */
const LANGUAGE_STORAGE_KEY = `hm_${LANGUAGE_PREF_KEY}`;

@Injectable({
  providedIn: 'root',
})
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly storageService = inject(STORAGE_SERVICE, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  readonly currentLang = signal<Language>(
    resolveInitialLanguage(this.document, LANGUAGE_STORAGE_KEY),
  );
  readonly currentLocale = computed(() => this.getLocale(this.currentLang()));
  readonly isLoading = signal<boolean>(false);

  // Store loaded translations
  private translations: Record<string, Record<string, unknown>> = Object.fromEntries(
    SUPPORTED_LANGUAGES.map((lang) => [lang, {}]),
  );

  // Cache resolved dot-path lookups per translation dictionary reference
  private readonly lookupCache = new WeakMap<Record<string, unknown>, Map<string, string>>();
  private readonly coreLoaded = new WeakSet<Record<string, unknown>>();

  // Track lazy-loaded country trivia facts per language and domain key
  private readonly factsLoaded = new Set<string>();
  private readonly factsLoading = new Set<string>();

  // Signals to notify when core translations or lazy-loaded facts are updated
  private readonly translationChanged = signal(0);
  readonly translationVersion = this.translationChanged.asReadonly();
  private readonly factsChanged = signal(0);
  readonly factsVersion = this.factsChanged.asReadonly();
  private readonly dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>();

  private readyPromise: Promise<void> | null = null;

  /**
   * Resolves once the initial language's translations have been loaded (or failed to load).
   * Awaited by an app initializer so server-prerendered HTML contains real text instead of keys.
   */
  get ready(): Promise<void> {
    this.readyPromise ??= this.loadLanguage(this.currentLang());
    return this.readyPromise;
  }

  constructor() {
    const initialLang = this.currentLang();
    syncDocumentLocale(this.document, this.getLocale(initialLang));

    this.storageService?.dataRefreshed$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.syncLanguageFromStorage());
  }

  private syncLanguageFromStorage(): void {
    // Keep explicit localized landing URLs (e.g. /de, /bs) pinned to the route language
    if (getUrlPathLanguage(this.document)) {
      return;
    }
    const stored = readStoredLanguage(LANGUAGE_STORAGE_KEY);
    if (stored && stored !== this.currentLang()) {
      void this.applyLanguage(stored, false);
    }
  }

  async setLanguage(lang: Language): Promise<void> {
    await this.applyLanguage(lang, true);
  }

  private async applyLanguage(lang: Language, persist: boolean): Promise<void> {
    if (lang === this.currentLang()) return;

    await this.loadLanguage(lang);
    this.currentLang.set(lang);

    if (persist) {
      if (this.storageService) {
        void this.storageService.save(LANGUAGE_PREF_KEY, lang);
      } else if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      }
    }
    syncDocumentLocale(this.document, this.getLocale(lang));
  }

  /**
   * Gets the BCP 47 locale for a given language.
   * Returns an array for Bosnian to ensure Latin Slavic fallback if browser data is missing.
   */
  getLocale(lang: Language): string | string[] {
    return LANGUAGE_LOCALES[lang] ?? LANGUAGE_LOCALES.en;
  }

  /** Capitalizes the first letter of a string */
  capitalize(value: string): string {
    return capitalize(value);
  }

  /**
   * Formats a date using translated day and month names.
   * Ensures consistency across browsers and handles environments with incomplete locale data.
   */
  formatDate(date: Date, options: DateFormatOptions = {}): string {
    return formatLocalizedDate(
      date,
      options,
      this.currentLang(),
      this.currentLocale(),
      (key) => this.translate(key),
      this.dateTimeFormatCache,
    );
  }

  private hasCoreTranslations(dict: Record<string, unknown> | undefined): boolean {
    if (!dict) return false;
    if (this.coreLoaded.has(dict)) return true;
    for (const key in dict) {
      if (!key.endsWith('_FACTS')) {
        this.coreLoaded.add(dict);
        return true;
      }
    }
    return false;
  }

  private async loadLanguage(lang: Language): Promise<void> {
    // If already loaded (check a non-facts key usually present), skip
    if (this.hasCoreTranslations(this.translations[lang])) {
      return;
    }

    this.isLoading.set(true);
    try {
      const loader = LANGUAGE_LOADERS[lang];
      if (!loader) {
        throw new Error(`Unsupported language: ${lang}`);
      }
      const [module, localeModule] = await Promise.all([
        loader(),
        LOCALE_LOADERS[lang]?.() ?? Promise.resolve(null),
      ]);
      if (localeModule?.default) {
        registerLocaleData(localeModule.default);
      }
      const merged = {
        ...this.translations[lang],
        ...((module[lang] ?? module['en']) as Record<string, unknown>),
      };
      this.translations[lang] = merged;
      this.coreLoaded.add(merged);

      // Notify signals that translations have changed
      this.translationChanged.update((v) => v + 1);
    } catch (error) {
      console.error(`Failed to load language ${lang}:`, error);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Returns the raw translation dictionary for a language (defaulting to currentLang),
   * and triggers on-demand loading of trivia facts (scoped to `factKey` when provided).
   */
  getTranslations(lang: Language = this.currentLang(), factKey?: FactKey): Record<string, unknown> {
    this.translationChanged();
    this.factsChanged();
    const dict = this.translations[lang] ?? {};
    const keysToCheck = factKey ? [factKey] : ALL_FACT_KEYS;
    const needsLoad = keysToCheck.some(
      (key) =>
        !dict[key] &&
        !this.factsLoaded.has(`${lang}:${key}`) &&
        !this.factsLoading.has(`${lang}:${key}`) &&
        Boolean(FACT_KEY_LOADERS[lang]?.[key]),
    );
    if (needsLoad) {
      void this.loadFacts(lang, factKey);
    }
    return dict;
  }

  /**
   * Lazy-loads country/utility trivia facts for the specified language (and optional domain key).
   */
  async loadFacts(lang: Language = this.currentLang(), factKey?: FactKey): Promise<void> {
    const langLoaders = FACT_KEY_LOADERS[lang];
    if (!langLoaders) {
      return;
    }
    const keysToLoad = (factKey ? [factKey] : ALL_FACT_KEYS).filter((key) => {
      const cacheId = `${lang}:${key}`;
      return (
        !this.translations[lang]?.[key] &&
        !this.factsLoaded.has(cacheId) &&
        !this.factsLoading.has(cacheId) &&
        Boolean(langLoaders[key])
      );
    });
    if (keysToLoad.length === 0) {
      return;
    }
    for (const key of keysToLoad) {
      this.factsLoading.add(`${lang}:${key}`);
    }
    try {
      const entries = await Promise.all(
        keysToLoad.map(async (key) => [key, await langLoaders[key]()] as const),
      );
      this.mergeFactEntries(lang, entries, keysToLoad);
    } catch (error) {
      console.error(`Failed to load facts for ${lang}:`, error);
    } finally {
      for (const key of keysToLoad) {
        this.factsLoading.delete(`${lang}:${key}`);
      }
    }
  }

  private mergeFactEntries(
    lang: Language,
    entries: readonly (readonly [FactKey, unknown])[],
    keysToLoad: readonly FactKey[],
  ): void {
    const prevDict = this.translations[lang];
    const wasCoreLoaded = this.hasCoreTranslations(prevDict);
    const prevLookupCache = prevDict ? this.lookupCache.get(prevDict) : undefined;
    const merged = {
      ...prevDict,
      ...Object.fromEntries(entries),
    };
    this.translations[lang] = merged;
    if (wasCoreLoaded) {
      this.coreLoaded.add(merged);
    }
    if (prevLookupCache) {
      this.lookupCache.set(merged, prevLookupCache);
    }
    for (const key of keysToLoad) {
      this.factsLoaded.add(`${lang}:${key}`);
    }
    this.factsChanged.update((v) => v + 1);
  }

  translate(key: string, params?: Record<string, string | number>): string {
    // Depend on the signal to trigger updates when translations load
    this.translationChanged();
    const translation = this.translateForLanguage(key, this.currentLang());
    return interpolateTranslationParams(translation, params);
  }

  /**
   * Translate a key for a specific language without changing the current language.
   * Useful for looking up translations across languages.
   */
  translateForLanguage(key: string, lang: Language): string {
    const langDict = this.translations[lang];
    if (!langDict) return key;

    let dictCache = this.lookupCache.get(langDict);
    const cached = dictCache?.get(key);
    if (cached !== undefined) {
      return cached;
    }

    const resolved = resolveTranslationKey(langDict, key);
    if (resolved !== null) {
      if (!dictCache) {
        dictCache = new Map<string, string>();
        this.lookupCache.set(langDict, dictCache);
      }
      dictCache.set(key, resolved);
      return resolved;
    }

    return key;
  }
}
