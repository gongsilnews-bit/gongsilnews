"use client";

// 텍스트 말풍선 (2026-12-25 사장님 "그래픽으로 바뀌는 것이 아니라 그냥 텍스트로 남아있는 거야 · 말풍선은 말 그대로 텍스트를 변형한 거야")
//  글자는 그대로 텍스트·캡션이고, 뒤에 우리 그래픽 디자인(부동산 분류 그대로)이 글자 없이 깔린다. 글자 크기·줄 수에 맞춰 다시 그려서 찌그러지지 않는다.
//  그리는 곳은 drawBubble 하나 — 미리보기(BubbleBack) · 웹 내보내기(webExport drawLines) · 앱 완성 영상(bakeBubbles)이 같은 그림
import { DRAG_TIP, PlusDot, addDrag } from "./dragAdd";
import React, { useEffect, useRef, useState } from "react";
import { fontCss, fontWeight } from "@/lib/studio-video/fonts";
import type { Asset, Layer, Project, VideoBridge } from "./types";
import { animOf, effLeading, effSpacing, flatten, subAnimOf, subStyleLine, subWordOf, subtitleLines } from "./timeline";
import { CATS, PLATE_STYLES, drawPlate, keyOf, stickerFonts, stickerThumb, type Plate, type Sticker } from "./Stickers";
import { newsOn, newsPlain } from "./newsSub";
import { drawBand, lightBand } from "./newsGfx";
import { C, FONT } from "./ui";

type G = CanvasRenderingContext2D;
/* 말풍선 이름 = "모양|아이콘|색" — 우리 그래픽(Stickers CATS)의 부동산 디자인 그대로, 글자만 빼고 그린다 */
export const bubbleId = (s: Sticker) => `${s.style}|${s.icon || ""}|${s.color || ""}`;
const specOf = (id: string): Sticker => { const [style, icon, color] = id.split("|"); return { text: "", style: style as Sticker["style"], ...(icon ? { icon } : {}), ...(color ? { color } : {}) }; };
/* 뉴스 띠 — "band:s:red" (newsGfx 띠 그대로, 글자 뒤에. 2026-12-25 사장님 "우리 뉴스 자막") */
export const bandOf = (id?: string) => (id?.startsWith("band:") ? id.slice(5) : undefined);
const bandPad = (e: number) => ({ l: e * 0.5, t: e * 0.16, r: e * 0.95, b: e * 0.16 });
type Fit = Plate & { /** 글자 크기 e 일 때 그림 배율 */ k: number };
const fits = new Map<string, Fit | null>();
function fitOf(id: string, w: number, h: number, e: number): Fit | null {
  const W = Math.round((w / e) * 20) / 20, H = Math.max(1, Math.round((h / e - 0.25) * 20) / 20), key = `${id}~${W}~${H}`;
  let f = fits.get(key);
  if (f === undefined) {
    let p: Plate | null = null;
    try { p = drawPlate(specOf(id), W, H); } catch {}
    f = p ? { ...p, k: 1 / p.fs } : null;
    if (fits.size > 120) fits.clear();
    fits.set(key, f);
  }
  return f;
}
/** 글자 네모 밖으로 나가는 넓이 (px) */
function padOf(id: string, w: number, h: number, e: number) {
  if (bandOf(id) !== undefined) return bandPad(e);
  const f = fitOf(id, w, h, e);
  if (!f) return { l: 0, t: 0, r: 0, b: 0 };
  const k = f.k * e;
  return { l: f.x * k - w / 2, t: f.y * k - h / 2, r: (f.cv.width - f.x) * k - w / 2, b: (f.cv.height - f.y) * k - h / 2 };
}

/** 글자 네모(x, y, w, h) 뒤에 말풍선 그리기 — e = 글자 크기(px) */
export function drawBubble(g: G, id: string, x: number, y: number, w: number, h: number, e: number) {
  const bd = bandOf(id);
  if (bd !== undefined) { const d = bandPad(e); drawBand(g, bd || "s:dark", x - d.l, y - d.t, w + d.l + d.r, h + d.t + d.b, false, true); return; }
  const f = id && w > 0 && h > 0 ? fitOf(id, w, h, e) : null;
  if (!f) return;
  const k = f.k * e;
  g.save(); g.imageSmoothingQuality = "high";
  g.drawImage(f.cv, x + w / 2 - f.x * k, y + h / 2 - f.y * k, f.cv.width * k, f.cv.height * k);
  g.restore();
}

/** 미리보기 — 글자 칸(부모, position: relative) 크기를 재서 뒤에 그린다 */
export function BubbleBack({ id, em }: { id: string; em: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const last = useRef("");
  const paint = useRef<() => void>(() => {});
  paint.current = () => {
    const cv = ref.current, box = cv?.parentElement as HTMLElement | null;
    if (!cv || !box) return;
    const w = box.offsetWidth, h = box.offsetHeight, k = `${id}|${w}|${h}|${em.toFixed(2)}`;
    if (!w || !h || last.current === k) return;
    last.current = k;
    const p = padOf(id, w, h, em), q = Math.min(3, Math.max(1, window.devicePixelRatio || 1) * 1.25), W = w + p.l + p.r, H = h + p.t + p.b;
    cv.width = Math.max(1, Math.round(W * q)); cv.height = Math.max(1, Math.round(H * q));
    Object.assign(cv.style, { left: `${-p.l}px`, top: `${-p.t}px`, width: `${W}px`, height: `${H}px` });
    const g = cv.getContext("2d")!;
    g.scale(cv.width / W, cv.height / H);
    drawBubble(g, id, p.l, p.t, w, h, em);
  };
  useEffect(() => { paint.current(); });
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const ro = new ResizeObserver(() => paint.current());
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return <canvas ref={ref} aria-hidden data-bubble={id} style={{ position: "absolute", zIndex: -1, pointerEvents: "none", maxWidth: "none" }} />;
}

/* ── 고를 때 글자 모양 — 그 디자인의 글꼴·글자색·테두리로 바꾼다 (그 뒤 [기본]에서 마음대로). [없음]이면 원래 모양으로 ── */
const KEYS = ["font", "color", "outline", "outlineWidth", "outline2Width", "box", "shadow", "glow", "gradTo"] as const;
export type BubbleWas = { font?: string; color?: string; outline?: string; outlineWidth?: number; outline2Width?: number; box?: boolean; shadow?: number; glow?: string; gradTo?: string };
const isHex = (c: string) => /^#[0-9a-f]{6}$/i.test(c);
/** 화면 글자 이름으로 — 캡션은 layerToLook 을 거친다. ow = 두께를 안 정했을 때 값 (글자 4 · 자막 3) */
export function bubblePatch(l: Partial<Layer>, id: string, ow: number): Partial<Layer> {
  const def: BubbleWas = { font: "Pretendard", color: "#FFFFFF", outline: "#000000", outlineWidth: ow, outline2Width: 0, box: false, shadow: 0, glow: "", gradTo: "" };
  if (!id) return { ...(l.bubble ? { ...def, ...(l.bubbleWas || {}) } : {}), bubble: "", bubbleWas: undefined };
  const was = l.bubble && l.bubbleWas ? l.bubbleWas : (Object.fromEntries(KEYS.map((k) => [k, l[k] ?? def[k]])) as BubbleWas);
  if (bandOf(id) !== undefined) return { bubble: id, bubbleWas: was, ...def, outlineWidth: 0, font: "Pretendard", color: lightBand(bandOf(id)) ? "#111111" : "#FFFFFF" };
  const f = fitOf(id, 300, 125, 100), neon = id.startsWith("neon");
  // 옅은 그림자 테두리는 빼고, 흰·짙은 테두리만 (화면 세로 1080 기준 두께)
  const line = f && isHex(f.line) && !neon ? { outline: f.line.toUpperCase(), outlineWidth: Math.max(2, Math.round((f.lw / 2) * (86 / f.fs))) } : { outlineWidth: 0 };
  return { bubble: id, bubbleWas: was, ...def, ...line, font: f?.font || "Black Han Sans", color: f && isHex(f.color) ? f.color.toUpperCase() : "#111111", glow: neon ? id.split("|")[2] || "#FF3EA5" : "" };
}

/* ── 속성 [텍스트 › 말풍선] — 분류는 모두 펼쳐 놓고, 칸은 크게 (2026-12-25 사장님 "다 펼쳐보이도록 · 작게 말고 지금 그래픽처럼 가독성 있게") ── */
type Pick = { id: string; s: Sticker };
/** 분류는 우리 그래픽 그대로 (강조·가격·위치·생활·집 장점 …) — 같은 디자인은 분류마다 하나만 */
const GROUPS = ["hot", "price", "place", "home", "biz", "opt", "size", "state", "call", "point", "fx", "comic"].flatMap((g) => {
  const c = CATS.find((x) => x.id === g);
  const items = (c?.items || []).filter((s) => PLATE_STYLES.has(s.style)).map((s): Pick => ({ id: bubbleId(s), s })).filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
  return c && items.length ? [{ id: g, label: c.label, items }] : [];
});
export { GROUPS as BUBBLE_GROUPS }; // 번호표(codesCatalog)
/** 아직 내 글을 안 쓴 글자인가 (처음 글이거나 말풍선 견본 글) — 이때만 고른 말풍선의 글씨로 바꾼다 */
const SAMPLES = new Set(["", "글자를 써 주세요", ...GROUPS.flatMap((g) => g.items.map((x) => x.s.text.trim()))]);
export const isSampleText = (t?: string) => SAMPLES.has((t || "").trim());
let lastGroup = "";
export function BubbleGrid({ value, onPick, top, onSave, add }: { /** 왼쪽 [텍스트 추가 › 말풍선] — 고르면 새로 넣는다 (없음·아래 단추 없이) */ add?: boolean; value?: string; onPick: (id: string, /** 그 디자인의 견본 글 */ sample: string) => void; /** 캡션 [모든 주요 캡션에 적용] */ top?: React.ReactNode; onSave?: () => void }) {
  const [grp, setGrp] = useState(lastGroup);
  const [img, setImg] = useState<Record<string, string>>({});
  const shown = GROUPS.filter((g) => !grp || g.id === grp);
  useEffect(() => {
    let live = true;
    void (async () => {
      await stickerFonts();
      let add: Record<string, string> = {}, t0 = performance.now();
      for (const x of shown.flatMap((g) => g.items)) {
        if (!live) return;
        const k = keyOf(x.s);
        try { add[k] = await stickerThumb(x.s); } catch { continue; }
        if (performance.now() - t0 > 30) { const a = add; setImg((v) => ({ ...v, ...a })); add = {}; await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
      }
      if (live) setImg((v) => ({ ...v, ...add }));
    })();
    return () => { live = false; };
  }, [grp]); // eslint-disable-line react-hooks/exhaustive-deps
  const chip = (on: boolean): React.CSSProperties => ({ height: 28, padding: "0 12px", borderRadius: 14, border: 0, background: on ? "#4a4a52" : "#2a2a2e", color: on ? "#fff" : C.sub, fontSize: 12.5, fontWeight: 600, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });
  const card = (on: boolean): React.CSSProperties => ({ height: 92, padding: 4, borderRadius: 8, border: `2px solid ${on ? C.sel : "transparent"}`, boxSizing: "border-box", background: "#2c303a", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" });
  const foot: React.CSSProperties = { height: 30, padding: "0 14px", border: 0, borderRadius: 6, background: "#2f2f34", color: C.text, fontSize: 12.5, fontWeight: 600, fontFamily: FONT, cursor: "pointer" };
  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: add ? 12 : "8px 16px 16px" }}>
        {top}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
          {[{ id: "", label: "모두" }, ...GROUPS].map((x) => <button key={x.id} type="button" onClick={() => { lastGroup = x.id; setGrp(x.id); }} style={chip(grp === x.id)}>{x.label}</button>)}
        </div>
        {shown.map((g, gi) => (
          <div key={g.id} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: C.sub, margin: "0 0 7px" }}>{g.label}</div>
            <div style={{ display: "grid", gridTemplateColumns: add ? "repeat(auto-fill, minmax(130px, 1fr))" : "1fr 1fr", gap: 8 }}>
              {!gi && !add && <button type="button" title="없음" data-bub="" onClick={() => onPick("", "")} style={card(!value)}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg>
              </button>}
              {g.items.map((x) => (
                <button key={x.id} type="button" title={add ? `${x.s.text} — ${DRAG_TIP}` : `${x.s.text} 모양`} data-bub={x.id} className={add ? "drag-tile" : undefined} {...(add ? addDrag("말풍선", () => onPick(x.id, x.s.text)) : { onClick: () => onPick(x.id, x.s.text) })} style={{ ...card(value === x.id), position: "relative", ...(add ? { cursor: "grab" } : {}) }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {img[keyOf(x.s)] ? <img src={img[keyOf(x.s)]} alt={x.s.text} draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <span style={{ fontSize: 12 }}>{x.s.text}</span>}
                  {add && <PlusDot onAdd={() => onPick(x.id, x.s.text)} />}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!add && <div style={{ flexShrink: 0, display: "flex", justifyContent: "space-between", gap: 8, padding: "9px 16px", borderTop: `1px solid ${C.line}` }}>
        <button type="button" onClick={onSave} style={foot}>사전 설정으로 저장</button>
        <button type="button" disabled={!value} onClick={() => onPick("", "")} style={{ ...foot, opacity: value ? 1 : 0.45, cursor: value ? "pointer" : "default" }}>초기화</button>
      </div>}
    </div>
  );
}

/* ── 앱 완성 영상 — 글자는 자막 엔진이 그리므로, 굽기 직전 사본에 말풍선 그림(투명 PNG)을 글자 바로 뒤에 끼운다 ──
 *  그림은 글자 가운데를 중심으로 좌우·위아래 같은 크기로 만들어 돌림·커짐 움직임이 글자와 같은 점에서 돈다. 나온 것은 bakeAnim 이 사진처럼 움직인다 */
const SIZE: Record<string, [number, number]> = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "4:3": [1440, 1080] };
const cased = (t: string, c?: string) => (c === "upper" ? t.toUpperCase() : c === "lower" ? t.toLowerCase() : c === "title" ? t.replace(/\b[a-z]/g, (x) => x.toUpperCase()) : t);
let meter: G | null = null;
function measure(lines: string[], px: number, s: { font?: string; bold?: boolean; textCase?: string; spacing?: number }) {
  meter = meter || document.createElement("canvas").getContext("2d")!;
  meter.font = `${fontWeight(s.font, s.bold !== false)} ${px}px ${fontCss(s.font)}`;
  const sp = effSpacing(s as Parameters<typeof effSpacing>[0]) * px;
  return Math.max(...lines.map((t) => { const x = cased(t, s.textCase); return meter!.measureText(x).width + sp * [...x].length; }));
}
export const hasBubbles = (p: Project) => (p.layers || []).some((l) => l.bubble) || Boolean(p.settings.subtitle.bubble) || p.scenes.some((s) => s.clips.some((c) => c.subStyle?.bubble || Object.values(c.lineStyle || {}).some((x) => x?.bubble)));
export async function bakeBubbles(p0: Project, b: VideoBridge): Promise<Project> {
  if (!b.animFrames || !hasBubbles(p0)) return p0;
  const [W, H] = SIZE[p0.ratio] || SIZE["16:9"], S = Math.min(W, H);
  const p: Project = structuredClone(p0);
  const fonts = new Set<string>();
  for (const l of p.layers || []) if (l.bubble) fonts.add(l.font || "");
  fonts.add(p.settings.subtitle.font || "");
  for (const s of p.scenes) for (const c of s.clips) if (c.subStyle?.font) fonts.add(c.subStyle.font);
  await stickerFonts();
  await Promise.all([...fonts].map((f) => document.fonts?.load?.(`${fontWeight(f)} 40px ${fontCss(f)}`, "가나다ABC123").catch(() => [])));
  /** 그림 한 장 → 자료(사본에만) */
  const make = async (key: string, id: string, w: number, h: number, e: number): Promise<{ asset: string; w: number } | null> => {
    if (bandOf(id) === undefined && !fitOf(id, w, h, e)) return null;
    const d = padOf(id, w, h, e), hw = Math.ceil(w / 2 + Math.max(d.l, d.r)), hh = Math.ceil(h / 2 + Math.max(d.t, d.b));
    const cv = document.createElement("canvas");
    cv.width = hw * 2; cv.height = hh * 2;
    drawBubble(cv.getContext("2d")!, id, hw - w / 2, hh - h / 2, w, h, e);
    const url = cv.toDataURL("image/png"), k = `bubble_${key}`.replace(/[^A-Za-z0-9_-]/g, "");
    const dir = await b.animFrames!(p.dir, k, 0, [url]);
    if (!dir) return null;
    p.assets[k] = { id: k, path: `${dir.replace(/[\\/]+$/, "")}/00000.png`, url, kind: "image", name: "말풍선", duration: 0, width: cv.width, height: cv.height } as Asset;
    return { asset: k, w: cv.width / W };
  };
  const out: Layer[] = [];
  for (const l of p.layers || []) {
    if (l.type === "text" && l.bubble && !l.off && String(l.text || "").trim()) {
      const e = S * 0.08 * ((l.size || 100) / 100), lines = String(l.text).trim().split(/\r?\n/), w = measure(lines, e, l), h = e * 1.25 * lines.length;
      const m = await make(l.id, l.bubble, w, h, e);
      if (m) {
        const free = typeof l.x === "number" && typeof l.y === "number", pos = l.pos || "top";
        const cx = free ? (l.x as number) * W : l.align === "left" ? W * 0.05 + w / 2 : l.align === "right" ? W * 0.95 - w / 2 : W / 2;
        const cy = free ? (l.y as number) * H : pos === "top" ? H * 0.06 + h / 2 : pos === "middle" ? H / 2 : H - H * 0.07 - h / 2;
        const an = animOf(p0, l);
        out.push({ id: `${l.id}_bub`, type: "image", from: l.from, to: l.to, ts: l.ts, te: l.te, w0: l.w0, w1: l.w1, track: l.track, asset: m.asset, name: "말풍선", x: cx / W, y: cy / H, w: m.w, rot: l.rot, opacity: l.opacity, anim: an || undefined, kf: l.kf, bub: true } as Layer);
      }
    }
    out.push(l);
  }
  for (const it of flatten(p0).items) {
    const c = it.clip;
    if (newsOn(p0) && !newsPlain(p0, c.id)) continue; // 뉴스 자막은 그림이 따로 있다
    const lines = subtitleLines(c, it.dur, p0.settings, W, H);
    for (let i = 0; i < lines.length; i++) {
      const st = subStyleLine(p0.settings, c, i);
      if (!st.bubble || lines[i].cut) continue;
      const e = S * 0.062 * ((st.size || 100) / 100), parts = lines[i].text.split("\n"), w = measure(parts, e, st), h = e * effLeading(st) * parts.length;
      const m = await make(`${c.id}_${i}`, st.bubble, w, h, e);
      if (!m) continue;
      const free = typeof st.x === "number" && typeof st.y === "number", half = (W * 0.88 * Math.max(0.3, Math.min(1, st.wrap ?? 1))) / 2, x0 = free ? (st.x as number) * W : W / 2;
      const cx = st.align === "left" ? x0 - half + w / 2 : st.align === "right" ? x0 + half - w / 2 : x0, q = st.position;
      const cy = free ? (st.y as number) * H : q === "top" ? H * 0.08 + h / 2 : q === "middle-high" ? H * 0.24 + h / 2 : q === "middle" ? H / 2 : H - H * (q === "middle-low" ? 0.24 : 0.07) - h / 2;
      const an = subAnimOf(p0, c, i), byLine = subWordOf(p0, c, i)?.show === "line";
      // news = 메인 자막 자리 (늘 맨 위 · 화면 밖까지) — 메인 자막 글자는 그 위에 그려진다
      out.push({ id: `${c.id}_${i}_bub`, type: "image", from: c.id, to: c.id, ts: lines[i].s, te: lines[i].e, asset: m.asset, name: "말풍선", x: cx / W, y: cy / H, w: m.w, rot: st.rot, opacity: 1, news: "bubble", bub: true, anim: an ? (byLine ? { ...an, in: undefined } : an) : undefined, kf: c.subKf?.map((k) => ({ ...k, t: k.t - lines[i].s })) } as Layer);
    }
  }
  p.layers = out;
  return p;
}
