# 설정 및 검증 순서 (개발용)
- 기존 본섭 Worker와 KV를 재사용하거나 변경하지 않는다.
- Cloudflare에 새 Worker 및 전용 KV 생성 후 wrangler.toml.example을 복사하고 새 KV ID를 설정한다.
- PRIVATE_API_KEY(충분히 긴 무작위 키), OWNER_PROFILE_URL(본인 프로필 URL), BLABLALINK_GAME_TOKEN, BLABLALINK_GAME_OPENID, BLABLALINK_GAME_UID, BLABLALINK_GAME_ADULT_STATUS, BLABLALINK_GAME_CHANNELID, BLABLALINK_GAME_GAMEID, 필요시 BLABLALINK_GAME_USER_NAME을 Cloudflare Secret으로만 등록한다. 값은 채팅·GitHub·브라우저 공개 JS에 넣지 않는다.
- 정상적으로 허용된 본인 계정 로그인 세션만 사용한다. 인증이 거부되면 재로그인 후 직접 갱신한다. 서비스 약관 및 조회 제한을 준수한다.
- 모든 API 경로에 Authorization: Bearer <PRIVATE_API_KEY> 필요. 타 프로필 요청은 허용하지 않는다.
- GET /health: 설정 확인. POST /session-check: 인증 확인. POST /sync-preview: 읽기 전용 미리보기. 선택적 JSON body: {"area_id":83}. 빈 객체는 자동 서버 확인.
- /sync-preview는 실제 응답 검증 전까진 가져오기 금지(apply_allowed:false). 오버로드 옵션 누락을 빈 옵션으로 처리하지 않는다. 기존 사이트와 연결하지 않는다.
- 로컬 단위 테스트: Node.js 22+에서 node --test 실행. 테스트는 가짜 응답만 사용하며 실제 API 동작을 보장하지 않는다.
- 기존 자체 코드 출처: nikkegear885/nikke- 커밋 eea8260fc6c752bc2caa9466e37027795b63af82의 cloudflare-worker.js. 외부 개발자 소스 복제 없음.
