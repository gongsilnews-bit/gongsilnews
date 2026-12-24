"use client";

// 타임라인 편집 — 텍스트 속성 [기본] (캡컷처럼, 2026-12-24 사장님 "텍스트도 캡컷과 같이")
//  글 상자 · 글꼴 · 패턴(B U I) · 대소문자 · 색상 · 문자 간격 · 정렬 · 사전 설정 스타일 · 변형 · 획 · 배경 · 글로우 · 그림자
//  값은 텍스트 편집과 같은 Layer 칸을 그대로 쓴다 (두 화면이 같은 파일)
import React, { useState } from "react";
import type { Layer } from "./types";
import { C, FONT, Icon } from "./ui";
import { FontPick, ColorPick } from "./Pickers";
import { SubPresetGrid, type SubLook } from "./SubPresets";
import { Sec, SlimRow } from "./TimelineProps";

type Patch = (p: Partial<Layer>, first?: boolean) => void;

const rowS: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, minHeight: 36 };
const lab: React.CSSProperties = { width: 62, flexShrink: 0, fontSize: 12.5, color: C.sub };
const seg: React.CSSProperties = { display: "inline-flex", gap: 2, padding: 3, borderRadius: 6, background: "#2a2a2e" };
const segBtn = (on: boolean, w = 30): React.CSSProperties => ({ minWidth: w, height: 24, padding: "0 6px", border: 0, borderRadius: 4, background: on ? "#4a4a52" : "transparent", color: on ? "#fff" : C.text, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" });

/** 사전 설정 모양(메인텍스트 이름) → 화면 글자 칸 이름 */
export function lookToLayer(look: Partial<SubLook>): Partial<Layer> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(look)) {
    if (k === "leading" || k === "tag" || k === "tagColor") continue;
    o[k === "bg" ? "box" : k === "bgColor" ? "boxColor" : k === "bgOpacity" ? "boxOpacity" : k] = v;
  }
  return o as Partial<Layer>;
}

/** 체크 상자 달린 접는 칸 — 획·배경·글로우·그림자 (캡컷처럼) */
function CheckSec({ title, on, onToggle, children }: { title: string; on: boolean; onToggle: (v: boolean) => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(on);
  return (
    <div style={{ borderBottom: `1px solid ${C.line}`, padding: "12px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input type="checkbox" checked={on} onChange={(e) => { onToggle(e.target.checked); if (e.target.checked) setOpen(true); }} style={{ width: 15, height: 15, accentColor: C.sel, cursor: "pointer", margin: 0 }} />
        <button type="button" onClick={() => setOpen(!open)} style={{ display: "flex", alignItems: "center", gap: 5, padding: 0, border: 0, background: "transparent", color: on ? C.text : C.sub, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
          {title}<span style={{ display: "flex", transform: open ? "rotate(-90deg)" : "rotate(90deg)", color: C.dim }}><Icon name="chevron" size={11} /></span>
        </button>
      </div>
      {open && <div style={{ marginTop: 8, opacity: on ? 1 : 0.45, pointerEvents: on ? undefined : "none" }}>{children}</div>}
    </div>
  );
}

export function TlTextBasic({ l, patch, transform }: { l: Layer; patch: Patch; /** 변형 칸 (Editor 의 xfSec) */ transform: React.ReactNode }) {
  const [draft, setDraft] = useState<string | null>(null);
  const outlineOn = (l.outlineWidth ?? 4) > 0;
  const glowOn = Boolean(l.glow);
  const shadowOn = (l.shadow ?? 0) > 0;
  return (
    <>
      <div style={{ padding: "4px 16px 12px", borderBottom: `1px solid ${C.line}` }}>
        <textarea value={draft ?? l.text ?? ""} onChange={(e) => setDraft(e.target.value)}
          onBlur={() => { if (draft !== null && draft !== l.text) patch({ text: draft }, true); setDraft(null); }}
          rows={3} placeholder="글자를 써 주세요"
          style={{ width: "100%", boxSizing: "border-box", resize: "vertical", padding: "8px 10px", border: 0, outline: "none", borderRadius: 6, background: "#2a2a2e", color: C.text, fontSize: 13, fontFamily: FONT, lineHeight: 1.5 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 8 }}>
          <div style={rowS}><span style={lab}>글꼴</span><div style={{ flex: 1, minWidth: 0 }}><FontPick value={l.font} onChange={(f) => patch({ font: f }, true)} /></div></div>
          <div style={rowS}>
            <span style={lab}>패턴</span>
            <span style={seg}>
              <button type="button" title="굵게" onClick={() => patch({ bold: !(l.bold ?? true) }, true)} style={segBtn(l.bold ?? true)}>B</button>
              <button type="button" title="밑줄" onClick={() => patch({ underline: !l.underline || undefined }, true)} style={{ ...segBtn(Boolean(l.underline)), textDecoration: "underline" }}>U</button>
              <button type="button" title="기울임" onClick={() => patch({ italic: !l.italic || undefined }, true)} style={{ ...segBtn(Boolean(l.italic)), fontStyle: "italic" }}>I</button>
            </span>
          </div>
          <div style={rowS}>
            <span style={lab}>대소문자</span>
            <span style={seg}>
              {([["upper", "TT"], ["lower", "tt"], ["title", "Tt"]] as const).map(([k, t]) => (
                <button key={k} type="button" title="영어 글자만 바뀌어요" onClick={() => patch({ textCase: l.textCase === k ? undefined : k }, true)} style={segBtn(l.textCase === k, 36)}>{t}</button>
              ))}
            </span>
          </div>
          <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.color} onChange={(c) => patch({ color: c }, true)} /></div>
          <SlimRow label="문자 간격" value={Math.round((l.spacing ?? 0) * 100)} min={-10} max={50} step={1} onChange={(v, f) => patch({ spacing: v ? v / 100 : undefined }, f)} />
          <div style={rowS}>
            <span style={lab}>정렬</span>
            <span style={seg}>
              {([["left", "왼쪽", "M4 6h16M4 10h10M4 14h16M4 18h10"], ["center", "가운데", "M4 6h16M7 10h10M4 14h16M7 18h10"], ["right", "오른쪽", "M4 6h16M10 10h10M4 14h16M10 18h10"]] as const).map(([k, t, d]) => (
                <button key={k} type="button" title={t} onClick={() => patch({ align: k === "center" ? undefined : k }, true)} style={segBtn((l.align || "center") === k, 34)}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={d} /></svg>
                </button>
              ))}
            </span>
          </div>
        </div>
      </div>
      <Sec title="사전 설정 스타일">
        <SubPresetGrid value={{}} noNote groups={["기본"]} sample="Aa" onPick={(look) => patch(lookToLayer(look), true)} />
      </Sec>
      {transform}
      <CheckSec title="획" on={outlineOn} onToggle={(v) => patch(v ? { outlineWidth: 4, outline: l.outline || "#000000" } : { outlineWidth: 0 }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.outline || "#000000"} onChange={(c) => patch({ outline: c }, true)} /></div>
        <SlimRow label="두께" value={l.outlineWidth ?? 4} min={0} max={20} step={1} onChange={(v, f) => patch({ outlineWidth: v }, f)} />
      </CheckSec>
      <CheckSec title="배경" on={Boolean(l.box)} onToggle={(v) => patch({ box: v, ...(v && !l.boxColor ? { boxColor: "#000000", boxOpacity: 0.7 } : {}) }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.boxColor || "#000000"} onChange={(c) => patch({ boxColor: c }, true)} /></div>
        <SlimRow label="불투명도" value={Math.round((l.boxOpacity ?? 0.7) * 100)} min={0} max={100} step={1} unit="%" onChange={(v, f) => patch({ boxOpacity: v / 100 }, f)} />
      </CheckSec>
      <CheckSec title="글로우" on={glowOn} onToggle={(v) => patch({ glow: v ? "#00E5FF" : "" }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.glow || "#00E5FF"} onChange={(c) => patch({ glow: c }, true)} /></div>
        <SlimRow label="크기" value={Math.round((l.glowSize ?? 1) * 100)} min={20} max={300} step={5} unit="%" onChange={(v, f) => patch({ glowSize: v / 100 }, f)} />
      </CheckSec>
      <CheckSec title="그림자" on={shadowOn} onToggle={(v) => patch(v ? { shadow: 0.06, shadowColor: l.shadowColor || "#000000" } : { shadow: 0 }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.shadowColor || "#000000"} onChange={(c) => patch({ shadowColor: c }, true)} /></div>
        <SlimRow label="거리" value={Math.round((l.shadow ?? 0.06) * 100)} min={0} max={30} step={1} onChange={(v, f) => patch({ shadow: v / 100 }, f)} />
      </CheckSec>
    </>
  );
}

