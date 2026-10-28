// Release inputs must be regular files under a real, unlinked workspace root.
import { lstatSync, realpathSync, readdirSync, readFileSync } from 'node:fs';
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
