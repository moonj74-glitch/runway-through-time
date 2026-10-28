// The delivered ZIP: contents are right, planning documents never sit in site/, and the extracted site/
// plays both on its own and nested at games/runway-through-time/ as in Jason's arcade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, startServer, newProfile, startBrief, equip, walkAndJudge } from './helpers.mjs';
import { GAME_VERSION } from '../../site/js/content/index.js';

const zip = fileURLToPath(new URL(`../../dist/runway-through-time-site-v${GAME_VERSION}.zip`, import.meta.url));

test('ZIP contents and standalone + nested play', { skip: !existsSync(zip) && 'run tools/package.mjs first', timeout: 180000 }, async () => {
  const list = execFileSync('unzip', ['-Z1', zip]).toString().split('\n').filter(Boolean);
  for (const must of ['site/index.html', 'site/sw.js', 'site/sw-assets.js', 'site/_headers', 'site/manifest.webmanifest', 'site/privacy.html', 'site/js/main.js', 'CLAUDE.md', 'README.md', 'docs/sources.md', 'docs/fit-conflicts.md', 'docs/content-flags.md', 'tools/test/scorer-fixtures.test.mjs']) {
    assert.ok(list.includes(must), `missing ${must}`);
  }
  assert.ok(!list.some((f) => f.startsWith('site/') && /planning|pitch|rtv5|\.md$/i.test(f)), 'no planning or markdown files inside site/');
  assert.ok(!list.some((f) => f.startsWith('dist/') || f.includes('/.out/') || f.startsWith('.git/') || f.includes('node_modules')), 'no build output, git or modules');
  const dir = mkdtempSync(join(tmpdir(), 'rtt-zip-'));
  execFileSync('unzip', ['-q', zip, '-d', dir]);
  const site = join(dir, 'site');
  assert.ok(readdirSync(site).includes('index.html'));
  const browser = await chromium.launch();
  try {
    for (const prefix of ['/', '/games/runway-through-time/']) {
      const srv = await startServer({ root: site, prefix });
      const context = await browser.newContext();
      const page = await context.newPage();
      const problems = [];
      page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
      await page.goto(`http://127.0.0.1:${srv.port}${prefix}`);
      await page.waitForSelector('#play');
      await newProfile(page, 'Zip');
      await startBrief(page, 'HA');
      await equip(page, [{ id: 'h-dress-beaded-silver' }, { id: 'h-coat-fur' }, { id: 'h-tstrap' }]);
      assert.ok((await walkAndJudge(page)) > 0);
      assert.deepEqual(problems, [], prefix);
      await context.close();
      await srv.close();
    }
  } finally {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
