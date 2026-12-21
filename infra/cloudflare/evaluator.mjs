/**
 * Pure matching, drift evaluation, and CLI report/usage formatters for Cloudflare config.
 */

const CLOUDFLARE_DMARC_RUA_SUFFIX = '@dmarc-reports.cloudflare.net';
const CLOUDFLARE_MX_DOMAIN = 'mx.cloudflare.net';
const CLOUDFLARE_SPF_INCLUDE = 'include:_spf.mx.cloudflare.net';

function isCloudflareMxHost(value) {
  const host = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\.$/, '');
  return host === CLOUDFLARE_MX_DOMAIN || host.endsWith(`.${CLOUDFLARE_MX_DOMAIN}`);
}

function hasCloudflareSpfInclude(rawContent) {
  return normalizeTxtContent(rawContent)
    .toLowerCase()
    .split(/\s+/)
    .includes(CLOUDFLARE_SPF_INCLUDE);
}

export function normalizeTxtContent(value) {
  return String(value ?? '')
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replaceAll('" "', '');
}

function parseDmarcTags(rawContent) {
  return normalizeTxtContent(rawContent)
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
}

function splitRuaUris(tag) {
  return tag
    .slice(tag.indexOf('=') + 1)
    .split(',')
    .map((uri) => uri.trim())
    .filter(Boolean);
}

function isCloudflareRuaUri(uri) {
  return uri.toLowerCase().endsWith(CLOUDFLARE_DMARC_RUA_SUFFIX);
}

function hasCloudflareRuaTag(tags) {
  return tags.some(
    (tag) => tag.toLowerCase().startsWith('rua=') && splitRuaUris(tag).some(isCloudflareRuaUri),
  );
}

function normalizeDmarcForComparison(rawContent, { stripCloudflareRua = false } = {}) {
  const tags = [];
  for (const tag of parseDmarcTags(rawContent)) {
    if (stripCloudflareRua && tag.toLowerCase().startsWith('rua=')) {
      const nonCloudflare = splitRuaUris(tag).filter((uri) => !isCloudflareRuaUri(uri));
      if (nonCloudflare.length > 0) {
        tags.push(`rua=${nonCloudflare.join(',')}`);
      }
      continue;
    }
    tags.push(tag);
  }
  return tags.join('; ');
}

export function mergeCloudflareDmarcRua(desiredContent, existingContent) {
  const cfRuas = parseDmarcTags(existingContent)
    .filter((tag) => tag.toLowerCase().startsWith('rua='))
    .flatMap(splitRuaUris)
    .filter(isCloudflareRuaUri);
  if (cfRuas.length === 0) {
    return desiredContent;
  }

  const desiredTags = parseDmarcTags(desiredContent);
  if (hasCloudflareRuaTag(desiredTags)) {
    return desiredContent;
  }

  const ruaIdx = desiredTags.findIndex((tag) => tag.toLowerCase().startsWith('rua='));
  if (ruaIdx >= 0) {
    desiredTags[ruaIdx] = `${desiredTags[ruaIdx]},${cfRuas.join(',')}`;
  } else {
    desiredTags.push(`rua=${cfRuas.join(',')}`);
  }
  return `"${desiredTags.join('; ')};"`;
}

export function dnsContentMatches(desired, actual) {
  if (desired.type === 'TXT') {
    if (desired.matchPrefix?.toLowerCase() === 'v=dmarc1') {
      const stripCloudflareRua = !hasCloudflareRuaTag(parseDmarcTags(desired.content));
      return (
        normalizeDmarcForComparison(desired.content, { stripCloudflareRua }) ===
        normalizeDmarcForComparison(actual.content, { stripCloudflareRua })
      );
    }
    return normalizeTxtContent(desired.content) === normalizeTxtContent(actual.content);
  }
  return (
    String(desired.content).trim().toLowerCase() === String(actual.content).trim().toLowerCase()
  );
}

export function findMatchingDnsRecord(desired, existingRecords) {
  const candidates = existingRecords.filter(
    (rec) => rec.type === desired.type && rec.name.toLowerCase() === desired.name.toLowerCase(),
  );
  if (desired.type === 'TXT' && desired.matchPrefix) {
    const prefix = desired.matchPrefix.toLowerCase();
    return (
      candidates.find((rec) => normalizeTxtContent(rec.content).toLowerCase().startsWith(prefix)) ??
      null
    );
  }
  return candidates[0] ?? null;
}

export function hstsMatches(desired, actual) {
  const expected = desired?.strict_transport_security;
  const live = actual?.strict_transport_security;
  if (!expected || !live) return false;
  return (
    live.enabled === expected.enabled &&
    live.max_age === expected.max_age &&
    live.include_subdomains === expected.include_subdomains &&
    live.preload === expected.preload &&
    live.nosniff === expected.nosniff
  );
}

export function redirectRuleMatches(desired, actualRules) {
  return actualRules.some(
    (rule) =>
      rule.enabled === desired.enabled &&
      rule.expression === desired.expression &&
      rule.action === desired.action &&
      rule.action_parameters?.from_value?.status_code ===
        desired.action_parameters?.from_value?.status_code &&
      rule.action_parameters?.from_value?.preserve_query_string ===
        desired.action_parameters?.from_value?.preserve_query_string &&
      rule.action_parameters?.from_value?.target_url?.expression ===
        desired.action_parameters?.from_value?.target_url?.expression,
  );
}

function checkDnsRecords(manifest, liveDns) {
  return manifest.dnsRecords.map((desired) => {
    const existing = findMatchingDnsRecord(desired, liveDns);
    const label = `${desired.type} ${desired.name}`;
    if (!existing) {
      return {
        area: 'dns',
        status: 'missing',
        label,
        detail: `Missing record (expected ${desired.content}, proxied=${desired.proxied})`,
      };
    }
    const ok =
      dnsContentMatches(desired, existing) &&
      Boolean(existing.proxied) === Boolean(desired.proxied);
    return {
      area: 'dns',
      status: ok ? 'ok' : 'drift',
      label,
      detail: ok
        ? 'OK'
        : `Live (${existing.content}, proxied=${existing.proxied}) differs from desired (${desired.content}, proxied=${desired.proxied})`,
    };
  });
}

function checkZoneSettings(manifest, liveSettingsMap) {
  return Object.entries(manifest.zoneSettings).map(([key, expected]) => {
    const actual = liveSettingsMap.get(key);
    const ok = key === 'security_header' ? hstsMatches(expected, actual) : actual === expected;
    return {
      area: 'settings',
      status: ok ? 'ok' : 'drift',
      label: `zone setting: ${key}`,
      detail: ok ? 'OK' : `Expected ${JSON.stringify(expected)}, found ${JSON.stringify(actual)}`,
    };
  });
}

function checkRedirectRules(manifest, liveRedirectRules) {
  return manifest.redirectRules.map((rule) => {
    const ok = redirectRuleMatches(rule, liveRedirectRules);
    return {
      area: 'redirect',
      status: ok ? 'ok' : 'missing',
      label: `redirect rule: ${rule.description}`,
      detail: ok ? 'OK' : `Expected enabled 301 redirect matching ${rule.expression}`,
    };
  });
}

function checkEmailRouting(manifest, liveState, destinationEmail) {
  const routing = liveState.emailRouting;
  const routingReady = Boolean(routing?.enabled && routing?.synced);
  const dns = liveState.dnsRecords ?? [];
  const hasCfMx = dns.some((r) => r.type === 'MX' && isCloudflareMxHost(r.content));
  const hasCfSpf = dns.some(
    (r) =>
      r.type === 'TXT' &&
      r.name.toLowerCase() === manifest.zoneName.toLowerCase() &&
      hasCloudflareSpfInclude(r.content),
  );
  const hasCfDkim = dns.some(
    (r) => r.type === 'TXT' && r.name.toLowerCase().includes('._domainkey.'),
  );

  const items = [
    {
      area: 'email',
      status: routingReady ? 'ok' : 'drift',
      label: 'Email Routing zone status',
      detail: routingReady
        ? `enabled & synced (${routing.status ?? 'ready'})`
        : `enabled=${routing?.enabled}, synced=${routing?.synced}, status=${routing?.status}`,
    },
    {
      area: 'email',
      status: hasCfMx && hasCfSpf && hasCfDkim ? 'ok' : 'missing',
      label: 'Email Routing DNS (MX / SPF / DKIM)',
      detail: `MX=${hasCfMx}, SPF=${hasCfSpf}, DKIM=${hasCfDkim}`,
    },
  ];

  if (destinationEmail) {
    const normalizedDest = destinationEmail.trim().toLowerCase();
    const destRecord = (liveState.destinationAddresses ?? []).find(
      (a) => String(a.email).toLowerCase() === normalizedDest,
    );
    const isVerified = Boolean(destRecord?.verified);
    items.push({
      area: 'email',
      status: isVerified ? 'ok' : 'missing',
      label: 'Email Routing destination verification',
      detail: isVerified
        ? 'Destination address is verified'
        : destRecord
          ? 'Destination address exists but is NOT verified yet — click the confirmation link'
          : 'Destination address is missing from Cloudflare Email Routing',
    });

    for (const addr of manifest.emailRouting.forwardingAddresses) {
      const rule = (liveState.routingRules ?? []).find(
        (r) =>
          r.enabled &&
          r.matchers?.some((m) => m.type === 'literal' && m.field === 'to' && m.value === addr) &&
          r.actions?.some(
            (a) =>
              a.type === 'forward' &&
              a.value?.some((v) => String(v).toLowerCase() === normalizedDest),
          ),
      );
      items.push({
        area: 'email',
        status: rule ? 'ok' : 'missing',
        label: `Email forward rule: ${addr}`,
        detail: rule ? 'OK' : `Missing enabled forwarding rule for ${addr}`,
      });
    }
  } else {
    items.push({
      area: 'email',
      status: 'warn',
      label: 'Email destination & forwarding target',
      detail: `Set ${manifest.emailRouting.destinationEnvVar} env var to verify destination & forwarding target`,
    });
  }

  const catchAllOk =
    Boolean(liveState.catchAllRule?.enabled) === Boolean(manifest.emailRouting.catchAll.enabled);
  items.push({
    area: 'email',
    status: catchAllOk ? 'ok' : 'drift',
    label: 'Email catch-all rule',
    detail: catchAllOk
      ? `enabled=${liveState.catchAllRule?.enabled}`
      : `Expected enabled=${manifest.emailRouting.catchAll.enabled}, found ${liveState.catchAllRule?.enabled}`,
  });

  return items;
}

function checkWorker(manifest, liveState) {
  const liveBindings = liveState.workerSettings?.bindings ?? [];
  const liveSecrets = new Set((liveState.workerSecrets ?? []).map((s) => s.name));
  const items = manifest.worker.requiredBindings.map((req) => {
    const match = liveBindings.find((b) => b.name === req.name && b.type === req.type);
    const ok = Boolean(match) && (req.text === undefined || match.text === req.text);
    return {
      area: 'worker',
      status: ok ? 'ok' : 'missing',
      label: `Worker binding: ${req.name} (${req.type})`,
      detail: ok ? 'OK' : `Missing or mismatched binding ${req.name}`,
    };
  });

  for (const secretName of manifest.worker.requiredSecrets) {
    const present = liveSecrets.has(secretName);
    items.push({
      area: 'worker',
      status: present ? 'ok' : 'missing',
      label: `Worker secret: ${secretName}`,
      detail: present
        ? 'Present (secret_text)'
        : `Missing required secret — run: npx wrangler secret put ${secretName} --config ${manifest.worker.wranglerConfig}`,
    });
  }

  const routeOk = (liveState.workerRoutes ?? []).some(
    (r) => r.pattern === manifest.worker.routePattern && r.script === manifest.worker.name,
  );
  items.push({
    area: 'worker',
    status: routeOk ? 'ok' : 'missing',
    label: `Worker route: ${manifest.worker.routePattern}`,
    detail: routeOk ? `Bound to ${manifest.worker.name}` : 'Route missing or pointing elsewhere',
  });

  return items;
}

export function evaluateLiveState(manifest, liveState, { destinationEmail = '' } = {}) {
  const settingsMap = new Map(
    (liveState.zoneSettings ?? []).map((setting) => [setting.id, setting.value]),
  );
  const checks = [
    ...checkDnsRecords(manifest, liveState.dnsRecords ?? []),
    ...checkZoneSettings(manifest, settingsMap),
    ...checkRedirectRules(manifest, liveState.redirectRules ?? []),
    ...checkEmailRouting(manifest, liveState, destinationEmail),
    ...checkWorker(manifest, liveState),
  ];
  const failures = checks.filter((c) => c.status === 'missing' || c.status === 'drift');
  const warnings = checks.filter((c) => c.status === 'warn');

  return { readyForCutover: failures.length === 0, checks, failures, warnings };
}
