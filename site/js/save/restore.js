// Worker-only: authenticate local identity, then validate and serialize the finalized save once.
import { validateProfile, MAX_TEXT_BYTES } from './validate.js';
import { authorizeReplacement } from './pin.js';

function localProfile(raw, id) {
  try {
    if (typeof raw !== 'string' || raw.length > MAX_TEXT_BYTES) return null;
    const result = validateProfile(JSON.parse(raw));
    return result.ok && result.profile.profileId === id ? result.profile : null;
  } catch { return null; }
}

export async function prepareRestore({ snapshot, mainRaw, backupRaw, writer, pin = null }) {
  try {
    if (!snapshot || !/^p-[a-z0-9]+$/.test(snapshot.profileId)) return { ok: false, reason: 'invalid' };
    const main = localProfile(mainRaw, snapshot.profileId);
    const backup = main ? null : localProfile(backupRaw, snapshot.profileId);
    const destination = main || backup;
    const authorized = await authorizeReplacement(snapshot, destination, pin);
    if (!authorized.ok) return { ok: false, reason: 'pin' };
    const next = { ...authorized.profile, saveSeq: Math.max(destination?.saveSeq || 0, snapshot.saveSeq) + 1, writer };
    const checked = validateProfile(next);
    if (!checked.ok) return { ok: false, reason: 'invalid' };
    const text = JSON.stringify(next);
    if (text.length > MAX_TEXT_BYTES) return { ok: false, reason: 'invalid' };
    return { ok: true, profile: next, text, backupRaw: main ? mainRaw : null };
  } catch { return { ok: false, reason: 'invalid' }; }
}
