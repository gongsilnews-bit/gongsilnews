# AI 연결 (파일 하나 = AI 하나)

새 AI 가 나오면 이 폴더에 JSON 하나를 넣는다 → 새 studio [설정 › AI] 목록에 저절로 나온다 (계획서 2-11).

| kind | 뜻 | 쓰는 칸 |
|---|---|---|
| `cli` | PC 에 깔린 프로그램 (Claude Code · Codex …) — 데스크톱 앱이 뒤에서 실행 | `command`(명령 틀, 지시문은 stdin), `detect`(설치 확인 명령), `where`(명령 이름이 없을 때 찾아볼 자리 — `%USERPROFILE%` 같은 환경 변수, 폴더 한 칸은 `*` 로 아무 버전), `login`(로그인 안 됐을 때 안내 글) |
| `mcp` | MCP 로 우리 앱을 부르는 AI (클로드 데스크톱 · 챗GPT · 커서 …) | `note` |
| `key` | 회원이 자기 키를 넣는 AI | `keyName`, `endpoint` |
| `newtab` | 새 탭에 지시문 복사 → 답 붙여넣기 (어떤 AI 든 최소한 이것) | `url` |

`good`: 잘하는 일 — `text`(글) · `image` · `video` · `voice`. 레시피에는 AI 이름을 적지 않는다.

## cli 자동 찾기 (12-18)
앱이 켜질 때·설정을 열 때 저절로: ① `detect` 명령(PATH) → ② `where` 자리를 차례로 → 처음 되는 것을 쓴다.
회원은 그 프로그램을 설치·로그인만 해 두면 된다 (Codex 데스크톱 앱처럼 명령 이름을 등록하지 않는 판도 ②에서 잡힌다).
`where` 의 Claude 데스크톱 앱 자리(`%APPDATA%\Claude\claude-code\*`)는 사장님 PC 에 없어 아직 확인 못 함.
