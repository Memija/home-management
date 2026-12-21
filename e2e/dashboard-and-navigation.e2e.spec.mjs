import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertNoRawTranslationKeys,
  assertZeroErrors,
  clearBrowserStorage,
  clickAndWaitForReload,
  clickElement,
  createE2ESession,
  ensureDetailedRecordsExpanded,
  fillInput,
  gotoPath,
  selectThemeFromDropdown,
} from './helpers/e2e-browser.mjs';

describe('E2E: Dashboard, Primary Navigation, Modals & Demo Mode (/dashboard)', () => {
  let session;

  beforeAll(async () => {
    session = await createE2ESession();
  });

  afterAll(async () => {
    await session?.dispose();
  });

  beforeEach(async () => {
    session.resetErrors();
    await gotoPath(session.page, session.baseUrl, '/dashboard', { waitFor: '.tracker-grid' });
    await clearBrowserStorage(session.page);
    await gotoPath(session.page, session.baseUrl, '/dashboard', { waitFor: '.tracker-grid' });
  });

  it('should render dashboard tracker cards and navigate via the primary menu bar', async () => {
    const cardCount = await session.page.evaluate(
      () => document.querySelectorAll('.tracker-card').length,
    );
    expect(cardCount).toBe(3);

    const routesToVisit = [
      { link: 'nav.menu-bar a[href="/dashboard/water"]', expectedPath: '/dashboard/water' },
      { link: 'nav.menu-bar a[href="/dashboard/heating"]', expectedPath: '/dashboard/heating' },
      {
        link: 'nav.menu-bar a[href="/dashboard/electricity"]',
        expectedPath: '/dashboard/electricity',
      },
      { link: 'nav.menu-bar a[href="/dashboard/settings"]', expectedPath: '/dashboard/settings' },
      { link: 'nav.menu-bar a[href="/dashboard"]', expectedPath: '/dashboard' },
    ];

    for (const { link, expectedPath } of routesToVisit) {
      await clickElement(session.page, link);
      await session.page.waitForFunction(
        (target) => window.location.pathname === target,
        {},
        expectedPath,
      );
      await assertNoRawTranslationKeys(session.page);
    }

    assertZeroErrors(session.errors);
  });

  it('should open and close Header Notification Panel, Contact Modal, and Footer Support Modal', async () => {
    // 1. Notification panel
    await clickElement(session.page, '.notification-bell');
    await session.page.waitForSelector('.notification-panel', { visible: true });
    await clickElement(session.page, '.notification-panel .close-btn');
    await session.page.waitForSelector('.notification-panel', { hidden: true });

    // 2. Contact modal + category dropdown + help modal
    await clickElement(session.page, 'nav.menu-bar .contact-btn');
    await session.page.waitForSelector('app-contact-modal .modal-overlay', { visible: true });

    await clickElement(session.page, 'app-contact-modal .select-trigger');
    await session.page.waitForSelector('#contact-category-dropdown', { visible: true });
    await clickElement(session.page, '#contact-category-dropdown .dropdown-item:nth-child(2)');

    await clickElement(session.page, 'app-contact-modal .help-btn');
    await session.page.waitForSelector('app-help-modal .help-modal', { visible: true });
    await clickElement(session.page, 'app-help-modal .close-btn');
    await session.page.waitForSelector('app-help-modal .help-modal', { hidden: true });

    await clickElement(session.page, 'app-contact-modal .close-btn');
    await session.page.waitForSelector('app-contact-modal .modal-overlay', { hidden: true });

    // 3. Support modal from footer
    await clickElement(session.page, 'app-footer .donate-link');
    await session.page.waitForSelector('app-support-modal .modal-overlay', { visible: true });
    await clickElement(session.page, 'app-support-modal .close-btn');
    await session.page.waitForSelector('app-support-modal .modal-overlay', { hidden: true });

    assertZeroErrors(session.errors);
  });

  it('should activate Demo Mode, display populated tracker data, and exit cleanly', async () => {
    await clickAndWaitForReload(session.page, '.try-demo-btn');
    await session.page.waitForSelector('.demo-banner-global', { visible: true, timeout: 15_000 });

    const isDemoStored = await session.page.evaluate(
      () => localStorage.getItem('hm_demo_mode_is_active') === 'true',
    );
    expect(isDemoStored).toBe(true);

    // Navigate to Water tracker and verify demo records + Compare With info tooltip & flag dropdown
    await clickElement(session.page, 'nav.menu-bar a[href="/dashboard/water"]');
    await session.page.waitForFunction(() => window.location.pathname === '/dashboard/water');

    // Verify Compare With info tooltip opens below the fixed header/demo banner and stays readable
    await clickElement(session.page, 'app-comparison-note button.info-tooltip-container');
    await session.page.waitForSelector(
      'app-comparison-note .info-tooltip-container.open .info-tooltip',
      {
        visible: true,
      },
    );
    const tooltipIsUnobstructed = await session.page.evaluate(() => {
      const tooltip = document.querySelector('app-comparison-note .info-tooltip');
      const banner =
        document.querySelector('.demo-banner-global') ?? document.querySelector('nav.menu-bar');
      if (!tooltip || !banner) return false;
      const tRect = tooltip.getBoundingClientRect();
      const bRect = banner.getBoundingClientRect();
      return tRect.top >= bRect.bottom && tRect.left >= 0 && tRect.right <= window.innerWidth;
    });
    expect(tooltipIsUnobstructed).toBe(true);
    await clickElement(session.page, 'app-comparison-note button.info-tooltip-container');

    await clickElement(session.page, '#comparison-country');
    await session.page.waitForSelector('.country-dropdown-panel .country-option img.country-flag', {
      visible: true,
    });
    await fillInput(session.page, '#comparison-country-search', 'Germ', { blur: false });
    await session.page.waitForFunction(
      () => document.querySelectorAll('.country-dropdown-panel .country-option').length === 1,
    );
    await clickElement(session.page, '.country-dropdown-panel .country-option');
    await session.page.waitForSelector('.country-dropdown-panel', { hidden: true });
    const selectedCountryText = await session.page.evaluate(
      () => document.querySelector('#comparison-country')?.textContent ?? '',
    );
    expect(selectedCountryText).toContain('Germany');

    await ensureDetailedRecordsExpanded(session.page);
    await session.page.waitForSelector('app-detailed-records .history-list li', {
      visible: true,
      timeout: 15_000,
    });

    // Verify Detailed Records custom filter & sort dropdowns work cleanly
    await clickElement(session.page, '#year-filter');
    await session.page.waitForSelector('.select-panel .select-option', { visible: true });
    await clickElement(session.page, '.select-panel .select-option:nth-child(2)');
    await session.page.waitForSelector('.select-panel', { hidden: true });
    const yearFilterActive = await session.page.evaluate(() =>
      document.querySelector('#year-filter')?.classList.contains('active-filter'),
    );
    expect(yearFilterActive).toBe(true);
    await clickElement(session.page, 'app-detailed-records .reset-filters-btn');

    // Exit Demo Mode from the global header banner (reloads page to restore user state)
    await clickAndWaitForReload(session.page, '.exit-demo-btn');
    await session.page.waitForSelector('app-consumption-input', { visible: true, timeout: 15_000 });
    expect(await session.page.$('.demo-banner-global')).toBeNull();

    const demoAfterExit = await session.page.evaluate(() =>
      localStorage.getItem('hm_demo_mode_is_active'),
    );
    expect(demoAfterExit).not.toBe('true');

    assertZeroErrors(session.errors);
  });

  it('should persist Sand and Dark theme selection across dashboard routes', async () => {
    await selectThemeFromDropdown(session.page, 'sand');
    await clickElement(session.page, 'nav.menu-bar a[href="/dashboard/electricity"]');
    await session.page.waitForFunction(() => window.location.pathname === '/dashboard/electricity');
    expect(await session.page.evaluate(() => document.documentElement.dataset.theme)).toBe('sand');

    await selectThemeFromDropdown(session.page, 'dark');
    expect(await session.page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');

    assertZeroErrors(session.errors);
  });
});
