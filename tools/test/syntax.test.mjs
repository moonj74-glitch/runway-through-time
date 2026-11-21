// Every site script parses. Unit tests only import the pure modules, so a typo in a screen file would
// otherwise reach the browser tests (or a player) as a blank "Loading" page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = fileURLToPath(new URL('../../site/', import.meta.url));
const scripts = readdirSync(SITE, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => join(SITE, f));

test('every site script parses', () => {
  assert.ok(scripts.length > 40);
  const bad = scripts.filter((f) => { try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); return false; } catch { return true; } });
  assert.deepEqual(bad, []);
});
