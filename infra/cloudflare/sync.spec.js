import { describe, expect, it, vi } from 'vitest';
import { evaluateLiveState, findMatchingDnsRecord, normalizeTxtContent } from './evaluator.mjs';
import { buildApplyPlan, createCloudflareClient, executeApplyPlan } from './planner.mjs';
import { formatReport, formatUsage, loadManifest } from './sync.mjs';

function buildHealthyLiveState(destinationEmail = 'inbox@example.com') {
  return {
    dnsRecords: [
      {
        id: 'dns-a',
        type: 'A',
        name: 'home-management.dev',
        content: '199.36.158.100',
        proxied: true,
        ttl: 1,
      },
      {
        id: 'dns-cname',
        type: 'CNAME',
        name: 'www.home-management.dev',
        content: 'home-management-be965.web.app',
        proxied: true,
        ttl: 1,
      },
      {
        id: 'dns-spf',
        type: 'TXT',
        name: 'home-management.dev',
        content: '"v=spf1 include:_spf.mx.cloudflare.net ~all"',
        proxied: false,
        ttl: 1,
      },
      {
        id: 'dns-fb',
        type: 'TXT',
        name: 'home-management.dev',
        content: '"hosting-site=home-management-be965"',
        proxied: false,
        ttl: 1,
      },
      {
        id: 'dns-dmarc',
        type: 'TXT',
        name: '_dmarc.home-management.dev',
        content:
          '"v=DMARC1; p=reject; sp=reject; rua=mailto:00000000000000000000000000000000@dmarc-reports.cloudflare.net;"',
        proxied: false,
        ttl: 1,
      },
      {
        id: 'dns-dkim',
        type: 'TXT',
        name: 'cf2024-1._domainkey.home-management.dev',
        content: '"v=DKIM1; h=sha256; k=rsa; p=MOCKKEY"',
        proxied: false,
        ttl: 1,
      },
      {
        id: 'dns-mx',
        type: 'MX',
        name: 'home-management.dev',
        content: 'route1.mx.cloudflare.net',
        priority: 85,
        proxied: false,
        ttl: 1,
      },
    ],
    zoneSettings: [
      { id: 'ssl', value: 'strict' },
      { id: 'ipv6', value: 'on' },
      {
        id: 'security_header',
        value: {
          strict_transport_security: {
            enabled: true,
            max_age: 31536000,
            include_subdomains: true,
            preload: true,
            nosniff: true,
          },
        },
      },
    ],
    redirectRules: [
      {
        description: 'Redirect www to root',
        enabled: true,
        expression: '(http.host eq "www.home-management.dev")',
        action: 'redirect',
        action_parameters: {
          from_value: {
            status_code: 301,
            preserve_query_string: true,
            target_url: {
              expression: 'concat("https://home-management.dev", http.request.uri.path)',
            },
          },
        },
      },
    ],
    emailRouting: { enabled: true, synced: true, status: 'ready' },
    destinationAddresses: [
      { email: destinationEmail, verified: '2026-11-17T22:38:06Z', status: 'verified' },
    ],
    routingRules: [
      {
        id: 'rule-support',
        enabled: true,
        matchers: [{ type: 'literal', field: 'to', value: 'support@home-management.dev' }],
        actions: [{ type: 'forward', value: [destinationEmail] }],
      },
    ],
    catchAllRule: { enabled: false },
    workerSettings: {
      bindings: [
        { name: 'SEND_EMAIL', type: 'send_email' },
        { name: 'ALLOWED_ORIGIN', type: 'plain_text', text: 'https://home-management.dev' },
        {
          name: 'CONTACT_FROM_ADDRESS',
          type: 'plain_text',
          text: 'support@home-management.dev',
        },
        { name: 'CONTACT_FROM_NAME', type: 'plain_text', text: 'Home Management' },
        { name: 'CONTACT_TO_EMAIL', type: 'secret_text' },
      ],
    },
    workerSecrets: [{ name: 'CONTACT_TO_EMAIL', type: 'secret_text' }],
    workerRoutes: [
      { pattern: 'home-management.dev/api/contact', script: 'home-management-contact-api' },
    ],
  };
}

describe('infra/cloudflare sync & pre-flight suite', () => {
  it('should load cloudflare.config.json without hardcoded secrets', () => {
    const manifest = loadManifest();
    expect(manifest.zoneName).toBe('home-management.dev');
    expect(manifest.dnsRecords.length).toBeGreaterThanOrEqual(4);
    expect(manifest.worker.requiredSecrets).toContain('CONTACT_TO_EMAIL');
    expect(JSON.stringify(manifest)).not.toContain('@gmail.com');
  });

  it('should distinguish Firebase TXT from SPF TXT on the same apex domain', () => {
    const manifest = loadManifest();
    const firebaseTxt = manifest.dnsRecords.find((r) => r.matchPrefix === 'hosting-site=');
    const matched = findMatchingDnsRecord(firebaseTxt, buildHealthyLiveState().dnsRecords);
    expect(matched?.id).toBe('dns-fb');
    expect(normalizeTxtContent('"hosting-site=home-management-be965"')).toBe(
      'hosting-site=home-management-be965',
    );
  });

  it('should report READY when live Cloudflare state matches manifest completely', () => {
    const manifest = loadManifest();
    const evaluation = evaluateLiveState(manifest, buildHealthyLiveState('inbox@example.com'), {
      destinationEmail: 'inbox@example.com',
    });
    expect(evaluation.readyForCutover).toBe(true);
    expect(evaluation.failures).toHaveLength(0);
    expect(formatReport(evaluation, manifest.zoneName)).toContain('STATUS: READY');
  });

  it('should block cutover when email destination is unverified or Worker secret is missing', () => {
    const manifest = loadManifest();
    const live = buildHealthyLiveState('inbox@example.com');
    live.destinationAddresses = [{ email: 'inbox@example.com', verified: null, status: 'pending' }];
    live.workerSecrets = [];
    live.zoneSettings[0] = { id: 'ssl', value: 'flexible' };

    const evaluation = evaluateLiveState(manifest, live, {
      destinationEmail: 'inbox@example.com',
    });
    expect(evaluation.readyForCutover).toBe(false);
    expect(evaluation.failures.map((f) => f.label)).toEqual(
      expect.arrayContaining([
        'zone setting: ssl',
        'Email Routing destination verification',
        'Worker secret: CONTACT_TO_EMAIL',
      ]),
    );
    expect(formatReport(evaluation, manifest.zoneName)).toContain('STATUS: NOT READY');
  });

  it('should generate zero apply actions for a healthy zone and full non-destructive plan for a fresh zone', () => {
    const manifest = loadManifest();
    const healthyPlan = buildApplyPlan(manifest, buildHealthyLiveState('inbox@example.com'), {
      destinationEmail: 'inbox@example.com',
    });
    expect(healthyPlan).toHaveLength(0);

    const blankPlan = buildApplyPlan(
      manifest,
      {
        dnsRecords: [],
        zoneSettings: [{ id: 'ssl', value: 'flexible' }],
        redirectRules: [],
        emailRouting: { enabled: false, synced: false },
        destinationAddresses: [],
        routingRules: [],
        catchAllRule: { enabled: true },
      },
      { destinationEmail: 'inbox@example.com' },
    );

    const kinds = blankPlan.map((a) => a.kind);
    expect(kinds).toEqual(
      expect.arrayContaining([
        'create_dns',
        'patch_setting',
        'put_redirect_ruleset',
        'enable_email_routing_dns',
        'create_email_destination',
        'create_email_rule',
        'update_catch_all',
      ]),
    );
    expect(kinds.some((k) => k.includes('delete'))).toBe(false);
  });

  it('should generate self-contained CLI usage and cutover steps directly from the manifest', () => {
    const manifest = loadManifest();
    const usage = formatUsage(manifest);
    expect(usage).toContain('home-management.dev');
    expect(usage).toContain('node infra/cloudflare/sync.mjs --check');
    expect(usage).toContain('CLOUDFLARE_API_TOKEN');
    expect(usage).toContain('npx wrangler secret put CONTACT_TO_EMAIL');
    expect(usage).toContain('48h');
    expect(usage).not.toContain('.md');
  });

  it('should detect weak DMARC policy or foreign rua as drift and preserve Cloudflare rua on update', () => {
    const manifest = loadManifest();
    const cfRua = 'mailto:00000000000000000000000000000000@dmarc-reports.cloudflare.net';

    const weakLive = buildHealthyLiveState('inbox@example.com');
    const weakDmarc = weakLive.dnsRecords.find((r) => r.id === 'dns-dmarc');
    weakDmarc.content = `"v=DMARC1; p=none; rua=${cfRua};"`;

    const weakEval = evaluateLiveState(manifest, weakLive, {
      destinationEmail: 'inbox@example.com',
    });
    expect(weakEval.readyForCutover).toBe(false);
    expect(weakEval.failures.map((f) => f.label)).toContain('TXT _dmarc.home-management.dev');

    const updatePlan = buildApplyPlan(manifest, weakLive, {
      destinationEmail: 'inbox@example.com',
    });
    expect(updatePlan).toHaveLength(1);
    expect(updatePlan[0].kind).toBe('update_dns');
    expect(updatePlan[0].payload.content).toBe(`"v=DMARC1; p=reject; sp=reject; rua=${cfRua};"`);

    const foreignRuaLive = buildHealthyLiveState('inbox@example.com');
    foreignRuaLive.dnsRecords.find((r) => r.id === 'dns-dmarc').content =
      '"v=DMARC1; p=reject; sp=reject; rua=mailto:other@example.com;"';
    const foreignEval = evaluateLiveState(manifest, foreignRuaLive, {
      destinationEmail: 'inbox@example.com',
    });
    expect(foreignEval.readyForCutover).toBe(false);
  });

  it('should dispatch expected Cloudflare API requests when executing an apply plan', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, result: {} }),
    });
    const cfRequest = createCloudflareClient('mock-token', fetchMock);
    const executed = await executeApplyPlan(
      cfRequest,
      [
        {
          kind: 'create_dns',
          description: 'Create A home-management.dev',
          payload: { type: 'A', name: 'home-management.dev', content: '199.36.158.100' },
        },
        {
          kind: 'patch_setting',
          settingId: 'ssl',
          description: 'Set zone setting ssl',
          payload: { value: 'strict' },
        },
      ],
      { zoneId: 'zone-1', accountId: 'acc-1' },
    );

    expect(executed).toEqual(['Create A home-management.dev', 'Set zone setting ssl']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain('/zones/zone-1/dns_records');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(fetchMock.mock.calls[1][0]).toContain('/zones/zone-1/settings/ssl');
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH');
  });

  it('should reject spoofed MX hostnames and omit sensitive path IDs from API error messages', async () => {
    const manifest = loadManifest();
    const spoofedLive = buildHealthyLiveState('inbox@example.com');
    spoofedLive.dnsRecords.find((r) => r.id === 'dns-mx').content = 'mx.cloudflare.net.evil.com';
    const spoofedEval = evaluateLiveState(manifest, spoofedLive, {
      destinationEmail: 'inbox@example.com',
    });
    expect(spoofedEval.readyForCutover).toBe(false);
    expect(spoofedEval.failures.map((f) => f.label)).toContain(
      'Email Routing DNS (MX / SPF / DKIM)',
    );

    const failingFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => ({
        success: false,
        errors: [{ code: 10000, message: 'Authentication error' }],
      }),
    });
    const cfRequest = createCloudflareClient('secret-token', failingFetch);
    await expect(
      cfRequest('GET', '/accounts/sensitive-account-id/email/routing/addresses'),
    ).rejects.toThrow('Cloudflare API GET request failed (403): 10000: Authentication error');
    await expect(
      cfRequest('GET', '/accounts/sensitive-account-id/email/routing/addresses'),
    ).rejects.not.toThrow('sensitive-account-id');
  });
});
