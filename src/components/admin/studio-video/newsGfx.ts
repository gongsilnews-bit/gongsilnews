"use client";
import { bandTpl, drawCard, lightTpl } from "./newsTpls";
import type { TextLook } from "./SubPresets";
/* 녹화 [뉴스] 배치의 방송 그래픽 — 로고 · 헤드라인 두 줄 · 이름표 · 큰 자막 띠 (2026-12-18 사장님, 뉴스 방송 견본 자리·크기 그대로)
   녹화 캔버스(1920×1080)와 미리보기 겹침 캔버스가 같은 함수로 그린다. 로고는 회원 본인 것 (이 PC에 저장) */

export type GKey = "logo" | "head" | "name" | "sub" | "txt";
/** c = 자르기 (왼·위·오른·아래, 전체 넓이·높이의 비율 0~0.95) — Alt+변 끌기 (2026-12-21 사장님) */
export type GPos = { x: number; y: number; s: number; c?: [number, number, number, number] };
export const okCrop = (c: unknown): GPos["c"] => {
  if (!Array.isArray(c) || c.length !== 4 || !c.every((n) => typeof n === "number" && isFinite(n))) return undefined;
  const v = c.map((n) => Math.min(0.95, Math.max(0, n))) as [number, number, number, number];
  return v.some((n) => n > 0.0005) && v[0] + v[2] < 0.96 && v[1] + v[3] < 0.96 ? v : undefined;
};
export type NewsGfx = {
  /** 켜기·끄기 (없으면 켜짐) */
  off?: Partial<Record<GKey, boolean>>;
  /** 헤드라인 위·아래 줄 — 없으면 프롬프터 대본의 #·## 줄 */
  h1?: string;
  h2?: string;
  /** 이름표 "이름 | 직함" */
  name?: string;
  /** 큰 자막 */
  sub?: string;
  /** 텍스트 — [소스 추가]로 넣었을 때만 있음 (2026-12-20 사장님) */
  txt?: string;
  /** 자막 — text: 직접 쓴 한 줄 · script: 대본을 한 문장씩 이어서 (프롬프터 속도로) */
  subMode?: "text" | "script";
  /** 제목 자막 — "text" 면 큐시트(# 제목 줄)를 따르지 않고 직접 쓴 글 (2026-12-21 사장님 [큐시트 적용]) */
  headMode?: "text";
  /** 띠 색 (헤드라인 위 줄·이름표) */
  color?: string;
  /** 부분별 색 — 띠·글자 (없으면 기본, 2026-12-18 사장님 "모든 색상 정할 수 있게") */
  cols?: Partial<Record<ColKey, string>>;
  pos?: Partial<Record<GKey, GPos>>;
  /** 글자 모양 — 편집기 텍스트 칸과 같은 모양(글꼴·크기·색·테두리·그림자·빛·상자…), 부분마다 (2026-12-21 사장님) */
  looks?: Partial<Record<PartKey, TextLook>>;
  /** 띠 끄기 — 글자만 (부분마다, 옛 값 — 지금은 band "none") */
  noBand?: Partial<Record<PartKey, boolean>>;
  /** 글 뒤 배경 — 없으면 처음 샘플 · "none" 없음 · "s:빨강…" 샘플 · "u:id" 내 사진 (2026-12-21 사장님 "사진은 다 정할 수 있게") */
  band?: Partial<Record<PartKey, string>>;
  /** 제목 자막 줄 수 (없으면 2줄) · 메인텍스트 줄 수 (없으면 1줄) */
  headLines?: 1 | 2;
  subLines?: 1 | 2;
  /** 메인텍스트 2줄일 때 아랫줄 (직접 쓰기) */
  sub2?: string;
};
/** 글을 가진 부분 — 제목 자막 윗줄·아랫줄 · 이름표 · 메인텍스트 · 텍스트 */
export type PartKey = "h1" | "h2" | "name" | "sub" | "sub2" | "txt";
export const PART_KEYS: PartKey[] = ["h1", "h2", "name", "sub", "sub2", "txt"];
/** 글자 크기 100% 일 때 글자 크기 (px, 배율 1) */
export const PART_BASE: Record<PartKey, number> = { h1: 35.5, h2: 33.5, name: 37, sub: 102, sub2: 102, txt: 60 };
/** 부분마다 띠 색 칸 · 글자 기본색 */
export const PART_BG: Record<PartKey, ColKey> = { h1: "h1Bg", h2: "h2Bg", name: "nameBg", sub: "subBg", sub2: "subBg", txt: "txtBg" };
/** 밝은 띠(흰·노랑·NEWS 상자) — 글자를 따로 정하지 않았으면 검게 (2026-12-23) */
export const lightBand = (b?: string) => lightTpl(b) || b === "s:white" || b === "s:yellow" || Boolean(b && b.startsWith("s:nb-"));
export const partFg = (g: NewsGfx | undefined, k: PartKey) => {
  const c = g?.cols || {};
  if ((k === "sub" || k === "sub2") && !c.subFg && bandTpl(g?.band?.sub)) return bandTpl(g?.band?.sub)!.r2.look.color || "#ffffff"; // 템플릿 바탕의 글자색
  if ((k === "sub" || k === "sub2") && !c.subFg && lightBand(g?.band?.sub)) return "#111111";
  return k === "h1" ? c.h1Fg || "#fff3d9" : k === "h2" ? c.h2Fg || "#151515" : k === "name" ? c.nameFg || "#f6e9e4" : k === "sub" || k === "sub2" ? c.subFg || "#ffffff" : c.txtFg || "#ffffff";
};
const szOf = (lk?: TextLook) => Math.max(0.4, Math.min(2.6, (lk?.size ?? 100) / 100));
export type Rect = [number, number, number, number];
export type ColKey = "h1Bg" | "h1Fg" | "h2Bg" | "h2Fg" | "nameBg" | "nameFg" | "subBg" | "subFg" | "txtBg" | "txtFg";
/** 그래픽마다 고칠 수 있는 색 — [이름, 기본값(null = 띠 색 따라감)] */
export const GFX_COL_ROWS: Record<GKey, [ColKey, string, string | null][]> = {
  logo: [],
  head: [["h1Bg", "윗줄 띠", null], ["h1Fg", "윗줄 글자", "#fff3d9"], ["h2Bg", "아랫줄 띠", "#ffffff"], ["h2Fg", "아랫줄 글자", "#151515"]],
  name: [["nameBg", "띠", null], ["nameFg", "글자", "#f6e9e4"]],
  sub: [["subBg", "띠", "#202024"], ["subFg", "글자", "#ffffff"]],
  txt: [["txtBg", "띠", "#000000"], ["txtFg", "글자", "#ffffff"]],
};
const HEX = /^#[0-9a-f]{6}$/i;

export const GFX_COLOR = "#c8341f";
export const GFX_COLORS = ["#c8341f", "#e0661b", "#1f4fa8", "#0f7a5a", "#6b2fa3", "#222222"];
/* 견본(1337×752 화면)을 재서 1920×1080 으로 — 로고 x93 y69 · 헤드라인 x222 y72 · 이름표 x96 y789 · 자막 띠 x96 y847 넓이 1728 높이 147 */
export const GFX_DEF: Record<GKey, GPos> = {
  logo: { x: 93, y: 66, s: 1 },
  head: { x: 93, y: 72, s: 1 }, // 로고가 오른쪽 위로 가서 제목은 왼쪽 끝부터 (2026-12-21 사장님)
  name: { x: 96, y: 789, s: 1 },
  sub: { x: 96, y: 849, s: 1 },
  txt: { x: 760, y: 480, s: 1 },
};
export const GFX_NAMES: Record<GKey, string> = { logo: "로고", head: "제목 자막", name: "이름표", sub: "메인텍스트", txt: "텍스트" };
/** 이름표 띠 높이 (메인텍스트 위에 붙음, 배율 1 기준) */
export const NAME_H = 60;
/** 메인텍스트 상자 위쪽에 이름표가 붙어 있으면 그 높이 — 상자 자리 → 띠 자리(pos.y) 셈에 */
export const nameLift = (g: NewsGfx | undefined, s: number) => (gOn(g, "name") && g?.name ? NAME_H * s * szOf(g?.looks?.name) : 0);
export const gOn = (g: NewsGfx | undefined, k: GKey) => !g?.off?.[k];
export const gPos = (g: NewsGfx | undefined, k: GKey): GPos => {
  // 이름표 — 따로 옮기기 전엔 메인텍스트 바로 위 왼쪽에 붙어 같이 움직인다 (2026-12-21 사장님 "이름표 레이어 조절되게")
  if (k === "name" && !g?.pos?.name) {
    const sp = gPos(g, "sub");
    return { x: sp.x, y: sp.y - NAME_H * sp.s * szOf(g?.looks?.name), s: sp.s };
  }
  const p = { ...GFX_DEF[k], ...(g?.pos?.[k] || {}) };
  // 로고 처음 자리 = 오른쪽 위 (오른쪽 여백 93, 2026-12-21 사장님)
  if (k === "logo" && !g?.pos?.logo) {
    const img = getNewsLogo();
    const w = img && img.naturalHeight ? (img.naturalWidth / img.naturalHeight) * 104 * p.s : 120 * p.s;
    p.x = Math.round(1920 - 93 - w);
  }
  return p;
};

export const okGfx = (v: unknown): NewsGfx | undefined => {
  if (!v || typeof v !== "object") return undefined;
  const o = v as NewsGfx;
  const str = (x: unknown) => (typeof x === "string" ? x.slice(0, 120) : undefined);
  const pos: NewsGfx["pos"] = {};
  for (const k of Object.keys(GFX_DEF) as GKey[]) {
    const p = o.pos?.[k];
    if (p && [p.x, p.y, p.s].every((n) => typeof n === "number" && isFinite(n))) pos[k] = { x: Math.min(1900, Math.max(-400, p.x)), y: Math.min(1060, Math.max(-200, p.y)), s: Math.min(2, Math.max(0.5, p.s)), c: okCrop(p.c) };
  }
  const off: NewsGfx["off"] = {};
  for (const k of Object.keys(GFX_DEF) as GKey[]) if (o.off?.[k]) off[k] = true;
  return { off, h1: str(o.h1), h2: str(o.h2), name: str(o.name), sub: str(o.sub), txt: str(o.txt), subMode: o.subMode === "script" ? "script" : o.subMode === "text" ? "text" : undefined, headMode: o.headMode === "text" ? "text" : undefined, color: typeof o.color === "string" && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : undefined, cols: (() => {
    const c: NonNullable<NewsGfx["cols"]> = {};
    for (const rows of Object.values(GFX_COL_ROWS)) for (const [k] of rows) { const x = o.cols?.[k]; if (typeof x === "string" && HEX.test(x)) c[k] = x; }
    return Object.keys(c).length ? c : undefined;
  })(), pos, looks: (() => {
    const l: NonNullable<NewsGfx["looks"]> = {};
    for (const k of PART_KEYS) { const x = o.looks?.[k]; if (x && typeof x === "object" && !Array.isArray(x)) l[k] = { ...x }; }
    return Object.keys(l).length ? l : undefined;
  })(), noBand: (() => {
    const n: NonNullable<NewsGfx["noBand"]> = {};
    for (const k of PART_KEYS) if (o.noBand?.[k]) n[k] = true;
    return Object.keys(n).length ? n : undefined;
  })(), band: (() => {
    const b: NonNullable<NewsGfx["band"]> = {};
    for (const k of PART_KEYS) { const x = o.band?.[k]; if (typeof x === "string" && /^(none|s:[a-z]+|u:[a-z0-9]+|t:[a-z0-9-]+|c:#[0-9a-f]{6})$/i.test(x)) b[k] = x; }
    return Object.keys(b).length ? b : undefined;
  })(), headLines: o.headLines === 1 ? 1 : undefined, subLines: o.subLines === 2 ? 2 : undefined, sub2: str(o.sub2) };
};

/* ── 큐시트 (2026-12-18 사장님) — 프롬프터 대본이 곧 큐시트. 파란 읽는 선이 그 줄에 닿으면 바뀐다
   `# 제목` 헤드라인 · `#01` 왼쪽 큰 창에 자료 1번 (`#00` 모니터 화면) · `## 글` 자막 띠.
   줄 번호 = 빈 줄을 뺀 줄 (프롬프터 창의 줄과 같게) ── */
export type SLine = { t: string; at: number };
let linesMemo: { text: string; lines: SLine[] } | null = null;
export function scriptLines(text: string): SLine[] {
  if (linesMemo && linesMemo.text === text) return linesMemo.lines;
  const lines: SLine[] = [];
  let off = 0;
  for (const line of (text || "").replace(/\r/g, "").split("\n")) {
    const t = line.trim();
    if (t) lines.push({ t, at: off + line.indexOf(t) });
    off += line.length + 1;
  }
  linesMemo = { text, lines };
  return lines;
}
export type Cue = { line: number; kind: "media" | "cap" | "head" | "unknown"; n?: number; t: string; /** 자료 움직임 — "#04 줌인" 의 줌인 */ mv?: string; /** 전환 — "#04 줌인 밀기" 의 밀기 (없으면 서서히) */ tr?: Trans; /** "#04 … 소리" — 이 영상 소리를 PC 소리로 (2026-12-21) */ snd?: boolean };
/** 자료 사진 움직임 (켄 번스) — 큐 글 → 종류. 없으면 자동 (2026-12-18 사장님) */
export type Move = "in" | "out" | "right" | "left" | "down" | "none";
export const MOVES: [Move | "", string][] = [["", "자동"], ["in", "줌인"], ["out", "줌아웃"], ["right", "오른쪽으로"], ["left", "왼쪽으로"], ["down", "아래로"], ["none", "멈춤"]];
/** 큐시트 사진 전환 (2026-12-21 사장님 "조금 다양하게") — 대본 낱말 ↔ 종류 */
export type Trans = "fade" | "cut" | "push" | "pushUp" | "zoom" | "wipe";
export const TRANS: [Trans, string][] = [["fade", "서서히"], ["cut", "바로"], ["push", "밀기"], ["pushUp", "위로밀기"], ["zoom", "확대"], ["wipe", "닦아내기"]];
export const transOf = (w?: string): Trans | undefined => TRANS.find((x) => x[1] === w)?.[0];
export const moveOf = (w?: string): Move | "" => (MOVES.find((m) => m[1] === w)?.[0] ?? "");
export function cueOf(t: string): Omit<Cue, "line"> | null {
  if (!t.startsWith("#")) return null;
  let m = /^#\s*(\d{1,2})((?:\s+\S+){0,3})\s*$/.exec(t);
  if (m) {
    const all = m[2].trim().split(/\s+/).filter(Boolean);
    const snd = all.includes("소리");
    const w = all.filter((x) => x !== "소리");
    const mv = w.find((x) => !transOf(x));
    const tr = w.map(transOf).find(Boolean);
    return { kind: "media", n: Number(m[1]), t, mv, ...(tr && tr !== "fade" ? { tr } : {}), ...(snd ? { snd } : {}) };
  }
  m = /^##\s*(.+)$/.exec(t);
  if (m) return { kind: "cap", t: m[1].trim() };
  m = /^#\s+(.+)$/.exec(t);
  if (m) return { kind: "head", t: m[1].trim() };
  return { kind: "unknown", t };
}
let cuesMemo: { text: string; cues: Cue[] } | null = null;
export function scriptCues(text: string): Cue[] {
  if (cuesMemo && cuesMemo.text === text) return cuesMemo.cues;
  const cues: Cue[] = [];
  scriptLines(text).forEach((l, i) => {
    const c = cueOf(l.t);
    if (c) cues.push({ ...c, line: i });
  });
  cuesMemo = { text, cues };
  return cues;
}
/** 파란 선이 line 줄에 있을 때 — 마지막으로 지난 자료 큐와 그 자료가 머무는 글자 수(다음 자료 큐까지) */
export function mediaSpanAt(text: string, line: number): { n: number; mv: Move | ""; tr?: Trans; chars: number; line: number } | null {
  const cues = scriptCues(text);
  let cur: Cue | null = null;
  for (const c of cues) {
    if (c.line > line) break;
    if (c.kind === "media") cur = c;
  }
  if (!cur) return null;
  const next = cues.find((c) => c.kind === "media" && c.line > cur!.line);
  const L = scriptLines(text);
  let chars = 0;
  for (let i = cur.line + 1; i < (next ? next.line : L.length); i++) if (!L[i].t.startsWith("#")) chars += L[i].t.replace(/\s/g, "").length;
  return { n: cur.n!, mv: moveOf(cur.mv), tr: cur.tr, chars, line: cur.line };
}
/** 파란 선이 line 줄에 있을 때 — 마지막으로 지난 자료 번호 (없으면 null) */
export function mediaCueAt(text: string, line: number): number | null {
  let n: number | null = null;
  for (const c of scriptCues(text)) {
    if (c.line > line) break;
    if (c.kind === "media") n = c.n!;
  }
  return n;
}
export const hasCapCues = (text: string) => scriptCues(text).some((c) => c.kind === "cap");
/** 자막 — ## 가 있으면 마지막으로 지난 ## 글 (아직 없으면 빈칸), 없으면 문장씩 흐르기 */
export function scriptCapAt(text: string, line: number, ch: number): string {
  if (!hasCapCues(text)) return capAt(text, ch);
  let t = "";
  for (const c of scriptCues(text)) {
    if (c.line > line) break;
    if (c.kind === "cap") t = c.t === "-" ? "" : c.t; // `## -` = 여기부터 자막 없음 (큐시트에서 비운 clip)
  }
  return t;
}
/** 제목 자막 [큐시트 적용] — 대본에 # 제목 줄이 있으면 그것, 없으면 큐시트 clip 자막(## 줄)을 제목으로 (2026-12-21 사장님) */
export function cueHeadAt(text: string, line: number): [string, string] | null {
  if (hasHeadCues(text)) return headAt(text, line);
  if (!hasCapCues(text)) return null;
  return [scriptCapAt(text, line, 0), ""];
}
/** 녹화 전 미리보기 자막 — 첫 ## (없으면 첫 문장) */
export const firstCap = (text: string) => { const t = scriptCues(text).find((c) => c.kind === "cap")?.t; return t === undefined ? capAt(text, 0) : t === "-" ? "" : t; };

/** 헤드라인 — 파란 선이 line 줄에 있을 때 마지막으로 지난 `# 제목` (바로 붙은 `#` 두 줄 = 두 줄 헤드라인). 없으면 null */
export function headAt(text: string, line: number): [string, string] | null {
  let g: string[] | null = null;
  let prev = -9;
  for (const c of scriptCues(text)) {
    // 바로 붙은 둘째 줄은 선이 닿기 전이라도 함께 (두 줄이 한꺼번에 뜨게)
    if (c.line > line && !(c.kind === "head" && g?.length === 1 && prev === c.line - 1)) break;
    if (c.kind !== "head") continue;
    if (c.t === "-") { g = []; prev = -9; if (c.line > line) break; continue; } // `# -` = 여기부터 헤드라인 없음 (큐시트에서 비운 장면)
    if (g && prev === c.line - 1 && g.length < 2) g.push(c.t);
    else g = [c.t];
    prev = c.line;
    if (c.line > line) break;
  }
  return g ? [g[0] || "", g[1] || ""] : null;
}
export const hasHeadCues = (text: string) => scriptCues(text).some((c) => c.kind === "head");
/** 녹화 전 헤드라인 — 대본의 첫 `# 제목` 묶음 */
export function scriptHeads(text: string): [string, string] {
  const first = scriptCues(text).find((c) => c.kind === "head");
  return (first && headAt(text, first.line + 1)) || ["", ""];
}

/* ── 대본 따라가기 자막 (2026-12-18 사장님) — 대본을 한 문장씩, 긴 문장은 한 줄(26자 안팎)씩.
   at = 대본 전체에서 그 조각이 시작하는 글자 자리 — 프롬프터처럼 "1초에 cps 글자"로 나아간 자리와 견준다 ── */
export type Cap = { t: string; at: number };
const CAP_MAX = 26;
let capMemo: { text: string; caps: Cap[] } | null = null;
export function scriptCaps(text: string): Cap[] {
  if (capMemo && capMemo.text === text) return capMemo.caps;
  const caps: Cap[] = [];
  let off = 0;
  for (const line of (text || "").split("\n")) {
    const t = line.trim();
    if (t && !t.startsWith("#")) {
      const base = off + line.indexOf(t);
      const re = /[^.!?。…]+[.!?。…]*/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(t))) {
        const sen = m[0].trim();
        if (!sen) continue;
        const sAt = base + m.index + (m[0].length - m[0].trimStart().length);
        // 긴 문장 — 띄어쓰기 자리에서 한 줄씩
        let cur = "", curAt = sAt, pos = sAt;
        for (const w of sen.split(/(\s+)/)) {
          if (!w) continue;
          if (/^\s+$/.test(w)) {
            pos += w.length;
            continue;
          }
          if (cur && (cur + " " + w).length > CAP_MAX) {
            caps.push({ t: cur, at: curAt });
            cur = "";
          }
          if (!cur) curAt = pos;
          cur = cur ? cur + " " + w : w;
          pos += w.length;
        }
        if (cur) caps.push({ t: cur, at: curAt });
      }
    }
    off += line.length + 1;
  }
  capMemo = { text, caps };
  return caps;
}
/** 대본에서 pos 글자째까지 나아갔을 때 보일 자막 */
export function capAt(text: string, pos: number): string {
  const caps = scriptCaps(text);
  let t = caps[0]?.t || "";
  for (const c of caps) {
    if (c.at > pos) break;
    t = c.t;
  }
  return t;
}

/* ── 로고 (이 PC에 저장) ── */
const KEY_LOGO = "gsv:newsLogo";
const G = globalThis as { __gsvNewsLogo?: { url: string; img: HTMLImageElement } | null };
export function getNewsLogo(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (G.__gsvNewsLogo === undefined) {
    let url: string | null = null;
    try {
      url = localStorage.getItem(KEY_LOGO);
    } catch {}
    G.__gsvNewsLogo = url ? { url, img: Object.assign(new Image(), { src: url }) } : null;
  }
  const l = G.__gsvNewsLogo;
  return l && l.img.complete && l.img.naturalWidth ? l.img : null;
}
export const hasNewsLogo = () => {
  getNewsLogo();
  return Boolean(G.__gsvNewsLogo);
};
/** 로고 넣기 — 높이 300 까지 줄여 PNG(투명 그대로)로 */
export async function setNewsLogoFile(file: File): Promise<void> {
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("그림을 열지 못했어요"));
      i.src = src;
    });
    const k = Math.min(1, 300 / img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/png");
    try {
      localStorage.setItem(KEY_LOGO, url);
    } catch {
      throw new Error("로고를 저장할 자리가 모자라요. 더 작은 그림으로 넣어 주세요.");
    }
    const im = new Image();
    im.src = url;
    await im.decode().catch(() => {});
    G.__gsvNewsLogo = { url, img: im };
  } finally {
    URL.revokeObjectURL(src);
  }
}
export function clearNewsLogo() {
  try {
    localStorage.removeItem(KEY_LOGO);
  } catch {}
  G.__gsvNewsLogo = null;
}

/* ── 그리기 ── */
const FONT = "Pretendard, 'Malgun Gothic', sans-serif";
const mix = (hex: string, to: number, t: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};
let measureCtx: CanvasRenderingContext2D | null = null;
const tw = (font: string, s: string) => {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  measureCtx!.font = font;
  return measureCtx!.measureText(s).width;
};
const poly = (g: CanvasRenderingContext2D, pts: number[][]) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};

/* ── 글자 모양 그리기 — 편집기 자막과 같은 뜻 (테두리·이중 테두리·그림자·빛·상자·그라데이션·투명도) ── */
const rgbaT = (hex: string, transp = 0) => {
  const h = /^#[0-9a-f]{6}/i.test(hex) ? hex.slice(1, 7) : "000000";
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, 1 - transp))})`;
};
const caseOf = (lk: TextLook | undefined, t: string) => (lk?.textCase === "upper" ? t.toUpperCase() : lk?.textCase === "lower" ? t.toLowerCase() : lk?.textCase === "title" ? t.replace(/(^|\s)([a-z])/g, (_m, a, b) => a + b.toUpperCase()) : t);
const fontOf = (lk: TextLook | undefined, px: number, w: number) => `${lk?.italic ? "italic " : ""}${lk?.bold === false ? 400 : w} ${px}px ${lk?.font ? `'${lk.font}', ` : ""}${FONT}`;
/** 모양을 넣은 글 넓이 */
export const twL = (lk: TextLook | undefined, px: number, w: number, s: string) => {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  const m = measureCtx!;
  m.font = fontOf(lk, px, w);
  (m as unknown as { letterSpacing: string }).letterSpacing = `${typeof lk?.spacing === "number" ? lk.spacing * px : 0}px`;
  const v = m.measureText(caseOf(lk, s)).width;
  (m as unknown as { letterSpacing: string }).letterSpacing = "0px";
  return v + (lk?.bg ? px * 0.6 * (lk.bgPad ?? 1) : 0);
};
/** 한 줄 — (x, y) = 줄 가운데 높이. align 기준점: left = 왼쪽 끝, center = 가운데, right = 오른쪽 끝 */
export function paintLook(g: CanvasRenderingContext2D, t0: string, x: number, y: number, px: number, w: number, lk: TextLook, defColor: string, align: "left" | "center" | "right", s: number) {
  const t = caseOf(lk, t0);
  g.save();
  g.font = fontOf(lk, px, w);
  (g as unknown as { letterSpacing: string }).letterSpacing = `${typeof lk.spacing === "number" ? lk.spacing * px : 0}px`;
  g.textBaseline = "middle";
  g.textAlign = "left";
  const W = g.measureText(t).width;
  const pad = lk.bg ? px * 0.3 * (lk.bgPad ?? 1) : 0;
  const lx = align === "center" ? x - W / 2 : align === "right" ? x - W - pad : x + pad;
  if (lk.bg) {
    g.fillStyle = rgbaT(lk.bgColor || "#000000", 1 - Math.max(0, Math.min(1, lk.bgOpacity ?? 0.62)));
    g.beginPath();
    g.roundRect(lx - pad, y - px * 0.68, W + pad * 2, px * 1.36, Math.min(12, px * 0.12));
    g.fill();
  }
  const ow = lk.bg ? 0 : Math.max(0, Number(lk.outlineWidth ?? 0)) * s;
  const o2 = lk.bg ? 0 : Math.max(0, Number(lk.outline2Width || 0)) * s;
  g.lineJoin = "round";
  if (lk.glow) {
    const gs = Math.max(0.3, Math.min(3, Number(lk.glowSize ?? 1)));
    g.fillStyle = g.shadowColor = rgbaT(lk.glow, lk.glowAlpha ?? 0);
    for (const b of [0.12, 0.28, 0.5]) { g.shadowBlur = px * b * gs; g.fillText(t, lx, y); }
    g.shadowBlur = 0;
    g.shadowColor = "transparent";
  }
  const sh = !lk.bg && Number(lk.shadow) > 0 ? px * Number(lk.shadow) : 0;
  if (sh) {
    g.fillStyle = g.strokeStyle = rgbaT(lk.shadowColor || "#000000", lk.shadowAlpha ?? 0);
    if (ow + o2 > 0) { g.lineWidth = (ow + o2) * 2; g.strokeText(t, lx + sh, y + sh); }
    g.fillText(t, lx + sh, y + sh);
  }
  if (o2 > 0) { g.strokeStyle = lk.outline2 || "#FFFFFF"; g.lineWidth = (ow + o2) * 2; g.strokeText(t, lx, y); }
  if (ow > 0) { g.strokeStyle = rgbaT(lk.outline || "#000000", lk.outlineAlpha ?? 0); g.lineWidth = ow * 2; g.strokeText(t, lx, y); }
  if (lk.gradTo && !lk.bg) {
    const gr = g.createLinearGradient(0, y - px / 2, 0, y + px / 2);
    gr.addColorStop(0, rgbaT(lk.color || defColor, lk.gradA ?? 0));
    gr.addColorStop(1, rgbaT(lk.gradTo, lk.gradB ?? 0));
    g.fillStyle = gr;
  } else g.fillStyle = rgbaT(lk.color || defColor, lk.textAlpha ?? 0);
  g.fillText(t, lx, y);
  if (lk.underline) g.fillRect(lx, y + px * 0.45, W, Math.max(1, px * 0.06));
  g.restore();
}

/* ── 글 뒤 배경(띠) — 샘플 그림 · 내 사진 (2026-12-21 사장님) ── */
export const BAND_SAMPLES: [string, string][] = [["s:red", "빨강 사선"], ["s:white", "흰 사선"], ["s:dark", "검정 띠"], ["s:blue", "파랑 사선"], ["s:navy", "남색 상자"], ["s:glass", "반투명 검정"], ["s:yellow", "노랑 상자"]];
// NEWS 딱지 띠 5개(s:nb-…)는 고르는 칸에서 뺐다 (2026-12-24 사장님 "news 꼬리표 없애줘"). 예전에 고른 작업은 그대로 그려진다
export type BandImg = { id: string; url: string };
export const BAND_IMG_MAX = 12;
const KEY_BAND = "gsv:bandImgs";
const GB = globalThis as { __gsvBand?: BandImg[]; __gsvBandEl?: Map<string, HTMLImageElement>; __gsvBandWait?: Set<() => void> };
export function getBandImgs(): BandImg[] {
  if (GB.__gsvBand) return GB.__gsvBand;
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY_BAND) || "null");
    GB.__gsvBand = Array.isArray(v) ? v.filter((x) => x && typeof x.id === "string" && typeof x.url === "string" && x.url.startsWith("data:image/")).slice(0, BAND_IMG_MAX) : [];
  } catch {
    GB.__gsvBand = [];
  }
  return GB.__gsvBand!;
}
const saveBand = (a: BandImg[]) => {
  try { localStorage.setItem(KEY_BAND, JSON.stringify(a)); } catch { throw new Error("사진을 저장할 자리가 모자라요. 다른 사진을 지우고 다시 넣어 주세요."); }
  GB.__gsvBand = a;
};
/** 내 사진 넣기 — 넓이 1200 까지 줄여 이 PC 에 (투명한 곳은 그대로). 새 id 를 돌려준다 */
export async function addBandImgFile(file: File): Promise<string> {
  const now = getBandImgs();
  if (now.length >= BAND_IMG_MAX) throw new Error(`자막 배경 사진은 ${BAND_IMG_MAX}장까지예요. 하나를 지우고 넣어 주세요.`);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("사진을 열지 못했어요")); i.src = url; });
    const k = Math.min(1, 1200 / img.naturalWidth);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const id = Date.now().toString(36);
    saveBand([...now, { id, url: c.toDataURL("image/webp", 0.9) }]);
    return id;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function removeBandImg(id: string) { saveBand(getBandImgs().filter((x) => x.id !== id)); }
/** 사진을 다 받으면 다시 그리게 */
export function onBandImg(cb: () => void) { (GB.__gsvBandWait ??= new Set()).add(cb); return () => { GB.__gsvBandWait?.delete(cb); }; }
function bandEl(id: string): HTMLImageElement | null {
  const m = (GB.__gsvBandEl ??= new Map());
  let im = m.get(id);
  if (!im) {
    const u = getBandImgs().find((x) => x.id === id)?.url;
    if (!u) return null;
    im = new Image();
    im.onload = () => GB.__gsvBandWait?.forEach((f) => f());
    im.src = u;
    m.set(id, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
/** 배경 그리기 — 사진은 양 끝(높이의 절반 넓이)은 그대로, 가운데만 늘려 사선·둥근 끝이 찌그러지지 않게 */
/** 이름표 꼬리표 — 메인텍스트 띠 왼쪽 위에 붙는 작은 띠, 띠마다 어울리는 색 (2026-12-23 사장님 "뉴스자막을 이렇게 틀을") */
export function nameTabOf(sub: string | undefined, col = GFX_COLOR): { bg: string; fg: string; slant: boolean } {
  if (sub?.startsWith("s:nb-")) return { bg: "#" + sub.slice(5), fg: "#ffffff", slant: false };
  if (sub?.startsWith("c:")) return { bg: mix(sub.slice(2), 0, 0.4), fg: "#ffffff", slant: true };
  switch (sub?.slice(2)) {
    case "red": return { bg: mix("#c8341f", 0, 0.5), fg: "#ffffff", slant: true };
    case "white": return { bg: "#151515", fg: "#ffffff", slant: true };
    case "blue": return { bg: mix("#1f4fa8", 0, 0.5), fg: "#ffffff", slant: true };
    case "navy": return { bg: "#2f6bff", fg: "#ffffff", slant: false };
    case "glass": return { bg: "rgba(0,0,0,0.85)", fg: "#ffffff", slant: false };
    case "yellow": return { bg: "#151515", fg: "#ffd21f", slant: false };
  }
  return { bg: col, fg: "#ffffff", slant: true }; // 처음(검정 띠)·내 사진 — 녹화 기본 빨강
}
export function drawNameTab(g: CanvasRenderingContext2D, sub: string | undefined, x: number, y: number, w: number, h: number, col?: string) {
  const t = nameTabOf(sub, col);
  const sl = t.slant ? Math.min(h * 0.75, w * 0.2) : 0;
  g.save();
  g.fillStyle = t.bg;
  poly(g, [[x, y], [x + w - sl, y], [x + w, y + h], [x, y + h]]);
  g.fill();
  g.restore();
  return t;
}
export function drawBand(g: CanvasRenderingContext2D, b: string, x: number, y: number, w: number, h: number, flat = false, noTag = false) {
  if (b === "none" || w <= 0 || h <= 0) return;
  const tp = bandTpl(b);
  if (tp?.card) return drawCard(g, flat ? { ...tp.card, shape: "rect" } : tp.card, x, y, w, h, h / 145);
  g.save();
  if (b.startsWith("u:")) {
    const im = bandEl(b.slice(2));
    if (im) {
      const iw = im.naturalWidth, ih = im.naturalHeight;
      const cs = Math.min(ih * 0.5, iw / 3), cd = cs * (h / ih);
      if (w <= cd * 2 + 1) g.drawImage(im, x, y, w, h);
      else {
        g.drawImage(im, 0, 0, cs, ih, x, y, cd, h);
        g.drawImage(im, cs, 0, iw - cs * 2, ih, x + cd, y, w - cd * 2, h);
        g.drawImage(im, iw - cs, 0, cs, ih, x + w - cd, y, cd, h);
      }
    }
    g.restore();
    return;
  }
  const sl = flat ? 0 : Math.min(h * 0.55, w * 0.2); // flat = 네모로 꽉 (틀 모양으로 잘라 쓸 때)
  const slant = (c0: string, c1: string) => {
    const gr = g.createLinearGradient(x, y, x + w, y);
    gr.addColorStop(0, c0);
    gr.addColorStop(1, c1);
    g.fillStyle = gr;
    poly(g, [[x, y], [x + w - sl, y], [x + w, y + h], [x, y + h]]);
    g.fill();
  };
  const box = (c: string, r: number) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, flat ? 0 : r); g.fill(); };
  // 자유 색상 — "c:#rrggbb", 빨강 샘플과 같은 모양에 고른 색 (2026-12-21 사장님)
  if (b.startsWith("c:")) { const c = b.slice(2); slant(mix(c, 0, 0.18), mix(c, 255, 0.1)); g.restore(); return; }
  // NEWS 상자 — 흰 상자 + 왼쪽 위에 걸친 색 딱지 "NEWS"
  if (b.startsWith("s:nb-")) {
    const tc = "#" + b.slice(5);
    box("#ffffff", flat ? 0 : h * 0.06);
    if (noTag) { g.restore(); return; } // 이름표가 있으면 NEWS 딱지 자리에 이름표 꼬리표
    const th = Math.max(10, h * 0.26), tw = th * 3.1;
    g.fillStyle = tc;
    g.fillRect(x, y - th * 0.7, tw, th);
    g.fillStyle = "#ffffff";
    g.font = `900 ${th * 0.72}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("NEWS", x + tw / 2, y - th * 0.7 + th / 2 + th * 0.04);
    g.restore();
    return;
  }
  switch (b.slice(2)) {
    case "red": slant(mix("#c8341f", 0, 0.25), mix("#c8341f", 255, 0.15)); break;
    case "white": slant("#ffffff", "#f1f1f1"); break;
    case "blue": slant(mix("#1f4fa8", 0, 0.25), mix("#1f4fa8", 255, 0.15)); break;
    case "navy": box("#14213d", h * 0.18); break;
    case "glass": box("rgba(0,0,0,0.55)", h * 0.22); break;
    case "yellow": box("#ffd21f", 0); break;
    case "dark": {
      const gr = g.createLinearGradient(x, y, x, y + h);
      gr.addColorStop(0, "rgba(46,46,50,0.95)");
      gr.addColorStop(1, "rgba(14,14,16,0.95)");
      g.fillStyle = gr;
      g.fillRect(x, y, w, h);
      break;
    }
  }
  g.restore();
}
/** 미리보기에서 누른 높이 → 어느 줄 (이름표·윗줄·아랫줄, 2026-12-21 사장님) */
export function partAt(g: NewsGfx | undefined, k: GKey, py: number): PartKey | null {
  const p = gPos(g, k), s = p.s;
  if (k === "head") return g?.headLines === 1 || py < p.y + 50 * s * szOf(g?.looks?.h1) ? "h1" : "h2";
  if (k === "sub") {
    void py; void s;
    return "sub"; // 띠 하나 — 두 줄도 같은 모양
  }
  return k === "txt" ? "txt" : k === "name" ? "name" : null;
}
/** 대본 자막 한 문장을 두 줄로 — 가운데에 가까운 띄어쓰기에서 */
const splitHalf = (s: string): [string, string] => {
  if (s.length < 10) return [s, ""];
  const mid = s.length / 2;
  let best = -1;
  for (let i = 0; i < s.length; i++) if (s[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best > 0 ? [s.slice(0, best), s.slice(best + 1)] : [s.slice(0, Math.ceil(mid)), s.slice(Math.ceil(mid))];
};

/** rect = 보이는 자리(자른 뒤), full = 자르기 전 전체 자리 */
export type GItem = { key: GKey; rect: Rect; full?: Rect; draw: (g: CanvasRenderingContext2D) => void; empty: boolean };

/** 켜진 그래픽 — 자리(rect)와 그리기. preview 면 빈 글 자리에 "두 번 눌러 쓰기" 안내를 그린다 (녹화엔 빈 것은 안 그림) */
/** 제목 자막 — 글·자리·색 (레이어별 녹화가 편집기 텍스트 레이어로 넘길 때, 그림과 같은 계산) */
export type HeadInfo = { rows: { text: string; x: number; y: number; px: number; bg: string; fg: string; bold: number }[] };
export function headInfo(gfx: NewsGfx | undefined, script: string, heads?: [string, string] | null): HeadInfo | null {
  if (!gOn(gfx, "head")) return null;
  const [s1, s2] = scriptHeads(script);
  const col = gfx?.color || GFX_COLOR;
  const cl = gfx?.cols || {};
  const p = gPos(gfx, "head"), s = p.s;
  const one = gfx?.headLines === 1;
  const t1 = heads ? heads[0] : gfx?.h1 ?? s1, t2 = one ? "" : heads ? heads[1] : gfx?.h2 ?? s2;
  const L1 = gfx?.looks?.h1, L2 = gfx?.looks?.h2, k1 = szOf(L1), k2 = szOf(L2);
  const h1 = 50 * s * k1, h2 = one ? 0 : 46 * s * k2, sl = 26 * s, pad = 34 * s;
  const p1 = 35.5 * s * k1, p2 = 33.5 * s * k2;
  const W = Math.max(500 * s, twL(L1, p1, 800, t1) + pad * 2 + sl, one ? 0 : twL(L2, p2, 700, t2) + pad * 2 + sl);
  const rows: HeadInfo["rows"] = [];
  if (t1) rows.push({ text: t1, x: p.x + (W - sl * 0.75) / 2, y: p.y + h1 / 2, px: p1, bg: cl.h1Bg || col, fg: cl.h1Fg || "#fff3d9", bold: 800 });
  if (t2) rows.push({ text: t2, x: p.x + (W - sl * 0.25) / 2, y: p.y + h1 + h2 / 2, px: p2, bg: cl.h2Bg || "#ffffff", fg: cl.h2Fg || "#151515", bold: 700 });
  return rows.length ? { rows } : null;
}
export function gfxItems(gfx: NewsGfx | undefined, script: string, preview: boolean, capText?: string, heads?: [string, string] | null): GItem[] {
  const col = gfx?.color || GFX_COLOR;
  const cl = gfx?.cols || {};
  const [s1, s2] = scriptHeads(script);
  const out: GItem[] = [];
  const hint = (g: CanvasRenderingContext2D, r: Rect, text: string) => {
    g.save();
    g.setLineDash([10, 6]);
    g.lineWidth = 2;
    g.strokeStyle = "rgba(255,255,255,0.6)";
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(...r);
    g.strokeRect(...r);
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.font = `600 ${Math.min(30, r[3] * 0.4)}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, r[0] + r[2] / 2, r[1] + r[3] / 2);
    g.restore();
  };

  if (gOn(gfx, "logo")) {
    const p = gPos(gfx, "logo"), img = getNewsLogo();
    const h = 104 * p.s;
    if (img) {
      const w = (img.naturalWidth / img.naturalHeight) * h;
      out.push({ key: "logo", rect: [p.x, p.y, w, h], empty: false, draw: (g) => g.drawImage(img, p.x, p.y, w, h) });
    } else if (preview) {
      const r: Rect = [p.x, p.y, 120 * p.s, h];
      out.push({ key: "logo", rect: r, empty: true, draw: (g) => hint(g, r, "로고") });
    }
  }

  /** 글 뒤 배경 — 고른 것이 없으면 처음 샘플(def) */
  const nameShown = Boolean(gOn(gfx, "name") && gOn(gfx, "sub") && gfx?.name);
  const bandOf = (k: PartKey) => gfx?.band?.[k] ?? (gfx?.noBand?.[k] ? "none" : undefined);
  const band = (g: CanvasRenderingContext2D, k: PartKey, x: number, y: number, w: number, h: number, def: () => void, shape?: number[][]) => {
    const b = bandOf(k);
    if (b === undefined) return def();
    if (!shape || b === "none") return drawBand(g, b, x, y, w, h, false, k === "sub" && nameShown);
    // 틀 모양이 정해진 곳(제목 두 줄) — 고른 배경을 그 틀 모양으로 잘라 두 줄이 한 모양으로 이어지게 (2026-12-21 사장님 "제목 모양을 1자로")
    g.save();
    poly(g, shape);
    g.clip();
    drawBand(g, b, x, y, w, h, true);
    g.restore();
  };
  /** 글 — 모양을 고쳤으면 편집기 모양으로, 아니면 처음 그림(plain) */
  const text = (g: CanvasRenderingContext2D, k: PartKey, t: string, x0: number, cx: number, x1: number, y: number, px: number, w: number, defAlign: "left" | "center", s: number, plain: () => void) => {
    const L = gfx?.looks?.[k];
    if (!L) return plain();
    const al = L.align || defAlign;
    paintLook(g, t, al === "left" ? x0 : al === "right" ? x1 : cx, y, px, w, L, partFg(gfx, k), al, s);
  };

  if (gOn(gfx, "head")) {
    const p = gPos(gfx, "head"), s = p.s;
    const one = gfx?.headLines === 1;
    const t1 = heads ? heads[0] : gfx?.h1 ?? s1, t2 = one ? "" : heads ? heads[1] : gfx?.h2 ?? s2; // 읽는 중엔 대본 # 줄이 이긴다
    const L1 = gfx?.looks?.h1, L2 = gfx?.looks?.h2, k1 = szOf(L1), k2 = szOf(L2);
    const h1 = 50 * s * k1, h2 = one ? 0 : 46 * s * k2, sl = 26 * s, pad = 34 * s;
    const p1 = 35.5 * s * k1, p2 = 33.5 * s * k2;
    const W = Math.max(500 * s, twL(L1, p1, 800, t1) + pad * 2 + sl, one ? 0 : twL(L2, p2, 700, t2) + pad * 2 + sl);
    const r: Rect = [p.x, p.y, W, h1 + h2];
    if (t1 || t2 || preview) {
      out.push({
        key: "head",
        rect: r,
        empty: !t1 && !t2,
        draw: (g) => {
          const { x, y } = p;
          if (!t1 && !t2) return hint(g, r, "제목 자막 — 두 번 눌러 쓰기");
          g.save();
          if (t1) {
            band(g, "h1", x, y, W, h1, () => {
              const hc = cl.h1Bg || col;
              const gr = g.createLinearGradient(x, y, x + W, y);
              gr.addColorStop(0, mix(hc, 0, 0.25));
              gr.addColorStop(1, mix(hc, 255, 0.15));
              g.fillStyle = gr;
              poly(g, [[x, y], [x + W - sl, y], [x + W - sl * 0.5, y + h1], [x, y + h1]]); // 왼쪽 반듯 · 오른쪽 사선 (2026-12-21 사장님)
              g.fill();
            }, t2 ? [[x, y], [x + W - sl, y], [x + W - sl * 0.5, y + h1], [x, y + h1]] : [[x, y], [x + W - sl, y], [x + W, y + h1], [x, y + h1]]);
            text(g, "h1", t1, x + pad, x + (W - sl * 0.75) / 2, x + W - sl - pad, y + h1 / 2 + 1, p1, 800, "center", s, () => {
              g.fillStyle = cl.h1Fg || "#fff3d9";
              g.font = `800 ${p1}px ${FONT}`;
              g.textAlign = "center";
              g.textBaseline = "middle";
              g.fillText(t1, x + (W - sl * 0.75) / 2, y + h1 / 2 + 1);
            });
          }
          if (t2) {
            band(g, "h2", x, y + h1, W, h2, () => {
              g.fillStyle = cl.h2Bg || "#ffffff";
              poly(g, [[x, y + h1], [x + W - sl * 0.5, y + h1], [x + W, y + h1 + h2], [x, y + h1 + h2]]);
              g.fill();
            }, [[x, y + h1], [x + W - sl * 0.5, y + h1], [x + W, y + h1 + h2], [x, y + h1 + h2]]);
            text(g, "h2", t2, x + pad, x + (W - sl * 0.25) / 2, x + W - sl * 0.5 - pad, y + h1 + h2 / 2 + 1, p2, 700, "center", s, () => {
              g.fillStyle = cl.h2Fg || "#151515";
              g.font = `700 ${p2}px ${FONT}`;
              g.textAlign = "center";
              g.textBaseline = "middle";
              g.fillText(t2, x + (W - sl * 0.25) / 2, y + h1 + h2 / 2 + 1);
            });
          }
          g.restore();
        },
      });
    }
  }

  if (gOn(gfx, "sub")) {
    const p = gPos(gfx, "sub"), s = p.s;
    const byScript = gfx?.subMode === "script";
    const two = gfx?.subLines === 2;
    const raw = byScript ? (capText ?? firstCap(script)) : gfx?.sub || "";
    let ta = raw, tb = two && !byScript ? gfx?.sub2 || "" : "";
    if (two && byScript) [ta, tb] = splitHalf(raw);
    // 2줄 = 띠(배경)는 하나, 그 안에 글이 두 줄 (2026-12-21 사장님 "2단이 아니라")
    const LS = gfx?.looks?.sub;
    // 2줄로 정했으면 글이 한 줄뿐이어도 두 줄 띠의 윗줄에 (2026-12-24 사장님 "1줄만 있더라도 위에 줄에")
    const twoNow = two && Boolean(tb || !byScript || preview);
    const kk = twoNow ? 0.68 : 1; // 두 줄이면 글자를 조금 작게
    const W = 1728 * s, pad = 52 * s;
    const H = 145 * s * szOf(LS) * (twoNow ? 1.45 : 1);
    const r: Rect = [p.x, p.y, W, H];
    const rb = r;
    /** 띠 하나 */
    const bandAll = (g: CanvasRenderingContext2D, y: number, h: number) => {
      const x = p.x;
      band(g, "sub", x, y, W, h, () => {
        g.save();
        const gr = g.createLinearGradient(x, y, x, y + h);
        if (cl.subBg) {
          gr.addColorStop(0, mix(cl.subBg, 255, 0.1));
          gr.addColorStop(1, mix(cl.subBg, 0, 0.3));
        } else {
          gr.addColorStop(0, "rgba(46,46,50,0.95)");
          gr.addColorStop(1, "rgba(14,14,16,0.95)");
        }
        g.fillStyle = gr;
        g.fillRect(x, y, W, h);
        // 오른쪽 빗금 무늬
        g.beginPath();
        g.rect(x + W * 0.62, y, W * 0.38, h);
        g.clip();
        g.strokeStyle = "rgba(255,255,255,0.07)";
        g.lineWidth = 2 * s;
        for (let i = -h; i < W * 0.38 + h; i += 18 * s) {
          g.moveTo(x + W * 0.62 + i, y);
          g.lineTo(x + W * 0.62 + i + h, y + h);
          g.moveTo(x + W * 0.62 + i + h, y);
          g.lineTo(x + W * 0.62 + i, y + h);
        }
        g.stroke();
        g.restore();
      });
    };
    /** 글 한 줄 — 넓이에 맞게 글자를 줄인다 (두 줄 모두 메인텍스트 모양) */
    const line = (g: CanvasRenderingContext2D, t: string, y: number, h: number) => {
      const x = p.x, k = "sub" as const;
      if (!t) return;
      const L = LS;
      let fs = 102 * s * kk * szOf(L);
      while (fs > 24 * s && twL(L, fs, 800, t) > W - pad * 2) fs -= 2 * s;
      const cy = y + h / 2 + 3 * s * kk;
      text(g, k, t, x + pad, x + W / 2, x + W - pad, cy, fs, 800, "left", s, () => {
        g.save();
        g.font = `800 ${fs}px ${FONT}`;
        g.textBaseline = "middle";
        const lightB = !cl.subFg && lightBand(gfx?.band?.sub); // 밝은 띠는 검은 글자, 그림자 없이
        g.shadowColor = lightB ? "transparent" : "rgba(0,0,0,0.6)";
        g.shadowBlur = 6 * s;
        g.shadowOffsetY = 2 * s;
        g.fillStyle = cl.subFg || (lightB ? "#111111" : "#ffffff");
        g.fillText(t, x + pad, cy);
        g.restore();
      });
    };
    if (ta || tb || preview) {
      out.push({
        key: "sub",
        rect: r,
        empty: !ta && !tb,
        draw: (g) => {
          if (!ta && !tb) return hint(g, rb, byScript ? "대본 따라가기 — 대본에 ## 자막 줄을 넣어 주세요" : "메인텍스트 — 두 번 눌러 쓰기");
          bandAll(g, p.y, H);
          if (twoNow) { const m = H * 0.06; line(g, ta, p.y + m, (H - m * 2) / 2); line(g, tb, p.y + H / 2, (H - m * 2) / 2); }
          else line(g, ta, p.y, H);
        },
      });
    }
  }
  // 이름표 — 따로 옮기고 크기 바꾸는 레이어 (처음엔 메인텍스트 위에 붙어 있음, 2026-12-21 사장님)
  // 메인텍스트를 끄면 이름표도 같이 꺼진다 (2026-12-21 사장님)
  const nt = gOn(gfx, "name") && gOn(gfx, "sub") ? gfx?.name || "" : "";
  if (nt) {
    const p = gPos(gfx, "name"), s = p.s, LN = gfx?.looks?.name;
    const nh = NAME_H * s * szOf(LN), sl = 44 * s, npad = 40 * s, pn = 37 * s * szOf(LN);
    const NW = Math.max(380 * s, twL(LN, pn, 600, nt) + npad * 2 + sl);
    const { x, y } = p;
    out.push({
      key: "name",
      rect: [x, y, NW, nh],
      empty: false,
      draw: (g) => {
        g.save();
        // 따로 고른 배경이 없으면 — 메인텍스트 띠에 어울리는 꼬리표 (빨강 사선엔 진한 빨강, 흰 사선엔 검정, NEWS 상자엔 딱지 색…)
        let tabFg = "#f6e9e4";
        band(g, "name", x, y, NW, nh, () => {
          if (cl.nameBg) {
            const nc = cl.nameBg;
            const gr = g.createLinearGradient(x, y, x + NW, y);
            gr.addColorStop(0, mix(nc, 0, 0.55));
            gr.addColorStop(0.75, mix(nc, 0, 0.15));
            gr.addColorStop(1, nc);
            g.fillStyle = gr;
            poly(g, [[x, y], [x + NW - sl, y], [x + NW, y + nh], [x, y + nh]]);
            g.fill();
            return;
          }
          tabFg = drawNameTab(g, bandOf("sub"), x, y, NW, nh, col).fg;
        });
        text(g, "name", nt, x + npad, x + (NW - sl) / 2, x + NW - sl - npad, y + nh / 2 + 1, pn, 600, "left", s, () => {
          g.fillStyle = cl.nameFg || tabFg;
          g.font = `600 ${pn}px ${FONT}`;
          g.textBaseline = "middle";
          g.fillText(nt, x + npad, y + nh / 2 + 1);
        });
        g.restore();
      },
    });
  }
  if (gfx?.txt !== undefined && gOn(gfx, "txt")) {
    const p = gPos(gfx, "txt"), s = p.s;
    const t = gfx.txt || "";
    const LT = gfx.looks?.txt, kt = szOf(LT);
    const h = 96 * s * kt, pad = 32 * s, f = `700 ${60 * s * kt}px ${FONT}`;
    const W = Math.max(300 * s, twL(LT, 60 * s * kt, 700, t) + pad * 2);
    const r: Rect = [p.x, p.y, W, h];
    if (t || preview) {
      out.push({
        key: "txt",
        rect: r,
        empty: !t,
        draw: (g) => {
          if (!t) return hint(g, r, "텍스트 — 두 번 눌러 쓰기");
          g.save();
          const bg = cl.txtBg;
          band(g, "txt", p.x, p.y, W, h, () => { if (bg) { g.globalAlpha = 0.6; g.fillStyle = bg; g.fillRect(p.x, p.y, W, h); g.globalAlpha = 1; } });
          if (LT) { paintLook(g, t, LT.align === "center" ? p.x + W / 2 : LT.align === "right" ? p.x + W - pad : p.x + pad, p.y + h / 2 + 1, 60 * s * kt, 700, LT, cl.txtFg || "#ffffff", LT.align || "left", s); g.restore(); return; }
          g.fillStyle = cl.txtFg || "#ffffff";
          g.font = f;
          g.textBaseline = "middle";
          if (!bg && bandOf("txt") === undefined) { g.shadowColor = "rgba(0,0,0,0.75)"; g.shadowBlur = 10 * s; }
          g.fillText(t, p.x + pad, p.y + h / 2 + 1);
          g.restore();
        },
      });
    }
  }
  // 자르기 — 보이는 자리만 남기고 그 밖은 안 그린다 (미리보기·녹화 같게)
  return out.map((it) => {
    const c = gfx?.pos?.[it.key]?.c;
    if (!c) return it;
    const [x, y, w, h] = it.rect;
    const v: Rect = [x + c[0] * w, y + c[1] * h, w * (1 - c[0] - c[2]), h * (1 - c[1] - c[3])];
    return { ...it, rect: v, full: it.rect, draw: (g) => { g.save(); g.beginPath(); g.rect(...v); g.clip(); it.draw(g); g.restore(); } };
  });
}

/** 뒤에서부터 (자막 띠·이름표가 화면 창 위에, 로고·헤드라인이 맨 위) */
export function drawNewsGfx(g: CanvasRenderingContext2D, gfx: NewsGfx | undefined, script: string, preview = false, capText?: string, heads?: [string, string] | null) {
  const its = gfxItems(gfx, script, preview, capText, heads);
  const order: GKey[] = ["sub", "name", "txt", "head", "logo"];
  for (const k of order) its.find((i) => i.key === k)?.draw(g);
}
