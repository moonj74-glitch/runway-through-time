// Import worker: parses and validates untrusted backup text away from the UI thread.
import { decodeImport, validateProfile } from './validate.js';
import { prepareRestore, prepareWrite, localProfile } from './restore.js';

self.onmessage = async (e) => {
  if (e?.data?.kind === 'restore') { self.postMessage(await prepareRestore(e.data)); return; }
  if (e?.data?.kind === 'write') { self.postMessage(prepareWrite(e.data)); return; }
  if (e?.data?.kind === 'validate') { self.postMessage(validateProfile(e.data.profile)); return; }
  if (e?.data?.kind === 'raw') {
    const profile = localProfile(e.data.raw, e.data.id);
    self.postMessage(profile ? { ok: true, profile } : { ok: false, reason: 'invalid', error: 'This save did not pass its checks.' }); return;
  }
  const text = e && e.data && e.data.text;
  const res = decodeImport(text);
  self.postMessage(res.ok ? { ok: true, profile: res.profile, summary: res.summary } : { ok: false, error: res.error });
};
