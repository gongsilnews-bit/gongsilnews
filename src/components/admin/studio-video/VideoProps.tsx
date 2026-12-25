"use client";

// 타임라인 [동영상] 속성 — 기본 · 배경 제거 · 마스크 · 보정 (2026-12-25 사장님 "동영상에서 기본 ~~ 이거 똑같이 해줘", 캡컷과 같은 차례)
import React, { useEffect, useRef, useState } from "react";
import { C, FONT, Icon } from "./ui";
import { Sec, SlimRow, rowS, lab } from "./TimelineProps";
import { BLENDS, HAIRS, LIGHTS, LINES, MASKS, maskAt, newMask, type BlendId, type ClipFx, type FxMask, type FxMaskKey, type FxSkin, type FxStroke, type MaskId, type ProcSet } from "./clipFx";
import { Dial, Num } from "./TimelineProps";
import { setFxEdit } from "./FxView";
import { MOVES, type MoveId, type TrackTarget } from "./procFx";
import { LockMark } from "../appOnly";

type SetFx = (patch: Partial<ClipFx>, first?: boolean) => void;
type P = { fx?: ClipFx; set: SetFx };

/** 켜고 끄는 네모 칸이 달린 묶음 (캡컷 ☑ 마스크 ▴) */
export function CheckSec({ title, on, onToggle, onReset, children, k, right, keep }: { /** 꺼도 접지 않고 흐리게 보여 준다 */ keep?: boolean; right?: React.ReactNode; title: string; on: boolean; onToggle: () => void; onReset?: () => void; children?: React.ReactNode; k: string }) {
  return (
    <div style={{ borderBottom: `1px solid ${C.line}`, padding: "14px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" role="checkbox" aria-checked={on} data-fx={k} onClick={onToggle} style={{ display: "flex", alignItems: "center", gap: 8, padding: 0, border: 0, background: "transparent", color: C.text, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
          <span style={{ width: 14, height: 14, borderRadius: 3, background: on ? C.sel : "#55555c", color: "#111", display: "flex", alignItems: "center", justifyContent: "center" }}>{on && <Icon name="check" size={11} stroke={3.4} />}</span>
          {title}
        </button>
        <span style={{ flex: 1 }} />
        {right}
        {(on || keep) && onReset && <ResetBtn onClick={onReset} />}
      </div>
      {(on || keep) && children && <div inert={!on} style={{ marginTop: 10, opacity: on ? 1 : 0.4 }}>{children}</div>}
    </div>
  );
}
export const ResetBtn = ({ onClick }: { onClick: () => void }) => <button type="button" title="처음대로" onClick={onClick} style={{ width: 24, height: 24, padding: 0, border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="undo" size={14} /></button>;

export const btn: React.CSSProperties = { height: 28, padding: "0 12px", border: 0, borderRadius: 5, background: "#3a3a40", color: C.text, fontSize: 12.5, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" };
export const Pill = ({ on, onClick, children, k }: { on: boolean; onClick: () => void; children: React.ReactNode; k?: string }) => <button type="button" data-pill={k} onClick={onClick} style={{ height: 26, padding: "0 12px", border: 0, borderRadius: 13, background: on ? "#5a5a62" : "#2f2f34", color: on ? "#fff" : C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}>{children}</button>;
const Color = ({ value, onChange, k }: { value: string; onChange: (c: string) => void; k?: string }) => (
  <label title="색 고르기" style={{ position: "relative", width: 44, height: 26, borderRadius: 5, background: value, border: "1px solid #55555c", cursor: "pointer", overflow: "hidden", flexShrink: 0 }}>
    <input data-color={k} type="color" value={value} onChange={(e) => onChange(e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
  </label>
);
export const Sel = ({ value, onChange, opts, k }: { value: string | number; onChange: (v: string) => void; opts: [string | number, string][]; k?: string }) => (
  <select data-sel={k} value={value} onChange={(e) => onChange(e.target.value)} style={{ flex: 1, minWidth: 0, height: 30, padding: "0 8px", border: 0, borderRadius: 5, background: "#2a2a2e", color: C.text, fontSize: 12.5, fontFamily: FONT }}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
);
export const GRID: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(68px, 1fr))", gap: 10 };
/** 네모 그림 + 이름 */
export const Tile = ({ on, label, onClick, children, bg, k }: { on: boolean; label: string; onClick: () => void; children?: React.ReactNode; bg?: string; k?: string }) => (
  <button type="button" data-tile={k} onClick={onClick} style={{ padding: 0, border: 0, background: "transparent", color: on ? C.sel : C.sub, fontSize: 12, fontFamily: FONT, cursor: "pointer", minWidth: 0 }}>
    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 60, borderRadius: 6, background: bg || "#2a2a2e", boxShadow: on ? `inset 0 0 0 1.5px ${C.sel}` : "none", marginBottom: 5, overflow: "hidden" }}>{children}</span>
    <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
  </button>
);
export const None = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="13" cy="13" r="10" /><path d="M6 6l14 14" /></svg>;
const Fig = ({ children }: { children?: React.ReactNode }) => <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">{children}</svg>;
/** 붓 · 지우개 · 크기 · 한 번 되돌리기 · 다 지우기 */
function BrushRow({ on, erase, size, pick, setSize, n, undo, clear }: { on: boolean; erase: boolean; size: number; pick: (e: boolean | null) => void; setSize: (v: number) => void; n: number; undo: () => void; clear: () => void }) {
  return (
    <>
      <div style={{ ...rowS, gap: 6 }}>
        {([[false, "붓"], [true, "지우개"]] as const).map(([e, t]) => <button key={t} type="button" data-brush={e ? "erase" : "draw"} onClick={() => pick(on && erase === e ? null : e)} style={{ ...btn, flex: 1, background: on && erase === e ? C.sel : "#3a3a40", color: on && erase === e ? "#111" : C.text }}>{t}</button>)}
        <button type="button" disabled={!n} onClick={undo} style={{ ...btn, opacity: n ? 1 : 0.4 }}>한 획 취소</button>
        <button type="button" disabled={!n} onClick={clear} style={{ ...btn, opacity: n ? 1 : 0.4 }}>모두 지움</button>
      </div>
      <SlimRow label="크기" value={size} min={1} max={100} step={1} onChange={(v) => setSize(v)} />
    </>
  );
}
const brushW = (v: number) => 0.004 + (v / 100) * 0.25;

/** 혼합 — 모드 + 불투명도(children) */
export function BlendSec({ fx, set, children, onReset, keys }: P & { keys?: React.ReactNode; children: React.ReactNode; onReset: () => void }) {
  return (
    <Sec title="혼합" right={<><ResetBtn onClick={onReset} />{keys}</>}>
      <div style={{ ...rowS, marginBottom: 4 }}>
        <span style={lab}>모드</span>
        <select data-blend="" value={fx?.blend || ""} onChange={(e) => set({ blend: (e.target.value || undefined) as BlendId | undefined })}
          style={{ flex: 1, minWidth: 0, height: 30, padding: "0 8px", border: 0, borderRadius: 5, background: "#2a2a2e", color: C.text, fontSize: 12.5, fontFamily: FONT }}>
          <option value="">기본</option>
          {BLENDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        </select>
      </div>
      {children}
    </Sec>
  );
}

/** 배경 제거 — 자동 삭제 · 획 · 사용자 지정 삭제 · 크로마 키 */
export function KeyTab({ id, fx, set }: P & { id: string }) {
  const k = fx?.key, on = Boolean(k && !k.off), cur = k || { c: "#00C800", k: 50, s: 20 };
  const [ed, setEd] = useState(false), [tool, setTool] = useState<boolean | null>(null), [size, setSize] = useState(25);
  useEffect(() => { setEd("EyeDropper" in window); }, []);
  const up = (p: Partial<typeof cur>, first = true) => set({ key: { ...cur, off: undefined, ...p } }, first);
  const pick = async () => {
    const ED = (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    document.documentElement.classList.add("gsfx-off"); // 고르는 동안은 지우기 전 화면으로
    try { const r = await new ED().open(); up({ c: r.sRGBHex }); } catch { /* 그만둠 */ } finally { document.documentElement.classList.remove("gsfx-off"); }
  };
  const cut = Boolean(fx?.cut && !fx.cut.off), fix = fx?.fix, fixOnly = Boolean(fix && !fix.off), ps = fix?.p || [];
  const ln = fx?.line, lineOn = Boolean(ln && !ln.off), L = ln || { id: "solid" as const, c: "#FFFFFF", w: 30, o: 100 };
  const setP = (p: FxStroke[]) => set({ fix: { p } });
  useEffect(() => { setFxEdit(fixOnly && tool !== null ? { id, kind: "brush", strokes: ps, size: brushW(size), erase: tool, tint: true, onStrokes: setP } : null); });
  useEffect(() => () => setFxEdit(null), []);
  return (
    <>
      <CheckSec k="cut" title="자동 삭제" on={cut} onToggle={() => set({ cut: cut ? undefined : {} })} />
      <CheckSec k="line" title="획" on={lineOn} onToggle={() => set({ line: { ...L, off: lineOn || undefined } })} onReset={() => set({ line: { id: L.id, c: "#FFFFFF", w: 30, o: 100 } })}>
        <div style={GRID}>
          <Tile k="line-none" on={false} label="없음" onClick={() => set({ line: undefined })}><None /></Tile>
          {LINES.map((x) => <Tile key={x.id} k={`line-${x.id}`} on={L.id === x.id} label={x.label} onClick={() => set({ line: { ...L, id: x.id, off: undefined } })}><LinePic id={x.id} c={L.c} /></Tile>)}
        </div>
        <div style={{ ...rowS, marginTop: 8 }}><span style={lab}>색상</span><Color k="line" value={L.c} onChange={(c) => set({ line: { ...L, off: undefined, c } }, false)} /></div>
        <SlimRow label="크기" value={L.w} min={0} max={100} step={1} onChange={(w, f) => set({ line: { ...L, off: undefined, w } }, f)} />
        <SlimRow label="불투명도" value={L.o} min={0} max={100} step={1} unit="%" onChange={(o, f) => set({ line: { ...L, off: undefined, o } }, f)} />
      </CheckSec>
      <CheckSec k="fix" title="사용자 지정 삭제" on={fixOnly} onToggle={() => { set({ fix: { p: ps, off: fixOnly || undefined } }); setTool(fixOnly ? null : false); }}>
        <BrushRow on={tool !== null} erase={Boolean(tool)} size={size} pick={setTool} setSize={setSize} n={ps.length} undo={() => setP(ps.slice(0, -1))} clear={() => setP([])} />
        <div style={{ fontSize: 12, color: C.dim }}>붓으로 칠한 곳은 남고, 지우개로 문지른 곳은 사라져요.</div>
      </CheckSec>
      <CheckSec k="key" title="크로마 키" on={on} onToggle={() => set({ key: { ...cur, off: on || undefined } })} onReset={() => set({ key: { c: "#00C800", k: 50, s: 20 } })}>
        <div style={rowS}>
          <span style={lab}>색상 선택</span>
          <label title="지울 색" style={{ position: "relative", width: 44, height: 26, borderRadius: 5, background: cur.c, border: "1px solid #55555c", cursor: "pointer", overflow: "hidden" }}>
            <input data-keycolor="" type="color" value={cur.c} onChange={(e) => up({ c: e.target.value }, false)} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
          </label>
          {ed && <button type="button" onClick={() => void pick()} style={btn}>화면에서 고르기</button>}
        </div>
        <SlimRow label="강도" value={cur.k} min={0} max={100} step={1} onChange={(v, f) => up({ k: v }, f)} />
        <SlimRow label="부드럽게" value={cur.s} min={0} max={100} step={1} onChange={(v, f) => up({ s: v }, f)} />
        <SlimRow label="그림자" value={cur.sh || 0} min={0} max={100} step={1} onChange={(v, f) => up({ sh: v || undefined }, f)} />
        <SlimRow label="테두리 페더" value={cur.fe || 0} min={0} max={100} step={1} onChange={(v, f) => up({ fe: v || undefined }, f)} />
        <SlimRow label="테두리 정리" value={cur.cl || 0} min={0} max={100} step={1} onChange={(v, f) => up({ cl: v || undefined }, f)} />
        <SlimRow label="물든 색" value={cur.sp || 0} min={0} max={100} step={1} onChange={(v, f) => up({ sp: v || undefined }, f)} />
      </CheckSec>
    </>
  );
}
function LinePic({ id, c }: { id: string; c: string }) {
  const p = "M24 9c5 0 8 4 8 9 0 4-2 7-4 8 7 2 11 6 12 14H8c1-8 5-12 12-14-2-1-4-4-4-8 0-5 3-9 8-9z", glow = id === "neon" || id === "glow";
  return <svg width="44" height="44" viewBox="0 0 48 48"><path d={p} fill="#77777e" stroke={c} strokeWidth={id === "paper" ? 7 : id === "glow" ? 6 : 3.5} strokeOpacity={id === "glow" ? 0.75 : 1} strokeDasharray={id === "dash" ? "5 4" : id === "hand" ? "13 1.5 6 1" : undefined} strokeLinejoin="round" style={{ paintOrder: "stroke", filter: glow ? `drop-shadow(0 0 3px ${c}) drop-shadow(0 0 5px ${c})` : undefined }} /></svg>;
}

const ICON: Record<MaskId, React.ReactNode> = {
  split: <path d="M6 24h36" />, mirror: <path d="M6 17h36M6 31h36" />, circle: <circle cx="24" cy="24" r="11" />, rect: <rect x="13" y="16" width="22" height="16" />,
  star: <path d="M24 12l3.6 7.7 8.4 1-6.2 5.8 1.6 8.4L24 30.8l-7.4 4.1 1.6-8.4-6.2-5.8 8.4-1z" />,
  heart: <path d="M24 35C16 29 12.5 25 12.5 20.3c0-3.6 2.7-6 5.8-6 2.4 0 4.6 1.4 5.7 3.8 1.1-2.4 3.3-3.8 5.7-3.8 3.1 0 5.8 2.4 5.8 6C35.5 25 32 29 24 35z" />,
  text: <path d="M14 18v-4h20v4M24 14v20M20 34h8" />,
  brush: <path d="M33 13L23 25M23 25c-3-1-6 1-6 4 0 2-1 3-3 4 4 2 11 1 11-4 0-2-1-3-2-4z" />,
  pen: <path d="M14 34l4-14 10-6 6 6-6 10-14 4zM14 34l9-9" />,
};
type GeoK = "x" | "y" | "w" | "h" | "r" | "f" | "c";
const GEO: GeoK[] = ["x", "y", "w", "h", "r", "f", "c"];
/** 마스크 — 여러 개 · 종류 · 설정 · 키프레임. src = 원본 가로·세로, tau = 나타난 때부터 초 (밖이면 null) */
export type MaskTrack = { busy: number | null; run: (m: FxMask, dir: "both" | "fwd" | "back", done: (k: FxMaskKey[]) => void) => void };
export function MaskTab({ id, fx, set, src, tau, extra, track }: P & { id: string; src: [number, number]; tau: number | null; extra?: React.ReactNode; track?: MaskTrack }) {
  const [dir, setDir] = useState<"both" | "fwd" | "back">("both");
  const [i0, setI] = useState(0), [link, setLink] = useState(true), [tool, setTool] = useState<boolean | null>(null), [size, setSize] = useState(30), [pen, setPen] = useState(false);
  const first0 = fx?.mask, on = Boolean(first0 && !first0.off), list = first0 ? [first0, ...(fx?.more || [])] : [], i = Math.min(i0, Math.max(0, list.length - 1)), m = list[i] as FxMask | undefined, ar = src[0] / src[1];
  const put = (l: FxMask[], first = true) => set({ mask: l[0] ? { ...l[0], off: undefined } : undefined, more: l.length > 1 ? l.slice(1) : undefined }, first);
  const v = m ? maskAt(m, tau ?? 0) : null;
  const up = (p: Partial<FxMask>, first = true) => {
    if (!m || !v) return;
    let n: FxMask = { ...m, ...p };
    if (m.k?.length && tau !== null && GEO.some((q) => q in p)) { // 키프레임이 있으면 이 시각 점을 고친다
      const pt = { t: +tau.toFixed(3), x: v.x, y: v.y, w: v.w, h: v.h, r: v.r || 0, f: v.f || 0, c: v.c || 0 };
      for (const q of GEO) if (q in p) pt[q] = Number(p[q]) || 0;
      n = { ...m, k: [...m.k.filter((z) => Math.abs(z.t - tau) > 0.03), pt].sort((a, b) => a.t - b.t) };
    }
    put(list.map((x, j) => (j === i ? n : x)), first);
  };
  const at = Boolean(m?.k?.some((z) => tau !== null && Math.abs(z.t - tau) <= 0.03));
  const key = () => {
    if (!m || !v || tau === null) return;
    const k = at ? m.k!.filter((z) => Math.abs(z.t - tau) > 0.03) : [...(m.k || []), { t: +tau.toFixed(3), x: v.x, y: v.y, w: v.w, h: v.h, r: v.r || 0, f: v.f || 0, c: v.c || 0 }].sort((a, b) => a.t - b.t);
    const { k: _k, ...rest } = m; void _k;
    put(list.map((x, j) => (j === i ? (k.length ? { ...m, k } : { ...rest, x: v.x, y: v.y, w: v.w, h: v.h, r: v.r, f: v.f, c: v.c }) : x)));
  };
  const choose = (t: MaskId) => { put(on && list.length ? list.map((x, j) => (j === i ? newMask(t, ar) : x)) : [newMask(t, ar)]); setTool(t === "brush" ? false : null); setPen(t === "pen"); };
  useEffect(() => {
    setFxEdit(!on || !m || !v ? null
      : m.id === "brush" && tool !== null ? { id, kind: "brush", strokes: m.pts || [], size: brushW(size), erase: tool, tint: false, onStrokes: (pts) => up({ pts }) }
      : m.id === "pen" && pen ? { id, kind: "pen", poly: m.poly || [], onPoly: (poly, done) => { up({ poly }); if (done) setPen(false); } }
      : m.id === "brush" || m.id === "pen" ? null : { id, kind: "mask", mask: v, onMask: up });
  });
  useEffect(() => () => setFxEdit(null), []);
  const live = useRef(put), lastList = useRef(list); useEffect(() => { live.current = put; lastList.current = list; });
  const px = (q: number, n: 0 | 1) => Math.round(q * src[n]), box = !(m?.id === "split" || m?.id === "mirror");
  return (
    <>
      <CheckSec k="mask" title="마스크" on={on} onToggle={() => (on ? set({ mask: { ...first0!, off: true } }) : first0 ? set({ mask: { ...first0, off: undefined } }) : put([newMask("circle", ar)]))} onReset={() => m && up({ ...newMask(m.id, ar), k: undefined, r: undefined, f: undefined, c: undefined, inv: undefined })}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {list.map((x, j) => (
            <Pill key={j} k={`mask${j}`} on={j === i} onClick={() => { setI(j); setTool(null); setPen(false); }}>
              마스크{j + 1} {MASKS.find((z) => z.id === x.id)?.label}
              {list.length > 1 && <span role="button" title="이 마스크 빼기" onClick={(e) => { e.stopPropagation(); put(list.filter((_, z) => z !== j)); setI(0); }} style={{ marginLeft: 6, opacity: 0.7 }}>×</span>}
            </Pill>
          ))}
          <Pill k="mask-add" on={false} onClick={() => { put([...list, newMask("rect", ar)]); setI(list.length); }}>+</Pill>
        </div>
      </CheckSec>
      <div style={{ padding: "14px 16px", borderBottom: `1px solid ${C.line}` }}>
        <div style={GRID}>{MASKS.map((x) => <Tile key={x.id} k={`mask-${x.id}`} on={on && m?.id === x.id} label={x.label} onClick={() => choose(x.id)}><Fig><rect x="6" y="6" width="36" height="36" />{ICON[x.id]}</Fig></Tile>)}</div>
      </div>
      {on && m && v && (
        <Sec title="마스크 설정" right={<button type="button" data-maskkey="" title={at ? "이 시각 키프레임 빼기" : "이 시각에 키프레임 찍기"} disabled={tau === null} onClick={key} style={{ width: 24, height: 24, padding: 0, border: 0, background: "transparent", color: at ? "#fde047" : m.k?.length ? "#9ec5ff" : C.sub, cursor: "pointer" }}><Icon name={at ? "diamondFill" : "diamond"} size={13} /></button>}>
          {m.id === "text" && <textarea data-masktext="" value={m.text || ""} onChange={(e) => up({ text: e.target.value }, false)} onKeyDown={(e) => e.stopPropagation()} rows={2} style={{ width: "100%", boxSizing: "border-box", marginBottom: 6, padding: "8px 10px", border: 0, borderRadius: 5, background: "#2a2a2e", color: C.text, fontSize: 13, fontFamily: FONT, resize: "vertical" }} />}
          {m.id === "brush" && <BrushRow on={tool !== null} erase={Boolean(tool)} size={size} pick={setTool} setSize={setSize} n={m.pts?.length || 0} undo={() => up({ pts: (m.pts || []).slice(0, -1) })} clear={() => up({ pts: [] })} />}
          {m.id === "pen" && <div style={{ ...rowS, gap: 6 }}><button type="button" data-pen="" onClick={() => setPen(!pen)} style={{ ...btn, flex: 1, background: pen ? C.sel : "#3a3a40", color: pen ? "#111" : C.text }}>{pen ? "점 찍기 마침" : "점 찍기"}</button><button type="button" onClick={() => { up({ poly: [] }); setPen(true); }} style={btn}>다시 그리기</button></div>}
          <div style={rowS}><span style={{ ...lab, flex: 1 }}>반전</span><Toggle k="mask-inv" on={Boolean(m.inv)} onClick={() => up({ inv: !m.inv || undefined })} /></div>
          <div style={rowS}><span style={lab}>위치</span><span style={{ fontSize: 11.5, color: C.dim }}>X</span><Num value={px(v.x, 0)} width={50} onChange={(q, f) => up({ x: q / src[0] }, f)} /><span style={{ fontSize: 11.5, color: C.dim }}>Y</span><Num value={px(-v.y, 1)} width={50} onChange={(q, f) => up({ y: -q / src[1] }, f)} /></div>
          <div style={rowS}><span style={lab}>회전</span><Num value={v.r || 0} digits={1} unit="°" width={56} onChange={(q, f) => up({ r: q }, f)} /><Dial r={v.r || 0} onChange={(q, f) => up({ r: q }, f)} /></div>
          {m.id !== "split" && <div style={rowS}>
            <span style={lab}>크기</span>
            {box && <><span style={{ fontSize: 11.5, color: C.dim }}>너비</span><Num value={px(v.w, 0)} min={2} width={46} onChange={(q, f) => { const w = q / src[0]; up(link ? { w, h: (v.h * w) / Math.max(0.001, v.w) } : { w }, f); }} /></>}
            <span style={{ fontSize: 11.5, color: C.dim }}>높이</span><Num value={px(v.h, 1)} min={2} width={46} onChange={(q, f) => { const h = q / src[1]; up(link && box ? { h, w: (v.w * h) / Math.max(0.001, v.h) } : { h }, f); }} />
            {box && <button type="button" title={link ? "너비·높이 같이" : "너비·높이 따로"} onClick={() => setLink(!link)} style={{ width: 24, height: 24, padding: 0, border: 0, background: "transparent", color: link ? C.sel : C.dim, cursor: "pointer" }}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M6.5 9.5l3-3M7 4.5l1.5-1.5a2.8 2.8 0 014 4L11 8.5M9 11.5L7.5 13a2.8 2.8 0 01-4-4L5 7.5" /></svg></button>}
          </div>}
          <SlimRow label="페더" value={Math.round(v.f || 0)} min={0} max={100} step={1} onChange={(q, f) => up({ f: q || undefined }, f)} />
          {m.id === "rect" && <SlimRow label="둥근 모서리" value={Math.round(v.c || 0)} min={0} max={100} step={1} onChange={(q, f) => up({ c: q || undefined }, f)} />}
        </Sec>
      )}
      {on && m && v && track && m.id !== "split" && (
        <Sec title="마스크 트랙">
          <div style={rowS}><span style={lab}>방향</span><Sel k="mask-dir" value={dir} opts={[["both", "둘 다"], ["fwd", "포워드"], ["back", "백워드"]]} onChange={(x) => setDir(x as typeof dir)} /></div>
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 10 }}>
            {track.busy !== null && <span data-mtrk="" style={{ fontSize: 12, color: C.sel }}>따라가는 중 {Math.round(track.busy * 100)}%</span>}
            {Boolean(m.k?.length) && track.busy === null && <button type="button" onClick={() => put(list.map((x, j) => (j === i ? { ...m, ...v, k: undefined } : x)))} style={btn}>키프레임 지우기</button>}
            <button type="button" data-masktrack="" disabled={track.busy !== null || tau === null} onClick={() => track.run(m, dir, (k) => live.current(lastList.current.map((x, j) => (j === i ? { ...x, k } : x))))} style={btn}>트랙</button>
          </div>
        </Sec>
      )}
      {extra}
    </>
  );
}
export function Toggle({ on, onClick, k }: { on: boolean; onClick: () => void; k?: string }) {
  return <button type="button" role="switch" aria-checked={on} data-toggle={k} onClick={onClick} style={{ width: 36, height: 18, padding: 2, border: 0, borderRadius: 9, background: on ? C.sel : "#55555c", cursor: "pointer", display: "flex", justifyContent: on ? "flex-end" : "flex-start" }}><span style={{ width: 14, height: 14, borderRadius: 7, background: "#fff" }} /></button>;
}

/** 보정 — 얼굴 · 신체 · 헤어 · 사전 설정 */
type Preset = { name: string; skin?: FxSkin; body?: { s: number; w: number } };
const PKEY = "studioVideo.fxPreset.v1";
const readP = (): Preset[] => { try { const v = JSON.parse(localStorage.getItem(PKEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export function RetouchTab({ fx, set }: P) {
  const [tab, setTab] = useState<"face" | "body" | "hair" | "pf" | "pb">("face"), [list, setList] = useState<Preset[]>([]);
  useEffect(() => { setList(readP()); }, []);
  const k = fx?.skin, on = Boolean(k && !k.off), cur: FxSkin = k || { s: 40, w: 20 }, up = (p: Partial<FxSkin>, first: boolean) => set({ skin: { ...cur, off: undefined, ...p } }, first);
  const b = fx?.body, bon = Boolean(b && !b.off), bc = b || { s: 40, w: 20 }, ub = (p: Partial<typeof bc>, first: boolean) => set({ body: { ...bc, off: undefined, ...p } }, first);
  const h = fx?.hair, hon = Boolean(h && !h.off), hc = h || { c: HAIRS[0].c, k: 60 };
  const row = (label: string, q: keyof Omit<FxSkin, "off">) => <SlimRow key={q} label={label} value={cur[q] || 0} min={0} max={100} step={1} onChange={(v, f) => up({ [q]: q === "s" || q === "w" ? v : v || undefined }, f)} />;
  const store = (l: Preset[]) => { setList(l); try { localStorage.setItem(PKEY, JSON.stringify(l)); } catch { /* */ } };
  const saveable = tab === "face" ? on : tab === "body" && bon;
  const kind = tab === "pf" ? "skin" : "body", mine = list.map((x, i) => ({ x, i })).filter(({ x }) => x[kind]);
  return (
    <>
      <div style={{ display: "flex", gap: 6, padding: "12px 16px 4px", overflowX: "auto" }}>
        {([["face", "얼굴"], ["body", "신체"], ["hair", "헤어"], ["pf", "얼굴 사전 설정"], ["pb", "신체 사전 설정"]] as const).map(([v, t]) => <Pill key={v} k={`rt-${v}`} on={tab === v} onClick={() => setTab(v)}>{t}</Pill>)}
      </div>
      {tab === "face" && <CheckSec k="skin" title="피부" on={on} onToggle={() => set({ skin: { ...cur, off: on || undefined } })} onReset={() => set({ skin: { s: 40, w: 20 } })}>
        {row("윤기", "g")}{row("부드럽게", "s")}{row("밝게", "w")}{row("잡티 지우기", "b")}{row("주름 옅게", "r")}{row("고르게", "e")}
      </CheckSec>}
      {tab === "body" && <CheckSec k="body" title="피부" on={bon} onToggle={() => set({ body: { ...bc, off: bon || undefined } })} onReset={() => set({ body: { s: 40, w: 20 } })}>
        <SlimRow label="부드럽게" value={bc.s} min={0} max={100} step={1} onChange={(v, f) => ub({ s: v }, f)} />
        <SlimRow label="밝게" value={bc.w} min={0} max={100} step={1} onChange={(v, f) => ub({ w: v }, f)} />
      </CheckSec>}
      {tab === "hair" && <CheckSec k="hair" title="머리 색" on={hon} onToggle={() => set({ hair: { ...hc, off: hon || undefined } })} onReset={() => set({ hair: { c: hc.c, k: 60 } })}>
        <div style={GRID}>
          <Tile k="hair-none" on={false} label="없음" onClick={() => set({ hair: undefined })}><None /></Tile>
          {HAIRS.map((x) => <Tile key={x.c} k={`hair-${x.c}`} on={hc.c === x.c} label={x.label} bg={`linear-gradient(135deg, ${x.c}, color-mix(in srgb, ${x.c} 55%, #000))`} onClick={() => set({ hair: { ...hc, off: undefined, c: x.c } })} />)}
        </div>
        <div style={{ ...rowS, marginTop: 8 }}><span style={lab}>직접 고르기</span><Color k="hair" value={hc.c} onChange={(c) => set({ hair: { ...hc, off: undefined, c } }, false)} /></div>
        <SlimRow label="세기" value={hc.k} min={0} max={100} step={1} onChange={(v, f) => set({ hair: { ...hc, off: undefined, k: v } }, f)} />
      </CheckSec>}
      {(tab === "pf" || tab === "pb") && <div style={{ padding: "14px 16px" }}>
        {!mine.length && <div style={{ fontSize: 12.5, color: C.dim }}>저장한 설정이 없어요.</div>}
        {mine.map(({ x, i }) => (
          <div key={i} style={{ ...rowS, gap: 6 }}>
            <button type="button" data-preset={i} onClick={() => set(tab === "pf" ? { skin: { ...x.skin! } } : { body: { ...x.body! } })} style={{ ...btn, flex: 1, textAlign: "left", background: "#2a2a2e" }}>{x.name}</button>
            <button type="button" title="지우기" onClick={() => store(list.filter((_, j) => j !== i))} style={{ ...btn, padding: "0 10px" }}>×</button>
          </div>
        ))}
      </div>}
      {saveable && <div style={{ padding: "12px 16px" }}><button type="button" data-savepreset="" onClick={() => { const n = list.filter((x) => (tab === "face" ? x.skin : x.body)).length + 1; store([...list, tab === "face" ? { name: `얼굴 설정 ${n}`, skin: { ...cur, off: undefined } } : { name: `신체 설정 ${n}`, body: { s: bc.s, w: bc.w } }]); setTab(tab === "face" ? "pf" : "pb"); }} style={{ ...btn, width: "100%", height: 32 }}>사전 설정으로 저장</button></div>}
    </>
  );
}

/** [기본] 아래쪽 — 손떨림 보정부터 모션 블러까지 (캡컷 차례) */
export type ProcUi = { set: ProcSet; /** 처리 중 0~1 */ busy: number | null; web: boolean; onSet: (s: ProcSet) => void; onAll?: () => void; onCancel: () => void };
export type TrackUi = { busy: number | null; run: (o: { target: TrackTarget; point?: [number, number]; zoom: number; slow: number }, name: string) => void; clear: () => void };
export function MoreSec({ id, fx, set, video, proc, track, onMove }: P & { id: string; video: boolean; proc: ProcUi; track?: TrackUi; onMove?: (m: MoveId | null) => void }) {
  const s = proc.set, [er, setEr] = useState<{ on: boolean; e: boolean | null; size: number; p: FxStroke[] }>({ on: false, e: null, size: 20, p: [] });
  const [lg, setLg] = useState<"face" | "amb" | "art" | "custom">("face"), [tg, setTg] = useState<TrackTarget>("face"), [zoom, setZoom] = useState(35), [pick, setPick] = useState(false), [slow, setSlow] = useState(1), [open, setOpen] = useState<"" | "track" | "frame" | "move">(fx?.track === "frame" ? "frame" : fx?.track ? "track" : fx?.move ? "move" : "");
  const [draft, setDraft] = useState<ProcSet>({});
  const put = (p: Partial<ProcSet>) => { const n = Object.fromEntries(Object.entries({ ...s, ...p }).filter(([, v]) => v !== undefined && v !== 0)) as ProcSet; if (!n.blur) delete n.mix; proc.onSet(n); };
  const busyTxt = proc.busy !== null ? <span data-proc="" style={{ fontSize: 12, color: C.dim }}>처리 중 {(proc.busy * 100).toFixed(proc.busy < 0.1 ? 1 : 0)}% <button type="button" onClick={proc.onCancel} style={{ ...btn, height: 22, padding: "0 8px", fontSize: 11.5 }}>취소</button></span> : null;
  const [last, setLast] = useState("");
  const sec = (k: keyof ProcSet, title: string, first: Partial<ProcSet>, body: React.ReactNode, right?: React.ReactNode) => (
    <CheckSec k={k} title={title} on={Boolean(s[k]) || (last === k && proc.busy !== null)} right={last === k && busyTxt ? busyTxt : proc.web ? <LockMark k="fxproc" /> : right} onToggle={() => { if (proc.busy !== null) return; setLast(k); put(s[k] ? { [k]: undefined } : first); }}>{body}</CheckSec>
  );
  const lv = (k: "stab" | "noise" | "flick", opts: [number, string][]) => <div style={rowS}><span style={lab}>레벨</span><Sel k={k} value={s[k] || (k === "noise" ? 1 : 2)} opts={opts} onChange={(v) => { setLast(k); put({ [k]: Number(v) }); }} /></div>;
  // 막대는 손을 뗀 뒤 [적용]으로 — 값마다 다시 만들지 않게
  const slide = (k: "q" | "blur" | "mix", label: string) => <SlimRow label={label} value={draft[k] ?? s[k] ?? 0} min={0} max={100} step={1} onChange={(v) => setDraft({ ...draft, [k]: v })} />;
  const apply = (k: "q" | "blur") => (draft.q !== undefined && k === "q") || (k === "blur" && (draft.blur !== undefined || draft.mix !== undefined)) ? <div style={{ textAlign: "right" }}><button type="button" data-apply={k} disabled={proc.busy !== null} onClick={() => { setLast(k); put(k === "q" ? { q: draft.q } : { blur: draft.blur ?? s.blur, mix: draft.mix ?? s.mix }); setDraft({}); }} style={btn}>적용</button></div> : null;
  const li = fx?.light, lon = Boolean(li && !li.off), lc = li || { id: "warm", k: 70 };
  useEffect(() => {
    setFxEdit(er.on && er.e !== null ? { id, kind: "brush", strokes: er.p, size: brushW(er.size), erase: er.e, tint: true, onStrokes: (p) => setEr((x) => ({ ...x, p })) }
      : pick && track ? { id, kind: "point", onPoint: (u, v) => { setPick(false); track.run({ target: "point", point: [u, v], zoom: 1 + zoom / 100, slow: 0 }, "point"); } }
      : lon && lc.id === "custom" ? { id, kind: "point", onPoint: (u, v) => set({ light: { ...lc, off: undefined, x: +u.toFixed(3), y: +v.toFixed(3) } }) } : null);
  });
  useEffect(() => () => setFxEdit(null), []);
  const tb = track && track.busy !== null ? <span data-track="" style={{ fontSize: 12, color: C.dim }}>찾는 중 {Math.round(track.busy * 100)}%</span> : null;
  return (
    <>
      {video && sec("stab", "손떨림 보정", { stab: 2 }, lv("stab", [[1, "약하게"], [2, "추천"], [3, "강하게"]]))}
      {sec("q", "품질 보정", { q: 50 }, <>{slide("q", "선명하게")}{apply("q")}</>)}
      {sec("noise", "이미지 노이즈 감소", { noise: 1 }, lv("noise", [[1, "약하게"], [2, "강하게"]]))}
      {video && sec("flow", "광학 흐름", { flow: 60 }, <><div style={rowS}><span style={{ ...lab, width: 80 }}>프레임 속도</span><Sel k="flow" value={s.flow || 60} opts={[[50, "50 fps"], [60, "60 fps"]]} onChange={(v) => { setLast("flow"); put({ flow: Number(v) as 50 | 60 }); }} /></div><div style={{ fontSize: 12, color: C.dim }}>느리게 재생할 때 움직임이 부드러워져요. 오래 걸려요.</div></>)}
      <CheckSec k="erase" title="지우기" on={er.on || Boolean(s.erase)} right={last === "erase" && busyTxt ? busyTxt : proc.web ? <LockMark k="fxproc" /> : undefined}
        onToggle={() => { if (proc.busy !== null) return; if (proc.web) return proc.onSet({ erase: [] }); if (er.on || s.erase) { setEr({ ...er, on: false, e: null, p: [] }); if (s.erase) { setLast("erase"); put({ erase: undefined }); } } else setEr({ ...er, on: true, e: false }); }}>
        <BrushRow on={er.on && er.e !== null} erase={Boolean(er.e)} size={er.size} pick={(e) => setEr({ ...er, on: true, e, p: er.p.length ? er.p : s.erase || [] })} setSize={(size) => setEr({ ...er, size })} n={er.p.length} undo={() => setEr({ ...er, p: er.p.slice(0, -1) })} clear={() => setEr({ ...er, p: [] })} />
        <div style={{ ...rowS, justifyContent: "space-between" }}><span style={{ fontSize: 12, color: C.dim }}>칠한 자리를 둘레 색으로 메워요. 작은 로고·글자에 맞아요.</span><button type="button" data-apply="erase" disabled={!er.p.length || proc.busy !== null} onClick={() => { setLast("erase"); setEr({ ...er, on: false, e: null }); put({ erase: er.p }); }} style={{ ...btn, opacity: er.p.length ? 1 : 0.4 }}>적용</button></div>
      </CheckSec>
      <CheckSec k="light" title="재조명" on={lon} onToggle={() => set({ light: { ...lc, off: lon || undefined } })} onReset={() => set({ light: undefined })}>
        <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>{([["face", "얼굴"], ["amb", "주위"], ["art", "크리에이티브"], ["custom", "사용자 지정"]] as const).map(([v, t]) => <Pill key={v} k={`lt-${v}`} on={lg === v} onClick={() => { setLg(v); if (v === "custom") set({ light: { id: "custom", k: lc.k, c: lc.c || "#FFB066", x: lc.x ?? 0.3, y: lc.y ?? 0.3, r: lc.r ?? 0.5 } }); }}>{t}</Pill>)}</div>
        {lg !== "custom" ? <div style={GRID}>
          <Tile k="light-none" on={false} label="없음" onClick={() => set({ light: undefined })}><None /></Tile>
          {LIGHTS.filter((x) => x.grp === lg).map((x) => <Tile key={x.id} k={`light-${x.id}`} on={lc.id === x.id} label={x.label} onClick={() => set({ light: { id: x.id, k: lc.k } })} bg={`${x.l.map(([c, a, b2, r]) => `radial-gradient(circle at ${(x.grp === "face" ? 0.5 + a : a) * 100}% ${(x.grp === "face" ? 0.45 + b2 : b2) * 100}%, ${c} 0%, transparent ${r * 95}%)`).join(",")}, #4a4650`} />)}
        </div> : <>
          <div style={rowS}><span style={lab}>색상</span><Color k="light" value={lc.c || "#FFB066"} onChange={(c) => set({ light: { ...lc, off: undefined, c } }, false)} /><span style={{ fontSize: 12, color: C.dim }}>화면을 누르면 빛이 옮겨져요</span></div>
          <SlimRow label="범위" value={Math.round((lc.r ?? 0.5) * 100)} min={10} max={150} step={1} onChange={(v, f) => set({ light: { ...lc, off: undefined, r: v / 100 } }, f)} />
        </>}
        <div style={{ marginTop: 6 }}><SlimRow label="세기" value={lc.k} min={0} max={100} step={1} onChange={(v, f) => set({ light: { ...lc, off: undefined, k: v } }, f)} /></div>
      </CheckSec>
      {track && video && <CheckSec k="frame" title="자동 리프레임" on={open === "frame"} right={open === "frame" ? tb : null} onToggle={() => { if (open === "frame") { setOpen(""); if (fx?.track === "frame") track.clear(); } else setOpen("frame"); }}>
        <div style={rowS}><span style={{ ...lab, width: 110 }}>카메라 움직임 속도</span><Sel k="slow" value={slow} opts={[[0, "빠르게"], [1, "기본"], [2, "느리게"]]} onChange={(v) => setSlow(Number(v))} /></div>
        <div style={{ ...rowS, justifyContent: "space-between" }}><span style={{ fontSize: 12, color: C.dim }}>사람이 화면 안에 남게 맞춰요.</span><button type="button" data-apply="frame" disabled={track.busy !== null} onClick={() => track.run({ target: "body", zoom: 1, slow }, "frame")} style={btn}>적용</button></div>
      </CheckSec>}
      {video && sec("flick", "깜박임 제거", { flick: 2 }, lv("flick", [[1, "약하게"], [2, "추천"], [3, "강하게"]]))}
      {onMove && <CheckSec k="move" title="움직임" on={open === "move"} onToggle={() => { if (open === "move") { setOpen(""); if (fx?.move) onMove(null); } else setOpen("move"); }}>
        <div style={GRID}>
          <Tile k="move-none" on={!fx?.move} label="없음" onClick={() => onMove(null)}><None /></Tile>
          {MOVES.map((x) => <Tile key={x.id} k={`move-${x.id}`} on={fx?.move === x.id} label={x.label} onClick={() => onMove(x.id)}><Fig>{x.id === "dyn" ? <path d="M9 36l10-14 7 8 13-18M31 12h8v8" /> : x.id === "zoom" ? <><rect x="16" y="18" width="16" height="12" /><path d="M12 14l-5-4M36 14l5-4M12 34l-5 4M36 34l5 4" /></> : x.id === "shake" ? <path d="M7 24l5-8 6 16 6-16 6 16 6-16 5 8" /> : <path d="M6 28c6-14 12-14 18-4s12 8 18-4" />}</Fig></Tile>)}
        </div>
      </CheckSec>}
      {track && video && <CheckSec k="track" title="카메라 트래킹" on={open === "track"} right={open === "track" ? tb : null} onToggle={() => { if (open === "track") { setOpen(""); setPick(false); if (fx?.track && fx.track !== "frame") track.clear(); } else setOpen("track"); }}>
        <div style={GRID}>
          {([["face", "얼굴", <path key="f" d="M24 9c7 0 11 5 11 13s-5 17-11 17-11-9-11-17S17 9 24 9z" />], ["body", "몸", <path key="b" d="M24 8a5 5 0 110 10 5 5 0 010-10zM14 40V28c0-5 4-8 10-8s10 3 10 8v12" />], ["point", "사용자 지정", <><rect key="p" x="12" y="12" width="24" height="24" /><circle key="c" cx="24" cy="24" r="2.5" fill="currentColor" /></>]] as [TrackTarget, string, React.ReactNode][]).map(([v, t, ic]) => <Tile key={v} k={`tg-${v}`} on={tg === v} label={t} onClick={() => { setTg(v); setPick(false); }}><Fig>{ic}</Fig></Tile>)}
        </div>
        <div style={{ marginTop: 6 }}><SlimRow label="당겨 보기" value={zoom} min={5} max={150} step={5} unit="%" onChange={(v) => setZoom(v)} /></div>
        <div style={{ ...rowS, justifyContent: "flex-end" }}>{pick && <span style={{ fontSize: 12, color: C.sel, flex: 1 }}>화면에서 따라갈 곳을 누르세요</span>}<button type="button" data-apply="track" disabled={track.busy !== null} onClick={() => (tg === "point" ? setPick(true) : track.run({ target: tg, zoom: 1 + zoom / 100, slow: 1 }, tg))} style={{ ...btn, background: C.sel, color: "#111", fontWeight: 700 }}>시작</button></div>
      </CheckSec>}
      {video && sec("blur", "모션 블러", { blur: 50 }, <>{slide("blur", "흐리게")}{slide("mix", "혼합")}{apply("blur")}</>)}
      {proc.onAll && Object.keys(s).length > 0 && <div style={{ padding: "12px 16px" }}><button type="button" data-procall="" onClick={proc.onAll} style={{ ...btn, width: "100%", height: 32 }}>같은 영상을 쓴 클립에 모두 적용</button></div>}
    </>
  );
}
