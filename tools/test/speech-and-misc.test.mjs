import test from 'node:test';
import assert from 'node:assert/strict';
import { chunks } from '../../site/js/audio/speech.js';
import { parseHeaders } from '../lib/serve.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

test('read-aloud speaks in chunks of about 160 characters, on sentence boundaries where possible', () => {
  const text = 'One two three. '.repeat(40) + 'A'.repeat(10) + ' ' + 'word '.repeat(80);
  const c = chunks(text);
  assert.ok(c.length > 3);
  for (const x of c) assert.ok(x.length <= 160, x.length);
  assert.equal(c.join(' ').replace(/\s+/g, ' ').trim(), text.replace(/\s+/g, ' ').trim());
});

test('_headers sets a strict CSP, anti-framing and no third-party sources', () => {
  const rules = parseHeaders(readFileSync(new URL('../../site/_headers', import.meta.url), 'utf8'));
  const all = rules.find((r) => r.path === '/*').headers;
  assert.match(all['Content-Security-Policy'], /default-src 'self'/);
  assert.match(all['Content-Security-Policy'], /frame-ancestors 'none'/);
  assert.match(all['Content-Security-Policy'], /object-src 'none'/);
  assert.doesNotMatch(all['Content-Security-Policy'], /unsafe-inline|unsafe-eval|https?:/);
  assert.equal(all['X-Frame-Options'], 'DENY');
  assert.equal(all['X-Content-Type-Options'], 'nosniff');
  assert.equal(all['Referrer-Policy'], 'no-referrer');
  assert.match(all['Permissions-Policy'], /camera=\(\)/);
  assert.match(all['Permissions-Policy'], /microphone=\(\)/);
});

test('the site has no external URLs, trackers or remote dependencies in code, styles or pages', async () => {
  const { readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const root = fileURLToPath(new URL('../../site/', import.meta.url));
  const hits = [];
  (function walk(dir) {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!/\.(js|css|html|webmanifest)$/.test(f)) continue;
      const text = readFileSync(p, 'utf8');
      for (const m of text.matchAll(/https?:\/\/[^\s'"`)<]+/g)) if (!m[0].startsWith('http://www.w3.org/')) hits.push(`${f}: ${m[0]}`);
    }
  })(root);
  assert.deepEqual(hits, []);
});
