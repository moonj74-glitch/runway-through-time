// Used in the worker (and prepareWrite also in the page, only when it is being left: store.js finishNow): authenticate local identity, then validate and serialize the finalized save once.
import { validateProfile, MAX_TEXT_BYTES, safeParse } from './validate.js';
import { authorizeReplacement } from './pin.js';
import { FORMAT_VERSION, closeStaleShows } from '../core/game.js';

export function localProfile(raw, id) {
  try {
    if (typeof raw !== 'string' || raw.length > MAX_TEXT_BYTES) return null;
    const result = validateProfile(safeParse(raw));
    return result.ok && result.profile.profileId === id ? result.profile : null;
  } catch { return null; }
}

// Sequence numbers are local concurrency metadata, not imported progress. Legacy
// ceiling-valued records roll over under the writer lock and exact-byte race checks.
export function nextSaveSeq(current) {
  return Number.isSafeInteger(current) && current >= 0 && current < Number.MAX_SAFE_INTEGER ? current + 1 : 1;
}

export function prepareWrite({ profile, mainRaw, backupRaw, writer, lastSeq, create }) {
  try {
    if (!profile || !/^p-[a-z0-9]+$/.test(profile.profileId)) return { ok: false, reason: 'invalid' };
    if (create && (mainRaw !== null || backupRaw !== null)) return { ok: false, reason: 'exists' };
    const current = localProfile(mainRaw, profile.profileId);
    if (!create && (!current || current.saveSeq !== lastSeq || profile.saveSeq !== current.saveSeq)) return { ok: false, reason: 'stale' };
    // every write carries the current format (version 1 profiles move up on their next save)
    const next = { ...profile, formatVersion: FORMAT_VERSION, saveSeq: nextSaveSeq(current?.saveSeq), writer };
    if (!validateProfile(next).ok) return { ok: false, reason: 'invalid' };
    const text = JSON.stringify(next);
    // The previous progress keeps the CURRENT PIN, in the same verified transaction.
    const previous = current ? JSON.stringify({ ...current, pin: next.pin }) : null;
    if (text.length > MAX_TEXT_BYTES || (previous && previous.length > MAX_TEXT_BYTES)) return { ok: false, reason: 'invalid' };
    return { ok: true, profile: next, text, backupRaw: previous };
  } catch { return { ok: false, reason: 'invalid' }; }
}

export async function prepareRestore({ snapshot, mainRaw, backupRaw, writer, pin = null }) {
  try {
    if (!snapshot || !/^p-[a-z0-9]+$/.test(snapshot.profileId)) return { ok: false, reason: 'invalid' };
    const main = localProfile(mainRaw, snapshot.profileId);
    const backup = main ? null : localProfile(backupRaw, snapshot.profileId);
    const destination = main || backup;
    const authorized = await authorizeReplacement(snapshot, destination, pin);
    if (!authorized.ok) return { ok: false, reason: 'pin' };
    const incoming = { ...authorized.profile, saveSeq: nextSaveSeq(destination?.saveSeq), writer };
    const checked = validateProfile(incoming);
    if (!checked.ok) return { ok: false, reason: 'invalid' };
    // Validate before normalization. Include version closure in the same verified
    // transaction so a second write cannot displace the previous-good backup.
    const { profile: next, changed } = closeStaleShows(incoming);
    if (changed && !validateProfile(next).ok) return { ok: false, reason: 'invalid' };
    const text = JSON.stringify(next);
    if (text.length > MAX_TEXT_BYTES) return { ok: false, reason: 'invalid' };
    return { ok: true, profile: next, text, backupRaw: main ? mainRaw : null, versionClosed: changed };
  } catch { return { ok: false, reason: 'invalid' }; }
}
