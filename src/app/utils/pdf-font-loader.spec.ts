import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PDF_FONT_FAMILY,
  loadPdfFontPair,
  registerPdfFontFamily,
  resetPdfFontLoaderState,
  resolvePdfFontFamily,
} from './pdf-font-loader';

const ROBOTO_REGULAR_BUF = fs.readFileSync('public/assets/fonts/roboto-regular.ttf');
const ROBOTO_BOLD_BUF = fs.readFileSync('public/assets/fonts/roboto-bold.ttf');

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const out = new Uint8Array(buf.byteLength);
  out.set(buf);
  return out.buffer;
}

describe('pdf-font-loader', () => {
  afterEach(() => {
    resetPdfFontLoaderState();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('should default to the shipped Roboto family for current Latin and Cyrillic languages', () => {
    expect(resolvePdfFontFamily('en')).toEqual(DEFAULT_PDF_FONT_FAMILY);
    expect(resolvePdfFontFamily('sr')).toEqual(DEFAULT_PDF_FONT_FAMILY);
    expect(resolvePdfFontFamily('pl')).toEqual(DEFAULT_PDF_FONT_FAMILY);
    expect(resolvePdfFontFamily()).toEqual(DEFAULT_PDF_FONT_FAMILY);
  });

  it('should resolve registered future script/language families by script pattern or BCP-47 language', () => {
    const jpFamily = {
      id: 'noto-jp',
      regularUrl: '/assets/fonts/noto-sans-jp-regular.ttf',
      languages: ['ja'],
      scriptPattern: /[\u3040-\u30ff\u4e00-\u9fff]/,
    };
    registerPdfFontFamily(jpFamily);

    expect(resolvePdfFontFamily('ja')).toEqual(jpFamily);
    expect(resolvePdfFontFamily('ja-JP')).toEqual(jpFamily);
    // Mixed script sample overrides English UI language
    expect(resolvePdfFontFamily('en', '水道メーター')).toEqual(jpFamily);
    // Replacing an existing family id updates it in place
    const updatedJp = { ...jpFamily, boldUrl: '/assets/fonts/noto-sans-jp-bold.ttf' };
    registerPdfFontFamily(updatedJp);
    expect(resolvePdfFontFamily('ja').boldUrl).toBe('/assets/fonts/noto-sans-jp-bold.ttf');
  });

  it('should fetch, parse, pre-compress, and cache regular and bold fonts', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      const data = url.includes('bold') ? ROBOTO_BOLD_BUF : ROBOTO_REGULAR_BUF;
      return Promise.resolve({
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.resolve(toArrayBuffer(data)),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await loadPdfFontPair('sr');
    const second = await loadPdfFontPair('sr');

    expect(first).not.toBeNull();
    expect(first!.regular.hasGlyph('Ћ'.codePointAt(0)!)).toBe(true);
    expect(first!.bold?.hasGlyph('Ћ'.codePointAt(0)!)).toBe(true);
    expect(first!.regular.compressedBytes).toBeDefined();
    expect(second!.regular).toBe(first!.regular);
    // Second call reuses cached promises (only 2 fetches total: regular + bold)
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('should still return regular font when optional bold font fetch fails', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('bold')) {
        return Promise.resolve({ ok: false, status: 404 });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.resolve(toArrayBuffer(ROBOTO_REGULAR_BUF)),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const pair = await loadPdfFontPair('sr');
    expect(pair).not.toBeNull();
    expect(pair!.regular).toBeDefined();
    expect(pair!.bold).toBeUndefined();
  });

  it('should warn, return null, and evict failed fetches so subsequent calls can retry', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let attempts = 0;
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      attempts++;
      if (attempts <= 2) {
        return Promise.resolve({ ok: false, status: 500 });
      }
      const data = url.includes('bold') ? ROBOTO_BOLD_BUF : ROBOTO_REGULAR_BUF;
      return Promise.resolve({
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.resolve(toArrayBuffer(data)),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await loadPdfFontPair('sr')).toBeNull();
    expect(warnSpy).toHaveBeenCalled();

    const recovered = await loadPdfFontPair('sr');
    expect(recovered).not.toBeNull();
    expect(recovered!.regular.hasGlyph('Ж'.codePointAt(0)!)).toBe(true);
  });

  it('should return null safely when fetch is unavailable', async () => {
    vi.stubGlobal('fetch', undefined);
    expect(await loadPdfFontPair('en')).toBeNull();
  });
});
