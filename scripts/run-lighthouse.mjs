/**
 * Direct Lighthouse preset audit runner (mobile & desktop).
 * Replaces `@lhci/cli` (~323 packages) using `lighthouse` directly alongside
 * our built-in Firebase Hosting emulator (`scripts/serve-hosting.js`), while
 * emitting the exact `.lighthouseci/<preset>/manifest.json` + HTML/JSON report
 * layout consumed by `scripts/generate-lighthouse-summary.js`.
 *
 * Usage:
 *   node scripts/run-lighthouse.mjs --preset=mobile --output-dir=./.lighthouseci/mobile
 *   node scripts/run-lighthouse.mjs --preset=desktop --output-dir=./.lighthouseci/desktop
 */
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

const DESKTOP_SETTINGS = {
  formFactor: 'desktop',
  throttling: {
    rttMs: 40,
    throughputKbps: 10 * 1024,
    cpuSlowdownMultiplier: 1,
    requestLatencyMs: 0,
    downloadThroughputKbps: 0,
    uploadThroughputKbps: 0,
  },
  screenEmulation: {
    mobile: false,
    width: 1350,
    height: 940,
    deviceScaleFactor: 1,
    disabled: false,
  },
  emulatedUserAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
};

/**
 * Parses CLI flags for preset and output directory.
 * @param {string[]} argv
 * @returns {{ preset: 'mobile' | 'desktop', outputDir: string }}
 */
export function parseRunnerArgs(argv) {
  let preset = 'mobile';
  let outputDir = '';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--preset' && argv[i + 1]) {
      preset = argv[++i] === 'desktop' ? 'desktop' : 'mobile';
    } else if (arg.startsWith('--preset=')) {
      preset = arg.slice('--preset='.length) === 'desktop' ? 'desktop' : 'mobile';
    } else if ((arg === '--output-dir' || arg === '--upload.outputDir') && argv[i + 1]) {
      outputDir = argv[++i];
    } else if (arg.startsWith('--output-dir=')) {
      outputDir = arg.slice('--output-dir='.length);
    } else if (arg.startsWith('--upload.outputDir=')) {
      outputDir = arg.slice('--upload.outputDir='.length);
    }
  }

  return {
    preset,
    outputDir: outputDir || `./.lighthouseci/${preset}`,
  };
}

/**
 * Builds the Lighthouse configuration object for the requested preset.
 * @param {'mobile' | 'desktop'} preset
 */
export function buildLighthouseConfig(preset) {
  return {
    extends: 'lighthouse:default',
    ...(preset === 'desktop' ? { settings: DESKTOP_SETTINGS } : {}),
  };
}

/**
 * Builds an LHCI-compatible manifest entry from a Lighthouse result.
 */
export function buildManifestEntry({ url, lhr, jsonPath, htmlPath }) {
  const categories = lhr?.categories || {};
  return {
    url,
    isRepresentativeRun: true,
    htmlPath,
    jsonPath,
    summary: {
      performance: categories.performance?.score ?? null,
      accessibility: categories.accessibility?.score ?? null,
      'best-practices': categories['best-practices']?.score ?? null,
      seo: categories.seo?.score ?? null,
    },
  };
}

/**
 * Splits a chromeFlags string or array into an array of CLI flags.
 * @param {string | string[] | undefined} chromeFlags
 * @returns {string[]}
 */
export function normalizeChromeFlags(chromeFlags) {
  if (Array.isArray(chromeFlags)) return chromeFlags.filter(Boolean);
  if (typeof chromeFlags === 'string') return chromeFlags.split(/\s+/).filter(Boolean);
  return ['--no-sandbox', '--headless=new', '--disable-gpu', '--disable-dev-shm-usage'];
}

async function runPuppeteerSetup(chromePort, setupScriptPath, url) {
  const absScript = path.resolve(process.cwd(), setupScriptPath);
  if (!fs.existsSync(absScript)) return;

  const setupFn = require(absScript);
  const setup = typeof setupFn === 'function' ? setupFn : setupFn?.default;
  if (typeof setup !== 'function') return;

  const versionResp = await fetch(`http://127.0.0.1:${chromePort}/json/version`);
  const versionData = await versionResp.json();
  const browser = await puppeteer.connect({
    browserWSEndpoint: versionData.webSocketDebuggerUrl,
  });

  try {
    await setup(browser, { url });
  } finally {
    await browser.disconnect();
  }
}

export async function runLighthouseAudit(argv = process.argv.slice(2)) {
  const { preset, outputDir } = parseRunnerArgs(argv);
  const absOutputDir = path.resolve(process.cwd(), outputDir);
  fs.mkdirSync(absOutputDir, { recursive: true });

  const lhConfig = require(path.resolve(process.cwd(), 'lighthouserc.js'));
  const collect = lhConfig?.ci?.collect || {};
  const urls = Array.isArray(collect.url) ? collect.url : ['http://localhost:4000/'];
  const chromeFlags = normalizeChromeFlags(collect.settings?.chromeFlags);
  const chromePath = collect.chromePath || process.env.CHROME_PATH;
  const puppeteerScript = collect.puppeteerScript;

  const { startHostingServer } = require(path.resolve(process.cwd(), 'scripts/serve-hosting.js'));
  const firstPort = Number(new URL(urls[0]).port) || 4000;

  let server = null;
  let chrome = null;

  try {
    server = await startHostingServer({ port: firstPort });
    console.info(`Hosting server ready on http://localhost:${firstPort}`);

    chrome = await chromeLauncher.launch({
      chromeFlags,
      ...(chromePath ? { chromePath } : {}),
    });

    if (puppeteerScript) {
      await runPuppeteerSetup(chrome.port, puppeteerScript, urls[0]);
    }

    const manifest = [];
    const lhRunnerConfig = buildLighthouseConfig(preset);

    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      console.info(`[${i + 1}/${urls.length}] Auditing (${preset}): ${url}`);

      const runnerResult = await lighthouse(
        url,
        {
          port: chrome.port,
          output: ['json', 'html'],
          logLevel: 'error',
          disableStorageReset: Boolean(puppeteerScript),
        },
        lhRunnerConfig,
      );

      if (!runnerResult) {
        throw new Error(`Lighthouse returned empty result for ${url}`);
      }

      const [jsonReport, htmlReport] = Array.isArray(runnerResult.report)
        ? runnerResult.report
        : [runnerResult.report, ''];

      const stamp = `${Date.now()}-${i}`;
      const jsonPath = path.join(absOutputDir, `lhr-${stamp}.json`);
      const htmlPath = path.join(absOutputDir, `lhr-${stamp}.html`);

      fs.writeFileSync(jsonPath, jsonReport, 'utf8');
      if (htmlReport) {
        fs.writeFileSync(htmlPath, htmlReport, 'utf8');
      }

      manifest.push(
        buildManifestEntry({
          url,
          lhr: runnerResult.lhr,
          jsonPath,
          htmlPath,
        }),
      );
    }

    const manifestPath = path.join(absOutputDir, 'manifest.json');
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    console.info(`Lighthouse (${preset}) complete. Manifest written to ${manifestPath}`);
    return manifest;
  } finally {
    if (chrome) {
      await chrome.kill();
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runLighthouseAudit().catch((error) => {
    console.error('Lighthouse audit failed:', error);
    process.exit(1);
  });
}
