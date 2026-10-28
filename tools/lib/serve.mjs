// A tiny static server for tests. It applies site/_headers (the same rules Netlify and Cloudflare Pages use),
// so browser tests run under the real Content-Security-Policy and anti-framing headers.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, realpathSync } from 'node:fs';
import { join, extname, resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };

export function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { cur = { path: line.trim(), headers: {} }; rules.push(cur); continue; }
    const i = line.indexOf(':');
    if (cur && i > 0) cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return rules;
}

function matches(pattern, path) {
  if (pattern === '/*') return true;
  if (pattern.endsWith('/*')) return path.startsWith(pattern.slice(0, -1));
  return pattern === path;
}

// prefix lets the site be served at a sub-path, as it would be inside Jason's arcade (games/runway-through-time/).
export function serve(root, { port = 0, prefix = '/', headers = true, log = null } = {}) {
  root = realpathSync(resolve(root));
  const contained = (file) => {
    const rel = relative(root, file);
    return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
  };
  const rules = headers && existsSync(join(root, '_headers')) ? parseHeaders(readFileSync(join(root, '_headers'), 'utf8')) : [];
  const server = createServer((req, res) => {
    const reject = (status, text) => { res.writeHead(status); res.end(text); };
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD'); reject(405, 'method not allowed'); return;
    }
    let url, rel;
    try {
      url = new URL(req.url, 'http://x');
      rel = decodeURIComponent(url.pathname.slice(prefix.length - 1));
    } catch { reject(400, 'bad request'); return; }
    if (log) log(req.method, url.pathname);
    if (!url.pathname.startsWith(prefix)) { res.writeHead(404); res.end('not found'); return; }
    if (rel.includes('\\') || rel.includes('\0')) { reject(400, 'bad request'); return; }
    if (rel.endsWith('/')) rel += 'index.html';
    let file;
    try {
      file = resolve(root, `.${rel}`);
      if (!contained(file)) { reject(404, 'not found'); return; }
      file = realpathSync(file);
      if (!contained(file) || !statSync(file).isFile() || file === join(root, '_headers')) { reject(404, 'not found'); return; }
    } catch { reject(404, 'not found'); return; }
    const h = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' };
    for (const r of rules) if (matches(r.path, rel)) Object.assign(h, r.headers);
    delete h['Strict-Transport-Security'];
    try {
      const body = req.method === 'HEAD' ? null : readFileSync(file);
      res.writeHead(200, h); res.end(body);
    } catch { reject(404, 'not found'); }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port, close: () => new Promise((r) => server.close(r)) })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = process.argv[2] || 'site';
  const port = Number(process.argv[3] || 8080);
  serve(root, { port }).then((s) => console.log(`serving ${root} at http://127.0.0.1:${s.port}/`));
}
