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


## 공용 조회 계정 복구 (테섭의 일반 계정 동기화)

위의 BLABLALINK_GAME_* 및 기존 PowerShell 도구는 본인 전용 세션에 해당한다. 일반 이용자 동기화에 사용하는 별도 조회 계정은 다음 여섯 Secret으로 분리되어 있다.

- PUBLIC_BLABLALINK_GAME_TOKEN
- PUBLIC_BLABLALINK_GAME_OPENID
- PUBLIC_BLABLALINK_GAME_UID
- PUBLIC_BLABLALINK_GAME_ADULT_STATUS
- PUBLIC_BLABLALINK_GAME_CHANNELID
- PUBLIC_BLABLALINK_GAME_GAMEID

정상 동작 중에는 변경하지 않는다. 자동 복구가 실패하여 재로그인이 필요한 경우에만 공식 BlaBlaLink에서 별도 조회 계정에 재로그인하고, 신규 Worker nikke-private-api의 위 Secret 여섯 개를 같은 최신 세션으로 갱신한다. 소유자용 BLABLALINK_GAME_*, PRIVATE_API_KEY, OWNER_PROFILE_URL, PUBLIC_SERVICE_PROFILE_URL, 기존 KV 및 본섭 Worker는 건드리지 않는다. 실제 계정 정보를 바꾼 경우에는 별도의 분리 설정 확인이 필요하다. 기존 PowerShell 도구의 소유자용 갱신을 공용 조회 계정 복구에 사용하지 않는다.

Secret 갱신 후 이전 검증 증명은 무효가 되므로 공개·비공개 재검증이 필요하다. 수동 모드에서는 관리자 화면에서 본인 프로필의 공개 설정을 직접 잠시 비공개로 바꾸고 1단계를 검사한 뒤 공개로 복원하고 30분 이내에 2단계를 검사한다. 자동 모드는 별도의 동의받은 공개·비공개 검증 계정이 설정되어 있을 때만 사용한다. 실제 만료 시점은 상위 서비스에 의존하며 영구 인증은 보장하지 않는다.

### 정상 상태 확인 (변경 없음)
https://nikke-private-api.nikke-profile-verify.workers.dev/public-service-admin 에서 기존 PRIVATE_API_KEY를 직접 입력한 뒤 **현재 검증 상태 및 만료일 확인**만 누른다. 결과와 만료일만 확인하며 키 또는 계정 주소는 공유하지 않는다. 이 상태 검사는 KV 검증 증명을 확인하는 것이며 상위 서비스에 새 로그인 요청을 하지 않는다. 실제 세션 동작은 테섭의 읽기 전용 조회 상태 확인으로 별도로 검사한다. 자동 모드가 설정되지 않았다면 자동 검증 즉시 실행을 누를 필요가 없다.
