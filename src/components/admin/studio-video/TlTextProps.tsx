"use client";

// 타임라인 편집 — 텍스트 속성 [기본] (캡컷처럼, 2026-12-24 사장님 "텍스트도 캡컷과 같이")
//  캡컷과 같은 순서: 글 상자 · 글꼴 · 글꼴 크기 · 패턴(B U I) · 대소문자 · 색상 · 문자 간격 · 정렬 · 사전 설정 스타일 · 변형 · 혼합 · 획 · 배경 · 글로우 · 그림자
//  값은 텍스트 편집과 같은 Layer 칸을 그대로 쓴다 (두 화면이 같은 파일)
import { TextFxGrid } from "./TextPropsCapcut";
import React, { useEffect, useRef, useState } from "react";
import type { Layer } from "./types";
import { C, FONT, Icon } from "./ui";
import { FontPick, ColorPick } from "./Pickers";
import type { SubLook, TextLook } from "./SubPresets";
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

/** 화면 글자 칸 이름 → 메인자막 이름 (캡션을 같은 칸으로 고칠 때). 끈 것은 꺼진 값으로 — 클립만 바꿀 때 전체 모양이 비쳐 나오지 않게 */
export function layerToLook(pt: Partial<Layer>): Record<string, unknown> {
  const OFF: Record<string, unknown> = { underline: false, italic: false, align: "center", spacing: 0 };
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(pt)) o[k === "box" ? "bg" : k === "boxColor" ? "bgColor" : k === "boxOpacity" ? "bgOpacity" : k] = v === undefined && k in OFF ? OFF[k] : v;
  return o;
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

/** 글 칸 하나 — 뉴스 [이름표 · 하단 자막], 소제목 [윗줄 · 아랫줄] (2026-12-25 사장님). 누른 칸에 테두리, 그 아래 글꼴·색은 그 칸에 */
export type TextField = { id: string; label: string; value: string; rows: number; on: boolean; focus: () => void; set: (t: string) => void };
function FieldBox({ f }: { f: TextField }) {
  const [draft, setDraft] = useState<string | null>(null);
  const left = useRef<() => void>(() => {});
  useEffect(() => { left.current = () => { if (draft !== null && draft !== f.value) f.set(draft); }; });
  useEffect(() => () => left.current(), []);
  return (
    <label style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
      <span style={{ ...lab, paddingTop: 9, color: f.on ? C.text : C.sub, fontWeight: f.on ? 700 : 400 }}>{f.label}</span>
      <textarea data-field={f.id} rows={f.rows} value={draft ?? f.value} placeholder={f.id === "sub" ? "글자를 써 주세요" : f.label} onFocus={f.focus}
        onChange={(e) => setDraft(e.target.value)} onBlur={() => { left.current(); setDraft(null); }}
        onKeyDown={(e) => { if (f.rows === 1 && e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }}
        style={{ flex: 1, minWidth: 0, boxSizing: "border-box", resize: f.rows > 1 ? "vertical" : "none", padding: "7px 10px", border: `1px solid ${f.on ? C.sel : "transparent"}`, outline: "none", borderRadius: 6, background: "#2a2a2e", color: C.text, fontSize: 13, fontFamily: FONT, lineHeight: 1.5 }} />
    </label>
  );
}

export function TlTextBasic({ fields, l, patch, transform, sizeRow, top, onText, onLook, leading, onSave, lines }: { /** 글 칸이 둘일 때 (뉴스·소제목) — 큰 글 상자 대신 */ fields?: TextField[]; /** 줄 수 1·2 (캡션만) */ lines?: { v: 1 | 2; set: (n: 1 | 2) => void }; /** 맨 위 줄 — 캡션 [모든 주요 캡션에 적용] */ top?: React.ReactNode; /** 글 바꾸기를 따로 (캡션) */ onText?: (t: string) => void; onLook?: (look: SubLook) => void; /** 줄 간격 (캡션만) */ leading?: { v: number; set: (v: number, first: boolean) => void }; /** [사전 설정으로 저장] */ onSave?: () => void; l: Layer; patch: Patch; /** 변형 칸 (Editor 의 xfSec) */ transform: React.ReactNode; /** 글꼴 크기 줄 — 키프레임 ◆ 같이 (Editor 의 xfSec onlyScale) */ sizeRow?: React.ReactNode }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (v: string | null) => { if (v !== null && v !== (l.text ?? "")) { if (onText) onText(v); else patch({ text: v }, true); } };
  // 쓰다가 바로 다른 것을 고르면 칸이 사라진다 — 그때도 쓴 글을 넣는다
  const left = useRef<() => void>(() => {});
  useEffect(() => { left.current = () => commit(draft); });
  useEffect(() => () => left.current(), []);
  const outlineOn = (l.outlineWidth ?? 4) > 0;
  const glowOn = Boolean(l.glow);
  const shadowOn = (l.shadow ?? 0) > 0;
  return (
    <>
      <div style={{ padding: "4px 16px 12px", borderBottom: `1px solid ${C.line}` }}>
        {top}
        {fields ? fields.map((f) => <FieldBox key={f.id} f={f} />) : <textarea value={draft ?? l.text ?? ""} onChange={(e) => setDraft(e.target.value)}
          onBlur={() => { commit(draft); setDraft(null); }}
          rows={3} placeholder="글자를 써 주세요"
          style={{ width: "100%", boxSizing: "border-box", resize: "vertical", padding: "8px 10px", border: 0, outline: "none", borderRadius: 6, background: "#2a2a2e", color: C.text, fontSize: 13, fontFamily: FONT, lineHeight: 1.5 }} />}
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 8 }}>
          {lines && <div style={rowS}><span style={lab}>줄 수</span><span style={seg}>{([1, 2] as const).map((n) => <button key={n} type="button" onClick={() => lines.set(n)} style={segBtn(lines.v === n, 40)}>{n}줄</button>)}</span></div>}
          <div style={rowS}><span style={lab}>글꼴</span><div style={{ flex: 1, minWidth: 0 }}><FontPick value={l.font} onChange={(f) => patch({ font: f }, true)} /></div></div>
          {sizeRow}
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
          {leading && <SlimRow label="줄 간격" value={Math.round(leading.v * 100)} min={90} max={250} step={5} unit="%" onChange={(v, f) => leading.set(v / 100, f)} />}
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
        <TextFxGrid flat value={layerToLook(l) as TextLook} sample={l.text || ""} onPick={(look) => (onLook ? onLook(look as SubLook) : patch(lookToLayer(look as Partial<SubLook>), true))} />
      </Sec>
      {transform}
      <CheckSec key={"획" + l.id} title="획" on={outlineOn} onToggle={(v) => patch(v ? { outlineWidth: 4, outline: l.outline || "#000000" } : { outlineWidth: 0 }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.outline || "#000000"} onChange={(c) => patch({ outline: c }, true)} /></div>
        <SlimRow label="두께" value={l.outlineWidth ?? 4} min={0} max={20} step={1} onChange={(v, f) => patch({ outlineWidth: v }, f)} />
      </CheckSec>
      <CheckSec key={"배경" + l.id} title="배경" on={Boolean(l.box)} onToggle={(v) => patch({ box: v, ...(v && !l.boxColor ? { boxColor: "#000000", boxOpacity: 0.7 } : {}) }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.boxColor || "#000000"} onChange={(c) => patch({ boxColor: c }, true)} /></div>
        <SlimRow label="불투명도" value={Math.round((l.boxOpacity ?? 0.7) * 100)} min={0} max={100} step={1} unit="%" onChange={(v, f) => patch({ boxOpacity: v / 100 }, f)} />
      </CheckSec>
      <CheckSec key={"글로우" + l.id} title="글로우" on={glowOn} onToggle={(v) => patch({ glow: v ? "#00E5FF" : "" }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.glow || "#00E5FF"} onChange={(c) => patch({ glow: c }, true)} /></div>
        <SlimRow label="크기" value={Math.round((l.glowSize ?? 1) * 100)} min={20} max={300} step={5} unit="%" onChange={(v, f) => patch({ glowSize: v / 100 }, f)} />
      </CheckSec>
      <CheckSec key={"그림자" + l.id} title="그림자" on={shadowOn} onToggle={(v) => patch(v ? { shadow: 0.06, shadowColor: l.shadowColor || "#000000" } : { shadow: 0 }, true)}>
        <div style={rowS}><span style={lab}>색상</span><ColorPick value={l.shadowColor || "#000000"} onChange={(c) => patch({ shadowColor: c }, true)} /></div>
        <SlimRow label="거리" value={Math.round((l.shadow ?? 0.06) * 100)} min={0} max={30} step={1} onChange={(v, f) => patch({ shadow: v / 100 }, f)} />
      </CheckSec>
      {onSave && (
        <div style={{ position: "sticky", bottom: 0, display: "flex", justifyContent: "flex-end", padding: "9px 16px", background: C.panel, borderTop: `1px solid ${C.line}` }}>
          <button type="button" onClick={onSave} title="왼쪽 [텍스트 › 내 보관함 › 내 설정]에 담아요" style={{ height: 30, padding: "0 14px", border: 0, borderRadius: 6, background: C.sel, color: C.selText, fontSize: 12.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>사전 설정으로 저장</button>
        </div>
      )}
    </>
  );
}

