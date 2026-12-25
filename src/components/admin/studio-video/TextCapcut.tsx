"use client";

// 타임라인 편집 [텍스트] 칸 — 캡컷처럼 (2026-12-25 사장님 "텍스트도 캡컷과 같은 스타일로")
//  왼쪽 분류(Editor 의 TL_GROUPS): 텍스트 추가 · 내 보관함 · 텍스트 효과 · 텍스트 템플릿 · 자동 캡션 · 로컬 자막
//  텍스트 효과 = 모양만 · 텍스트 템플릿 = 모양 + 움직임. 별표는 글자 속성의 ☆ 와 같은 것(loadMyPresets 의 src)
import React, { useEffect, useMemo, useRef, useState } from "react";
import { VARIETY_PRESETS } from "@/lib/studio-video/varietyPresets";
import { fontCss, STUDIO_FONTS } from "@/lib/studio-video/fonts";
import { loadFont } from "./Pickers";
import { SUB_PRESETS, loadMyPresets, saveMyPresets, subLookCss, type TextLook } from "./SubPresets";
import { CARD_SUBS } from "./StickerBin";
import { BubbleGrid } from "./bubbles";
import { DRAG_TIP, PlusDot, addDrag } from "./dragAdd";
import { decodeSubs, parseSubs, type Cue } from "./subImport";
import { tplAnim } from "./templateAnims";
import { tplPreviewStyles } from "./tplPreviewAnim";
import type { LayerAnim } from "./types";
import { C, FONT, Icon } from "./ui";
import { FancyText } from "./Variety";

/** 왼쪽 메뉴 — [열쇠, 이름]. e: 텍스트 효과 · t: 텍스트 템플릿 */
export const TEXT_SUBS: [string, string][] = [
  ["text:add", "텍스트 추가"],
  ["text:fav", "즐겨찾기"], ["text:set", "내 설정"], ["text:tpl", "내 템플릿"],
  ...SUB_PRESETS.map((g): [string, string] => [`text:e:${g.group}`, g.group]),
  ...VARIETY_PRESETS.map((g): [string, string] => [`text:t:${g.group}`, g.group]),
  ...CARD_SUBS,
  ["text:cap", "자동 캡션"], ["text:srt", "로컬 자막"],
];
export const textHeads = (subs: [string, string][]): [string, [string, string][]][] => {
  const f = (re: RegExp) => subs.filter(([k]) => re.test(k));
  return [["텍스트 추가", f(/^text:add$/)], ["내 보관함", f(/^text:(fav|set|tpl)$/)], ["텍스트 효과", f(/^text:e:/)], ["텍스트 템플릿", f(/^text:t:/)], ["글자 카드", f(/^text:g:/)], ["자동 캡션", f(/^text:cap$/)], ["로컬 자막", f(/^text:srt$/)]];
};

type Tile = { key: string; name: string; look: TextLook; anim?: LayerAnim; img?: string };
const EFFECTS = SUB_PRESETS.map((g) => ({ group: g.group, items: g.items.map((p): Tile => ({ key: `${g.group}:${p.id}`, name: p.label, look: p.look })) }));
const TEMPLATES = VARIETY_PRESETS.map((g) => ({ group: g.group, items: g.items.map((p, i): Tile => ({ key: `${g.group}:${p.id}`, name: p.label, look: p.look, anim: tplAnim(g.group, i), img: `/studio-video/variety/${p.id}.png?v=2` })) }));

const lum = (hex?: string) => { const m = /^#?([0-9a-f]{6})/i.exec(hex || ""); if (!m) return 1; const n = parseInt(m[1], 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
/** 어두운 글자는 어두운 바탕에서 안 보이므로 밝은 회색 바탕 */
const needLight = (l: TextLook) => !l.bg && !l.glow && lum(l.color) < 0.35 && !(Number(l.outlineWidth) > 0 && lum(l.outline) > 0.5) && !(Number(l.outline2Width) > 0 && lum(l.outline2) > 0.5);

function Card({ t, fav, onAdd, onFav }: { t: Tile; fav?: boolean; onAdd: () => void; onFav?: () => void }) {
  const [hov, setHov] = useState(false);
  const [noImg, setNoImg] = useState(false);
  const l = { font: "Pretendard", color: "#FFFFFF", ...t.look };
  const mv = hov && t.anim ? tplPreviewStyles(t.anim) : null; // 템플릿 — 마우스를 올리면 움직임
  const round: React.CSSProperties = { position: "absolute", width: 22, height: 22, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
  return (
    <div role="button" tabIndex={0} title={`${t.name} — ${DRAG_TIP}`} data-txt={t.key} className="drag-tile" {...addDrag(t.name, onAdd)} onKeyDown={(e) => { if (e.key === "Enter") onAdd(); }} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: 8, border: `1px solid ${hov ? C.sel : "#34343a"}`, boxSizing: "border-box", background: needLight(l) ? "#8b8d94" : "#2a2a2e", cursor: "grab", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={mv?.outer}><span style={{ ...(mv?.inner || {}), display: "flex", alignItems: "center", justifyContent: "center" }}>
        {t.img && !noImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.img} alt={t.name} draggable={false} loading="lazy" onError={() => setNoImg(true)} style={{ maxWidth: "88%", maxHeight: 60, objectFit: "contain" }} />
        ) : t.img ? <FancyText look={t.look} px={19} text="예능자막" k={0.4} /> : (
          <span style={{
            fontFamily: fontCss(l.font), fontWeight: l.bold === false ? 500 : 800, fontSize: 24, whiteSpace: "nowrap", lineHeight: 1.2, color: l.color, paintOrder: "stroke fill",
            background: l.bg ? `${l.bgColor || "#000000"}${Math.round((l.bgOpacity ?? 0.62) * 255).toString(16).padStart(2, "0")}` : undefined, padding: l.bg ? "1px 6px" : undefined, borderRadius: l.bg ? 3 : undefined,
            ...subLookCss(l, 24, 0.45),
          }}>텍스트</span>
        )}
      </span></span>
      {onFav && (hov || fav) && <span role="button" title={fav ? "즐겨찾기 빼기" : "즐겨찾기 — [내 보관함]에 모여요"} onClick={(e) => { e.stopPropagation(); onFav(); }} style={{ ...round, right: 4, top: 4, background: "rgba(0,0,0,.5)", color: fav ? "#facc15" : "#fff" }}><Icon name="star" size={13} stroke={fav ? 2.6 : 1.8} /></span>}
      <PlusDot onAdd={onAdd} />
    </div>
  );
}

export function TextCapcut({ cat, onAdd, onBubble, newsEl, caption, onImport }: {
  /** 왼쪽에서 고른 것 — add · fav · set · tpl · e:묶음 · t:묶음 · cap · srt */
  cat: string;
  onAdd: (look: TextLook, anim?: LayerAnim) => void;
  /** 말풍선 넣기 — 고른 디자인과 거기 쓰인 글씨 */
  onBubble: (id: string, sample: string) => void;
  /** 뉴스(이름표) · 소제목 넣기 칸 */
  newsEl: (show: "news" | "head") => React.ReactNode;
  /** 자동 캡션 — 받아쓸 수 있는 클립 수와 시작 */
  caption: { all: number; sel: number; busy: boolean; run: (onlySel: boolean) => void };
  onImport: (cues: Cue[], name: string) => void;
}) {
  const [my, setMy] = useState(() => loadMyPresets());
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<"" | "bub" | "news" | "head">(""); // [텍스트 추가] 에서 펼친 것 — 말풍선 · 뉴스 · 소제목
  const kind = cat.startsWith("e:") ? "e" : cat.startsWith("t:") ? "t" : "";
  useEffect(() => { setMy(loadMyPresets()); setQ(""); }, [cat]); // 글자 속성에서 저장한 것도 바로 보이게
  const favs = useMemo(() => new Set(my.map((x) => x.src).filter(Boolean)), [my]);
  const toggle = (t: Tile) => {
    const now = loadMyPresets();
    const next = now.some((x) => x.src === t.key) ? now.filter((x) => x.src !== t.key) : [{ id: `p${Date.now().toString(36)}`, name: t.name, look: t.look, ...(t.anim ? { anim: t.anim } : {}), at: Date.now(), src: t.key }, ...now];
    saveMyPresets(next);
    setMy(next);
  };
  const src = kind === "e" ? EFFECTS : TEMPLATES;
  const words = q.trim().toLowerCase();
  const group = cat.slice(2);
  const img = (key?: string) => TEMPLATES.flatMap((g) => g.items).find((x) => x.key === key)?.img;
  const list: Tile[] = kind ? (words ? src.flatMap((g) => g.items.filter((t) => `${g.group} ${t.name}`.toLowerCase().includes(words))) : src.find((g) => g.group === group)?.items || [])
    : my.filter((x) => (cat === "fav" ? x.src : cat === "tpl" ? !x.src && x.anim : cat === "set" ? !x.src && !x.anim : false)).map((x) => ({ key: x.src || x.id, name: x.name, look: x.look, anim: x.anim, img: img(x.src) }));
  // 보이는 칸에 쓰는 글꼴만 받는다
  const fonts = [...new Set(list.filter((t) => !t.img).map((t) => t.look.font || ""))].join("|");
  useEffect(() => { fonts.split("|").filter((f) => STUDIO_FONTS.some((s) => s.family === f)).forEach((f) => { loadFont(f).catch(() => {}); }); }, [fonts]);

  // 자동 캡션
  const [onlySel, setOnlySel] = useState(false);
  const useSel = onlySel && caption.sel > 0, can = caption.all > 0 && !caption.busy;
  // 로컬 자막
  const file = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [msg, setMsg] = useState("");
  const read = async (f?: File | null) => {
    if (!f) return;
    setMsg("");
    if (!/\.(srt|lrc|ass|ssa)$/i.test(f.name)) return setMsg("SRT · LRC · ASS 자막 파일만 가져올 수 있어요.");
    if (f.size > 5e6) return setMsg("파일이 너무 커요. 자막 파일이 맞는지 확인해 주세요.");
    try {
      const cues = parseSubs(f.name, decodeSubs(await f.arrayBuffer()));
      if (!cues.length) return setMsg("이 파일에서 자막을 찾지 못했어요.");
      onImport(cues, f.name);
    } catch { setMsg("파일을 읽지 못했어요."); }
  };

  const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: 10 };
  const head: React.CSSProperties = { fontSize: 12.5, color: C.sub, fontWeight: 600, margin: "0 0 8px" };
  const root: React.CSSProperties = { flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", background: C.panel, color: C.text, fontFamily: FONT };

  // 텍스트 추가 — ① 기본 ② 말풍선 ③ 뉴스 ④ 소제목 (2026-12-25 사장님)
  const addCard = (label: string, title: string, on: boolean, go: () => void, put?: () => void) => (
    <button type="button" onClick={go} title={title} aria-pressed={on} className="txt-add drag-tile" {...(put ? addDrag(label, put) : {})}
      style={{ position: "relative", aspectRatio: "1 / 1", border: `1px solid ${on ? C.sel : "#34343a"}`, borderRadius: 8, background: "#2a2a2e", color: on ? C.sel : C.text, fontSize: 13, fontWeight: 600, fontFamily: FONT, cursor: put ? "grab" : "pointer" }}>{label}{put && <PlusDot onAdd={put} />}</button>
  );
  const addCards = (
    <div style={grid}>
      <style>{`.txt-add:hover{border-color:${C.sel} !important}`}</style>
      {addCard("기본 텍스트", `기본 텍스트 — ${DRAG_TIP}`, false, () => setOpen(""), () => onAdd({}))}
      {addCard("말풍선", "말풍선 고르기", open === "bub", () => setOpen((v) => (v === "bub" ? "" : "bub")))}
      {addCard("뉴스", "이름표와 하단 자막 고르기", open === "news", () => setOpen((v) => (v === "news" ? "" : "news")))}
      {addCard("소제목", "2단 소제목 고르기", open === "head", () => setOpen((v) => (v === "head" ? "" : "head")))}
    </div>
  );
  if (cat === "add" && open === "bub") return (
    <div style={root}><BubbleGrid add top={<div style={{ marginBottom: 14 }}>{addCards}</div>} onPick={onBubble} /></div>
  );

  if (cat === "cap") return (
    <div style={root}>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 14 }}>
        <div style={{ ...head, color: C.text }}>자막을 만들 영상</div>
        <select value={useSel ? "sel" : "all"} onChange={(e) => setOnlySel(e.target.value === "sel")} disabled={caption.busy}
          style={{ width: "100%", height: 32, padding: "0 8px", borderRadius: 6, border: 0, background: "#2f2f34", color: C.text, fontSize: 12.5, fontFamily: FONT }}>
          <option value="all">전체 영상</option>
          <option value="sel" disabled={!caption.sel}>고른 클립만{caption.sel ? ` (${caption.sel}개)` : ""}</option>
        </select>
        <div style={{ fontSize: 12, color: C.dim, lineHeight: 1.65, marginTop: 14, wordBreak: "keep-all" }}>
          {caption.all ? "말소리를 듣고 자막을 만들어요. 문장마다 클립이 나뉘고, 타임라인 맨 위 자막 줄이 채워져요." : "말소리가 든 녹화·촬영 영상을 타임라인에 먼저 넣어 주세요."}
        </div>
      </div>
      <div style={{ flexShrink: 0, borderTop: `1px solid ${C.line}`, padding: "9px 12px", display: "flex", justifyContent: "flex-end" }}>
        <button type="button" disabled={!can} onClick={() => caption.run(useSel)} style={{ height: 30, minWidth: 84, padding: "0 16px", border: 0, borderRadius: 6, background: can ? C.sel : "#2f2f34", color: can ? C.selText : C.dim, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: can ? "pointer" : "default" }}>{caption.busy ? "만드는 중…" : "생성"}</button>
      </div>
    </div>
  );
  if (cat === "srt") return (
    <div style={{ ...root, padding: 14, boxSizing: "border-box" }}>
      <input ref={file} type="file" accept=".srt,.lrc,.ass,.ssa" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void read(f); }} />
      <button type="button" onClick={() => file.current?.click()}
        onDragOver={(e) => { if (!e.dataTransfer.types.includes("Files")) return; e.preventDefault(); e.stopPropagation(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); setOver(false); void read(e.dataTransfer.files[0]); }}
        style={{ width: "100%", minHeight: 130, borderRadius: 8, border: `1px dashed ${over ? C.sel : "#4a4a52"}`, background: over ? "rgba(20,184,201,.12)" : "#2a2a2e", color: C.text, fontFamily: FONT, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 9 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 14, fontWeight: 600 }}><span style={{ width: 20, height: 20, borderRadius: 10, background: C.sel, color: C.selText, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="plus" size={13} stroke={2.6} /></span>파일 가져오기</span>
        <span style={{ fontSize: 12, color: C.dim }}>누르거나 끌어다 놓기 · SRT, LRC, ASS</span>
      </button>
      <div style={{ fontSize: 12, color: msg ? "#f87171" : C.dim, lineHeight: 1.65, marginTop: 12, wordBreak: "keep-all" }}>{msg || "자막 파일의 시각 그대로, 글자 줄에 한꺼번에 들어가요."}</div>
    </div>
  );
  return (
    <div style={root}>
      {kind && (
        <div style={{ flexShrink: 0, padding: "10px 12px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, height: 30, padding: "0 9px", borderRadius: 6, border: "1px solid #3a3a40", background: "#222226" }}>
            <Icon name="search" size={14} />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder={kind === "e" ? "텍스트 효과 검색" : "텍스트 템플릿 검색"} style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT }} />
          </div>
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 12 }}>
        {cat === "add" ? <>{addCards}{(open === "news" || open === "head") && <div style={{ marginTop: 14 }}>{newsEl(open)}</div>}</> : (<>
          <div style={head}>{words ? `찾은 것 ${list.length}개` : kind ? group : cat === "fav" ? "즐겨찾기" : cat === "tpl" ? "내 템플릿" : "내 설정"}</div>
          <div style={grid}>{list.map((t) => <Card key={t.key} t={t} fav={favs.has(t.key)} onAdd={() => onAdd(t.look, t.anim)} onFav={kind || cat === "fav" ? () => toggle(t) : undefined} />)}</div>
          {!list.length && <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.7, wordBreak: "keep-all" }}>{words ? "맞는 것이 없어요." : cat === "fav" ? "아직 별표한 글자가 없어요. 텍스트 효과·템플릿에서 별을 누르면 여기에 모여요." : cat === "tpl" ? "아직 저장한 템플릿이 없어요. 글자에 애니메이션을 입힌 뒤 내 템플릿으로 저장하세요." : "아직 저장한 설정이 없어요. 글자 모양을 고친 뒤 내 설정으로 저장하세요."}</div>}
        </>)}
      </div>
    </div>
  );
}
