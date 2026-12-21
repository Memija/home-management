import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertNoRawTranslationKeys,
  assertZeroErrors,
  clearBrowserStorage,
  clickElement,
  createE2ESession,
  fillInput,
  gotoPath,
} from './helpers/e2e-browser.mjs';

describe('E2E: Settings — Appearance, Family, Address & Unsaved Changes Guard (/dashboard/settings)', () => {
  let session;

  beforeAll(async () => {
    session = await createE2ESession();
  });

  afterAll(async () => {
    await session?.dispose();
  });

  beforeEach(async () => {
    session.resetErrors();
    await gotoPath(session.page, session.baseUrl, '/dashboard/settings', {
      waitFor: 'app-appearance-settings',
    });
    await clearBrowserStorage(session.page);
    await gotoPath(session.page, session.baseUrl, '/dashboard/settings', {
      waitFor: 'app-appearance-settings',
    });
  });

  it('should render Appearance at the top, switch Light/Sand/Dark/System themes, and toggle the seasonal Nature Tree', async () => {
    await assertNoRawTranslationKeys(session.page);

    // 0. Appearance card is rendered first, above Storage settings
    const appearanceIsFirst = await session.page.evaluate(() => {
      const appearance = document.querySelector('app-appearance-settings');
      const storage = document.querySelector('app-storage-settings');
      if (!appearance || !storage) return false;
      return appearance.getBoundingClientRect().top < storage.getBoundingClientRect().top;
    });
    expect(appearanceIsFirst).toBe(true);

    // 1. Segmented theme buttons: 1=Light, 2=Sand, 3=Dark, 4=System
    await clickElement(session.page, 'app-appearance-settings .theme-btn:nth-of-type(2)');
    expect(await session.page.evaluate(() => document.documentElement.dataset.theme)).toBe('sand');
    expect(await session.page.evaluate(() => localStorage.getItem('hm_theme'))).toBe('sand');

    await clickElement(session.page, 'app-appearance-settings .theme-btn:nth-of-type(3)');
    expect(await session.page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');

    await clickElement(session.page, 'app-appearance-settings .theme-btn:nth-of-type(1)');
    expect(await session.page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');

    // 2. Enable seasonal Nature Tree, verify one-time seasonal toast & settings caption, dismiss, and re-trigger on season change
    await clickElement(session.page, 'app-appearance-settings .switch');
    await session.page.waitForSelector('app-appearance-settings .season-picker-row', {
      visible: true,
    });
    await session.page.waitForSelector('app-season-switcher .season-toast .season-tagline', {
      visible: true,
    });
    const captionText = await session.page.evaluate(
      () => document.querySelector('app-appearance-settings .season-caption')?.textContent ?? '',
    );
    expect(captionText.trim().length).toBeGreaterThan(5);

    // Dismiss the one-time toast, then confirm changing season repeats it
    await clickElement(session.page, 'app-season-switcher .season-close-btn');
    await session.page.waitForSelector('app-season-switcher .season-toast', { hidden: true });

    await clickElement(
      session.page,
      'app-appearance-settings .season-picker-row .season-btn:nth-of-type(4)',
    );
    await session.page.waitForSelector('app-season-switcher .season-toast', { visible: true });
    await clickElement(session.page, 'app-appearance-settings .season-reset-btn');

    // Toggle Nature Tree back off — toast closes immediately
    await clickElement(session.page, 'app-appearance-settings .switch');
    await session.page.waitForSelector('app-appearance-settings .season-picker-row', {
      hidden: true,
    });
    await session.page.waitForSelector('app-season-switcher .season-toast', {
      hidden: true,
    });

    // 3. Simulate an automatic high-load pause and verify the user sees the notice + Retry flow
    await session.page.evaluate(() => {
      localStorage.setItem('hm_nature_tree_enabled', 'true');
      localStorage.setItem('hm_nature_tree_disabled', 'true');
    });
    await session.page.reload({ waitUntil: 'networkidle0' });
    await session.page.waitForSelector('app-appearance-settings .performance-notice', {
      visible: true,
    });
    await clickElement(session.page, 'app-appearance-settings .performance-retry-btn');
    await session.page.waitForSelector('app-appearance-settings .performance-notice', {
      hidden: true,
    });
    await session.page.waitForSelector('app-appearance-settings .season-picker-row', {
      visible: true,
    });
    await clickElement(session.page, 'app-appearance-settings .switch');

    assertZeroErrors(session.errors);
  });

  it('should add and remove a household family member', async () => {
    await clickElement(session.page, 'app-family .button-group .add-btn');
    await session.page.waitForSelector('app-family-add-member-modal .add-member-modal-overlay', {
      visible: true,
    });

    await fillInput(session.page, '#new-member-name', 'Ada');
    await fillInput(session.page, '#new-member-surname', 'Lovelace');
    await clickElement(session.page, 'app-family-add-member-modal .toggle-female');
    await clickElement(session.page, 'app-family-add-member-modal .submit-add-btn');

    await session.page.waitForSelector('app-family-add-member-modal .add-member-modal-overlay', {
      hidden: true,
    });

    const familyText = await session.page.evaluate(
      () => document.querySelector('app-family')?.textContent ?? '',
    );
    expect(familyText).toContain('Ada');
    expect(familyText).toContain('Lovelace');

    // Delete the created member via confirmation modal
    await clickElement(session.page, 'app-family .remove-btn');
    await session.page.waitForSelector('app-family app-delete-confirmation-modal .modal-overlay', {
      visible: true,
    });
    await clickElement(session.page, 'app-family app-delete-confirmation-modal .btn-danger');
    await session.page.waitForFunction(
      () => !(document.querySelector('app-family')?.textContent ?? '').includes('Lovelace'),
    );

    assertZeroErrors(session.errors);
  });

  it('should save household address, persist across reload, and trigger CanDeactivate guard on unsaved edits', async () => {
    // 1. Fresh state opens Address in edit mode — fill and save
    await fillInput(session.page, '#street-name', 'Main Street');
    await fillInput(session.page, '#street-number', '42A');
    await fillInput(session.page, '#city', 'Berlin');
    await fillInput(session.page, '#zip-code', '10115');
    // Partial query opens the autocomplete dropdown (exact match hides dropdown immediately)
    await fillInput(session.page, '#country', 'Germ', { blur: false });
    await session.page.waitForSelector('app-country-selector .country-dropdown button', {
      visible: true,
    });
    await clickElement(session.page, 'app-country-selector .country-dropdown button');

    await clickElement(session.page, 'app-address .save-btn');
    await session.page.waitForSelector('app-address .address-display', { visible: true });

    // 2. Verify persistence across full page reload
    await session.page.reload({ waitUntil: 'networkidle0' });
    await session.page.waitForSelector('app-address .address-display', { visible: true });
    const savedAddress = await session.page.evaluate(
      () => document.querySelector('app-address .address-display')?.textContent ?? '',
    );
    expect(savedAddress).toContain('Main Street');
    expect(savedAddress).toContain('Berlin');

    // 3. Edit without saving and attempt navigation — verify CanDeactivate confirmation modal intercepts
    await clickElement(session.page, 'app-address .edit-btn');
    await fillInput(session.page, '#city', 'Munich');
    await clickElement(session.page, 'nav.menu-bar a[href="/dashboard"]');

    await session.page.waitForSelector('app-address app-delete-confirmation-modal .modal-overlay', {
      visible: true,
    });
    expect(new URL(session.page.url()).pathname).toBe('/dashboard/settings');

    // Confirm leaving without saving
    await clickElement(session.page, 'app-address app-delete-confirmation-modal .btn-danger');
    await session.page.waitForFunction(() => window.location.pathname === '/dashboard');

    assertZeroErrors(session.errors);
  });
});
