import * as chromeLauncher from 'chrome-launcher';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { startHostingServer } = require(path.resolve(process.cwd(), 'scripts/serve-hosting.js'));

/**
 * Starts the local Firebase Hosting emulator (unless E2E_BASE_URL is provided)
 * and a shared headless Chrome instance for all E2E suites.
 */
export async function setup(project) {
  let server = null;
  let baseUrl = process.env.E2E_BASE_URL?.replace(/\/+$/, '') || '';

  if (!baseUrl) {
    server = await startHostingServer({ port: 0 });
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 4000;
    baseUrl = `http://localhost:${port}`;
  }

  const isHeadless = process.env.HEADLESS !== 'false';
  const chromeFlags = [
    isHeadless ? '--headless=new' : '',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--window-size=1280,900',
  ].filter(Boolean);

  const chromePath = process.env.CHROME_PATH || undefined;
  const chrome = await chromeLauncher.launch({
    chromeFlags,
    ...(chromePath ? { chromePath } : {}),
  });

  const versionResp = await fetch(`http://127.0.0.1:${chrome.port}/json/version`);
  if (!versionResp.ok) {
    await chrome.kill();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    throw new Error(`Failed to query Chrome DevTools endpoint (HTTP ${versionResp.status})`);
  }
  const versionData = await versionResp.json();

  project.provide('e2eBaseUrl', baseUrl);
  project.provide('e2eWsEndpoint', versionData.webSocketDebuggerUrl);

  return async () => {
    try {
      await chrome.kill();
    } catch {
      // Ignore Chrome cleanup errors
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  };
}
