// Release inputs must be regular files under a real, unlinked workspace root.
import { lstatSync, realpathSync, readdirSync, readFileSync, openSync, writeFileSync, fsyncSync, closeSync, renameSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve, relative, isAbsolute, sep, join } from 'node:path';

export function checkedPath(root, path) {
  const base = resolve(root), file = resolve(path);
  const rel = relative(base, file);
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error('Path escapes approved root');
  let current = base;
  for (const part of ['', ...rel.split(sep).filter(Boolean)]) {
    if (part) current = join(current, part);
    if (lstatSync(current).isSymbolicLink()) throw new Error(`Linked release input refused: ${current}`);
  }
  const canonical = relative(realpathSync(base), realpathSync(file));
  if (canonical === '..' || canonical.startsWith(`..${sep}`) || isAbsolute(canonical)) throw new Error('Resolved path escapes approved root');
  return file;
}

export function regularFiles(root, entries = ['.']) {
  const out = [];
  function walk(path) {
    const file = checkedPath(root, path), info = lstatSync(file);
    if (info.isDirectory()) for (const name of readdirSync(file).sort()) walk(join(file, name));
    else if (info.isFile()) out.push(relative(resolve(root), file).split(sep).join('/'));
    else throw new Error(`Non-regular release input refused: ${file}`);
  }
  for (const entry of entries) walk(resolve(root, entry));
  return out;
}

export function readCheckedFile(root, name) {
  const file = checkedPath(root, resolve(root, name));
  if (!lstatSync(file).isFile()) throw new Error('Expected a regular release file');
  return readFileSync(file);
}

// Release directories must remain maintainer-controlled. A fresh exclusive file
// is written through its descriptor, then renamed over the destination entry.
// A final-component link introduced after validation is replaced, never followed.
export function replaceGeneratedFile(root, name, text) {
  if (name !== 'sw-assets.js') throw new Error('Unexpected generated output');
  const base = checkedPath(root, root);
  const temp = join(base, `.rtt-manifest-${randomUUID()}.tmp`);
  let fd, failed = true;
  try {
    fd = openSync(temp, 'wx', 0o600);
    writeFileSync(fd, text, 'utf8'); fsyncSync(fd);
    closeSync(fd); fd = undefined;
    checkedPath(root, root);
    renameSync(temp, join(base, name));
    failed = false;
  } finally {
    // A clean-up error never replaces the error that caused it.
    try { if (fd !== undefined) closeSync(fd); } catch(e) { if(!failed) throw e; }
    try { unlinkSync(temp); } catch(e) { if(!failed && e.code !== 'ENOENT') throw e; }
  }
}
