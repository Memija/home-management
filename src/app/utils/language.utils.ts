import {
  DAYS_OF_WEEK,
  DOT_LANGUAGES_SET,
  Language,
  MONTHS_OF_YEAR,
  SUPPORTED_LANGUAGES,
} from '../i18n/language-loaders';

export interface DateFormatOptions {
  weekday?: 'long' | 'short';
  month?: 'long' | 'short';
  day?: 'numeric';
  year?: 'numeric';
}

export function isSupportedLanguage(value: string | null | undefined): value is Language {
  return Boolean(value && (SUPPORTED_LANGUAGES as readonly string[]).includes(value));
}

/**
 * Extracts a supported language prefix from the document URL path (e.g. `/de`, `/bs`).
 */
export function getUrlPathLanguage(document: Document | null | undefined): Language | null {
  const pathname = document?.location?.pathname ?? '';
  const pathSegment = pathname.split('/').find(Boolean);
  return isSupportedLanguage(pathSegment) ? pathSegment : null;
}

/**
 * Reads and normalizes the stored preferred language from localStorage, accepting both
 * plain strings (`de`) and JSON-serialized strings (`"de"`).
 */
export function readStoredLanguage(storageKey: string): Language | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return null;
  }
  const raw = localStorage.getItem(storageKey);
  if (!raw) return null;
  const normalized = raw.replace(/^"|"$/g, '');
  return isSupportedLanguage(normalized) ? normalized : null;
}

/**
 * Detects a supported language from `navigator.language`.
 */
export function detectBrowserLanguage(): Language | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return null;
  }
  const browserLang =
    typeof navigator !== 'undefined' && navigator?.language ? navigator.language : '';
  return SUPPORTED_LANGUAGES.find((lang) => browserLang.startsWith(lang)) ?? null;
}

/**
 * Resolves the initial language from URL prefix -> localStorage -> browser language -> `'en'`.
 */
export function resolveInitialLanguage(
  document: Document | null | undefined,
  storageKey: string,
): Language {
  return (
    getUrlPathLanguage(document) ??
    readStoredLanguage(storageKey) ??
    detectBrowserLanguage() ??
    'en'
  );
}

/**
 * Updates `<html lang>` and `<meta http-equiv="Content-Language">` for the active locale.
 */
export function syncDocumentLocale(
  document: Document | null | undefined,
  locale: string | string[],
): void {
  if (!document?.documentElement) {
    return;
  }
  const localeStr = Array.isArray(locale) ? locale[0] : locale;
  document.documentElement.lang = localeStr;

  if (!document.head) {
    return;
  }
  let meta = document.head.querySelector('meta[http-equiv="Content-Language"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('http-equiv', 'Content-Language');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', localeStr);
}

/** Capitalizes the first letter of a string */
export function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatWeekday(
  date: Date,
  weekday: 'long' | 'short',
  needsDot: boolean,
  translate: (key: string) => string,
): string {
  const dayName = translate(`DAYS.${DAYS_OF_WEEK[date.getDay()]}`);
  if (weekday === 'long') {
    return `${capitalize(dayName)}, `;
  }
  const dot = needsDot ? '.' : '';
  return `${capitalize(dayName.substring(0, 3))}${dot}, `;
}

function formatDay(date: Date, needsDot: boolean): string {
  return `${date.getDate()}${needsDot ? '. ' : ' '}`;
}

function formatMonth(
  date: Date,
  month: 'long' | 'short',
  needsDot: boolean,
  translate: (key: string) => string,
): string {
  const monthName = translate(`MONTHS.${MONTHS_OF_YEAR[date.getMonth()]}`);
  if (month === 'long') {
    return `${monthName} `;
  }
  const dot = needsDot ? '.' : '';
  return `${monthName.substring(0, 3)}${dot} `;
}

/**
 * Formats a date using translated day/month names (or cached `Intl.DateTimeFormat`
 * when only numeric day/year options are requested).
 */
export function formatLocalizedDate(
  date: Date,
  options: DateFormatOptions,
  lang: Language,
  locale: string | string[],
  translate: (key: string) => string,
  dateTimeFormatCache: Map<string, Intl.DateTimeFormat>,
): string {
  if (!options.weekday && !options.month) {
    const localeKey = Array.isArray(locale) ? locale.join(',') : locale;
    const cacheKey = `${localeKey}:${options.day ?? ''}:${options.year ?? ''}`;
    let formatter = dateTimeFormatCache.get(cacheKey);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, options);
      dateTimeFormatCache.set(cacheKey, formatter);
    }
    return formatter.format(date);
  }

  let result = '';
  const needsDot = DOT_LANGUAGES_SET.has(lang);

  if (options.weekday) {
    result += formatWeekday(date, options.weekday, needsDot, translate);
  }
  if (options.day === 'numeric') {
    result += formatDay(date, needsDot);
  }
  if (options.month) {
    result += formatMonth(date, options.month, needsDot, translate);
  }
  if (options.year === 'numeric') {
    result += date.getFullYear();
  }

  return result.trim();
}

/**
 * Traverses a nested translation dictionary by dot-delimited key.
 */
export function resolveTranslationKey(dict: Record<string, unknown>, key: string): string | null {
  const segments = key.split('.');
  let value: unknown = dict;

  for (const segment of segments) {
    if (value && typeof value === 'object') {
      value = (value as Record<string, unknown>)[segment];
    } else {
      return null;
    }
  }

  return typeof value === 'string' ? value : null;
}

/**
 * Interpolates `{{param}}` placeholders in a translated string.
 */
export function interpolateTranslationParams(
  translation: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return translation;
  let result = translation;
  for (const param in params) {
    if (Object.hasOwn(params, param)) {
      result = result.replace(`{{${param}}}`, String(params[param]));
    }
  }
  return result;
}
