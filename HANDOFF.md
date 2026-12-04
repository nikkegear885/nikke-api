# NIKKE 개인 API — 작업 인수인계 (2026-12-04 KST)

## 작업 중단 지점
- 사용자 요청: 오늘은 여기까지. 다음 작업은 다른 컴퓨터에서 잠시 진행 예정.
- 전체 진행률 추정 약 75%. 수치 자체는 작업량 추정이며 완료 판정은 실제 검사 기준.
- 비공개 개인 전용 API만 개발 중. 기존 본섭, 테섭 및 기존 Cloudflare Worker는 수정하지 않는다.
- 미식별 니케 1명(코드 5189, 리소스 ID 522)은 사용자 지시에 따라 나중에 확인한다.

## 저장소 및 서비스
- 개인 API: https://github.com/nikkegear885/nikke-api (private)
- 신규 Worker: nikke-private-api
- Worker URL: https://nikke-private-api.nikke-profile-verify.workers.dev
- 본섭: https://nikkegear885.github.io/nikke-/
- 테섭: https://nikkegear885.github.io/nikke-profile-auth-test/
- 신규 Worker의 Git 자동 배포: main, npx wrangler deploy. KV SERVICE_SESSION_KV 유지.
- 인증 정보와 API 키는 Cloudflare Secret에 보관. 값은 저장소, 인수인계 문서, 채팅, 캡처에 기록하지 않는다.

## 완료/검증된 내용
- 개인 인증, 소유자 프로필 한정 조회, 일본 서버(81), 보유 195명 및 상세 195명 수신 성공.
- 0.1.4에서 미식별 5명 중 4명 등록. 5189만 남음.
- 0.1.7 실서버: effect_decoder_selftest=True, 옵션 ID 116/116, 장착 슬롯 596/596, 누락 및 충돌 0. 전체 슬롯 2340, 빈 슬롯 1744, 조회 누락 0.
- 효과 ID의 문자열/숫자 불일치를 해결. 버전 지정 모듈 및 자체 검사 도입.
- 확인된 9종: 70005 우코 IncElementDmg; 70006 명중 StatAccuracyCircle(음수); 70007 장탄 StatAmmoLoad; 70008 공증 StatAtk; 70009 차댐 StatChargeDamage; 70010 차속 StatChargeTime(음수); 70011 크확 StatCritical; 70012 크뎀 StatCriticalDamage; 70013 방어 StatDef.
- 0.1.8 코드 커밋 89f0c225b1c800a95e4d540993f11245cb74df0a. 자동 테스트 성공: https://github.com/nikkegear885/nikke-api/actions/runs/47142761695
- 0.1.8에서는 각 장비 3줄별 decoded/empty/missing/unresolved 상태, 한국어 효과명, key, T단계, percent, 원본 수치와 타입을 overload_preview에 기록한다. 원본 수치/100, 명중 및 차속은 부호 반전. 9종 타입·수치 범위·단계·저장 타입 불일치 시 미해결 처리.
- 0.1.8 실서버 검사는 아직 실행하지 않았다. 실제 게임 화면과 대조도 남음. 잠금 여부는 확인되지 않았으므로 추정하지 않는다.
- 읽기 전용: apply_allowed=false, overload_options_verified=false. 미식별 1명으로 roster_complete=false인 상태는 예상되는 결과. 기존 데이터 덮어쓰기 금지.

## 다음 컴퓨터에서 시작할 단계
1. 같은 ChatGPT 계정 및 NIKKE Gear Manager 프로젝트, 필요시 본 GitHub 저장소에 로그인. 기존 PC의 소스 파일을 옮길 필요는 없다.
2. Cloudflare 신규 Worker Deployments에서 0.1.8 코드가 배포되었는지 확인(아래 health로 최종 확인).
3. 원래 안전하게 보관한 PRIVATE_API_KEY를 사용한다. 다른 컴퓨터에서 키를 가져올 수 없으면 Cloudflare Secret의 값을 다시 표시할 수 있다고 가정하지 말 것. 필요할 경우 사용자 승인 하에 새 키로 교체하고 안전하게 보관. 기존 키는 무효화된다. BlaBlaLink 세션용 Secret을 불필요하게 다시 등록하지 않는다.
4. Windows PowerShell에서 아래 명령을 실행하고 결과만 공유한다. 키나 세션 값은 공유하지 않는다.

```powershell
$base = "https://nikke-private-api.nikke-profile-verify.workers.dev"
$key = Read-Host "PRIVATE_API_KEY" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($key)
try {
    $headers = @{
        Authorization = "Bearer " + [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    }
    Invoke-RestMethod "$base/health" -Headers $headers | Format-List
    $result = Invoke-RestMethod "$base/sync-preview" -Method Post -Headers $headers -ContentType "application/json" -Body "{}"
    $result.diagnostics | Select-Object overload_decoded_slots,overload_empty_slots,overload_missing_slots,overload_unresolved_slots,overload_unresolved_ids,overload_conversion_complete,overload_preview_samples | ConvertTo-Json -Depth 10
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    Remove-Variable key,ptr,headers -ErrorAction SilentlyContinue
}
```

검사 기준: version=0.1.8-preview, decoder revision=0.1.8-overload-preview, selftest=True, 인증 누락 없음. 동일한 장비 상태라면 decoded=596, empty=1744, missing=0, unresolved=0, conversion_complete=True. 장비가 변경되었다면 숫자는 달라질 수 있음. 실제 게임 표시와 표본 대조 필요.

## 이후 순서
1. 0.1.8 실서버 출력 및 게임 화면 대조. 미해결 옵션이 있으면 먼저 원인 수정.
2. 인증 만료 시 본인 직접 갱신하는 안전한 편의 기능 설계/구현. 현행 수동 Secret 방식 및 KV 유지; 키 노출 금지.
3. 사용자 지시에 따라 테스트 사이트 연결. 브라우저 코드에 API 키 내장 금지. 기존 보유/미보유/장비/스킬 보호, 미식별과 조회 누락을 빈 값으로 처리하지 않도록 검증.
4. 검증 후 사용자 승인으로 본섭의 개인 전용 선택 경로 적용. 다른 사용자의 기존 동기화 경로 유지.
5. 최종 안정성 및 오류 검수. 미식별 5189는 별도 확인.
- 사용자는 가능한 단계는 추가 확인 없이 직접 진행하고, 직접 수행이 필요한 단계에서만 안내받기를 선호한다.
- 이 문서는 상태 기록이며 비밀값을 포함하지 않는다.

## 2026-12-04 — 다른 컴퓨터에서 재개
- 0.1.8 실제 서버 검사 성공. decoder revision=0.1.8-overload-preview, selftest=True, 필수 Secret 누락 없음.
- 변환된 장착 슬롯 596, 빈 슬롯 1744, 조회 누락 및 미해결 0, conversion_complete=True.
- 게임 화면 대조는 아직 미완료. 라피 : 레드 후드 머리 공증 11.11/장탄 56.60/우코 23.56; 몸통 공증 14.63/우코 23.56/장탄 44.28; 장갑 우코 20.75/공증 12.52/장탄 73.04; 신발 우코 27.76/크확 5.37/공증 11.11.
- 다른 PC의 SecureString 붙여넣기 표시 문제가 있어 클립보드 입력으로 검사 성공. 단, Windows PowerShell 5.1에서는 Set-Clipboard -Value ""가 실패할 수 있으므로 비민감 문자열로 덮어쓴다. 클립보드 기록/동기화는 별도 관리. 비밀값을 공유하거나 기록하지 않는다.
- 다음: 실제 게임 표본 대조, 인증 갱신 편의 기능 실사용 검증, 이후 테섭 연결. 미식별 5189 보류.
- API의 기존 자동 세션 복구 로직은 유지한다. Cloudflare 공식 일괄 Secret 갱신 방식의 별도 안내를 SESSION-RECOVERY.md에 추가했다. 신규 API 엔드포인트, 추가 인증 정보 저장소 또는 서비스 설정은 변경하지 않았다.

## 2026-12-04 — game value comparison completed
- User confirmed the Rapi: Red Hood equipment values matched the actual game. Live option conversion and representative game comparison complete (596/596 slots converted; not every game screen manually checked).
- Optional recovery helper `scripts/Update-PrivateSession.ps1` added; offline test only by default. Actual bulk update not performed because the session is healthy. No changes to API runtime, main site, or test site. Next: inspect test site integration, using owner-only preview and fail-closed import semantics.

## 2026-12-04 — test sandbox save confirmed
- Test preview and separate sandbox saved successfully: 194 matched, 0 name mismatches, 3224 changed fields, 646 unknown fields preserved, 12 rows untouched. Rapi totals atk 49.37, ele 95.63, ammo 173.92. Test site commits 26326208931ca583750e4c3b258cc6e142afe608 and d60b6bce9fa0c53efa5f3c05b44f0e31c1316d9d passed CI and Pages deployment. Production and test use the same origin/storage keys; do not write normal account data before explicit approval.
- API 0.1.9 adds a static owner-key entry popup on the separate Worker origin. Only read-only preview data is passed to the fixed GitHub Pages origin through a nonce/source/origin checked handshake. No secret is passed to the opener or stored by the page. API data routes remain bearer protected; public static shell alone is unauthenticated. Live browser connection still needs verification. The test site retains JSON fallback and isolated sandbox.

## 2026-12-04 — direct connection confirmed and explicit partial local apply preparation
- User reported direct popup delivery complete. 0.2.0 adds local_partial_apply_allowed only to complete verified JP owner previews. apply_allowed=false continues to forbid full/global import; no game-side writes. JSON fallback remains preview/sandbox only; normal local writes require fresh direct response, explicit account selection, a downloaded original-data backup and explicit final confirmation. Since the Pages origin shares normal account storage, ordinary account changes also appear on production after refresh. Do not enable automatic unowned classification while 5189 remains unresolved. Live apply still needs user verification.

## 2026-12-04 — test-site local account sync verified
- User confirmed actual account application on the test site. Pre-apply plan: 계정1, 194 identified rows, 3224 changed fields, 646 unknown values retained, 12 untouched rows; no global unowned classification. Backup/download and explicit confirmation workflow implemented. Actual user confirmation is the live success evidence; independent browser storage inspection was not performed.
- Private API v0.2.0 code 70fdc047ac9e8990b402a35306c8b1ddce62c802; unit tests and recovery offline tests passed (runs 47229625680, 47229625601).
- Test site commit 602c499968bb3262b8ddaa9ef1df7252a5d73b4b; validation and Pages deployment passed (runs 47229851505, 47229850150).
- Production main verified unchanged at eea8260fc6c752bc2caa9466e37027795b63af82 (tree 323914535d22bacc5adaacfcf3a4a206ab5a1afa). The browser's ordinary account data is shared between the two sites; production code itself was not changed.
- Next: obtain explicit user approval before adding the private API opt-in entry to production. Preserve all existing public/external sync functions and do not embed the key. Use tested separate-origin authenticated popup and explicit backup-protected partial apply; leave 5189 deferred and do not automatically mark unowned while roster is incomplete. Review production compatibility and test before deployment. No changes to existing Cloudflare worker. Actual expired-session bulk recovery, browser rollback, and lock-state retrieval are not independently live-verified; do not claim completion of these items.

## Public profile sync beta
- User changed scope to profile-URL-only sync for other users, test site only. Public route /public-sync-preview accepts a single canonical public NIKKE profile URL and optional region, with per-IP and per-location rate limiting, strict input validation, sanitized preview, no credential forwarding. Official ShiftyPad hides My Nikkes by default. Anonymous roster and details are attempted without credentials; no privileged fallback is permitted until official sharing visibility can be verified independently. The existing authenticated owner route is unchanged. Live anonymous compatibility is not yet verified; if blocked, do not remove the privacy guard or publish the owner bearer key. Continue by examining official sharing settings using a consenting account and a separate limited service session if required. Normal account application remains explicit and backup-protected. Production unchanged.

- Public beta live UI reached the Worker but received public_access_unverified. Added bounded numeric upstream status diagnostics to distinguish credential rejection, empty roster and detail rejection without exposing messages. Next verify user's official sharing setting and explicit JP lookup; no credential fallback introduced.

## 2026-12-04 — authenticated public pilot
- User confirmed their own ShiftyPad sharing is public. Anonymous live request returned HTTP 200 / code 300001 on both auto and JP. Added narrowly scoped server-session pilot for exact OWNER_PROFILE_URL and JP only, expiring 2026-12-05 00:00 KST. Public link holders can request the sanitized public roster during the pilot; do not enable for arbitrary profiles. No user-facing API key required. Keep private credentials server-side. Other accounts remain anonymous-only until independent public visibility verification is implemented. Production untouched.

- Owner pilot live test succeeded (195 owned / 194 identified / 596 decoded / 1744 empty); another profile correctly remained blocked. Added diagnostic-only schema/visibility enum probe to the known unauthenticated official profile call, surfaced solely on the time-bounded owner pilot. Do not treat a candidate enum as proof of sharing until verified against official behavior; public profiles other than owner still require a validated visibility check. No new credential sharing.

## 2026-12-04 — public visibility diagnostic result
- User supplied actual anonymous GetUserProfile schema: only visibility-shaped field is info.has_sign_privacy=true. No roster-specific public/visibility permission field was present. Meaning of has_sign_privacy is unverified; it must not be used to authorize roster reads. Do not add arbitrary-profile authenticated fallback based on this result.
- NIKKE Lab's published account-import/privacy documentation states that public ShiftyPad sharing settings are checked without login credentials before and after capture. It does not document the endpoint or enum mapping; local reference archive could not be retrieved. Next obtain only the official credential-free sharing-settings request name and its visibility fields from the operator's own public profile in a signed-out browser; no HAR, cookies, tokens, authorization headers, raw profile response or other people's private data. Confirm public/private semantics on consenting test account before generalizing. Current owner pilot expires 2026-12-05 00:00 KST; admin-authenticated fallback remains available. No production changes.

## Public service viewer preparation
- Separate ordinary viewer session: PUBLIC_SERVICE_PROFILE_URL and PUBLIC_BLABLALINK_GAME_{TOKEN,OPENID,UID,ADULT_STATUS,CHANNELID,GAMEID} (USER_NAME optional). Must be a distinct ordinary account, with no friend-only/privileged access to target data. Public service KV keys are prefixed; original owner credentials untouched. PUBLIC_SERVICE_ENABLED=true opts into this route but it remains fail-closed until protected POST /public-service-check with consenting public/private control URLs and same test area returns expected public 0 and private 1301002/1303002. Proof expires 7 days or after credential configuration changes; no private control detail calls. Viewer self-target blocked. Public roster rechecked after detail lookup. 300004 auth recovery and 212000 backoff added. Keep existing 40-item detail batches and all current validation. No real new public service credentials or proof available yet; no general release claim. Production unchanged.

- Added /public-service-admin on Worker origin for same-owner control pair in two phases. Disable old owner public pilot before switching owner visibility; private control proof 30 minutes, final proof 7 days. Public service flag enabled but all authenticated public lookups fail closed until independent viewer credentials and successful proof. Administrator bearer key never enters Pages site. The two-profile verification remains supported for consenting accounts. No actual viewer account configured yet.

## 2026-12-04 — live public service verification succeeded
- Operator registered separate viewer credentials in the private Worker. Initial private control returned 0 (not yet applied); after settings saved, private control returned 1301002. Restoring public returned 0; protected verification succeeded. User then confirmed a different public account in JP was fetched without API key: 82 roster, 81 identified, unknown code 5189, 14 decoded options and 970 empty slots. No account writes in this screenshot. This verifies separate-viewer public lookup and privacy control on the operator's consenting account, not all sharing scenarios. Proof currently expires after 7 days or seed credential change. Keep the viewer isolated and do not remove upstream privacy checks. Remaining: verify actual sync for another account, full ownership only when identity complete, level support, session recovery and operational proof renewal, UI simplification. Production must remain unchanged until explicit approval.

- Added selected-region GetUserProfileOutpostInfo via the isolated public viewer only, before final roster recheck. Separate upstream privacy rejection or unavailable level data is nonfatal. Only integer synchro_level 1–1200 / outpost_battle_level 1–800 exposed; no campaign or other outpost fields. Existing 7-day privacy proof and session KV unchanged. Live level verification pending.


## 2026-12-04 — optional automated public proof renewal
- Previous session recovery and admin status unit/offline CI passed on 44c8c44b2c13be4b7a7002cf0dd8acce5ae874b8. Public viewer recovery is simulated only; real expired token recovery remains unverified.
- Added opt-in automatic verification on the NEW private Worker only. Cron 0 18 * * * (03:00 KST daily); no upstream activity unless PUBLIC_SERVICE_AUTO_VERIFY=true and PUBLIC_SERVICE_ENABLED=true. Manual mode stays unchanged by default. The automatic mode never accepts an old manual proof.
- To enable, operator must have two distinct consenting control profiles, one kept public and one kept private, both in the same chosen area and neither the separate viewer account. The owner may be the public control. Configure PUBLIC_SERVICE_CONTROL_PUBLIC_URL, PUBLIC_SERVICE_CONTROL_PRIVATE_URL, PUBLIC_SERVICE_CONTROL_AREA (JP=81, KR=83), and PUBLIC_SERVICE_AUTO_VERIFY=true in the new Worker settings/Secrets only; do not commit actual profile URLs. Configure the flag last. Both profiles require accessible game roster on the selected server. Do not use random third-party profiles as controls.
- After activation, existing manual proof no longer authorizes lookup. Administrator enters PRIVATE_API_KEY at /public-service-admin and clicks automatic immediate verification; bearer-protected POST /public-service-auto-check accepts no request body. The roster-only checks use isolated ordinary viewer, require explicit private 1301002/1303002 and public 0, refresh 7-day automatic proof on both successes; otherwise proof is revoked. The configured private control cannot be exported by the automatic service. Session recovery is attempted only on explicit token rejection. No automatic privacy setting changes, details on private control, or owner credential fallback.
- Proof is bound to viewer seeds and exact control pair/area. Admin status returns only mode, state, timestamps, and sanitized result; no keys or control URLs. Lookup checks proof before and after data retrieval. KV is eventually consistent: immediate revocation across all edge locations and strict concurrent-run serialization are not guaranteed; upstream checks remain required on every request. A failed daily check can temporarily stop public sync until a successful recheck. To return to manual mode, disable the flag and repeat manual verification if its proof was revoked.
- Added offline tests of disabled/enabled schedule, control configuration, proof expiration, changed seed, private target block, failed privacy and auth, and protected manual trigger. Runtime CI passed at 19f5765b910a9d6538eb32171650a98ff34573ba; final scheduled test and deployment remain to be checked. No Cloudflare secret changes, no live auto control setup, no production or test-site code changes. User action required to configure a permanently private consenting control profile if they want automatic mode. Preserve the existing manual route until that is possible.

- Follow-up: final auto verification CI passed on f14ee8bf65788c80ead99c48f665845b30ac100c. The optional mode is not activated by repository defaults. External page inspection could not confirm deployed Worker/Pages version; no live validation claimed.
- Test site v1.574: fresh secondary account with no stored rows may now use a read-only local catalog baseline only during validated public sync; first-account legacy migration and malformed storage still fail closed. Successful commit creates the missing keys; rollback restores absent keys. Failed subsequent sync preserves the previous successful backup when original data was restored. Updated modal and CI; final code commit 98dd75662fcb1e544881246a2373dac5c738cc3c, CI job 144748349277 success. Production head unchanged eea8260fc6c752bc2caa9466e37027795b63af82. Browser live verification (account2 first sync, level application, rollback) remains pending; ordinary account storage is shared across Pages paths. No actual credentials or control accounts added. Next: live test of v1.574 with consenting profile, before production migration.

- Test site v1.575: own API refresh calls the existing active skill-status rendering hook; wishlist/equipment refresh retained. Calculator rejects stale responses for another active account and resets only current/outpost defaults when account/profile scope changes, including a rollback to an absent baseline; same-account partial data preserves the missing input. Goal and owned resources unchanged. Cache versions updated on iframe and script. Mocked actual calculator message handler tested in Node VM, including wrong origin/window, partial account switch and unlink. CI passed at b5b935fcd19898b67cb57cc9da38c7552055e750 (47246242916); final syntax-check workflow commit bf998b2f27390e5ec9a17cad88652be2fe4efbd5. Live Pages URL was inaccessible from the web tool. No real account writes or production changes. Next: browser live smoke test on v1.575, including calculator levels and rollback; third consenting private control account still pending for auto mode.

- v1.575 final unit/syntax CI passed (47246278167). Added browser smoke test on isolated local checkout, synthetic public API response, all non-local traffic blocked except intercepted mock, no real credentials or user storage. Covers read-only check, private/incomplete response, storage writes, skill view, calculator, fresh secondary account, rollback. First run failed before browser startup because ubuntu-latest was Ubuntu 26.04 unsupported by pinned Playwright 1.51.1. Pinned runner to Ubuntu 24.04 in commit 3aeae460603e09a4e9ffb394b5275e6eb1b63357; follow-up CI run 47246697620 pending at time of record. No browser integration pass claimed. Actual deployed site and Worker remain inaccessible from web tool; production code unchanged.


## 2026-12-04 — release gate: explicit user approval required
- User confirmed v1.578 behavior: direct apply without a profile-change confirmation, modal closes after successful sync. User instructed to complete all pre-production work and ask before applying to production. Never change nikkegear885/nikke- main or existing production Cloudflare without their approval. v1.578 unit CI 47248118349 and browser CI 47248118442 passed. Browser uses synthetic data, not live profiles.
- Production head remains eea8260fc6c752bc2caa9466e37027795b63af82 (v1.564). Test v1.578 differs in wishlist, pedia, skill-status, overload tools, calculator storage keys and other code: do not wholesale copy test index or unrelated scripts. Prepared isolated production-base candidate builder test/build-production-candidate.mjs and read-only workflow .github/workflows/production-candidate.yml in TEST repository only (f52ad179fa16c5b4487b1f7189e51fa5475894b1). Candidate v1.579 preserves production wishlist.js, pedia.js, skill-status.js, overload-tools.js, calculator formulas, CSS and production calculator storage keys. Only new sync entry, refresh hooks, local transaction modules, own level bridge and calculator message handling are changed. Existing legacy external API script entry points removed from active loader, old files retained for rollback. Administrator links hidden in production modal; local rollback retained. The script refuses changed baseline or dirty checkout. No live write/deploy, no credentials, no real profile requests. Candidate CI 47248614812 must pass before release approval.
- Scope exclusions: no automatic privacy settings changes; daily verification still optional, requires consenting distinct public/private control profiles and isolated viewer. Current manual proof expires after 7 days, and renewed session rejection may require admin login. Real production capacity at 3 requests/IP/min and 12/location/min not load-tested; Cloudflare KV is eventually consistent. Unknown character code 5189 remains unidentified; no fabricated mapping. Real selected-region level values and full comparison of all gear fields have not been independently verified by assistant; user confirmed normal sync UX. No live credential changes.
- Release procedure after explicit approval: check production head still equals pinned baseline; apply exact candidate delta atomically (single commit preferred), preserve original production revision; verify CI + Pages deployed v1.579, then read-only profile check before actual sync; check account-specific ownership, gear/skills, level/goal/resource separation and old recommendations. If release fails, revert code to pre-release revision, do not modify original Cloudflare; local account data is shared across Pages paths and not restored by code rollback, so use existing per-account last-sync recovery or user's saved backup. Do not promise a code rollback can undo local storage. If candidate CI is not complete, or live public proof status is unavailable, report as a blocker rather than claiming final production readiness.


## 2026-12-04 — resolve all known catalog identifiers before release
- User explicitly wants all outstanding problems addressed before production approval. Public catalog audit 47249104928 returned 209 codes (206 previously mapped). Official public roster tuple 5188/530/253001 matches public character reference Sky (스카이), 5189/522/352201 Bready: Santa Stollen (브래디 : 산타 슈톨렌), 5190/34/203401 Quiry: Blind Rudolph (키리 : 블라인드 루돌프). All three exact resource and character IDs agreed; no speculative mappings. Public sprite HEAD audit 47249401953 returned 200 image/png and image/webp for all three. API builtin map and resource map updated; TEST v1.580 adds names, metadata, pedia images and cache keys. All 209 code names match the runtime test roster, with Sakura SR canonical alias. Production roster remains 206 until approval. Tests use synthetic unknown 9999 now, not real 5189.
- Fix for existing inactive slots predating new catalog entries: merge absent identities into transaction baseline with zero/null player values, preserve existing rows, reset fresh account sample stats. No writes before verified commit and backup; regression test. TEST unit and browser CI passed 47249755058 / 47249755122; isolated v1.581 production candidate CI passed 47249643102, latest run pending. Candidate adds only three new catalog entries/images and cache updates to production pedia/skill scripts, not unrelated test rules. User has NOT approved production; do not write production repo or existing Worker.
- Added static GET /catalog-version (no secrets, account or session information, no upstream calls) to own Worker: expected {ok:true,revision:'20261204-209',character_count:209}. Latest API CI 47249907510/47249907577 passed. TEST workflow Public deployment version check 47249958949 checks deployed static Worker revision and v1.580; direct web tool cannot reach either URL. No assertion that deployment has finished until confirmed by this check. Public catalog audit is now workflow_dispatch only. Remaining: actual deployed Worker/Pages revision, live user read-only sync of previously unknown roster, real level comparison, actual viewer renewal/relogin, optional automatic control proof requires consenting private third account, real traffic capacity not established. Keep production gate closed.

- 2026-12-04 follow-up: live static deployment check 47250746090 passed, actual own Worker catalog 20261204-209/count 209 and test Pages v1.580 confirmed. API selected-area mismatch rejection added; all five area routes and concurrent 24 mock requests tested (12 accepted, 12 rate-limited, no live load); API CI 47250863998/47250864059 passed. No actual multi-region or load capacity claim.
- TEST v1.582: explicitly unequipped tier=0 with empty options clears old manufacturer and level even if absent; contradictory nonempty option or positive level rejects transaction; unknown manufacturer for equipped gear still preserved. Regression test passed 47253070172. Mobile smoke originally failed due to open recovery dialog; corrected test then found actual horizontal overflow on production-base candidate. Responsive modal layout corrected at 1ce2ecc0baef24f80f54d1d835cfbc65b70db3bb. Latest CI 47253140419/47253140562/47253140533/47253140649 pending; v1.583 isolated production candidate, no live production changes. Real profile check, real levels and renewal, optional private control account, true load capacity remain pending. No verified lock fields in upstream response; do not fabricate. User must approve before production.

- 2026-12-04 continuation: v1.582 mobile narrow viewport and production candidate CI passed 47253140562/47253140533. v1.584 added verified skill fallback for six missing local skill records (마리안 : 퀸, 홍련 : 신살, 라푼젤 : 생츄어리, 스카이, 브래디 : 산타 슈톨렌, 키리 : 블라인드 루돌프). Public static skill reference audit 47254083714 verified exact name/resource ID and three skills for each; fallback is maximum level only. Full new-character synthetic roster and wishlist ownership/breakthrough browser tests passed 47254168491/47254168495; v1.584 deployment also passed.
- v1.586: add explicit SSR metadata for those six; missing skill file no longer makes them disappear from rarity filter. December 3 recruitment changes: Marian Queen, Scarlet Godslayer and Sky added to eligible roster; exclude event-distributed Rapunzel Sanctuary and limited Bready Santa Stollen/Quiry Blind Rudolph. Based on https://game.naver.com/lounge/nikke/board/detail/8369216 , https://game.naver.com/lounge/nikke/board/detail/8518597 , https://game.naver.com/lounge/nikke/board/detail/8518799 and December update summary https://www.kakao.gg/games/nikke/니케-12월-3일-업데이트에서-챙길-크리스마스-픽업과-21일-출석-보상 . Existing ranking and priority rules unchanged; newly eligible characters use existing default ranking. Pedia limited/distribution badges and SSR filters corrected. Production candidate v1.587 applies only corresponding narrow changes to original production scripts. At 18ce7b3b03fe9f89bdc29cfa0de917636371d9df, unit 47254697856 and deployed Pages/Worker 47254697990 passed, extended browser and candidate checks 47254697911/47254697899 pending. No production changes. User action remains necessary for real profile read-only screenshot (unknown count, levels, gear), and admin proof status/renewal check; do not expose secret or write real accounts automatically. Actual long-term auth or real capacity cannot be declared tested from mocks; approval gate remains.
