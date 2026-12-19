/**
 * Serbian Cyrillic (azbuka) to Serbian Latin (gajica) transliteration map.
 * Used so Serbian users can search Cyrillic content using either Cyrillic or Latin input.
 */
const SERBIAN_CYRILLIC_TO_LATIN: Readonly<Record<string, string>> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  ђ: 'đ',
  е: 'e',
  ж: 'ž',
  з: 'z',
  и: 'i',
  ј: 'j',
  к: 'k',
  л: 'l',
  љ: 'lj',
  м: 'm',
  н: 'n',
  њ: 'nj',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  ћ: 'ć',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'č',
  џ: 'dž',
  ш: 'š',
};

const COMBINING_DIACRITICS_REGEX = /[\u0300-\u036f]/g;
const SERBIAN_CYRILLIC_REGEX = /[абвгдђежзијклљмнњопрстћуфхцчџш]/g;

/**
 * Transliterates lowercase Serbian Cyrillic characters to Serbian Latin.
 * Non-Cyrillic characters are preserved as-is.
 */
export function transliterateSerbianCyrillicToLatin(value: string): string {
  return value
    .toLowerCase()
    .replace(SERBIAN_CYRILLIC_REGEX, (char) => SERBIAN_CYRILLIC_TO_LATIN[char] ?? char);
}

/**
 * Normalizes text for script- and diacritic-insensitive substring search:
 * - Lowercases text
 * - Transliterates Serbian Cyrillic to Latin
 * - Strips combining diacritical marks (č/ć -> c, š -> s, ž -> z, ö -> o, etc.)
 * - Folds non-decomposing Latin letters (đ -> dj, ł -> l, ß -> ss)
 */
export function normalizeSearchText(value: string): string {
  return transliterateSerbianCyrillicToLatin(value)
    .normalize('NFD')
    .replace(COMBINING_DIACRITICS_REGEX, '')
    .replace(/đ/g, 'dj')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss');
}

/**
 * Builds normalized searchable variants for a display string.
 * Includes a single-'d' fallback alongside 'dj' when 'đ'/'ђ' is present
 * (e.g. "Мађарска" matches "Мађарска", "Mađarska", "Madjarska", and "Madarska").
 */
export function buildSearchableForms(value: string): readonly string[] {
  const transliterated = transliterateSerbianCyrillicToLatin(value);
  const folded = transliterated
    .normalize('NFD')
    .replace(COMBINING_DIACRITICS_REGEX, '')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss');

  const primary = folded.replace(/đ/g, 'dj');
  if (!folded.includes('đ')) {
    return [primary];
  }
  return [primary, folded.replace(/đ/g, 'd')];
}
