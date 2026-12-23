# 공실뉴스studio (이름은 `brand.json` 한 곳 — 2026-12-18 확정. PC 폴더·저장 공간 "gongsilnews studio", 예전 "새 스튜디오"에서 옮김)

모든 사람이 쓰는 영상 제작 studio. **① 대본 → ② 큐시트 → ③ 녹화 → ④ 편집 → ⑤ SNS마케팅**.
계획·회의 결정: `../docs/2026-12-18_new_studio_app_plan.md`

## 실행

```
cd studio
npm run assets     # 처음 한 번: 공실뉴스 public 의 글꼴·효과음·성우 견본 등을 복사 (약 150MB, git 에 안 올림)
npm run dev        # 화면 — http://localhost:3002
npm run app        # 데스크톱 앱 (화면이 3002 에 떠 있어야 함)
```

- 데스크톱 부품은 `desktop` 폴더에 따로 둔다 (2026-12-23, 구 공실뉴스 스튜디오 studio-app 에서 독립). 처음 한 번: `npm --prefix desktop install` · 영상 도구는 `npm --prefix desktop run ffmpeg`·`run whisper` (→ `desktop/vendor`).
- 데스크톱 개발판은 이름이 "공실뉴스studio (개발)"(띄어쓰기 없음)·저장 공간 "gongsilnews studio (개발)"이라 공실뉴스 스튜디오 앱과 저장 공간·"한 번만 실행"이 겹치지 않는다.
- 공실뉴스 루트의 `node_modules` 를 같이 쓴다 (`next.config.ts` turbopack.root).

## 폴더

| 폴더 | 무엇 |
|---|---|
| `brand.json` | 앱 이름·영문 이름·appId·PC 폴더 이름·색 — **이름을 바꿀 때는 여기만** |
| `recipes/*.md` | 영상 종류(레시피). MD 하나 넣으면 새 종류가 생긴다. 쓰는 법은 `recipes/README.md` |
| `ai/*.json` | AI 연결 하나 = 파일 하나 (cli·newtab·mcp·key). 새 AI 는 파일만 더한다. `ai/README.md` |
| `src/studio/` | 새 studio 본체 — 프로젝트·레시피·AI 연결·다섯 단계 화면 |
| `src/components/admin/…` | 공실뉴스에서 **복사해 온** 포토studio·동영상studio 편집기 (공실뉴스 쪽을 고쳐도 여기엔 안 번진다) |
| `src/studio/edition.ts` | `REALTY=false` — 복사한 편집기 안의 공실·매물 기능을 숨기는 스위치 |
| `desktop/` | Electron 데스크톱 앱 (studio-app 에서 복사해 와 독립). 본체는 `src/main-studio.js`·`src/preload-studio.js` |

## AI 연결 (계획서 2-7·2-11)

- **cli** (Claude Code·Codex …): 데스크톱 앱이 PC 프로그램을 뒤에서 실행한다. 지시문은 stdin 으로, 빈 작업 폴더(`%APPDATA%\gongsilnews studio\ai-work`)에서. 회원 본인이 그 프로그램에 로그인해 둔 계정 그대로 — 앱이 키를 받지 않는다.
- **newtab** (ChatGPT·Claude·Gemini 웹): 지시문 복사 → 새 탭 → 답 붙여넣기. 웹에서도 된다.
- **mcp·key**: 자리만 있음 (준비 중).
- 데스크톱 앱을 처음 열면 PC 에 깔린 cli AI 를 찾아 기본으로 고른다.
- 자동 찾기: 명령 이름(PATH) → `where` 자리 (Codex 데스크톱 앱처럼 명령 이름이 없는 판도). 로그인 안 됐으면 안내 글.
- 늘 켜 둠: 웹 검색·웹 페이지 읽기·자료 폴더 읽기 (Claude Code `--allowedTools` · Codex `-s read-only -c web_search="live"`).
- 설정 [최고 성능] (기본 켬): 가장 좋은 모델·깊게 생각. [전체 권한 (고급)] (기본 끔): 켤 때 앱 창에서 한 번 더 확인 — 화면이 혼자 켜지 못한다. 설정은 `%APPDATA%\새 스튜디오\ns-ai.json`.
- 자료 폴더: 영상마다 PC 폴더 하나. AI 를 그 폴더에서 실행해 사진은 직접 보고 문서는 읽는다. 큐시트 [폴더 자료 모두 넣기]로 사진·동영상을 자료 번호로, AI 가 문단마다 번호를 고르고 배경 음악도 추천. 앱은 회원이 고른 폴더만 읽는다 (`ns-folders.json`).
- 대본 답: "제목:" · 대본 · "---" 아래 참고한 곳(대본 아래 목록). AI 가 되물으면("질문:") 대본 칸에 넣지 않고 [AI가 물어봐요] 칸에서 답을 받아 다시 쓴다.

## 지금 되는 것 / 아직인 것 (2026-12-18)

되는 것 — 확인함
- 홈·새 프로젝트·최근 프로젝트·다섯 단계 막대, 레시피 2개(뉴스 브리핑·강의·설명)
- ① 대본: 직접 쓰기 + AI(데스크톱에서 Claude Code 로 실제 작성 확인)
- ② 큐시트: 화면구성 4개, 문단마다 화면 자료·자막·헤드라인, 자료 넣기, AI 로 채우기(실제 확인)
- ③ 녹화: 데스크톱에서 녹화 창이 화면구성·프롬프터(대본+큐 꼬리표)·자료를 받아 열림(확인)
- ④ 편집: 자동/수동 카드 → 동영상studio 편집기
- ⑤ SNS: 유튜브 제목·설명·태그·인스타·짧은 글, AI 로 쓰기
- 왼쪽 메뉴에서 포토studio·동영상studio 바로 열기

아직
- 자동편집: 말실수 자르기·큐시트 시각대로 클립 놓기 (지금은 동영상studio 의 [AI 편집] 사용)
- MCP·API 키 연결, 레시피 서버에서 받기(업데이트), 앱 자동 업데이트
- 프로젝트는 브라우저 저장(localStorage·IndexedDB) — 작업 파일 하나로 저장하기는 다음
- 복사한 편집기 안 PC 폴더 이름(`desktop/src/studio-root.js` F: "02 공실마케팅" 등)은 아직 공실뉴스 것 그대로
- 편집기 화면은 어두운 색(공실뉴스 것) — 밝은 톤으로 맞출지 정할 것
