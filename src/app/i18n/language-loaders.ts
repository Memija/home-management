export type Language = 'en' | 'de' | 'bs' | 'sr' | 'id' | 'pl';

/** All supported languages - update this when adding a new language */
export const SUPPORTED_LANGUAGES: readonly Language[] = [
  'id',
  'bs',
  'de',
  'en',
  'pl',
  'sr',
] as const;

/** BCP 47 locale mappings per language */
export const LANGUAGE_LOCALES: Record<Language, string | string[]> = {
  de: 'de-DE',
  bs: ['bs-Latn-BA', 'hr-HR', 'sr-Latn-RS'],
  sr: 'sr-RS',
  id: 'id-ID',
  pl: 'pl-PL',
  en: 'en-US',
};

/** Languages that use a dot / period after day numbers and abbreviated dates */
export const DOT_LANGUAGES_SET: ReadonlySet<Language> = new Set<Language>(['de', 'bs', 'sr', 'pl']);

/** Translation keys for days of the week matching Date.getDay() (0 = Sunday) */
export const DAYS_OF_WEEK = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;

/** Translation keys for months of the year matching Date.getMonth() (0 = January) */
export const MONTHS_OF_YEAR = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const;

/** Dynamic loaders for each supported language (core UI strings without bulky country trivia) */
export const LANGUAGE_LOADERS: Record<Language, () => Promise<Record<string, unknown>>> = {
  en: () => import('./core/en'),
  de: () => import('./core/de'),
  bs: () => import('./core/bs'),
  sr: () => import('./core/sr'),
  id: () => import('./core/id'),
  pl: () => import('./core/pl'),
};

export type FactKey =
  'WATER_FACTS' | 'COUNTRY_FACTS' | 'ELECTRICITY_COUNTRY_FACTS' | 'HEATING_COUNTRY_FACTS';

export const ALL_FACT_KEYS: readonly FactKey[] = [
  'WATER_FACTS',
  'COUNTRY_FACTS',
  'ELECTRICITY_COUNTRY_FACTS',
  'HEATING_COUNTRY_FACTS',
] as const;

/** Dynamic loaders for country/utility trivia facts per language and domain (lazy-loaded on demand) */
export const FACT_KEY_LOADERS: Record<Language, Record<FactKey, () => Promise<unknown>>> = {
  en: {
    WATER_FACTS: () => import('./modules/en/water-facts').then((m) => m.waterFacts),
    COUNTRY_FACTS: () => import('./modules/en/country-facts/index').then((m) => m.countryFacts),
    ELECTRICITY_COUNTRY_FACTS: () =>
      import('./modules/en/electricity-country-facts/index').then((m) => m.electricityCountryFacts),
    HEATING_COUNTRY_FACTS: () =>
      import('./modules/en/heating-country-facts/index').then((m) => m.heatingCountryFacts),
  },
  de: {
    WATER_FACTS: () => import('./modules/de/water-facts').then((m) => m.waterFacts),
    COUNTRY_FACTS: () => import('./modules/de/country-facts/index').then((m) => m.countryFacts),
    ELECTRICITY_COUNTRY_FACTS: () =>
      import('./modules/de/electricity-country-facts/index').then((m) => m.electricityCountryFacts),
    HEATING_COUNTRY_FACTS: () =>
      import('./modules/de/heating-country-facts/index').then((m) => m.heatingCountryFacts),
  },
  bs: {
    WATER_FACTS: () => import('./modules/bs/water-facts').then((m) => m.waterFacts),
    COUNTRY_FACTS: () => import('./modules/bs/country-facts/index').then((m) => m.countryFacts),
    ELECTRICITY_COUNTRY_FACTS: () =>
      import('./modules/bs/electricity-country-facts/index').then((m) => m.electricityCountryFacts),
    HEATING_COUNTRY_FACTS: () =>
      import('./modules/bs/heating-country-facts/index').then((m) => m.heatingCountryFacts),
  },
  sr: {
    WATER_FACTS: () => import('./modules/sr/water-facts').then((m) => m.waterFacts),
    COUNTRY_FACTS: () => import('./modules/sr/country-facts/index').then((m) => m.countryFacts),
    ELECTRICITY_COUNTRY_FACTS: () =>
      import('./modules/sr/electricity-country-facts/index').then((m) => m.electricityCountryFacts),
    HEATING_COUNTRY_FACTS: () =>
      import('./modules/sr/heating-country-facts/index').then((m) => m.heatingCountryFacts),
  },
  id: {
    WATER_FACTS: () => import('./modules/id/water-facts').then((m) => m.waterFacts),
    COUNTRY_FACTS: () => import('./modules/id/country-facts/index').then((m) => m.countryFacts),
    ELECTRICITY_COUNTRY_FACTS: () =>
      import('./modules/id/electricity-country-facts/index').then((m) => m.electricityCountryFacts),
    HEATING_COUNTRY_FACTS: () =>
      import('./modules/id/heating-country-facts/index').then((m) => m.heatingCountryFacts),
  },
  pl: {
    WATER_FACTS: () => import('./modules/pl/water-facts').then((m) => m.waterFacts),
    COUNTRY_FACTS: () => import('./modules/pl/country-facts/index').then((m) => m.countryFacts),
    ELECTRICITY_COUNTRY_FACTS: () =>
      import('./modules/pl/electricity-country-facts/index').then((m) => m.electricityCountryFacts),
    HEATING_COUNTRY_FACTS: () =>
      import('./modules/pl/heating-country-facts/index').then((m) => m.heatingCountryFacts),
  },
};

/** Dynamic Angular locale loaders so non-active locales are not bundled in main.ts */
export const LOCALE_LOADERS: Partial<Record<Language, () => Promise<{ default: unknown }>>> = {
  de: () => import('@angular/common/locales/de'),
  bs: () => import('@angular/common/locales/bs'),
  sr: () => import('@angular/common/locales/sr'),
  id: () => import('@angular/common/locales/id'),
  pl: () => import('@angular/common/locales/pl'),
};
