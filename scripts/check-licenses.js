/**
 * Zero-dependency production license auditor.
 * Replaces `license-checker-rseidelsohn` by inspecting `package-lock.json`
 * (with fallback to installed `node_modules` package.json manifests).
 *
 * Usage:
 *   node scripts/check-licenses.js --production --summary --excludePrivatePackages --onlyAllow "MIT;Apache-2.0;..."
 */
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_ALLOWED = [
  'MIT',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'CC0-1.0',
  '0BSD',
  'Unlicense',
  'Python-2.0',
  'Zlib',
];

/**
 * Strips balanced outer parentheses from an SPDX expression.
 * @param {string} expr
 * @returns {string}
 */
function stripOuterParens(expr) {
  let s = expr.trim();
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let balanced = true;
    for (let i = 0; i < s.length - 1; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') depth--;
      if (depth === 0) {
        balanced = false;
        break;
      }
    }
    if (!balanced) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

/**
 * Splits an SPDX expression on a top-level boolean operator (`OR` or `AND`).
 * @param {string} expr
 * @param {'OR' | 'AND'} operator
 * @returns {string[]}
 */
function splitSpdxOperator(expr, operator) {
  const parts = [];
  let depth = 0;
  let current = '';
  const token = ` ${operator} `;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;

    if (depth === 0 && expr.slice(i, i + token.length).toUpperCase() === token) {
      parts.push(current.trim());
      current = '';
      i += token.length - 1;
    } else {
      current += ch;
    }
  }
  parts.push(current.trim());
  return parts;
}

/**
 * Evaluates whether an SPDX license string or expression satisfies `allowedSet`.
 * @param {string} licenseExpr
 * @param {Set<string>} allowedSet
 * @returns {boolean}
 */
function isLicenseAllowed(licenseExpr, allowedSet) {
  if (!licenseExpr || typeof licenseExpr !== 'string') return false;
  const cleaned = stripOuterParens(licenseExpr);
  if (!cleaned) return false;

  const orBranches = splitSpdxOperator(cleaned, 'OR');
  if (orBranches.length > 1) {
    return orBranches.some((branch) => isLicenseAllowed(branch, allowedSet));
  }

  const andBranches = splitSpdxOperator(cleaned, 'AND');
  if (andBranches.length > 1) {
    return andBranches.every((branch) => isLicenseAllowed(branch, allowedSet));
  }

  // Normalize common aliases like "MIT*"
  const normalized = cleaned.replace(/\*$/, '').trim();
  return allowedSet.has(normalized);
}

/**
 * Extracts a normalized license string from a lockfile entry or its package.json on disk.
 * @param {string} pkgKey
 * @param {Record<string, unknown>} meta
 * @param {string} cwd
 * @returns {string}
 */
function resolvePackageLicense(pkgKey, meta, cwd) {
  if (typeof meta.license === 'string' && meta.license.trim()) {
    return meta.license.trim();
  }

  const pkgJsonPath = path.resolve(cwd, pkgKey, 'package.json');
  if (fs.existsSync(pkgJsonPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
      if (typeof manifest.license === 'string' && manifest.license.trim()) {
        return manifest.license.trim();
      }
      if (manifest.license && typeof manifest.license.type === 'string') {
        return manifest.license.type.trim();
      }
      if (Array.isArray(manifest.licenses) && manifest.licenses.length > 0) {
        const types = manifest.licenses
          .map((l) => (typeof l === 'string' ? l : l?.type))
          .filter(Boolean);
        if (types.length > 0) return `(${types.join(' OR ')})`;
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  return 'UNKNOWN';
}

/**
 * Extracts package display name from a lockfile key like `node_modules/@scope/pkg`.
 * @param {string} pkgKey
 * @returns {string}
 */
function getPackageName(pkgKey) {
  const marker = 'node_modules/';
  const idx = pkgKey.lastIndexOf(marker);
  return idx === -1 ? pkgKey : pkgKey.slice(idx + marker.length);
}

/**
 * Audits licenses in `package-lock.json`.
 * @param {object} [options]
 * @param {string} [options.cwd]
 * @param {boolean} [options.productionOnly]
 * @param {boolean} [options.excludePrivate]
 * @param {string[]} [options.onlyAllow]
 * @returns {{ counts: Record<string, number>, violations: { name: string, version: string, license: string }[], total: number }}
 */
function auditLicenses({
  cwd = process.cwd(),
  productionOnly = true,
  excludePrivate = true,
  onlyAllow = DEFAULT_ALLOWED,
} = {}) {
  const lockPath = path.resolve(cwd, 'package-lock.json');
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  const packages = lock.packages || {};
  const allowedSet = new Set(onlyAllow.map((l) => l.trim()).filter(Boolean));

  const seen = new Set();
  const counts = {};
  const violations = [];
  let total = 0;

  for (const [pkgKey, meta] of Object.entries(packages)) {
    if (!pkgKey || !meta) continue;
    if (productionOnly && meta.dev) continue;
    if (excludePrivate && meta.private) continue;

    const name = meta.name || getPackageName(pkgKey);
    const version = meta.version || '0.0.0';
    const dedupeKey = `${name}@${version}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const license = resolvePackageLicense(pkgKey, meta, cwd);
    counts[license] = (counts[license] || 0) + 1;
    total++;

    if (!isLicenseAllowed(license, allowedSet)) {
      violations.push({ name, version, license });
    }
  }

  return { counts, violations, total };
}

function parseCliArgs(argv) {
  let productionOnly = true;
  let excludePrivate = true;
  let onlyAllow = DEFAULT_ALLOWED;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all') productionOnly = false;
    else if (arg === '--production') productionOnly = true;
    else if (arg === '--includePrivatePackages') excludePrivate = false;
    else if (arg === '--onlyAllow' && argv[i + 1]) {
      onlyAllow = argv[i + 1].split(';').map((s) => s.trim()).filter(Boolean);
      i++;
    } else if (arg.startsWith('--onlyAllow=')) {
      onlyAllow = arg.slice('--onlyAllow='.length).split(';').map((s) => s.trim()).filter(Boolean);
    }
  }

  return { productionOnly, excludePrivate, onlyAllow };
}

if (require.main === module) {
  const args = parseCliArgs(process.argv.slice(2));
  const { counts, violations } = auditLicenses(args);

  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  sorted.forEach(([license, count], idx) => {
    const prefix = idx === sorted.length - 1 ? '└─' : '├─';
    console.log(`${prefix} ${license}: ${count}`);
  });

  if (violations.length > 0) {
    console.error('\nDisallowed licenses detected:');
    for (const v of violations) {
      console.error(`  - ${v.name}@${v.version}: ${v.license}`);
    }
    process.exit(1);
  }
}

module.exports = {
  DEFAULT_ALLOWED,
  isLicenseAllowed,
  auditLicenses,
  parseCliArgs,
};
