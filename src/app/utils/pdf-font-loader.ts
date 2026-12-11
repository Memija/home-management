import { ParsedTrueTypeFont, deflateForPdf, parseTrueTypeFont } from './pdf-truetype';

export interface PdfFontFamilyConfig {
  readonly id: string;
  readonly regularUrl: string;
  readonly boldUrl?: string;
  /** Optional BCP-47 language codes (e.g. `['ja']`, `['ar']`) routed to this family */
  readonly languages?: readonly string[];
  /** Optional Unicode script pattern for automatic fallback when mixed-script data appears */
  readonly scriptPattern?: RegExp;
}

export interface PdfFontPair {
  readonly regular: ParsedTrueTypeFont;
  readonly bold?: ParsedTrueTypeFont;
}

export const DEFAULT_PDF_FONT_FAMILY: PdfFontFamilyConfig = {
  id: 'roboto',
  regularUrl: '/assets/fonts/roboto-regular.ttf',
  boldUrl: '/assets/fonts/roboto-bold.ttf',
};

const customFamilies: PdfFontFamilyConfig[] = [];
const fontCache = new Map<string, Promise<ParsedTrueTypeFont>>();

/**
 * Registers an additional TrueType font family for future languages/scripts
 * (e.g. Arabic, Hebrew, CJK, Devanagari, Thai) without changing the PDF engine.
 */
export function registerPdfFontFamily(config: PdfFontFamilyConfig): void {
  const existingIdx = customFamilies.findIndex((f) => f.id === config.id);
  if (existingIdx >= 0) {
    customFamilies[existingIdx] = config;
  } else {
    customFamilies.push(config);
  }
}

/**
 * Selects the best registered font family for the given language and optional text sample.
 * Script detection takes priority over UI language so non-Latin room names or labels
 * match a registered script font even when the UI language is Latin.
 */
export function resolvePdfFontFamily(lang?: string, sampleText?: string): PdfFontFamilyConfig {
  if (sampleText) {
    const byScript = customFamilies.find((family) => family.scriptPattern?.test(sampleText));
    if (byScript) return byScript;
  }

  if (lang) {
    const normalized = lang.trim().toLowerCase();
    const baseLang = normalized.split('-')[0];
    const byLang = customFamilies.find((family) =>
      family.languages?.some((code) => {
        const c = code.toLowerCase();
        return c === normalized || c === baseLang;
      }),
    );
    if (byLang) return byLang;
  }

  return DEFAULT_PDF_FONT_FAMILY;
}

async function fetchAndParseFont(url: string): Promise<ParsedTrueTypeFont> {
  const cached = fontCache.get(url);
  if (cached) return cached;

  const promise = (async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch PDF font ${url} (HTTP ${response.status})`);
    }
    const buffer = await response.arrayBuffer();
    const rawBytes = new Uint8Array(buffer);
    const compressedBytes = await deflateForPdf(rawBytes);
    return parseTrueTypeFont(rawBytes, compressedBytes);
  })().catch((error) => {
    fontCache.delete(url);
    throw error;
  });

  fontCache.set(url, promise);
  return promise;
}

/**
 * Lazily loads, parses, pre-compresses, and caches the regular & bold TrueType font pair
 * for the active language/script. Returns `null` on failure so callers fall back cleanly.
 */
export async function loadPdfFontPair(
  lang?: string,
  sampleText?: string,
): Promise<PdfFontPair | null> {
  if (typeof fetch !== 'function') {
    return null;
  }

  const family = resolvePdfFontFamily(lang, sampleText);
  try {
    const regularPromise = fetchAndParseFont(family.regularUrl);
    const boldPromise = family.boldUrl
      ? fetchAndParseFont(family.boldUrl).catch(() => undefined)
      : Promise.resolve(undefined);

    const [regular, bold] = await Promise.all([regularPromise, boldPromise]);
    return bold ? { regular, bold } : { regular };
  } catch (error) {
    console.warn('Could not load Unicode PDF font; falling back to built-in Helvetica:', error);
    return null;
  }
}

/**
 * Resets cached fonts and custom family registrations (intended for unit tests).
 */
export function resetPdfFontLoaderState(): void {
  fontCache.clear();
  customFamilies.length = 0;
}
