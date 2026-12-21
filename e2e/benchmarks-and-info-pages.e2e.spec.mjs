import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertNoRawTranslationKeys,
  assertZeroErrors,
  clickElement,
  createE2ESession,
  fillInput,
  gotoPath,
} from './helpers/e2e-browser.mjs';

describe('E2E: Benchmarks, Release Plan, Changelog & Privacy Pages', () => {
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

  it('should filter, sort, rescale household size, and open country facts modal on /dashboard/benchmarks', async () => {
    await gotoPath(session.page, session.baseUrl, '/dashboard/benchmarks', {
      waitFor: '.benchmarks-table tbody tr',
    });
    await assertNoRawTranslationKeys(session.page);

    const initialRowCount = await session.page.evaluate(
      () => document.querySelectorAll('.benchmarks-table tbody tr').length,
    );
    expect(initialRowCount).toBeGreaterThan(10);

    // 1. Household size toggle rescales electricity values
    const firstValSize1 = await session.page.evaluate(() =>
      document.querySelector('.benchmarks-table tbody tr .electricity-val')?.textContent?.trim(),
    );
    await clickElement(session.page, '.size-btn[data-size="4"]');
    await session.page.waitForFunction(
      () =>
        document.querySelector('.size-btn[data-size="4"]')?.getAttribute('aria-pressed') === 'true',
    );
    const firstValSize4 = await session.page.evaluate(() =>
      document.querySelector('.benchmarks-table tbody tr .electricity-val')?.textContent?.trim(),
    );
    expect(firstValSize4).not.toBe(firstValSize1);

    // 2. Column sort toggles aria-sort
    await clickElement(session.page, '.benchmarks-table thead th:nth-child(2) button');
    const waterSort = await session.page.evaluate(() =>
      document.querySelector('.benchmarks-table thead th:nth-child(2)')?.getAttribute('aria-sort'),
    );
    expect(['ascending', 'descending']).toContain(waterSort);

    // 3. Country search narrows rows and handles empty results gracefully
    await fillInput(session.page, '#benchmarks-country-search', 'Germany');
    const filteredCount = await session.page.evaluate(
      () => document.querySelectorAll('.benchmarks-table tbody tr').length,
    );
    expect(filteredCount).toBe(1);

    // 4. Open Country Facts modal and switch Water / Electricity / Heating tabs
    await clickElement(session.page, '.benchmarks-table tbody tr .country-trigger');
    await session.page.waitForSelector('app-country-facts-modal .country-facts-modal', {
      visible: true,
    });
    await session.page.waitForSelector('app-country-facts-modal .fact-item', { visible: true });

    await clickElement(session.page, '#facts-tab-electricity');
    await session.page.waitForFunction(
      () =>
        document.querySelector('#facts-tab-electricity')?.getAttribute('aria-selected') === 'true',
    );
    await clickElement(session.page, '#facts-tab-heating');
    await session.page.waitForFunction(
      () => document.querySelector('#facts-tab-heating')?.getAttribute('aria-selected') === 'true',
    );

    await clickElement(session.page, 'app-country-facts-modal .close-btn');
    await session.page.waitForSelector('app-country-facts-modal .country-facts-modal', {
      hidden: true,
    });

    // 5. Non-matching search shows empty state
    await fillInput(session.page, '#benchmarks-country-search', 'ZzzzzNonExistentCountry');
    await session.page.waitForSelector('.benchmarks-page .empty-state', { visible: true });

    assertZeroErrors(session.errors);
  });

  it('should render and filter roadmap items across all tabs on /dashboard/release-plan', async () => {
    await gotoPath(session.page, session.baseUrl, '/dashboard/release-plan', {
      waitFor: '.release-plan-page .feature-card',
    });
    await assertNoRawTranslationKeys(session.page);

    const allCount = await session.page.evaluate(
      () => document.querySelectorAll('.release-plan-page .feature-card').length,
    );
    expect(allCount).toBeGreaterThan(0);

    for (const tabSelector of [
      '.filter-tab.tag-new',
      '.filter-tab.tag-enhancement',
      '.filter-tab.tag-smart',
    ]) {
      await clickElement(session.page, tabSelector);
      const isActive = await session.page.evaluate(
        (sel) => document.querySelector(sel)?.classList.contains('active') ?? false,
        tabSelector,
      );
      expect(isActive).toBe(true);
    }

    await clickElement(session.page, '.filter-tabs .filter-tab:first-child');
    const restoredCount = await session.page.evaluate(
      () => document.querySelectorAll('.release-plan-page .feature-card').length,
    );
    expect(restoredCount).toBe(allCount);

    assertZeroErrors(session.errors);
  });

  it('should render shipped version sections and entries on /dashboard/changelog', async () => {
    await gotoPath(session.page, session.baseUrl, '/dashboard/changelog', {
      waitFor: '.changelog-page .version-block',
    });
    await assertNoRawTranslationKeys(session.page);

    const versionsCount = await session.page.evaluate(
      () => document.querySelectorAll('.changelog-page .version-block').length,
    );
    const entriesCount = await session.page.evaluate(
      () => document.querySelectorAll('.changelog-page .entry-card').length,
    );

    expect(versionsCount).toBeGreaterThan(0);
    expect(entriesCount).toBeGreaterThan(0);

    assertZeroErrors(session.errors);
  });

  it('should render all 6 privacy cards and security notice on /dashboard/privacy', async () => {
    await gotoPath(session.page, session.baseUrl, '/dashboard/privacy', {
      waitFor: '.privacy-page .privacy-card',
    });
    await assertNoRawTranslationKeys(session.page);

    const cardCount = await session.page.evaluate(
      () => document.querySelectorAll('.privacy-page .privacy-card').length,
    );
    expect(cardCount).toBe(6);

    const hasWarningSvg = await session.page.evaluate(
      () => !!document.querySelector('.shared-computer-warning svg.brand-svg'),
    );
    expect(hasWarningSvg).toBe(true);

    assertZeroErrors(session.errors);
  });
});
