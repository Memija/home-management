import puppeteer from 'puppeteer-core';
import { inject, expect } from 'vitest';

const IGNORED_CONSOLE_PATTERNS = [
  /firebase/i,
  /firestore/i,
  /googleapis\.com/i,
  /recaptcha/i,
  /turnstile/i,
  /ko-fi\.com/i,
  /Failed to load resource: net::ERR_/i,
  /status of 404/i,
];

const RAW_TRANSLATION_KEY_PATTERN =
  /\b(?:SEO|DASHBOARD|WATER|HEATING|ELECTRICITY|SETTINGS|LANDING|MENU|FOOTER|CONTACT|DEMO|CHANGELOG|RELEASE_PLAN|PRIVACY|NOTIFICATIONS|MOTIVATION)\.[A-Z][A-Z0-9_.]+\b/;

function isIgnoredConsoleError(text) {
  return IGNORED_CONSOLE_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Connects to the shared Chrome instance and creates an isolated incognito context + page.
 */
export async function createE2ESession({ viewport = { width: 1280, height: 900 } } = {}) {
  const baseUrl = inject('e2eBaseUrl');
  const wsEndpoint = inject('e2eWsEndpoint');

  const browser = await puppeteer.connect({
    browserWSEndpoint: wsEndpoint,
    defaultViewport: viewport,
  });

  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport(viewport);

  const errors = {
    pageErrors: [],
    consoleErrors: [],
  };

  page.on('pageerror', (err) => {
    errors.pageErrors.push(err?.message || String(err));
  });

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (!isIgnoredConsoleError(text)) {
      errors.consoleErrors.push(text);
    }
  });

  return {
    baseUrl,
    browser,
    context,
    page,
    errors,
    resetErrors() {
      errors.pageErrors.length = 0;
      errors.consoleErrors.length = 0;
    },
    async dispose() {
      try {
        await context.close();
      } catch {
        // Ignore context close errors
      }
      try {
        await browser.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    },
  };
}

/**
 * Navigates to an application path, waits for the target selector, and returns navigation metadata.
 */
export async function gotoPath(page, baseUrl, routePath, { waitFor, timeout = 15_000 } = {}) {
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
  const response = await page.goto(`${baseUrl}${normalized}`, {
    waitUntil: 'networkidle0',
    timeout,
  });

  if (waitFor) {
    await page.waitForSelector(waitFor, { visible: true, timeout });
  }

  // Allow Angular hydration & deferred blocks to settle
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );

  const finalPath = new URL(page.url()).pathname;
  return {
    status: response?.status() ?? 0,
    pathname: finalPath,
  };
}

/**
 * Asserts zero uncaught page errors and zero unexpected app console errors.
 */
export function assertZeroErrors(errors) {
  expect(errors.pageErrors, `Uncaught page errors: ${errors.pageErrors.join('; ')}`).toEqual([]);
  expect(
    errors.consoleErrors,
    `Unexpected console errors: ${errors.consoleErrors.join('; ')}`,
  ).toEqual([]);
}

/**
 * Asserts the rendered body text contains no raw untranslated i18n keys.
 */
export async function assertNoRawTranslationKeys(page) {
  const bodyText = await page.evaluate(() => document.body.innerText || '');
  expect(bodyText.trim().length).toBeGreaterThan(0);
  expect(bodyText).not.toMatch(RAW_TRANSLATION_KEY_PATTERN);
}

/**
 * Scrolls an element into view and clicks it cleanly (avoids fixed-header interception).
 */
export async function clickElement(page, selector, { timeout = 10_000 } = {}) {
  await page.waitForSelector(selector, { visible: true, timeout });
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) throw new Error(`Element not found: ${sel}`);
    el.scrollIntoView({ block: 'center', inline: 'center' });
    el.click();
  }, selector);
}

/**
 * Types a value into a text or number input and triggers Angular change detection events.
 */
export async function fillInput(page, selector, value, { timeout = 10_000, blur = true } = {}) {
  await page.waitForSelector(selector, { visible: true, timeout });
  await page.evaluate(
    (sel, val, shouldBlur) => {
      const input = document.querySelector(sel);
      if (!input) throw new Error(`Input not found: ${sel}`);
      input.scrollIntoView({ block: 'center', inline: 'center' });
      input.focus();
      const proto =
        input.tagName === 'TEXTAREA'
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) {
        setter.call(input, String(val));
      } else {
        input.value = String(val);
      }
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      if (shouldBlur) {
        input.dispatchEvent(new Event('blur', { bubbles: true }));
      }
    },
    selector,
    value,
    blur,
  );
}

/**
 * Clicks an element that triggers a full page reload (e.g. Demo Mode activate/exit)
 * and waits for the reloaded page to settle.
 */
export async function clickAndWaitForReload(page, selector, { timeout = 15_000 } = {}) {
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0', timeout }),
    clickElement(page, selector, { timeout }),
  ]);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/**
 * Picks today's date in the shared app-consumption-input date picker.
 */
export async function selectTodayInConsumptionDatePicker(page, { timeout = 10_000 } = {}) {
  await clickElement(page, 'app-consumption-input app-date-picker .input-wrapper', { timeout });
  await page.waitForSelector('app-consumption-input app-date-picker .calendar-popup', {
    visible: true,
    timeout,
  });
  await clickElement(page, 'app-consumption-input app-date-picker .day-cell.today', { timeout });
  await page.waitForSelector('app-consumption-input app-date-picker .calendar-popup', {
    hidden: true,
    timeout,
  });
}

/**
 * Scrolls the deferred Detailed Records block into view so Angular @defer (on viewport) hydrates,
 * and expands the records list if it starts collapsed.
 */
export async function ensureDetailedRecordsExpanded(page, { timeout = 15_000 } = {}) {
  await page.evaluate(() => {
    const target =
      document.querySelector('app-detailed-records') ??
      document.querySelector('.loading-placeholder--records');
    if (target) {
      target.scrollIntoView({ block: 'center', inline: 'center' });
    } else {
      window.scrollTo(0, document.body.scrollHeight / 2);
    }
  });

  await page.waitForSelector('app-detailed-records .history-list', { timeout });

  const isCollapsed = await page.evaluate(
    () => !!document.querySelector('app-detailed-records .history-list.collapsed'),
  );
  if (isCollapsed) {
    await clickElement(page, 'app-detailed-records .collapse-toggle', { timeout });
    await page.waitForSelector('app-detailed-records .history-list:not(.collapsed)', {
      visible: true,
      timeout,
    });
  }
}

/**
 * Switches theme using the header/toolbar app-theme-switcher dropdown.
 */
export async function selectThemeFromDropdown(page, theme) {
  await clickElement(page, 'app-theme-switcher .dropdown-trigger');
  await page.waitForSelector('app-theme-switcher .dropdown-menu.show', { visible: true });
  await clickElement(page, `app-theme-switcher .dropdown-item.theme-option--${theme}`);
  await page.waitForFunction(
    (expected) => localStorage.getItem('hm_theme') === expected,
    {},
    theme,
  );
}

/**
 * Switches language using the app-language-switcher dropdown by matching language title attribute.
 */
export async function selectLanguageFromDropdown(page, optionTitle) {
  await clickElement(page, 'app-language-switcher .dropdown-trigger');
  await page.waitForSelector('app-language-switcher .dropdown-menu.show', { visible: true });
  await clickElement(page, `app-language-switcher .dropdown-item[title="${optionTitle}"]`);
}

/**
 * Reads a meta tag's content attribute or returns null.
 */
export async function getMetaContent(page, selector) {
  return page.evaluate(
    (sel) => document.querySelector(sel)?.getAttribute('content') ?? null,
    selector,
  );
}

/**
 * Clears localStorage and sessionStorage on the current origin.
 */
export async function clearBrowserStorage(page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}
