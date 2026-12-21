/**
 * Cloudflare REST API client, live state loader, and non-destructive apply planner/executor.
 */

import {
  dnsContentMatches,
  findMatchingDnsRecord,
  hstsMatches,
  mergeCloudflareDmarcRua,
  redirectRuleMatches,
} from './evaluator.mjs';

const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4';

export function createCloudflareClient(apiToken, fetchImpl = fetch) {
  return async function cfRequest(method, path, body) {
    let res;
    try {
      res = await fetchImpl(`${CLOUDFLARE_API_BASE}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Error(`Cloudflare API ${method} network request failed`);
    }
    const json = await res.json();
    if (!res.ok || json.success === false) {
      const msg =
        (json.errors ?? []).map((e) => `${e.code}: ${e.message}`).join('; ') || res.statusText;
      throw new Error(`Cloudflare API ${method} request failed (${res.status}): ${msg}`);
    }
    return json.result;
  };
}

async function safeCfGet(cfRequest, path, fallback) {
  try {
    return await cfRequest('GET', path);
  } catch {
    return fallback;
  }
}

export async function fetchLiveState(cfRequest, manifest, { zoneId, accountId }) {
  const workerPath = `/accounts/${accountId}/workers/scripts/${manifest.worker.name}`;
  const [
    dnsRecords,
    zoneSettings,
    redirectEntrypoint,
    emailRouting,
    routingRules,
    catchAllRule,
    destinationAddresses,
    workerSettings,
    workerSecrets,
    workerRoutes,
  ] = await Promise.all([
    cfRequest('GET', `/zones/${zoneId}/dns_records?per_page=100`),
    cfRequest('GET', `/zones/${zoneId}/settings`),
    safeCfGet(
      cfRequest,
      `/zones/${zoneId}/rulesets/phases/http_request_dynamic_redirect/entrypoint`,
      { rules: [] },
    ),
    safeCfGet(cfRequest, `/zones/${zoneId}/email/routing`, null),
    safeCfGet(cfRequest, `/zones/${zoneId}/email/routing/rules`, []),
    safeCfGet(cfRequest, `/zones/${zoneId}/email/routing/rules/catch_all`, null),
    safeCfGet(cfRequest, `/accounts/${accountId}/email/routing/addresses`, []),
    safeCfGet(cfRequest, `${workerPath}/settings`, null),
    safeCfGet(cfRequest, `${workerPath}/secrets`, []),
    safeCfGet(cfRequest, `/zones/${zoneId}/workers/routes`, []),
  ]);

  return {
    dnsRecords,
    zoneSettings,
    redirectRules: redirectEntrypoint?.rules ?? [],
    emailRouting,
    routingRules,
    catchAllRule,
    destinationAddresses,
    workerSettings,
    workerSecrets,
    workerRoutes,
  };
}

function planDnsActions(manifest, existingDns) {
  const actions = [];
  for (const desired of manifest.dnsRecords) {
    const existing = findMatchingDnsRecord(desired, existingDns);
    const content =
      existing && desired.type === 'TXT' && desired.matchPrefix?.toLowerCase() === 'v=dmarc1'
        ? mergeCloudflareDmarcRua(desired.content, existing.content)
        : desired.content;
    const payload = {
      type: desired.type,
      name: desired.name,
      content,
      proxied: desired.proxied,
      ttl: desired.ttl,
    };
    if (!existing) {
      actions.push({
        kind: 'create_dns',
        description: `Create ${desired.type} ${desired.name}`,
        payload,
      });
    } else if (
      !dnsContentMatches(desired, existing) ||
      Boolean(existing.proxied) !== Boolean(desired.proxied)
    ) {
      actions.push({
        kind: 'update_dns',
        recordId: existing.id,
        description: `Update ${desired.type} ${desired.name}`,
        payload,
      });
    }
  }
  return actions;
}

function planEmailActions(manifest, liveState, destinationEmail) {
  const actions = [];
  if (
    manifest.emailRouting.enabled &&
    !(liveState.emailRouting?.enabled && liveState.emailRouting?.synced)
  ) {
    actions.push({
      kind: 'enable_email_routing_dns',
      description: `Enable Email Routing DNS on ${manifest.zoneName}`,
      payload: { name: manifest.zoneName },
    });
  }

  if (destinationEmail) {
    const normalizedDest = destinationEmail.trim().toLowerCase();
    const existingDest = (liveState.destinationAddresses ?? []).find(
      (a) => String(a.email).toLowerCase() === normalizedDest,
    );
    if (!existingDest) {
      actions.push({
        kind: 'create_email_destination',
        description: 'Register Email Routing destination address (triggers verification email)',
        payload: { email: destinationEmail.trim() },
      });
    }

    for (const addr of manifest.emailRouting.forwardingAddresses) {
      const existingRule = (liveState.routingRules ?? []).find((r) =>
        r.matchers?.some((m) => m.type === 'literal' && m.field === 'to' && m.value === addr),
      );
      const alreadyForwarding =
        existingRule?.enabled &&
        existingRule.actions?.some(
          (a) =>
            a.type === 'forward' &&
            a.value?.some((v) => String(v).toLowerCase() === normalizedDest),
        );
      if (!alreadyForwarding) {
        const payload = {
          name: `Forward ${addr}`,
          enabled: true,
          priority: 0,
          matchers: [{ type: 'literal', field: 'to', value: addr }],
          actions: [{ type: 'forward', value: [destinationEmail.trim()] }],
        };
        actions.push(
          existingRule
            ? {
                kind: 'update_email_rule',
                ruleId: existingRule.id,
                description: `Update forwarding rule for ${addr}`,
                payload,
              }
            : {
                kind: 'create_email_rule',
                description: `Create forwarding rule for ${addr}`,
                payload,
              },
        );
      }
    }
  }

  if (
    Boolean(liveState.catchAllRule?.enabled) !== Boolean(manifest.emailRouting.catchAll.enabled)
  ) {
    actions.push({
      kind: 'update_catch_all',
      description: `Set Email Routing catch-all enabled=${manifest.emailRouting.catchAll.enabled}`,
      payload: {
        enabled: manifest.emailRouting.catchAll.enabled,
        matchers: [{ type: 'all' }],
        actions: [{ type: manifest.emailRouting.catchAll.action }],
      },
    });
  }

  return actions;
}

export function buildApplyPlan(manifest, liveState, { destinationEmail = '' } = {}) {
  const actions = [...planDnsActions(manifest, liveState.dnsRecords ?? [])];
  const settingsMap = new Map((liveState.zoneSettings ?? []).map((s) => [s.id, s.value]));

  for (const [settingId, value] of Object.entries(manifest.zoneSettings)) {
    const current = settingsMap.get(settingId);
    const matches =
      settingId === 'security_header' ? hstsMatches(value, current) : current === value;
    if (!matches) {
      actions.push({
        kind: 'patch_setting',
        settingId,
        description: `Set zone setting ${settingId}`,
        payload: { value },
      });
    }
  }

  const allRedirectsMatch = manifest.redirectRules.every((rule) =>
    redirectRuleMatches(rule, liveState.redirectRules ?? []),
  );
  if (!allRedirectsMatch) {
    actions.push({
      kind: 'put_redirect_ruleset',
      description: 'Upsert www -> apex 301 redirect ruleset',
      payload: { rules: manifest.redirectRules },
    });
  }

  return [...actions, ...planEmailActions(manifest, liveState, destinationEmail)];
}

const ACTION_ROUTES = {
  create_dns: (ctx) => ['POST', `/zones/${ctx.zoneId}/dns_records`],
  update_dns: (ctx, a) => ['PATCH', `/zones/${ctx.zoneId}/dns_records/${a.recordId}`],
  patch_setting: (ctx, a) => ['PATCH', `/zones/${ctx.zoneId}/settings/${a.settingId}`],
  put_redirect_ruleset: (ctx) => [
    'PUT',
    `/zones/${ctx.zoneId}/rulesets/phases/http_request_dynamic_redirect/entrypoint`,
  ],
  enable_email_routing_dns: (ctx) => ['POST', `/zones/${ctx.zoneId}/email/routing/dns`],
  create_email_destination: (ctx) => ['POST', `/accounts/${ctx.accountId}/email/routing/addresses`],
  create_email_rule: (ctx) => ['POST', `/zones/${ctx.zoneId}/email/routing/rules`],
  update_email_rule: (ctx, a) => ['PUT', `/zones/${ctx.zoneId}/email/routing/rules/${a.ruleId}`],
  update_catch_all: (ctx) => ['PUT', `/zones/${ctx.zoneId}/email/routing/rules/catch_all`],
};

export async function executeApplyPlan(cfRequest, actions, ctx) {
  const executed = [];
  for (const action of actions) {
    const route = ACTION_ROUTES[action.kind];
    if (route) {
      const [method, path] = route(ctx, action);
      await cfRequest(method, path, action.payload);
      executed.push(action.description);
    }
  }
  return executed;
}
