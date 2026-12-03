# 도우미 확장 웹스토어 자동 등록 (2026-12-03)

크롬은 웹스토어 화면에서 모든 확장을 막기 때문에, 클로드가 브라우저로 대신 올릴 수 없다.
그래서 구글의 웹스토어 API로 명령어 한 줄에 올린다.

- 올리는 확장: 공실뉴스 도우미 `gongsilwriter30` (스토어 ID `opoimbbagnpmhlblgbpophbigakilofc`)
- 스크립트: `scripts/publish-extension.mjs` (zip 만들기 → 올리기 → 심사 제출)
- 열쇠: `.env.local` 의 `CWS_CLIENT_ID` · `CWS_CLIENT_SECRET` · `CWS_REFRESH_TOKEN`

## 처음 한 번: 열쇠 만들기 (사장님)

1. https://console.cloud.google.com 에 웹스토어 개발자 계정으로 로그인.
   위쪽 프로젝트 고르기에서 **새 프로젝트** → 이름 `gongsil-webstore` → 만들기.
2. 검색창에 **Chrome Web Store API** → **사용** 누르기.
3. 왼쪽 **API 및 서비스 › OAuth 동의 화면**(또는 **Google 인증 플랫폼**)
   - 사용자 유형 **외부**, 앱 이름 `공실 웹스토어 등록`, 이메일은 본인 것.
   - **대상(테스트 사용자)** 에 본인 계정 추가.
   - 다 만든 뒤 **게시 상태를 "프로덕션"으로** 바꾸기. "테스트"로 두면 토큰이 7일마다 끊긴다.
     (확인 안 된 앱이라는 경고는 본인만 쓰는 것이라 괜찮음)
4. **사용자 인증 정보 › 사용자 인증 정보 만들기 › OAuth 클라이언트 ID**
   - 애플리케이션 유형 **데스크톱 앱**, 이름 `webstore-cli` → 만들기.
   - 나오는 **클라이언트 ID** 와 **클라이언트 보안 비밀번호** 를 `.env.local` 맨 아래에 넣기:
     ```
     CWS_CLIENT_ID=여기에_클라이언트_ID
     CWS_CLIENT_SECRET=여기에_보안_비밀번호
     ```
5. 터미널에서 `node scripts/cws-get-token.mjs`
   → 크롬 창이 열리면 웹스토어 개발자 계정으로 로그인, 경고 화면은 **고급 › 이동**, **허용**.
   → `CWS_REFRESH_TOKEN` 이 `.env.local` 에 저절로 들어간다.

## 그다음부터

| 명령 | 하는 일 |
|---|---|
| `node scripts/publish-extension.mjs` | zip 만들기 → 올리기 → 심사 제출 |
| `node scripts/publish-extension.mjs --upload-only` | 올리기까지만 (제출은 대시보드에서) |
| `node scripts/publish-extension.mjs --zip-only` | zip 만 |
| `node scripts/publish-extension.mjs --status` | 스토어 상태 보기 |

- 올리기 전에 `manifest.json` 버전을 꼭 올린다. 같은 버전은 스토어가 받지 않는다.
- zip 에서 빼는 것: `README.md` · `STORE_DESCRIPTION.md` · `tests/` · `*.mjs`
- 새 권한이 들어간 버전은 대시보드 **개인정보 보호** 칸 설명이 필요할 수 있다.
  API 제출이 그 때문에 막히면 대시보드에서 설명을 적고 제출한다.
