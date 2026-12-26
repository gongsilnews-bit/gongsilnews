/**
 * AI 연결 한 곳 (계획서 2-11) — 대본·큐시트·편집·SNS 는 여기에 일을 맡길 뿐, 어느 AI 인지 모른다.
 *  cli: 데스크톱 앱이 PC 프로그램을 뒤에서 실행 (window.newStudio.ai.run) · newtab: 지시문 복사 → 새 탭 → 답 붙여넣기
 *  mcp·key: 준비 중
 */
import type { Recipe } from "./recipe";
import type { ImageStyle } from "@/lib/studio-video/imageStyles";
import { CUE_STYLES } from "./imageStylesMore";
import { paras, type Project } from "./projects";

export type AiConn = { id: string; name: string; kind: "cli" | "mcp" | "key" | "newtab"; good: string[]; url?: string; command?: string[]; detect?: string[]; install?: string; note?: string };
export type AiSettings = { best: boolean; full: boolean };
/** 실시간 진행 한 줄 — search 웹 검색 · read 웹 페이지 · file 폴더 파일 · look 폴더 살피기 · think 생각 · say AI 가 한 말 · write 쓰는 중(n 글자) · cmd 명령 */
export type AiProgress = { k: "search" | "read" | "file" | "look" | "think" | "say" | "write" | "cmd" | "session" | "text"; t?: string; n?: number };
export type FolderItem = { name: string; kind: "image" | "video" | "audio" | "doc" | "other"; size: number };
type Bridge = {
  copy?: (t: string) => Promise<boolean>;
  ai?: { detect: (c: AiConn) => Promise<boolean>; run: (c: AiConn, prompt: string, opts?: { folder?: string; runId?: string; edit?: boolean; chat?: boolean; session?: string }) => Promise<string>; cancel?: (runId: string) => Promise<boolean>; onProgress?: (runId: string, fn: (ev: AiProgress) => void) => () => void; settings?: () => Promise<AiSettings>; set?: (p: Partial<AiSettings>) => Promise<AiSettings> };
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
  // 순서 — Codex · Claude Code · ChatGPT(새 탭) · Claude(새 탭) · Gemini(새 탭) (2026-12-21 사장님) — 서버가 옛 순서로 줘도 화면은 이 순서
  const ORDER = ["codex", "claude-code", "chatgpt-web", "claude-web", "gemini-web"];
  const rank = (id: string) => { const i = ORDER.indexOf(id); return i < 0 ? ORDER.length : i; };
  cache = ((r.ai || []) as AiConn[]).slice().sort((x, y) => rank(x.id) - rank(y.id));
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
export async function runAi(c: AiConn, prompt: string, opts?: { folder?: string; onProgress?: (ev: AiProgress) => void; /** ✦ AI 자동편집 — 그 폴더 안에서 파일 쓰기·하이퍼프레임스 검사 (2026-12-21) */ edit?: boolean }): Promise<string> {
  const b = desktop();
  if (!b?.ai || c.kind !== "cli") throw new Error("이 AI 는 데스크톱 앱에서만 바로 돌릴 수 있어요.");
  // 폴더에 자료(사진·문서 등)가 없으면 폴더를 주지 않는다 — 앱 저장 파일(project.json)을 뒤지느라 시간 쓰지 않게
  let folder = opts?.folder;
  if (folder && b.folder && !opts?.edit) {
    const l = await b.folder.list(folder).catch(() => null);
    if (!l || !l.some((x) => x.name !== "project.json" && x.kind !== "other")) folder = undefined;
  }
  const runId = Math.random().toString(36).slice(2);
  const off = opts?.onProgress && b.ai.onProgress ? b.ai.onProgress(runId, opts.onProgress) : null;
  try {
    return await b.ai.run(c, prompt, { folder, runId, edit: opts?.edit });
  } finally {
    off?.();
  }
}

/** ✦ 대화로 만들기 — 그 프로젝트 폴더에서 같은 대화를 이어 간다 (session). 글자는 onProgress 의 text 로 바로바로 (2026-12-22) */
export async function chatAi(c: AiConn, prompt: string, opts: { folder: string; session?: string; onProgress?: (ev: AiProgress) => void; /** [■ 정지] 에 쓸 번호 */ onRunId?: (runId: string) => void }): Promise<string> {
  const b = desktop();
  if (!b?.ai || c.kind !== "cli") throw new Error("대화로 만들기는 데스크톱 앱에서 Claude Code 로 돼요.");
  const runId = Math.random().toString(36).slice(2);
  opts.onRunId?.(runId);
  const off = opts.onProgress && b.ai.onProgress ? b.ai.onProgress(runId, opts.onProgress) : null;
  try {
    return await b.ai.run(c, prompt, { folder: opts.folder, runId, chat: true, session: opts.session });
  } finally {
    off?.();
  }
}

/** [■ 정지] — 돌고 있는 AI 를 멈춘다. 멈추면 run 은 "NS_CANCELLED" 오류로 끝난다 (2026-12-23) */
export async function cancelAi(runId: string): Promise<boolean> {
  const b = desktop();
  if (!b?.ai?.cancel || !runId) return false;
  return b.ai.cancel(runId).catch(() => false);
}
export const isCancelled = (e: unknown) => (e instanceof Error ? e.message : String(e)).includes("NS_CANCELLED");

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
/** [✦ AI 큐시트 만들기] — 대본을 문장 번호로 나눠 clip 을 정하고 자막·제목·움직임·전환을 채운다.
 *  AI 는 글을 다시 쓰지 않고 번호만 답한다 (대본이 바뀌지 않게). 이미지·영상 프롬프트는 따로 (2026-12-21 사장님) */
export const CUE_MOODS: [string, string][] = [["", "AI가 알아서"], ["calm", "차분하게"], ["dyn", "역동적으로"]];
export function cueSheetPrompt(r: Recipe | undefined, p: Project, sentences: string[], mood: string, note: string, keep?: boolean) {
  const list = sentences.map((t, i) => `${i + 1}. ${t}`).join("\n");
  const moodText = mood === "calm" ? "차분하게 — clip 을 길게(3~5문장), 움직임은 느린 줌인·줌아웃 위주, 전환은 서서히가 대부분"
    : mood === "dyn" ? "역동적으로 — clip 을 짧게(1~2문장), 움직임을 자주 바꾸고, 전환은 밀기·위로밀기·확대·닦아내기를 섞어서"
    : "내용과 분위기에 맞게 AI 가 알아서 — 이야기가 바뀌는 곳에서 나누고, 강조할 곳은 짧게";
  return `뉴스 영상의 큐시트를 만들어 주세요. 대본을 clip(화면 한 장면)으로 나누고, clip 마다 자막·제목·움직임·전환과 화면 자료 검색어를 정합니다.
영상 종류: ${r?.name || "자유"}
영상 제목: ${p.title || "(없음)"}
분위기: ${moodText}
${note.trim() ? `\n[만든 사람의 요청 — 꼭 따르세요]\n${note.trim()}\n` : ""}${sec(r, "큐시트")}
${keep ? "[clip — 번호마다 읽는 글]" : "[대본 — 문장 번호]"}
${list}

${keep ? `[clip 은 이미 나뉘어 있어요]
- 번호 하나가 이미 clip 하나입니다. 나누거나 합치지 말고, 모든 번호를 from 과 to 가 같게(1~${sentences.length}) 하나씩 답하세요.
- 글은 고쳐 쓰지 않습니다.
` : `[나누는 법]
- 글은 절대 고쳐 쓰지 말고 문장 번호로만 나눕니다. clip 하나 = from 번부터 to 번까지.
- 1번부터 ${sentences.length}번까지 빠짐없이, 순서대로, 겹치지 않게 (다음 clip 의 from = 앞 clip 의 to + 1).
- 이야기·화면이 바뀌는 곳에서 나눕니다. 한 clip 은 보통 5~15초(1문장에 3초쯤).
`}
[clip 마다 정할 것]
- cap: 메인텍스트 — 화면 아래 띠에 크게 뜨는 헤드라인. 15자 안팎, 길어도 20자. 명사형·짧은 끝맺음, 따옴표·마침표·이모지 없이. 읽는 글을 그대로 옮기지 말고 줄여서.
- title: 제목 자막 윗줄 — 영상 내내 고정되는 제목(영상 제목을 짧게, 14자 안팎). 첫 clip 에만 쓰고 나머지는 모두 ""(그대로 이어짐).
- title2: 제목 자막 아랫줄 — 이 clip 에서 말하는 내용을 한눈에(예: "현실 진단" · "에이전트 80%가 AI 사용" · "1단계 AI를 비서로"). 14자 안팎. clip 마다 꼭 쓰고, 내용에 따라 계속 바뀌게. 메인텍스트(cap)과 똑같은 말은 피합니다.
- move: 사진 움직임 — 줌인 · 줌아웃 · 오른쪽으로 · 왼쪽으로 · 아래로 · 멈춤 중 하나, 알아서 번갈게 하려면 "".
- trans: 이 clip 으로 넘어올 때 화면 전환 — 서서히 · 바로 · 밀기 · 위로밀기 · 확대 · 닦아내기 중 하나.
- kind · en · ko: 이 clip 화면에 깔 무료 자료(Pixabay)를 찾을 검색어.
  kind 는 움직이는 화면이 맞으면 "video", 아니면 "photo".
  en 은 짧은 영어 검색어 2~3개(2~4단어), 구체적인 것부터. 실제로 찍을 수 있는 것(장소·물건·행동·자연·도시·뒷모습)으로 — 유명인·상표·특정 사건은 자료실에 없습니다.
  ko 는 한국 부동산 사진(아파트·거리·실내·동네 이름)용 한국어 1~3단어, 부동산·건물·거리·한국 장소 이야기가 아니면 "".
  영상 전체가 같은 느낌(같은 시대·장소)이 되게, 같은 화면이 되풀이되지 않게.
- 이미지·영상 프롬프트는 쓰지 않습니다. 검색하지 말고, 파일도 열지 말고 바로 답하세요.

[답하는 꼴] JSON 하나만, 다른 말 없이:
{"clips":[{"from":1,"to":2,"cap":"메인텍스트","title":"고정 제목","title2":"소주제","move":"줌인","trans":"서서히","kind":"video","en":["real estate agent laptop","office work"],"ko":""},{"from":3,"to":5,"cap":"메인텍스트","title":"","title2":"","move":"","trans":"밀기","kind":"photo","en":["apartment complex korea"],"ko":"아파트 단지"}]}`;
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

[제목 — 화면 위 띠, titles]
- 같은 개수로 titles 도 씁니다. 몇 장면씩 묶인 큰 주제(소제목)입니다 — 10자 안팎, 길어도 16자.
- 주제가 바뀌는 장면에만 쓰고, 앞과 같은 주제가 이어지는 장면은 빈칸("") — 빈칸이면 앞 제목이 그대로 이어집니다.
- 1번 장면은 꼭 씁니다. 영상 전체에서 3~6번쯤 바뀌면 알맞습니다.
- 두 줄이 필요하면 "윗줄 / 아랫줄" 처럼 빗금으로.
- 검색하지 말고, 파일도 열지 말고 바로 답하세요.

[답하는 꼴] JSON 하나만, 다른 말 없이:
{"heads":["장면 1 헤드라인","장면 2 헤드라인"],"titles":["장면 1 제목",""]}`;
}
/** clip 마다 이미지·영상 프롬프트 한 번에 (동영상studio [AI 이미지·영상] 과 같은 방식) — style 없으면 AI 가 스타일도 고른다 */
/** 큐시트 [✦ 영상 찾아 주기] — AI 는 clip 마다 무료 자료실 검색어만 만든다. 찾기는 앱이 허락된 곳(Pixabay·공실뉴스 사진)에서 (2026-12-19 사장님 회의) */
export type FindPlan = { kind: "video" | "photo"; en: string[]; ko: string };
export function findMediaPrompt(r: Recipe | undefined, p: Project, says: string[]) {
  const list = says.map((t, i) => `${i + 1}. ${t.trim() || "(no narration — a pause / mood shot)"}`).join("\n");
  return [
    "You are a video editor choosing STOCK footage for each clip of a Korean video.",
    `Video: ${p.title || "(untitled)"}${r?.name ? ` (${r.name})` : ""}`,
    "For EACH clip below, write search terms for a free stock library (Pixabay):",
    '  "kind": "video" if moving footage fits better, else "photo".',
    '  "en": 2 or 3 short ENGLISH search queries (2-4 words each), most specific first, then broader. Describe what can actually be FILMED (places, objects, actions, nature, city, people from behind) — stock libraries have no famous people, no brands, no specific events.',
    '  "ko": 1-3 Korean words for a Korean real-estate photo library (apartment, street, interior, neighborhood names) — empty string "" if the clip is not about real estate, buildings, streets or a Korean place.',
    "Keep the visual style consistent across clips (same era / place). Vary the shots so the video does not repeat the same image.",
    "Do not search the web and do not open any files — answer right away.",
    "",
    "[Clips]",
    list,
    "",
    `Answer JSON only: {"clips": [exactly ${says.length} objects {"kind": "video", "en": ["...", "..."], "ko": ""} in the same order]}`,
  ].join("\n");
}

/** [✦ 영상 찾아 주기] 2단계 — 앱이 찾은 후보 중 clip 마다 AI 가 하나 고른다 (그림은 못 보니 설명·태그·길이로, 2026-12-21 사장님 "AI가 해줬으면") */
export type PickCand = { kind: "image" | "video"; sec?: number; desc: string };
export function pickMediaPrompt(p: Project, clips: { n: number; say: string; c: PickCand[] }[]) {
  const body = clips.map((x) => [`[clip ${x.n}] ${x.say.trim() || "(말 없는 clip — 분위기 화면)"}`, ...x.c.map((c, i) => `  ${i + 1}. ${c.kind === "video" ? `영상 ${c.sec ? `${Math.round(c.sec)}초` : ""}` : "사진"} — ${c.desc}`)].join("\n")).join("\n\n");
  return `영상 편집자로서 clip 마다 화면에 쓸 무료 자료를 하나씩 골라 주세요.
영상 제목: ${p.title || "(없음)"}

clip 마다 읽는 글과, 무료 자료실에서 찾은 후보(번호 · 종류 · 설명 태그)가 있습니다.

${body}

[고르는 법]
- 읽는 글의 내용·분위기에 가장 잘 맞는 것. 설명 태그로 판단합니다.
- 한국 이야기면 외국 느낌이 강한 것(외국 국기·외국 글자·외국 도시 이름)은 피합니다.
- 같은 자료를 여러 clip 에 쓰지 않습니다. 앞뒤 clip 이 비슷한 장면만 되지 않게.
- 영상 clip 은 되도록 영상, 길이가 읽는 글보다 짧지 않은 것.
- 맞는 것이 하나도 없으면 0.
- 검색하지 말고, 파일도 열지 말고 바로 답하세요.

[답하는 꼴] JSON 하나만, 다른 말 없이 — clip 번호와 고른 후보 번호:
{"picks":[{"clip":${clips[0]?.n ?? 1},"pick":2}]}`;
}
export function clipPromptsPrompt(r: Recipe | undefined, p: Project, says: string[], style: ImageStyle | null) {
  const list = says.map((t, i) => `${i + 1}. ${t.trim() || "(no narration — a pause / mood shot)"}`).join("\n");
  const styleLine = style
    ? `The final art style will be added separately (${style.label}: ${style.desc})${style.character ? ` — every scene stars this main character: ${style.character}` : ""}. Describe the scene content, composition, lighting and camera, not the art style.`
    : [
        "FIRST choose ONE art style for the WHOLE video from this list (it must fit the script, the audience and the topic; every clip uses the same style):",
        ...CUE_STYLES.map((x) => `- ${x.id}: ${x.label} — ${x.desc}${x.character ? ` (main character: ${x.character})` : ""}`),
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
    "KINDS OF IMAGES — choose freely, whatever tells this clip best, and vary them through the video:",
    "a story scene · an extreme close-up of an object or face · a wide establishing or aerial view · a map · a diagram or cutaway · a chart or infographic · a side-by-side comparison · a timeline · a bold title card · a sign, newspaper, document or phone screen · a symbolic or surreal metaphor · a montage of several things.",
    "Text, numbers and symbols inside the image are welcome when they help. Write the exact words to show in double quotes, in the language of the narration (Korean is fine), keep them short, and say where they go and how big. Use only facts and numbers that are in the narration.",
    "Follow the era and place of the narration (modern South Korea only if the script is about it).",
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
