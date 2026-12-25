/**
 * 뉴스 자막 — 녹화와 편집이 같은 것 하나 (2026-12-23 사장님: "녹화형과 뉴스자막바를 합쳐 · 단순하게 · 일관성 있게 · 모든 기능이 다 되게")
 *  디자인은 녹화 창에서 고친 것(이 PC, gsv:camBox) 그대로 — 띠 모양·색·글자·자리·로고·이름표·제목.
 *  편집기는 메인텍스트를 녹화와 같은 그리기 함수(newsGfx)로 그림을 만들어 얹는다 → 미리보기·웹 내보내기·앱 굽기가 모두 같은 그림.
 *  클립 자막 한 화면마다 그림 하나(news 레이어), 로고·제목·이름표는 영상 전체에 그림 하나(news "top"). 글을 고치면 저절로 다시 그린다.
 */
import { tplOf } from "./newsTpls";
import { drawTpl } from "./newsTplDraw";
import type { Asset, Clip, Layer, LibItem, Project, Settings } from "./types";
import { GFX_DEF, PART_BASE, drawNewsGfx, gPos, lightBand, okGfx, partFg, type NewsGfx } from "./newsGfx";
import type { TextLook } from "./SubPresets";
import { flatten, subAnimOf, subtitleLines, type FlatItem } from "./timeline";

export type NewsSet = {
  on: boolean;
  /** 지운 뉴스 자막 그림 id (news-클립id-줄번호) — 다시 만들지 않는다 (2026-12-24 사장님 "삭제해도 삭제가 안됨") */
  hidden?: string[];
  /** 눈을 끈 뉴스 자막 그림 id — 다시 만들어도 꺼진 채로 */
  offIds?: string[];
  /** 자물쇠를 푼 채로 (미리보기에서 끌어 옮기기) — 다시 만들어도 풀린 채로 (2026-12-24 사장님) */
  free?: boolean;
  /** 옮긴 만큼 (화면 0~1) — 모든 뉴스 자막에 같이, 새로 그린 그림에도 */
  shift?: { x: number; y: number };
  /** 키운 비율 — 자막 띠(scale)·제목·로고(scaleTop), 새로 그린 그림에도 (2026-12-24 사장님 "뉴스 바 크기 조절이 안되네") */
  scale?: number;
  scaleTop?: number;
  /** 메인텍스트 띠 (BAND_SAMPLES · "" = 녹화 기본 검정 띠) */
  band: string;
  lines: 1 | 2;
  /** 영상 전체에 — 제목 자막 · 이름표 · 로고 */
  head?: boolean;
  name?: boolean;
  logo?: boolean;
  h1?: string;
  h2?: string;
  nameText?: string;
  /** 이름표 글을 일부러 비움 — 띠를 바꿔도 다시 넣지 않는다 */
  nameOff?: boolean;
  /** 이름표 띠 ("" 처음 · "none" 없음 · 샘플 · u:내 사진 · c:색) — 없으면 녹화 창 것 (2026-12-23 [기본] 칸) */
  nameBand?: string;
  /** 글자 모양 — 메인텍스트 · 이름표 (편집기 [기본]·[디자인] 칸에서 고친 것). 없으면 녹화 창 것 */
  looks?: Partial<Record<NewsPart, TextLook>>;
  /** 고른 클립만 따로 바꾼 모양 (2026-12-24 사장님 "메인텍스트에서 선택클립 적용 안된다") — 클립 id → 띠·이름표 띠·글자 모양 */
  clipSet?: Record<string, NewsClipSet>;
  /** 그릴 때만 — 녹화 때 그 클립의 색·자리 (Clip.newsRec.rg) */
  rg?: Record<string, unknown>;
};
/** 클립마다 따로 둘 수 있는 것 — 띠 · 이름표 띠 · 글자 모양 */
export type NewsClipSet = Partial<Pick<NewsSet, "band" | "nameBand" | "looks" | "lines" | "name" | "nameText" | "nameOff">> & {
  /** 이 클립만 뉴스 띠 없이 보통 메인텍스트 (고른 클립에 상자·글자 템플릿을 넣으면, 2026-12-24 사장님 "선택 클립인데 전체로 되었네") */
  plain?: boolean;
};
/** 이 클립은 뉴스 띠 없이 보통 메인텍스트로 그린다 */
export const newsPlain = (p: { settings: Settings }, clipId?: string) => Boolean(clipId && p.settings.news?.clipSet?.[clipId]?.plain);
export const NEWS_CLIP_KEYS = ["band", "nameBand", "looks", "lines", "name", "nameText", "nameOff"] as const;
/** 이 클립(막대 하나면 그 막대)에 실제로 쓰는 모양 — 전체 모양 위에 그 클립만 바꾼 것, 그 위에 그 막대만 바꾼 것 (clipSet 의 "클립id#막대번호") */
export const newsLineKey = (clipId: string, i: number) => `${clipId}#${i}`;
export function newsFor(n: NewsSet, clipId?: string, i?: number): NewsSet {
  let out = n;
  for (const o of clipId ? [n.clipSet?.[clipId], i === undefined ? undefined : n.clipSet?.[newsLineKey(clipId, i)]] : []) {
    if (!o) continue;
    out = { ...out };
    for (const k of NEWS_CLIP_KEYS) if (o[k] !== undefined) (out as Record<string, unknown>)[k] = k === "looks" ? { ...(out.looks || {}), ...o.looks } : o[k];
  }
  return out;
}
/** [기본] 칸에서 고치는 곳 — 메인텍스트 · 이름표 */
export type NewsPart = "sub" | "name";

/** 녹화 창의 뉴스 그래픽 디자인 (이 PC) */
export function recNewsGfx(): NewsGfx | undefined {
  try { return okGfx(JSON.parse(localStorage.getItem("gsv:camBox") || "null")?.gfx); } catch { return undefined; }
}
/** 편집기에서 고른 띠·줄 수를 녹화 창에도 (다음 녹화가 같은 모양) */
export function saveRecNews(n: Pick<NewsSet, "band" | "lines" | "nameBand" | "looks">) {
  try {
    const cb = JSON.parse(localStorage.getItem("gsv:camBox") || "null") || {};
    const g = { ...(cb.gfx || {}) };
    g.band = { ...(g.band || {}) };
    g.noBand = { ...(g.noBand || {}) };
    if (n.band) g.band.sub = n.band; else delete g.band.sub;
    delete g.noBand.sub;
    if (n.nameBand !== undefined) { if (n.nameBand) g.band.name = n.nameBand; else delete g.band.name; delete g.noBand.name; }
    if (n.looks) { g.looks = { ...(g.looks || {}) }; for (const k of ["sub", "name"] as NewsPart[]) { if (n.looks[k]) g.looks[k] = n.looks[k]; else delete g.looks[k]; } }
    if (g.cols?.subFg === undefined) delete g.cols?.subFg;
    g.subLines = n.lines;
    localStorage.setItem("gsv:camBox", JSON.stringify({ ...cb, gfx: g }));
  } catch {}
}
/** 처음 켤 때 — 녹화 창에서 쓰던 띠·줄 수·제목·이름 */
export function newsFromRec(): NewsSet {
  const g = recNewsGfx();
  const bd = (k: NewsPart) => g?.band?.[k] || (g?.noBand?.[k] ? "none" : "");
  const looks: NewsSet["looks"] = {};
  if (g?.looks?.sub) looks.sub = g.looks.sub;
  if (g?.looks?.name) looks.name = g.looks.name;
  return { on: true, band: bd("sub"), nameBand: bd("name"), looks, lines: g?.subLines === 2 ? 2 : 1, head: false, name: false, logo: false, h1: g?.h1 || "", h2: g?.h2 || "", nameText: g?.name || "" };
}

const STRIP: (keyof NewsGfx)[] = ["sub", "sub2", "h1", "h2", "name", "txt", "subMode", "headMode", "off"];
/** 그릴 디자인 — 녹화 디자인 + 편집기에서 고른 띠 · 줄 수 */
function design(n: NewsSet): NewsGfx {
  const g: NewsGfx = { ...(recNewsGfx() || {}) };
  if (n.rg) { // 녹화 때 그 클립 디자인 (색·자리)
    const { pos, ...rest } = n.rg as { pos?: Record<string, unknown> };
    Object.assign(g, rest);
    if (pos) { const ps = { ...(g.pos || {}) } as Record<string, unknown>; for (const [k, v] of Object.entries(pos)) if (v) ps[k] = v; g.pos = ps as NewsGfx["pos"]; }
  }
  for (const k of STRIP) delete (g as Record<string, unknown>)[k];
  g.band = { ...(g.band || {}) };
  g.noBand = { ...(g.noBand || {}) };
  const setBand = (k: NewsPart, v: string) => { if (v) g.band![k] = v; else delete g.band![k]; delete g.noBand![k]; };
  setBand("sub", n.band || "");
  if (n.nameBand !== undefined) setBand("name", n.nameBand);
  if (n.looks) {
    g.looks = { ...(g.looks || {}) };
    for (const k of ["sub", "name"] as NewsPart[]) { if (n.looks[k]) g.looks[k] = n.looks[k]; else delete g.looks[k]; }
  }
  return g;
}

/** 글자 크기 100% = 완성 영상 몇 px (그 부분 기본 글자 × 녹화 창 크기) */
/** 지금 글자 모양 (녹화 창과 같은 기본값 위에) — 메인텍스트 [기본] 칸이 보여 준다 */
export const newsLookOf = (n: NewsSet, k: NewsPart): TextLook => { const g = design(n); return { font: "Pretendard", bold: true, outlineWidth: 0, color: partFg(g, k), ...(g.looks?.[k] || {}) }; };
export const newsPxPer100 = (n: NewsSet, k: NewsPart) => Math.round(PART_BASE[k] * gPos(design(n), k).s);

/** 그려진 곳 — 화면(1920×1080) 안 x·y·w (0~1) */
type Box = { x: number; y: number; w: number };
/** 한 화면 그림 — 1920×1080 에 그린 뒤 글·띠가 있는 곳만 잘라 (2026-12-23 사장님 "반응속도가 너무 느려" — 화면 전체 PNG 를 만들던 것이 느렸다)
 *  PNG 만들기는 toBlob(화면이 멈추지 않게) */
async function png(g: NewsGfx | ((c: CanvasRenderingContext2D) => void)): Promise<{ url: string; box: Box; cw: number; h: number } | null> {
  try { await Promise.all([document.fonts.load("800 100px Pretendard"), document.fonts.load("700 100px Pretendard"), ...Object.values(typeof g === "function" ? {} : g.looks || {}).filter((l) => l?.font).map((l) => document.fonts.load(`${l!.bold === false ? 400 : 800} 100px '${l!.font}'`, "가A"))]); } catch {}
  const W = 1920, H = 1080;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  if (typeof g === "function") g(ctx); else drawNewsGfx(ctx, g, "", false, undefined, null);
  const a = ctx.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    const row = y * W * 4;
    for (let x = 0; x < W; x++) {
      if (a[row + x * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
    }
  }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W - 1, x1 + 2); y1 = Math.min(H - 1, y1 + 2);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const o = document.createElement("canvas");
  o.width = cw; o.height = ch;
  o.getContext("2d")!.drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
  const blob = await new Promise<Blob | null>((ok) => o.toBlob(ok, "image/png"));
  if (!blob) return null;
  const url = await new Promise<string>((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = () => no(fr.error); fr.readAsDataURL(blob); });
  return { url, box: { x: (x0 + cw / 2) / W, y: (y0 + ch / 2) / H, w: cw / W }, cw, h: ch };
}
/** 이미 만든 그림 — 같은 글·모양이면 다시 그리지 않는다 (1줄↔2줄을 오가도 바로) */
const MADE = new Map<string, { asset: string; box: Box; a?: Asset }>();
/** 그려 보니 빈 그림 (글이 없다) — 다시 그리지 않고, 맞는지 볼 때도 뺀다 */
const NONE = new Set<string>();

type Want = { id: string; key: string; gfx: NewsGfx; from: string; to: string; ts?: number; te?: number; /** 세로(9:16) 화면에 놓는 그림 */ vert?: boolean };
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

/** 뉴스 자막을 쓰는 화면 비율 — 16:9 · 9:16 (세로는 같은 띠를 세로 폭에 맞게 크게, 2026-12-25 사장님) */
export const newsRatioOk = (r: string) => r === "16:9" || r === "9:16";
/** 세로(9:16) — 띠·글자를 이만큼 크게 그려 화면 폭의 90%에 놓는다 (가로 그대로면 글자가 너무 작다) */
const VERT_K = 1.6;
/** 세로 — 띠 아래 끝 자리 (화면 높이 비율, 쇼츠·릴스 아래 글·단추를 피해) */
const VERT_BOTTOM = 0.8;

/** 한 화면 글 나누기 — 띠 안 넓이에 맞는 길이로 (1줄 ≈ 글자 102px, 2줄 ≈ 69px) */
const newsLineSet = (p: Project, clipId: string): Settings => {
  const n = newsFor(p.settings.news!, clipId); // 줄 수는 클립마다 따로 고를 수 있다
  return { ...p.settings, subtitle: { ...p.settings.subtitle, size: (n.lines === 2 ? 104 : 152) * (p.ratio === "9:16" ? VERT_K : 1), maxLines: n.lines, length: "long", wrap: 1 } };
};
/** 뉴스 띠의 줄 나누기는 뉴스 것만 — 보통 자막일 때 이 클립에 따로 둔 크기·줄 수는 뺀다 */
const newsClip = (c: Clip): Clip => {
  if (!c.subStyle) return c;
  const o = { ...c.subStyle };
  delete o.size; delete o.maxLines; delete o.length; delete o.wrap;
  return { ...c, subStyle: o };
};
/** 화면에 실제로 나오는 자막 조각들 — 뉴스 자막이면 띠에 맞춰 나눈 대로. 타임라인 막대도 이것을 쓴다 (2026-12-25 사장님 "바뀐 갯수만큼 클립이 있어야지") */
export const capLines = (p: Project, clip: Clip, dur: number, W: number, H: number) =>
  newsOn(p) && !newsPlain(p, clip.id) ? subtitleLines(newsClip(clip), dur, newsLineSet(p, clip.id), 1920, 1080) : subtitleLines(clip, dur, p.settings, W, H);

/** 지금 있어야 할 뉴스 자막 그림들 */
function wanted(p: Project): Want[] {
  const n = p.settings.news;
  if (!n?.on || !newsRatioOk(p.ratio)) return [];
  const vert = p.ratio === "9:16";
  if (!p.settings.subtitle.on) return []; // 메인텍스트를 끄면 뉴스 자막도 (뉴스 자막 = 메인텍스트의 모양, 2026-12-24 사장님)
  const dz = new Map<string, NewsGfx>();
  // 녹화 때 디자인(클립 newsRec) 위에 클립마다 고친 것(clipSet)
  const recFor = (r?: Clip["newsRec"]): NewsSet => r ? { ...n, ...(r.band !== undefined ? { band: r.band } : {}), ...(r.nameBand !== undefined ? { nameBand: r.nameBand } : {}), ...(r.looks ? { looks: { ...(n.looks || {}), ...(r.looks as NewsSet["looks"]) } } : {}), ...(r.rg ? { rg: r.rg } : {}) } : n;
  const baseOf = (c: Clip, i: number) => { const o = [n.clipSet?.[c.id], n.clipSet?.[newsLineKey(c.id, i)]]; const k = JSON.stringify([o || null, c.newsRec || null]); let g = dz.get(k); if (!g) { g = design(newsFor(recFor(c.newsRec), c.id, i)); dz.set(k, g); } return g; };
  const { items } = flatten(p);
  const out: Want[] = [];
  // 세로 — 띠·이름표 글자를 크게, 띠는 그림 안에 다 들어오게 위로 (놓는 자리는 buildNews 에서 화면 아래쪽)
  const vertOf = (g0: NewsGfx): NewsGfx => {
    if (!vert) return g0;
    const lk = { ...(g0.looks || {}) };
    for (const k of ["sub", "name"] as NewsPart[]) lk[k] = { ...(lk[k] || {}), size: (lk[k]?.size ?? 100) * VERT_K };
    const sp = gPos(g0, "sub");
    return { ...g0, looks: lk, pos: { ...(g0.pos || {}), sub: { ...sp, x: 96, y: 420 } } };
  };
  items.forEach((it: FlatItem) => {
    const lines = subtitleLines(newsClip(it.clip), it.dur, newsLineSet(p, it.clip.id), 1920, 1080), per = newsFor(n, it.clip.id).lines;
    lines.forEach((ln, k) => {
      if (ln.cut) return; // 떼어 낸 칸
      const parts = ln.text.split("\n").map((x) => x.trim()).filter(Boolean);
      const nw = newsFor(n, it.clip.id, k); // 이름표도 고른 것만 따로 (2026-12-25)
      const two = per === 2 && parts.length > 1;
      const g: NewsGfx = { ...vertOf(baseOf(it.clip, k)), off: { logo: true, head: true, name: !nw.name, txt: true }, name: nw.name ? nw.nameText || "" : "", subMode: "text", sub: two ? parts[0] : parts.join(" "), sub2: two ? parts.slice(1).join(" ") : "", subLines: per === 2 ? 2 : 1 }; // 2줄이면 한 줄 글도 윗줄에
      const key = hash(JSON.stringify(g));
      if (n.hidden?.includes(`news-${it.clip.id}-${k}`)) return; // 지운 것
      if (n.clipSet?.[it.clip.id]?.plain) return; // 이 클립은 보통 메인텍스트
      out.push({ id: `news-${it.clip.id}-${k}`, key, gfx: g, ...(vert ? { vert: true } : {}), from: it.clip.id, to: it.clip.id, ...(ln.s > 0.005 ? { ts: +ln.s.toFixed(3) } : {}), ...(ln.e < it.dur - 0.005 ? { te: +ln.e.toFixed(3) } : {}) });
    });
  });
  // 이름표는 메인텍스트 띠에 붙어 그 그림에 함께 (띠 없이는 그려지지 않는다, 2026-12-23 "이름표가 안 먹어")
  // 로고·제목은 메인텍스트 칸에서 뺌 (2026-12-23 사장님 "로고 제목자막은 메인텍스트에 있는 거 아니야") — 텍스트·그래픽으로 넣는다
  return out;
}

/** 뉴스 자막 그림의 움직임 — 메인텍스트 애니메이션 그대로 (칸마다). 효과음은 메인텍스트 쪽에서 낸다 (2026-12-25) */
const newsAnim = (p: Project, clip: Clip | undefined, i: number): Layer["anim"] => {
  const a = clip ? subAnimOf(p, clip, i) : null;
  return a ? ({ ...Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)), sfx: "none" } as Layer["anim"]) : undefined;
};
const newsAt = (id: string) => { const m = /^news-(.+)-(\d+)$/.exec(id); return m ? { clip: m[1], i: Number(m[2]) } : null; };
/** 이미 그린 뉴스 자막 그림에 바로 — 그림은 그대로라 다시 그리지 않는다 */
export function syncNewsAnim(p: Project) {
  const cs = new Map(p.scenes.flatMap((s) => s.clips).map((c) => [c.id, c]));
  for (const l of p.layers || []) {
    const at = l.news ? newsAt(l.id) : null;
    if (!at) continue;
    const a = newsAnim(p, cs.get(at.clip), at.i);
    if (a) l.anim = a; else delete l.anim;
  }
}

/** 뉴스 자막 그림이 지금 글·디자인과 같은가 (다시 그릴 것이 없으면 true) */
export function newsUpToDate(p: Project) {
  const have = new Map((p.layers || []).filter((l) => l.news).map((l) => [l.id, l]));
  const want = wanted(p).filter((w) => !NONE.has(w.key));
  if (want.length !== have.size) return false;
  const cs = new Map(p.scenes.flatMap((s) => s.clips).map((c) => [c.id, c]));
  return want.every((w) => { const l = have.get(w.id); return l && JSON.stringify(l.anim || null) === JSON.stringify(newsAnim(p, cs.get(w.from), newsAt(w.id)!.i) || null) && l.news === w.key && l.from === w.from && l.to === w.to && (l.ts ?? 0) === (w.ts ?? 0) && l.te === w.te; });
}

type NewsBridge = { lib: { saveNews?: (dir: string, o: { url: string; name: string; w: number; h: number }) => Promise<Asset>; saveImage?: (dir: string, dataUrl: string, name: string) => Promise<LibItem> }; project: { addAsset: (id: string) => Promise<Asset> } };
/** 모자란 그림을 그려 PC(웹은 이 브라우저)에 두고, 놓을 레이어 목록을 돌려준다.
 *  first — 이 클립 것만 먼저(보고 있는 화면이 바로 바뀌게). 나머지는 옛 그림을 그대로 두고 다음 번에
 *  stale — 그리는 동안 디자인을 또 바꿨으면 그만두고 null (헛그림을 끝까지 그리지 않게) */
export async function buildNews(p: Project, b: NewsBridge, first?: string, stale?: () => boolean) {
  const want = wanted(p);
  const have = new Map((p.layers || []).filter((l) => l.news).map((l) => [l.id, l]));
  const assets: Asset[] = [];
  const layers: Layer[] = [];
  const ok = (id?: string) => Boolean(id && (p.assets[id] || assets.some((a) => a.id === id)) && !p.assets[id]?.missing);
  const place = (w: Want, got: { asset: string; box: Box }, kept: boolean) => ({
    id: w.id, type: "image", news: w.key, asset: got.asset, name: "뉴스 자막",
    from: w.from, to: w.to, ...(w.ts !== undefined ? { ts: w.ts } : {}), ...(w.te !== undefined ? { te: w.te } : {}),
    x: kept ? got.box.x : got.box.x + (p.settings.news?.shift?.x || 0), y: kept ? got.box.y : got.box.y + (p.settings.news?.shift?.y || 0), w: kept ? got.box.w : got.box.w * (p.settings.news?.scale || 1), fit: "free", opacity: 1, track: 10,
    ...(p.settings.news?.offIds?.includes(w.id) ? { off: true } : {}),
  } as Layer);
  const drawing = new Map<string, Promise<{ asset: string; box: Box } | null>>(); // 같은 그림은 한 번만
  const draw = async (w: Want) => {
    const im = await png(w.gfx);
    if (!im) { NONE.add(w.key); return null; } // 그릴 글이 없다
    if (w.vert) {
      // 세로 화면 — 폭 비율(x·w)은 그대로, 높이는 세로 화면(1080×1920) 기준으로 띠 아래 끝이 VERT_BOTTOM 에
      const hOut = (im.box.w * 1080 * im.h) / im.cw; // 놓았을 때 그림 높이 (px, 세로 화면)
      im.box.y = Math.max(0.05, (VERT_BOTTOM * 1920 - hOut / 2) / 1920);
    }
    let a: Asset;
    if (b.lib.saveNews) a = await b.lib.saveNews(p.dir, { url: im.url, name: `뉴스자막_${w.key}`, w: im.cw, h: im.h });
    else {
      if (!b.lib.saveImage) throw new Error("앱을 껐다 켜 주세요 (뉴스 자막 기능을 새로 연결해요)");
      const item = await b.lib.saveImage(p.dir, im.url, `뉴스자막_${w.key}`);
      a = p.assets[item.id] && !p.assets[item.id].missing ? p.assets[item.id] : await b.project.addAsset(item.id);
    }
    if (!p.assets[a.id]) assets.push(a);
    const got = { asset: a.id, box: im.box };
    MADE.set(`${p.dir}|${w.key}`, { ...got, a });
    return got;
  };
  const out: (Layer | null)[] = new Array(want.length).fill(null);
  let next = 0, stop = false;
  const one = async () => {
    while (next < want.length && !stop) {
      const i = next++, w = want[i], old = have.get(w.id);
      if (stale?.()) { stop = true; return; }
      if (old && old.news === w.key && old.asset && ok(old.asset)) { out[i] = place(w, { asset: old.asset, box: { x: old.x ?? 0.5, y: old.y ?? 0.5, w: old.w ?? 1 } }, true); continue; } // 옛 자리를 그대로 (옮긴 만큼이 이미 들어 있다)
      const made = MADE.get(`${p.dir}|${w.key}`);
      if (made?.a && !p.assets[made.asset] && !assets.some((x) => x.id === made.asset)) assets.push(made.a); // 정리하며 뺐던 그림을 다시
      if (made && ok(made.asset)) { out[i] = place(w, made, false); continue; }
      if (NONE.has(w.key)) continue;
      if (first !== undefined && w.from !== first) { if (old) out[i] = old; continue; }
      let job = drawing.get(w.key);
      if (!job) { job = draw(w); drawing.set(w.key, job); }
      const got = await job;
      if (got) out[i] = place(w, got, false);
      await new Promise((r) => setTimeout(r, 0)); // 한 장마다 쉬어 화면이 멈추지 않게
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  if (stop) return null;
  layers.push(...out.filter((l): l is Layer => Boolean(l)));
  return { assets, layers, shift: { ...(p.settings.news?.shift || { x: 0, y: 0 }) } };
}

/** 프로젝트에 놓기 — 뉴스 자막 그림은 맨 위 */
export function putNews(p: Project, r: { assets: Asset[]; layers: Layer[]; shift?: { x: number; y: number } }) {
  putNewsLayers(p, r);
  syncNewsAnim(p);
  // 이제 안 쓰는 옛 자막 그림은 프로젝트 목록에서 뺀다 — 바꿀 때마다 쌓여 수백 개가 되면 모든 편집이 느려졌다 (2026-12-25). 파일은 그대로 (되돌리기)
  const old = Object.values(p.assets).filter((a) => a.kind === "image" && /^뉴스자막_/.test(a.name || ""));
  if (old.length) {
    const used = new Set<string>(); // 레이어·클립 어디든 적혀 있으면 남긴다
    JSON.stringify([p.layers, p.scenes, p.settings], (_k, v) => { if (typeof v === "string" && p.assets[v]) used.add(v); return v; });
    for (const a of old) if (!used.has(a.id)) delete p.assets[a.id];
  }
}
function putNewsLayers(p: Project, r: { assets: Asset[]; layers: Layer[]; shift?: { x: number; y: number } }) {
  for (const a of r.assets) p.assets[a.id] = a;
  // 그리는 동안 끌어 옮겼거나 잠금·눈을 바꿨으면 — 지금 모습을 지킨다 (그리기 시작한 때 자리로 튀어 돌아가던 것, 2026-12-24)
  const cur = new Map((p.layers || []).filter((l) => l.news).map((l) => [l.id, l]));
  const sh = p.settings.news?.shift || { x: 0, y: 0 }, sh0 = r.shift || sh;
  for (const l of r.layers) {
    const c = cur.get(l.id);
    if (c && c.asset === l.asset) { l.x = c.x; l.y = c.y; }
    else { l.x = (l.x ?? 0.5) + sh.x - sh0.x; l.y = (l.y ?? 0.5) + sh.y - sh0.y; }
    delete l.lock; // 메인텍스트처럼 미리보기에서 바로 끌어 옮긴다 (2026-12-24)
    if (p.settings.news?.offIds?.includes(l.id)) l.off = true; else delete l.off;
  }
  const hid = p.settings.news?.hidden || []; // 그리는 동안 지운 것은 되살리지 않는다
  // 자리 — 뉴스 자막이 있던 층 그대로 (클립 목록에서 끌어 순서를 바꾼 것이 다시 그려도 남게, 2026-12-24). 처음엔 맨 위
  const all0 = p.layers || [];
  const first = all0.findIndex((l) => l.news);
  const rest = all0.filter((l) => !l.news);
  // 처음엔 맨 위 — 녹화 때 얼굴이 자막 위였으면 얼굴 아래 (p.recCam.top)
  const subZ = p.recZ ? p.recZ.indexOf("sub") : -1;
  const camAt = subZ >= 0 ? rest.findIndex((l) => l.recKey && p.recZ!.indexOf(l.recKey) > subZ) : p.recCam?.top ? rest.findIndex((l) => l.recCam !== undefined) : -1; // 레이어별 녹화 — 녹화 창 층 순서 자리
  const at = first >= 0 ? all0.slice(0, first).filter((l) => !l.news).length : camAt >= 0 ? camAt : rest.length;
  // 카메라가 메인 클립인데 녹화 때 자막이 카메라 아래였으면 메인 화면 아래(under) — 그다음부터는 클립 목록에서 옮긴 대로 (2026-12-24)
  //  층 순서는 장면마다 달라서 (원 카메라 장면 = 얼굴이 자막 위) 자막마다 그 시각 순서로 (2026-12-24 사장님 "자막이 카메라를 가림")
  const zt = p.recZT?.length ? p.recZT : p.recZ ? [{ t: 0, z: p.recZ }] : [];
  const clipS = new Map(p.scenes.flatMap((s) => s.clips).map((c) => [c.id, c.src?.s ?? 0]));
  const underAt = (l: Layer) => {
    if (!p.recCam?.main || !zt.length) return false;
    const t = clipS.get(l.from ?? "") ?? 0;
    let z = zt[0].z; for (const x of zt) if (x.t <= t + 1e-3) z = x.z;
    const si = z.indexOf("sub");
    return si >= 0 && z.indexOf("cam") > si;
  };
  for (const l of r.layers) {
    const c = cur.get(l.id);
    // 메인 자막은 늘 맨 위 — 메인 화면 뒤로 보내지 않는다 (2026-12-24 사장님 확정, 옛 프로젝트도 다시 그리면 위로)
    void c; void underAt;
    delete l.under;
  }
  p.layers = [...rest.slice(0, at), ...r.layers.filter((l) => !hid.includes(l.id)), ...rest.slice(at)];
}

/** 이 클립 자막이 뉴스 자막인지 (일반 메인텍스트를 그리지 않는다) — 유튜브 16:9 · 쇼츠·릴스 9:16 (2026-12-25 사장님 "세로에도") */
export const newsOn = (p: { ratio: string; settings: Settings }) => Boolean(p.settings.news?.on && newsRatioOk(p.ratio));

/* ── 소제목 · 이름표 — 타임라인에 따로 놓는 막대 (Layer.nt, 2026-12-25 사장님 "상단 하단 · 이름표 넣는 것") ──
   녹화 창과 같은 그림 한 장. 자리·길이·크기는 보통 그림 막대처럼 마음대로, 글·띠를 바꾸면 다시 그린다 */
export type NewsPiece = {
  part: "top" | "name";
  /** 템플릿 (newsTpls) — 있으면 띠(band·sub) 대신 */
  tpl?: string;
  /** 띠 ("" = 처음 모양) */
  band: string;
  /** 소제목 두 줄 */
  h1?: string;
  h2?: string;
  /** 이름표 글 */
  text?: string;
  /** 하단 띠 — 이름표 처음 모양도 이것을 따라간다 */
  sub?: string;
  /** 하단 자막 글 (두 줄까지) — 있으면 이름표와 하단 띠가 한 벌, 없으면 이름표만 (2026-12-25 사장님 "뉴스가 상단만 나오네") */
  body?: string;
  /** 글자·말풍선에서 바꿔 온 것 — 그때 모양 (되돌아갈 때 그대로) */
  was?: Partial<Layer>;
  /** 지금 그림의 처음 자리(가운데 x) — 다시 그릴 때 옮긴 만큼을 지키려고 */
  at?: number;
  /** 글자 모양 — 줄마다 (소제목 h1·h2 · 이름표 name · 하단 자막 sub). [기본] 칸에서 고친다 */
  looks?: Partial<Record<PieceLine, TextLook>>;
};
export type PieceLine = "h1" | "h2" | "name" | "sub";
export const pieceName = (t: NewsPiece) => (t.part === "top" ? (t.h1 || t.h2 || "").trim() || "소제목" : (t.body || t.text || "").trim().replace(/\s+/g, " ") || "이름표");
/** 자리·글을 빼고 디자인만 */
function pieceBase(t: NewsPiece): NewsGfx {
  const top = t.part === "top", k = top ? "h1" : "name";
  const g0 = design({ ...newsFromRec(), band: t.sub || "" });
  const g: NewsGfx = { ...g0, band: { ...(g0.band || {}) }, noBand: { ...(g0.noBand || {}) }, looks: { ...(g0.looks || {}) }, off: { logo: true, txt: true, ...(top ? { sub: true, name: true } : { head: true }) } };
  if (t.band) { g.band![k] = t.band; g.cols = { ...(g0.cols || {}), ...(top ? { h1Fg: lightBand(t.band) ? "#111111" : "#ffffff" } : lightBand(t.band) ? { nameFg: "#111111" } : {}) }; }
  else if (!top) delete g.band!.name;
  if (t.band || !top) delete g.noBand![k];
  for (const x of ["h1", "h2", "name", "sub"] as PieceLine[]) if (t.looks?.[x]) g.looks![x] = { ...(g.looks![x] || {}), ...t.looks[x] };
  return g;
}
/** 지금 글자 모양 — [기본] 칸이 보여 준다 */
export const pieceLook = (t: NewsPiece, k: PieceLine): TextLook => {
  const tp = tplOf(t.tpl);
  if (tp) return { font: "Pretendard", bold: true, outlineWidth: 0, align: tp.align || "left", ...(k === "h1" || k === "name" ? tp.r1 : tp.r2).look, ...(t.looks?.[k] || {}) };
  const g = pieceBase(t); return { font: "Pretendard", bold: true, outlineWidth: 0, align: k === "name" || k === "sub" ? "left" : "center", color: partFg(g, k), ...(g.looks?.[k] || {}) }; };
/** 그림 만들기 — 글이 없으면 null. box = 처음 놓을 자리 (화면 0~1) */
export async function pieceImg(t: NewsPiece, ratio: string) {
  const wide = ratio === "16:9", top = t.part === "top", g = pieceBase(t), tp = tplOf(t.tpl);
  if (tp) {
    const a = ((top ? t.h1 : t.text) || "").trim(), lines = ((top ? t.h2 : t.body) || "").split("\n").map((x) => x.trim()).filter(Boolean);
    if (!a && !lines.length) return null;
    const la = pieceLook(t, top ? "h1" : "name"), lb = pieceLook(t, top ? "h2" : "sub");
    await Promise.all([la, lb].map((l) => document.fonts.load(`800 100px \'${l.font}\'`, "가A").catch(() => [])));
    const k = top ? (wide ? 1.4 : 2.5) : wide ? 1 : 1.6;
    const im = await png((c) => { drawTpl(c, tp, a, lines.slice(0, 2), la, lb, tp.full ? 0 : 96, top ? (tp.full && wide ? 0 : 72) : wide ? 760 : 300, tp.full ? 1920 : 1728, k); });
    if (im && tp.align === "center") im.box.x = 0.5; // 가운데형은 화면 가운데
    return im;
  }
  const kOf = (k: PieceLine) => Math.max(0.4, Math.min(2.6, (g.looks?.[k]?.size ?? 100) / 100));
  // 긴 글은 화면 폭에 맞게 줄인다 (글자 넓이는 어림 — 한글 1 · 영문·숫자 0.6)
  const em = (x: string) => [...x].reduce((n, ch) => n + (ch.charCodeAt(0) < 128 ? 0.6 : 1), 0);
  const fit = (need: number, s: number) => +Math.min(s, 1728 / need).toFixed(3);
  if (top) {
    const a = (t.h1 || "").trim(), b = (t.h2 || "").trim();
    if (!a && !b) return null;
    Object.assign(g, { h1: a || b, h2: a ? b : "", headLines: a && b ? 2 : 1 });
    if (!a && g.looks!.h2) g.looks = { ...g.looks, h1: g.looks!.h2 };
    const pos = gPos(g, "head");
    g.pos = { ...(g.pos || {}), head: { x: 96, y: wide ? pos.y : 200, s: fit(Math.max(500, em(a || b) * 35.5 * kOf("h1") + 94, em(b) * 33.5 * kOf("h2") + 94), wide ? pos.s : 2.6) } };
  } else {
    const n = (t.text || "").trim(), body = (t.body || "").split("\n").map((x) => x.trim()).filter(Boolean);
    if (!n && !body.length) return null;
    if (body.length) { // 하단 띠 + 그 위에 붙은 이름표 — 캡션의 하단 자막과 같은 크기
      const k = wide ? 1 : VERT_K, ps = { ...(g.pos || {}) };
      delete ps.name;
      const lk = { ...(g.looks || {}) };
      if (k !== 1) for (const x of ["sub", "name"] as PieceLine[]) lk[x] = { ...(lk[x] || {}), size: (lk[x]?.size ?? 100) * k };
      Object.assign(g, { name: n, subMode: "text", sub: body[0], sub2: body.slice(1).join(" "), subLines: body.length > 1 ? 2 : 1, looks: lk, pos: { ...ps, sub: { x: 96, y: wide ? GFX_DEF.sub.y : 420, s: 1 } } });
      return png(g);
    }
    Object.assign(g, { name: n, subMode: "text", sub: "" });
    g.pos = { ...(g.pos || {}), name: { x: 96, y: 789, s: fit(Math.max(380, em(n) * 37 * kOf("name") + 124), wide ? 1 : 2) } };
  }
  return png(g);
}
