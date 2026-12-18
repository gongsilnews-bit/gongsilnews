"use client";
/* 녹화 [뉴스] 배치의 방송 그래픽 — 로고 · 헤드라인 두 줄 · 이름표 · 큰 자막 띠 (2026-12-18 사장님, 뉴스 방송 견본 자리·크기 그대로)
   녹화 캔버스(1920×1080)와 미리보기 겹침 캔버스가 같은 함수로 그린다. 로고는 회원 본인 것 (이 PC에 저장) */

export type GKey = "logo" | "head" | "name" | "sub";
export type GPos = { x: number; y: number; s: number };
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
  /** 자막 — text: 직접 쓴 한 줄 · script: 대본을 한 문장씩 이어서 (프롬프터 속도로) */
  subMode?: "text" | "script";
  /** 띠 색 (헤드라인 위 줄·이름표) */
  color?: string;
  /** 부분별 색 — 띠·글자 (없으면 기본, 2026-12-18 사장님 "모든 색상 정할 수 있게") */
  cols?: Partial<Record<ColKey, string>>;
  pos?: Partial<Record<GKey, GPos>>;
};
export type Rect = [number, number, number, number];
export type ColKey = "h1Bg" | "h1Fg" | "h2Bg" | "h2Fg" | "nameBg" | "nameFg" | "subBg" | "subFg";
/** 그래픽마다 고칠 수 있는 색 — [이름, 기본값(null = 띠 색 따라감)] */
export const GFX_COL_ROWS: Record<GKey, [ColKey, string, string | null][]> = {
  logo: [],
  head: [["h1Bg", "윗줄 띠", null], ["h1Fg", "윗줄 글자", "#fff3d9"], ["h2Bg", "아랫줄 띠", "#ffffff"], ["h2Fg", "아랫줄 글자", "#151515"]],
  name: [["nameBg", "띠", null], ["nameFg", "글자", "#f6e9e4"]],
  sub: [["subBg", "띠", "#202024"], ["subFg", "글자", "#ffffff"]],
};
const HEX = /^#[0-9a-f]{6}$/i;

export const GFX_COLOR = "#c8341f";
export const GFX_COLORS = ["#c8341f", "#e0661b", "#1f4fa8", "#0f7a5a", "#6b2fa3", "#222222"];
/* 견본(1337×752 화면)을 재서 1920×1080 으로 — 로고 x93 y69 · 헤드라인 x222 y72 · 이름표 x96 y789 · 자막 띠 x96 y847 넓이 1728 높이 147 */
export const GFX_DEF: Record<GKey, GPos> = {
  logo: { x: 93, y: 66, s: 1 },
  head: { x: 222, y: 72, s: 1 },
  name: { x: 96, y: 789, s: 1 },
  sub: { x: 96, y: 849, s: 1 },
};
export const GFX_NAMES: Record<GKey, string> = { logo: "로고", head: "헤드라인", name: "이름표", sub: "자막" };
export const gOn = (g: NewsGfx | undefined, k: GKey) => !g?.off?.[k];
export const gPos = (g: NewsGfx | undefined, k: GKey): GPos => ({ ...GFX_DEF[k], ...(g?.pos?.[k] || {}) });

export const okGfx = (v: unknown): NewsGfx | undefined => {
  if (!v || typeof v !== "object") return undefined;
  const o = v as NewsGfx;
  const str = (x: unknown) => (typeof x === "string" ? x.slice(0, 120) : undefined);
  const pos: NewsGfx["pos"] = {};
  for (const k of Object.keys(GFX_DEF) as GKey[]) {
    const p = o.pos?.[k];
    if (p && [p.x, p.y, p.s].every((n) => typeof n === "number" && isFinite(n))) pos[k] = { x: Math.min(1900, Math.max(-400, p.x)), y: Math.min(1060, Math.max(-200, p.y)), s: Math.min(2, Math.max(0.5, p.s)) };
  }
  const off: NewsGfx["off"] = {};
  for (const k of Object.keys(GFX_DEF) as GKey[]) if (o.off?.[k]) off[k] = true;
  return { off, h1: str(o.h1), h2: str(o.h2), name: str(o.name), sub: str(o.sub), subMode: o.subMode === "script" ? "script" : undefined, color: typeof o.color === "string" && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : undefined, cols: (() => {
    const c: NonNullable<NewsGfx["cols"]> = {};
    for (const rows of Object.values(GFX_COL_ROWS)) for (const [k] of rows) { const x = o.cols?.[k]; if (typeof x === "string" && HEX.test(x)) c[k] = x; }
    return Object.keys(c).length ? c : undefined;
  })(), pos };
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
export type Cue = { line: number; kind: "media" | "cap" | "head" | "unknown"; n?: number; t: string; /** 자료 움직임 — "#04 줌인" 의 줌인 */ mv?: string };
/** 자료 사진 움직임 (켄 번스) — 큐 글 → 종류. 없으면 자동 (2026-12-18 사장님) */
export type Move = "in" | "out" | "right" | "left" | "down" | "none";
export const MOVES: [Move | "", string][] = [["", "자동"], ["in", "줌인"], ["out", "줌아웃"], ["right", "오른쪽으로"], ["left", "왼쪽으로"], ["down", "아래로"], ["none", "멈춤"]];
export const moveOf = (w?: string): Move | "" => (MOVES.find((m) => m[1] === w)?.[0] ?? "");
export function cueOf(t: string): Omit<Cue, "line"> | null {
  if (!t.startsWith("#")) return null;
  let m = /^#\s*(\d{1,2})(?:\s+(\S+))?\s*$/.exec(t);
  if (m) return { kind: "media", n: Number(m[1]), t, mv: m[2] };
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
export function mediaSpanAt(text: string, line: number): { n: number; mv: Move | ""; chars: number; line: number } | null {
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
  return { n: cur.n!, mv: moveOf(cur.mv), chars, line: cur.line };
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

export type GItem = { key: GKey; rect: Rect; draw: (g: CanvasRenderingContext2D) => void; empty: boolean };

/** 켜진 그래픽 — 자리(rect)와 그리기. preview 면 빈 글 자리에 "두 번 눌러 쓰기" 안내를 그린다 (녹화엔 빈 것은 안 그림) */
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

  if (gOn(gfx, "head")) {
    const p = gPos(gfx, "head"), s = p.s;
    const t1 = heads ? heads[0] : gfx?.h1 ?? s1, t2 = heads ? heads[1] : gfx?.h2 ?? s2; // 읽는 중엔 대본 # 줄이 이긴다
    const h1 = 50 * s, h2 = 46 * s, sl = 26 * s, pad = 34 * s;
    const f1 = `800 ${35.5 * s}px ${FONT}`, f2 = `700 ${33.5 * s}px ${FONT}`;
    const W = Math.max(500 * s, tw(f1, t1) + pad * 2 + sl, tw(f2, t2) + pad * 2 + sl);
    const r: Rect = [p.x, p.y, W, h1 + h2];
    if (t1 || t2 || preview) {
      out.push({
        key: "head",
        rect: r,
        empty: !t1 && !t2,
        draw: (g) => {
          const { x, y } = p;
          if (!t1 && !t2) return hint(g, r, "헤드라인 — 두 번 눌러 쓰기");
          g.save();
          if (t1) {
            const hc = cl.h1Bg || col;
            const gr = g.createLinearGradient(x, y, x + W, y);
            gr.addColorStop(0, mix(hc, 0, 0.25));
            gr.addColorStop(1, mix(hc, 255, 0.15));
            g.fillStyle = gr;
            poly(g, [[x + sl, y], [x + W, y], [x + W, y + h1], [x + sl * 0.5, y + h1]]);
            g.fill();
            g.fillStyle = cl.h1Fg || "#fff3d9";
            g.font = f1;
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(t1, x + sl * 0.5 + (W - sl * 0.5) / 2, y + h1 / 2 + 1);
          }
          if (t2) {
            g.fillStyle = cl.h2Bg || "#ffffff";
            poly(g, [[x + sl * 0.5, y + h1], [x + W, y + h1], [x + W, y + h1 + h2], [x, y + h1 + h2]]);
            g.fill();
            g.fillStyle = cl.h2Fg || "#151515";
            g.font = f2;
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(t2, x + sl * 0.25 + (W - sl * 0.25) / 2, y + h1 + h2 / 2 + 1);
          }
          g.restore();
        },
      });
    }
  }

  if (gOn(gfx, "name")) {
    const p = gPos(gfx, "name"), s = p.s;
    const t = gfx?.name || "";
    const h = 60 * s, sl = 44 * s, pad = 40 * s, f = `600 ${37 * s}px ${FONT}`;
    const W = Math.max(380 * s, tw(f, t) + pad * 2 + sl);
    const r: Rect = [p.x, p.y, W, h];
    if (t || preview) {
      out.push({
        key: "name",
        rect: r,
        empty: !t,
        draw: (g) => {
          if (!t) return hint(g, r, "이름 | 직함 — 두 번 눌러 쓰기");
          const { x, y } = p;
          g.save();
          const nc = cl.nameBg || col;
          const gr = g.createLinearGradient(x, y, x + W, y);
          gr.addColorStop(0, mix(nc, 0, 0.55));
          gr.addColorStop(0.75, mix(nc, 0, 0.15));
          gr.addColorStop(1, nc);
          g.fillStyle = gr;
          poly(g, [[x, y], [x + W - sl, y], [x + W, y + h], [x, y + h]]);
          g.fill();
          g.fillStyle = cl.nameFg || "#f6e9e4";
          g.font = f;
          g.textBaseline = "middle";
          g.fillText(t, x + pad, y + h / 2 + 1);
          g.restore();
        },
      });
    }
  }

  if (gOn(gfx, "sub")) {
    const p = gPos(gfx, "sub"), s = p.s;
    const byScript = gfx?.subMode === "script";
    const t = byScript ? (capText ?? firstCap(script)) : gfx?.sub || "";
    const W = 1728 * s, h = 145 * s, pad = 52 * s;
    const r: Rect = [p.x, p.y, W, h];
    if (t || preview) {
      out.push({
        key: "sub",
        rect: r,
        empty: !t,
        draw: (g) => {
          if (!t) return hint(g, r, byScript ? "대본 따라가기 — 대본에 ## 자막 줄을 넣어 주세요" : "자막 — 두 번 눌러 쓰기");
          const { x, y } = p;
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
          g.save();
          let fs = 102 * s;
          const fnt = () => `800 ${fs}px ${FONT}`;
          while (fs > 30 * s && tw(fnt(), t) > W - pad * 2) fs -= 2 * s;
          g.font = fnt();
          g.textBaseline = "middle";
          g.shadowColor = "rgba(0,0,0,0.6)";
          g.shadowBlur = 6 * s;
          g.shadowOffsetY = 2 * s;
          g.fillStyle = cl.subFg || "#ffffff";
          g.fillText(t, x + pad, y + h / 2 + 3 * s);
          g.restore();
        },
      });
    }
  }
  return out;
}

/** 뒤에서부터 (자막 띠·이름표가 화면 창 위에, 로고·헤드라인이 맨 위) */
export function drawNewsGfx(g: CanvasRenderingContext2D, gfx: NewsGfx | undefined, script: string, preview = false, capText?: string, heads?: [string, string] | null) {
  const its = gfxItems(gfx, script, preview, capText, heads);
  const order: GKey[] = ["sub", "name", "head", "logo"];
  for (const k of order) its.find((i) => i.key === k)?.draw(g);
}
