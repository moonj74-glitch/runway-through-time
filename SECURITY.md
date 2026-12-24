# Runway Through Time security boundary

This is an offline-capable, single-player static game. There is no server account, shared economy,
payment, multiplayer, analytics, or remote profile API. Nicknames and progress remain in the browser
until the player explicitly exports a plaintext backup, Save Code, or photo. A four-digit PIN is a
casual shared-device UI gate, not encryption or protection from developer tools or possession of a
plaintext export. Forgot-PIN/start-over is intentionally available with destructive confirmation.

## Deployment requirement

Production and first-playable test deployments must have their own dedicated HTTPS origin/subdomain,
with only this game's reviewed files. Mixed-trust sibling applications on the same origin are not a
supported deployment. Paths do not isolate localStorage, Web Locks, or CacheStorage. The host is
GitHub Pages (never Netlify). It does not apply `site/_headers`, so the CSP written into `index.html` is the one
that counts, and the header-only rules (anti-framing, nosniff) are not delivered; verify the CSP and HTTPS
before handing the link to players. Keep the domain stable across updates. Never upload planning
documents, tests, private fixtures, or exported profiles to the public site.

## Save replacement

Imports are untrusted and bounded. Initial parsing and semantic checks run in a timed worker.
Replacement authenticates against valid main, otherwise valid internal backup, preserving that local
PIN. The storage layer independently repeats authentication in the worker, validates the finalized
snapshot, and serializes it before any write. Main and backup bytes must still match those checked
after the asynchronous operation. Cancellation, timeout, invalid data, and changed storage do not
write. Written bytes are compared exactly before adoption. There is no UI-thread semantic-validation
fallback. Listing, admission, recovery and ordinary gameplay writes also validate in bounded workers.
PIN changes update both recoverable records in the same verified transaction. Portable sequence
numbers are ignored when restoring: the locked local destination determines the next sequence,
with explicit rollover for legacy ceiling values. Exact-byte checks still reject concurrent changes.
Settings can restore only its currently open profile. A backup for a different profile is refused
before destination lookup or lock acquisition; restore it from Profiles after switching out. This
keeps the active profile's writer ownership intact on success, cancellation and failure paths.
The storage layer also refuses another open while a writer is active or being acquired. Switching
profiles requires an explicit close, so overlapping UI operations cannot silently release that writer.
Asynchronous commit results are bound to the active admission generation and profile ID. Closing or
replacing an admission invalidates older results before they can restore pending state or exports.
Pending export controls require a matching currently admitted profile.

## Release tooling

Run packaging only in a maintainer-controlled workspace with parent directories kept private to that
operator for the entire operation. Generated manifests are written to a fresh exclusive file via its
descriptor, flushed, and atomically renamed over the output entry; final-component links are never
opened for destructive writes. The release tools are not a sandbox for a hostile concurrent operator.

## Remaining platform acceptance

Physical iPhone/iPad/Safari behavior and OS speech-provider networking require device testing.
Browser viewport checks do not establish physical-device compatibility. Content/history verification
and reward holds are documented in `docs/content-flags.md`; security approval does not settle them.
