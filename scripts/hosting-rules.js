/**
 * Pure Node.js Firebase Hosting rule matching, glob compilation, and JSONC config loader.
 * Supports `**`, `*`, `?`, extglob `@(a|b)`, brace expansion `{a,b}`, `!` negation, and regex rules.
 */
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_CONFIG_PATH = path.resolve(process.cwd(), 'firebase.json');
const REGEX_META_RE = /[.+^$()|[\]\\]/;
const compiledGlobCache = new Map();

/**
 * Converts a firebase.json `source` glob to an absolute URL glob ("**" -> "/**").
 * Always uses forward slashes across all operating systems.
 * @param {string} source - Glob or URL path
 * @returns {string} Forward-slashed absolute URL glob
 */
function toUrlGlob(source) {
  const normalized = source.replace(/\\/g, '/');
  const negated = normalized.startsWith('!');
  const slashed = path.posix.join('/', negated ? normalized.slice(1) : normalized);
  return negated ? `!${slashed}` : slashed;
}

function splitTopLevel(body, sep) {
  const parts = [];
  let depthParen = 0;
  let depthBrace = 0;
  let current = '';

  for (const ch of body) {
    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen--;
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace--;

    if (ch === sep && depthParen === 0 && depthBrace === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

function findMatchingClose(str, openIdx, openChar, closeChar) {
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === openChar) depth++;
    else if (str[i] === closeChar && --depth === 0) return i;
  }
  return -1;
}

function compileGroup(pattern, openIdx, openChar, closeChar, sep) {
  const closeIdx = findMatchingClose(pattern, openIdx, openChar, closeChar);
  if (closeIdx === -1) return null;
  const inner = pattern.slice(openIdx + 1, closeIdx);
  const alts = splitTopLevel(inner, sep).map(compileGlobBody);
  return { fragment: `(?:${alts.join('|')})`, nextIndex: closeIdx + 1 };
}

function consumeGlobToken(pattern, i) {
  if (pattern.startsWith('/**/', i)) return { fragment: '/(?:[^/]+/)*', nextIndex: i + 4 };
  if (pattern.startsWith('/**', i) && i + 3 === pattern.length) {
    return { fragment: '/.*', nextIndex: i + 3 };
  }
  if (pattern.startsWith('**/', i)) return { fragment: '(?:[^/]+/)*', nextIndex: i + 3 };
  if (pattern.startsWith('**', i)) return { fragment: '.*', nextIndex: i + 2 };

  const ch = pattern[i];
  if (ch === '@' && pattern[i + 1] === '(') {
    const group = compileGroup(pattern, i + 1, '(', ')', '|');
    if (group) return group;
  }
  if (ch === '{') {
    const group = compileGroup(pattern, i, '{', '}', ',');
    if (group) return group;
  }
  if (ch === '*') return { fragment: '[^/]*', nextIndex: i + 1 };
  if (ch === '?') return { fragment: '[^/]', nextIndex: i + 1 };

  return { fragment: REGEX_META_RE.test(ch) ? `\\${ch}` : ch, nextIndex: i + 1 };
}

function compileGlobBody(pattern) {
  if (pattern === '/**') return '/.*';
  let out = '';
  let i = 0;
  while (i < pattern.length) {
    const token = consumeGlobToken(pattern, i);
    out += token.fragment;
    i = token.nextIndex;
  }
  return out;
}

/**
 * Compiles an absolute URL glob (without leading `!`) into a cached RegExp.
 * @param {string} glob
 * @returns {RegExp}
 */
function globToRegExp(glob) {
  let re = compiledGlobCache.get(glob);
  if (!re) {
    re = new RegExp(`^${compileGlobBody(glob)}$`);
    compiledGlobCache.set(glob, re);
  }
  return re;
}

/**
 * Evaluates whether a redirect, rewrite, or header rule matches a request path.
 * @param {string} urlPath - Request URL pathname
 * @param {{ glob?: string, source?: string, regex?: string }} rule - Hosting rule
 * @returns {boolean}
 */
function matchesRule(urlPath, rule) {
  const cleanPath = toUrlGlob(urlPath);
  const glob = rule.glob || rule.source;
  if (glob) {
    const normalized = toUrlGlob(glob);
    return normalized.startsWith('!')
      ? !globToRegExp(normalized.slice(1)).test(cleanPath)
      : globToRegExp(normalized).test(cleanPath);
  }
  return rule.regex ? new RegExp(rule.regex).test(cleanPath) : false;
}

/**
 * Collects all response headers matching `pathname` from firebase.json rules.
 */
function collectMatchingHeaders(pathname, rules = []) {
  return rules.filter((rule) => matchesRule(pathname, rule)).flatMap((rule) => rule.headers ?? []);
}

/**
 * Normalizes `source` globs on a list of firebase.json header rules.
 */
function normalizeHeaderRules(rules = []) {
  return (Array.isArray(rules) ? rules : []).map((rule) => ({
    ...rule,
    source: rule.source ? toUrlGlob(rule.source) : undefined,
  }));
}

/**
 * Creates middleware applying firebase.json `headers` rules right before `writeHead`.
 */
function createHeadersMiddleware(rules = []) {
  const normalizedRules = normalizeHeaderRules(rules);

  return (req, res, next) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    const headers = collectMatchingHeaders(pathname, normalizedRules);
    if (headers.length > 0) {
      const writeHead = res.writeHead;
      res.writeHead = function (...args) {
        headers.forEach(({ key, value }) => this.setHeader(key, value));
        return writeHead.apply(this, args);
      };
    }
    next();
  };
}

function consumeStringToken(text, start) {
  let i = start + 1;
  while (i < text.length) {
    if (text[i] === '\\') {
      i += 2;
      continue;
    }
    if (text[i] === '"') return { chunk: text.slice(start, i + 1), nextIndex: i + 1 };
    i++;
  }
  return { chunk: text.slice(start), nextIndex: text.length };
}

/**
 * Removes `//` and `/* *\/` comments from JSONC text while preserving strings.
 * @param {string} text
 * @returns {string}
 */
function stripJsonComments(text) {
  let result = '';
  let i = 0;

  while (i < text.length) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      const token = consumeStringToken(text, i);
      result += token.chunk;
      i = token.nextIndex;
    } else if (char === '/' && next === '/') {
      const nl = text.indexOf('\n', i + 2);
      i = nl === -1 ? text.length : nl;
    } else if (char === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end === -1 ? text.length : end + 2;
    } else {
      result += char;
      i++;
    }
  }
  return result;
}

/**
 * Reads the single-site `hosting` configuration from firebase.json.
 * @param {string} [configPath]
 * @returns {Record<string, unknown>}
 */
function loadHostingConfig(configPath = DEFAULT_CONFIG_PATH) {
  const raw = fs.readFileSync(configPath, 'utf8');
  const { hosting } = JSON.parse(stripJsonComments(raw));

  if (!hosting || Array.isArray(hosting) || typeof hosting.public !== 'string') {
    throw new Error(`Expected a single "hosting" entry with a "public" directory in ${configPath}`);
  }
  return hosting;
}

module.exports = {
  DEFAULT_CONFIG_PATH,
  toUrlGlob,
  globToRegExp,
  matchesRule,
  collectMatchingHeaders,
  normalizeHeaderRules,
  createHeadersMiddleware,
  stripJsonComments,
  loadHostingConfig,
};
