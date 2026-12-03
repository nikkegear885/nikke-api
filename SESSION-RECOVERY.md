# 개인 API 인증 복구

현재 정상이라면 Secret을 교체할 필요가 없다. 기존 서버 코드는 토큰 거부 시 KV에 저장된 최신 세션을 확인하고 자동 갱신을 시도한다. 갱신 실패 시에만 본인이 공식 BlaBlaLink에 다시 로그인하고 동일한 최신 세션의 인증 정보를 갱신한다.

## 설치 없는 방법 (다른 PC에서도 가능)
Cloudflare Dashboard > Workers & Pages > nikke-private-api > Settings > Runtime variables and secrets > Production. 기존 6개 BLABLALINK_GAME_* 항목을 Secret으로 갱신한다. 대시보드가 여러 항목을 추가한 후 Deploy하는 UI를 제공하는 경우 한 번에 반영한다. OWNER_PROFILE_URL, PRIVATE_API_KEY, KV는 그대로 유지한다. 이전 Worker와 본섭/테섭은 수정 금지.

## 향후 일괄 갱신 방법
Cloudflare 공식 Wrangler의 secret bulk 명령을 사용하면 Secret 6개를 한 번에 갱신할 수 있다. 인증된 본인의 PC 및 신뢰할 수 있는 Wrangler 설치 환경에서만 실행한다. 비밀값은 GitHub에 올리거나 JSON 파일로 저장하지 않는다. 이 방법은 아직 실환경에서 실행/검증하지 않았다.
- 공식 문서: https://developers.cloudflare.com/workers/configuration/secrets/
- 일괄 갱신: https://developers.cloudflare.com/changelog/post/2026-06-03-bulk-secrets-api/
- 지원 CLI: https://developers.cloudflare.com/workers/wrangler/commands/workers/

필수 Secret: BLABLALINK_GAME_TOKEN, BLABLALINK_GAME_OPENID, BLABLALINK_GAME_UID, BLABLALINK_GAME_ADULT_STATUS, BLABLALINK_GAME_CHANNELID, BLABLALINK_GAME_GAMEID. USER_NAME은 선택 항목. 전부 같은 로그인 세션에서 가져온 값이어야 한다. 공개 채팅, 캡처, 명령줄 인자, Git 이력에는 비밀값을 넣지 않는다. 직접 실행하기 전 대상 계정 및 Worker 이름을 확인한다. 일괄 갱신은 대상에 있는 미포함 Secret을 유지하므로 별도의 API 키 재발급은 필요 없다.

## 검증
갱신 후 /health의 필수 Secret 누락 여부 및 /session-check를 검사한다. 실제 sync-preview는 이후 한 번 확인한다. 자동 갱신이 가능한 기간과 수동 재로그인이 필요해지는 시점은 BlaBlaLink 세션 상태에 따라 달라지므로 영구 인증을 보장하지 않는다.

## Local Windows PowerShell tool (optional)
- `scripts/Update-PrivateSession.ps1` defaults to an offline self-test. `-Apply` uses Cloudflare's official `PATCH /accounts/{account_id}/workers/scripts/{script_name}/secrets-bulk` endpoint, with the worker name fixed to `nikke-private-api` and exactly six required secrets. It requires a user-provided appropriately scoped Cloudflare API token (not PRIVATE_API_KEY), account ID, six new same-session values, and explicit confirmation. No secrets are written to disk or printed. Do not use on a shared/untrusted PC or with clipboard history/sync enabled. It does not renew tokens automatically, and does not send values to a third-party service. Only use when recovery is actually needed. Verify active deployment and session afterward; a successful request alone does not guarantee active session validity.
- Source: https://developers.cloudflare.com/api/resources/workers/subresources/scripts/subresources/secrets/methods/bulk_update/
- Run the script without `-Apply` to test offline. Actual secret update remains untested and is intentionally deferred while the existing session works.
