"use client";

// 미리보기 화면 효과 (2026-12-25) — 원래 영상·사진 위에 같은 자리로 덮는 캔버스(FxView)와, 마스크 손잡이·붓·펜(FxEdit)
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Adjust } from "./types";
import { aiFxError, fxDraw, fxReady, loadPeople, type FxState } from "./aiFx";
import { drawStrokes, segOn, type ClipFx, type FxMask, type FxStroke } from "./clipFx";
import { C, FONT } from "./ui";

type Src = HTMLVideoElement | HTMLImageElement | null | undefined;
const NOTE: React.CSSProperties = { position: "absolute", left: "50%", bottom: "8%", transform: "translateX(-50%)", zIndex: 40, padding: "7px 14px", borderRadius: 8, background: "rgba(10,10,12,0.78)", color: "#fff", fontSize: 13, fontFamily: FONT, whiteSpace: "nowrap", pointerEvents: "none" };

/** get = 원래 그림·영상 요소 (이 요소는 부르는 쪽에서 숨긴다) · w = 화면에 보이는 폭 */
export function FxView({ get, fx, adj, tau, w, style, srcAlpha }: { get: () => Src; fx: ClipFx; adj?: Adjust | null; tau: number; w: number; style: React.CSSProperties; srcAlpha?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null), st = useRef<FxState>({}), now = useRef({ get, fx, adj, tau, w, srcAlpha });
  const [note, setNote] = useState("");
  const need = segOn(fx);
  useEffect(() => { now.current = { get, fx, adj, tau, w, srcAlpha }; });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!need) return;
    let on = true;
    const t = setTimeout(() => on && setNote("사람을 찾는 중"), 400);
    void loadPeople().then((s) => { if (!on) return; clearTimeout(t); setReady(Boolean(s)); setNote(s ? "" : "사람 나누기를 불러오지 못했어요"); if (!s) console.warn("[aiFx]", aiFxError); });
    return () => { on = false; clearTimeout(t); setNote(""); };
  }, [need]);
  useEffect(() => {
    let raf = 0, last = "", n = 0, cost = 0, bad = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const o = now.current, el = o.get(), c = cv.current;
      if (!el || !c || bad > 3) return;
      const vid = el instanceof HTMLVideoElement, iw = vid ? el.videoWidth : el.naturalWidth, ih = vid ? el.videoHeight : el.naturalHeight;
      if (!iw || !ih || (vid && (el.readyState < 2 || el.seeking))) return;
      const W = Math.max(64, Math.round(Math.min(iw, 1600, o.w * (window.devicePixelRatio || 1)))), H = Math.max(2, Math.round((W * ih) / iw));
      const key = `${vid ? el.currentTime : el.src}|${W}|${JSON.stringify(o.fx)}|${JSON.stringify(o.adj || 0)}|${o.tau.toFixed(3)}|${ready}`;
      if (key === last) return;
      const play = vid && !el.paused;
      try {
        const t0 = performance.now();
        const r = fxDraw(st.current, el, W, H, o.fx, o.adj, o.tau, { srcAlpha: o.srcAlpha, keepSeg: play && cost > 22 && n++ % (cost > 45 ? 3 : 2) !== 0 }); // 느린 PC 는 사람 찾기만 건너뛴다
        cost = cost * 0.8 + (performance.now() - t0) * 0.2;
        if (!r) return;
        if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
        const g = c.getContext("2d")!;
        g.globalCompositeOperation = "copy"; g.drawImage(r, 0, 0);
        last = key; bad = 0;
      } catch (e) { if (++bad > 3) { console.warn("[aiFx] 화면 효과", e); setNote("이 화면에는 효과를 그리지 못했어요"); } }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [ready]);
  void fxReady;
  return <><canvas ref={cv} data-fxview="" className="gsfx-cv" style={style} />{note && <span style={NOTE}>{note}</span>}</>;
}

/* ── 미리보기 위에서 고치기 ── 속성 칸(VideoProps)이 지금 고칠 것을 올려 두면 Player 가 그 화면 위에 띄운다 */
export type FxEditing = {
  id: string;
  /** mask 손잡이 · brush 붓(칠하기) · pen 점 찍기 · point 한 곳 누르기 */
  kind: "mask" | "brush" | "pen" | "point";
  mask?: FxMask; onMask?: (p: Partial<FxMask>, first: boolean) => void;
  strokes?: FxStroke[]; size?: number; erase?: boolean; tint?: boolean; onStrokes?: (s: FxStroke[]) => void;
  poly?: number[]; onPoly?: (p: number[], done: boolean) => void;
  onPoint?: (u: number, v: number) => void;
};
let cur: FxEditing | null = null;
const subs = new Set<() => void>();
export const setFxEdit = (e: FxEditing | null) => { cur = e; subs.forEach((f) => f()); };
export const useFxEdit = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => cur, () => null);

/** 화면이 놓인 자리 — 가운데(px)·크기(px, 배율 포함)·돌림(도)·반전 */
export type FxPlace = { id: string; cx: number; cy: number; w: number; h: number; r: number; fx?: boolean; fy?: boolean };
export function FxEdit({ place }: { place: (id: string) => FxPlace | null }) {
  const e = useFxEdit(), box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), live = useRef<FxStroke | null>(null);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const pl = e ? place(e.id) : null;
  const paint = () => {
    const c = cv.current;
    if (!c || !e || e.kind !== "brush") return;
    const g = c.getContext("2d")!, all = [...(e.strokes || []), ...(live.current ? [live.current] : [])];
    g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, c.width, c.height);
    if (e.tint === false) return;
    for (const [m, color] of [["keep", "rgba(0,214,214,0.5)"], ["erase", "rgba(255,70,70,0.45)"]] as const) {
      if (m === "erase" && !(e.tint)) continue;
      const t = document.createElement("canvas"); t.width = c.width; t.height = c.height;
      const q = t.getContext("2d")!; drawStrokes(q, all, c.width, c.height, m); q.globalCompositeOperation = "source-in"; q.fillStyle = color; q.fillRect(0, 0, t.width, t.height); g.drawImage(t, 0, 0);
    }
  };
  useEffect(paint);
  if (!e || !pl) return null;
  const uv = (ev: { clientX: number; clientY: number }): [number, number] => {
    const p = box.current!.parentElement!.getBoundingClientRect(), z = p.width / (box.current!.parentElement!.offsetWidth || p.width);
    const dx = (ev.clientX - p.left) / z - pl.cx, dy = (ev.clientY - p.top) / z - pl.cy, a = (-pl.r * Math.PI) / 180;
    let u = (dx * Math.cos(a) - dy * Math.sin(a)) / pl.w, v = (dx * Math.sin(a) + dy * Math.cos(a)) / pl.h;
    if (pl.fx) u = -u; if (pl.fy) v = -v;
    return [u + 0.5, v + 0.5];
  };
  const drag = (ev: React.PointerEvent, mv: (p: [number, number], first: boolean) => void, end?: () => void) => {
    ev.preventDefault(); ev.stopPropagation();
    let first = true;
    const f = (x: PointerEvent) => { mv(uv(x), first); first = false; };
    const up = () => { window.removeEventListener("pointermove", f); window.removeEventListener("pointerup", up); end?.(); };
    window.addEventListener("pointermove", f); window.addEventListener("pointerup", up);
  };
  const wrap: React.CSSProperties = { position: "absolute", left: pl.cx - pl.w / 2, top: pl.cy - pl.h / 2, width: pl.w, height: pl.h, transform: `rotate(${pl.r}deg) scale(${pl.fx ? -1 : 1}, ${pl.fy ? -1 : 1})`, zIndex: 60, touchAction: "none" };
  if (e.kind === "brush") {
    const d = Math.max(3, (e.size || 0.05) * pl.w);
    return (
      <div ref={box} data-layer="__fx" data-fxedit="brush" style={{ ...wrap, cursor: "none" }} onPointerLeave={() => setHover(null)} onPointerMove={(ev) => setHover(uv(ev))}
        onPointerDown={(ev) => {
          const p = uv(ev), r4 = (n: number) => +n.toFixed(4);
          live.current = { p: [r4(p[0]), r4(p[1])], s: e.size || 0.05, ...(e.erase ? { e: true } : {}) }; paint();
          drag(ev, (q) => { const L = live.current; if (!L) return; const n = L.p.length; if (Math.hypot((q[0] - L.p[n - 2]) * pl.w, (q[1] - L.p[n - 1]) * pl.h) < 2) return; L.p.push(r4(q[0]), r4(q[1])); setHover(q); paint(); },
            () => { const L = live.current; live.current = null; if (L) e.onStrokes?.([...(e.strokes || []), L]); });
        }}>
        <canvas ref={cv} width={Math.max(2, Math.round(Math.min(1600, pl.w)))} height={Math.max(2, Math.round((Math.min(1600, pl.w) * pl.h) / pl.w))} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
        {hover && <span style={{ position: "absolute", left: hover[0] * pl.w - d / 2, top: hover[1] * pl.h - d / 2, width: d, height: d, borderRadius: "50%", border: "1.5px solid #fff", boxShadow: "0 0 0 1px rgba(0,0,0,.6)", boxSizing: "border-box", pointerEvents: "none" }} />}
      </div>
    );
  }
  if (e.kind === "point") return <div ref={box} data-layer="__fx" data-fxedit="point" style={{ ...wrap, cursor: "crosshair" }} onPointerDown={(ev) => { ev.preventDefault(); ev.stopPropagation(); const p = uv(ev); e.onPoint?.(p[0], p[1]); }} />;
  if (e.kind === "pen") {
    const q = e.poly || [], pts: [number, number][] = []; for (let i = 0; i + 1 < q.length; i += 2) pts.push([q[i] * pl.w, q[i + 1] * pl.h]);
    const put = (p: number[], done = false) => e.onPoly?.(p.map((v) => +v.toFixed(4)), done);
    return (
      <div ref={box} data-layer="__fx" data-fxedit="pen" style={{ ...wrap, cursor: "crosshair" }} onPointerDown={(ev) => { ev.preventDefault(); ev.stopPropagation(); put([...q, ...uv(ev)]); }} onDoubleClick={(ev) => { ev.stopPropagation(); put(q, true); }}>
        <svg width={pl.w} height={pl.h} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}><polygon points={pts.map((p) => p.join(",")).join(" ")} fill="rgba(0,214,214,.18)" stroke={C.sel} strokeWidth="1.5" /></svg>
        {pts.map((p, i) => <span key={i} title={i ? "끌어서 옮기기" : "누르면 마침"} onPointerDown={(ev) => { if (!i && pts.length > 2) { ev.preventDefault(); ev.stopPropagation(); return put(q, true); } drag(ev, (z) => { const n = [...q]; n[i * 2] = z[0]; n[i * 2 + 1] = z[1]; put(n); }); }}
          style={{ position: "absolute", left: p[0] - 5, top: p[1] - 5, width: 10, height: 10, borderRadius: 5, background: i ? "#fff" : C.sel, border: `1.5px solid ${C.sel}`, boxSizing: "border-box", cursor: "pointer" }} />)}
      </div>
    );
  }
  const m = e.mask;
  if (!m) return null;
  const free = m.id === "split", bar = m.id === "mirror", mw = free || bar ? pl.w * 0.5 : m.w * pl.w, mh = free ? 0 : m.h * pl.h, rot = m.r || 0, up = e.onMask!;
  // 마스크 안 자리 (돌리기 전) — 가운데에서 px
  const loc = (p: [number, number]) => { const dx = (p[0] - 0.5 - m.x) * pl.w, dy = (p[1] - 0.5 - m.y) * pl.h, a = (-rot * Math.PI) / 180; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
  const h = (k: string, st: React.CSSProperties, cursor: string, mv: (p: [number, number], first: boolean) => void) => <span key={k} data-mh={k} onPointerDown={(ev) => drag(ev, mv)} style={{ position: "absolute", width: 11, height: 11, borderRadius: 3, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.45)", cursor, ...st }} />;
  const n4 = (v: number) => +v.toFixed(4);
  const move = (ev: React.PointerEvent) => { const s = uv(ev), x0 = m.x, y0 = m.y; drag(ev, (p, f) => up({ x: n4(x0 + p[0] - s[0]), y: n4(y0 + p[1] - s[1]) }, f)); };
  const corner = (p: [number, number], f: boolean) => { const q = loc(p), k = Math.max(0.05, Math.hypot(q[0], q[1]) / Math.max(4, Math.hypot(mw / 2, mh / 2))); up({ w: n4(Math.min(4, m.w * k)), h: n4(Math.min(4, m.h * k)) }, f); };
  return (
    <div ref={box} style={{ ...wrap, pointerEvents: "none" }}>
      <div data-layer="__fx" data-fxedit="mask" onPointerDown={move} title="끌어서 마스크 옮기기"
        style={{ position: "absolute", left: pl.w / 2 + m.x * pl.w - mw / 2, top: pl.h / 2 + m.y * pl.h - Math.max(8, mh) / 2, width: mw, height: Math.max(8, mh), transform: `rotate(${rot}deg)`, pointerEvents: "auto", cursor: "move", touchAction: "none", boxSizing: "border-box", border: free || bar ? undefined : `1.5px ${m.id === "rect" ? "solid" : "dashed"} ${C.sel}`, ...(m.id === "circle" ? { borderStyle: "solid", borderRadius: "50%" } : {}) }}>
        {free && <span style={{ position: "absolute", left: 0, right: 0, top: 3, height: 2, background: C.sel }} />}
        {bar && <><span style={{ position: "absolute", left: 0, right: 0, top: 0, height: 2, background: C.sel }} /><span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2, background: C.sel }} /></>}
        {!free && !bar && [["nw", 0, 0], ["ne", 1, 0], ["sw", 0, 1], ["se", 1, 1]].map(([k, x, y]) => h(String(k), { left: `calc(${Number(x) * 100}% - 5px)`, top: `calc(${Number(y) * 100}% - 5px)` }, k === "nw" || k === "se" ? "nwse-resize" : "nesw-resize", corner))}
        {!free && !bar && [0, 1].map((x) => h("x" + x, { left: `calc(${x * 100}% - 4px)`, top: "calc(50% - 9px)", width: 7, height: 18 }, "ew-resize", (p, f) => up({ w: n4(Math.max(0.01, Math.min(4, (Math.abs(loc(p)[0]) * 2) / pl.w))) }, f)))}
        {!free && [0, 1].map((y) => h("y" + y, { top: `calc(${y * 100}% - 4px)`, left: "calc(50% - 9px)", width: 18, height: 7 }, "ns-resize", (p, f) => up({ h: n4(Math.max(0.01, Math.min(4, (Math.abs(loc(p)[1]) * 2) / pl.h))) }, f)))}
        {h("rot", { left: "calc(50% - 6px)", top: "calc(100% + 16px)", width: 12, height: 12, borderRadius: 6 }, "grab", (p, f) => { const dx = (p[0] - 0.5 - m.x) * pl.w, dy = (p[1] - 0.5 - m.y) * pl.h; up({ r: Math.round((Math.atan2(dy, dx) * 180) / Math.PI - 90) }, f); })}
      </div>
    </div>
  );
}
