import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertNoRawTranslationKeys,
  assertZeroErrors,
  clearBrowserStorage,
  clickElement,
  createE2ESession,
  ensureDetailedRecordsExpanded,
  fillInput,
  gotoPath,
  selectTodayInConsumptionDatePicker,
} from './helpers/e2e-browser.mjs';

async function dismissSuccessModalIfVisible(page) {
  try {
    await page.waitForSelector('app-success-modal .btn-primary', { visible: true, timeout: 1500 });
    await clickElement(page, 'app-success-modal .btn-primary');
    await page.waitForSelector('app-success-modal .modal-overlay', { hidden: true, timeout: 5000 });
  } catch {
    // Success modal is optional for trackers that save inline without a dialog
  }
}

describe('E2E: Utility Trackers CRUD & Modals (/dashboard/water, /dashboard/heating, /dashboard/electricity)', () => {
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
  });

  it('should support full CRUD, meters modal, cold-only toggle, and demo wizard on /dashboard/water', async () => {
    await gotoPath(session.page, session.baseUrl, '/dashboard/water', {
      waitFor: 'app-consumption-input',
    });
    await assertNoRawTranslationKeys(session.page);

    // 1. Open and close Demo Wizard — verify bespoke BrandIcon SVG badge (no emojis) and centered arrow alignment
    await clickElement(session.page, '.demo-tour-btn');
    await session.page.waitForSelector('app-demo-wizard .demo-wizard', { visible: true });
    const hasBrandSvg = await session.page.evaluate(
      () => !!document.querySelector('app-demo-wizard .wizard-icon-badge svg.brand-svg'),
    );
    expect(hasBrandSvg).toBe(true);
    const wizardArrowDeltaY = await session.page.evaluate(() => {
      const btn = document.querySelector('app-demo-wizard .wizard-btn-primary');
      const svg = btn?.querySelector('lucide-icon svg');
      if (!btn || !svg) return Infinity;
      const b = btn.getBoundingClientRect();
      const s = svg.getBoundingClientRect();
      return Math.abs(s.top + s.height / 2 - (b.top + b.height / 2));
    });
    expect(wizardArrowDeltaY).toBeLessThanOrEqual(0.5);
    await clickElement(session.page, 'app-demo-wizard .close-btn');
    await session.page.waitForSelector('app-demo-wizard .demo-wizard', { hidden: true });

    // 2. Open Water Meters modal, add a preset meter, and save
    await clickElement(session.page, '.meters-settings-btn');
    await session.page.waitForSelector('app-water-meters-modal .water-meters-modal', {
      visible: true,
    });
    await clickElement(session.page, 'app-water-meters-modal .preset-chip');
    await clickElement(session.page, 'app-water-meters-modal .btn-primary');
    await session.page.waitForSelector('app-water-meters-modal .water-meters-modal', {
      hidden: true,
    });

    // 3. Create a water consumption record (date picker + kitchen & bathroom meters)
    await selectTodayInConsumptionDatePicker(session.page);
    await fillInput(session.page, '#kitchenWarm', '120');
    await clickElement(session.page, 'app-number-input:has(#kitchenWarm) .stepper-btn--increment');
    const steppedUp = await session.page.evaluate(
      () => document.querySelector('#kitchenWarm')?.value,
    );
    expect(steppedUp).toBe('121');
    await clickElement(session.page, 'app-number-input:has(#kitchenWarm) .stepper-btn--decrement');
    const steppedBack = await session.page.evaluate(
      () => document.querySelector('#kitchenWarm')?.value,
    );
    expect(steppedBack).toBe('120');
    await fillInput(session.page, '#kitchenCold', '250');
    await fillInput(session.page, '#bathroomWarm', '180');
    await fillInput(session.page, '#bathroomCold', '310');
    await clickElement(session.page, 'app-consumption-input .save-btn');
    await dismissSuccessModalIfVisible(session.page);

    // 4. Verify record appears in detailed records list (expand if collapsed by default)
    await ensureDetailedRecordsExpanded(session.page);
    await session.page.waitForSelector('app-detailed-records .history-list li', { visible: true });
    const recordCount = await session.page.evaluate(
      () => document.querySelectorAll('app-detailed-records .history-list li').length,
    );
    expect(recordCount).toBe(1);

    // 5. Edit the record
    await clickElement(session.page, 'app-detailed-records .history-list li .edit-btn');
    await fillInput(session.page, '#kitchenCold', '275');
    await clickElement(session.page, 'app-consumption-input .save-btn');
    await dismissSuccessModalIfVisible(session.page);

    const updatedText = await session.page.evaluate(
      () => document.querySelector('app-detailed-records .history-list li')?.textContent ?? '',
    );
    expect(updatedText).toContain('275');

    // 6. Toggle Cold-Water-Only mode on and back off
    await clickElement(session.page, 'app-consumption-input .settings-btn');
    const warmHidden = await session.page.evaluate(() => !document.querySelector('#kitchenWarm'));
    expect(warmHidden).toBe(true);
    await clickElement(session.page, 'app-consumption-input .settings-btn');
    await session.page.waitForSelector('#kitchenWarm', { visible: true });

    // 7. Delete the record via confirmation modal
    await clickElement(session.page, 'app-detailed-records .history-list li .remove-btn');
    await session.page.waitForSelector('app-delete-confirmation-modal .modal-overlay', {
      visible: true,
    });
    await clickElement(session.page, 'app-delete-confirmation-modal .btn-danger');
    await session.page.waitForSelector('app-detailed-records .no-records-message', {
      visible: true,
    });

    assertZeroErrors(session.errors);
  });

  it('should support rooms modal, help modal, and full record CRUD on /dashboard/heating', async () => {
    await gotoPath(session.page, session.baseUrl, '/dashboard/heating', {
      waitFor: 'app-consumption-input',
    });
    await assertNoRawTranslationKeys(session.page);

    // 1. Open Heating Rooms modal, inspect Help modal with SVG badge, and add a room
    await clickElement(session.page, 'app-consumption-input .settings-btn');
    await session.page.waitForSelector('app-heating-rooms-modal .modal-overlay', { visible: true });

    await clickElement(session.page, 'app-heating-rooms-modal .help-btn');
    await session.page.waitForSelector('app-help-modal .step-icon-badge', { visible: true });
    await clickElement(session.page, 'app-help-modal .close-btn');
    await session.page.waitForSelector('app-help-modal .help-modal', { hidden: true });

    await clickElement(session.page, 'app-heating-rooms-modal .add-room-btn');
    await clickElement(session.page, 'app-heating-rooms-modal .btn-primary');
    await session.page.waitForSelector('app-heating-rooms-modal .modal-overlay', { hidden: true });

    // 2. Select date, fill all room inputs, and save a heating record
    await selectTodayInConsumptionDatePicker(session.page);
    const roomInputIds = await session.page.evaluate(() =>
      Array.from(document.querySelectorAll('app-consumption-input input[type="number"]')).map(
        (el) => el.id,
      ),
    );
    expect(roomInputIds.length).toBeGreaterThan(0);

    for (let i = 0; i < roomInputIds.length; i++) {
      await fillInput(session.page, `#${roomInputIds[i]}`, String(100 + i * 25));
    }

    await clickElement(session.page, 'app-consumption-input .save-btn');
    await dismissSuccessModalIfVisible(session.page);

    // 3. Verify record rendered, edit it, and delete it
    await ensureDetailedRecordsExpanded(session.page);
    await session.page.waitForSelector('app-detailed-records .history-list li', { visible: true });

    await clickElement(session.page, 'app-detailed-records .history-list li .edit-btn');
    await fillInput(session.page, `#${roomInputIds[0]}`, '222');
    await clickElement(session.page, 'app-consumption-input .save-btn');
    await dismissSuccessModalIfVisible(session.page);

    const updatedText = await session.page.evaluate(
      () => document.querySelector('app-detailed-records .history-list li')?.textContent ?? '',
    );
    expect(updatedText).toContain('222');

    await clickElement(session.page, 'app-detailed-records .history-list li .remove-btn');
    await session.page.waitForSelector('app-delete-confirmation-modal .modal-overlay', {
      visible: true,
    });
    await clickElement(session.page, 'app-delete-confirmation-modal .btn-danger');
    await session.page.waitForSelector('app-detailed-records .no-records-message', {
      visible: true,
    });

    assertZeroErrors(session.errors);
  });

  it('should support full record CRUD and Smart Text Import modal on /dashboard/electricity', async () => {
    await gotoPath(session.page, session.baseUrl, '/dashboard/electricity', {
      waitFor: 'app-consumption-input',
    });
    await assertNoRawTranslationKeys(session.page);

    // 1. Add an electricity record
    await selectTodayInConsumptionDatePicker(session.page);
    await fillInput(session.page, '#value', '1540');
    await clickElement(session.page, 'app-consumption-input .save-btn');
    await dismissSuccessModalIfVisible(session.page);

    await ensureDetailedRecordsExpanded(session.page);
    await session.page.waitForSelector('app-detailed-records .history-list li', { visible: true });
    const recordText = await session.page.evaluate(
      () => document.querySelector('app-detailed-records .history-list li')?.textContent ?? '',
    );
    expect(recordText).toContain('1540');

    // 2. Edit the record
    await clickElement(session.page, 'app-detailed-records .history-list li .edit-btn');
    await fillInput(session.page, '#value', '1680');
    await clickElement(session.page, 'app-consumption-input .save-btn');
    await dismissSuccessModalIfVisible(session.page);

    const editedText = await session.page.evaluate(
      () => document.querySelector('app-detailed-records .history-list li')?.textContent ?? '',
    );
    expect(editedText).toContain('1680');

    // 3. Open Import menu -> Smart Text Import modal and close it
    await clickElement(
      session.page,
      'app-record-actions-dropdown .action-dropdown:nth-child(2) .action-dropdown-trigger',
    );
    await session.page.waitForSelector('.action-dropdown-item.smart-item', { visible: true });
    await clickElement(session.page, '.action-dropdown-item.smart-item');
    await session.page.waitForSelector('app-smart-import-modal #smart-import-paste-area', {
      visible: true,
    });
    await clickElement(session.page, 'app-smart-import-modal .close-btn');
    await session.page.waitForSelector('app-smart-import-modal .modal-overlay', { hidden: true });

    // 4. Delete the record
    await clickElement(session.page, 'app-detailed-records .history-list li .remove-btn');
    await session.page.waitForSelector('app-delete-confirmation-modal .modal-overlay', {
      visible: true,
    });
    await clickElement(session.page, 'app-delete-confirmation-modal .btn-danger');
    await session.page.waitForSelector('app-detailed-records .no-records-message', {
      visible: true,
    });

    assertZeroErrors(session.errors);
  });
});
