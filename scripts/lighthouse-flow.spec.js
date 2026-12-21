import { describe, it, expect } from 'vitest';
import {
  parseFlowArgs,
  getColorSchemeForTheme,
  buildSuites,
  buildFlowTitle,
  buildSuiteTag,
  detectStepTheme,
} from './lighthouse-flow.mjs';

describe('lighthouse-flow', () => {
  describe('parseFlowArgs', () => {
    it('should enable all platforms and light, sand, and dark themes by default', () => {
      const flags = parseFlowArgs([]);
      expect(flags.runDesktop).toBe(true);
      expect(flags.runMobile).toBe(true);
      expect(flags.runLight).toBe(true);
      expect(flags.runSand).toBe(true);
      expect(flags.runDark).toBe(true);
      expect(flags.isQuick).toBe(false);
    });

    it('should isolate sand theme when --sand is specified', () => {
      const flags = parseFlowArgs(['--desktop', '--sand']);
      expect(flags.runDesktop).toBe(true);
      expect(flags.runMobile).toBe(false);
      expect(flags.runLight).toBe(false);
      expect(flags.runSand).toBe(true);
      expect(flags.runDark).toBe(false);
    });

    it('should isolate light or dark without accidentally enabling sand', () => {
      const lightFlags = parseFlowArgs(['--mobile', '--light']);
      expect(lightFlags.runLight).toBe(true);
      expect(lightFlags.runSand).toBe(false);
      expect(lightFlags.runDark).toBe(false);

      const darkFlags = parseFlowArgs(['--mobile', '--dark']);
      expect(darkFlags.runLight).toBe(false);
      expect(darkFlags.runSand).toBe(false);
      expect(darkFlags.runDark).toBe(true);
    });
  });

  describe('getColorSchemeForTheme', () => {
    it('should map sand and light to CSS light color scheme and dark to dark', () => {
      expect(getColorSchemeForTheme('light')).toBe('light');
      expect(getColorSchemeForTheme('sand')).toBe('light');
      expect(getColorSchemeForTheme('dark')).toBe('dark');
    });
  });

  describe('buildSuites', () => {
    it('should build all six desktop/mobile and light/sand/dark suites by default', () => {
      expect(buildSuites(parseFlowArgs([]))).toEqual([
        { isMobile: false, theme: 'light' },
        { isMobile: false, theme: 'sand' },
        { isMobile: false, theme: 'dark' },
        { isMobile: true, theme: 'light' },
        { isMobile: true, theme: 'sand' },
        { isMobile: true, theme: 'dark' },
      ]);
    });

    it('should build only the requested platform and sand suite when filtered', () => {
      expect(buildSuites(parseFlowArgs(['--desktop', '--sand']))).toEqual([
        { isMobile: false, theme: 'sand' },
      ]);
      expect(buildSuites(parseFlowArgs(['--mobile', '--sand']))).toEqual([
        { isMobile: true, theme: 'sand' },
      ]);
    });

    it('should keep quick mode lean when no platform or theme filters are provided', () => {
      expect(buildSuites(parseFlowArgs(['--quick']))).toEqual([
        { isMobile: false, theme: 'light' },
        { isMobile: true, theme: 'dark' },
      ]);
    });
  });

  describe('buildFlowTitle & buildSuiteTag', () => {
    it('should build Sand flow titles and artifact tags for desktop and mobile', () => {
      const desktopSand = parseFlowArgs(['--desktop', '--sand']);
      expect(buildFlowTitle(desktopSand)).toBe('Home Management - Desktop Sand User Flows');
      expect(buildSuiteTag(desktopSand)).toBe('-desktop-sand');

      const mobileSand = parseFlowArgs(['--mobile', '--sand']);
      expect(buildFlowTitle(mobileSand)).toBe('Home Management - Mobile Sand User Flows');
      expect(buildSuiteTag(mobileSand)).toBe('-mobile-sand');
    });

    it('should omit suite tag when running all suites', () => {
      const all = parseFlowArgs([]);
      expect(buildFlowTitle(all)).toBe('Home Management - Desktop/Mobile & All Modals Audit');
      expect(buildSuiteTag(all)).toBe('');
    });
  });

  describe('detectStepTheme', () => {
    it('should detect Light, Sand, and Dark themes from step names', () => {
      expect(detectStepTheme('💻☀️ Landing Page (Desktop Light)')).toBe('Light');
      expect(detectStepTheme('💻🏜️ Landing Page (Desktop Sand)')).toBe('Sand');
      expect(detectStepTheme('📱🏜️ Settings Page (Mobile Sand)')).toBe('Sand');
      expect(detectStepTheme('📱🌙 Dashboard Page (Mobile Dark)')).toBe('Dark');
    });
  });
});
