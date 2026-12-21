import * as chromeLauncher from 'chrome-launcher';
import puppeteer from 'puppeteer-core';
import { startFlow } from 'lighthouse';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { spawn, exec, execSync } from 'child_process';
import { extractFailingAudits } from './generate-lighthouse-summary.js';

let BASE_URL = process.env.TARGET_URL || '';
const IS_HEADLESS = process.env.HEADLESS !== 'false' && !process.argv.includes('--headful');
const OUTPUT_DIR = path.resolve(process.cwd(), '.lighthouseci');

export const THEME_META = {
  light: { label: 'Light', desktopIcon: '💻☀️', mobileIcon: '📱☀️', colorScheme: 'light' },
  sand: { label: 'Sand', desktopIcon: '💻🏜️', mobileIcon: '📱🏜️', colorScheme: 'light' },
  dark: { label: 'Dark', desktopIcon: '💻🌙', mobileIcon: '📱🌙', colorScheme: 'dark' },
};

/**
 * Parses CLI flags controlling platform, theme, and quick mode filters.
 * @param {string[]} [argv]
 */
export function parseFlowArgs(argv = process.argv.slice(2)) {
  const onlyDesktop = argv.includes('--desktop');
  const onlyMobile = argv.includes('--mobile');
  const onlyLight = argv.includes('--light');
  const onlySand = argv.includes('--sand');
  const onlyDark = argv.includes('--dark');
  const isQuick = argv.includes('--quick');

  const hasPlatformFilter = onlyDesktop || onlyMobile;
  const hasThemeFilter = onlyLight || onlySand || onlyDark;

  return {
    onlyDesktop,
    onlyMobile,
    onlyLight,
    onlySand,
    onlyDark,
    isQuick,
    runDesktop: !hasPlatformFilter || onlyDesktop,
    runMobile: !hasPlatformFilter || onlyMobile,
    runLight: !hasThemeFilter || onlyLight,
    runSand: !hasThemeFilter || onlySand,
    runDark: !hasThemeFilter || onlyDark,
  };
}

/**
 * Maps an app theme to a valid CSS prefers-color-scheme value ('light' or 'dark').
 * @param {'light' | 'sand' | 'dark'} theme
 */
export function getColorSchemeForTheme(theme) {
  return (THEME_META[theme] || THEME_META.light).colorScheme;
}

/**
 * Builds the list of platform/theme suites to audit for the parsed CLI flags.
 * @param {ReturnType<typeof parseFlowArgs>} flags
 */
export function buildSuites(flags) {
  const hasAnyFilter =
    flags.onlyDesktop || flags.onlyMobile || flags.onlyLight || flags.onlySand || flags.onlyDark;

  if (flags.isQuick && !hasAnyFilter) {
    // In quick mode without explicit filters, audit Desktop Light and Mobile Dark for fast cross-coverage
    return [
      { isMobile: false, theme: 'light' },
      { isMobile: true, theme: 'dark' },
    ];
  }

  const platforms = [];
  if (flags.runDesktop) platforms.push(false);
  if (flags.runMobile) platforms.push(true);

  const themes = [];
  if (flags.runLight) themes.push('light');
  if (flags.runSand) themes.push('sand');
  if (flags.runDark) themes.push('dark');

  const suites = [];
  for (const isMobile of platforms) {
    for (const theme of themes) {
      suites.push({ isMobile, theme });
    }
  }
  return suites;
}

/**
 * Builds a descriptive Lighthouse flow title for the active CLI flags.
 * @param {ReturnType<typeof parseFlowArgs>} flags
 */
export function buildFlowTitle(flags) {
  const selectedThemes = [
    flags.onlyLight ? 'Light' : '',
    flags.onlySand ? 'Sand' : '',
    flags.onlyDark ? 'Dark' : '',
  ].filter(Boolean);
  const themeSuffix = selectedThemes.length === 1 ? ` ${selectedThemes[0]}` : '';

  if (flags.onlyDesktop && !flags.onlyMobile) {
    return `Home Management - Desktop${themeSuffix} User Flows`;
  }
  if (flags.onlyMobile && !flags.onlyDesktop) {
    return `Home Management - Mobile${themeSuffix} User Flows`;
  }
  if (themeSuffix) {
    return `Home Management -${themeSuffix} User Flows`;
  }
  return 'Home Management - Desktop/Mobile & All Modals Audit';
}

/**
 * Builds the report filename suffix when a single platform + single theme is selected.
 * @param {ReturnType<typeof parseFlowArgs>} flags
 */
export function buildSuiteTag(flags) {
  const platform =
    flags.onlyDesktop && !flags.onlyMobile
      ? 'desktop'
      : flags.onlyMobile && !flags.onlyDesktop
        ? 'mobile'
        : '';

  const selectedThemes = [
    flags.onlyLight ? 'light' : '',
    flags.onlySand ? 'sand' : '',
    flags.onlyDark ? 'dark' : '',
  ].filter(Boolean);
  const theme = selectedThemes.length === 1 ? selectedThemes[0] : '';

  return platform && theme ? `-${platform}-${theme}` : '';
}

/**
 * Detects the human-readable theme label from a Lighthouse flow step name.
 * @param {string} stepName
 */
export function detectStepTheme(stepName) {
  const text = String(stepName || '');
  const lower = text.toLowerCase();
  if (text.includes('🌙') || lower.includes('dark')) return 'Dark';
  if (text.includes('🏜️') || lower.includes('sand')) return 'Sand';
  return 'Light';
}

const DESKTOP_CONFIG = {
  formFactor: 'desktop',
  screenEmulation: {
    mobile: false,
    width: 1280,
    height: 900,
    deviceScaleFactor: 1,
    disabled: false,
  },
};

const MOBILE_CONFIG = {
  formFactor: 'mobile',
  screenEmulation: {
    mobile: true,
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    disabled: false,
  },
};

/**
 * Load demo datasets from public/demo/
 */
function loadDemoFiles() {
  const demoDir = path.resolve(process.cwd(), 'public/demo');
  const read = (file) => {
    try {
      return fs.readFileSync(path.join(demoDir, file), 'utf8');
    } catch {
      return '[]';
    }
  };

  return {
    water: read('water-consumption.json'),
    heating: read('heating-consumption.json'),
    heatingSettings: read('heating-settings.json'),
    electricity: read('electricity-consumption.json'),
    family: read('family.json'),
    address: read('address.json'),
    excel: read('excel-settings.json'),
  };
}

/**
 * Injects complete demo datasets into localStorage and marks demo mode active
 */
async function setupDemoMode(page, demoData) {
  await page.evaluate((data) => {
    localStorage.setItem('hm_water_consumption_records', data.water);
    localStorage.setItem('hm_heating_consumption_records', data.heating);
    localStorage.setItem('hm_heating_room_configuration', data.heatingSettings);
    localStorage.setItem('hm_electricity_consumption_records', data.electricity);
    localStorage.setItem('hm_household_members', data.family);
    localStorage.setItem('hm_household_address', data.address);
    localStorage.setItem('hm_excel_settings', data.excel);

    localStorage.setItem('hm_water_chart_view', JSON.stringify('detailed'));
    localStorage.setItem('hm_water_display_mode', JSON.stringify('incremental'));
    localStorage.setItem('hm_heating_chart_view', JSON.stringify('by-room'));
    localStorage.setItem('hm_heating_display_mode', JSON.stringify('incremental'));
    localStorage.setItem('hm_electricity_chart_view', JSON.stringify('detailed'));
    localStorage.setItem('hm_electricity_display_mode', JSON.stringify('incremental'));

    localStorage.setItem('hm_electricity_chart_average_visible', 'true');
    localStorage.setItem('hm_heating_chart_average_visible', 'false');
    localStorage.setItem('hm_water_chart_average_visible', 'true');

    localStorage.setItem('hm_demo_mode_is_active', 'true');
  }, demoData);
}

/**
 * Set theme in localStorage, document element attribute, and prefers-color-scheme
 */
async function applyTheme(page, theme) {
  await page.evaluate((t) => {
    localStorage.setItem('hm_theme', t);
    document.documentElement.setAttribute('data-theme', t);
  }, theme);
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: getColorSchemeForTheme(theme) },
  ]);
  await new Promise((resolve) => setTimeout(resolve, 300));
}

/**
 * Switch Puppeteer viewport between desktop and mobile
 */
async function setDeviceViewport(page, isMobile) {
  if (isMobile) {
    await page.setViewport({
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
  } else {
    await page.setViewport({
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
    });
  }
  await new Promise((resolve) => setTimeout(resolve, 300));
}

/**
 * Helper to audit a page view
 */
async function auditPage(flow, page, { url, name, isMobile = false }) {
  console.log(`   📸 Auditing Page: ${name}...`);
  if (url) {
    await page.goto(url, { waitUntil: 'networkidle0' });
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  const settingsOverrides = isMobile ? MOBILE_CONFIG : DESKTOP_CONFIG;

  await flow.snapshot({
    name,
    stepName: name,
    configContext: { settingsOverrides },
  });
}

/**
 * Helper to audit an interactive modal:
 * 1. Executes trigger or openAction via DOM evaluate to avoid fixed-header interception
 * 2. Waits for modal visibility
 * 3. Runs optional beforeSnapshot hook (e.g. expand dropdown)
 * 4. Captures Lighthouse flow snapshot
 * 5. Closes modal safely via close selector or Escape key
 */
async function auditModal(
  flow,
  page,
  {
    name,
    isMobile = false,
    openAction,
    triggerSelector,
    modalSelector,
    closeSelector,
    beforeSnapshot = null,
  },
) {
  console.log(`   👉 Auditing Modal: ${name}...`);
  try {
    if (typeof openAction === 'function') {
      await openAction(page);
    } else if (triggerSelector) {
      await page.waitForSelector(triggerSelector, { visible: true, timeout: 6000 });
      await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (el) {
          el.scrollIntoView({ block: 'center', inline: 'center' });
          el.click();
        }
      }, triggerSelector);
    }

    await page.waitForSelector(modalSelector, { visible: true, timeout: 6000 });
    await new Promise((resolve) => setTimeout(resolve, 350));

    if (beforeSnapshot) {
      await beforeSnapshot(page);
    }

    const settingsOverrides = isMobile ? MOBILE_CONFIG : DESKTOP_CONFIG;

    await flow.snapshot({
      name,
      stepName: name,
      configContext: { settingsOverrides },
    });

    // Close modal safely
    let closed = false;
    if (closeSelector) {
      const hasClose = await page.evaluate((sel) => !!document.querySelector(sel), closeSelector);
      if (hasClose) {
        await page.evaluate((sel) => {
          const el = document.querySelector(sel);
          if (el) el.click();
        }, closeSelector);
        closed = true;
      }
    }
    if (!closed) {
      await page.keyboard.press('Escape');
    }

    try {
      await page.waitForSelector(modalSelector, { hidden: true, timeout: 3500 });
    } catch {
      await page.keyboard.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
    console.log(`   ✅ Completed: ${name}`);
  } catch (error) {
    console.warn(`   ⚠️ Warning: Could not complete modal step "${name}":`, error.message);
    await page.keyboard.press('Escape');
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

/**
 * Reusable suite covering all primary pages and all 10 interactive modals
 */
async function auditMotivationNotifications(flow, page, { name, isMobile = false, demoData }) {
  console.log(`   👉 Auditing Notification Dropdown & Motivation Alerts: ${name}...`);
  try {
    await page.evaluate(() => {
      const dayMs = 24 * 60 * 60 * 1000;
      const d21 = new Date(Date.now() - 21 * dayMs).toISOString();
      const d11 = new Date(Date.now() - 11 * dayMs).toISOString();
      const d1 = new Date(Date.now() - 1 * dayMs).toISOString();

      localStorage.removeItem('hm_demo_mode_is_active');
      localStorage.removeItem('hm_dismissed_notifications');

      localStorage.setItem(
        'hm_water_consumption_records',
        JSON.stringify([
          { date: d21, kitchenWarm: 0, kitchenCold: 0, bathroomWarm: 0, bathroomCold: 0 },
          { date: d11, kitchenWarm: 0, kitchenCold: 0, bathroomWarm: 300, bathroomCold: 700 },
          { date: d1, kitchenWarm: 0, kitchenCold: 0, bathroomWarm: 500, bathroomCold: 1250 },
        ]),
      );
      localStorage.setItem(
        'hm_heating_consumption_records',
        JSON.stringify([
          { date: d21, rooms: { room_1: 100 } },
          { date: d11, rooms: { room_1: 200 } },
          { date: d1, rooms: { room_1: 300 } },
        ]),
      );
      localStorage.setItem(
        'hm_electricity_consumption_records',
        JSON.stringify([
          { date: d21, value: 1000 },
          { date: d11, value: 1100 },
          { date: d1, value: 1235 },
        ]),
      );
    });

    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.motivation-status', { visible: true, timeout: 6000 });
    await page.waitForSelector('.notification-bell.has-notifications', {
      visible: true,
      timeout: 6000,
    });

    await page.evaluate(() => {
      const refreshBtn = document.querySelector('.motivation-refresh-btn');
      if (refreshBtn) refreshBtn.click();
      const bellBtn = document.querySelector('.notification-bell');
      if (bellBtn) bellBtn.click();
    });

    await page.waitForSelector('.notification-panel', { visible: true, timeout: 6000 });
    await new Promise((resolve) => setTimeout(resolve, 350));

    const settingsOverrides = isMobile ? MOBILE_CONFIG : DESKTOP_CONFIG;
    await flow.snapshot({
      name,
      stepName: name,
      configContext: { settingsOverrides },
    });

    await page.evaluate(() => {
      const dismissBtn = document.querySelector('.notification-panel .dismiss-btn');
      if (dismissBtn) dismissBtn.click();
      const closeBtn = document.querySelector('.notification-panel .close-btn');
      if (closeBtn) closeBtn.click();
    });
    console.log(`   ✅ Completed: ${name}`);
  } catch (error) {
    console.warn(`   ⚠️ Warning: Could not complete motivation step "${name}":`, error.message);
  } finally {
    await setupDemoMode(page, demoData);
  }
}

async function auditSuite(
  flow,
  page,
  { isMobile, theme, suiteNum, totalSuites, isQuick, demoData },
) {
  const platformName = isMobile ? 'Mobile' : 'Desktop';
  const themeMeta = THEME_META[theme] || THEME_META.light;
  const themeName = themeMeta.label;
  const icon = isMobile ? themeMeta.mobileIcon : themeMeta.desktopIcon;

  console.log(
    `\n${icon} [${suiteNum}/${totalSuites}] Auditing ${platformName} - ${themeName} Theme & All Modals...`,
  );

  await setDeviceViewport(page, isMobile);
  await applyTheme(page, theme);

  // 1. Landing Page (included on Light theme or full mode)
  if (theme === 'light' || !isQuick) {
    await auditPage(flow, page, {
      url: `${BASE_URL}/`,
      name: `${icon} Landing Page (${platformName} ${themeName})`,
      isMobile,
    });
  }

  // 2. Dashboard Page (with initial header notification badge & motivation banners)
  await page.evaluate(() => localStorage.removeItem('hm_dismissed_notifications'));
  await auditPage(flow, page, {
    url: `${BASE_URL}/dashboard`,
    name: `${icon} Dashboard Page (${platformName} ${themeName})`,
    isMobile,
  });

  // 3. Modal 1: Contact Modal with Email Dropup open
  await auditModal(flow, page, {
    triggerSelector: '.contact-btn',
    modalSelector: 'app-contact-modal .modal-overlay',
    closeSelector: 'app-contact-modal .close-btn',
    name: `${icon} Contact Modal & Dropup (${platformName} ${themeName})`,
    isMobile,
    beforeSnapshot: async (p) => {
      await p.evaluate(() => {
        const sel =
          document.querySelector('app-contact-modal .select-trigger') ||
          document.querySelector('.custom-select');
        if (sel) sel.click();
      });
      try {
        await p.waitForSelector('#contact-category-dropdown', { visible: true, timeout: 3000 });
      } catch {
        await new Promise((r) => setTimeout(r, 300));
      }
    },
  });

  // 4. Modal 2: Support Modal
  await auditModal(flow, page, {
    triggerSelector: '.donate-link',
    modalSelector: 'app-support-modal .modal-overlay',
    closeSelector: 'app-support-modal .close-btn',
    name: `${icon} Support Modal (${platformName} ${themeName})`,
    isMobile,
  });

  // 5. Water Tracker Page
  await auditPage(flow, page, {
    url: `${BASE_URL}/dashboard/water`,
    name: `${icon} Water Tracker Page (${platformName} ${themeName})`,
    isMobile,
  });

  // 6. Modal 3: Meter Reader Modal
  await auditModal(flow, page, {
    triggerSelector: '.camera-btn',
    modalSelector: 'app-meter-reader-modal .modal-overlay',
    closeSelector: 'app-meter-reader-modal .close-btn',
    name: `${icon} Meter Reader Modal (${platformName} ${themeName})`,
    isMobile,
  });

  // 7. Modal 4: Consumption Help Modal
  await auditModal(flow, page, {
    triggerSelector: 'app-consumption-input .help-btn:not(.camera-btn)',
    modalSelector: 'app-help-modal .modal-overlay',
    closeSelector: 'app-help-modal .close-btn',
    name: `${icon} Consumption Help Modal (${platformName} ${themeName})`,
    isMobile,
  });

  // 8. Modal 5: Demo Tour Modal
  if (!isQuick || theme === 'light') {
    await auditModal(flow, page, {
      triggerSelector: '.demo-tour-btn',
      modalSelector: '.tour-tooltip',
      closeSelector: '.tooltip-close',
      name: `${icon} Demo Tour Modal (${platformName} ${themeName})`,
      isMobile,
    });
  }

  // 9. Heating Tracker Page
  await auditPage(flow, page, {
    url: `${BASE_URL}/dashboard/heating`,
    name: `${icon} Heating Tracker Page (${platformName} ${themeName})`,
    isMobile,
  });

  // 10. Modal 6: Heating Rooms Modal
  await auditModal(flow, page, {
    triggerSelector: '.settings-btn',
    modalSelector: 'app-heating-rooms-modal .modal-overlay',
    closeSelector: 'app-heating-rooms-modal .close-btn',
    name: `${icon} Heating Rooms Modal (${platformName} ${themeName})`,
    isMobile,
  });

  // 11. Electricity Tracker Page
  await auditPage(flow, page, {
    url: `${BASE_URL}/dashboard/electricity`,
    name: `${icon} Electricity Tracker Page (${platformName} ${themeName})`,
    isMobile,
  });

  // 12. Modal 7: Electricity Smart Import Modal
  await auditModal(flow, page, {
    openAction: async (p) => {
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await p.waitForSelector('app-detailed-records', { timeout: 5000 });
      await p.evaluate(() => {
        const trigger = document.querySelector('button[aria-label="Import menu"]');
        if (trigger) trigger.click();
      });
      await new Promise((r) => setTimeout(r, 250));
      await p.evaluate(() => {
        const item = document.querySelector('.action-dropdown-item.smart-item');
        if (item) item.click();
      });
    },
    modalSelector: 'app-smart-import-modal .modal-overlay',
    closeSelector: 'app-smart-import-modal .close-btn',
    name: `${icon} Smart Text Import Modal (${platformName} ${themeName})`,
    isMobile,
  });

  // 13. Settings Page
  await auditPage(flow, page, {
    url: `${BASE_URL}/dashboard/settings`,
    name: `${icon} Settings Page (${platformName} ${themeName})`,
    isMobile,
  });

  // 14. Modal 8: Family Add Member Modal
  await auditModal(flow, page, {
    triggerSelector: 'app-family .button-group .add-btn',
    modalSelector: 'app-family .add-member-modal-overlay',
    closeSelector: 'app-family .add-member-modal-overlay .close-btn',
    name: `${icon} Family Add Member Modal (${platformName} ${themeName})`,
    isMobile,
  });

  // 15. Modal 9: Family Edit Member Modal
  if (!isQuick || theme === 'light') {
    await auditModal(flow, page, {
      triggerSelector: 'app-family .action-icon-btn.edit-btn, app-family .edit-btn',
      modalSelector: 'app-family .member-modal-content',
      closeSelector: 'app-family .close-btn',
      name: `${icon} Family Edit Member Modal (${platformName} ${themeName})`,
      isMobile,
    });
  }

  // 16. Modal 10: Family Delete Confirmation Modal
  await auditModal(flow, page, {
    triggerSelector: 'app-family .remove-btn',
    modalSelector: 'app-family app-delete-confirmation-modal .modal-overlay',
    closeSelector: 'app-family app-delete-confirmation-modal .btn-secondary',
    name: `${icon} Delete Confirmation Modal (${platformName} ${themeName})`,
    isMobile,
  });

  // 17. Modal 11: Notification Bell Dropdown & All 3 Motivation States (Saving, Stable, Spike)
  await auditMotivationNotifications(flow, page, {
    name: `${icon} Notification Panel & Motivation Alerts (${platformName} ${themeName})`,
    isMobile,
    demoData,
  });

  // 18. 404 Not Found Page (Aerial Landscape in Day/Night Theme)
  await auditPage(flow, page, {
    url: `${BASE_URL}/not-found`,
    name: `${icon} 404 Not Found Page (${platformName} ${themeName})`,
    isMobile,
  });
}

/**
 * Checks if a target URL is actively responding to HTTP requests
 */
async function isServerReachable(url, timeoutMs = 1500) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    return res.status < 500;
  } catch {
    return false;
  }
}

/**
 * Polls a URL until it becomes available or reaches max timeout
 */
async function waitForServer(url, maxTimeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < maxTimeoutMs) {
    if (await isServerReachable(url)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

/**
 * Stops a child process cleanly across Windows and Unix platforms
 */
async function stopProcess(child) {
  if (!child || child.killed) return;
  try {
    if (process.platform === 'win32' && child.pid) {
      await new Promise((resolve) => {
        exec(`taskkill /pid ${child.pid} /T /F`, () => resolve());
      });
    } else {
      child.kill('SIGTERM');
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (!child.killed) {
        child.kill('SIGKILL');
      }
    }
  } catch {
    try {
      child.kill();
    } catch {
      // Ignore cleanup error
    }
  }
}

/**
 * Discovers an active web server or automatically spawns the Firebase Hosting emulation
 * (scripts/serve-hosting.js), which serves the build exactly like production does
 */
async function resolveServer() {
  if (process.env.TARGET_URL) {
    const targetUrl = process.env.TARGET_URL;
    console.log(`🔍 Checking specified TARGET_URL: ${targetUrl}...`);
    const ready = await waitForServer(targetUrl, 10000);
    if (!ready) {
      throw new Error(`Target server at ${targetUrl} did not respond within 10 seconds.`);
    }
    return { url: targetUrl, process: null };
  }

  // 1. Check if Angular development server is already active on port 4200
  if (await isServerReachable('http://localhost:4200')) {
    console.log('📡 Connected to active development server at http://localhost:4200\n');
    return { url: 'http://localhost:4200', process: null };
  }

  // 2. Check if a production server (hosting emulation) is already active on port 4000
  if (await isServerReachable('http://localhost:4000')) {
    console.log('📡 Connected to active server at http://localhost:4000\n');
    return { url: 'http://localhost:4000', process: null };
  }

  // 3. Neither server is active: automatically launch the Firebase Hosting emulation
  const buildIndexPath = path.resolve(process.cwd(), 'dist/home-management/browser/index.csr.html');
  if (!fs.existsSync(buildIndexPath)) {
    console.log('📦 Production build not found. Building application (npm run build)...');
    execSync('npm run build', { stdio: 'inherit' });
  }

  console.log('🚀 Spawning Firebase Hosting emulation on port 4000...');
  const serverPath = path.resolve(process.cwd(), 'scripts/serve-hosting.js');
  const serverProc = spawn(process.execPath, [serverPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PORT: '4000',
    },
  });

  serverProc.stdout?.on('data', () => {});

  let serverErrOutput = '';
  serverProc.stderr?.on('data', (chunk) => {
    serverErrOutput += chunk.toString();
  });

  const isReady = await waitForServer('http://localhost:4000', 30000);
  if (!isReady) {
    await stopProcess(serverProc);
    throw new Error(
      `Failed to start Firebase Hosting emulation on http://localhost:4000.\n${serverErrOutput}`,
    );
  }

  console.log('✅ Firebase Hosting emulation ready on http://localhost:4000\n');
  return { url: 'http://localhost:4000', process: serverProc };
}

async function runAudit() {
  let serverProcess = null;
  let chrome;
  let browser;

  const handleTermination = async () => {
    if (serverProcess) {
      console.log('\n🛑 Stopping background server...');
      await stopProcess(serverProcess);
      serverProcess = null;
    }
    process.exit(1);
  };
  process.once('SIGINT', handleTermination);
  process.once('SIGTERM', handleTermination);

  try {
    const flags = parseFlowArgs();
    const serverInfo = await resolveServer();
    BASE_URL = serverInfo.url;
    serverProcess = serverInfo.process;

    console.log('================================================================');
    console.log('🚀 Starting Lighthouse Flow: Desktop & Mobile, Themes & Modals');
    console.log('================================================================');
    console.log(`🌐 Base URL:        ${BASE_URL}`);
    console.log(`🕶️ Headless:        ${IS_HEADLESS ? 'Yes' : 'No (Visible Browser)'}`);
    console.log(`💻 Desktop:         ${flags.runDesktop ? 'Enabled' : 'Skipped'}`);
    console.log(`📱 Mobile:          ${flags.runMobile ? 'Enabled' : 'Skipped'}`);
    console.log(`☀️ Light Theme:     ${flags.runLight ? 'Enabled' : 'Skipped'}`);
    console.log(`🏜️ Sand Theme:      ${flags.runSand ? 'Enabled' : 'Skipped'}`);
    console.log(`🌙 Dark Theme:      ${flags.runDark ? 'Enabled' : 'Skipped'}`);
    console.log(`⚡ Quick Mode:      ${flags.isQuick ? 'Yes' : 'No'}\n`);

    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    const chromeFlags = [
      IS_HEADLESS ? '--headless=new' : '',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--window-size=1366,960',
    ].filter(Boolean);
    chrome = await chromeLauncher.launch({ chromeFlags });
    const versionResp = await fetch(`http://127.0.0.1:${chrome.port}/json/version`);
    const versionData = await versionResp.json();

    browser = await puppeteer.connect({
      browserWSEndpoint: versionData.webSocketDebuggerUrl,
      defaultViewport: { width: 1280, height: 900 },
    });

    const page = await browser.newPage();

    // 1. Initialize Demo Mode in localStorage
    console.log('📦 Loading Demo Data...');
    const demoData = loadDemoFiles();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await setupDemoMode(page, demoData);
    console.log('✅ Demo Mode activated with complete records, settings, and family.\n');

    const flowTitle = buildFlowTitle(flags);
    const initialConfig = flags.onlyMobile && !flags.onlyDesktop ? MOBILE_CONFIG : DESKTOP_CONFIG;

    const flow = await startFlow(page, {
      name: flowTitle,
      config: {
        extends: 'lighthouse:default',
        settings: {
          onlyCategories: ['accessibility', 'best-practices', 'seo'],
          ...initialConfig,
        },
      },
    });

    // Build list of suites to run
    const suites = buildSuites(flags);

    for (let i = 0; i < suites.length; i++) {
      const suite = suites[i];
      await auditSuite(flow, page, {
        isMobile: suite.isMobile,
        theme: suite.theme,
        suiteNum: i + 1,
        totalSuites: suites.length,
        isQuick: flags.isQuick,
        demoData,
      });
    }

    // =================================================================
    // 📊 GENERATE REPORT
    // =================================================================
    console.log('\n📝 Compiling Comprehensive Lighthouse User Flow Report...');
    const reportHtml = await flow.generateReport();
    const reportPath = path.join(OUTPUT_DIR, 'lighthouse-userflow-report.html');
    fs.writeFileSync(reportPath, reportHtml, 'utf8');

    const suiteTag = buildSuiteTag(flags);

    if (suiteTag) {
      fs.writeFileSync(
        path.join(OUTPUT_DIR, `lighthouse-userflow${suiteTag}-report.html`),
        reportHtml,
        'utf8',
      );
    }

    const flowResult = await flow.createFlowResult();
    const summary = flowResult.steps.map((step) => {
      const isMob = step.name.includes('📱') || step.name.toLowerCase().includes('mobile');
      const a11yScore = step.lhr.categories?.accessibility
        ? Math.round(step.lhr.categories.accessibility.score * 100)
        : 'N/A';
      const bpScore = step.lhr.categories?.['best-practices']
        ? Math.round(step.lhr.categories['best-practices'].score * 100)
        : 'N/A';
      const seoScore = step.lhr.categories?.seo
        ? Math.round(step.lhr.categories.seo.score * 100)
        : 'N/A';

      const issues = extractFailingAudits(step.lhr);

      return {
        Step: step.name,
        Platform: isMob ? 'Mobile' : 'Desktop',
        Theme: detectStepTheme(step.name),
        Accessibility: a11yScore,
        'Best Practices': bpScore,
        SEO: seoScore,
        Issues: issues.length > 0 ? `${issues.length} issue(s)` : '0',
        details: issues,
      };
    });

    const summaryPath = path.join(OUTPUT_DIR, 'lighthouse-userflow-summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    if (suiteTag) {
      fs.writeFileSync(
        path.join(OUTPUT_DIR, `lighthouse-userflow${suiteTag}-summary.json`),
        JSON.stringify(summary, null, 2),
        'utf8',
      );
    }

    console.log('\n================================================================');
    console.log('🎉 AUDIT COMPLETE!');
    console.log('================================================================');
    console.log(`📄 Full HTML Report:  file://${reportPath}`);
    console.log(`📊 Summary JSON:      file://${summaryPath}`);
    console.log('================================================================\n');

    // Display clean table in console without dumping raw details objects
    const tableData = summary.map(({ details, ...row }) => row);
    console.table(tableData);

    const stepsWithIssues = summary.filter((s) => s.details && s.details.length > 0);
    if (stepsWithIssues.length > 0) {
      console.log('\n================================================================');
      console.log('⚠️  LIGHTHOUSE FLOW AUDIT ISSUES DETECTED (< 100%)');
      console.log('================================================================');
      for (const s of stepsWithIssues) {
        console.log(`\n👉 Step: ${s.Step} [${s.Platform} | ${s.Theme}]`);
        for (const issue of s.details) {
          const weightLabel = issue.weight > 0 ? `Weight: ${issue.weight}` : 'Informational';
          console.log(
            `   ❌ [${issue.category} (${issue.categoryScore}%)] ${issue.title} (${issue.id}) - ${weightLabel}`,
          );
          if (issue.explanation) console.log(`      Explanation: ${issue.explanation}`);
          if (issue.errorMessage) console.log(`      Error:       ${issue.errorMessage}`);
          if (issue.elements && issue.elements.length > 0) {
            console.log(`      Problem Element(s) & Locations:`);
            issue.elements.forEach((el, idx) => {
              if (el.selector) console.log(`        [${idx + 1}] Selector: ${el.selector}`);
              if (el.snippet) console.log(`            Snippet:  ${el.snippet}`);
              if (el.explanation) console.log(`            Why failed: ${el.explanation}`);
              if (el.source) console.log(`            Source:   ${el.source}`);
            });
            if (issue.totalElements > issue.elements.length) {
              console.log(
                `        ... and ${issue.totalElements - issue.elements.length} more element(s)`,
              );
            }
          }
        }
      }
      console.log('================================================================\n');
    } else {
      console.log('✨ All user journey steps achieved 100% across all audited categories!\n');
    }
  } catch (err) {
    console.error('❌ Audit encountered an error:', err);
    process.exitCode = 1;
  } finally {
    process.removeListener('SIGINT', handleTermination);
    process.removeListener('SIGTERM', handleTermination);

    if (browser) {
      try {
        await browser.close();
      } catch {
        // Ignore close error
      }
    }
    if (chrome) {
      try {
        await chrome.kill();
      } catch {
        // Ignore kill error
      }
    }
    if (serverProcess) {
      console.log('🛑 Stopping background server...');
      await stopProcess(serverProcess);
    }
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runAudit().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}
