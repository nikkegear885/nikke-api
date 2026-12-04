# Shared Worker seed/session renewal candidate

One existing Worker and one existing KV namespace serve both sites. The branch uses the unmodified production wrangler.toml. Do not provision a second Worker, KV or account.

## Behavior
- By default the existing cookie-seeded renewal, storage keys, and verification fingerprints are unchanged.
- The public viewer can independently opt in via PUBLIC_SERVICE_SEED_LOGIN_MODE=true; the owner does not opt in.
- Store original login seed fields separately from the existing cookie fields: PUBLIC_BLABLALINK_LOGIN_SEED_TOKEN, _EXPIRES (actual epoch seconds), _OPENID, _UID, _CHANNELID. All must be from the same authorized public viewer's original login metadata, not the game-session cookie. Identity fields must match the existing viewer.
- Obtain the game session from the official login response; reuse the returned session; on rejection re-login with the original seed. No artificial expiry.
- New and legacy session records occupy different keys in the SAME KV. Failed login does not overwrite old records. Concurrent login is coalesced within one isolate only.
- A mode change invalidates the public/private verification fingerprint; live public sync stays blocked until the existing manual privacy check succeeds. This is intentional. No cached response is presented as current data.
- Separate records do not guarantee upstream simultaneous session validity. Reverting the flag preserves the old KV record but cannot guarantee that the old cookie remains accepted upstream.

## Rollout gates
1. Run offline CI and review the branch. No real credentials or live upstream login in tests.
2. Deploy the opt-in code to the existing Worker only after approval; leave flags disabled initially. Confirm the current public proof and both sites still work.
3. Add original seed fields via Cloudflare secrets only, with the flag still disabled. Never put actual values in GitHub/chat/screenshots. Confirm the metadata contains genuine original token, identity and expiration. If unavailable, do not activate.
4. Enable PUBLIC_SERVICE_SEED_LOGIN_MODE during a controlled maintenance window. Both sites use this same public API, so activation affects both. Existing two-account manual private/public verification is required. No third account required for this manual check.
5. Verify actual login, current data, and recovery. If unsuccessful, disable the flag and recheck/revalidate the previous viewer session. The original token itself can expire; automatic reissuance is not promised.

Offline: node --test test/seed-session-renewal.test.mjs
