import { describe, it, expect } from 'vitest';
import {
  parseRunnerArgs,
  buildLighthouseConfig,
  buildManifestEntry,
  normalizeChromeFlags,
} from './run-lighthouse.mjs';

describe('run-lighthouse', () => {
  it('should parse preset and outputDir flags with defaults', () => {
    expect(parseRunnerArgs([])).toEqual({
      preset: 'mobile',
      outputDir: './.lighthouseci/mobile',
    });
    expect(
      parseRunnerArgs(['--preset=desktop', '--output-dir=./.lighthouseci/desktop']),
    ).toEqual({
      preset: 'desktop',
      outputDir: './.lighthouseci/desktop',
    });
  });

  it('should return desktop settings only for desktop preset', () => {
    const mobile = buildLighthouseConfig('mobile');
    const desktop = buildLighthouseConfig('desktop');

    expect(mobile.extends).toBe('lighthouse:default');
    expect(mobile.settings).toBeUndefined();
    expect(desktop.settings.formFactor).toBe('desktop');
    expect(desktop.settings.screenEmulation.mobile).toBe(false);
  });

  it('should format manifest entries compatible with generate-lighthouse-summary', () => {
    const entry = buildManifestEntry({
      url: 'http://localhost:4000/dashboard',
      jsonPath: '/tmp/lhr-1.json',
      htmlPath: '/tmp/lhr-1.html',
      lhr: {
        categories: {
          performance: { score: 0.99 },
          accessibility: { score: 1 },
          'best-practices': { score: 1 },
          seo: { score: 1 },
        },
      },
    });

    expect(entry).toEqual({
      url: 'http://localhost:4000/dashboard',
      isRepresentativeRun: true,
      jsonPath: '/tmp/lhr-1.json',
      htmlPath: '/tmp/lhr-1.html',
      summary: {
        performance: 0.99,
        accessibility: 1,
        'best-practices': 1,
        seo: 1,
      },
    });
  });

  it('should normalize string or array chromeFlags', () => {
    expect(normalizeChromeFlags('--no-sandbox --headless=new')).toEqual([
      '--no-sandbox',
      '--headless=new',
    ]);
    expect(normalizeChromeFlags(['--a', '', '--b'])).toEqual(['--a', '--b']);
  });
});
