import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertNoRawTranslationKeys,
  assertZeroErrors,
  clickElement,
  createE2ESession,
  getMetaContent,
  gotoPath,
} from './helpers/e2e-browser.mjs';

describe('E2E: Redirects, 404 Not Found & Hosting Security Rules', () => {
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

  it('should redirect /benchmarks to /dashboard/benchmarks', async () => {
    const { pathname } = await gotoPath(session.page, session.baseUrl, '/benchmarks', {
      waitFor: '.benchmarks-page',
    });

    expect(pathname).toBe('/dashboard/benchmarks');
    await assertNoRawTranslationKeys(session.page);
    assertZeroErrors(session.errors);
  });

  it('should redirect /legal to /dashboard/privacy', async () => {
    const { pathname } = await gotoPath(session.page, session.baseUrl, '/legal', {
      waitFor: '.privacy-page',
    });

    expect(pathname).toBe('/dashboard/privacy');
    await assertNoRawTranslationKeys(session.page);
    assertZeroErrors(session.errors);
  });

  it('should redirect /dashboard/legal to /dashboard/privacy', async () => {
    const { pathname } = await gotoPath(session.page, session.baseUrl, '/dashboard/legal', {
      waitFor: '.privacy-page',
    });

    expect(pathname).toBe('/dashboard/privacy');
    await assertNoRawTranslationKeys(session.page);
    assertZeroErrors(session.errors);
  });

  it('should render the 404 page for unknown routes with noindex meta, interactive telemetry stage, and back navigation', async () => {
    const missingRoute = '/non-existent-e2e-path';
    await gotoPath(session.page, session.baseUrl, missingRoute, {
      waitFor: '.not-found-page',
    });

    const robots = await getMetaContent(session.page, 'meta[name="robots"]');
    expect(robots).toBe('noindex, follow');

    const displayedPath = await session.page.evaluate(
      () => document.querySelector('.nf-route-path')?.textContent?.trim() ?? '',
    );
    expect(displayedPath).toBe(missingRoute);

    // Interactive station tab + playback toggle on 404 stage
    await clickElement(session.page, '.not-found-page .stage-chapter-btn:nth-child(2)');
    const tabSelected = await session.page.evaluate(
      () =>
        document
          .querySelector('.not-found-page .stage-chapter-btn:nth-child(2)')
          ?.getAttribute('aria-selected') === 'true',
    );
    expect(tabSelected).toBe(true);

    await clickElement(session.page, '.not-found-page .stage-playback-btn');

    await assertNoRawTranslationKeys(session.page);

    // Navigate back to /dashboard via secondary CTA
    await clickElement(session.page, '.nf-btn--secondary');
    await session.page.waitForFunction(() => window.location.pathname === '/dashboard');
    await session.page.waitForSelector('.tracker-grid', { visible: true });

    assertZeroErrors(session.errors);
  });

  it('should block sensitive dotfile and config paths with HTTP 404 via Firebase Hosting rewrites', async () => {
    for (const blockedPath of ['/.env', '/config.yml']) {
      const resp = await fetch(`${session.baseUrl}${blockedPath}`);
      expect(resp.status).toBe(404);
    }
  });
});
