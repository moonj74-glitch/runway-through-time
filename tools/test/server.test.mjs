import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { request } from 'node:http';
import { serve } from '../lib/serve.mjs';

test('static helper rejects malformed URLs and sibling traversal without losing service', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'runway-server-'));
  const root = join(dir, 'site');
  mkdirSync(root); mkdirSync(join(dir, 'site-private'));
  writeFileSync(join(root, 'index.html'), 'healthy');
  writeFileSync(join(root, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
  writeFileSync(join(dir, 'site-private', 'secret.txt'), 'must stay outside');
  const server = await serve(root);
  const fetch = (path, method = 'GET') => new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: server.port, path, method }, (res) => {
      let body = ''; res.setEncoding('utf8'); res.on('data', (s) => body += s);
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    }); req.on('error', reject); req.end();
  });
  try {
    assert.equal((await fetch('/%E0%A4%A')).status, 400);
    assert.equal((await fetch('/%00')).status, 400);
    assert.equal((await fetch('/%5c..%5csite-private%5csecret.txt')).status, 400);
    assert.equal((await fetch('/%2e%2e%2fsite-private/secret.txt')).status, 404);
    assert.equal((await fetch('/_headers')).status, 404);
    assert.equal((await fetch('/', 'POST')).status, 405);
    const ok = await fetch('/');
    assert.equal(ok.status, 200); assert.equal(ok.body, 'healthy');
    assert.equal(ok.headers['x-content-type-options'], 'nosniff');
    const head = await fetch('/', 'HEAD');
    assert.equal(head.status, 200); assert.equal(head.body, '');
  } finally {
    await server.close();
    const target = realpathSync(dir);
    assert.equal(dirname(target), realpathSync(tmpdir()));
    assert.ok(basename(target).startsWith('runway-server-'));
    rmSync(target, { recursive: true, force: true });
  }
});
