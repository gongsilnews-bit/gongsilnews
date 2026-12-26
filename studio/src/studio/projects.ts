/**
 * 프로젝트 = 영상 하나 (2026-12-18 계획서 2-5). ① 대본 ② 큐시트 ③ 녹화 ④ 편집 ⑤ SNS 를 한 곳에.
 * 글·고른 것은 이 PC 브라우저(localStorage), 사진·동영상은 IndexedDB. 데스크톱 앱에선 나중에 작업 파일 하나로.
 */
import type { ListingData, TplScene } from "./tpl/types";
import type { TplPick } from "./tpl/index";
export type Layout = "news" | "pip" | "lr" | "cam";
export type CueRow = { media?: number | null; cap?: string; head?: string; want?: string }; // media: 없음=그대로 · 0=모니터 · N=자료 N번 · want=AI가 제안한 화면 자료
/** 큐시트 장면 하나 — see: 보이는 화면(설명) · say: 읽을 글(대본의 그 부분, 빈칸=말 없는 장면) · sec: 길이(비우면 글자 수로) · src: 화면을 구할 곳 · media: 넣은 자료 번호(0=모니터 화면) */
export type SceneSrc = "mine" | "ai-image" | "ai-video" | "stock" | "capture" | "screen";
export type Scene = { id: string; see?: string; say: string; head?: string; img?: string; motion?: string; sec?: number; src?: SceneSrc; media?: number | null; /** 녹화 때 자료 사진 움직임 — "줌인"·"줌아웃"·"오른쪽으로"·"왼쪽으로"·"아래로"·"멈춤" (없으면 자동, 2026-12-18) */ move?: string; /** 제목 자막 윗줄 = 고정 제목(영상 제목) — 비우면 앞 clip 것이 이어짐 (2026-12-21 사장님) */ title?: string; /** 제목 자막 아랫줄 = 소주제 — 주제가 바뀔 때만 쓰고 비우면 앞 것이 이어짐 (2026-12-21 사장님 "왼쪽은 고정 제목, 우측은 바뀌는 소주제") */ title2?: string; /** 화면 전환 — 바로·밀기·위로밀기·확대·닦아내기 (없으면 서서히) */ trans?: string; /** 영상 소리 — 켜면 녹화 때 PC 소리로 나온다 (기본 끔, 2026-12-21 사장님) */ sound?: boolean };
export const SRC_KO: Record<SceneSrc, string> = { mine: "내 자료", "ai-image": "AI 그림", "ai-video": "AI 영상", stock: "무료 영상", capture: "웹 캡처", screen: "모니터 화면" };
export type FileMeta = { slot: number; name: string; kind: "image" | "video"; dur?: number }; // dur — 동영상 길이(초)
export type Sns = { youtubeTitle?: string; youtubeDesc?: string; tags?: string; insta?: string; short?: string };
/** ✦ 대화로 만들기 — 대화 한 줄 (2026-12-22). who: me 회원 · ai · app 앱이 한 일(목소리·굽기) */
export type ChatFind = { title: string; url: string; channel?: string; at?: string; why?: string };
export type ChatMsg = { id: string; who: "me" | "ai" | "app"; t: string; at: number; script?: { title: string; n: number }; video?: string; err?: boolean; steps?: string[]; finds?: ChatFind[]; pics?: { file: string; cap: string }[]; queued?: boolean; tracks?: FreeTrack[]; /** 회원이 붙인 사진 (AI편집 안 상대 경로) */ att?: string[] };
export type FreeTrack = { id: string; title: string; by: string; lic: string; sec: number; url: string; page: string };
export type Chat = { sid?: string; msgs: ChatMsg[]; known?: string; voiceSaid?: string; gv?: number; /** 앱이 찾아 넣은 사진 — 다음에 찾은 것이 앞 번호를 덮지 않게 */ photos?: { file: string; title: string; credit: string; page: string }[]; /** 사용 한도로 멈춤 — 이 때 자동으로 이어서 */ wait?: { until: number; text: string } };
export type AutoSet = { voice?: string; speed?: number; emotion?: string; pack?: string; mood?: string; find?: string; ai?: string; request?: string; ref?: string;
  /** 기록에 보여 줄 이름 (고를 때의 이름 그대로) */ voiceName?: string; packLabel?: string; aiName?: string };
export type AutoRun = {
  id: string; at: number; end?: number; status: "run" | "done" | "fail"; set: AutoSet;
  steps: { t: string; at: number }[];
  pack?: { id: string; label: string; by: "me" | "ai" };
  groups?: { cap: string; title2: string; real: string[]; en: string[]; cuts: number; say: string }[];
  shots?: { say: string; slot?: number; name?: string; source?: string; credit?: string; kind?: string; reuse?: boolean }[];
  voice?: { ok: number; fail: number; err?: string };
  deco?: string[];
  gss?: string; err?: string;
};
export type Project = {
  id: string;
  title: string;
  /** 녹화 뒤 [편집 시작]으로 만든 동영상studio 편집 파일(.gss) 폴더 — ④ 편집에서 이어서 연다 (2026-12-18) */
  video?: string;
  recipe: string; // 레시피 id (MD)
  topic: string; // 첫 화면에 적은 주제
  film?: string; // 영상 샘플 번호 (S001~ 쇼츠 · L001~ 롱폼) — 그 방식대로 만든다 (2026-12-26)
  step: number; // 지금 단계 1~5
  done: number[]; // 끝낸 단계
  script: string;
  layout: Layout | "";
  rows: CueRow[];
  scenes?: Scene[]; // 큐시트 장면 (있으면 이것이 기준 — 읽을 글을 이으면 대본)
  files: FileMeta[];
  sns: Sns;
  recorded?: boolean;
  editSrc?: string[]; // 편집할 영상 — 회원 PC 원본 경로(복사 안 함), 첫 대화에서 AI편집/assets/src-NN 로 이음 (2026-12-22)
  autoAi?: boolean; // 첫 화면 [시작] — 대본 화면이 열리면 AI 가 바로 씀 (한 번 쓰면 지움)
  refs?: string[]; // 큐시트 ① 자료 넣기 — 참고 영상 주소 (쓰는 방식은 회의 뒤에)
  scriptNote?: string; // 대본 요청 사항 — AI 로 쓰거나 다듬을 때 지시문에 그대로
  aiStyle?: string; // 큐시트 AI 이미지 스타일 id (없음·"auto" = AI 가 맞춤) · 고른 스타일 (AI 가 고른 것은 aiStyleBy)
  aiStyleBy?: string;
  /** ✦ AI 자동편집에서 고른 것 — 다음에 열면 그대로 (2026-12-22 사장님 "그 사항이 저장되어도 좋을 것 같은데") */
  auto?: AutoSet;
  chat?: Chat;
  /** ✦ AI 자동편집 기록 — 회차마다 고른 것·편집 계획·받은 자료(출처)·목소리·꾸밈·편집 파일 (최근 5번, 2026-12-22 사장님 "저장을 해 놓는 거지") */
  autoRuns?: AutoRun[];
  cueNote?: string; // 큐시트 ② 요청 사항 — AI 로 만들 때 지시문에 그대로
  cueMode?: "ai" | "self"; // 큐시트 ② — AI 로 만들기 · 직접 만들기 (고르면 ③ 큐시트 표가 보인다)
  chain?: boolean; // [시작] 자동 만들기 중 — 대본이 끝나면 큐시트까지 이어 간다 (파일에 남겨 화면이 새로 그려져도 끊기지 않게)
  autoCue?: boolean; // [시작] 자동 만들기 2/2 — 대본이 끝나면 큐시트 화면에서 AI 가 바로 채움 (한 번 쓰면 지움)
  length?: string; // 영상 길이 — 빈칸 = 자동(내용에 맞게), 아니면 "3분" 처럼 회원이 고른 것
  folder?: string; // 이 영상의 자료 폴더 (데스크톱 앱) — AI 가 그 안의 사진·문서·음악을 살려 쓴다
  sources?: { name: string; url?: string }[];
  pinned?: boolean; // 왼쪽 최근 프로젝트 맨 위에 고정 (2026-12-19 사장님 "챗GPT 같이")
  /** 영상 종류 — 없음 = 녹화형(대본→큐시트→녹화), "listing" = 공실 영상(틀형, 2026-12-19) */
  kind?: "listing";
  listing?: ListingData; // 공실 영상 — 공실 정보
  tplPick?: TplPick; // 공실 영상 — 고른 틀
  tplScenes?: TplScene[]; // 공실 영상 — 장면 (표지 · 매물 정보 · 사진 · 가격 · 끝)
  made?: string; // 공실 영상 — 만든 MP4 파일 이름 (프로젝트 폴더 안)
  /** ✦ AI 자동편집으로 만든 완성 MP4 (06 완성영상 안 전체 경로, 2026-12-21) */
  mp4?: string;
  /** 큐시트 [영상 찾아 주기]로 받은 무료 자료 — 파일 이름 · 받은 곳 · 만든 사람 · 원래 주소 (출처 표시용, 2026-12-19) */
  credits?: { name: string; source: string; credit: string; page?: string; /** 화면에 띄울 출처 자막 (비우면 안 띄움, 2026-12-21 사장님 "출처를 보여주고") */ show?: string }[]; // 대본을 쓸 때 AI 가 참고한 곳 · 넣은 자료의 출처
  music?: string; // AI 가 고른 배경 음악 (자료 폴더 안 파일 이름)
  dir?: string; // 데스크톱 앱: 이 프로젝트의 PC 폴더 (저장 위치\프로젝트\날짜 제목) — 기본 자료 폴더
  createdAt: number;
  updatedAt: number;
};
const KEY = "ns:projects";
const listeners = new Set<() => void>();
export const onProjects = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));
const emit = () => listeners.forEach((f) => f());

/* ── 저장하는 곳 ──
 * 데스크톱 앱: 내 PC 폴더 (저장 위치\프로젝트\날짜 제목\project.json + 자료 파일) — 철저하게 로컬, 인터넷으로 보내지 않음
 * 웹: 이 브라우저(localStorage·IndexedDB) */
type Store = {
  info: () => Promise<{ root: string; projects: string; isDefault: boolean; oneDrive: boolean; freeGB: number }>;
  list: () => Promise<Project[]>; save: (p: Project) => Promise<string>; remove: (id: string) => Promise<void>;
  putFile: (id: string, name: string, bytes: Uint8Array) => Promise<string>; getFile: (id: string, name: string) => Promise<Uint8Array>; delFile: (id: string, name: string) => Promise<void>;
  open: (id?: string) => Promise<void>; choose: () => Promise<{ ok: boolean; root?: string; error?: string }>;
};
export const pcStore = (): Store | null => (typeof window !== "undefined" ? ((window as unknown as { newStudio?: { store?: Store } }).newStudio?.store ?? null) : null);
// 개발 중 코드가 새로 불려도(HMR) 목록이 사라지지 않게 globalThis 에 둔다 — 사라지면 사진을 PC 대신 웹 저장소에서 찾아 빈 칸이 됐다 (2026-12-18)
const MG = globalThis as { __nsMem?: Project[] | null };
let mem: Project[] | null = MG.__nsMem ?? null; // 데스크톱: PC 폴더에서 읽어 둔 목록

/** 앱을 켤 때 한 번 — 데스크톱이면 PC 폴더에서 읽고, 예전에 브라우저에 저장된 프로젝트가 있으면 PC 폴더로 옮긴다 */
export async function initProjects() {
  const st = pcStore();
  if (!st) return;
  MG.__nsMem = mem = await st.list();
  const old = localStorage.getItem(KEY);
  if (old && old !== "[]") {
    let list: Project[] = [];
    try { list = JSON.parse(old); } catch {}
    for (const p of list) {
      if (mem.some((x) => x.id === p.id)) continue;
      const dir = await st.save(p).catch(() => "");
      if (!dir) continue;
      const files: FileMeta[] = [];
      for (const f of p.files || []) {
        const blob = await idbGet(p.id, f.slot).catch(() => null);
        if (!blob) continue;
        const name = await st.putFile(p.id, f.name, new Uint8Array(await blob.arrayBuffer())).catch(() => "");
        if (name) files.push({ ...f, name });
      }
      const n = { ...p, files, dir };
      await st.save(n).catch(() => {});
      mem.push(n);
    }
    localStorage.setItem(`${KEY}:옮긴것`, old); // 혹시 몰라 남겨 둠 (PC 폴더로 옮긴 뒤)
    localStorage.removeItem(KEY);
  }
  emit();
}

export function listProjects(): Project[] {
  if (mem) return [...mem].sort((a, b) => b.updatedAt - a.updatedAt);
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? (v as Project[]).sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}
function saveAll(list: Project[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
  emit();
}
/** 데스크톱: 메모리 목록을 바꾸고 PC 폴더에 쓴다 (폴더 경로를 받아 dir 에 넣음) */
function putPc(p: Project) {
  const st = pcStore()!;
  MG.__nsMem = mem = [p, ...(mem || []).filter((x) => x.id !== p.id)];
  emit();
  void st.save(p).then((dir) => {
    const cur = mem?.find((x) => x.id === p.id);
    if (cur && cur.dir !== dir) { cur.dir = dir; emit(); }
  }).catch((e) => console.warn("[프로젝트 저장 실패]", e));
}
export const getProject = (id: string) => listProjects().find((p) => p.id === id) || null;
export function newProject(o: Partial<Project> = {}): Project {
  const p: Project = { id: Math.random().toString(36).slice(2, 10), title: "", recipe: "", topic: "", step: 1, done: [], script: "", layout: "", rows: [], files: [], sns: {}, createdAt: Date.now(), updatedAt: Date.now(), ...o };
  if (mem) putPc(p);
  else saveAll([p, ...listProjects()]);
  return p;
}
/** keepTime — 고정·이름 바꾸기처럼 내용이 안 바뀐 저장은 순서(고친 때)를 그대로 */
export function saveProject(p: Project, keepTime?: boolean) {
  const n = { ...p, updatedAt: keepTime ? p.updatedAt : Date.now(), dir: p.dir || mem?.find((x) => x.id === p.id)?.dir };
  if (mem) putPc(n);
  else saveAll([n, ...listProjects().filter((x) => x.id !== p.id)]);
  return n;
}
export function deleteProject(id: string) {
  if (mem) {
    MG.__nsMem = mem = mem.filter((x) => x.id !== id);
    emit();
    void pcStore()!.remove(id).catch(() => {}); // 휴지통으로
    return;
  }
  const p = getProject(id);
  p?.files.forEach((f) => void delFile(id, f.slot).catch(() => {}));
  saveAll(listProjects().filter((x) => x.id !== id));
}
/** 제목 — 없으면 대본 첫 줄·주제 */
export const titleOf = (p: Project) => p.title.trim() || p.topic.trim().slice(0, 30) || p.script.trim().split("\n")[0]?.slice(0, 30) || "제목 없는 영상";

/** 대본 → 문단 (빈 줄로 나눔) — 큐시트 한 줄 = 문단 하나 */
export const paras = (s: string) => s.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
export const two = (n: number) => String(n).padStart(2, "0");

/* ── 큐시트 장면 ── 장면의 읽을 글을 차례로 이으면 대본. 대본을 ① 에서 고쳐 어긋나면 글이 같은 장면은 살려서 다시 맞춘다 */
export const sceneId = () => Math.random().toString(36).slice(2, 9);
export const scriptOf = (sc: Scene[]) => sc.map((x) => x.say.trim()).filter(Boolean).join("\n\n");
const flat = (t: string) => t.replace(/\s+/g, "");
export function scenesOf(p: Project): Scene[] {
  const ps = paras(p.script);
  if (p.scenes?.length && flat(scriptOf(p.scenes)) === flat(ps.join(""))) return p.scenes;
  // 처음이거나 대본이 바뀜 — 예전 줄(화면 번호·필요한 화면)은 그대로 옮기고, 같은 글의 장면은 살린다. 말 없는 장면은 앞 장면 뒤에
  const old = p.scenes || [];
  const used = new Set<string>();
  const out: Scene[] = [];
  const silentAfter = new Map<string, Scene[]>(); // 앞 장면 글 → 그 뒤의 말 없는 장면들
  let prev = "";
  for (const x of old) { if (x.say.trim()) prev = x.say.trim(); else silentAfter.set(prev, [...(silentAfter.get(prev) || []), x]); }
  out.push(...(silentAfter.get("") || []));
  ps.forEach((t, i) => {
    const hit = old.find((x) => x.say.trim() === t && !used.has(x.id));
    if (hit) used.add(hit.id);
    const r = p.rows[i] || {};
    out.push(hit || { id: sceneId(), say: t, see: r.want, head: r.head, media: r.media ?? undefined, src: typeof r.media === "number" ? (r.media === 0 ? "screen" : "mine") : undefined });
    out.push(...(silentAfter.get(t) || []));
  });
  return out;
}
/** 장면 길이(초) — 정한 값, 없으면 읽을 글 1초에 5자(1분 300자), 말 없는 장면은 3초 */
export const secOf = (x: Scene) => x.sec ?? (x.say.trim() ? Math.max(2, Math.round(flat(x.say).length / 5)) : 3);
export const LAYOUTS: { id: Layout; name: string; desc: string; media: boolean; cap: boolean; head: boolean }[] = [
  { id: "news", name: "뉴스형", desc: "자료 큰 창 + 카메라 창 + 로고·헤드라인·이름표·자막", media: true, cap: true, head: true },
  { id: "pip", name: "자료 꽉 + 작은 카메라", desc: "자료가 화면 가득, 카메라는 구석에 작게 + 자막", media: true, cap: true, head: false },
  { id: "lr", name: "좌우 반반", desc: "자료와 카메라가 반씩 + 자막", media: true, cap: true, head: false },
  { id: "cam", name: "카메라만", desc: "얼굴만 — 자막은 편집에서 대본으로", media: false, cap: false, head: false },
];
/** 큐시트 → 프롬프터 대본 (# 제목 · #01 자료 · ## 자막) — 녹화 창이 이 기호로 화면·자막·헤드라인을 바꾼다 */
export function compileCue(p: Project): string {
  const t = LAYOUTS.find((x) => x.id === p.layout) || LAYOUTS[0];
  if (p.scenes?.length) {
    // 장면 — 말 없는 장면의 화면은 다음 말하는 장면 앞에 (프롬프터는 읽을 글 기준이라)
    let pend: number | undefined;
    let pendMove = "";
    let pendHead = "", lastHead = "";
    let pendSound = false;
    let pendTrans = "", curTitle = p.title.trim(), curSub = ""; // 고정 제목 — 안 썼으면 영상 제목 (2026-12-21 사장님 "윗줄은 제목")
    const out: string[] = [];
    for (const x of scenesOf(p)) {
      if (typeof x.media === "number") { pend = x.media; pendMove = x.move || ""; pendTrans = x.trans && x.trans !== "서서히" ? x.trans : ""; pendSound = !!x.sound; }
      if (x.head?.trim()) pendHead = x.head.trim();
      if (x.title?.trim()) curTitle = x.title.trim(); // 비우면 앞 제목이 이어진다
      if (x.title2?.trim()) curSub = x.title2.trim(); // 소주제도 비우면 이어진다
      if (!x.say.trim()) continue;
      // clip 자막 = 아래 큰 자막 띠 (`## 글`, 2026-12-18 사장님 — 위 헤드라인 아님). 빈 clip = 자막 없음 (`## -`)
      const capT = pendHead.split("/").map((h) => h.trim()).filter(Boolean).join(" ");
      const heads = !t.cap ? [] : capT ? (capT !== lastHead ? [`## ${capT}`] : []) : lastHead ? ["## -"] : [];
      if (heads.length) lastHead = capT;
      // 제목 자막 (`# 윗줄` · `# 아랫줄`) — clip 마다 (비운 clip 은 앞 제목을 이어서 다시 적는다 → 녹화 창 큐시트 칸도 clip 마다, 2026-12-21 사장님 "빈칸이 아니라 계속 이어져야지")
      // 윗줄 = 이어지는 큰 제목 · 아랫줄 = 이 clip 내용 (아랫줄이 없으면 예전처럼 "윗줄 / 아랫줄")
      const top = curSub ? [curTitle.split("/")[0].trim(), curSub] : curTitle.split("/").map((h) => h.trim());
      const titles = curTitle || curSub ? top.filter(Boolean).slice(0, 2).map((h) => `# ${h}`) : [];
      out.push([...titles, ...heads, t.media && pend !== undefined ? `#${two(pend)}${pendMove ? ` ${pendMove}` : ""}${pendTrans ? ` ${pendTrans}` : ""}${pendSound ? " 소리" : ""}` : "", x.say.trim()].filter(Boolean).join("\n"));
      pend = undefined;
      pendMove = "";
      pendTrans = "";
      pendSound = false;
      pendHead = "";
    }
    return out.join("\n\n");
  }
  let lastHead = "", lastCap = "";
  return paras(p.script).map((txt, i) => {
    const r = p.rows[i] || {};
    const out: string[] = [];
    const head = (r.head || "").trim();
    if (t.head && head && head !== lastHead) {
      out.push(...head.split("/").map((h) => h.trim()).filter(Boolean).slice(0, 2).map((h) => `# ${h}`));
      lastHead = head;
    }
    if (t.media && typeof r.media === "number") out.push(`#${two(r.media)}`);
    const cap = (r.cap || "").trim();
    if (t.cap && cap && cap !== lastCap) {
      out.push(`## ${cap}`);
      lastCap = cap;
    }
    out.push(txt);
    return out.join("\n");
  }).join("\n\n");
}

/* ── 사진·동영상 — 데스크톱: 프로젝트 폴더의 파일 / 웹: IndexedDB. 프로젝트마다 번호(1, 2, 3…) ── */
const idb = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open("ns-files", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function idbGet(pid: string, slot: number): Promise<Blob | null> {
  const db = await idb();
  return new Promise((ok) => {
    const q = db.transaction("files").objectStore("files").get(`${pid}:${slot}`);
    q.onsuccess = () => ok((q.result as Blob) || null);
    q.onerror = () => ok(null);
  });
}
const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", bmp: "image/bmp", avif: "image/avif", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4" };
/** 확장자 없는 파일 — 첫 바이트로 종류 알기 (예전에 확장자 없이 저장된 자료) */
function sniff(b: Uint8Array, kind?: string): string {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b as ArrayBufferLike);
  const at = (i: number, s: string) => [...s].every((c, j) => u[i + j] === c.charCodeAt(0));
  if (u[0] === 0xff && u[1] === 0xd8) return "image/jpeg";
  if (u[0] === 0x89 && at(1, "PNG")) return "image/png";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  if (at(0, "GIF8")) return "image/gif";
  if (at(4, "ftyp")) return "video/mp4";
  if (u[0] === 0x1a && u[1] === 0x45 && u[2] === 0xdf && u[3] === 0xa3) return "video/webm";
  return kind === "video" ? "video/mp4" : kind === "image" ? "image/jpeg" : "application/octet-stream";
}
export const mimeOf = (name: string) => MIME[name.split(".").pop()!.toLowerCase()] || "application/octet-stream";
/** 자료 파일의 출처 자막 (화면 구석에 작게) */
export const creditShow = (p: Project, name: string) => (p.credits || []).find((c) => c.name === name)?.show || "";
/** 출처 자막 고치기 — 없으면 새로 (회원이 직접 넣은 자료도 출처를 적을 수 있게) */
export function setCreditShow(p: Project, name: string, show: string): Project {
  const cr = p.credits || [];
  const v = show.trim();
  const has = cr.some((c) => c.name === name);
  return { ...p, credits: has ? cr.map((c) => (c.name === name ? { ...c, show: v || undefined } : c)) : v ? [...cr, { name, source: "직접", credit: "", show: v }] : cr };
}
/** 녹화 창에서 고친 제목 자막(# 윗줄·# 아랫줄)·메인텍스트(## 글)을 clip 에 그대로 (2026-12-21 사장님 "저장하면 큐시트하고 일치, 싱크되게")
 *  compileCue 의 거꾸로 — 말하는 clip 하나 = 빈 줄로 나뉜 덩어리 하나. 덩어리 수가 다르면 건드리지 않는다 */
export function applyCueText(p: Project, text: string): Project {
  const sc = scenesOf(p);
  const talk = sc.map((x, i) => (x.say.trim() ? i : -1)).filter((i) => i >= 0);
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean)).filter((b) => b.length);
  if (blocks.length !== talk.length) return p;
  const out = sc.map((x) => ({ ...x }));
  let head = "";
  blocks.forEach((ls, k) => {
    const x = out[talk[k]];
    const titles = ls.filter((l) => /^#(?!#)\s+/.test(l)).map((l) => l.replace(/^#\s+/, "").trim());
    const cap = ls.find((l) => /^##\s+/.test(l));
    if (titles.length) { x.title = titles[0]; x.title2 = titles[1] || ""; }
    if (cap !== undefined) { const v = cap.replace(/^##\s+/, "").trim(); head = v === "-" ? "" : v; }
    x.head = head; // ## 줄이 없으면 앞 자막이 이어진 것
  });
  // 말 없는 clip 의 자막은 다음 말하는 clip 에 이미 옮겨 적었으니 비운다 (두 번 붙지 않게)
  out.forEach((x) => { if (!x.say.trim()) x.head = ""; });
  return { ...p, scenes: out, script: scriptOf(out) };
}
/** 자료 번호를 clip 순서대로 다시 매긴다 — clip 1 의 자료가 #01, clip 2 가 #02 … (녹화 창 큐시트 칸이 clip 순서로 나오게, 2026-12-21 사장님 "clip1부터 나와야 하는데 순서가 엉터리")
 *  데스크톱만 (PC 폴더는 파일 이름으로 읽어 번호를 바꿔도 된다 · 웹은 번호가 저장 열쇠라 그대로). 쓰지 않는 자료는 뒤 번호로 */
export function renumberByClip(p: Project): Project {
  if (!pcStore()) return p;
  const sc = scenesOf(p);
  // 번호 = clip 번호 그대로 (clip 3 의 자료는 #03). 자료 없는 clip 번호는 비워 둔다 (2026-12-21 사장님 "없으면 번호만 블랭크")
  const map = new Map<number, number>();
  sc.forEach((x, i) => { if (typeof x.media === "number" && x.media > 0 && !map.has(x.media)) map.set(x.media, i + 1); });
  let k = sc.length + 1;
  for (const f of [...p.files].sort((a, b) => a.slot - b.slot)) if (!map.has(f.slot)) map.set(f.slot, k++);
  if ([...map].every(([a, b]) => a === b)) return p;
  const to = (n: number | null | undefined) => (typeof n === "number" && n > 0 ? map.get(n) ?? n : n);
  const scenes = sc.map((x) => (typeof x.media === "number" && x.media > 0 ? { ...x, media: to(x.media) } : x));
  return {
    ...p,
    files: p.files.map((f) => ({ ...f, slot: to(f.slot) as number })).sort((a, b) => a.slot - b.slot),
    rows: p.rows.map((r) => (typeof r.media === "number" && r.media > 0 ? { ...r, media: to(r.media) } : r)),
    scenes,
    script: scriptOf(scenes),
  };
}
/** 자료 넣기 — 데스크톱은 프로젝트 폴더에 파일로 저장하고 실제 파일 이름을 돌려준다 (같은 이름이면 (2)) */
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
export async function putFile(pid: string, slot: number, f: Blob): Promise<string> {
  let name = (f as File).name || `자료 ${slot}`;
  // 확장자가 없으면 붙인다 — 없으면 다시 열 때 사진·영상인지 몰라 빈칸이 됐다 (2026-12-21)
  if (mimeOf(name) === "application/octet-stream" && EXT[f.type]) name = `${name}.${EXT[f.type]}`;
  const st = pcStore();
  if (st && mem) return st.putFile(pid, name, new Uint8Array(await f.arrayBuffer()));
  const db = await idb();
  await new Promise<void>((ok, no) => {
    const t = db.transaction("files", "readwrite");
    t.objectStore("files").put(f, `${pid}:${slot}`);
    t.oncomplete = () => ok();
    t.onerror = () => no(t.error);
  });
  return name;
}
export async function getFile(pid: string, slot: number): Promise<Blob | null> {
  const st = pcStore();
  if (st && mem) {
    const f = getProject(pid)?.files.find((x) => x.slot === slot);
    if (!f) return null;
    const b = await st.getFile(pid, f.name);
    return new Blob([b as BlobPart], { type: mimeOf(f.name) !== "application/octet-stream" ? mimeOf(f.name) : sniff(b as Uint8Array, f.kind) });
  }
  return idbGet(pid, slot);
}
export async function delFile(pid: string, slot: number, name?: string) {
  const st = pcStore();
  if (st && mem) {
    const n = name || getProject(pid)?.files.find((x) => x.slot === slot)?.name;
    if (n) await st.delFile(pid, n); // 휴지통으로
    return;
  }
  const db = await idb();
  db.transaction("files", "readwrite").objectStore("files").delete(`${pid}:${slot}`);
}
