// Import worker: parses and validates untrusted backup text away from the UI thread.
import { decodeImport } from './validate.js';

self.onmessage = (e) => {
  const text = e && e.data && e.data.text;
  const res = decodeImport(text);
  self.postMessage(res.ok ? { ok: true, profile: res.profile, summary: res.summary } : { ok: false, error: res.error });
};
