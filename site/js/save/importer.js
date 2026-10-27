// Parses and validates untrusted backup text off the UI thread, with a timeout and a cancel.
// There is no synchronous fallback: if a worker can't start, the import is refused.
export const IMPORT_TIMEOUT_MS = 8000;

export function importInWorker(text, { timeoutMs = IMPORT_TIMEOUT_MS } = {}) {
  let worker;
  let timer;
  let settle;
  const promise = new Promise((resolve) => {
    settle = (v) => { clearTimeout(timer); try { worker && worker.terminate(); } catch { /* gone */ } resolve(v); };
    try {
      worker = new Worker(new URL('./import-worker.js', import.meta.url), { type: 'module' });
    } catch {
      resolve({ ok: false, error: 'This browser can\'t check a backup safely, so it wasn\'t imported.' });
      return;
    }
    worker.onmessage = (e) => settle(e.data);
    worker.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); settle({ ok: false, error: 'The backup checker stopped unexpectedly. Nothing was changed.' }); };
    timer = setTimeout(() => settle({ ok: false, error: 'Checking took too long, so it was stopped. Nothing was changed.', timeout: true }), timeoutMs);
    worker.postMessage({ text });
  });
  return { promise, cancel: () => settle && settle({ ok: false, error: 'Import cancelled. Nothing was changed.', cancelled: true }) };
}
