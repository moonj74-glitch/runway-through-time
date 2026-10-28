// Builds dist/runway-through-time-site-v0.1.0.zip: the deployable site/ plus the source, tests and docs.
// The planning documents stay in docs/planning (unchanged, with SHA256SUMS) and never go into site/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { GAME_VERSION } from '../site/js/content/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
execFileSync('node', [join(root, 'tools/gen-sw-assets.mjs')], { stdio: 'inherit' });

// nothing private or generated may sit inside site/
const forbidden = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(md|zip)$/i.test(f) || /pitch|rtv5|planning/i.test(f)) forbidden.push(p);
  }
})(join(root, 'site'));
if (forbidden.length) throw new Error(`site/ contains files that must not ship: ${forbidden.join(', ')}`);

const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });
const name = `runway-through-time-site-v${GAME_VERSION}.zip`;
const zip = join(dist, name);
if (existsSync(zip)) rmSync(zip);
const include = ['site', 'tools', 'docs', 'CLAUDE.md', 'README.md', 'package.json', '.gitignore'];
execFileSync('zip', ['-X', '-r', '-q', zip, ...include, '-x', 'tools/e2e/.out/*', '-x', '*/.DS_Store'], { cwd: root, stdio: 'inherit' });
const hash = createHash('sha256').update(readFileSync(zip)).digest('hex');
console.log(`${name}\nSHA-256 ${hash}\n${statSync(zip).size} bytes`);
