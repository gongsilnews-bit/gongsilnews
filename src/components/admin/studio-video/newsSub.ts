/**
 * 뉴스 자막 — 녹화와 편집이 같은 것 하나 (2026-12-23 사장님: "녹화형과 뉴스자막바를 합쳐 · 단순하게 · 일관성 있게 · 모든 기능이 다 되게")
 *  디자인은 녹화 창에서 고친 것(이 PC, gsv:camBox) 그대로 — 띠 모양·색·글자·자리·로고·이름표·제목.
 *  편집기는 메인 자막을 녹화와 같은 그리기 함수(newsGfx)로 그림을 만들어 얹는다 → 미리보기·웹 내보내기·앱 굽기가 모두 같은 그림.
 *  클립 자막 한 화면마다 그림 하나(news 레이어), 로고·제목·이름표는 영상 전체에 그림 하나(news "top"). 글을 고치면 저절로 다시 그린다.
 */
import type { Asset, Layer, LibItem, Project, Settings } from "./types";
import { PART_BASE, drawNewsGfx, gPos, okGfx, partFg, type NewsGfx } from "./newsGfx";
import type { TextLook } from "./SubPresets";
import { flatten, subtitleLines, type FlatItem } from "./timeline";

export type NewsSet = {
  on: boolean;
  /** 메인 자막 띠 (BAND_SAMPLES · "" = 녹화 기본 검정 띠) */
  band: string;
  lines: 1 | 2;
  /** 영상 전체에 — 제목 자막 · 이름표 · 로고 */
  head?: boolean;
  name?: boolean;
  logo?: boolean;
  h1?: string;
  h2?: string;
  nameText?: string;
  /** 이름표 띠 ("" 처음 · "none" 없음 · 샘플 · u:내 사진 · c:색) — 없으면 녹화 창 것 (2026-12-23 [기본] 칸) */
  nameBand?: string;
  /** 글자 모양 — 메인 자막 · 이름표 (편집기 [기본]·[디자인] 칸에서 고친 것). 없으면 녹화 창 것 */
  looks?: Partial<Record<NewsPart, TextLook>>;
};
/** [기본] 칸에서 고치는 곳 — 메인 자막 · 이름표 */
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
/** 지금 글자 모양 (녹화 창과 같은 기본값 위에) — 메인자막 [기본] 칸이 보여 준다 */
export const newsLookOf = (n: NewsSet, k: NewsPart): TextLook => { const g = design(n); return { font: "Pretendard", bold: true, outlineWidth: 0, color: partFg(g, k), ...(g.looks?.[k] || {}) }; };
export const newsPxPer100 = (n: NewsSet, k: NewsPart) => Math.round(PART_BASE[k] * gPos(design(n), k).s);

/** 그려진 곳 — 화면(1920×1080) 안 x·y·w (0~1) */
type Box = { x: number; y: number; w: number };
/** 한 화면 그림 — 1920×1080 에 그린 뒤 글·띠가 있는 곳만 잘라 (2026-12-23 사장님 "반응속도가 너무 느려" — 화면 전체 PNG 를 만들던 것이 느렸다)
 *  PNG 만들기는 toBlob(화면이 멈추지 않게) */
async function png(g: NewsGfx): Promise<{ url: string; box: Box } | null> {
  try { await Promise.all([document.fonts.load("800 100px Pretendard"), document.fonts.load("700 100px Pretendard")]); } catch {}
  const W = 1920, H = 1080;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  drawNewsGfx(ctx, g, "", false, undefined, null);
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
  return { url, box: { x: (x0 + cw / 2) / W, y: (y0 + ch / 2) / H, w: cw / W } };
}
/** 이미 만든 그림 — 같은 글·모양이면 다시 그리지 않는다 (1줄↔2줄을 오가도 바로) */
const MADE = new Map<string, { asset: string; box: Box }>();
/** 그려 보니 빈 그림 (글이 없다) — 다시 그리지 않고, 맞는지 볼 때도 뺀다 */
const NONE = new Set<string>();

type Want = { id: string; key: string; gfx: NewsGfx; from: string; to: string; ts?: number; te?: number };
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

/** 지금 있어야 할 뉴스 자막 그림들 */
function wanted(p: Project): Want[] {
  const n = p.settings.news;
  if (!n?.on || p.ratio !== "16:9") return [];
  const base = design(n);
  const { items } = flatten(p);
  const out: Want[] = [];
  // 한 화면 글 나누기 — 띠 안 넓이에 맞는 길이로 (1줄 ≈ 글자 102px, 2줄 ≈ 69px)
  const st: Settings = { ...p.settings, subtitle: { ...p.settings.subtitle, size: n.lines === 2 ? 104 : 152, maxLines: n.lines, length: "long", wrap: 1 } };
  items.forEach((it: FlatItem) => {
    const lines = subtitleLines(it.clip, it.dur, st, 1920, 1080);
    lines.forEach((ln, k) => {
      const parts = ln.text.split("\n").map((x) => x.trim()).filter(Boolean);
      const two = n.lines === 2 && parts.length > 1;
      const g: NewsGfx = { ...base, off: { logo: true, head: true, name: !n.name, txt: true }, name: n.name ? n.nameText || "" : "", subMode: "text", sub: two ? parts[0] : parts.join(" "), sub2: two ? parts.slice(1).join(" ") : "", subLines: two ? 2 : 1 };
      const key = hash(JSON.stringify(g));
      out.push({ id: `news-${it.clip.id}-${k}`, key, gfx: g, from: it.clip.id, to: it.clip.id, ...(ln.s > 0.005 ? { ts: +ln.s.toFixed(3) } : {}), ...(ln.e < it.dur - 0.005 ? { te: +ln.e.toFixed(3) } : {}) });
    });
  });
  // 이름표는 메인 자막 띠에 붙어 그 그림에 함께 (띠 없이는 그려지지 않는다, 2026-12-23 "이름표가 안 먹어")
  // 로고·제목은 메인자막 칸에서 뺌 (2026-12-23 사장님 "로고 제목자막은 메인자막에 있는 거 아니야") — 텍스트·그래픽으로 넣는다
  return out;
}

/** 뉴스 자막 그림이 지금 글·디자인과 같은가 (다시 그릴 것이 없으면 true) */
export function newsUpToDate(p: Project) {
  const have = new Map((p.layers || []).filter((l) => l.news).map((l) => [l.id, l]));
  const want = wanted(p).filter((w) => !NONE.has(w.key));
  if (want.length !== have.size) return false;
  return want.every((w) => { const l = have.get(w.id); return l && l.news === w.key && l.from === w.from && l.to === w.to && (l.ts ?? 0) === (w.ts ?? 0) && l.te === w.te; });
}

/** 모자란 그림을 그려 PC(웹은 이 브라우저)에 두고, 놓을 레이어 목록을 돌려준다 */
export async function buildNews(p: Project, b: { lib: { saveImage?: (dir: string, dataUrl: string, name: string) => Promise<LibItem> }; project: { addAsset: (id: string) => Promise<Asset> } }) {
  const want = wanted(p);
  const have = new Map((p.layers || []).filter((l) => l.news).map((l) => [l.id, l]));
  const assets: Asset[] = [];
  const layers: Layer[] = [];
  const ok = (id?: string) => Boolean(id && (p.assets[id] || assets.some((a) => a.id === id)) && !p.assets[id]?.missing);
  for (const w of want) {
    const old = have.get(w.id);
    const ck = `${p.dir}|${w.key}`;
    let got = old && old.news === w.key && old.asset ? { asset: old.asset, box: { x: old.x ?? 0.5, y: old.y ?? 0.5, w: old.w ?? 1 } } : MADE.get(ck);
    if (got && !ok(got.asset)) got = undefined;
    if (!got) {
      if (!b.lib.saveImage) throw new Error("앱을 껐다 켜 주세요 (뉴스 자막 기능을 새로 연결해요)");
      if (NONE.has(w.key)) continue;
      const im = await png(w.gfx);
      if (!im) { NONE.add(w.key); continue; } // 그릴 글이 없다
      const item = await b.lib.saveImage(p.dir, im.url, `뉴스자막_${w.key}`);
      const a = p.assets[item.id] && !p.assets[item.id].missing ? p.assets[item.id] : await b.project.addAsset(item.id);
      if (!p.assets[a.id]) assets.push(a);
      got = { asset: a.id, box: im.box };
      MADE.set(ck, got);
      await new Promise((r) => setTimeout(r, 0)); // 한 장마다 쉬어 화면이 멈추지 않게
    }
    layers.push({
      id: w.id, type: "image", news: w.key, asset: got.asset, name: w.id === "news-top" ? "뉴스 제목·로고" : "뉴스 자막",
      from: w.from, to: w.to, ...(w.ts !== undefined ? { ts: w.ts } : {}), ...(w.te !== undefined ? { te: w.te } : {}),
      x: got.box.x, y: got.box.y, w: got.box.w, fit: "free", opacity: 1, track: 10, lock: true,
    } as Layer);
  }
  return { assets, layers };
}

/** 프로젝트에 놓기 — 뉴스 자막 그림은 맨 위 */
export function putNews(p: Project, r: { assets: Asset[]; layers: Layer[] }) {
  for (const a of r.assets) p.assets[a.id] = a;
  p.layers = [...(p.layers || []).filter((l) => !l.news), ...r.layers];
}

/** 이 클립 자막이 뉴스 자막인지 (일반 메인 자막을 그리지 않는다) */
export const newsOn = (p: { ratio: string; settings: Settings }) => Boolean(p.settings.news?.on && p.ratio === "16:9");
