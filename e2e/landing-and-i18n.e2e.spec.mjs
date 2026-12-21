import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertNoRawTranslationKeys,
  assertZeroErrors,
  clearBrowserStorage,
  clickElement,
  createE2ESession,
  getMetaContent,
  gotoPath,
  selectLanguageFromDropdown,
  selectThemeFromDropdown,
} from './helpers/e2e-browser.mjs';

const LOCALIZED_LANDING_CASES = [
  { path: '/', lang: 'en', expectedLangAttr: 'en-US' },
  { path: '/de', lang: 'de', expectedLangAttr: 'de-DE' },
  { path: '/bs', lang: 'bs', expectedLangAttr: 'bs-Latn-BA' },
  { path: '/sr', lang: 'sr', expectedLangAttr: 'sr-RS' },
  { path: '/id', lang: 'id', expectedLangAttr: 'id-ID' },
  { path: '/pl', lang: 'pl', expectedLangAttr: 'pl-PL' },
];

describe('E2E: Landing Pages & Localization (/, /de, /bs, /sr, /id, /pl)', () => {
  let session;

  beforeAll(async () => {
    session = await createE2ESession();
  });

  afterAll(async () => {
    await session?.dispose();
  });

  beforeEach(() => {
    session.resetErrors();
  });

  it.each(LOCALIZED_LANDING_CASES)(
    'should render localized landing page $path cleanly with SEO metadata and zero errors',
    async ({ path: routePath, expectedLangAttr }) => {
      const { status, pathname } = await gotoPath(session.page, session.baseUrl, routePath, {
        waitFor: 'h1.hero-title',
      });

      expect(status).toBe(200);
      expect(pathname).toBe(routePath);

      const htmlLang = await session.page.evaluate(() => document.documentElement.lang);
      expect(htmlLang).toBe(expectedLangAttr);

      const title = await session.page.title();
      expect(title.trim().length).toBeGreaterThan(5);

      const description = await getMetaContent(session.page, 'meta[name="description"]');
      expect(description?.trim().length).toBeGreaterThan(20);

      const faqCount = await session.page.evaluate(
        () => document.querySelectorAll('app-landing-faq .faq-item').length,
      );
      expect(faqCount).toBe(5);

      await assertNoRawTranslationKeys(session.page);
      assertZeroErrors(session.errors);
    },
  );

  it('should support interactive Hero Stage controls, FAQ accordion, theme switching, and language navigation on /', async () => {
    await gotoPath(session.page, session.baseUrl, '/', { waitFor: 'app-hero-stage' });
    await clearBrowserStorage(session.page);

    // 1. Hero stage utility chapter tabs & home type switcher
    const chapterCount = await session.page.evaluate(
      () => document.querySelectorAll('app-hero-stage .stage-chapter-btn').length,
    );
    expect(chapterCount).toBe(3);

    await clickElement(session.page, 'app-hero-stage .stage-chapter-btn:nth-child(2)');
    const secondTabSelected = await session.page.evaluate(
      () =>
        document
          .querySelector('app-hero-stage .stage-chapter-btn:nth-child(2)')
          ?.getAttribute('aria-selected') === 'true',
    );
    expect(secondTabSelected).toBe(true);

    const firstHomeStillActive = await session.page.evaluate(
      () =>
        document
          .querySelector('app-home-type-switcher .home-type-btn:nth-of-type(1)')
          ?.getAttribute('aria-pressed') === 'true',
    );
    expect(firstHomeStillActive).toBe(true);

    await clickElement(session.page, 'app-home-type-switcher .home-type-btn:nth-of-type(2)');
    const secondHomeActive = await session.page.evaluate(
      () =>
        document
          .querySelector('app-home-type-switcher .home-type-btn:nth-of-type(2)')
          ?.getAttribute('aria-pressed') === 'true',
    );
    expect(secondHomeActive).toBe(true);

    // 2. FAQ accordion toggle
    await clickElement(session.page, 'app-landing-faq .faq-item:nth-child(2) summary');
    const secondFaqOpen = await session.page.evaluate(() =>
      document.querySelector('app-landing-faq .faq-item:nth-child(2)')?.hasAttribute('open'),
    );
    expect(secondFaqOpen).toBe(true);

    // 3. Theme switcher (light -> sand -> dark -> light) & persistence across reload
    for (const theme of ['sand', 'dark', 'light']) {
      await selectThemeFromDropdown(session.page, theme);
      const activeTheme = await session.page.evaluate(() => document.documentElement.dataset.theme);
      expect(activeTheme).toBe(theme);
    }

    await selectThemeFromDropdown(session.page, 'sand');
    await session.page.reload({ waitUntil: 'networkidle0' });
    await session.page.waitForSelector('h1.hero-title', { visible: true });
    expect(await session.page.evaluate(() => document.documentElement.dataset.theme)).toBe('sand');

    // 4. Language switcher navigates from / to /de
    await selectLanguageFromDropdown(session.page, 'Deutsch');
    await session.page.waitForFunction(() => window.location.pathname === '/de');
    expect(await session.page.evaluate(() => document.documentElement.lang)).toBe('de-DE');

    // 5. CTA opens /dashboard
    await clickElement(session.page, '#hero-cta');
    await session.page.waitForFunction(() => window.location.pathname === '/dashboard');
    await session.page.waitForSelector('.tracker-grid', { visible: true });

    assertZeroErrors(session.errors);
  });
});
