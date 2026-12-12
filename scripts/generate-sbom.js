/**
 * Zero-dependency CycloneDX 1.6 JSON SBOM generator for npm lockfiles.
 * Replaces `@cyclonedx/cyclonedx-npm` by deriving components, purls, SRI hashes,
 * licenses, and the dependency graph directly from `package.json` & `package-lock.json`.
 *
 * Usage: node scripts/generate-sbom.js [--output-file cyclonedx.sbom.json]
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const HASH_ALGO_MAP = {
  sha512: 'SHA-512',
  sha384: 'SHA-384',
  sha256: 'SHA-256',
  sha1: 'SHA-1',
};

/**
 * Extracts package name (including optional scope) from a lockfile path key.
 * @param {string} pkgKey
 * @returns {string}
 */
function parsePackageNameFromKey(pkgKey) {
  const marker = 'node_modules/';
  const idx = pkgKey.lastIndexOf(marker);
  return idx === -1 ? pkgKey : pkgKey.slice(idx + marker.length);
}

/**
 * Splits `@scope/name` into `{ group, name }`.
 * @param {string} fullName
 * @returns {{ group?: string, name: string }}
 */
function splitScopedName(fullName) {
  if (fullName.startsWith('@') && fullName.includes('/')) {
    const slash = fullName.indexOf('/');
    return { group: fullName.slice(0, slash), name: fullName.slice(slash + 1) };
  }
  return { name: fullName };
}

/**
 * Builds an RFC-compliant Package URL (purl) for an npm package.
 * @param {string} fullName
 * @param {string} version
 * @returns {string}
 */
function buildNpmPurl(fullName, version) {
  const encodedName = fullName.startsWith('@')
    ? `%40${fullName.slice(1)}`
    : fullName;
  return `pkg:npm/${encodedName}@${encodeURIComponent(version)}`;
}

/**
 * Converts an npm SRI `integrity` string (`sha512-...`) into CycloneDX `hashes` entries.
 * @param {string | undefined} integrity
 * @returns {{ alg: string, content: string }[]}
 */
function parseSriHashes(integrity) {
  if (!integrity || typeof integrity !== 'string') return [];
  const hashes = [];
  for (const token of integrity.trim().split(/\s+/)) {
    const dash = token.indexOf('-');
    if (dash <= 0) continue;
    const rawAlg = token.slice(0, dash).toLowerCase();
    const alg = HASH_ALGO_MAP[rawAlg];
    if (!alg) continue;
    const content = Buffer.from(token.slice(dash + 1), 'base64').toString('hex');
    hashes.push({ alg, content });
  }
  return hashes;
}

/**
 * Resolves a dependency key from a parent package key inside lockfile `packages`.
 */
function resolveLockKey(packages, fromKey, depName) {
  let parts = fromKey ? fromKey.split('/') : [];
  while (true) {
    const candidate = parts.length
      ? `${parts.join('/')}/node_modules/${depName}`
      : `node_modules/${depName}`;
    if (packages[candidate]) return candidate;
    const idx = parts.lastIndexOf('node_modules');
    if (idx === -1) break;
    parts = parts.slice(0, idx);
  }
  const rootCandidate = `node_modules/${depName}`;
  return packages[rootCandidate] ? rootCandidate : null;
}

/**
 * Generates a CycloneDX 1.6 SBOM object from `package.json` and `package-lock.json`.
 * @param {string} [cwd]
 * @returns {Record<string, unknown>}
 */
function buildSbom(cwd = process.cwd()) {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(cwd, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.resolve(cwd, 'package-lock.json'), 'utf8'));
  const packages = lock.packages || {};

  const rootVersion = pkg.version || '0.0.0';
  const rootRef = buildNpmPurl(pkg.name || 'app', rootVersion);

  const componentsByRef = new Map();
  const keyToRef = new Map([['', rootRef]]);

  for (const [pkgKey, meta] of Object.entries(packages)) {
    if (!pkgKey || !meta || !meta.version) continue;
    const fullName = meta.name || parsePackageNameFromKey(pkgKey);
    const bomRef = buildNpmPurl(fullName, meta.version);
    keyToRef.set(pkgKey, bomRef);

    if (componentsByRef.has(bomRef)) continue;

    const { group, name } = splitScopedName(fullName);
    const component = {
      type: 'library',
      'bom-ref': bomRef,
      ...(group ? { group } : {}),
      name,
      version: meta.version,
      purl: bomRef,
      scope: meta.optional ? 'optional' : 'required',
    };

    if (typeof meta.license === 'string' && meta.license.trim()) {
      const lic = meta.license.trim();
      component.licenses = /[ ()]/.test(lic)
        ? [{ expression: lic }]
        : [{ license: { id: lic } }];
    }

    const hashes = parseSriHashes(meta.integrity);
    if (hashes.length > 0) {
      component.hashes = hashes;
    }

    if (typeof meta.resolved === 'string') {
      component.externalReferences = [{ type: 'distribution', url: meta.resolved }];
    }

    componentsByRef.set(bomRef, component);
  }

  const dependencyGraph = new Map();
  for (const [pkgKey, meta] of Object.entries(packages)) {
    const parentRef = keyToRef.get(pkgKey);
    if (!parentRef || !meta) continue;
    if (!dependencyGraph.has(parentRef)) {
      dependencyGraph.set(parentRef, new Set());
    }
    const deps = {
      ...(meta.dependencies || {}),
      ...(meta.optionalDependencies || {}),
      ...(pkgKey === '' ? meta.devDependencies || {} : {}),
    };
    for (const depName of Object.keys(deps)) {
      const targetKey = resolveLockKey(packages, pkgKey, depName);
      const targetRef = targetKey ? keyToRef.get(targetKey) : null;
      if (targetRef && targetRef !== parentRef) {
        dependencyGraph.get(parentRef).add(targetRef);
      }
    }
  }

  const components = [...componentsByRef.values()].sort((a, b) =>
    a['bom-ref'].localeCompare(b['bom-ref']),
  );

  const dependencies = [...dependencyGraph.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ref, set]) => ({
      ref,
      dependsOn: [...set].sort(),
    }));

  return {
    $schema: 'http://cyclonedx.org/schema/bom-1.6.schema.json',
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    serialNumber: `urn:uuid:${crypto.randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: {
        components: [
          {
            type: 'application',
            name: 'generate-sbom',
            version: '1.0.0',
          },
        ],
      },
      component: {
        type: 'application',
        'bom-ref': rootRef,
        name: pkg.name || 'app',
        version: rootVersion,
        purl: rootRef,
      },
    },
    components,
    dependencies,
  };
}

function parseOutputArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    if ((argv[i] === '--output-file' || argv[i] === '-o') && argv[i + 1]) {
      return argv[i + 1];
    }
    if (argv[i].startsWith('--output-file=')) {
      return argv[i].slice('--output-file='.length);
    }
  }
  return 'cyclonedx.sbom.json';
}

if (require.main === module) {
  const outputFile = parseOutputArg(process.argv.slice(2));
  const sbom = buildSbom(process.cwd());
  const outPath = path.resolve(process.cwd(), outputFile);
  fs.writeFileSync(outPath, `${JSON.stringify(sbom, null, 2)}\n`, 'utf8');
  console.info(`CycloneDX 1.6 SBOM written with ${sbom.components.length} components: ${outputFile}`);
}

module.exports = {
  buildNpmPurl,
  parseSriHashes,
  buildSbom,
};
