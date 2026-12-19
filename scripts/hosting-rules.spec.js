import { describe, expect, it, vi } from 'vitest';
import {
  collectMatchingHeaders,
  createHeadersMiddleware,
  globToRegExp,
  matchesRule,
  stripJsonComments,
  toUrlGlob,
} from './hosting-rules.js';

describe('hosting-rules', () => {
  it('should normalize relative, backslash, and negated globs', () => {
    expect(toUrlGlob('**')).toBe('/**');
    expect(toUrlGlob('assets\\*.js')).toBe('/assets/*.js');
    expect(toUrlGlob('!**/*.html')).toBe('!/**/*.html');
  });

  it('should match wildcard, single-char, extglob, brace, negation, and regex rules', () => {
    expect(globToRegExp('/**').test('/')).toBe(true);
    expect(matchesRule('/a1.txt', { source: '/a?.txt' })).toBe(true);
    expect(matchesRule('/a12.txt', { source: '/a?.txt' })).toBe(false);
    expect(matchesRule('/app.css', { source: '**/*.@(js|css)' })).toBe(true);
    expect(matchesRule('/sub/data.json', { source: '**/*.{env,json,yml}' })).toBe(true);
    expect(matchesRule('/api/v1/items', { regex: '^/api/v\\d+/' })).toBe(true);
    expect(matchesRule('/page', {})).toBe(false);
  });

  it('should collect matching headers and apply them in createHeadersMiddleware', () => {
    const rules = [
      { source: '**', headers: [{ key: 'X-Base', value: '1' }] },
      { source: '**/*.js', headers: [{ key: 'Cache-Control', value: 'immutable' }] },
    ];
    expect(collectMatchingHeaders('/main.js', rules)).toHaveLength(2);

    const middleware = createHeadersMiddleware(rules);
    const setHeader = vi.fn();
    const writeHead = vi.fn();
    const res = { setHeader, writeHead };
    const next = vi.fn();

    middleware({ url: '/main.js' }, res, next);
    expect(next).toHaveBeenCalledTimes(1);

    res.writeHead(200);
    expect(setHeader).toHaveBeenCalledWith('X-Base', '1');
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'immutable');
    expect(writeHead).toHaveBeenCalledWith(200);
  });

  it('should strip line and block JSONC comments while preserving strings', () => {
    const jsonc = '{\n // comment\n "url": "https://a.example/*x*/" /* block */\n}';
    expect(JSON.parse(stripJsonComments(jsonc))).toEqual({ url: 'https://a.example/*x*/' });
  });
});
