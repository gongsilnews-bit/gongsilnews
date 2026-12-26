"use client";

// 타임라인 [오디오] · [속도] · [애니메이션] 속성 (2026-12-25 사장님, 캡컷과 같은 차례)
import React, { useEffect, useRef, useState } from "react";
import { C, FONT, Icon } from "./ui";
import { AnimLenRow, Chip, KeyBtns, Num, Sec, Slim, SlimRow, lab, rowS } from "./TimelineProps";
import { btn, CheckSec, GRID, None, Pill, Sel, Tile, type ProcUi } from "./VideoProps";
import { AUDIO_KEYS, SPD_FX, type ClipFx, type ProcSet } from "./clipFx";
import { fxDraw } from "./aiFx";
import { setFxEdit } from "./FxView";
import { animDur, IN_OUT, MIX, type AnimCat, type AnimDef, type FxAnim } from "./clipAnim";
import { volAt, type Clip, type VolKf } from "./types";
import { accToLoc, CURVE_MAX, CURVE_MIN, curveAt, hasCurve, keepRanges, locToAcc, srcSpeed } from "./timeline";
import { LockMark } from "../appOnly";

const dim: React.CSSProperties = { fontSize: 12, color: C.dim, lineHeight: 1.6 };
const toDb = (v: number) => (v <= 0.001 ? -60 : Math.max(-60, 20 * Math.log10(v)));
const toGain = (d: number) => (d <= -59.9 ? 0 : +Math.min(2, Math.pow(10, d / 20)).toFixed(4));

/* ── 오디오 ── */
export type VolUi = { v: number; kf?: VolKf[]; /** 재생 막대가 이 소리 안이면 처음부터 초 */ tau: number | null; onV: (v: number, first: boolean) => void; onKf?: (kf: VolKf[] | null, first: boolean) => void; onSeek?: (t: number) => void };
export function VolRow({ u }: { u: VolUi }) {
  const kf = [...(u.kf || [])].sort((a, b) => a.t - b.t), t = u.tau, i = t === null ? -1 : kf.findIndex((k) => Math.abs(k.t - t) < 0.03);
  const now = kf.length ? volAt(kf, t ?? 0) : u.v;
  const set = (d: number, first: boolean) => {
    const g = toGain(d);
    if (!kf.length || !u.onKf) return u.onV(g, first);
    if (t === null) return;
    u.onKf(i >= 0 ? kf.map((k, j) => (j === i ? { ...k, g } : k)) : [...kf, { t: +t.toFixed(3), g }], first);
  };
  return (
    <div style={rowS}>
      <span style={lab}>볼륨</span>
      <Slim value={toDb(now)} min={-60} max={6} step={0.1} onChange={set} />
      <Num value={+toDb(now).toFixed(1)} min={-60} max={6} step={0.5} digits={1} width={44} onChange={set} />
      <span style={{ fontSize: 11, color: C.dim }}>dB</span>
      {u.onKf && <KeyBtns noReset any={kf.length > 0} at={i >= 0} can={t !== null} onReset={() => undefined}
        onPrev={() => { const q = [...kf].reverse().find((k) => k.t < (t ?? 0) - 0.03); if (q) u.onSeek?.(q.t); }} onNext={() => { const q = kf.find((k) => k.t > (t ?? 0) + 0.03); if (q) u.onSeek?.(q.t); }}
        onToggle={() => { if (t === null) return; const n = i >= 0 ? kf.filter((_, j) => j !== i) : [...kf, { t: +t.toFixed(3), g: +now.toFixed(3) }].sort((a, b) => a.t - b.t); u.onKf!(n.length ? n : null, true); }} />}
    </div>
  );
}
const CHS: [string, string][] = [["", "없음"], ["l", "왼쪽 소리로 채우기"], ["r", "오른쪽 소리로 채우기"], ["mono", "양쪽 합치기"], ["swap", "좌우 바꾸기"]];
export type FadeUi = { i: number; o: number; max: number; set: (k: "fadeIn" | "fadeOut", v: number, first: boolean) => void };
/** [기본] — 볼륨·페이드 / 노멀라이즈 / 음성 보정 / 노이즈 제거 / 음성 분리 / 채널 */
export function AudioTab({ vol, on, onToggle, onReset, fade, proc, children }: { vol: VolUi; on: boolean; onToggle: () => void; onReset: () => void; fade?: FadeUi; proc?: ProcUi; children?: React.ReactNode }) {
  const s = proc?.set || {}, [vox, setVox] = useState<number | null>(null), tm = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (tm.current) clearTimeout(tm.current); }, []);
  const put = (p: Partial<ProcSet>) => proc?.onSet(clean({ ...s, ...p }));
  const lock = proc?.web ? <LockMark k="fxproc" /> : undefined;
  return (
    <>
      <CheckSec k="a-basic" title="기본" keep on={on} onToggle={onToggle} onReset={onReset}>
        <VolRow u={vol} />
        {fade && <SlimRow label="페이드 인" value={fade.i} min={0} max={fade.max} step={0.1} digits={1} unit="초" onChange={(v, f) => fade.set("fadeIn", v, f)} />}
        {fade && <SlimRow label="페이드 아웃" value={fade.o} min={0} max={fade.max} step={0.1} digits={1} unit="초" onChange={(v, f) => fade.set("fadeOut", v, f)} />}
      </CheckSec>
      {proc && <>
        <Busy proc={proc} />
        <CheckSec k="a-norm" title="음량 노멀라이즈" right={lock} on={Boolean(s.norm)} onToggle={() => put({ norm: s.norm ? undefined : 1 })}><div style={dim}>소리 크기를 유튜브 기준(-14 LUFS)에 맞춰 고르게 해요.</div></CheckSec>
        <CheckSec k="a-vox" title="음성 보정" right={lock} on={Boolean(s.vox)} onToggle={() => put({ vox: s.vox ? undefined : 75 })}>
          <SlimRow label="강도" value={vox ?? s.vox ?? 75} min={5} max={100} step={5} onChange={(v) => { setVox(v); if (tm.current) clearTimeout(tm.current); tm.current = setTimeout(() => { setVox(null); put({ vox: v }); }, 700); }} />
        </CheckSec>
        <CheckSec k="a-nr" title="노이즈 제거" right={lock} on={Boolean(s.nr)} onToggle={() => put({ nr: s.nr ? undefined : 1 })} />
        <CheckSec k="a-iso" title="음성 분리" right={lock} on={Boolean(s.iso)} onToggle={() => put({ iso: s.iso ? undefined : 1 })}><div style={dim}>목소리를 남기고 주변 소리를 줄여요.</div></CheckSec>
        <CheckSec k="a-ch" title="채널 채우기" right={lock} on={Boolean(s.ch)} onToggle={() => put({ ch: s.ch ? undefined : "l" })}>
          <div style={rowS}><span style={lab}>채널</span><Sel k="ch" value={s.ch || ""} opts={CHS} onChange={(v) => put({ ch: (v || undefined) as ProcSet["ch"] })} /></div>
        </CheckSec>
        {proc.onAll && AUDIO_KEYS.some((k) => s[k]) && <div style={{ padding: "14px 16px" }}><button type="button" data-a-all="" onClick={proc.onAll} style={{ ...btn, width: "100%" }}>전체 적용</button></div>}
      </>}
      {children}
    </>
  );
}
const clean = (s: ProcSet) => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined && v !== "" && v !== 0)) as ProcSet;
function Busy({ proc }: { proc: ProcUi }) {
  if (proc.busy === null) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderBottom: `1px solid ${C.line}`, fontSize: 12.5 }}>
      <span style={{ flex: 1, height: 4, borderRadius: 2, background: "#3a3a40", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${Math.round(proc.busy * 100)}%`, background: C.sel }} /></span>
      처리 중… {(proc.busy * 100).toFixed(0)}%<button type="button" onClick={proc.onCancel} style={btn}>취소</button>
    </div>
  );
}
/** 음성 변조 — 이름은 데스크톱 proc.js VOICE 와 같다 */
const VOICES: { id: string; label: string; g: "f" | "t" }[] = ([
  ["f", "helium", "헬륨"], ["f", "sweet", "달콤한"], ["f", "clear", "선명한 보컬"], ["f", "echo", "메아리"], ["f", "reverb", "슈퍼 리버브"], ["f", "ghost", "고스트 보이스"], ["f", "mic", "깨진 마이크"], ["f", "left", "왼쪽 귀"], ["f", "right", "오른쪽 귀"], ["f", "calm", "명상"], ["f", "droid", "레트로 드로이드"], ["f", "pulse", "사이버 펄스"], ["f", "shake", "떨리는 음"], ["f", "teen", "십대"], ["f", "phone", "전화기"], ["f", "whisper", "속삭임"],
  ["t", "alien", "외계인"], ["t", "mermaid", "물속 인어"], ["t", "hall", "강당"], ["t", "dark", "어두운 지배자"], ["t", "market", "시장 방송"], ["t", "movie", "옛날 영화"], ["t", "villain", "빌런 위스퍼"], ["t", "baby", "아기"], ["t", "news50", "1950년대 아나운서"], ["t", "space", "우주 로봇"], ["t", "chipmunk", "다람쥐"], ["t", "giant", "거인"], ["t", "oldtv", "구식 TV"],
] as const).map(([g, id, label]) => ({ g, id, label }));
const Search = ({ q, setQ, hint }: { q: string; setQ: (v: string) => void; hint: string }) => (
  <label style={{ display: "flex", alignItems: "center", gap: 8, height: 30, margin: "0 16px 10px", padding: "0 10px", border: `1px solid ${C.line2}`, borderRadius: 5, color: C.dim }}>
    <Icon name="search" size={13} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint} style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT }} />
  </label>
);
const Pills = ({ v, set, opts }: { v: string; set: (v: string) => void; opts: [string, string][] }) => <div style={{ display: "flex", gap: 6, padding: "0 16px 10px", overflowX: "auto", flexShrink: 0 }}>{opts.map(([k, t]) => <Pill key={k} k={k} on={v === k} onClick={() => set(k)}>{t}</Pill>)}</div>;
export function VoiceTab({ proc }: { proc: ProcUi }) {
  const [q, setQ] = useState(""), [g, setG] = useState("f"), cur = proc.set.vfx;
  const list = VOICES.filter((x) => (q.trim() ? x.label.includes(q.trim()) : x.g === g));
  const pick = (id?: string) => proc.onSet(clean({ ...proc.set, vfx: id }));
  return (
    <div style={{ paddingTop: 8 }}>
      <Search q={q} setQ={setQ} hint="음성 효과 검색" />
      <div style={{ display: "flex", alignItems: "center" }}><Pills v={q ? "" : g} set={(v) => { setQ(""); setG(v); }} opts={[["f", "음성 필터"], ["t", "음성 유형"]]} />{proc.web && <LockMark k="fxproc" />}</div>
      <Busy proc={proc} />
      <div style={{ ...GRID, padding: "4px 16px 14px" }}>
        <Tile k="v-none" on={!cur} label="원본" onClick={() => pick()}><None /></Tile>
        {list.map((x, i) => <Tile key={x.id} k={`v-${x.id}`} on={cur === x.id} label={x.label} onClick={() => pick(x.id)}><VoicePic n={i + (x.g === "t" ? 30 : 0)} /></Tile>)}
      </div>
      {cur && proc.onAll && <div style={{ padding: "0 16px 14px" }}><button type="button" data-a-all="" onClick={proc.onAll} style={{ ...btn, width: "100%" }}>전체 적용</button></div>}
    </div>
  );
}
const VoicePic = ({ n }: { n: number }) => <svg width="44" height="30" viewBox="0 0 44 30" stroke={`hsl(${(n * 47) % 360} 62% 66%)`} strokeWidth="2.4" strokeLinecap="round">{Array.from({ length: 9 }, (_, i) => { const h = 3 + 11 * Math.abs(Math.sin(i * (0.7 + (n % 7) * 0.23) + n)); return <path key={i} d={`M${4 + i * 4.5} ${15 - h}v${2 * h}`} />; })}</svg>;

/* ── 속도 ── */
const secs = (v: number) => `${v.toFixed(1)}초`;
const srcLen = (c: Clip) => keepRanges(c).reduce((a, r) => a + r.e - r.s, 0);
type SetClip = (fn: (x: Clip) => void, first?: boolean) => void;
export function SpeedTab({ c, set }: { c: Clip; set: SetClip }) {
  const L = srcLen(c), sp = srcSpeed(c), curved = hasCurve(c), dur = accToLoc(c, L), slow = curved || sp < 0.99;
  const put = (v: number, first = true) => set((x) => { const n = +Math.max(0.1, Math.min(20, v)).toFixed(3); if (Math.abs(n - 1) < 0.004) delete x.speed; else x.speed = n; delete x.curve; }, first);
  const lg = (v: number) => (Math.log(v / 0.1) / Math.log(200)) * 100, un = (p: number) => 0.1 * Math.pow(200, p / 100);
  return (
    <>
      <Sec title="속도">
        <div style={rowS}><Slim value={lg(sp)} min={0} max={100} step={0.1} onChange={(p, f) => { const v = un(p); put(Math.abs(v - 1) < 0.05 ? 1 : v < 2 ? +v.toFixed(2) : +v.toFixed(1), f); }} /><Num value={sp} min={0.1} max={20} step={0.05} digits={2} unit="배" onChange={put} /></div>
        <div style={{ position: "relative", height: 16, marginRight: 84, fontSize: 10.5, color: C.dim }}>{[0.1, 0.5, 1, 2, 5, 20].map((v) => <button key={v} type="button" onClick={() => put(v)} style={{ position: "absolute", left: `${lg(v)}%`, transform: "translateX(-50%)", padding: 0, border: 0, background: "transparent", color: "inherit", fontSize: "inherit", fontFamily: FONT, cursor: "pointer" }}>{v}</button>)}</div>
        <div style={{ ...rowS, marginTop: 8 }}><span style={lab}>기간</span><span style={{ flex: 1, fontSize: 12.5, color: C.sub }}>{secs(L)}</span><Num value={dur} min={L / 20} max={L * 10} step={0.1} digits={1} unit="초" onChange={(v) => put(L / Math.max(0.05, v))} /></div>
        {curved && <div style={dim}>지금은 속도 곡선을 쓰고 있어요. 여기서 바꾸면 곡선이 풀려요.</div>}
      </Sec>
      <PitchRow c={c} set={set} off={curved} />
      <CheckSec k="slow" title="부드러운 슬로우 모션" on={Boolean(c.slow)} onToggle={() => { if (slow || c.slow) set((x) => { if (x.slow) delete x.slow; else x.slow = "blend"; }); }} right={slow ? undefined : <span style={{ fontSize: 11.5, color: C.dim }}>느린 속도에서만</span>}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}><Chip on={c.slow === "blend"} onClick={() => set((x) => { x.slow = "blend"; })}>프레임 혼합</Chip><Chip on={c.slow === "flow"} onClick={() => set((x) => { x.slow = "flow"; })}>광학 흐름</Chip></div>
        <div style={{ ...dim, marginTop: 6 }}>내보낸 영상에 나와요.{c.slow === "flow" ? " 내보내기가 오래 걸려요." : ""}</div>
      </CheckSec>
      <div style={{ padding: "14px 16px", textAlign: "right" }}><button type="button" onClick={() => set((x) => { delete x.speed; delete x.curve; delete x.pitch; delete x.slow; })} style={btn}>초기화</button></div>
    </>
  );
}
export function PitchRow({ c, set, off }: { c: Clip; set: SetClip; off?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", padding: "12px 16px", borderBottom: `1px solid ${C.line}`, opacity: off ? 0.4 : 1 }}>
      <span style={{ flex: 1, fontSize: 13 }}>오디오 음조 변경</span>
      <button type="button" role="switch" aria-checked={Boolean(c.pitch)} disabled={off} data-pitch="" onClick={() => set((x) => { if (x.pitch) delete x.pitch; else x.pitch = true; })} style={{ width: 36, height: 18, borderRadius: 9, border: 0, padding: 2, background: c.pitch ? C.sel : "#55555c", cursor: off ? "default" : "pointer", display: "flex", justifyContent: c.pitch ? "flex-end" : "flex-start" }}><span style={{ width: 14, height: 14, borderRadius: 7, background: "#fff" }} /></button>
    </div>
  );
}
type Pt = [number, number];
export const CURVES: { id: string; label: string; p: Pt[] }[] = [
  { id: "montage", label: "몽타주", p: [[0, 1], [0.25, 1.4], [0.42, 5], [0.62, 0.25], [0.78, 1], [1, 1]] },
  { id: "hero", label: "영웅", p: [[0, 1], [0.24, 4], [0.38, 4], [0.45, 0.25], [0.55, 0.25], [0.62, 4], [0.76, 4], [1, 1]] },
  { id: "bullet", label: "총알", p: [[0, 4.5], [0.32, 4.5], [0.42, 0.3], [0.58, 0.3], [0.68, 4.5], [1, 4.5]] },
  { id: "jump", label: "점프컷", p: [[0, 0.6], [0.36, 0.6], [0.5, 5], [0.64, 0.6], [1, 0.6]] },
  { id: "flashin", label: "플래쉬 인", p: [[0, 4.5], [0.35, 4.5], [0.62, 1], [1, 1]] },
  { id: "flashout", label: "플래쉬 아웃", p: [[0, 1], [0.38, 1], [0.65, 4.5], [1, 4.5]] },
];
const yOf = (v: number, h: number) => h / 2 - (Math.log(v) / Math.log(CURVE_MAX)) * (h / 2);
const curveD = (p: Pt[], w: number, h: number, r: Pt = [0, 1]) => Array.from({ length: 61 }, (_, i) => `${i ? "L" : "M"}${((i / 60) * w).toFixed(1)} ${yOf(curveAt(p, r[0] + ((r[1] - r[0]) * i) / 60), h).toFixed(1)}`).join("");
export function CurveTab({ c, set, tau }: { c: Clip; set: SetClip; tau: number | null }) {
  const cu = c.curve, L = srcLen(c);
  const pick = (id: string, p: Pt[]) => set((x) => { x.curve = { id, p: p.map((q) => [...q] as Pt) }; delete x.speed; });
  return (
    <>
      <div style={{ ...GRID, padding: "8px 16px 14px" }}>
        <Tile k="c-none" on={!cu} label="없음" onClick={() => set((x) => { delete x.curve; })}><None /></Tile>
        <Tile k="c-custom" on={cu?.id === "custom"} label="사용자 지정" onClick={() => pick("custom", [[0, 1], [0.25, 1], [0.5, 1], [0.75, 1], [1, 1]])}><svg width="34" height="30" viewBox="0 0 34 30" stroke="#F5C518" strokeWidth="2" fill="#2a2a2e"><path d="M2 6h30M2 15h30M2 24h30" /><circle cx="11" cy="6" r="3" /><circle cx="23" cy="15" r="3" /><circle cx="15" cy="24" r="3" /></svg></Tile>
        {CURVES.map((x) => <Tile key={x.id} k={`c-${x.id}`} on={cu?.id === x.id} label={x.label} onClick={() => pick(x.id, x.p)}><svg width="54" height="42" viewBox="0 0 54 42"><path d="M0 21h54" stroke="#55555c" /><path d={curveD(x.p, 54, 42)} fill="none" stroke="#F5C518" strokeWidth="2" /></svg></Tile>)}
      </div>
      {cu && <CurveEdit c={c} set={set} L={L} tau={tau} />}
    </>
  );
}
function CurveEdit({ c, set, L, tau }: { c: Clip; set: SetClip; L: number; tau: number | null }) {
  const W = 300, H = 150, box = useRef<SVGSVGElement>(null), [sel, setSel] = useState(-1), drag = useRef<{ i: number; first: boolean } | null>(null);
  const cu = c.curve!, r = cu.r || [0, 1];
  // 나눈 클립은 제 부분만 — 고치는 순간 그 부분을 새 곡선으로
  const pts: Pt[] = cu.r ? [[0, curveAt(cu.p, r[0])], ...cu.p.map(([x, v]) => [(x - r[0]) / (r[1] - r[0]), v] as Pt).filter(([x]) => x > 0.01 && x < 0.99), [1, curveAt(cu.p, r[1])]] : [...cu.p].sort((a, b) => a[0] - b[0]);
  const save = (p: Pt[], first = true) => set((x) => { if (x.curve) x.curve = { id: x.curve.id, p }; }, first);
  const at = (e: React.PointerEvent | React.MouseEvent): Pt => { const b = box.current!.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.exp((0.5 - Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))) * 2 * Math.log(CURVE_MAX))]; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const [x, v] = at(e), lo = d.i === 0 ? 0 : pts[d.i - 1][0] + 0.02, hi = d.i === pts.length - 1 ? 1 : pts[d.i + 1][0] - 0.02;
    const nx = d.i === 0 ? 0 : d.i === pts.length - 1 ? 1 : Math.max(lo, Math.min(hi, x)), nv = Math.abs(Math.log(v)) < 0.06 ? 1 : v;
    save(pts.map((q, j) => (j === d.i ? [+nx.toFixed(4), +Math.max(CURVE_MIN, Math.min(CURVE_MAX, nv)).toFixed(3)] : q) as Pt), d.first); d.first = false;
  };
  const px = tau === null || L <= 0 ? null : (locToAcc(c, tau) / L) * W;
  const add = (x: number) => { if (pts.length >= 12 || pts.some((q) => Math.abs(q[0] - x) < 0.02)) return; const n = [...pts, [+x.toFixed(4), +curveAt(pts, x).toFixed(3)] as Pt].sort((a, b) => a[0] - b[0]); save(n); setSel(n.findIndex((q) => Math.abs(q[0] - x) < 0.001)); };
  return (
    <div style={{ padding: "0 16px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: 12.5, color: C.sub }}><span style={{ flex: 1 }}>{secs(L)} → {secs(accToLoc(c, L))}{sel >= 0 && pts[sel] ? ` · ${pts[sel][1].toFixed(2)}배` : ""}</span>
        <button type="button" data-cadd="" onClick={() => add(px === null ? 0.5 : px / W)} style={btn}>점 추가</button>
        <button type="button" disabled={sel <= 0 || sel >= pts.length - 1} onClick={() => { save(pts.filter((_, j) => j !== sel)); setSel(-1); }} style={{ ...btn, opacity: sel > 0 && sel < pts.length - 1 ? 1 : 0.4 }}>점 삭제</button>
      </div>
      <div style={{ position: "relative", padding: "8px 0", background: "#1c1c20", borderRadius: 6 }}>
        <svg ref={box} data-curve="" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ display: "block", width: "100%", height: H, overflow: "visible", touchAction: "none" }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onDoubleClick={(e) => add(at(e)[0])}>
          <path d={`M0 0h${W}M0 ${H}h${W}`} stroke="#44444b" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" /><path d={`M0 ${H / 2}h${W}`} stroke="#55555c" vectorEffect="non-scaling-stroke" />
          {px !== null && <path d={`M${px} 0v${H}`} stroke="#fff" vectorEffect="non-scaling-stroke" />}
          <path d={curveD(pts, W, H)} fill="none" stroke="#F5C518" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        {pts.map((q, i) => <span key={i} data-cpt={i} onPointerDown={(e) => { e.preventDefault(); setSel(i); drag.current = { i, first: true }; const up = () => { drag.current = null; window.removeEventListener("pointerup", up); window.removeEventListener("pointermove", mv); }, mv = (ev: PointerEvent) => moveRef.current(ev as unknown as React.PointerEvent); window.addEventListener("pointerup", up); window.addEventListener("pointermove", mv); }}
          style={{ position: "absolute", left: `${q[0] * 100}%`, top: 8 + yOf(q[1], H), width: 12, height: 12, margin: "-6px 0 0 -6px", borderRadius: 6, border: "2px solid #F5C518", background: sel === i ? "#F5C518" : "#1c1c20", cursor: "grab", touchAction: "none" }} />)}
        {["5배", "1배", "0.2배"].map((t, i) => <span key={t} style={{ position: "absolute", right: 4, top: 8 + (i * H) / 2 - (i === 2 ? 15 : 0), fontSize: 10, color: C.dim, pointerEvents: "none" }}>{t}</span>)}
      </div>
      <MoveRef fn={move} />
    </div>
  );
}
// 끄는 동안 늘 마지막 값으로 (창 전체에서 따라가게)
const moveRef: { current: (e: React.PointerEvent) => void } = { current: () => undefined };
function MoveRef({ fn }: { fn: (e: React.PointerEvent) => void }) { useEffect(() => { moveRef.current = fn; }); return null; }

/* ── 견본 그림 — 클립 화면에 그 효과를 그려 보여 준다 (올리면 움직임) ── */
const pics = new Map<string, Promise<CanvasImageSource & TexImageSource>>();
function picOf(url: string) {
  let p = pics.get(url);
  if (!p) {
    p = new Promise((res) => {
      const cv = document.createElement("canvas"); cv.width = 176; cv.height = 156; const g = cv.getContext("2d")!;
      const base = () => { const q = g.createLinearGradient(0, 0, 0, 156); q.addColorStop(0, "#7fb2e5"); q.addColorStop(0.62, "#dfeaf5"); q.addColorStop(0.63, "#6d9a62"); q.addColorStop(1, "#3f6b3d"); g.fillStyle = q; g.fillRect(0, 0, 176, 156); g.fillStyle = "#f3f1ec"; g.fillRect(56, 46, 64, 74); g.fillStyle = "#4a6076"; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) g.fillRect(64 + x * 18, 54 + y * 16, 11, 9); };
      base();
      if (!url) return res(cv);
      const i = new Image(); i.crossOrigin = "anonymous";
      i.onload = () => { const k = Math.max(176 / i.naturalWidth, 156 / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; g.drawImage(i, (176 - w) / 2, (156 - h) / 2, w, h); try { g.getImageData(0, 0, 1, 1); } catch { cv.width = 176; base(); } res(cv); };
      i.onerror = () => res(cv); i.src = url;
    });
    if (pics.size > 30) pics.clear();
    pics.set(url, p);
  }
  return p;
}
export function FxPic({ url, fx, at, len }: { url: string; fx: ClipFx; /** 멈춘 그림의 시각 */ at: number; len: number }) {
  const cv = useRef<HTMLCanvasElement>(null), [hov, setHov] = useState(false), k = JSON.stringify(fx);
  useEffect(() => {
    let on = true, raf = 0;
    void picOf(url).then((im) => {
      const draw = (t: number) => { const c = cv.current; if (!c) return; try { const r = fxDraw({}, im, 176, 156, JSON.parse(k) as ClipFx, null, t); if (r) { const g = c.getContext("2d")!; g.globalCompositeOperation = "copy"; g.drawImage(r, 0, 0); } } catch { /* 그리지 못하면 빈칸 */ } };
      if (!on) return;
      if (!hov) { raf = requestAnimationFrame(() => draw(at)); return; }
      const t0 = performance.now(), tick = () => { draw(((performance.now() - t0) / 1000) % len); raf = requestAnimationFrame(tick); }; tick();
    });
    return () => { on = false; cancelAnimationFrame(raf); };
  }, [url, k, at, len, hov]);
  return <canvas ref={cv} width={176} height={156} onPointerEnter={() => setHov(true)} onPointerLeave={() => setHov(false)} style={{ width: "100%", height: "100%", objectFit: "cover", background: "#000" }} />;
}
export function SpeedFxTab({ fx, set, thumb }: { fx?: ClipFx; set: (p: Partial<ClipFx>) => void; thumb: string }) {
  const cur = fx?.spd && !fx.spd.off ? fx.spd.id : "";
  return (
    <div style={{ padding: "8px 16px 14px" }}>
      <div style={GRID}>
        <Tile k="s-none" on={!cur} label="없음" onClick={() => set({ spd: undefined })}><None /></Tile>
        {SPD_FX.map((x) => <Tile key={x.id} k={`s-${x.id}`} on={cur === x.id} label={x.label} onClick={() => set({ spd: { id: x.id } })}><FxPic url={thumb} fx={{ spd: { id: x.id, at: [0.3] } }} at={0.4} len={1.1} /></Tile>)}
      </div>
      <div style={{ ...dim, marginTop: 12 }}>속도가 바뀌는 순간에 나와요. 곡선이 없으면 클립이 시작할 때 나와요.</div>
    </div>
  );
}

/* ── 애니메이션 ── */
const CATS: Record<"in" | "out" | "mix", [string, string][]> = {
  in: [["all", "전체"], ["base", "기본"], ["light", "라이트"], ["glitch", "글리치"], ["mask", "마스크"], ["3d", "3D"]], out: [["all", "전체"], ["base", "기본"], ["light", "라이트"], ["glitch", "글리치"], ["mask", "마스크"], ["3d", "3D"]],
  mix: [["all", "전체"], ["base", "기본"], ["3d", "3D"], ["move", "움직임"]],
};
export function AnimTab({ k, a, dur, thumb, set, play }: { /** 그 부분을 미리보기에서 한 번 틀기 */ play?: (k: "in" | "out" | "mix") => void; k: "in" | "out" | "mix"; a?: FxAnim; dur: number; thumb: string; set: (a: FxAnim | undefined, first?: boolean) => void }) {
  const [q, setQ] = useState(""), [cat, setCat] = useState("all"), cur = a?.[k];
  const list = (k === "mix" ? MIX : IN_OUT) as AnimDef[], name = (x: AnimDef) => (k === "out" && x.out) || x.label;
  const show = list.filter((x) => (q.trim() ? name(x).includes(q.trim()) : cat === "all" || x.cat === (cat as AnimCat)));
  const put = (v: { id: string; d: number } | undefined, first = true) => {
    const n: FxAnim = k === "mix" ? {} : { in: a?.in, out: a?.out }; // 인·아웃과 조합은 함께 쓰지 않는다 (캡컷과 같게)
    if (v) n[k] = v; else delete n[k];
    const r = Object.fromEntries(Object.entries(n).filter(([, x]) => x)) as FxAnim;
    set(Object.keys(r).length ? r : undefined, first);
  };
  const other = k === "in" ? a?.out?.d || 0 : k === "out" ? a?.in?.d || 0 : 0, max = Math.max(0.2, +(k === "mix" ? dur : Math.max(0.2, dur - other)).toFixed(1));
  const len = k === "mix" ? 2 : 1.6;
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1, paddingTop: 8 }}>
      <Search q={q} setQ={setQ} hint="애니메이션 검색" />
      <Pills v={q ? "" : cat} set={(v) => { setQ(""); setCat(v); }} opts={CATS[k]} />
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        <div style={{ ...GRID, padding: "4px 16px 14px" }}>
          <Tile k="an-none" on={!cur} label="없음" onClick={() => put(undefined)}><None /></Tile>
          {show.map((x) => <Tile key={x.id} k={`${k === "mix" ? "mx" : "an"}-${x.id}`} on={cur?.id === x.id} label={name(x)} onClick={() => { put({ id: x.id, d: Math.min(max, cur?.d ?? (k === "mix" ? (/^pan/.test(x.id) ? dur : 2) : 0.5)) }); play?.(k); }}>
            <FxPic url={thumb} fx={{ anim: k === "mix" ? { mix: { id: x.id, d: 2 } } : k === "in" ? { in: { id: x.id, d: 1 }, T: 1.6 } : { out: { id: x.id, d: 1 }, T: 1.6 } }} at={k === "mix" ? 0.5 : k === "in" ? 0.42 : 1.18} len={len} />
          </Tile>)}
        </div>
      </div>
      {k !== "mix" && (a?.in || a?.out) && (() => {
        const L = animDur(a, dur);
        return <div style={{ borderTop: `1px solid ${C.line}`, flexShrink: 0 }}><AnimLenRow onEnd={play} T={dur} i={a.in ? L.i : undefined} o={a.out ? L.o : undefined} onChange={(i, o, f) => set({ ...(a.in ? { in: { ...a.in, d: i ?? a.in.d } } : {}), ...(a.out ? { out: { ...a.out, d: o ?? a.out.d } } : {}) }, f)} /></div>;
      })()}
      {k === "mix" && cur && <div style={{ padding: "8px 16px", borderTop: `1px solid ${C.line}`, flexShrink: 0 }}><SlimRow label="한 바퀴" value={cur.d} min={0.1} max={max} step={0.1} digits={1} unit="초" onChange={(d, f) => put({ id: cur.id, d }, f)} /></div>}
    </div>
  );
}

/* ── [트래킹] 없음 · 모션 추적 (2026-12-25 사장님 "트레킹도 넣어줘") ── */
export type TrackUi = { on: boolean; busy: number | null; start: () => string | null; run: (point: [number, number]) => void; clear: () => void };
const PersonIcon = <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6V2h4M18 2h4v4M22 18v4h-4M6 22H2v-4" /><circle cx="13" cy="6.4" r="1.5" /><path d="M9 11.5l3-2 2 3 2.5.6M12 9.6l-1 4 2.4 1.8.4 3M11 13.6l-1 2.6-2.2 1.6" /></svg>;
/** start = 누를 준비 (따라갈 영상 클립 번호, 안 되면 null) → 미리보기에서 한 곳 누르기 → run */
export function TrackTab({ t }: { t: TrackUi }) {
  const [pick, setPick] = useState<string | null>(null), [open, setOpen] = useState(true);
  useEffect(() => { setFxEdit(pick ? { id: pick, kind: "point", onPoint: (u, v) => { if (u < 0 || v < 0 || u > 1 || v > 1) return; setPick(null); t.run([u, v]); } } : null); });
  useEffect(() => () => setFxEdit(null), []);
  const on = t.on || pick !== null || t.busy !== null;
  const off = () => { if (t.busy !== null) return; setPick(null); if (t.on) t.clear(); };
  const go = () => { if (t.busy === null) setPick(t.start()); };
  return (
    <CheckSec k="trk" title="트래킹" on={open} onToggle={() => { if (t.busy !== null) return; if (open) off(); setOpen(!open); }}>
      <div style={GRID}>
        <Tile k="trk-none" label="없음" on={!on} onClick={off}><None /></Tile>
        <Tile k="trk-motion" label="모션 추적" on={on} onClick={go}>{PersonIcon}</Tile>
      </div>
      {(pick || t.busy !== null) && <div data-trk="" style={{ marginTop: 12, fontSize: 12.5, color: C.sel }}>{t.busy !== null ? `따라가는 중 ${Math.round(t.busy * 100)}%` : "화면에서 따라갈 곳을 누르세요"}</div>}
    </CheckSec>
  );
}
