// Import worker: parses and validates untrusted backup text away from the UI thread.
import { decodeImport } from './validate.js';
import { prepareRestore } from './restore.js';

self.onmessage = async (e) => {
  if (e?.data?.kind === 'restore') { self.postMessage(await prepareRestore(e.data)); return; }
  const text = e && e.data && e.data.text;
  const res = decodeImport(text);
  self.postMessage(res.ok ? { ok: true, profile: res.profile, summary: res.summary } : { ok: false, error: res.error });
};
