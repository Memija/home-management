/**
 * Cloudflare Backup, Drift Check & Zero-Downtime Pre-Flight CLI.
 * Run `node infra/cloudflare/sync.mjs --help` for usage, token scopes, and cutover steps.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateLiveState } from './evaluator.mjs';
import {
  buildApplyPlan,
  createCloudflareClient,
  executeApplyPlan,
  fetchLiveState,
} from './planner.mjs';

const CURRENT_DIR = import.meta.url.startsWith('file:')
  ? dirname(fileURLToPath(import.meta.url))
  : resolve(process.cwd(), 'infra/cloudflare');
const DEFAULT_MANIFEST_PATH = resolve(CURRENT_DIR, 'cloudflare.config.json');

export function loadManifest(manifestPath = DEFAULT_MANIFEST_PATH) {
  return JSON.parse(readFileSync(manifestPath, 'utf8'));
}

export function formatUsage(manifest) {
  const secretCmds = manifest.worker.requiredSecrets.map(
    (s) => `       npx wrangler secret put ${s} --config ${manifest.worker.wranglerConfig}`,
  );
  return [
    `Cloudflare Zero-Downtime Sync & Pre-Flight (${manifest.zoneName})`,
    '',
    'Usage:',
    '  node infra/cloudflare/sync.mjs --check        Read-only drift & cutover readiness gate',
    '  node infra/cloudflare/sync.mjs --apply        Dry-run apply plan (read-only)',
    '  node infra/cloudflare/sync.mjs --apply --yes  Apply manifest idempotently (never deletes)',
    '  node infra/cloudflare/sync.mjs --help         Show this help',
    '',
    'Environment variables:',
    '  CLOUDFLARE_API_TOKEN   (required) Scoped token:',
    '                         Zone: Zone, DNS, Zone Settings, Dynamic Redirects,',
    '                               Email Routing Rules, Workers Routes',
    '                         Account: Email Routing Addresses, Workers Scripts',
    '  CLOUDFLARE_ZONE_ID     (optional) Target zone ID (defaults to zone lookup by name)',
    '  CLOUDFLARE_ACCOUNT_ID  (optional) Target account ID (defaults to zone account)',
    `  ${manifest.emailRouting.destinationEnvVar}       (recommended) Verified inbox for Email Routing checks/apply`,
    '',
    'Zero-downtime migration sequence (new Cloudflare account):',
    `  1. Add ${manifest.zoneName} to the new account (keep zone Pending; do NOT change NS yet).`,
    '  2. Run `node infra/cloudflare/sync.mjs --apply` (preview) then `--apply --yes`.',
    `  3. Click the Cloudflare verification link sent to ${manifest.emailRouting.destinationEnvVar} (re-run apply if needed).`,
    '  4. Deploy the Worker & set secrets on the new account:',
    '       npm run deploy:contact-api',
    ...secretCmds,
    '  5. Run `node infra/cloudflare/sync.mjs --check` and verify `STATUS: READY` before switching registrar NS.',
    '  6. Keep the old Cloudflare zone & Worker active for 48h during DNS propagation.',
  ].join('\n');
}

export function formatReport(evaluation, zoneName) {
  const icons = { ok: 'PASS', warn: 'WARN', missing: 'FAIL', drift: 'FAIL' };
  const lines = [`Cloudflare Pre-Flight & Drift Report (${zoneName})`, ''];
  for (const item of evaluation.checks) {
    lines.push(`  [${icons[item.status]}] ${item.label} — ${item.detail}`);
  }
  lines.push('');
  lines.push(
    evaluation.readyForCutover
      ? 'STATUS: READY (0 drift/missing items — safe for cutover; keep old zone active 48h after NS switch)'
      : `STATUS: NOT READY (${evaluation.failures.length} issue(s) to resolve before cutover)`,
  );
  return lines.join('\n');
}

async function resolveZoneContext(cfRequest, manifest) {
  let zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  let accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (zoneId && accountId) {
    return { zoneId, accountId };
  }

  const zones = await cfRequest('GET', `/zones?name=${encodeURIComponent(manifest.zoneName)}`);
  const zone = zones?.[0];
  if (!zone) {
    throw new Error(`Zone "${manifest.zoneName}" not found in this Cloudflare account.`);
  }
  return {
    zoneId: zoneId || zone.id,
    accountId: accountId || zone.account?.id,
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const manifest = loadManifest();

  if (args.includes('--help') || args.includes('-h')) {
    console.info(formatUsage(manifest));
    return;
  }

  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!apiToken) {
    console.error('Missing CLOUDFLARE_API_TOKEN environment variable.\n');
    console.error(formatUsage(manifest));
    process.exitCode = 1;
    return;
  }

  const isApply = args.includes('--apply');
  const confirmed = args.includes('--yes');
  const cfRequest = createCloudflareClient(apiToken);
  const ctx = await resolveZoneContext(cfRequest, manifest);
  const destinationEmail = process.env[manifest.emailRouting.destinationEnvVar]?.trim() ?? '';
  const liveState = await fetchLiveState(cfRequest, manifest, ctx);

  if (isApply) {
    const plan = buildApplyPlan(manifest, liveState, { destinationEmail });
    if (plan.length === 0) {
      console.info('No zone/DNS/Email Routing changes needed — target already matches manifest.');
    } else if (!confirmed) {
      console.info('Dry-run apply plan (pass --apply --yes to execute):');
      for (const step of plan) {
        console.info(`  - ${step.description}`);
      }
      return;
    } else {
      for (const desc of await executeApplyPlan(cfRequest, plan, ctx)) {
        console.info(`Applied: ${desc}`);
      }
    }
  }

  const finalState =
    isApply && confirmed ? await fetchLiveState(cfRequest, manifest, ctx) : liveState;
  const evaluation = evaluateLiveState(manifest, finalState, { destinationEmail });
  console.info(formatReport(evaluation, manifest.zoneName));
  if (!evaluation.readyForCutover) {
    process.exitCode = 1;
  }
}

const isDirectExecution =
  process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);

if (isDirectExecution) {
  runCli().catch((err) => {
    console.error('Cloudflare sync failed:', err.message);
    process.exitCode = 1;
  });
}
