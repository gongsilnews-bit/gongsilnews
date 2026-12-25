"use client";
/**
 * 메인텍스트 › 디자인 › [뉴스 자막] (2026-12-23 사장님: "녹화형과 뉴스자막바를 합쳐 · 단순하게 · 일관성 있게")
 *  녹화 창과 같은 목록 하나 — 띠를 고르면 메인텍스트가 녹화와 똑같은 뉴스 자막(그림)으로. 1줄·2줄 · 제목 자막·이름표·로고 켜기
 */
import { useState } from "react";
import { C, FONT, Toggle, input, label } from "./ui";
import { ColorPick } from "./Pickers";
import { BAND_IMG_MAX, BAND_SAMPLES, addBandImgFile, drawBand, drawNameTab, getBandImgs, removeBandImg } from "./newsGfx";
import { newsFromRec, newsRatioOk, type NewsPart, type NewsSet } from "./newsSub";

/** 목록 — 녹화 기본 검정 띠 + 녹화 띠 샘플(흰 상자 NEWS 5개 포함) */
export const NEWS_LIST: [string, string][] = [["", "검정 띠"], ...BAND_SAMPLES.filter(([k]) => k !== "s:dark")];

/** [템플릿]·[디자인] › 뉴스 자막 — [기본] 칸과 같은 것 하나 (2026-12-23 사장님 "템플릿 뉴스자막 선택하면 이렇게") */
export default function NewsPick(props: Parameters<typeof NewsBasic>[0]) {
  if (!newsRatioOk(props.ratio)) return <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.6, padding: "4px 0 8px" }}>뉴스 자막은 유튜브(16:9)·쇼츠·릴스(9:16) 영상에서 써요.</div>;
  return <NewsBasic {...props} />;
}

/* ── 메인텍스트 › 속성 › 기본 — 녹화 창 [텍스트 › 메인텍스트]과 같은 칸 (2026-12-23 사장님 "편집에서 메인텍스트에 이렇게")
   뉴스 자막 켜기 · 줄 수 · 이름표 · 배경·글자 모양을 고칠 곳 [자막][이름표] · 배경(처음·없음·샘플·내 사진·＋·자유 색상) · 글자 모양 처음대로.
   글꼴·크기·색 같은 글자 모양은 이 아래 [기본] 칸이 고른 곳(자막·이름표)을 고친다 */
const thumbs = new Map<string, string>();
/** 배경 그림 — 이름표를 켜면 왼쪽 위 꼬리표까지 (뉴스 자막 틀) */
const bandThumb = (b: string, tab = false) => {
  const k = `${b}|${tab ? 1 : 0}`;
  let u = thumbs.get(k);
  if (!u) {
    const c = document.createElement("canvas");
    c.width = 120; c.height = 40;
    const g = c.getContext("2d")!;
    if (tab) { drawBand(g, b, 4, 15, 112, 22, false, true); drawNameTab(g, b, 4, 4, 46, 11); }
    else drawBand(g, b, 4, 6, 112, 28);
    u = c.toDataURL();
    thumbs.set(k, u);
  }
  return u;
};

export function NewsBasic({ news, ratio, part, onPart, onChange, busy }: { news?: NewsSet; ratio: string; part: NewsPart; onPart: (p: NewsPart) => void; onChange: (n: NewsSet | null) => void; /** 다시 그리는 중 — [배경] 옆에 "바꾸는 중 ···" */ busy?: boolean }) {
  const [, setVer] = useState(0);
  if (!newsRatioOk(ratio)) return null;
  const on = Boolean(news?.on);
  const cur = news?.on ? news : newsFromRec();
  const set = (patch: Partial<NewsSet>) => onChange({ ...cur, ...patch, on: true });
  const chip = (o: boolean): React.CSSProperties => ({ height: 30, padding: "0 12px", borderRadius: 5, border: `1px solid ${o ? C.sel : C.line2}`, background: o ? C.sel : "transparent", color: o ? C.selText : C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" });
  const wrap: React.CSSProperties = { padding: "12px 14px", borderBottom: `1px solid ${C.line}`, display: "flex", flexDirection: "column", gap: 8 };
  const head = (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ ...label, flex: 1 }}>뉴스 자막</span>
      <Toggle on={on} onChange={(v) => onChange(v ? { ...cur, on: true } : null)} />
    </div>
  );
  if (!on) return <div style={wrap}>{head}</div>;
  const p: NewsPart = part === "name" && cur.name ? "name" : "sub";
  const band = (p === "name" ? cur.nameBand : cur.band) || "";
  const pick = (v: string) => set(p === "name" ? { nameBand: v } : { band: v });
  const tile = (v: string, title: string, inner: React.ReactNode, del?: () => void) => (
    <div key={v || "def"} style={{ position: "relative" }}>
      <button type="button" title={title} onClick={() => pick(v)}
        style={{ width: 68, height: 32, padding: 0, borderRadius: 4, border: `2px solid ${band === v ? C.accent : C.line2}`, background: "#3a3b40", overflow: "hidden", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.text, fontSize: 11.5, fontWeight: 700, fontFamily: FONT }}>{inner}</button>
      {del && <span role="button" title="이 사진 지우기" onClick={del} style={{ position: "absolute", top: -6, right: -6, width: 16, height: 16, borderRadius: 8, background: "#000", color: "#fff", fontSize: 11, lineHeight: "16px", textAlign: "center", cursor: "pointer" }}>×</span>}
    </div>
  );
  const mine = getBandImgs();
  return (
    <div style={wrap}>
      {head}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ ...label, flex: 1 }}>이름표</span>
        <Toggle on={Boolean(cur.name)} onChange={(v) => { set({ name: v }); if (!v) onPart("sub"); }} />
      </div>
      {cur.name && (
        <input value={cur.nameText || ""} placeholder="예: 김민중 기자" onChange={(e) => set({ nameText: e.target.value })} onKeyDown={(e) => e.stopPropagation()}
          style={{ ...input, height: 40, padding: "0 10px", fontSize: 15 }} />
      )}
      {cur.name && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
          <span style={{ ...label, flex: 1 }}>배경·글자 모양을 고칠 곳</span>
          {([["sub", "자막"], ["name", "이름표"]] as [NewsPart, string][]).map(([k, n]) => <button key={k} type="button" onClick={() => onPart(k)} style={chip(k === p)}>{n}</button>)}
        </div>
      )}
      <span style={{ ...label, marginTop: 4, display: "flex", alignItems: "center", gap: 8 }}>배경{busy && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: "#14b8c9" }}>
          <style>{"@keyframes gsvDot{0%,80%,100%{opacity:.25}40%{opacity:1}}"}</style>
          바꾸는 중<span style={{ display: "inline-flex", gap: 3 }}>{[0, 1, 2].map((i) => <span key={i} style={{ width: 4, height: 4, borderRadius: 2, background: "#14b8c9", animation: `gsvDot 1s ${i * 0.16}s infinite` }} />)}</span>
        </span>
      )}</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {tile("", "처음 모양", "처음")}
        {tile("none", "배경 없이 글자만", "없음")}
        {BAND_SAMPLES.filter(([v]) => p === "sub" || !v.startsWith("s:nb-")).map(([v, n]) => tile(v, n, <img src={bandThumb(v, p === "sub" && Boolean(cur.name))} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />))}
        {mine.map((m) => tile(`u:${m.id}`, "내 사진", <img src={m.url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />, () => { removeBandImg(m.id); if (band === `u:${m.id}`) pick(""); setVer((v) => v + 1); }))}
        {mine.length < BAND_IMG_MAX && (
          <button type="button" title="배경 사진 넣기 (PNG·JPG — 투명한 곳은 그대로)" onClick={() => {
            const inp = document.createElement("input");
            inp.type = "file";
            inp.accept = "image/*";
            inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; try { const id = await addBandImgFile(f); setVer((v) => v + 1); pick(`u:${id}`); } catch (er) { alert((er as Error).message); } };
            inp.click();
          }} style={{ width: 68, height: 32, borderRadius: 4, border: `1px dashed ${C.line2}`, background: "transparent", color: C.sub, fontSize: 18, cursor: "pointer" }}>＋</button>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: band.startsWith("c:") ? C.accent : C.sub }}>자유 색상</span>
        <div style={{ borderRadius: 8, outline: band.startsWith("c:") ? `2px solid ${C.accent}` : "none", outlineOffset: 1 }}>
          <ColorPick value={band.startsWith("c:") ? band.slice(2) : "#2F6BFF"} onChange={(hex) => pick(`c:${hex.toLowerCase()}`)} />
        </div>
      </div>
      <span style={{ fontSize: 12, color: C.dim }}>사진은 자막 칸에 맞춰 늘어나요 (양 끝 모양은 그대로).</span>
      {cur.looks?.[p] && <div><button type="button" onClick={() => { const l = { ...(cur.looks || {}) }; delete l[p]; set({ looks: l }); }} style={chip(false)}>↺ 글자 모양 처음대로</button></div>}
    </div>
  );
}
