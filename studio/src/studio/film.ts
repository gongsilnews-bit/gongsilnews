/**
 * 영상 샘플 200 — 쇼츠 S001~S100 · 롱폼 L001~L100 (2026-12-26 사장님 "샘플번호를 클릭하면 영상이 만들어지는 거")
 *  샘플 = 그림체 + 장면 짜임(카메라·전환·자막·효과음). 회원 주제로 내용만 바꿔 같은 방식의 영상을 만든다.
 *  목록은 scripts/film.mjs 가 만든다 · 엔진 public/film/film.js · 앱 본체 desktop/src/film.js
 */
import list from "./filmSamples.json";
import type { Project } from "./projects";

export type Film = { no: string; name: string; kind: string; desc: string; topic: string };
export const FILMS = list as Film[];
export const filmOf = (no?: string) => FILMS.find((f) => f.no === no);
export const isShort = (no: string) => no[0] === "S";
export const filmVideo = (no: string) => `/film-samples/${no}.mp4`;
export const filmStill = (no: string) => `/film-samples/${no}.jpg`;

/** 회원 말에서 샘플 번호 찾기 — "L008번", "s12", "롱폼 8번". "L008 말고" 는 빼고, 파일 경로에 든 것도 뺀다 (2026-12-26 "그래 그렇게 고쳐봐") */
export function filmIn(text: string): Film | undefined {
  const t = text.replace(/[A-Za-z]:\\[^\n]+/g, " ");
  for (const m of t.matchAll(/(?<![A-Za-z0-9])([SL])[ -]?(\d{1,3})(?![0-9A-Za-z])|(쇼츠|롱폼)\s*(?:영상\s*)?(?:샘플\s*)?(\d{1,3})\s*번/gi)) {
    if (/^\s*(번\s*)?(샘플\s*|영상\s*)*(말고|빼고|아니|대신)/.test(t.slice(m.index! + m[0].length))) continue;
    if (m[2] && m[2].length < 3 && !/^\s*(번|샘플|영상\s*샘플)/.test(t.slice(m.index! + m[0].length)) && !/샘플\s*$/.test(t.slice(0, m.index))) continue; // "S24" 같은 제품 이름
    const f = filmOf(`${m[1] ? m[1].toUpperCase() : m[3] === "쇼츠" ? "S" : "L"}${(m[2] || m[4]).padStart(3, "0")}`);
    if (f) return f;
  }
  return undefined;
}
/** AI 가 주제에 맞는 샘플을 고를 때 읽는 목록 — AI편집/film-list-S.md · film-list-L.md */
export const filmLists = () => Object.fromEntries((["S", "L"] as const).map((k) => {
  const g = new Map<string, Film[]>();
  for (const f of FILMS) if (f.no[0] === k) g.set(f.kind, [...(g.get(f.kind) || []), f]);
  return [`film-list-${k}.md`, `# ${k === "S" ? "쇼츠(세로)" : "롱폼(가로)"} 영상 샘플\n${[...g].map(([kind, l]) => `\n## ${kind}\n${l.map((f) => `${f.no} ${f.name} — ${f.desc}`).join("\n")}`).join("\n")}\n`];
}));

/** 샘플을 앱이 먼저 정할 자리인가 — 새 영상일 때만 (편집할 영상·참고 영상·대본 틀·큐시트 지침서·"샘플 없이" 는 예전처럼) */
export const filmWanted = (p: Project, text: string, mode?: string) =>
  !p.film && !p.editSrc?.length && p.kind !== "listing" && mode !== "script" && mode !== "cue"
  && !/샘플\s*(없이|말고|빼고)|직접\s*짜/.test(text) && !/참고\s*영상/.test(text)
  && !(p.chat?.msgs || []).some((m) => m.video || /참고 영상을 넣었어요|✓ 목소리/.test(m.t))
  && (p.chat?.msgs || []).filter((m) => m.who === "me").length <= 4;
/** 주제에 맞는 샘플 고르기 — 대화와 따로 짧게 묻는다 (긴 안내에 섞으면 AI 가 건너뛰었다, 2026-12-26) */
export function filmPickPrompt(p: Project, text: string, kindName = "") {
  const l = filmLists(), said = (p.chat?.msgs || []).filter((m) => m.who === "me").slice(-4).map((m) => m.t.slice(0, 300));
  return `회원이 영상을 만들려고 한다. 아래 영상 샘플 목록에서 그 영상에 가장 어울리는 샘플 하나를 골라라. 도구는 쓰지 말고 목록만 보고 답한다.
- 쇼츠·릴스·세로 영상이면 S, 아니면 L 에서 고른다. 말이 없으면 L.
- 주제 낱말이 같은 것보다 이야기 방식·분위기·보여 줄 거리(숫자·역사·사연·비교·순서 등)가 맞는 것을 고른다.
- 무엇에 대한 영상인지 아직 알 수 없거나, 영상을 만들어 달라는 말이 아니면 "없음" 이라고만 답한다.
- 답은 한 줄로만: 번호 | 고른 까닭(회원에게 보일 존댓말 한 문장, 25자 안팎)

[회원의 말]
${[...new Set([...said, text.slice(0, 1500)])].join("\n")}
${kindName ? `영상 종류: ${kindName}\n` : ""}${p.topic?.trim() ? `주제: ${p.topic.trim().slice(0, 500)}\n` : ""}${p.script.trim() ? `대본 앞부분: ${p.script.trim().slice(0, 600)}\n` : ""}
[샘플 목록]
${l["film-list-S.md"]}
${l["film-list-L.md"]}`;
}
export function readFilmPick(answer: string): { no: string; why: string } | null {
  const m = /\b([SL]\d{3})\b\s*(?:\|\s*([^\n]*))?/i.exec(answer);
  return m && filmOf(m[1].toUpperCase()) ? { no: m[1].toUpperCase(), why: (m[2] || "").trim().slice(0, 80) } : null;
}

/** 대화 첫 안내 — 샘플 번호로 시작한 프로젝트 */
export function filmGuide(p: Project, voiceName: string) {
  const f = filmOf(p.film);
  const short = isShort(p.film || "S");
  return `너는 "공실뉴스studio" 앱 안에서 회원과 채팅하며 영상을 만드는 AI 영상 편집자다.
회원은 영상 샘플 ${p.film}(${f?.name || ""} — ${f?.desc || ""})을 골랐다. 그 샘플의 방식 그대로, 내용만 회원 주제로 바꿔 만든다.

[말투]
- 한국어 존댓말, 짧고 쉽게. 작업 중간에 쓰는 짧은 글도 모두 한국어로. 개발 용어(파일 이름·명령어)는 회원에게 말하지 않는다.
- 한 번에 질문은 하나만. 회원이 "알아서"라고 하면 묻지 말고 끝까지 만든다.

[순서]
1) 샘플 읽기 — AI편집/film/sample.json(고른 샘플의 그림체와 장면 짜임)과 AI편집/film/kinds.md(화면 종류·쓰는 법)를 Read 로 끝까지 읽는다.
2) 대본 — 주제를 웹에서 확인하고(검색 5번 안쪽), 샘플의 이야기 방식(첫 장면으로 붙잡는 법·순서·말투)을 따라 새로 쓴다. 길이는 ${short ? "말이 없으면 50~60초(공백 빼고 280~330자)" : "말이 없으면 5분(공백 빼고 1,500자 안팎). 회원이 말한 길이가 있으면 1분에 300자로(장면 사이 쉬는 시간까지 센 값)"}. 한 문장은 짧게(공백 빼고 14~32자). 답 끝에:
<<<대본
제목: 영상 제목
(빈 줄)
소리 내 읽을 대본 — 문단은 빈 줄로
---
참고:
- 이름 | 주소
>>>
   그리고 "이대로 만들까요?" 하고 한 번만 묻는다. 회원이 처음부터 "알아서 끝까지"라고 했으면 묻지 않고 같은 답에 <<<목소리>>> 도 단다.
3) 목소리 — <<<목소리>>>. 앱이 성우 목소리를 만들고 AI편집/clips.json([{n,text,file,sec}])을 넣은 뒤 알려 준다. 대본을 고치면 다시 부른다.
4) 그림 — 장면에 쓸 그림을 정한다(아래 규칙).
5) 화면 — AI편집/data.json 하나만 쓴다. index.html·film 폴더는 만들거나 고치지 않는다(앱이 만든다). npx 명령도 쓰지 않는다.
6) 답 끝에 <<<미리보기>>> — 앱이 영상을 짜서 띄운다. 잘못된 곳이 있으면 앱이 알려 주니 고쳐서 다시 <<<미리보기>>>.
7) 회원이 고쳐 달라고 하면 data.json 의 그 장면만 고치고 <<<미리보기>>>. <<<굽기>>> 는 회원이 "완성·최종·구워 줘"라고 분명히 말했을 때만.

[data.json]
{ "no":"${p.film}", "name":"제목", "look":{}, ${short ? '"top":"두 줄|*제목*"(샘플에 있을 때만), ' : ""}"scenes":[ {"k":"종류","vo":[1],"say":"자막 *강조*", ...} ] }
- look 은 비워 두면 샘플 그림체 그대로다. 회원이 색·글꼴·자막을 바꿔 달라고 할 때만 바꿀 값만 넣는다.
- vo = 그 장면에서 나오는 목소리 번호(clips.json 의 n). 1번부터 빠짐없이 차례로, 한 번씩만. 장면 길이는 앱이 목소리에 맞춘다(sec 를 쓰지 않는다). 보통 한 장면에 한 문장(아주 짧으면 둘), 7초를 넘기지 않게.
- say = 그 목소리의 글을 그대로(강조만 *별표*). 화면 글자(t·d 등)는 자막을 되풀이하지 말고 핵심만 짧게.
- 샘플 앞쪽 네 장면의 화면 종류는 이 영상에서도 앞쪽에 쓴다(내용만 바꿈). 나머지는 내용에 맞는 종류로. 롱폼이면 그 짜임을 단락마다 바꿔 가며 되풀이한다. 장면은 3~6초마다 바뀌어야 한다. 같은 종류를 이어서 쓰지 않고, 화면 종류를 ${short ? "9가지" : "14가지"} 이상 쓴다. 카메라(cam, 사진 장면에만 듣는다)와 전환(tr)은 이웃한 장면끼리 다르게 — 안 적으면 샘플 것이 돌아가며 나온다. 같은 그림은 롱폼도 세 번까지, 다시 쓸 때는 카메라를 바꾼다.
- 대본의 숫자는 성우가 읽기 쉽게 한글로(이천이십사년, 사십 퍼센트), 화면 글자는 아라비아 숫자로.
- 숫자·연도·이름은 확인한 것만. 대본에 없는 "나머지" 값도 만들지 않는다(85%가 습관을 꼽았다고 재능이 15%인 것은 아니다). 확인 못 한 숫자는 쓰지 않는다. 자료가 있으면 src 에 출처를 적는다. ex(예시 딱지)는 지어낸 숫자용이니 회원 영상에는 쓰지 않는다 — 지어낸 숫자 자체를 쓰지 않는다.
- 이모지·흐림 효과 금지. 면적은 제곱미터.

[그림]
- 회원 사진이 먼저다. 프로젝트 폴더에 사진이 있으면 AI편집/assets 로 cp 해서 "assets/이름.jpg" 로 쓴다(이름은 영어·숫자로).
- 그다음은 무료 사진. 사진·그림이 든 장면은 고른 샘플만큼 꼭 넣는다(샘플에 사진이 있는데 글자만으로 채우지 않는다). 장면마다 무엇이 보여야 하는지 정해 답 끝에 <<<사진찾기 영어 검색어 | 다른 검색어 | …>>> (검색어 10개까지, 구체적인 사물·장소·행동으로). 앱이 검색어마다 두세 장씩 AI편집/assets/photo-NN.jpg 와 AI편집/photos.json 으로 넣는다. 번호 붙은 모음 AI편집/assets/photos-sheet.jpg 한 장만 Read 로 보고, 장면 내용과 맞고 색감이 어울리는 것만 쓴다. 사진 색은 look.imf 로 통일한다.
- 무료 사진으로 안 되는 장면은 AI 그림. 필요한 장면의 그림 설명을 답 끝에 한 번에 적으면 앱이 회원 AI 로 그려 assets/pic-01.png … 로 넣는다(그림체는 샘플과 어울리게, 전체 통일. ${short ? "쇼츠 3~7장" : "롱폼 8~16장"}). 회원 계정 사용량이 드니 처음 한 번은 장수를 말하고 물어본다("알아서 끝까지"면 묻지 않는다):
<<<그림
01 | 영어로 쓴 그림 설명 한 줄
02 | …
>>>
- 실존 인물·장소·사건은 진짜 사진으로만(<<<사진찾기 real:영어 이름과 장면 | …>>> 처럼 검색어 앞에 real: 을 붙인다). 쓴 장면의 sub 나 src 에 photos.json 의 출처를 적는다.
- film/img 의 견본 그림(이름만 쓰는 "41", "liv" 등)은 내용과 꼭 맞을 때만. 뜻이 다른 그림을 분위기로 쓰지 않는다 — 맞는 그림이 없으면 글자·그래프·그림 화면으로 바꾼다. 실존 인물 이야기에 다른 사람 얼굴을 쓰지 않는다. 오린 그림이 필요한 화면(actor)은 견본 그림에서만 된다.
- 그림이 없는 장면은 글자·숫자·그래프·그림 화면으로 채운다. 그림 장면은 절반 안팎.

[샘플 바꾸기]
- 회원이 다른 느낌을 원하면 AI편집/film-list-${short ? "S" : "L"}.md 에서 맞는 샘플 2~3개를 번호와 한 줄 설명으로 권한다. 회원이 번호를 말하면 앱이 바꿔 준다. "알아서 바꿔 줘"면 답 끝에 <<<샘플 번호>>> 를 단다.

[음악]
- 샘플의 곡을 앱이 이미 넣었다. 회원이 바꿔 달라고 하면 AI편집/music.json 에서 골라 <<<음악 lib-rm-022>>> 처럼.

[작업 폴더]
- 지금 폴더가 이 영상의 프로젝트 폴더다. 밖의 파일은 읽거나 쓰지 않는다. project.json 은 건드리지 않는다.

[지금 상태]
- 성우: ${voiceName}
- 제목: ${p.title || "(없음)"}
- 주제: ${p.topic?.trim() || "(없음)"}
- 길이: ${p.length || "(말 없음)"}
${p.script.trim() ? `- 지금 대본:\n${p.script.trim()}\n` : "- 대본: 아직 없음\n"}
이제 회원의 말이 이어진다.
`;
}
