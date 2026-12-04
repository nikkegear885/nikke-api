# Isolated seed/session renewal test

This branch is not a production release. Production and the current test site both use the same live Worker, so neither live URL is changed.

## What changes
- When SESSION_SEED_LOGIN_MODE=true, the original login token and its actual expiry are read from server-only secrets. The first game session is obtained from Login and the returned token is stored in KV; the original token is never written as a game-session record.
- Subsequent requests reuse that session. Rejected session recovery uses the immutable original seed, not the most recently issued cookie.
- A missing/expired seed or missing returned cookie fails closed; no existing KV record is replaced on failed login.
- Concurrent renewals in one isolate are coalesced. Cross-isolate login concurrency is not yet guaranteed.
- Public viewer credentials and owner credentials remain separated; expiry is included in the verification fingerprint. The existing public/private proof requirement remains unchanged.

## Deployment gates
1. Do not merge this branch to main or point the current test site at this Worker yet.
2. Create the dedicated nikke-private-api-session-test Worker and its own KV namespace. Replace the placeholder ID in the branch's wrangler.toml only. Never use production's KV namespace or deployment name.
3. Before performing any actual login, establish an independent authorized test identity or establish that using the same identity cannot invalidate production sessions. Separate KV alone does not establish upstream session isolation.
4. Supply the genuine original credentials and actual expiry (epoch seconds) for that identity using Cloudflare secrets only, including BLABLALINK_GAME_EXPIRE_TIME (viewer: PUBLIC_BLABLALINK_GAME_EXPIRE_TIME). Never put real credentials in GitHub, browser code, screenshots or chat. Do not synthesize expiration.
5. Validate first login, recovery after a rejected game session, actual expiry behavior, and public/private controls. Enable public service and automatic verification only after these checks. Do not return stale data as a fresh sync.
6. Only after the isolated Worker is verified, change the test-site connection module to that exact origin. Do not change production site or Worker.

## Offline tests
`node --test test/seed-session-renewal.test.mjs`

Mocks only. No upstream request, actual secret, production deployment or profile data is needed.
