// Builds the versioned delivery ZIP: the deployable site/ plus the source, tests and docs.
// The planning documents stay in docs/planning (unchanged, with SHA256SUMS) and never go into site/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, existsSync, lstatSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { GAME_VERSION } from '../site/js/content/index.js';
import { regularFiles, checkedPath } from './lib/files.mjs';
import { publicFiles } from './lib/public-files.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const include = ['site', 'tools', 'docs', 'CLAUDE.md', 'README.md', 'package.json', '.gitignore'];
// Reject links before generating or writing any release output.
regularFiles(root, include);
publicFiles(join(root, 'site'));
execFileSync(process.execPath, [join(root, 'tools/gen-sw-assets.mjs')], { stdio: 'inherit' });

// nothing private or generated may sit inside site/
const files = regularFiles(root, include);
const forbidden = files.filter((f) => f.startsWith('site/') && (/\.(md|zip)$/i.test(f) || /pitch|rtv5|planning/i.test(f)));
if (forbidden.length) throw new Error(`site/ contains files that must not ship: ${forbidden.join(', ')}`);

const dist = join(root, 'dist');
if (existsSync(dist)) { checkedPath(root, dist); if (!lstatSync(dist).isDirectory()) throw new Error('dist must be an ordinary directory'); }
mkdirSync(dist, { recursive: true });
const name = `runway-through-time-site-v${GAME_VERSION}.zip`;
const zip = join(dist, name);
if (existsSync(zip)) rmSync(zip);
const manifest = files.filter((f) => !f.startsWith('tools/e2e/.out/') && !f.endsWith('/.DS_Store'));
for (const file of manifest) checkedPath(root, join(root, file));
// No recursive roots. -y also prevents dereferencing a link introduced after preflight.
execFileSync('zip', ['-X', '-y', '-q', zip, ...manifest.map((f) => `./${f}`)], { cwd: root, stdio: 'inherit' });
const hash = createHash('sha256').update(readFileSync(zip)).digest('hex');
console.log(`${name}\nSHA-256 ${hash}\n${statSync(zip).size} bytes`);
