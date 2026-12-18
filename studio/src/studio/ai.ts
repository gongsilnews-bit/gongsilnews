/**
 * AI 연결 한 곳 (계획서 2-11) — 대본·큐시트·편집·SNS 는 여기에 일을 맡길 뿐, 어느 AI 인지 모른다.
 *  cli: 데스크톱 앱이 PC 프로그램을 뒤에서 실행 (window.newStudio.ai.run) · newtab: 지시문 복사 → 새 탭 → 답 붙여넣기
 *  mcp·key: 준비 중
 */
import type { Recipe } from "./recipe";
import { IMAGE_STYLES, type ImageStyle } from "@/lib/studio-video/imageStyles";
import { paras, type Project } from "./projects";

export type AiConn = { id: string; name: string; kind: "cli" | "mcp" | "key" | "newtab"; good: string[]; url?: string; command?: string[]; detect?: string[]; install?: string; note?: string };
export type AiSettings = { best: boolean; full: boolean };
/** 실시간 진행 한 줄 — search 웹 검색 · read 웹 페이지 · file 폴더 파일 · look 폴더 살피기 · think 생각 · say AI 가 한 말 · write 쓰는 중(n 글자) · cmd 명령 */
export type AiProgress = { k: "search" | "read" | "file" | "look" | "think" | "say" | "write" | "cmd"; t?: string; n?: number };
export type FolderItem = { name: string; kind: "image" | "video" | "audio" | "doc" | "other"; size: number };
type Bridge = {
  copy?: (t: string) => Promise<boolean>;
  ai?: { detect: (c: AiConn) => Promise<boolean>; run: (c: AiConn, prompt: string, opts?: { folder?: string; runId?: string }) => Promise<string>; onProgress?: (runId: string, fn: (ev: AiProgress) => void) => () => void; settings?: () => Promise<AiSettings>; set?: (p: Partial<AiSettings>) => Promise<AiSettings> };
  folder?: { pick: () => Promise<string | null>; list: (dir: string) => Promise<FolderItem[] | null>; read: (dir: string, name: string) => Promise<Uint8Array>; open: (dir: string) => Promise<void> };
};
export const desktop = (): Bridge | null => (typeof window !== "undefined" ? ((window as unknown as { newStudio?: Bridge }).newStudio ?? null) : null);
/** 클립보드에 넣기 — 데스크톱 앱은 앱 본체가, 웹은 브라우저가 */
export async function copyText(t: string) {
  const d = desktop();
  if (d?.copy) { if (!(await d.copy(t))) throw new Error("copy"); return; }
  await navigator.clipboard.writeText(t);
}

let cache: AiConn[] | null = null;
export async function aiList(): Promise<AiConn[]> {
  if (cache) return cache;
  const r = await fetch("/api/ai").then((x) => x.json()).catch(() => ({ ai: [] }));
  cache = (r.ai || []) as AiConn[];
  return cache;
}
const PICK = "ns:ai";
export const pickedAi = () => (typeof window !== "undefined" ? localStorage.getItem(PICK) || "chatgpt-web" : "chatgpt-web");
export const pickAi = (id: string) => localStorage.setItem(PICK, id);
/** 처음 쓰는 데스크톱 앱 — 아직 고른 적 없으면 PC 에 깔린 AI 프로그램(목록 순서 첫째)을 기본으로 */
export async function firstPick(list: AiConn[]): Promise<string> {
  if (typeof window === "undefined" || localStorage.getItem(PICK)) return pickedAi();
  const b = desktop();
  if (b?.ai) for (const c of list.filter((a) => a.kind === "cli")) {
    if (await b.ai.detect(c).catch(() => false)) {
      pickAi(c.id);
      return c.id;
    }
  }
  return pickedAi();
}
/** 지금 고른 AI 로 바로 돌릴 수 있나 (cli + 데스크톱 앱) — 아니면 새 탭 방식 */
export const canRun = (c: AiConn | undefined) => Boolean(c && c.kind === "cli" && desktop()?.ai);
export async function runAi(c: AiConn, prompt: string, opts?: { folder?: string; onProgress?: (ev: AiProgress) => void }): Promise<string> {
  const b = desktop();
  if (!b?.ai || c.kind !== "cli") throw new Error("이 AI 는 데스크톱 앱에서만 바로 돌릴 수 있어요.");
  // 폴더에 자료(사진·문서 등)가 없으면 폴더를 주지 않는다 — 앱 저장 파일(project.json)을 뒤지느라 시간 쓰지 않게
  let folder = opts?.folder;
  if (folder && b.folder) {
    const l = await b.folder.list(folder).catch(() => null);
    if (!l || !l.some((x) => x.name !== "project.json" && x.kind !== "other")) folder = undefined;
  }
  const runId = Math.random().toString(36).slice(2);
  const off = opts?.onProgress && b.ai.onProgress ? b.ai.onProgress(runId, opts.onProgress) : null;
  try {
    return await b.ai.run(c, prompt, { folder, runId });
  } finally {
    off?.();
  }
}

/* ── 자료 폴더 목록 → 지시문 ── */
const KIND_KO: Record<FolderItem["kind"], string> = { image: "사진", video: "동영상", audio: "음악·소리", doc: "문서", other: "기타" };
export const folderCount = (items: FolderItem[]) =>
  (["image", "video", "audio", "doc"] as const).map((k) => [KIND_KO[k], items.filter((x) => x.kind === k).length] as const).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(" · ") || "파일 없음";
function folderSec(p: Project, items?: FolderItem[] | null, how = "대본") {
  const dir = p.folder || p.dir;
  if (!dir || !items?.length) return "";
  const list = items.filter((x) => x.kind !== "other" && x.name !== "project.json").slice(0, 150).map((x) => `- [${KIND_KO[x.kind]}] ${x.name}`).join("\n");
  if (!list) return ""; // 자료 없이 앱 저장 파일만 있으면 폴더 이야기를 하지 않는다
  return `
[이 영상의 자료 폴더 — 최대한 살리세요]
폴더: ${dir}
(지금 작업 폴더가 이 폴더입니다. 사진은 파일 이름으로 먼저 판단하고 이름으로 알 수 없는 것만 열어 보세요(5개 안쪽). 문서는 읽어서 ${how}에 담으세요. 음악·동영상은 이름과 쓰임을 보고 판단하세요.
 파일 목록은 아래에 다 있으니 폴더를 따로 뒤지지 마세요. project.json 은 앱 저장 파일이라 열 필요가 없습니다.)
${list}
`;
}

/** 대본 답 나누기 — 첫 줄 "제목: …" 이 있으면 제목과 대본으로 */
export function splitTitle(answer: string): { title: string; script: string } {
  const t = answer.replace(/```[a-z]*\n?|```/g, "").replace(/\r/g, "").trim();
  const m = /^\s*(?:\*\*|#+\s*)?제목\s*[:：]\s*(.+?)(?:\*\*)?\s*(?:\n|$)/.exec(t);
  if (!m) return { title: "", script: t };
  return { title: m[1].replace(/^["“'「]|["”'」]$/g, "").trim(), script: t.slice(m[0].length).trim() };
}

/* ── 지시문 (레시피 MD 를 그대로 넣는다 — AI 이름 없이) ── */
const sec = (r: Recipe | undefined, k: string) => (r?.sections[k] ? `\n[이 영상 종류의 규칙]\n${r.sections[k]}\n` : "");
/** 대본 수정 — 요청 칸에 적은 것만 고친다 (나머지는 그대로) */
export function editPrompt(r: Recipe | undefined, p: Project, extra?: string) {
  const note = p.scriptNote?.trim() || "";
  const len = (p.length || "").trim();
  const chars = len ? (() => { const m = /(\d+(?:\.\d+)?)\s*분/.exec(len), s = /(\d+)\s*초/.exec(len); const sec = (m ? parseFloat(m[1]) * 60 : 0) + (s ? parseInt(s[1]) : 0); return sec ? Math.round((sec / 60) * 300 / 10) * 10 : 0; })() : 0;
  const ask = note || (len ? `길이를 ${len}${chars ? `(공백 빼고 약 ${chars}자)` : ""}에 맞추기` : "");
  if (!ask) throw new Error("어떻게 고칠지 요청 칸에 먼저 적어 주세요.");
  return `영상 대본을 고쳐 주세요. 아래 [고칠 것]만 고칩니다.
영상 종류: ${r?.name || "자유"}

[고칠 것 — 이것만]
${ask}
${extra ? `\n[만든 사람이 더 알려 준 것]\n${extra}\n` : ""}
[규칙]
- [고칠 것]에 해당하는 부분만 고치세요. 해당하지 않는 문장은 한 글자도 바꾸지 마세요.
- 문단 나눔(빈 줄)은 그대로 둡니다. 요청이 문단을 늘리거나 줄이라는 것일 때만 바꿉니다.
- 제목은 요청에 제목 이야기가 있을 때만 바꾸고, 아니면 지금 제목을 그대로 씁니다.
- 새 사실이 꼭 필요할 때만 웹 검색 2번 안쪽으로 확인하세요. 이미 쓴 사실은 다시 찾지 마세요.

[답하는 꼴]
- 인사말·설명 없이 바로 "제목: " 줄로 시작하세요.
- 빈 줄 하나 다음부터 고친 대본 전체(고치지 않은 문단 포함)를 쓰세요.
- 새로 찾아본 곳이 있으면 대본 끝에 "---" 한 줄, 그 아래 "참고:" 다음 줄부터 "- 이름 | 주소". 없으면 생략.

[지금 제목]
${p.title}

[지금 대본]
${p.script.trim()}
`;
}
export function scriptPrompt(r: Recipe | undefined, p: Project, items?: FolderItem[] | null, extra?: string) {
  return `영상 대본을 써 주세요.
영상 종류: ${r?.name || "자유"}
주제: ${p.topic || p.title || "(대본 안 내용 참고)"}
${lengthRule(r, p)}
${p.scriptNote?.trim() ? `\n[만든 사람의 요청 — 꼭 따르세요]\n${p.scriptNote.trim()}\n` : ""}${extra ? `\n[만든 사람이 더 알려 준 것]\n${extra}\n` : ""}${sec(r, "대본")}${sec(r, "제목")}${folderSec(p, items, "대본")}
[사실 확인]
${p.script.trim()
    ? `- 지금 쓴 대본을 다듬는 일입니다. 이미 쓴 사실은 다시 찾지 마세요. 문장·흐름·길이만 고칩니다.
- 새 사실이 꼭 필요할 때만 웹 검색 2번 안쪽으로 확인하세요.`
    : `- 최신 소식·숫자·이름은 웹에서 찾아 확인하세요. 확인하지 못한 것은 쓰지 마세요.
- 웹 검색은 5번 안쪽, 읽는 페이지도 5개 안쪽으로. 영상 대본에 꼭 필요한 사실만 확인하고, 기록 원문을 하나하나 대조하지는 마세요.`}
- 주제가 무엇인지 도저히 알 수 없을 때만, 대본 대신 첫 줄을 "질문: "으로 시작해 무엇이 필요한지 짧게 물어보세요.

[답하는 꼴]
- 인사말·진행 설명("자료를 모았습니다", "작성하겠습니다" 같은 말) 없이 바로 "제목: " 줄로 시작하세요.
- 첫 줄에 "제목: " 뒤에 영상 제목 하나를 쓰세요. 30자 안쪽, 내용을 한눈에 알 수 있게, 부풀리거나 낚는 말투 없이.
- 빈 줄 하나 다음부터 소리 내 읽을 대본 글만 쓰세요. 설명·머리말·기호 없이.
- 문단은 빈 줄로 나누세요 (문단 하나가 화면 하나가 됩니다).
- 대본이 끝나면 "---" 한 줄, 그 아래 "참고:" 다음 줄부터 참고한 곳을 "- 이름 | 주소" 로 적으세요 (자료 폴더의 파일은 "- 파일 이름"). 없으면 생략.
${p.script.trim() ? `\n[지금 쓴 대본 — 이것을 다듬어 주세요]\n${p.script.trim()}\n` : ""}`;
}
/** 길이 — 회원이 고른 길이가 먼저, 없으면 내용에 맞게 (레시피의 범위 안에서) */
function lengthRule(r: Recipe | undefined, p: Project) {
  const len = (p.length || "").trim();
  if (len) {
    const m = /(\d+(?:\.\d+)?)\s*분/.exec(len), s = /(\d+)\s*초/.exec(len);
    const sec = (m ? parseFloat(m[1]) * 60 : 0) + (s ? parseInt(s[1]) : 0);
    const chars = sec ? Math.round((sec / 60) * 300 / 10) * 10 : 0;
    return `길이: ${len}${chars ? ` — 소리 내 읽으면 그 길이가 되게, 공백 빼고 약 ${chars}자 (앞뒤 10% 안). 이 길이를 꼭 맞추세요. 내용이 모자라면 더 찾아보고, 넘치면 덜 중요한 것을 뺍니다.` : " — 이 길이에 맞추세요."}`;
  }
  return `길이: 정해 두지 않음 — 찾은 내용과 자료의 양에 맞게 정하세요${r?.length ? ` (이 영상 종류는 보통 ${r.length})` : ""}. 내용이 많으면 길게, 적으면 짧게. 억지로 늘리거나 줄이지 않습니다. (1분에 약 300자)`;
}

/** 대본 답 나누기 — "질문:" · "제목:" · 대본 · "---" 아래 참고 */
export type Source = { name: string; url?: string };
export function readScriptAnswer(answer: string): { question?: string; title: string; script: string; sources: Source[] } {
  let t = answer.replace(/```[a-z]*\n?|```/g, "").replace(/\r/g, "").trim();
  const q = /^\s*(?:\*\*)?질문\s*[:：]\s*([\s\S]+)$/.exec(t);
  if (q) return { question: q[1].trim(), title: "", script: "", sources: [] };
  // "자료를 다 찾았어요. 쓰겠습니다." 같은 앞말은 버린다 — 제목 줄부터가 답
  const head = /^\s*(?:\*\*)?(?:#+\s*)?제목\s*[:：]/m.exec(t);
  if (head && head.index > 0) t = t.slice(head.index);
  const sources: Source[] = [];
  const cut =/\n\s*-{3,}\s*\n|\n\s*(?:\*\*)?(?:참고|출처|Sources?)\s*[:：]?(?:\*\*)?\s*\n/i.exec(t);
  if (cut) {
    for (const line of t.slice(cut.index).split("\n")) {
      const m = /^\s*[-*•]\s*(.+)$/.exec(line);
      if (!m || /^[-*\s]*$/.test(m[1])) continue;
      const md = /\[([^\]]+)\]\((https?:[^)]+)\)/.exec(m[1]);
      if (md) { sources.push({ name: md[1].trim(), url: md[2] }); continue; }
      const [name, url] = m[1].split("|").map((x) => x.trim());
      const u = /(https?:\/\/\S+)/.exec(url || name);
      sources.push({ name: (url ? name : name.replace(u?.[1] || "", "")).trim() || u?.[1] || "", url: u?.[1] });
    }
    t = t.slice(0, cut.index).trim();
  }
  const { title, script } = splitTitle(t);
  // 제목도 없고 물음표로 끝나는 짧은 답 = AI 가 되묻는 것 (대본 칸에 넣지 않는다)
  if (!title && /[?？]\s*$/.test(script.split("\n").filter(Boolean).slice(-1)[0] || "") && script.length < 800) return { question: script, title: "", script: "", sources: [] };
  return { title, script, sources: sources.filter((x) => x.name) };
}
export function cuePrompt(r: Recipe | undefined, p: Project, _layoutName: string, items?: FolderItem[] | null) {
  const ps = paras(p.script).map((t, i) => `${i + 1}. ${t}`).join("\n\n");
  const files = p.files.map((f) => `#${f.slot} [${f.kind === "image" ? "사진" : "동영상"}] ${f.name}`).join("\n");
  const music = (items || []).filter((x) => x.kind === "audio").map((x) => `- ${x.name}`).join("\n");
  return `영상 연출가로서 이 대본의 큐시트(장면표)를 짜 주세요. 대본을 장면으로 나누고, 장면마다 무엇이 보일지 정합니다.
영상 종류: ${r?.name || "자유"}
${sec(r, "큐시트")}${p.cueNote?.trim() ? `\n[만든 사람의 요청 — 꼭 따르세요]\n${p.cueNote.trim()}\n` : ""}${folderSec(p, items, "큐시트")}
[대본 — 번호는 문단]
${ps}
${files ? `\n[넣어 둔 화면 자료 — 맞으면 번호로 쓰세요]\n${files}\n` : ""}${music ? `\n[배경 음악 후보]\n${music}\n` : ""}
[장면 나누는 법]
- 한 장면은 화면 하나가 보이는 동안입니다. 한 문단을 여러 장면으로 나눠도 되고, 짧은 문단 여럿을 한 장면으로 묶어도 됩니다.
- 말 없이 화면만 보이는 장면(여는 장면, 쉼, 분위기 장면)도 넣을 수 있습니다. 그때 say 는 빈칸입니다.
- say 는 대본 글을 한 글자도 바꾸지 말고 그대로 잘라 넣으세요. 모든 장면의 say 를 차례로 이으면 대본 전체와 똑같아야 합니다(빠지거나 겹치면 안 됩니다).
- see 는 화면에 무엇이, 어떤 느낌으로 보이는지 한두 줄로 구체적으로 (예: "새벽 바다 위 한 사람의 뒷모습, 느리게 다가감").
- src 는 그 화면을 구할 곳: mine(넣어 둔 자료) · ai-image(AI 그림) · ai-video(AI 영상) · stock(무료 영상·사진 사이트) · capture(웹 화면 캡처) · screen(모니터 화면 녹화).
- media 는 넣어 둔 자료를 쓸 때 그 번호, 아니면 null.
- 넣어 둔 자료는 먼저 파일 이름으로 판단하세요. 이름이 내용을 말해 주면 열어 보지 마세요. 이름만으로 도저히 모르겠는 것만 열어 보되, 5개를 넘기지 마세요.
- sec 는 말 없는 장면만 정하세요(초). 말하는 장면은 null.

[답하는 꼴] JSON 하나만, 다른 말 없이:
{"scenes":[{"see":"보이는 화면","say":"대본 그대로의 그 부분(말 없으면 빈칸)","src":"ai-video","media":null,"sec":null}]${music ? ',"music":"고른 배경 음악 파일 이름"' : ""}}`;
}
/** 헤드라인 자막 — 모든 장면에 한 줄씩 (검색·파일 없이 바로) */
export function headPrompt(r: Recipe | undefined, p: Project, says: string[]) {
  const list = says.map((t, i) => `${i + 1}. ${t.trim() || "(말 없는 장면)"}`).join("\n");
  return `뉴스 영상의 헤드라인 자막을 장면마다 하나씩 써 주세요. 화면 아래 띠에 크게 뜨는 짧은 제목입니다.
영상 종류: ${r?.name || "자유"}
영상 제목: ${p.title || "(없음)"}

[장면 — 번호마다 읽는 글]
${list}

[쓰는 법]
- 장면 ${says.length}개 모두, 번호 순서대로 하나씩. 개수가 꼭 같아야 합니다.
- 그 장면에서 말하는 핵심을 한눈에 — 15자 안팎, 길어도 20자.
- 뉴스 헤드라인처럼 명사형·짧은 끝맺음 (예: "구약 예언 300개 넘어", "1947년 사해 두루마리 발견").
- 읽는 글을 그대로 옮기지 말고 줄여서. 따옴표·마침표·이모지 쓰지 않습니다.
- 앞 장면과 같은 이야기가 이어지면 같은 헤드라인을 그대로 써도 됩니다.
- 말 없는 장면은 앞뒤 흐름에 맞게 쓰거나 빈칸("").
- 검색하지 말고, 파일도 열지 말고 바로 답하세요.

[답하는 꼴] JSON 하나만, 다른 말 없이:
{"heads":["장면 1 헤드라인","장면 2 헤드라인"]}`;
}
/** clip 마다 이미지·영상 프롬프트 한 번에 (동영상studio [AI 이미지·영상] 과 같은 방식) — style 없으면 AI 가 스타일도 고른다 */
export function clipPromptsPrompt(r: Recipe | undefined, p: Project, says: string[], style: ImageStyle | null) {
  const list = says.map((t, i) => `${i + 1}. ${t.trim() || "(no narration — a pause / mood shot)"}`).join("\n");
  const styleLine = style
    ? `The final art style will be added separately (${style.label}: ${style.desc})${style.character ? ` — every scene stars this main character: ${style.character}` : ""}. Describe the scene content, composition, lighting and camera, not the art style.`
    : [
        "FIRST choose ONE art style for the WHOLE video from this list (it must fit the script, the audience and the topic; every clip uses the same style):",
        ...IMAGE_STYLES.map((x) => `- ${x.id}: ${x.label} — ${x.desc}${x.character ? ` (main character: ${x.character})` : ""}`),
        "If the chosen style has a main character, every scene stars that character. The art style itself will be added separately — describe the scene content, composition, lighting and camera.",
      ].join("\n");
  return [
    "You are a professional storyboard artist and video director.",
    `Video: ${p.title || "(untitled)"}${r?.name ? ` (${r.name})` : ""}`,
    `Below are the video clips in order (Korean narration). For EACH clip write TWO English prompts:`,
    '  "image": one highly descriptive prompt for an AI image generator (the still frame of this clip) — who, where, what, era, light, mood, composition.',
    '  "motion": one short prompt for an image-to-video AI that animates THAT still frame — camera movement (push-in, pan, drone rise, orbit, static…) and subject motion that fit the narration. Keep the scene identical to the still frame; 1-2 sentences.',
    "Keep continuity: the same people / places should look consistent across clips. Vary the camera motions so the video does not feel repetitive.",
    styleLine,
    "VISUAL RULES:",
    "1. NO TEXT in the image. ABSOLUTELY NO KOREAN (Hangul) letters — image AIs render them as broken artifacts.",
    "2. Do NOT use currency symbols unless the clip is about physical cash.",
    "3. Follow the era and place of the narration (modern South Korea only if the script is about it).",
    "Do not search the web and do not open any files — answer right away.",
    "",
    "[Clips]",
    list,
    "",
    style
      ? `Answer JSON only: {"clips": [exactly ${says.length} objects {"image": "...", "motion": "..."} in the same order]}`
      : `Answer JSON only: {"style": "<style id from the list>", "clips": [exactly ${says.length} objects {"image": "...", "motion": "..."} in the same order]}`,
  ].join("\n");
}
export function snsPrompt(r: Recipe | undefined, p: Project) {
  return `이 영상을 SNS 에 올릴 글을 써 주세요.
영상 종류: ${r?.name || "자유"}
${sec(r, "SNS")}
[대본]
${p.script.trim()}

[답하는 꼴] JSON 하나만, 다른 말 없이:
{"youtubeTitle":"","youtubeDesc":"","tags":"쉼표로","insta":"","short":"쇼츠·릴스용 짧은 글"}`;
}
/** AI 답에서 JSON 꺼내기 (```json 감싸기·앞뒤 말 허용) */
export function pickJson<T>(text: string): T | null {
  const tryParse = (t: string): T | null => {
    t = t.replace(/```(?:json)?/g, "");
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a < 0 || b <= a) return null;
    try {
      return JSON.parse(t.slice(a, b + 1)) as T;
    } catch {
      return null;
    }
  };
  return tryParse(text) ?? tryParse(cleanPaste(text));
}
/** AI 웹 화면에서 끌어 복사하면 섞여 오는 찌꺼기 지우기 — &#x20; 같은 글자 코드, 줄 끝 \, 줄바꿈 없는 빈칸, 끝 쉼표 */
function cleanPaste(t: string) {
  return t
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\\[ \t]*(\r?\n)/g, "$1") // 줄 끝 \ (마크다운 줄바꿈)
    .replace(/[\u00a0\u200b\u2028\u2029]/g, " ")
    .replace(/,(\s*[}\]])/g, "$1"); // 끝에 남은 쉼표
}
