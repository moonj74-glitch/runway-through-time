// Parses and validates untrusted backup text off the UI thread, with a timeout and a cancel.
// There is no synchronous fallback: if a worker can't start, the import is refused.
export const IMPORT_TIMEOUT_MS = 8000;

function workerJob(message, { timeoutMs = IMPORT_TIMEOUT_MS, signal } = {}) {
  let worker;
  let timer;
  let settle;
  let finished = false;
  const abort = () => settle({ ok: false, reason: 'cancelled', error: 'Import cancelled. Nothing was changed.' });
  const promise = new Promise((resolve) => {
    settle = (v) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      try { worker && worker.terminate(); } catch { /* gone */ }
      resolve(v);
    };
    if (signal?.aborted) { abort(); return; }
    signal?.addEventListener('abort', abort, { once: true });
    try {
      worker = new Worker(new URL('./import-worker.js', import.meta.url), { type: 'module' });
    } catch {
      settle({ ok: false, reason: 'worker', error: 'This browser can\'t check a backup safely, so it wasn\'t imported.' });
      return;
    }
    worker.onmessage = (e) => settle(e.data);
    worker.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); settle({ ok: false, reason: 'worker', error: 'The backup checker stopped unexpectedly. Nothing was changed.' }); };
    timer = setTimeout(() => settle({ ok: false, reason: 'timeout', error: 'Checking took too long, so it was stopped. Nothing was changed.', timeout: true }), timeoutMs);
    try { worker.postMessage(message); } catch { settle({ ok: false, reason: 'worker', error: 'The backup checker could not start. Nothing was changed.' }); }
  });
  return { promise, cancel: () => settle && settle({ ok: false, error: 'Import cancelled. Nothing was changed.', cancelled: true }) };
}

export function importInWorker(text, options) {
  return workerJob({ text }, options);
}

export function prepareRestoreInWorker(request, options) {
  return workerJob({ ...request, kind: 'restore' }, options).promise;
}

export function validateRawInWorker(raw, id, options) {
  return workerJob({ kind: 'raw', raw, id }, options).promise;
}
export function validateInWorker(profile, options) {
  return workerJob({ kind: 'validate', profile }, options).promise;
}
export function prepareWriteInWorker(request, options) {
  return workerJob({ ...request, kind: 'write' }, options).promise;
}
