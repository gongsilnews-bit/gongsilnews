"use client";

// 타임라인 편집 속성 칸 (캡컷·프리미어처럼, 2026-10-20 사장님) — 텍스트 편집 속성 칸과 따로. 작고 촘촘하게
//  위: 고른 것 이름 + 탭 · [기본] = 변형(크기·위치·회전·진하기, 항목마다 ‹ ◇ › ↺) + 정렬 6 + 시간 + 소리
//  다른 탭은 텍스트 편집의 칸 내용을 그대로 작게 (글꼴·스티커·필터·애니메이션 …)
import React, { useRef, useState } from "react";
import type { KfProp } from "./types";
import { C, FONT, Icon } from "./ui";

// 2026-12-24 사장님 "속성 캡컷과 같이" — 줄 넉넉히, 숫자 칸은 테두리 없는 어두운 상자 + ▴▾, 막대는 가는 선 + 흰 동그라미
const FS = 12.5;
export const rowS: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, minHeight: 36 };
export const lab: React.CSSProperties = { width: 62, flexShrink: 0, fontSize: FS, color: C.sub };
const numIn: React.CSSProperties = { width: 58, height: 28, padding: "0 6px", borderRadius: 4, border: 0, outline: "none", background: "#2a2a2e", color: C.text, fontSize: FS, fontFamily: FONT, textAlign: "center", fontVariantNumeric: "tabular-nums" };
const SLIM_CSS = `.gsv-slim{-webkit-appearance:none;appearance:none;background:transparent;height:16px;cursor:pointer}
.gsv-slim::-webkit-slider-runnable-track{height:2px;border-radius:1px;background:linear-gradient(to right,#d9d9dc var(--p),#4a4a50 var(--p))}
.gsv-slim::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-5px;border-radius:50%;background:#fff;border:0;box-shadow:0 0 0 1px rgba(0,0,0,.25)}
.gsv-step{width:14px;height:13px;padding:0;border:0;background:transparent;color:#8a8a90;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:8px;line-height:1}
.gsv-step:hover{color:#fff}`;

/** 숫자 칸 — 쓰고 엔터·벗어나면 바꾸기, 위아래 화살표 = 1씩 (Shift = 10씩), 끌어서 바꾸기 */
export function Num({ value, onChange, step = 1, min, max, unit, width, digits = 0, tight }: { /** 숫자만 (좁은 자리) */ tight?: boolean; value: number; onChange: (v: number, first: boolean) => void; step?: number; min?: number; max?: number; unit?: string; width?: number; digits?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (v: number) => Math.max(min ?? -1e9, Math.min(max ?? 1e9, v));
  const show = draft ?? (Number.isFinite(value) ? value.toFixed(digits) : "");
  const commit = () => {
    if (draft === null) return;
    const v = Number(draft);
    setDraft(null);
    if (Number.isFinite(v)) onChange(clamp(v), true);
  };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 0, background: "#2a2a2e", borderRadius: 4, paddingRight: 2 }}>
      <input value={show} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") { commit(); (e.target as HTMLInputElement).blur(); }
          else if (e.key === "Escape") setDraft(null);
          else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const d = (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
            setDraft(null);
            onChange(clamp(+(value + d).toFixed(4)), true);
          }
        }}
        style={{ ...numIn, width: width ?? numIn.width }} />
      {!tight && <><span style={{ width: 12, fontSize: 11, color: C.dim, textAlign: "center", flexShrink: 0 }}>{unit || ""}</span>{/* 단위 자리는 늘 같은 폭 — 숫자 칸 줄이 맞게 (2026-12-24 "언발란스") */}
      <span style={{ display: "flex", flexDirection: "column" }}>
        <button type="button" className="gsv-step" tabIndex={-1} onClick={() => onChange(clamp(+(value + step).toFixed(4)), true)}>▲</button>
        <button type="button" className="gsv-step" tabIndex={-1} onClick={() => onChange(clamp(+(value - step).toFixed(4)), true)}>▼</button>
      </span></>}
    </span>
  );
}

/** 막대 (작게) — 끄는 동안 되돌리기 한 번 */
export function Slim({ value, min, max, step, onChange }: { value: number; min: number; max: number; step: number; onChange: (v: number, first: boolean) => void }) {
  const first = React.useRef(true);
  const v = Math.max(min, Math.min(max, value));
  return <input type="range" className="gsv-slim" min={min} max={max} step={step} value={v} onPointerDown={() => { first.current = true; }}
    onChange={(e) => { onChange(Number(e.target.value), first.current); first.current = false; }} style={{ flex: 1, minWidth: 40, ["--p" as string]: `${((v - min) / (max - min || 1)) * 100}%` } as React.CSSProperties} />;
}

/** ‹ ◇ › ↺ — 앞 점·이 시각 점 찍기/빼기·다음 점·처음대로 */
export function KeyBtns({ any, at, can, onPrev, onToggle, onNext, onReset, noReset }: { noReset?: boolean; any: boolean; at: boolean; can: boolean; onPrev: () => void; onToggle: () => void; onNext: () => void; onReset: () => void }) {
  const b = (title: string, node: React.ReactNode, fn: () => void, dis = false, color?: string): React.ReactNode => (
    <button type="button" title={title} onClick={fn} disabled={dis}
      style={{ width: 18, height: 24, padding: 0, border: 0, background: "transparent", color: color || C.text, opacity: dis ? 0.4 : 1, cursor: dis ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, lineHeight: 1, fontFamily: FONT }}>{node}</button>
  );
  return (
    <span style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
      {b("앞 키프레임으로", "‹", onPrev, !any)}
      {b(at ? "이 시각 키프레임 빼기" : can ? "이 시각에 키프레임 찍기 (이 항목만)" : "재생 막대를 고른 것이 나오는 곳에 두세요", <Icon name={at ? "diamondFill" : "diamond"} size={17} />, onToggle, !can, at ? C.sel : undefined)}
      {b("다음 키프레임으로", "›", onNext, !any)}
      {!noReset && b("처음대로", <Icon name="undo" size={13} />, onReset)}
    </span>
  );
}

export type XfRead = { show: Record<KfProp, number>; any: Record<KfProp, boolean>; at: Record<KfProp, boolean> };

/**
 * 변형 칸 — 크기 · 위치 X·Y · 회전 · 진하기 + 정렬 6
 *  can = 재생 막대가 나오는 구간 안 (점을 찍을 수 있음) · onSet(값, first) · onToggle(항목) · onSeekKey(항목, 방향) · base = 처음대로 값
 */
export function Transform({ rd, can, onSet, onToggle, onSeekKey, base, onAlign, noOpacity, onlyOpacity, noScale, onlyScale, sizeLabel = "크기", px, uni }: {
  /** 완성 영상 가로·세로(px) — 위치를 캡컷처럼 가운데 0 으로 */
  px: [number, number];
  /** 균일한 크기 조정 — on 이면 한 막대, 끄면 너비·높이 따로 (sy = 높이 배율) */
  uni?: { on: boolean; sy: number; onToggle: () => void; onSy: (sy: number, first: boolean) => void; onWidth: (s: number, first: boolean) => void };
  rd: XfRead;
  can: boolean;
  onSet: (v: Partial<Record<KfProp, number>>, first: boolean) => void;
  onToggle: (q: KfProp) => void;
  onSeekKey: (q: KfProp, dir: -1 | 1) => void;
  base: Record<KfProp, number>;
  onAlign?: (a: "l" | "ch" | "r" | "t" | "cv" | "b") => void;
  noOpacity?: boolean;
  /** 불투명도 한 줄만 (캡컷 [혼합] 칸) */
  onlyOpacity?: boolean;
  /** 크기 줄 빼기 / 크기 한 줄만 (텍스트 글꼴 크기) */
  noScale?: boolean;
  onlyScale?: boolean;
  sizeLabel?: string;
}) {
  const kb = (q: KfProp) => <KeyBtns noReset any={rd.any[q]} at={rd.at[q]} can={can} onPrev={() => onSeekKey(q, -1)} onNext={() => onSeekKey(q, 1)} onToggle={() => onToggle(q)} onReset={() => onSet({ [q]: base[q] }, true)} />;
  if (onlyOpacity) return (
    <div style={rowS}>
      <span style={lab}>불투명도</span>
      <Slim value={rd.show.o} min={0} max={100} step={1} onChange={(v, f) => onSet({ o: v }, f)} />
      <Num value={rd.show.o} onChange={(v, f) => onSet({ o: v }, f)} min={0} max={100} unit="%" />
      {kb("o")}
    </div>
  );
  const sizeEl = (
    <div style={rowS}>
      <span style={lab}>{sizeLabel}</span>
      <Slim value={rd.show.s} min={1} max={400} step={1} onChange={(v, f) => onSet({ s: v }, f)} />
      <Num value={rd.show.s} onChange={(v, f) => onSet({ s: v }, f)} min={1} max={2000} unit="%" />
      {kb("s")}
    </div>
  );
  if (onlyScale) return sizeEl;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {!noScale && (!uni || uni.on) && sizeEl}
      {!noScale && uni && !uni.on && <>
        <div style={rowS}><span style={lab}>너비</span><Slim value={rd.show.s} min={1} max={400} step={1} onChange={uni.onWidth} /><Num value={rd.show.s} onChange={uni.onWidth} min={1} max={2000} unit="%" />{kb("s")}</div>
        <div style={rowS}><span style={lab}>높이</span><Slim value={rd.show.s * uni.sy} min={1} max={400} step={1} onChange={(v, f) => uni.onSy(v / Math.max(0.1, rd.show.s), f)} /><Num value={rd.show.s * uni.sy} onChange={(v, f) => uni.onSy(v / Math.max(0.1, rd.show.s), f)} min={1} max={2000} unit="%" /><span style={{ width: 54, flexShrink: 0 }} /></div>
      </>}
      {uni && (
        <div style={rowS}>
          <span style={{ ...lab, width: "auto", flex: 1 }}>균일한 크기 조정</span>
          <button type="button" role="switch" aria-checked={uni.on} data-toggle="uniform" onClick={uni.onToggle} style={{ width: 36, height: 18, padding: 2, border: 0, borderRadius: 9, background: uni.on ? C.sel : "#55555c", cursor: "pointer", display: "flex", justifyContent: uni.on ? "flex-end" : "flex-start" }}><span style={{ width: 14, height: 14, borderRadius: 7, background: "#fff" }} /></button>
        </div>
      )}
      {/* 위치 — 캡컷처럼 한 줄에 X·Y, 가운데가 0 (위가 +) */}
      <div style={rowS}>
        <span style={lab}>위치</span>
        <span style={xy} data-pos="x"><span style={xyL}>X</span><Num value={Math.round((rd.show.x / 100 - 0.5) * px[0])} onChange={(v, f) => onSet({ x: (v / px[0] + 0.5) * 100 }, f)} width={46} /></span>
        <span style={xy} data-pos="y"><span style={xyL}>Y</span><Num value={Math.round((0.5 - rd.show.y / 100) * px[1])} onChange={(v, f) => onSet({ y: (0.5 - v / px[1]) * 100 }, f)} width={46} /></span>
        <span style={{ flex: 1 }} />
        <KeyBtns noReset any={rd.any.x || rd.any.y} at={rd.at.x || rd.at.y} can={can} onPrev={() => onSeekKey(rd.any.x ? "x" : "y", -1)} onNext={() => onSeekKey(rd.any.x ? "x" : "y", 1)} onToggle={() => { const on = rd.at.x || rd.at.y; for (const q of ["x", "y"] as const) if (rd.at[q] === on) onToggle(q); }} onReset={() => {}} />
      </div>
      <div style={rowS}>
        <span style={lab}>회전</span>
        <Num value={rd.show.r} onChange={(v, f) => onSet({ r: v }, f)} step={1} digits={2} unit="°" width={64} />
        <Dial r={rd.show.r} onChange={(v, f) => onSet({ r: v }, f)} />
        <span style={{ flex: 1 }} />
        {kb("r")}
      </div>
      {!noOpacity && (
        <div style={rowS}>
          <span style={lab}>진하기</span>
          <Slim value={rd.show.o} min={0} max={100} step={1} onChange={(v, f) => onSet({ o: v }, f)} />
          <Num value={rd.show.o} onChange={(v, f) => onSet({ o: v }, f)} min={0} max={100} unit="%" />
          {kb("o")}
        </div>
      )}
      {onAlign && (
        <div style={{ display: "flex", padding: 3, borderRadius: 6, background: "#2a2a2e", marginTop: 4 }}>
          {([["l", "tlAlignL", "왼쪽 끝에"], ["ch", "tlAlignCH", "가로 가운데"], ["r", "tlAlignR", "오른쪽 끝에"], ["t", "tlAlignT", "위 끝에"], ["cv", "tlAlignCV", "세로 가운데"], ["b", "tlAlignB", "아래 끝에"]] as const).map(([a, ic, t]) => (
            <button key={a} type="button" title={t} onClick={() => onAlign(a)}
              style={{ flex: 1, height: 24, padding: 0, border: 0, borderRadius: 4, background: "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={ic} size={15} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
const xy: React.CSSProperties = { display: "inline-flex", alignItems: "center", background: "#2a2a2e", borderRadius: 4, paddingLeft: 8 };
const xyL: React.CSSProperties = { fontSize: 11.5, color: C.dim };
/** 회전 다이얼 — 끌어서 돌리기 */
export function Dial({ r, onChange }: { r: number; onChange: (v: number, first: boolean) => void }) {
  return (
    <span title="끌어서 돌리기" onPointerDown={(e) => {
      e.preventDefault();
      const b = e.currentTarget.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      let first = true;
      const mv = (ev: PointerEvent) => { onChange(Math.round((Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI), first); first = false; };
      const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
    }} style={{ width: 20, height: 20, marginLeft: 8, borderRadius: 10, border: "1.5px solid #77777e", position: "relative", cursor: "grab", touchAction: "none", boxSizing: "border-box" }}>
      <span style={{ position: "absolute", left: "50%", top: "50%", width: 7, height: 1.5, marginTop: -0.75, background: "#fff", transformOrigin: "0 50%", transform: `rotate(${r}deg)` }} />
    </span>
  );
}

/** 시간 — 시작·길이·끝 (초) */
export function TimeBox({ s, e, total, onChange, lenOnly }: { s: number; e: number; total: number; onChange?: (s: number, e: number, first: boolean) => void; lenOnly?: boolean }) {
  // 길이 막대 — 기본 30초까지, 더 길면 그 길이까지 (끄는 동안 눈금이 바뀌지 않게 커지기만 한다)
  const [mx, setMx] = useState(30), len = e - s;
  if (len > mx + 0.05) setMx(Math.ceil(len));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {!lenOnly && (
        <div style={rowS}>
          <span style={lab}>시작</span>
          <Num value={s} digits={2} step={0.1} min={0} max={total} unit="초" onChange={(v) => onChange?.(v, v + (e - s), true)} />
          <span style={{ ...lab, width: 30, marginLeft: 6 }}>끝</span>
          <Num value={e} digits={2} step={0.1} min={0} max={total} unit="초" onChange={(v) => onChange?.(s, Math.max(s + 0.1, v), true)} />
        </div>
      )}
      <div style={rowS}>
        <span style={lab}>길이</span>
        <Slim value={len} min={0.5} max={mx} step={0.1} onChange={(v, f) => onChange?.(s, s + v, f)} />
        <Num value={len} digits={2} step={0.1} min={0.1} unit="초" onChange={(v) => onChange?.(s, s + Math.max(0.1, v), true)} />
      </div>
    </div>
  );
}

/** 섹션 (접기) */
export function Sec({ title, children, right, open = true }: { title: string; children: React.ReactNode; right?: React.ReactNode; open?: boolean }) {
  const [o, setO] = useState(open);
  return (
    <div style={{ borderBottom: `1px solid ${C.line}`, padding: "14px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: o ? 8 : 0 }}>
        <button type="button" onClick={() => setO(!o)} style={{ display: "flex", alignItems: "center", gap: 5, padding: 0, border: 0, background: "transparent", color: C.text, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
          {title}<span style={{ display: "flex", transform: o ? "rotate(-90deg)" : "rotate(90deg)", color: C.dim }}><Icon name="chevron" size={11} /></span>
        </button>
        <span style={{ flex: 1 }} />
        {right}
      </div>
      {o && children}
    </div>
  );
}

/** 막대 한 줄 (이름 · 막대 · 숫자) — 소리 크기 등 */
/** 애니메이션 길이 — 캡컷처럼 왼쪽 손잡이 = 인, 오른쪽 손잡이 = 아웃 (2026-12-25 사장님). T = 나와 있는 길이 */
export function AnimLenRow({ T, i, o, onChange, onEnd }: { /** 길이를 다 정했을 때 — 그 부분을 틀어 본다 */ onEnd?: (k: "in" | "out") => void; T: number; /** 없으면 그쪽은 안 켠 것 */ i?: number; o?: number; onChange: (i: number | undefined, o: number | undefined, first: boolean) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const put = (k: "i" | "o", v: number, first: boolean) => {
    const x = +Math.max(0.1, Math.min(Math.max(0.1, T - ((k === "i" ? o : i) ?? 0)), v)).toFixed(2);
    onChange(k === "i" ? x : i, k === "o" ? x : o, first);
  };
  const drag = (k: "i" | "o") => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    let first = true;
    const mv = (ev: PointerEvent) => {
      const r = bar.current?.getBoundingClientRect();
      if (!r) return;
      const t = ((ev.clientX - r.left) / Math.max(1, r.width)) * T;
      put(k, k === "i" ? t : T - t, first); first = false;
    };
    const up = () => { window.removeEventListener("pointermove", mv); if (!first) onEnd?.(k === "i" ? "in" : "out"); };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up, { once: true });
  };
  const pc = (v: number) => `${Math.max(0, Math.min(1, v / Math.max(0.01, T))) * 100}%`;
  const knob = (k: "i" | "o", v: number) => (
    <span key={k} data-animlen={k} onPointerDown={drag(k)} title={k === "i" ? "인 길이" : "아웃 길이"}
      style={{ position: "absolute", [k === "i" ? "left" : "right"]: pc(v), top: k === "i" ? 0 : 9, width: 10, height: 13, [k === "i" ? "marginLeft" : "marginRight"]: -5, borderRadius: 3, background: "#fff", cursor: "ew-resize", touchAction: "none" }} />
  );
  return (
    <div style={{ ...rowS, padding: "8px 16px", gap: 8 }}>
      <span style={{ ...lab, width: "auto" }}>길이</span>
      {i !== undefined && <Num value={i} digits={1} step={0.1} min={0.1} max={T} unit="s" onChange={(v, f) => { put("i", v, f); onEnd?.("in"); }} />}
      <div ref={bar} style={{ position: "relative", flex: 1, minWidth: 40, height: 22, margin: "0 6px" }}>
        <span style={{ position: "absolute", left: 0, right: 0, top: 10, height: 2, borderRadius: 1, background: "#55555c" }} />
        {i !== undefined && <span style={{ position: "absolute", left: 0, width: pc(i), top: 10, height: 2, background: "#fff" }} />}
        {o !== undefined && <span style={{ position: "absolute", right: 0, width: pc(o), top: 10, height: 2, background: "#fff" }} />}
        {i !== undefined && knob("i", i)}{o !== undefined && knob("o", o)}
      </div>
      {o !== undefined && <Num value={o} digits={1} step={0.1} min={0.1} max={T} unit="s" onChange={(v, f) => { put("o", v, f); onEnd?.("out"); }} />}
    </div>
  );
}
export function SlimRow({ label, value, min, max, step, unit, digits = 0, onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; digits?: number; onChange: (v: number, first: boolean) => void }) {
  return (
    <div style={rowS}>
      <span style={lab}>{label}</span>
      <Slim value={value} min={min} max={max} step={step} onChange={onChange} />
      <Num value={value} onChange={onChange} min={min} max={max} step={step} unit={unit} digits={digits} />
    </div>
  );
}

/** 칩 단추 (작게) */
export function Chip({ on, children, onClick, title }: { on?: boolean; children: React.ReactNode; onClick: () => void; title?: string }) {
  return (
    <button type="button" onClick={onClick} title={title}
      style={{ height: 28, padding: "0 10px", borderRadius: 5, border: 0, background: on ? "#3a3a40" : "#2a2a2e", color: on ? "#fff" : C.sub, fontSize: FS, fontWeight: 600, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4 }}>{children}</button>
  );
}

/**
 * 속성 칸 틀 — 제목 · 탭 · 내용. tabs[i].embed = 텍스트 편집 칸을 작게 그대로 (zoom)
 */
type PTab = { id: string; label: string; node: React.ReactNode; embed?: boolean };
export function PropsFrame({ title, icon, tabs: tabs0, empty, onClose, groups, initGroup, bare, onGroup }: { /** 큰 탭을 바꿀 때 (다른 자막을 골라도 보던 탭 그대로 두려고) */ onGroup?: (id: string) => void; title: string; icon: string; tabs: PTab[]; empty?: boolean; onClose?: () => void; /** 제목 줄 없이 안쪽 칸이 맨 위 */ bare?: boolean; /** 큰 탭 (캡컷처럼 동영상·오디오·속도·조정, 2026-12-24) — 있으면 그 안의 탭을 작은 탭으로 */ groups?: { id: string; label: string; tabs: PTab[] }[]; initGroup?: string }) {
  const [grp, setGrp] = useState(initGroup || groups?.[0]?.id || "");
  const curG = groups?.find((g) => g.id === grp) || groups?.[0];
  const tabs = curG ? curG.tabs : tabs0;
  const [tab, setTab] = useState(tabs[0]?.id || "");
  const cur = tabs.find((t) => t.id === tab) || tabs[0];
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", minHeight: 0, background: C.panel, color: C.text, fontFamily: FONT }}>
      <style>{SLIM_CSS}</style>
      {/* 큰 분류가 있으면 제목 줄 없이 그 탭이 맨 위 (캡컷처럼, 2026-12-24) */}
      {!bare && !(groups && groups.length > 0 && !empty) && <div style={{ display: "flex", alignItems: "center", gap: 6, height: 34, padding: "0 16px", flexShrink: 0 }}>
        <span style={{ display: "flex", color: C.dim }}><Icon name={icon} size={14} /></span>
        <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 600, color: C.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
        {onClose && <button type="button" onClick={onClose} title="고르기 풀기" style={{ border: 0, background: "transparent", color: C.dim, cursor: "pointer", display: "flex" }}><Icon name="close" size={14} /></button>}
      </div>}
      {groups && groups.length > 0 && !empty && (
        <div title={title} style={{ display: "flex", alignItems: "flex-end", gap: 0, padding: "0 6px", height: 40, borderBottom: `1px solid ${C.line}`, marginBottom: 8, flexShrink: 0, overflowX: "auto", scrollbarWidth: "none" }}>
          {groups.map((g) => {
            const on = curG?.id === g.id;
            return <button key={g.id} type="button" onClick={() => { setGrp(g.id); onGroup?.(g.id); setTab(g.tabs[0]?.id || ""); }}
              style={{ height: 34, padding: "0 7.5px", border: 0, borderBottom: `2px solid ${on ? C.sel : "transparent"}`, background: "transparent", color: on ? C.sel : C.text, fontSize: 13, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>{g.label}</button>;
          })}
        </div>
      )}
      {empty ? (
        <div style={{ padding: 16, fontSize: 12, color: C.dim, lineHeight: 1.7 }}>타임라인이나 미리보기에서 클립·글자·그래픽·자막·소리를 누르면 여기에 속성이 나와요.<br />Ctrl 을 누르고 누르면 여러 개를 고를 수 있어요.</div>
      ) : (
        <>
          {tabs.length > 1 && (
            <div style={{ display: "flex", gap: 2, margin: "0 16px 6px", padding: 3, borderRadius: 7, background: "#26262a", flexShrink: 0, overflowX: "auto" }}>
              {tabs.map((t) => (
                <button key={t.id} type="button" onClick={() => setTab(t.id)}
                  style={{ flex: 1, height: 28, padding: "0 10px", border: 0, borderRadius: 5, background: cur?.id === t.id ? "#3c3c42" : "transparent", color: cur?.id === t.id ? "#fff" : C.sub, fontSize: 12.5, fontWeight: cur?.id === t.id ? 700 : 500, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>{t.label}</button>
              ))}
            </div>
          )}
          <div style={{ flex: 1, minHeight: 0, overflowY: cur?.embed ? "hidden" : "auto", display: "flex", flexDirection: "column" }}>
            {cur?.embed ? <Embed>{cur.node}</Embed> : cur?.node}
          </div>
        </>
      )}
    </div>
  );
}

/** 텍스트 편집 칸(380px)을 작게 그대로 넣기 — 전문가용 촘촘한 크기 */
export const EMBED_ZOOM = 0.84;
export function Embed({ children, noHead }: { children: React.ReactNode; noHead?: boolean }) {
  return (
    <div className={noHead ? "gsv-embed nohead" : "gsv-embed"} style={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden" }}>
      <style>{`.gsv-embed > div > aside { width: 100% !important; border-left: 0 !important; height: 100%; } .gsv-embed.nohead > div > aside > div:first-child { display: none !important; } .gsv-embed .gsv-wide { display: none !important; }`}</style>
      <div style={{ zoom: EMBED_ZOOM, width: "100%", height: "100%", display: "flex" } as React.CSSProperties}>{children}</div>
    </div>
  );
}
