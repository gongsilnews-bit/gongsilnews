"use client";

// 글자 칸 — 캡컷처럼 탭으로 (회의 3-28, 2026-10-19 사장님)
//  ① 텍스트 (기본 · 디자인 · 내 설정 = 모양만)  ② 애니메이션 (인 · 아웃 · 반복 · 효과음)  ③ 템플릿 (꾸민 글자 · 예능 자막 · 내 템플릿 = 모양 + 움직임)
//  (2026-10-20 사장님: 텍스트를 만들고 → 애니메이션을 입히고 → 템플릿으로. 말풍선은 스티커로)
//  메인텍스트·화면 글자가 같이 쓴다. 어느 탭에서나 맨 아래 [사전 설정으로 저장]
import React, { useEffect, useState } from "react";
import type { LayerAnim } from "./types";
import { DEFAULT_FONT } from "@/lib/studio-video/fonts";
import { Btn, C, FONT, Icon, Toggle, input, label } from "./ui";
import { ColorPick, FontPick, loadFont } from "./Pickers";
import { Side } from "./Panels";
import { AnimBody, type AnimBodyProps } from "./Anim";
import { effLeading, effSpacing } from "./timeline";
import { gradCss, BASIC_GROUPS, EFFECT_GROUPS, LookTile, SubPresetGrid, SUB_PRESETS, loadMyPresets, saveMyPresets, type MyPreset, type SubLook, type TextLook } from "./SubPresets";
import { FancyText, VarietyGrid } from "./Variety";
import { VARIETY_PRESETS } from "@/lib/studio-video/varietyPresets";
import { tplAnim } from "./templateAnims";
import { tplPreviewStyles } from "./tplPreviewAnim";

// 2026-10-21 사장님: 1차 탭 [내 자막] 없앰 → [디자인] 맨 앞 [내 디자인], [템플릿] 맨 앞 [내 템플릿] · 템플릿은 [텍스트] 안으로
type Tab = "text" | "anim" | "tpl"; // 2026-12-23 사장님: 템플릿은 [속성] 안이 아니라 [애니메이션] 옆 큰 탭

/** 숫자 칸 + − 단추 (캡컷 문자 간격·줄 간격처럼) */
function Stepper({ title, value, min, max, step, onChange }: { title: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)));
  const btn: React.CSSProperties = { width: 26, height: 30, border: 0, background: "transparent", color: C.sub, fontSize: 16, cursor: "pointer", padding: 0 };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      {title && <span style={{ fontSize: 12.5, color: C.sub, whiteSpace: "nowrap" }}>{title}</span>}
      <span style={{ display: "inline-flex", alignItems: "center", borderRadius: 5, border: `1px solid ${C.line2}`, background: C.card }}>
        <button type="button" onClick={() => set(value - step)} style={btn}>−</button>
        <input key={value} defaultValue={value}
          onBlur={(e) => { const n = Number(e.target.value.replace(/[^0-9-]/g, "")); if (e.target.value.trim() && Number.isFinite(n)) set(n); else e.target.value = String(value); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          style={{ width: 40, height: 30, border: 0, background: "transparent", color: C.text, textAlign: "center", fontSize: 13.5, fontFamily: FONT }} />
        <button type="button" onClick={() => set(value + step)} style={btn}>+</button>
      </span>
    </span>
  );
}
// 2026-10-21 사장님: 기본디자인·고급디자인을 [디자인] 하나로 합치고, 1차 탭 [템플릿]을 [텍스트] 안 고급디자인 자리로 내림
type Sub = "basic" | "design";
// 마지막에 보던 탭 — 다른 글자를 골라도 그대로 (앱을 켠 동안)
const last: { tab: Tab; sub: Sub } = { tab: "text", sub: "basic" };
const remember = (k: "tab" | "sub", v: string) => { (last as Record<string, string>)[k] = v; };
/** 저장 시각 — 누를 때만 부른다 */
const stamp = () => Date.now();
/** 새 글자를 넣을 때 — 칸을 [텍스트 › 기본]부터 */
export const resetTextTabs = () => { remember("tab", "text"); remember("sub", "basic"); };
/** 미리보기에서 글자를 누를 때 — 칸이 이미 열려 있어도 [텍스트 › 기본]으로 (2026-10-21 사장님) */
const FOCUS_EVT = "studio-text-basic";
export const focusTextBasic = () => { resetTextTabs(); window.dispatchEvent(new Event(FOCUS_EVT)); };

export function TextTabs({ title, kind, look, onLook, onPresetLook, basicTop, anim, bubble, onClose, footerTop, pxPer100 = 67, titleExtra, posEl, basicBottom, sample, kindTabs, newsEl, newsCount, only }: {
  /** 바깥에 큰 탭이 있을 때 — 안쪽 큰 탭 줄을 빼고 [기본·디자인·템플릿]만 (타임라인 캡컷식, 2026-12-25) */
  only?: "text";
  /** 메인텍스트 [뉴스 자막] 묶음 — 녹화와 같은 뉴스 자막 고르기 (2026-12-23). 있으면 그 묶음에서 이것을 보인다 */
  newsEl?: React.ReactNode;
  newsCount?: number;
  /** 제목 자리 — "텍스트" + 지금 고치는 것 (2026-10-25) */
  kindTabs?: React.ReactNode;
  /** 템플릿 칸 미리보기 글 — 지금 자막·글자 (2026-10-21) */
  sample?: string;
  title: string;
  /** 제목 줄 오른쪽 — 메인텍스트 적용 범위 단추 */
  titleExtra?: React.ReactNode;
  /** [기본] 색상 아래·문자 간격 위 — 메인텍스트 위치 */
  posEl?: React.ReactNode;
  /** [기본] 맨 아래 — 화면 글자 적용 범위·순서 */
  basicBottom?: React.ReactNode;
  /** 글자 크기 100% 일 때 완성 영상에서의 글자 크기 (px) — 크기를 % 대신 글자 크기 숫자로 보여 준다 */
  pxPer100?: number;
  /** 맨 아래 고정 줄 — 메인텍스트 적용 범위 [전체 적용][선택 클립 적용] (어느 탭에서나 보이게) */
  footerTop?: React.ReactNode;
  /** photo = 이미지 편집 글자 (애니메이션 탭 없음, 크기는 픽셀 그대로) */
  kind: "sub" | "layer" | "photo";
  look: TextLook;
  /** 하나씩 바꾸기 */
  onLook: (patch: TextLook) => void;
  /** 사전 설정 스타일 — 그 모양 그대로 (클립마다 따로 바꾼 모양까지 덮는다) */
  onPresetLook: (look: SubLook) => void;
  /** [텍스트 › 기본] 맨 위 — 메인텍스트: 적용 범위·이 클립 자막·보이기·위치 / 화면 글자: 글·자리·적용 범위·순서 */
  basicTop?: React.ReactNode;
  anim?: AnimBodyProps;
  /** [텍스트 › 말풍선] — 화면 글자만 */
  bubble?: React.ReactNode;
  onClose: () => void;
}) {
  const [tab, setTabS] = useState<Tab>(only ? "text" : anim && last.tab === "anim" ? "anim" : last.tab === "tpl" ? "tpl" : "text");
  const [sub, setSubS] = useState<Sub>(last.sub === "design" ? "design" : "basic");
  const setTab = (t: Tab) => { remember("tab", t); setTabS(t); };
  const setSub = (t: Sub) => { remember("sub", t); setSubS(t); };
  useEffect(() => {
    const go = () => { setTabS("text"); setSubS("basic"); };
    window.addEventListener(FOCUS_EVT, go);
    return () => window.removeEventListener(FOCUS_EVT, go);
  }, []);
  const [my, setMy] = useState<MyPreset[]>(() => loadMyPresets());
  // 내 자막 칸 글꼴 미리 받기 — 담아 온 템플릿과 똑같이 보이게 (2026-10-21 사장님)
  const [fontTick, setFontTick] = useState(0);
  useEffect(() => {
    if (!((tab === "text" && sub === "design") || tab === "tpl")) return;
    let live = true;
    const fams = [...new Set(my.map((x) => x.look.font).filter(Boolean) as string[])];
    Promise.all(fams.map((f) => loadFont(f).catch(() => {}))).then(() => { if (live) setFontTick((n) => n + 1); });
    return () => { live = false; };
  }, [tab, sub, my]);
  const [naming, setNaming] = useState<string | null>(null);

  const row: React.CSSProperties = { padding: "12px 16px", borderBottom: `1px solid ${C.line}` };
  const col: React.CSSProperties = { ...row, display: "flex", flexDirection: "column", gap: 6 };

  /** 켜고 끄는 효과 한 묶음 — 끄면 닫힘, 켜면 [색] · 두께 · 투명도 (글자 뒤 상자·그림자·빛 같은 모양) */
  const fxRow = (title: string, on: boolean, ok: boolean, offNote: string, toggle: (v: boolean) => void,
    color: string, setColor: (c: string) => void,
    thick: number, tMin: number, tMax: number, setThick: (v: number) => void,
    clear: number, setClear: (v: number) => void) => {
    const bar = (name: string, v: number, min: number, max: number, set: (x: number) => void) => (
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 44, flexShrink: 0, fontSize: 13, color: C.sub, fontWeight: 700 }}>{name}</span>
        <input type="range" min={min} max={max} step={1} value={v} onChange={(e) => set(Number(e.target.value))} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
        <Stepper title="" value={v} min={min} max={max} step={1} onChange={set} />
      </div>
    );
    return (
      <div style={{ ...col, gap: on && ok ? 10 : 0 }}>
        <div style={{ display: "flex", alignItems: "center" }} title={ok ? undefined : offNote}>
          <span style={{ ...label, flex: 1, opacity: ok ? 1 : 0.45 }}>{title}</span>
          <Toggle on={on && ok} onChange={(v) => ok && toggle(v)} />
        </div>
        {on && ok && (
          <>
            <ColorPick value={color} onChange={setColor} />
            {bar("두께", thick, tMin, tMax, setThick)}
            {bar("투명도", clear, 0, 90, setClear)}
          </>
        )}
      </div>
    );
  };
  /** 저장 — withAnim: 내 템플릿(모양 + 움직임) / 아니면 내 설정(모양만) */
  const [savedNote, setSavedNote] = useState("");
  const [lastName, setLastName] = useState(""); // 마지막에 고른 디자인·템플릿 이름 (2026-10-21 사장님: 저장 이름 = 마우스를 올리면 나오는 이름)
  const presetName = (m: { group: string; index: number }, variety = false) =>
    (variety ? VARIETY_PRESETS.find((g) => g.group === m.group)?.items[m.index]?.label : SUB_PRESETS.find((g) => g.group === m.group)?.items[m.index]?.label) || "";
  const save = (withAnim: boolean) => {
    const pick = <K extends keyof TextLook>(k: K) => look[k];
    const lk: TextLook = {};
    for (const k of ["font", "color", "outline", "outlineWidth", "bg", "bgColor", "bgOpacity", "bold", "shadow", "shadowColor", "glow", "size", "spacing", "leading", "italic", "underline", "textCase", "align", "bgPad", "shadowAlpha", "glowSize", "glowAlpha", "outlineAlpha", "textAlpha", "outline2", "outline2Width", "gradTo", "gradType", "gradAngle", "gradA", "gradB"] as (keyof TextLook)[]) {
      const v = pick(k);
      if (v !== undefined) (lk as Record<string, unknown>)[k] = v;
    }
    const am = withAnim && anim?.value && Object.keys(anim.value).length ? anim.value : undefined;
    const name = (naming || "").trim() || lastName || (withAnim ? `내 템플릿 ${my.filter((x) => x.anim).length + 1}` : `내 디자인 ${my.filter((x) => !x.anim).length + 1}`);
    const t = stamp();
    const next = [{ id: `p${t.toString(36)}`, name, look: lk, anim: am, at: t }, ...my];
    setMy(next);
    saveMyPresets(next);
    setNaming(null);
    setSavedNote(withAnim ? "[텍스트 › 템플릿 › 내 템플릿]에 저장했어요" : "[텍스트 › 디자인 › 내 디자인]에 저장했어요");
    setTimeout(() => setSavedNote(""), 2200);
  };
  /** 텍스트 › 기본 맨 아래 — 다 꾸민 모양을 [디자인 › 내 디자인]에 저장 · 애니메이션 맨 아래 — 모양 + 움직임을 [템플릿 › 내 템플릿]에 (2026-10-21 사장님) */
  const saveBoxOf = (withAnim: boolean) => (
    <div style={{ padding: "14px 16px 18px", borderTop: `1px solid ${C.line}` }}>
      {naming !== null ? (
        <div style={{ display: "flex", gap: 6 }}>
          <input value={naming} onChange={(e) => setNaming(e.target.value)} placeholder="이름 (예: 가격 강조)" maxLength={20} autoFocus
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") save(withAnim); if (e.key === "Escape") setNaming(null); }} style={{ ...input, flex: 1, minWidth: 0 }} />
          <Btn small primary onClick={() => save(withAnim)}>저장</Btn>
          <Btn small onClick={() => setNaming(null)}>그만</Btn>
        </div>
      ) : (
        <Btn primary onClick={() => setNaming(lastName)} style={{ width: "100%", justifyContent: "center" }}><Icon name="star" size={15} />{withAnim ? "내 템플릿으로 저장" : "내 디자인에 저장"}</Btn>
      )}
      <div style={{ fontSize: 12, color: savedNote ? C.accent : C.dim, marginTop: 6 }}>{savedNote || (withAnim ? "지금 모양과 움직임을 함께 [텍스트 › 템플릿 › 내 템플릿]에 담아요." : "지금 글꼴·크기·색·테두리 모양을 [디자인 › 내 디자인]에 담아요.")}</div>
    </div>
  );
  /** 템플릿 고르기 — 모양 + 어울리는 움직임 (2026-10-20 사장님) */
  /** 모양만 — 디자인 칸 (예능 자막도 이중 테두리·그라데이션 값을 비우고 덮는다) */
  const pickLook = (lk: TextLook) => {
    onPresetLook({ font: "Pretendard", color: "#FFFFFF", outline: "#000000", outlineWidth: 3, bg: false, bgColor: "#000000", bgOpacity: 0.62, bold: true, shadow: 0, shadowColor: "#000000", glow: "", outline2: undefined, outline2Width: 0, gradTo: "", gradType: undefined, gradAngle: undefined, gradA: undefined, gradB: undefined, glowSize: undefined, glowAlpha: undefined, textAlpha: undefined, shadowAlpha: undefined, outlineAlpha: undefined, ...lk } as SubLook);
  };
  const pickTpl = (lk: TextLook, m: { group: string; index: number }) => {
    pickLook(lk);
    if (anim) {
      const t = tplAnim(m.group, m.index);
      anim.onChange((x) => ({ ...x, in: t.in, out: t.out, emph: t.emph, grow: undefined, dur: t.dur } as LayerAnim), false);
    }
  };
  /** ☆ — 기본디자인·고급디자인은 모양만, 기본템플릿·예능템플릿은 모양 + 어울리는 움직임으로 [내 자막]에 담기 */
  const starOf = (withAnim: boolean) => ({
    has: (key: string) => my.some((x) => x.src === key && Boolean(x.anim) === (withAnim && Boolean(anim))),
    toggle: (key: string, lk: TextLook, m: { group: string; index: number }, label: string) => {
      const wa = withAnim && Boolean(anim);
      const hit = my.find((x) => x.src === key && Boolean(x.anim) === wa);
      let next: MyPreset[];
      if (hit) next = my.filter((x) => x.id !== hit.id);
      else {
        const t = wa ? tplAnim(m.group, m.index) : null;
        next = [{ id: `p${Date.now().toString(36)}`, name: label, look: lk, ...(t ? { anim: { in: t.in, out: t.out, emph: t.emph, dur: t.dur } as LayerAnim } : {}), at: Date.now(), src: key }, ...my];
      }
      setMy(next);
      saveMyPresets(next);
    },
  });
  const mySet = my.filter((x) => !x.anim);
  const myTpl = my.filter((x) => x.anim);
  /** 내 설정·내 템플릿 목록 + 저장 단추 */
  const myList = (list: MyPreset[], withAnim: boolean) => (
    <div style={{ padding: "14px 16px" }}>
      {/* 내 디자인은 ☆ 로만 담는다 — [지금 모양을 내 설정으로 저장] 없앰 (2026-10-21 사장님) */}
      {/* 내 디자인·내 템플릿 모두 위 저장 단추 없음 — ☆ · 텍스트 › 기본 [내 자막에 저장]으로 (2026-10-21 사장님) */}
      {/* 누르면 그 모양을 넣고 [텍스트 › 기본]으로 — 따로 된 속성 창은 없앰 (2026-10-21 사장님) */}
      {list.length ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {list.map((pr) => (
            <div key={`${pr.id}-${fontTick}`} style={{ position: "relative" }}>
              <MyTile pr={pr} sample={sample} onClick={() => { applyMy(pr); setLastName(pr.name || ""); setTab("text"); setSub("basic"); }} />
              <div style={{ fontSize: 12, color: C.sub, marginTop: 4, textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pr.anim ? "▶ " : ""}{pr.name}</div>
              <button type="button" title="지우기" onClick={() => removeMy(pr.id)}
                style={{ position: "absolute", right: 3, top: 3, width: 18, height: 18, borderRadius: 9, border: 0, background: "rgba(0,0,0,0.6)", color: "#fff", fontSize: 11, lineHeight: "18px", padding: 0, cursor: "pointer" }}>✕</button>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ fontSize: 13.5, color: C.sub, lineHeight: 1.7 }}>
          {withAnim ? <>아래 칸 오른쪽 위 ☆ 를 누르면 여기에 모여요.</> : <>아래 칸 오른쪽 위 ☆ 를 누르거나 [기본] 맨 아래 [내 디자인에 저장]을 누르면 여기에 모여요.</>}
        </div>
      )}
      <div style={{ fontSize: 12, color: C.dim, marginTop: 12 }}>이 PC 에 저장돼요.</div>
    </div>
  );
  const applyMy = (pr: MyPreset) => {
    const { size, spacing, leading, ...rest } = pr.look;
    onPresetLook({ font: "Pretendard", color: "#FFFFFF", outline: "#000000", outlineWidth: 3, bg: false, bgColor: "#000000", bgOpacity: 0.62, bold: true, shadow: 0, shadowColor: "#000000", glow: "", outline2Width: 0, gradTo: "", gradType: undefined, gradAngle: undefined, gradA: undefined, gradB: undefined, ...rest } as SubLook);
    const extra: TextLook = {};
    if (size !== undefined) extra.size = size;
    if (spacing !== undefined) extra.spacing = spacing;
    if (kind !== "layer" && leading !== undefined) extra.leading = leading;
    if (Object.keys(extra).length) onLook(extra);
    anim?.onChange(() => ({ ...(pr.anim || {}) } as LayerAnim), false);
  };
  const removeMy = (id: string) => {
    const next = my.filter((x) => x.id !== id);
    setMy(next);
    saveMyPresets(next);
  };

  const shadowOn = Number(look.shadow) > 0;
  /** 텍스트 › 기본 — 글꼴·크기·색·위치·투명도·패턴·테두리·상자·그림자·빛 (내 자막에서 고르면 위에 같은 칸이 뜬다) */
  const basicEl = (
    <>
              {basicTop}
              <div style={col}><span style={label}>글꼴</span><FontPick value={look.font} onChange={(f) => onLook({ font: f })} /></div>
              {/* 글자 크기 — % 대신 완성 영상 글자 크기 숫자로, 오른쪽에 입력 칸 (2026-10-19 사장님) */}
              {kind === "photo" ? (() => {
                // 이미지 글자 — 크기 = 픽셀 그대로 (포토샵 글자 크기와 같은 숫자)
                const px = Math.round(look.size ?? 60);
                return (
                  <div style={col}>
                    <span style={label}>글자 크기</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <input type="range" min={6} max={Math.max(400, px)} step={1} value={px} onChange={(e) => onLook({ size: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
                      <Stepper title="" value={px} min={4} max={2000} step={1} onChange={(v) => onLook({ size: v })} />
                    </div>
                  </div>
                );
              })() : (() => {
                const toPx = (pct: number) => Math.round((pct / 100) * pxPer100);
                const toPct = (px: number) => Math.max(40, Math.min(260, Math.round((px / pxPer100) * 100)));
                const px = toPx(look.size ?? 100);
                return (
                  <div style={col}>
                    <span style={label}>글자 크기</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <input type="range" min={toPx(40)} max={toPx(260)} step={1} value={px} onChange={(e) => onLook({ size: toPct(Number(e.target.value)) })} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
                      <Stepper title="" value={px} min={toPx(40)} max={toPx(260)} step={1} onChange={(v) => onLook({ size: toPct(v) })} />
                    </div>
                  </div>
                );
              })()}
              <div style={{ ...row, display: "grid", gridTemplateColumns: "72px 1fr", rowGap: 12, alignItems: "center" }}>
                <span style={label}>대소문자</span>
                <div style={{ display: "flex", gap: 6 }}>
                  {([["upper", "TT", "모두 대문자"], ["lower", "tt", "모두 소문자"], ["title", "Tt", "낱말 첫 글자만 대문자"]] as const).map(([v, t, ti]) => (
                    <button key={v} type="button" onClick={() => onLook({ textCase: look.textCase === v ? undefined : v })} title={`${ti} (영어만 · 다시 누르면 그대로)`}
                      style={{ width: 40, height: 32, borderRadius: 5, border: `1px solid ${look.textCase === v ? C.sel : C.line2}`, background: look.textCase === v ? C.sel : "transparent", color: look.textCase === v ? C.selText : C.text, fontSize: 13.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
                  ))}
                </div>
                <span style={label}>색상</span>
                <ColorPick value={look.color || "#FFFFFF"} onChange={(c) => onLook({ color: c })} />
              </div>
              {posEl}
              {/* 말머리 (옛 이름 머리 딱지, 2026-10-31 사장님) — 자막 위 왼쪽 작은 글 (NEWS·속보 …), 자막과 같이 움직인다 (2026-10-22 사장님) */}
              {kind === "photo" && /* 메인텍스트에선 뺌 (2026-12-23 사장님 "말머리 없애줘") */ (
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                  <span style={{ ...label, margin: 0, flexShrink: 0 }}>말머리</span>
                  <Toggle on={Boolean(look.tag)} onChange={(v) => onLook({ tag: v ? "NEWS" : "", ...(v && !look.tagColor ? { tagColor: "#1D4ED8" } : {}) })} />
                  {look.tag ? <>
                    <input value={look.tag} onChange={(e) => onLook({ tag: e.target.value.slice(0, 12) || " " })} onKeyDown={(e) => e.stopPropagation()} placeholder="NEWS" style={{ ...input, flex: 1, minWidth: 0, height: 32, fontSize: 13 }} />
                    <input type="color" value={(look.tagColor || "#1D4ED8").toLowerCase()} onChange={(e) => onLook({ tagColor: e.target.value.toUpperCase() })} title="말머리 색" style={{ width: 32, height: 30, padding: 0, border: `1px solid ${C.line2}`, background: "transparent", cursor: "pointer" }} />
                  </> : <span style={{ fontSize: 12, color: C.dim }}>NEWS · 속보 · 단독처럼 자막 위에 붙는 글</span>}
                </div>
              )}
              {/* 문자 간격 · 줄 간격 — [자동]이 기본(이름 오른쪽), 끌개·숫자를 움직이면 직접 값 (2026-10-19 사장님) */}
              {(() => {
                // [자동]이 켜져 있으면 닫힘. 누르면 자동이 꺼지고(지금 값 그대로) 아래에 끌개·숫자 칸이 펼쳐진다. 다시 누르면 자동으로
                const bar = (title: string, auto: boolean, v: number, min: number, max: number, set: (x: number) => void, toAuto: () => void) => (
                  <div style={{ ...col, gap: auto ? 0 : 6 }}>
                    <div style={{ display: "flex", alignItems: "center" }}>
                      <span style={{ ...label, flex: 1 }}>{title}</span>
                      <button type="button" onClick={() => (auto ? set(v) : toAuto())} title={auto ? "자동 — 글꼴·모양에 맞춰 저절로 (누르면 직접 조절)" : `눌러서 자동으로 (글꼴·모양에 맞춘 ${title})`}
                        style={{ height: 28, padding: "0 12px", borderRadius: 5, border: `1px solid ${auto ? C.sel : C.line2}`, background: auto ? C.sel : "transparent", color: auto ? C.selText : C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>자동</button>
                    </div>
                    {!auto && (
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <input type="range" min={min} max={max} step={1} value={v} onChange={(e) => set(Number(e.target.value))} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
                        <Stepper title="" value={v} min={min} max={max} step={1} onChange={set} />
                      </div>
                    )}
                  </div>
                );
                return (
                  <>
                    {bar("문자 간격", typeof look.spacing !== "number", Math.round(effSpacing(look) * 100), -10, 50, (v) => onLook({ spacing: v / 100 }), () => onLook({ spacing: undefined }))}
                    {kind !== "layer" && bar("줄 간격", typeof look.leading !== "number", Math.round((effLeading(look) / 1.25) * 100) - 100, -28, 100, (v) => onLook({ leading: Math.round(1.25 * (100 + v)) / 100 }), () => onLook({ leading: undefined }))}
                  </>
                );
              })()}
              <div style={{ ...row, display: "grid", gridTemplateColumns: "72px 1fr", rowGap: 12, alignItems: "center" }}>
                <span style={label}>정렬</span>
                <div style={{ display: "flex", gap: 6 }}>
                  {([["left", "alignL", "왼쪽"], ["center", "alignC", "가운데"], ["right", "alignR", "오른쪽"]] as const).map(([v, ic, ti]) => {
                    const on = (look.align || "center") === v;
                    return (
                      <button key={v} type="button" onClick={() => onLook({ align: v === "center" ? undefined : v })} title={`${ti} 정렬`}
                        style={{ width: 40, height: 32, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 5, border: `1px solid ${on ? C.sel : C.line2}`, background: on ? C.sel : "transparent", color: on ? C.selText : C.text, cursor: "pointer" }}>
                        <Icon name={ic} size={17} />
                      </button>
                    );
                  })}
                </div>
              </div>
              {/* 디자인 칸이던 것 — 투명도·패턴·테두리·상자·그림자·빛 (2026-10-20 사장님: 기본에 다) */}
              {/* 글자 투명도 — 글자 크기 바로 아래 (0 = 진하게, 2026-10-19 사장님) */}
              <div style={col}>
                <span style={label}>투명도</span>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input type="range" min={0} max={90} step={1} value={Math.round((look.textAlpha ?? 0) * 100)} onChange={(e) => onLook({ textAlpha: Number(e.target.value) ? Number(e.target.value) / 100 : undefined })} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
                  <Stepper title="" value={Math.round((look.textAlpha ?? 0) * 100)} min={0} max={90} step={1} onChange={(v) => onLook({ textAlpha: v ? v / 100 : undefined })} />
                </div>
              </div>
              <div style={{ ...row, display: "grid", gridTemplateColumns: "72px 1fr", rowGap: 12, alignItems: "center" }}>
                <span style={label}>패턴</span>
                <div style={{ display: "flex", gap: 6 }}>
                  {(() => {
                    const canBold = !look.font || look.font === DEFAULT_FONT;
                    const b = (on: boolean, ok: boolean, title: string, set: () => void, child: React.ReactNode) => (
                      <button type="button" onClick={set} disabled={!ok} title={title}
                        style={{ width: 40, height: 32, borderRadius: 5, border: `1px solid ${on ? C.sel : C.line2}`, background: on ? C.sel : "transparent", color: on ? C.bg : ok ? C.text : C.dim, opacity: ok ? 1 : 0.45, fontSize: 15, fontFamily: "Georgia, serif", cursor: ok ? "pointer" : "default" }}>{child}</button>
                    );
                    const basic = !look.underline && !look.italic && look.bold !== false;
                    return (
                      <>
                        {/* 기본 — 밑줄·기울임 없이, 굵기는 처음대로 (2026-10-20 사장님: 패턴 기초로) */}
                        <button type="button" onClick={() => onLook({ underline: undefined, italic: undefined, bold: undefined })} title="패턴 없이 기본으로 (밑줄·기울임 빼기)"
                          style={{ height: 32, padding: "0 10px", borderRadius: 5, border: `1px solid ${basic ? C.sel : C.line2}`, background: basic ? C.sel : "transparent", color: basic ? C.selText : C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>기본</button>
                        {b(look.bold !== false && canBold, canBold, canBold ? "굵게" : "이 글꼴은 굵기가 하나예요", () => onLook({ bold: look.bold === false }), <b>B</b>)}
                        {b(Boolean(look.underline), true, "밑줄", () => onLook({ underline: !look.underline || undefined }), <u>U</u>)}
                        {b(Boolean(look.italic), true, "기울임", () => onLook({ italic: !look.italic || undefined }), <i>I</i>)}
                      </>
                    );
                  })()}
                </div>
              </div>
              {fxRow("테두리", Number(look.outlineWidth ?? (kind === "sub" ? 3 : 4)) > 0, !look.bg, "글자 뒤 상자를 쓰면 테두리는 안 나와요", (v) => onLook({ outlineWidth: v ? (kind === "sub" ? 3 : 4) : 0 }),
                look.outline || "#000000", (c) => onLook({ outline: c }),
                Math.round(Number(look.outlineWidth ?? (kind === "sub" ? 3 : 4))) || 3, 1, 12, (v) => onLook({ outlineWidth: v }),
                Math.round((look.outlineAlpha ?? 0) * 100), (v) => onLook({ outlineAlpha: v ? v / 100 : undefined }))}
              {/* 예능 자막 — 이중 테두리 · 그라데이션 (메인텍스트, 2026-10-19 사장님) */}
              {(() => {
                const o2 = Number(look.outline2Width || 0) > 0;
                const ok2 = !look.bg;
                const tw = Math.round(Number(look.outline2Width || 4)) || 4;
                return (
                  <>
                    <div style={{ ...col, gap: o2 && ok2 ? 10 : 0 }}>
                      <div style={{ display: "flex", alignItems: "center" }} title={ok2 ? "안쪽 테두리 바깥에 한 겹 더 (예능 자막)" : "글자 뒤 상자를 쓰면 이중 테두리는 안 나와요"}>
                        <span style={{ ...label, flex: 1, opacity: ok2 ? 1 : 0.45 }}>이중 테두리</span>
                        <Toggle on={o2 && ok2} onChange={(v) => ok2 && onLook({ outline2Width: v ? 4 : 0, outline2: look.outline2 || "#FFFFFF", ...(v && Number(look.outlineWidth ?? 3) <= 0 ? { outlineWidth: 3 } : {}) })} />
                      </div>
                      {o2 && ok2 && (
                        <>
                          <ColorPick value={look.outline2 || "#FFFFFF"} onChange={(c) => onLook({ outline2: c })} />
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ width: 44, flexShrink: 0, fontSize: 13, color: C.sub, fontWeight: 700 }}>두께</span>
                            <input type="range" min={1} max={16} step={1} value={tw} onChange={(e) => onLook({ outline2Width: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
                            <Stepper title="" value={tw} min={1} max={16} step={1} onChange={(v) => onLook({ outline2Width: v })} />
                          </div>
                          <div style={{ fontSize: 12, color: C.dim }}>위 [테두리]가 안쪽, 이 색이 바깥 테두리예요.</div>
                        </>
                      )}
                    </div>
                    <div style={{ ...col, gap: look.gradTo && !look.bg ? 10 : 0 }}>
                      <div style={{ display: "flex", alignItems: "center" }} title={look.bg ? "글자 뒤 상자를 쓰면 그라데이션은 안 나와요" : "글자 색이 위에서 아래로 바뀌어요"}>
                        <span style={{ ...label, flex: 1, opacity: look.bg ? 0.45 : 1 }}>그라데이션 글자</span>
                        <Toggle on={Boolean(look.gradTo) && !look.bg} onChange={(v) => !look.bg && onLook({ gradTo: v ? "#FF8A00" : "" })} />
                      </div>
                      {look.gradTo && !look.bg && (() => {
                        // 포토샵처럼 — 모양(선형·방사형·반사형) · 각도 · 시작/끝 색과 투명도 (2026-10-19 사장님)
                        const gt = look.gradType || "linear";
                        const ang = Math.round(Number(look.gradAngle ?? 180));
                        const bar = (name: string, v: number, min: number, max: number, set: (x: number) => void, unit = "") => (
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ width: 44, flexShrink: 0, fontSize: 13, color: C.sub, fontWeight: 700 }}>{name}</span>
                            <input type="range" min={min} max={max} step={1} value={v} onChange={(e) => set(Number(e.target.value))} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
                            <Stepper title={unit} value={v} min={min} max={max} step={1} onChange={set} />
                          </div>
                        );
                        const css = gradCss({ ...look, gradTo: look.gradTo! });
                        return (
                          <>
                            <div style={{ display: "flex", gap: 6 }}>
                              {([["linear", "선형"], ["radial", "방사형"], ["reflect", "반사형"]] as const).map(([v, t]) => (
                                <button key={v} type="button" onClick={() => onLook({ gradType: v === "linear" ? undefined : v })}
                                  style={{ flex: 1, height: 32, borderRadius: 5, border: `1px solid ${gt === v ? C.sel : C.line2}`, background: gt === v ? C.sel : "transparent", color: gt === v ? C.selText : C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
                              ))}
                            </div>
                            {gt !== "radial" && bar("각도", ang, 0, 360, (v) => onLook({ gradAngle: v === 180 ? undefined : v }), "°")}
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <span style={{ width: 44, flexShrink: 0, fontSize: 13, color: C.sub, fontWeight: 700 }}>시작</span>
                              <ColorPick value={look.color || "#FFFFFF"} onChange={(c) => onLook({ color: c })} />
                            </div>
                            {bar("투명도", Math.round((look.gradA ?? 0) * 100), 0, 100, (v) => onLook({ gradA: v ? v / 100 : undefined }), "%")}
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <span style={{ width: 44, flexShrink: 0, fontSize: 13, color: C.sub, fontWeight: 700 }}>끝</span>
                              <ColorPick value={look.gradTo!} onChange={(c) => onLook({ gradTo: c })} />
                            </div>
                            {bar("투명도", Math.round((look.gradB ?? 0) * 100), 0, 100, (v) => onLook({ gradB: v ? v / 100 : undefined }), "%")}
                            {/* 미리 보기 — 바둑판 위에 (투명한 곳이 보이게) */}
                            <div style={{ height: 40, borderRadius: 4, backgroundColor: "#fff", backgroundImage: "linear-gradient(45deg,#ccc 25%,transparent 25%,transparent 75%,#ccc 75%),linear-gradient(45deg,#ccc 25%,transparent 25%,transparent 75%,#ccc 75%)", backgroundSize: "12px 12px", backgroundPosition: "0 0,6px 6px", overflow: "hidden" }}>
                              <div style={{ width: "100%", height: "100%", backgroundImage: css }} />
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </>
                );
              })()}
              {/* 글자 뒤 상자 · 그림자 · 빛 — 같은 모양: 끄면 닫힘, 켜면 색 · 두께 · 투명도 (2026-10-19 사장님) */}
              {fxRow("글자 뒤 상자", Boolean(look.bg), true, "", (v) => onLook({ bg: v }),
                look.bgColor || "#000000", (c) => onLook({ bgColor: c }),
                Math.round((look.bgPad ?? 1) * 10), 3, 25, (v) => onLook({ bgPad: v === 10 ? undefined : v / 10 }),
                Math.round((1 - (look.bgOpacity ?? 0.62)) * 100), (v) => onLook({ bgOpacity: 1 - v / 100 }))}
              {fxRow("그림자", shadowOn, !look.bg, "글자 뒤 상자를 쓰면 그림자는 안 나와요", (v) => onLook({ shadow: v ? 0.06 : 0 }),
                look.shadowColor || "#000000", (c) => onLook({ shadowColor: c }),
                Math.round(Number(look.shadow || 0.06) * 100), 1, 20, (v) => onLook({ shadow: v / 100 }),
                Math.round((look.shadowAlpha ?? 0) * 100), (v) => onLook({ shadowAlpha: v ? v / 100 : undefined }))}
              {fxRow("빛 (글로우)", Boolean(look.glow), !look.bg, "글자 뒤 상자를 쓰면 빛은 안 나와요",
                (v) => onLook({ glow: v ? look.outline && look.outline.toUpperCase() !== "#000000" ? look.outline : "#22D3EE" : "" }),
                look.glow || "#22D3EE", (c) => onLook({ glow: c }),
                Math.round((look.glowSize ?? 1) * 10), 3, 30, (v) => onLook({ glowSize: v === 10 ? undefined : v / 10 }),
                Math.round((look.glowAlpha ?? 0) * 100), (v) => onLook({ glowAlpha: v ? v / 100 : undefined }))}
              {basicBottom}
    </>
  );

  /** 디자인·템플릿 안 묶음 제목 — 칩으로 나누지 않고 내 것 · 기본 · 예능을 위에서 아래로 다 보인다 (2026-10-21 사장님) */
  const [basicGroup, setBasicGroup] = useState(() => { try { const g = localStorage.getItem("gsv-basic-tpl-group"); return g && TPL_GROUPS.includes(g) ? g : BASIC_GROUPS[0]; } catch { return BASIC_GROUPS[0]; } });
  const [designGroup, setDesignGroup] = useState(() => { try { const g = localStorage.getItem("gsv-design-group"); return g && TPL_GROUPS.includes(g) ? g : BASIC_GROUPS[0]; } catch { return BASIC_GROUPS[0]; } });
  /** 묶음 단추 — 디자인·템플릿 같은 모양 (기본 … 뉴스 자막 바 · 예능 자막) */
  const chips = (cur: string, set: (g: string) => void, key: string) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, margin: "2px 0 10px" }}>
      {TPL_GROUPS.map((gn) => (
        <button key={gn} type="button" onClick={() => { set(gn); try { localStorage.setItem(key, gn); } catch {} }}
          style={{ height: 28, padding: "0 10px", borderRadius: 14, border: `1px solid ${gn === cur ? C.accent : C.line2}`, background: gn === cur ? C.accentDim : "transparent", color: gn === cur ? C.text : C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
          {gn} {gn === VARIETY_TAB ? VARIETY_COUNT : gn === NEWS_TAB && newsEl ? newsCount || 0 : SUB_PRESETS.find((g) => g.group === gn)?.items.length || 0}
        </button>
      ))}
    </div>
  );
  const head = (t: string, n?: number) => (
    <div style={{ padding: "16px 16px 2px", fontSize: 14, fontWeight: 800, color: C.text, borderTop: `1px solid ${C.line}`, marginTop: 4 }}>{t}{n ? <span style={{ fontSize: 12, color: C.dim, fontWeight: 600 }}> {n}</span> : null}</div>
  );
  return (
    <Side title={title} onClose={onClose} titleExtra={titleExtra} tabs={kindTabs}
      footer={footerTop}>
      {/* 큰 탭 */}
      {only && (
        <div style={{ display: "flex", margin: "10px 16px 0", borderRadius: 7, background: C.card, padding: 3 }}>
          {([["basic", "기본"], ["design", "디자인"], ["tpl", "템플릿"]] as const).map(([k, l]) => {
            const on = k === "tpl" ? tab === "tpl" : tab === "text" && sub === k;
            return <button key={k} type="button" onClick={() => { if (k === "tpl") setTabS("tpl"); else { setTabS("text"); setSub(k); } }} style={{ flex: 1, height: 32, border: 0, borderRadius: 5, background: on ? C.panel2 : "transparent", color: on ? C.text : C.sub, fontSize: 14, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>{l}</button>;
          })}
        </div>
      )}
      {!only && <div style={{ display: "flex", borderBottom: `1px solid ${C.line}` }}>
        {([["text", kindTabs ? "속성" : "텍스트"], ["anim", "애니메이션"], ["tpl", "템플릿"]] as const).filter(([k]) => k !== "anim" || anim).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            style={{ flex: 1, height: 42, border: 0, borderBottom: `2px solid ${tab === k ? C.accent : "transparent"}`, background: "transparent", color: tab === k ? C.text : C.sub, fontSize: 14.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>
            {l}{k === "anim" && anim?.value && Object.keys(anim.value).length ? " •" : ""}
          </button>
        ))}
      </div>}

      {tab === "text" && (
        <>
          {!only && <div style={{ padding: "12px 16px 0" }}>
            <div style={{ display: "flex", borderRadius: 7, background: C.card, padding: 3 }}>
              {([["basic", "기본"], ["design", "디자인"]] as const).map(([k, l]) => ( // 2026-12-23 사장님: 속성 = 기본·디자인(모양만), 템플릿은 위 큰 탭
                <button key={k} type="button" onClick={() => setSub(k)}
                  style={{ flex: 1, height: 32, border: 0, borderRadius: 5, background: sub === k ? C.panel2 : "transparent", color: sub === k ? C.text : C.sub, fontSize: 14, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>
                  {l}
                </button>
              ))}
            </div>
          </div>}

          {sub === "basic" && <>{basicEl}{saveBoxOf(false)}</>}

          {/* 디자인 — 꾸민 글자의 기본·글꼴·상자·네온·빛·예능·유튜브·다큐·뉴스 (모양만, 기본디자인+고급디자인 · 2026-10-21 사장님) */}
          {sub === "design" && (
            <>
              {head("내 디자인", mySet.length)}
              {myList(mySet, false)}
              {head("기본디자인")}
              <div style={{ ...col, borderBottom: 0, paddingTop: 0 }}>
                {/* 템플릿과 같은 묶음 단추 · 끝에 예능 자막 (모양만, 2026-12-23 사장님) */}
                {chips(designGroup, setDesignGroup, "gsv-design-group")}
                {designGroup === NEWS_TAB && newsEl ? newsEl : designGroup === VARIETY_TAB
                  ? <VarietyGrid flat value={look} onPick={(lk, m) => { pickLook(lk); setLastName(presetName(m, true)); }} star={starOf(false)} sample={sample} />
                  : <SubPresetGrid value={look} onPick={(lk, m) => { onPresetLook(lk); setLastName(presetName(m)); }} groups={[designGroup]} star={starOf(false)} />}
              </div>
            </>
          )}
        </>
      )}

      {tab === "anim" && anim && <><AnimBody {...anim} look={look} />{saveBoxOf(true)}</>}

      {/* 템플릿 — [애니메이션] 옆 큰 탭 (모양 + 어울리는 움직임, 2026-12-23 사장님) */}
      {tab === "tpl" && (
        <>
          {anim && <div style={{ fontSize: 12, color: C.dim, padding: "12px 16px 0", lineHeight: 1.5 }}>누르면 모양과 어울리는 움직임이 함께 들어가요. 움직임은 [애니메이션]에서 바꿀 수 있어요.</div>}
          {head("내 템플릿", myTpl.length)}
          {myList(myTpl, true)}
          {head("기본템플릿")}
          <div style={{ ...col, borderBottom: 0, paddingTop: 0 }}>
            {chips(basicGroup, setBasicGroup, "gsv-basic-tpl-group")}
            {basicGroup === NEWS_TAB && newsEl ? newsEl : basicGroup === VARIETY_TAB
              ? <VarietyGrid flat value={look} onPick={(lk, m) => { pickTpl(lk, m); setLastName(presetName(m, true)); }} star={starOf(true)} animOf={tplAnim} sample={sample} />
              : <SubPresetGrid value={look} onPick={(lk, m) => { pickTpl(lk, m); setLastName(presetName(m)); }} groups={[basicGroup]} star={starOf(true)} animOf={tplAnim} sample={sample} />}
          </div>
        </>
      )}
    </Side>
  );
}

/** 내 자막 칸 — 담아 온 곳과 똑같은 모양으로 (2026-10-20 사장님: 회색 칸에 글자만 나와 헛갈림)
 *  예능템플릿에서 담은 것은 그 그림 그대로, 이중 테두리·그라데이션이 있는 모양은 꾸민 글자로, 나머지는 사전설정 칸과 같게 */
// 기본템플릿 묶음 단추 맨 끝(뉴스 자막 바 옆)에 예능 자막 한 묶음 (2026-12-23 사장님)
const VARIETY_TAB = "예능 자막";
const NEWS_TAB = "뉴스 자막";
/** 템플릿·디자인 묶음 — 뉴스 자막은 메인텍스트 [속성 › 기본]의 뉴스 자막 칸 하나로 (2026-12-23 사장님 "기본 템플릿에서 뉴스 자막 없애줘") */
const TPL_GROUPS = [...BASIC_GROUPS, ...EFFECT_GROUPS, VARIETY_TAB].filter((g) => g !== NEWS_TAB);
const VARIETY_COUNT = VARIETY_PRESETS.reduce((n, g) => n + g.items.length, 0);
const VARIETY_IDS = new Set(VARIETY_PRESETS.flatMap((g) => g.items.map((x) => x.id)));
function MyTile({ pr, onClick, sample }: { pr: MyPreset; onClick: () => void; sample?: string }) {
  const [noImg, setNoImg] = useState(false);
  const [hov, setHov] = useState(false); // 내 템플릿 — 마우스를 올렸을 때만 지금 글로 움직임 미리보기
  const sampleText = (sample || "").replace(/\s+/g, " ").trim().slice(0, 10) || "가나";
  const vid = pr.src && pr.src.includes(":") ? pr.src.slice(pr.src.indexOf(":") + 1) : "";
  const isVar = Boolean(vid && VARIETY_IDS.has(vid));
  const fancy = Boolean(pr.look.outline2 || pr.look.gradTo || (pr.look.outline2Width && pr.look.outline2Width > 0));
  const pa = pr.anim && hov ? tplPreviewStyles(pr.anim) : null; // 내 템플릿 — 올렸을 때 저장한 움직임으로 (2026-10-21)
  if (!isVar && !fancy && !pr.anim) return <LookTile look={pr.look} big title={`${pr.name} — 누르면 한 번에`} onClick={onClick} />;
  if (!isVar && !fancy) return (
    <span style={{ display: "block", position: "relative" }}>
      <button type="button" title={`${pr.name} — 누르면 한 번에`} onClick={onClick}
        onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
        style={{ width: "100%", height: 64, borderRadius: 7, border: "2px solid transparent", background: pr.look.glow ? "#0d0f15" : "#2b303b", cursor: "pointer", padding: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={pa ? pa.outer : undefined}><span style={pa ? pa.inner : undefined}><FancyText look={pr.look} px={hov && sampleText.length > 3 ? Math.max(12, Math.round(70 / sampleText.length)) : 24} text={hov ? sampleText : "가나"} k={0.45} /></span></span>
      </button>
    </span>
  );
  return (
    <button type="button" title={`${pr.name} — 누르면 한 번에`} onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ width: "100%", height: 64, borderRadius: 7, border: "2px solid transparent", background: "#3a3f4b", cursor: "pointer", padding: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={{ ...(pa ? pa.outer : {}), display: "flex", alignItems: "center", justifyContent: "center", maxWidth: "94%" }}><span style={{ ...(pa ? pa.inner : {}), display: "flex", alignItems: "center", justifyContent: "center" }}>
      {hov && pr.anim ? (
        <FancyText look={pr.look} px={Math.max(12, Math.min(22, Math.round(110 / sampleText.length)))} text={sampleText} k={0.45} />
      ) : isVar && !noImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/studio-video/variety/${vid}.png?v=2`} alt={pr.name} onError={() => setNoImg(true)} style={{ maxWidth: "100%", maxHeight: 52, objectFit: "contain" }} />
      ) : (
        <FancyText look={pr.look} px={22} text="가나" k={0.45} />
      )}
      </span></span>
    </button>
  );
}
