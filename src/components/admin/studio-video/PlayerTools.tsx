"use client";

// 타임라인 편집 플레이어 ≡ 메뉴 — 색상 오실로스코프 · 가이드 및 눈금자 · 스틸 프레임 내보내기 (2026-12-25 사장님 "캡컷과 같이 해줘")
import React, { useEffect, useRef, useState } from "react";
import { LockMark } from "../appOnly";
import { Btn, C, FONT, Icon, Modal, Toggle } from "./ui";

/* ── 보기 설정 (이 PC 에 기억) ── */
export type PvView = { scope: boolean; ruler: boolean; guide: boolean; lock: boolean; /** 화면 0~1 */ gx: number[]; gy: number[] };
const KEY = "studioVideo.pvView.v1";
const DEF: PvView = { scope: false, ruler: false, guide: false, lock: false, gx: [], gy: [] };
export const loadPvView = (): PvView => { try { return { ...DEF, ...(JSON.parse(localStorage.getItem(KEY) || "null") || {}) }; } catch { return DEF; } };
export const savePvView = (v: PvView) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

/* ── ≡ 메뉴 ── */
export function PlayerMenu({ x, y, view, onView, onStill, onClose }: { /** 오른쪽 위 자리 */ x: number; y: number; view: PvView; onView: (p: Partial<PvView>) => void; onStill: () => void; onClose: () => void }) {
  const [sub, setSub] = useState<"" | "scope" | "guide">("");
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);
  const W = 190, left = Math.max(8, x - W);
  const box: React.CSSProperties = { position: "absolute", width: W, padding: 5, borderRadius: 8, background: "#303035", boxShadow: "0 8px 24px rgba(0,0,0,.5)", color: "#eee", fontFamily: FONT };
  const row = (label: React.ReactNode, o: { on?: boolean; check?: boolean; dot?: boolean; more?: "scope" | "guide"; off?: boolean; run?: () => void; k: string }) => (
    <button key={o.k} type="button" data-pvm={o.k} disabled={o.off} onMouseEnter={(e) => { e.currentTarget.style.background = "#45454c"; if (o.more !== undefined) setSub(o.more); else if (!o.check) setSub(""); }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
      onClick={() => { if (o.run) return o.run(); if (o.more) setSub(o.more); }}
      style={{ width: "100%", height: 30, padding: "0 8px", border: 0, borderRadius: 5, background: "transparent", color: o.off ? "#777" : "#eee", fontSize: 12.5, fontFamily: FONT, textAlign: "left", cursor: o.off ? "default" : "pointer", display: "flex", alignItems: "center", gap: 7 }}>
      {o.check && <span style={{ width: 14, display: "flex", color: C.sel }}>{o.on && <Icon name="check" size={14} stroke={2.6} />}</span>}
      <span>{label}</span>
      {o.dot && <span style={{ width: 6, height: 6, borderRadius: 3, background: C.sel }} />}
      {o.more && <span style={{ marginLeft: "auto", display: "flex" }}><Icon name="chevron" size={12} /></span>}
    </button>
  );
  const pick = (p: Partial<PvView>) => { onView(p); onClose(); };
  const none = !view.gx.length && !view.gy.length, cross = view.guide && !none;
  // 누르면 바로 한가운데 열십자, 다시 누르면 끈다 (2026-12-25 사장님 "가이드 클릭하면 열십자 모양으로")
  const toggleGuide = () => pick(cross ? { guide: false } : { guide: true, gx: [0.5], gy: [0.5] });
  const subLeft = left + W + 4 + 170 > window.innerWidth ? left - 174 : left + W + 4;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 130 }} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }} onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
      <div style={{ ...box, left, top: y }}>
        {row(<>색상 오실로스코프<LockMark k="scope" size={11} /></>, { k: "scope", more: "scope", dot: view.scope, run: () => pick({ scope: !view.scope }) })}
        {row("가이드 및 눈금자", { k: "guide", more: "guide", dot: cross || view.ruler, run: toggleGuide })}
        {row("스틸 프레임 내보내기", { k: "still", run: () => { onClose(); onStill(); } })}
      </div>
      {sub === "scope" && <div style={{ ...box, width: 170, left: subLeft, top: y }}>
        {row("표시", { k: "scope-on", check: true, on: view.scope, run: () => pick({ scope: true }) })}
        {row("숨기기", { k: "scope-off", check: true, on: !view.scope, run: () => pick({ scope: false }) })}
      </div>}
      {sub === "guide" && <div style={{ ...box, width: 170, left: subLeft, top: y + 30 }}>
        {row("눈금자", { k: "ruler", check: true, on: view.ruler, run: () => pick({ ruler: !view.ruler }) })}
        {row("가이드", { k: "guides", check: true, on: cross, run: toggleGuide })}
        {row("가이드 잠그기", { k: "lock", check: true, on: view.lock, run: () => pick({ lock: !view.lock }) })}
        {row("가이드 모두 지우기", { k: "clear", check: true, off: none, run: () => pick({ gx: [], gy: [] }) })}
      </div>}
    </div>
  );
}

/* ── 가이드 선 · 눈금자 — 눈금자에서 끌어내면 새 선, 화면 밖으로 끌면 지워진다. 영상에는 안 들어간다 ── */
export const RULER_W = 18;
function Ruler({ dir, len, px }: { dir: "x" | "y"; /** 화면에 보이는 길이 */ len: number; /** 영상 픽셀 */ px: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const d = window.devicePixelRatio || 1, hor = dir === "x";
    c.width = Math.round((hor ? len : RULER_W) * d); c.height = Math.round((hor ? RULER_W : len) * d);
    const g = c.getContext("2d")!;
    g.scale(d, d);
    const step = [50, 100, 200, 250, 500].find((s) => (s / px) * len >= 38) || 500;
    g.strokeStyle = "#77777f"; g.fillStyle = "#a5a5ad"; g.font = "9px sans-serif"; g.lineWidth = 1;
    g.beginPath();
    for (let v = 0; v <= px; v += step / 5) {
      const p = Math.round((v / px) * len) + 0.5, big = Math.round(v) % step === 0, h = big ? 9 : 4;
      if (hor) { g.moveTo(p, RULER_W); g.lineTo(p, RULER_W - h); } else { g.moveTo(RULER_W, p); g.lineTo(RULER_W - h, p); }
      if (!big || (v / px) * len > len - 20) continue;
      if (hor) g.fillText(String(Math.round(v)), p + 2, 9); else { g.save(); g.translate(8, p + 2); g.rotate(Math.PI / 2); g.fillText(String(Math.round(v)), 0, 0); g.restore(); }
    }
    g.stroke();
  }, [dir, len, px]);
  return <canvas ref={ref} style={{ display: "block", width: dir === "x" ? len : RULER_W, height: dir === "x" ? RULER_W : len }} />;
}
export function PvGuides({ view, onView, w, h, W, H }: { view: PvView; onView: (p: Partial<PvView>) => void; w: number; h: number; W: number; H: number }) {
  const box = useRef<HTMLDivElement>(null);
  /** 끄는 중 — i = 몇 번째 선 (-1 새 선) */
  const [drag, setDrag] = useState<{ a: "gx" | "gy"; i: number; v: number } | null>(null);
  const start = (e: React.PointerEvent, a: "gx" | "gy", i: number) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const at = (ev: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(), v = a === "gx" ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height; return Math.abs(v - 0.5) < 0.008 ? 0.5 : v; }; // 한가운데는 살짝 붙는다
    let v = at(e);
    setDrag({ a, i, v });
    const mv = (ev: PointerEvent) => { v = at(ev); setDrag({ a, i, v }); };
    const up = () => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up);
      setDrag(null);
      const list = view[a].filter((_, k) => k !== i);
      onView({ [a]: v < 0 || v > 1 ? list : [...list, +v.toFixed(4)], guide: true });
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const line = (a: "gx" | "gy", v: number, i: number, moving = false) => {
    const X = a === "gx";
    return (
      <React.Fragment key={`${a}${i}${moving}`}>
        <div data-guide={`${a}:${v.toFixed(3)}`} style={{ position: "absolute", pointerEvents: "none", background: "#19c3d6", ...(X ? { left: v * w - 0.5, top: 0, width: 1, height: h } : { top: v * h - 0.5, left: -3000, width: 6000 + w, height: 1 }) }} />
        {!moving && !view.lock && <div onPointerDown={(e) => start(e, a, i)} title="끌어서 옮기기 · 화면 밖으로 끌면 지워져요" style={{ position: "absolute", pointerEvents: "auto", ...(X ? { left: v * w - 3, top: 0, width: 6, height: h, cursor: "ew-resize" } : { top: v * h - 3, left: 0, width: w, height: 6, cursor: "ns-resize" }) }} />}
        {moving && v >= 0 && v <= 1 && <div style={{ position: "absolute", ...(X ? { left: v * w + 6, top: 6 } : { left: 6, top: v * h + 6 }), padding: "2px 6px", borderRadius: 4, background: "#000c", color: "#fff", fontSize: 11, fontFamily: FONT }}>{Math.round(v * (X ? W : H))}</div>}
      </React.Fragment>
    );
  };
  return (
    <div ref={box} style={{ position: "absolute", inset: 0, zIndex: 6, pointerEvents: "none" }}>
      {view.ruler && <>
        <div data-ruler-x="" onPointerDown={(e) => start(e, "gy", -1)} title="아래로 끌면 가로 가이드" style={{ position: "absolute", left: 0, top: -RULER_W, height: RULER_W, background: "#242428", pointerEvents: "auto", cursor: "ns-resize" }}><Ruler dir="x" len={w} px={W} /></div>
        <div data-ruler-y="" onPointerDown={(e) => start(e, "gx", -1)} title="오른쪽으로 끌면 세로 가이드" style={{ position: "absolute", left: -RULER_W, top: 0, width: RULER_W, background: "#242428", pointerEvents: "auto", cursor: "ew-resize" }}><Ruler dir="y" len={h} px={H} /></div>
        <div style={{ position: "absolute", left: -RULER_W, top: -RULER_W, width: RULER_W, height: RULER_W, background: "#242428" }} />
      </>}
      {view.guide && (["gx", "gy"] as const).flatMap((a) => view[a].map((v, i) => (drag?.a === a && drag.i === i ? null : line(a, v, i))))}
      {drag && line(drag.a, drag.v, 999, true)}
    </div>
  );
}

/* ── 색상 오실로스코프 — RGB 퍼레이드 · 파형 · 벡터스코프. 앱이 플레이어 화면을 찍어 그 색을 센다 ── */
export type Shot = { data: Uint8Array; w: number; h: number };
const PW = 480, PH = 200, VS = 200, TOP = 10;
function paintScopes(s: Shot, skip: (x: number, y: number) => boolean, cv: (HTMLCanvasElement | null)[]) {
  const [a, b, c] = cv;
  if (!a || !b || !c) return;
  const { data, w, h } = s, H1 = PH - TOP - 6;
  const par = new Uint16Array(PW * PH * 3), wav = new Uint16Array(PW * PH * 3), vec = new Float32Array(VS * VS * 4);
  const third = PW / 3, R = VS / 2 - 6;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (skip(x, y)) continue;
    const i = (y * w + x) * 4, B = data[i], G = data[i + 1], Rr = data[i + 2], rgb = [Rr, G, B], fx = x / w;
    for (let k = 0; k < 3; k++) {
      const yy = TOP + Math.round((1 - rgb[k] / 255) * H1);
      par[(yy * PW + Math.floor(k * third + fx * (third - 3)) + 1) * 3 + k]++;
      wav[(yy * PW + Math.floor(fx * PW)) * 3 + k]++;
    }
    const cb = (-0.1146 * Rr - 0.3854 * G + 0.5 * B) / 127.5, cr = (0.5 * Rr - 0.4542 * G - 0.0458 * B) / 127.5;
    const vi = (Math.round(VS / 2 - cr * R) * VS + Math.round(VS / 2 + cb * R)) * 4;
    vec[vi] += Rr; vec[vi + 1] += G; vec[vi + 2] += B; vec[vi + 3]++;
  }
  const glow = (n: number, f: number) => (n ? Math.min(255, 22 + 200 * Math.min(1, n / f) ** 0.75) : 0);
  const grid = (g: CanvasRenderingContext2D) => {
    g.strokeStyle = "rgba(255,255,255,.28)"; g.fillStyle = "rgba(255,255,255,.5)"; g.font = "10px sans-serif"; g.setLineDash([1, 2]); g.beginPath();
    for (const [t, v] of [[0, "1023"], [0.5, "512"], [1, "0"]] as const) { const yy = TOP + Math.round(t * H1) + 0.5; g.moveTo(0, yy); g.lineTo(PW, yy); g.fillText(v, 1, yy + (t === 1 ? -2 : t ? -2 : 8)); }
    g.stroke(); g.setLineDash([]);
  };
  const put = (el: HTMLCanvasElement, src: Uint16Array, f: number, soft: number) => {
    const g = el.getContext("2d")!, im = g.createImageData(PW, PH);
    for (let i = 0; i < PW * PH; i++) { const v = [glow(src[i * 3], f), glow(src[i * 3 + 1], f), glow(src[i * 3 + 2], f)], top = Math.max(...v) * soft; for (let k = 0; k < 3; k++) im.data[i * 4 + k] = Math.max(v[k], top); im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); grid(g);
  };
  const per = Math.max(2, h / 16); // 한 칸에 이만큼 모이면 가장 밝게
  put(a, par, per * 2, 0.32); put(b, wav, per, 0.2);
  const g = c.getContext("2d")!, im = g.createImageData(VS, VS);
  for (let i = 0; i < VS * VS; i++) {
    const n = vec[i * 4 + 3];
    if (n) { const m = Math.max(vec[i * 4], vec[i * 4 + 1], vec[i * 4 + 2], 1), v = Math.min(255, 90 + 60 * Math.log1p(n)); for (let k = 0; k < 3; k++) im.data[i * 4 + k] = (vec[i * 4 + k] / m) * v; }
    im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const m = VS / 2;
  g.strokeStyle = "rgba(255,255,255,.3)"; g.fillStyle = "rgba(255,255,255,.55)"; g.font = "9px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.beginPath(); g.arc(m, m, R + 2, 0, 7); g.moveTo(m, m - R); g.lineTo(m, m + R); g.moveTo(m - R, m); g.lineTo(m + R, m); g.stroke();
  for (const [n, r1, g1, b1] of [["R", 1, 0, 0], ["Y", 1, 1, 0], ["G", 0, 1, 0], ["C", 0, 1, 1], ["B", 0, 0, 1], ["M", 1, 0, 1]] as const) { // 75% 기준 색 자리
    const X = m + 0.75 * 2 * (-0.1146 * r1 - 0.3854 * g1 + 0.5 * b1) * R, Y = m - 0.75 * 2 * (0.5 * r1 - 0.4542 * g1 - 0.0458 * b1) * R;
    g.strokeRect(X - 6, Y - 6, 12, 12); g.fillText(n, X, Y + 0.5);
  }
}
export function PvScopes({ shot, view, grid, playing, height }: { /** 플레이어 화면 한 장 (BGRA) */ shot: () => Promise<Shot | null>; view: PvView; grid: boolean; playing: boolean; height: number }) {
  const cv = useRef<(HTMLCanvasElement | null)[]>([null, null, null]);
  const now = useRef({ shot, view, grid, playing });
  useEffect(() => { now.current = { shot, view, grid, playing }; });
  useEffect(() => {
    let live = true, t = 0;
    const loop = async () => {
      if (!live) return;
      const o = now.current;
      if (!document.hidden) {
        const s = await o.shot().catch(() => null);
        if (live && s?.w && s.h) {
          // 화면 위에 그은 선(가이드·격자)은 색으로 세지 않는다
          const bad = (n: number, vs: number[]) => { const u = new Uint8Array(n); for (const v of vs) for (let k = -2; k <= 2; k++) { const p = Math.round(v * n) + k; if (p >= 0 && p < n) u[p] = 1; } return u; };
          const seq = (n: number) => (o.grid ? Array.from({ length: n + 1 }, (_, i) => i / n) : []);
          const bx = bad(s.w, [...(o.view.guide ? o.view.gx : []), ...seq(16)]), by = bad(s.h, [...(o.view.guide ? o.view.gy : []), ...seq(9)]);
          paintScopes(s, (x, y) => Boolean(bx[x] || by[y]), cv.current);
        }
      }
      if (live) t = window.setTimeout(() => void loop(), now.current.playing ? 140 : 350);
    };
    void loop();
    return () => { live = false; window.clearTimeout(t); };
  }, []);
  const cell: React.CSSProperties = { flex: 1, minWidth: 0, height, background: "#000", borderRadius: 4, overflow: "hidden", display: "flex", justifyContent: "center" };
  return (
    <div data-scopes="" style={{ alignSelf: "stretch", display: "flex", gap: 5, flexShrink: 0 }}>
      {[0, 1].map((i) => <div key={i} style={cell} title={i ? "RGB 파형" : "RGB 퍼레이드"}><canvas ref={(e) => { cv.current[i] = e; }} width={PW} height={PH} style={{ width: "100%", height: "100%" }} /></div>)}
      <div style={cell} title="벡터스코프"><canvas ref={(e) => { cv.current[2] = e; }} width={VS} height={VS} style={{ height: "100%", aspectRatio: "1 / 1" }} /></div>
    </div>
  );
}

/* ── 스틸 프레임 내보내기 ── */
const SIZES: [number, string][] = [[480, "480P"], [720, "720P"], [1080, "1080P"], [1440, "2K"], [2160, "4K"]];
export type StillOut = { name: string; dir: string; ext: "png" | "jpg"; dataUrl: string; add: boolean };
export function StillDialog({ shot, name: name0, dir: dir0, pickDir, onSave, onClose }: {
  /** 찍어 둔 화면 (가장 큰 크기) */ shot: HTMLCanvasElement; name: string; /** 웹은 없음 (다운로드 폴더로) */ dir?: string; pickDir?: (d: string) => Promise<string | null>;
  onSave: (o: StillOut) => Promise<void>; onClose: () => void;
}) {
  const [name, setName] = useState(name0);
  const [dir, setDir] = useState(dir0 || "");
  const short = Math.min(shot.width, shot.height), sizes = SIZES.filter(([v]) => v <= short + 2);
  const [size, setSize] = useState(1080);
  const [ext, setExt] = useState<"png" | "jpg">("png");
  const [add, setAdd] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [pic] = useState(() => { const c = document.createElement("canvas"), k = 640 / Math.max(shot.width, shot.height); c.width = Math.round(shot.width * k); c.height = Math.round(shot.height * k); c.getContext("2d")!.drawImage(shot, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.9); });
  const go = async () => {
    if (busy || !name.trim()) return;
    setBusy(true); setErr("");
    try {
      const k = size / short, c = document.createElement("canvas");
      c.width = Math.round(shot.width * k); c.height = Math.round(shot.height * k);
      const g = c.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      g.drawImage(shot, 0, 0, c.width, c.height);
      await onSave({ name: name.trim(), dir, ext, add, dataUrl: ext === "png" ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.95) });
      onClose();
    } catch (e) { setErr(e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, "") : "저장하지 못했어요"); setBusy(false); }
  };
  const field: React.CSSProperties = { width: "100%", height: 32, boxSizing: "border-box", padding: "0 10px", border: 0, borderRadius: 5, outline: "none", background: "#2a2a2e", color: C.text, fontSize: 13, fontFamily: FONT };
  const row = (l: string, el: React.ReactNode) => <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 38 }}><span style={{ width: 110, flexShrink: 0, fontSize: 13, color: C.sub }}>{l}</span><div style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end" }}>{el}</div></div>;
  return (
    <Modal title="스틸 프레임 내보내기" width={720} onClose={onClose} footer={<><Btn small onClick={onClose}>취소</Btn><Btn small primary disabled={busy || !name.trim()} onClick={() => void go()}>{busy ? "내보내는 중…" : "내보내기"}</Btn></>}>
      <div style={{ display: "flex", gap: 24, padding: "16px 20px" }}>
        <div style={{ width: 320, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", maxHeight: 300 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img data-still="" src={pic} alt="지금 화면" style={{ maxWidth: "100%", maxHeight: 300, borderRadius: 4 }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {row("이름", <input data-still-name="" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") void go(); }} style={field} />)}
          {pickDir && row("내보내기", <><span title={dir} style={{ ...field, display: "block", lineHeight: "32px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dir}</span><button type="button" title="폴더 고르기" onClick={() => void pickDir(dir).then((d) => { if (d) setDir(d); })} style={{ width: 32, height: 32, marginLeft: 6, flexShrink: 0, border: 0, borderRadius: 5, background: "#4a4a52", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="folder" size={15} /></button></>)}
          {row("해상도", <select data-still-size="" value={size} onChange={(e) => setSize(Number(e.target.value))} style={field}>{sizes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
          {row("형식", <select value={ext} onChange={(e) => setExt(e.target.value as "png" | "jpg")} style={field}><option value="png">PNG</option><option value="jpg">JPEG</option></select>)}
          {row("프로젝트 가져오기", <Toggle on={add} onChange={setAdd} />)}
          {err && <div style={{ fontSize: 12.5, color: "#f87171", lineHeight: 1.6 }}>{err}</div>}
        </div>
      </div>
    </Modal>
  );
}

/* ── 속성 [프로젝트 | 세부 정보] ── */
export function ProjectInfo({ rows, onEdit }: { rows: ([string, React.ReactNode] | null)[]; onEdit: () => void }) {
  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", fontFamily: FONT }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "8px 16px" }}>
        {rows.map((r, i) => (r ? (
          <div key={i} style={{ display: "flex", gap: 12, padding: "8px 0", fontSize: 13, lineHeight: 1.45 }}>
            <span style={{ width: 120, flexShrink: 0, color: C.sub }}>{r[0]}:</span>
            <span data-info={r[0]} style={{ flex: 1, minWidth: 0, color: C.text, overflowWrap: "anywhere", userSelect: "text" }}>{r[1]}</span>
          </div>
        ) : <div key={i} style={{ height: 1, margin: "8px 0", background: C.line }} />))}
      </div>
      <div style={{ flexShrink: 0, display: "flex", justifyContent: "flex-end", padding: "8px 14px", borderTop: `1px solid ${C.line}` }}>
        <button type="button" onClick={onEdit} style={{ height: 30, padding: "0 16px", border: 0, borderRadius: 6, background: "#4a4a52", color: "#fff", fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>수정하기</button>
      </div>
    </div>
  );
}
