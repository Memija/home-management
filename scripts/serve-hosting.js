/**
 * Serves the production build the same way Firebase Hosting does in production.
 *
 * Pure Node.js implementation (zero third-party dependencies) of the `hosting`
 * section of firebase.json: cleanUrls, trailingSlash redirects, static files,
 * rewrites, response headers, and gzip/brotli compression.
 *
 * Usage: node scripts/serve-hosting.js   (PORT defaults to 4000)
 */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');
const {
  DEFAULT_CONFIG_PATH,
  toUrlGlob,
  globToRegExp,
  matchesRule,
  collectMatchingHeaders,
  normalizeHeaderRules,
  createHeadersMiddleware,
  stripJsonComments,
  loadHostingConfig,
} = require('./hosting-rules.js');

const DEFAULT_PORT = 4000;
const READY_MESSAGE = 'Firebase Hosting emulation listening on';
const MIN_COMPRESS_BYTES = 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.traineddata': 'application/octet-stream',
};

const COMPRESSIBLE_RE =
  /^(?:text\/|application\/(?:javascript|json|xml|manifest\+json|wasm)|image\/svg\+xml)/i;

function resolveSafeFile(publicDir, urlPath) {
  const relative = urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(publicDir, relative);
  if (fullPath !== publicDir && !fullPath.startsWith(publicDir + path.sep)) {
    return null;
  }
  try {
    return fs.statSync(fullPath).isFile() ? fullPath : null;
  } catch {
    return null;
  }
}

function resolveStaticAsset(publicDir, pathname, cleanUrls) {
  if (pathname === '/' || pathname.endsWith('/')) {
    return resolveSafeFile(publicDir, path.posix.join(pathname, 'index.html'));
  }

  const exact = resolveSafeFile(publicDir, pathname);
  if (exact) return exact;

  if (cleanUrls) {
    const withHtml = resolveSafeFile(publicDir, `${pathname}.html`);
    if (withHtml) return withHtml;
  }

  return resolveSafeFile(publicDir, path.posix.join(pathname, 'index.html'));
}

function compressBody(rawBody, contentType, acceptEncoding) {
  if (rawBody.length < MIN_COMPRESS_BYTES || !COMPRESSIBLE_RE.test(contentType)) {
    return { body: rawBody, encoding: null };
  }
  if (/\bbr\b/i.test(acceptEncoding)) {
    return { body: zlib.brotliCompressSync(rawBody), encoding: 'br' };
  }
  if (/\bgzip\b/i.test(acceptEncoding)) {
    return { body: zlib.gzipSync(rawBody), encoding: 'gzip' };
  }
  return { body: rawBody, encoding: null };
}

function sendFileResponse({ req, res, filePath, statusCode, headerRules, pathname }) {
  const rawBody = fs.readFileSync(filePath);
  const defaultType =
    MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';

  res.setHeader('Content-Type', defaultType);
  for (const { key, value } of collectMatchingHeaders(pathname, headerRules)) {
    res.setHeader(key, value);
  }

  const effectiveType = String(res.getHeader('Content-Type') || defaultType);
  const { body, encoding } = compressBody(
    rawBody,
    effectiveType,
    String(req.headers['accept-encoding'] || ''),
  );
  if (encoding) {
    res.setHeader('Content-Encoding', encoding);
    res.setHeader('Vary', 'Accept-Encoding');
  }

  res.setHeader('Content-Length', body.length);
  res.writeHead(statusCode);
  res.end(req.method === 'HEAD' ? undefined : body);
}

function sendTextStatus(res, statusCode, message) {
  res.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

function tryHandleRedirect(res, pathname, search, redirects, trailingSlash) {
  for (const redirect of redirects) {
    if (matchesRule(pathname, redirect) && redirect.destination) {
      res.writeHead(redirect.type || 301, { Location: redirect.destination });
      res.end();
      return true;
    }
  }
  if (trailingSlash === false && pathname.length > 1 && pathname.endsWith('/')) {
    res.writeHead(301, { Location: pathname.replace(/\/+$/, '') + search });
    res.end();
    return true;
  }
  return false;
}

function tryHandleRewrite({ req, res, pathname, rewrites, publicDir, cleanUrls, headerRules }) {
  for (const rewrite of rewrites) {
    if (!matchesRule(pathname, rewrite) || !rewrite.destination) continue;
    const isNotFound = path.posix.basename(rewrite.destination) === '404.html';
    const destFile = resolveStaticAsset(publicDir, rewrite.destination, cleanUrls);
    if (destFile) {
      sendFileResponse({
        req,
        res,
        filePath: destFile,
        statusCode: isNotFound ? 404 : 200,
        headerRules,
        pathname,
      });
      return true;
    }
    if (isNotFound) {
      sendTextStatus(res, 404, 'Not Found');
      return true;
    }
  }
  return false;
}

function buildHostingContext(hosting, publicDir) {
  return {
    publicDir,
    cleanUrls: Boolean(hosting.cleanUrls),
    trailingSlash: hosting.trailingSlash,
    redirects: Array.isArray(hosting.redirects) ? hosting.redirects : [],
    rewrites: Array.isArray(hosting.rewrites) ? hosting.rewrites : [],
    headerRules: normalizeHeaderRules(hosting.headers),
  };
}

function decodeRequestPath(rawUrl) {
  const parsedUrl = new URL(rawUrl ?? '/', 'http://localhost');
  try {
    return { pathname: decodeURIComponent(parsedUrl.pathname), search: parsedUrl.search };
  } catch {
    return null;
  }
}

function sendNotFoundResponse(req, res, ctx, pathname) {
  const notFoundFile = resolveSafeFile(ctx.publicDir, '/404.html');
  if (notFoundFile) {
    sendFileResponse({
      req,
      res,
      filePath: notFoundFile,
      statusCode: 404,
      headerRules: ctx.headerRules,
      pathname,
    });
    return;
  }
  sendTextStatus(res, 404, 'Not Found');
}

function handleHostingRequest(req, res, ctx) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendTextStatus(res, 405, 'Method Not Allowed');
  }
  const target = decodeRequestPath(req.url);
  if (!target) return sendTextStatus(res, 400, 'Bad Request');

  const { pathname, search } = target;
  if (tryHandleRedirect(res, pathname, search, ctx.redirects, ctx.trailingSlash)) return;

  const staticFile = resolveStaticAsset(ctx.publicDir, pathname, ctx.cleanUrls);
  if (staticFile) {
    return sendFileResponse({
      req,
      res,
      filePath: staticFile,
      statusCode: 200,
      headerRules: ctx.headerRules,
      pathname,
    });
  }

  if (tryHandleRewrite({ req, res, pathname, ...ctx })) return;
  sendNotFoundResponse(req, res, ctx, pathname);
}

function createHostingRequestHandler(hosting, publicDir) {
  const ctx = buildHostingContext(hosting, publicDir);
  return (req, res) => handleHostingRequest(req, res, ctx);
}

/**
 * Starts a local server that mirrors Firebase Hosting for the given config.
 */
function startHostingServer({
  port = DEFAULT_PORT,
  configPath = DEFAULT_CONFIG_PATH,
  cwd = process.cwd(),
} = {}) {
  const hosting = loadHostingConfig(configPath);
  const publicDir = path.resolve(cwd, hosting.public);

  if (!fs.existsSync(publicDir)) {
    return Promise.reject(
      new Error(`Build output not found at ${publicDir}. Run "npm run build" first.`),
    );
  }

  const server = http.createServer(createHostingRequestHandler(hosting, publicDir));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, 'localhost', () => {
      server.off('error', reject);
      resolve(server);
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || DEFAULT_PORT;
  startHostingServer({ port })
    .then((server) => {
      console.info(`${READY_MESSAGE} http://localhost:${server.address().port}`);
    })
    .catch((error) => {
      console.error('Failed to start Firebase Hosting emulation:', error.message);
      process.exit(1);
    });
}

module.exports = {
  stripJsonComments,
  toUrlGlob,
  globToRegExp,
  matchesRule,
  createHeadersMiddleware,
  loadHostingConfig,
  startHostingServer,
  READY_MESSAGE,
};
