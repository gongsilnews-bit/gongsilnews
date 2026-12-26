"use client";

// 타임라인 편집 왼쪽 [스티커] — 캡컷처럼 (2026-12-25 사장님 "그래픽으로 하지 말고 그냥 스티커로 · 스티커는 말 그대로 이미지 또는 GIF")
//  왼쪽 분류(Editor 의 TL_GROUPS): 내 보관함(즐겨찾기 · 스티커 가져오기) · 스티커 분류. 누르면 재생 막대 자리에 바로, 끌어다 놓아도 된다
//  글을 고쳐 써야 쓸모 있는 것(자막바·가격·표시광고 …)은 [텍스트 › 글자 카드] — 같은 칸을 쓰고, 넣은 뒤 오른쪽 속성에서 글을 고친다
import React, { useEffect, useMemo, useRef, useState } from "react";
import { CATS, FULL_STYLES, STILL_STYLES, stickerThumb, keyOf, motionLayerAnim, stickerAnim, stickerFileName, stickerPng, type Sticker } from "./Stickers";
import { TEMPLATES, TPL_PREFIX, drawTemplate, thumbOf, toggleGFav, tplFonts, tplTextOf, useGFav, type TplDef } from "./Templates";
import { tplPreviewStyles } from "./tplPreviewAnim";
import { DRAG_TIP, PlusDot, dragDone, markDrag } from "./dragAdd";
import { DRAG_STICKER, errText, stickerDrag, videoBridge, type LayerAnim, type LibItem, type Project } from "./types";
import { loadMine, saveMine } from "./stickerFiles";
import { C, FONT, Icon } from "./ui";

export type PicItem = { item: LibItem; name: string; w: number; y?: number; anim?: LayerAnim; spec?: { style: string; text: string; icon?: string; color?: string; mo?: number }; clicks?: number[]; pic?: boolean };
type Tile = { key: string; name: string; s?: Sticker; d?: TplDef; /** 끌어온 그림·GIF */ f?: LibItem };
type Cat = { id: string; label: string; stk?: string; tpl?: (d: TplDef) => boolean; /** 고쳐 써야 하는 글(값) — 스티커에서는 뺀다 */ num?: boolean };

const cat = (c: string) => (d: TplDef) => d.cat === c;
const money = (d: TplDef) => d.label.startsWith("지폐");
const lbl = (id: string) => CATS.find((c) => c.id === id)?.label || id;
const hasNum = (s: Sticker) => /\d/.test(s.text);
// 스티커 — 그림 그대로 쓰는 것
const STK: Cat[] = [
  { id: "comic", label: lbl("comic"), stk: "comic" }, { id: "fx", label: lbl("fx"), stk: "fx" }, { id: "react", label: "반응", tpl: cat("반응") },
  { id: "arrow", label: "화살표", stk: "point" }, { id: "like", label: "좋아요·알림", tpl: cat("좋아요·알림") }, { id: "subs", label: "구독 버튼", tpl: (d) => d.cat === "구독 버튼" && !d.fields.some((f) => f.mem || /채널명/.test(f.label)) },
  { id: "money", label: "돈", tpl: money },
  ...["hot", "price", "place", "home", "biz", "opt", "size", "state", "call", "aptlogo"].map((id): Cat => ({ id, label: lbl(id), stk: id })),
];
// 글자 카드 — 글을 고쳐 쓰는 것
const CARD: Cat[] = [
  ...["자막바", "제목", "말풍선·카드", "예능 자막", "예능 글자", "브이로그"].map((c): Cat => ({ id: c, label: c, tpl: cat(c) })),
  { id: "screen", label: "검색창·화면", tpl: (d) => d.cat === "검색창·화면" && !money(d) }, { id: "움직이는", label: "움직이는 카드", tpl: cat("움직이는") }, { id: "point", label: "가리키기", tpl: cat("가리키기") },
  { id: "num", label: "가격·면적", num: true }, { id: "sns", label: "SNS 계정", tpl: (d) => d.cat === "SNS 팔로우" || (d.cat === "구독 버튼" && d.fields.some((f) => f.mem || /채널명/.test(f.label))) },
  { id: "aptbg", label: lbl("aptbg"), stk: "aptbg" }, { id: "ad", label: "부동산 표시광고", tpl: cat("부동산 표시광고") },
];
export const STK_FIRST = "comic";
export const STK_SUBS: [string, string][] = [["sticker:fav", "즐겨찾기"], ["sticker:mine", "스티커 가져오기"], ...STK.map((c): [string, string] => [`sticker:${c.id}`, c.label])];
export const CARD_SUBS: [string, string][] = CARD.map((c): [string, string] => [`text:g:${c.id}`, c.label]);
export const stkHeads = (subs: [string, string][]): [string, [string, string][]][] => [["내 보관함", subs.slice(0, 2)], ["스티커", subs.slice(2)]];

const stkTile = (s: Sticker): Tile => ({ key: `stk:${keyOf(s)}`, name: s.text.split("|")[1] || s.text, s });
const tplTile = (d: TplDef): Tile => ({ key: `tpl:${d.id}`, name: d.label, d });
function tilesOf(c: Cat | undefined, card: boolean): Tile[] {
  if (!c) return [];
  if (c.num) return ["price", "size"].flatMap((id) => CATS.find((x) => x.id === id)?.items || []).filter(hasNum).map(stkTile);
  const a = c.stk ? (CATS.find((x) => x.id === c.stk)?.items || []).filter((s) => card || !hasNum(s)).map(stkTile) : [];
  return [...a, ...(c.tpl ? TEMPLATES.filter(c.tpl).map(tplTile) : [])];
}
/** 번호표(codesCatalog)용 — 스티커·글자 카드 전부 */
export const allTiles = () => {
  const of = (cs: Cat[], card: boolean) => cs.flatMap((c) => tilesOf(c, card).map((t) => ({ key: t.key, name: t.name, group: c.label })));
  return { stk: of(STK, false), card: of(CARD, true) };
};
/** 템플릿 처음 글 — 기억해 둔 SNS 아이디가 있으면 그것 */
const tplText = (d: TplDef) => { let m: Record<string, string> = {}; try { m = JSON.parse(localStorage.getItem("studio.tplMem.v1") || "{}"); } catch {} return tplTextOf(d.fields.map((f) => (f.mem && m[f.mem] ? m[f.mem] : f.def))); };

function Card({ t, img, fav, wide, busy, onAdd, onFav, onDrag, onDel }: { t: Tile; img?: string; fav?: boolean; wide: boolean; busy: boolean; onAdd: () => void; onFav?: () => void; onDrag: (e: React.DragEvent) => void; onDel?: () => void }) {
  const [hov, setHov] = useState(false);
  const mv = hov && t.d ? tplPreviewStyles(t.d.anim) : null;
  const round: React.CSSProperties = { position: "absolute", width: 22, height: 22, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
  return (
    <div role="button" tabIndex={0} data-stk={t.key} title={`${t.name} — ${DRAG_TIP}`} className="drag-tile" onKeyDown={(e) => { if (e.key === "Enter") onAdd(); }} draggable onDragStart={onDrag} onDragEnd={dragDone}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ position: "relative", ...(wide ? { height: 92 } : { aspectRatio: "1 / 1" }), borderRadius: 8, border: `1px solid ${hov ? C.sel : "transparent"}`, boxSizing: "border-box", background: "#3a3a3f", cursor: busy ? "default" : "grab", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", padding: 7, opacity: busy ? 0.5 : 1 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span style={{ width: "100%", height: "100%", ...mv?.outer }}><span style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", ...mv?.inner }}>{img ? <img src={img} alt={t.name} draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.35))" }} /> : <span style={{ fontSize: 11.5, color: C.sub }}>{t.name}</span>}</span></span>
      {onFav && (hov || fav) && <span role="button" title={fav ? "즐겨찾기 빼기" : "즐겨찾기 — [내 보관함]에 모여요"} onClick={(e) => { e.stopPropagation(); onFav(); }} style={{ ...round, right: 4, top: 4, background: "rgba(0,0,0,.5)", color: fav ? "#facc15" : "#fff" }}><Icon name="star" size={13} stroke={fav ? 2.6 : 1.8} /></span>}
      {onDel && hov && <span role="button" title="여기서 빼기 (파일은 그대로)" onClick={(e) => { e.stopPropagation(); onDel(); }} style={{ ...round, right: 4, top: 4, background: "rgba(0,0,0,.5)", color: "#fff" }}><Icon name="trash" size={12} /></span>}
      <PlusDot onAdd={onAdd} />
    </div>
  );
}

export function StickerBin({ cat: key, project, onAdd }: { /** 스티커 분류 이름, 글자 카드면 g:분류 */ cat: string; project: Project; onAdd: (it: PicItem) => Promise<void> }) {
  const b = videoBridge()!;
  const card = key.startsWith("g:"), id = card ? key.slice(2) : key;
  const favs = useGFav();
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [mine, setMine] = useState<LibItem[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  useEffect(() => { setQ(""); setErr(""); }, [key]);
  const reload = async () => { const ids = loadMine(); if (!ids.length) return setMine([]); const all = await b.lib.list({ kind: "image" }).catch(() => [] as LibItem[]); const m = new Map(all.map((x) => [x.id, x])); setMine(ids.flatMap((x) => m.get(x) || [])); };
  useEffect(() => { if (id === "mine" && !card) void reload(); }, [id, card]); // eslint-disable-line react-hooks/exhaustive-deps
  const cats = card ? CARD : STK;
  const words = q.replace(/\s+/g, "").toLowerCase();
  const list = useMemo((): Tile[] => {
    const uniq = (v: Tile[]) => v.filter((x, i) => v.findIndex((y) => y.key === x.key) === i);
    if (id === "mine" && !card) return mine.map((f) => ({ key: `file:${f.id}`, name: f.name.replace(/\.\w+$/, ""), f }));
    if (id === "fav" && !card) return uniq([...STK.flatMap((c) => tilesOf(c, false)), ...CARD.flatMap((c) => tilesOf(c, true))]).filter((t) => favs.includes(t.key));
    if (words) return uniq(cats.flatMap((c) => tilesOf(c, card).filter((t) => `${c.label}${t.name}`.replace(/\s+/g, "").toLowerCase().includes(words))));
    return tilesOf(cats.find((c) => c.id === id), card);
  }, [id, card, words, favs, mine]); // eslint-disable-line react-hooks/exhaustive-deps
  // 그림 — 몇 개씩 차례로 그린다 (칸이 멈추지 않게)
  const have = useRef(thumbs);
  have.current = thumbs;
  useEffect(() => {
    let live = true;
    void (async () => {
      await tplFonts().catch(() => {});
      let add: Record<string, string> = {}, t0 = performance.now();
      for (const t of list) {
        if (!live) return;
        if (t.f || have.current[t.key]) continue;
        try { add[t.key] = t.s ? await stickerThumb(t.s) : thumbOf(t.d!); } catch { continue; }
        if (performance.now() - t0 > 30) { const a = add; setThumbs((v) => ({ ...v, ...a })); add = {}; await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
      }
      if (live) setThumbs((v) => ({ ...v, ...add }));
    })();
    return () => { live = false; };
  }, [list]);

  const make = async (t: Tile): Promise<PicItem> => {
    if (t.f) return { item: t.f, name: t.name, w: 0.3, pic: true };
    if (!b.lib.saveImage) throw new Error("앱을 껐다 켜 주세요");
    if (t.s) {
      const s = t.s, still = STILL_STYLES.has(s.style), m: Sticker = still ? s : { ...s, mo: 1 };
      const item = await b.lib.saveImage(project.dir, await stickerPng(m), stickerFileName(s.text));
      return { item, name: t.name, w: FULL_STYLES.has(s.style) ? 1 : 0.4, y: FULL_STYLES.has(s.style) ? 0.5 : 0.35, anim: still ? stickerAnim(s.style) : motionLayerAnim(m), spec: { style: s.style, text: s.text, icon: s.icon, color: s.color, ...(still ? {} : { mo: 1 }) }, pic: !card };
    }
    const d = t.d!, style = TPL_PREFIX + d.id, text = tplText(d);
    await tplFonts();
    const item = await b.lib.saveImage(project.dir, drawTemplate(style, text, d.color).toDataURL("image/png"), `템플릿_${d.label}`);
    return { item, name: d.label, w: d.w, y: d.y, anim: d.anim, spec: { style, text, color: d.color }, clicks: d.clicks, pic: !card };
  };
  /** 즐겨찾기에는 글자 카드도 섞여 있다 — 그것은 글을 고칠 수 있게 */
  const picOf = (t: Tile) => (card ? false : id === "fav" ? STK.some((c) => tilesOf(c, false).some((x) => x.key === t.key)) : true);
  const add = async (t: Tile) => {
    if (busy) return;
    setBusy(t.key); setErr("");
    try { await onAdd({ ...(await make(t)), pic: picOf(t) }); } catch (e) { setErr(errText(e)); } finally { setBusy(""); }
  };
  const drag = (e: React.DragEvent, t: Tile) => {
    e.dataTransfer.setData(DRAG_STICKER, t.name);
    e.dataTransfer.effectAllowed = "copy";
    stickerDrag.put = null;
    markDrag(t.name);
    stickerDrag.make = async () => { const m = await make(t); return { item: m.item, o: { anim: m.anim, w: m.w, y: m.y, spec: m.spec, pic: picOf(t) } }; };
  };
  const pickFiles = async () => {
    setErr("");
    try {
      const got = (await b.lib.pick({ kinds: "media" })).filter((x) => x.kind === "image");
      if (!got.length) return;
      saveMine([...new Set([...got.map((x) => x.id), ...loadMine()])]);
      await reload();
    } catch (e) { setErr(errText(e)); }
  };
  const label = words ? `찾은 것 ${list.length}개` : id === "fav" ? "즐겨찾기" : id === "mine" ? "가져온 스티커" : cats.find((c) => c.id === id)?.label;
  const isMine = id === "mine" && !card;
  return (
    <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", background: C.panel, color: C.text, fontFamily: FONT }}>
      {isMine ? (
        <div style={{ flexShrink: 0, padding: "12px 12px 0" }}>
          <button type="button" onClick={() => void pickFiles()} style={{ width: "100%", height: 64, borderRadius: 8, border: "1px dashed #4a4a52", background: "#2a2a2e", color: C.text, fontFamily: FONT, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 600 }}><Icon name="plus" size={14} stroke={2.4} />스티커 가져오기</span>
            <span style={{ fontSize: 11.5, color: C.dim }}>이미지(PNG·JPG·WEBP) · GIF</span>
          </button>
        </div>
      ) : (
        <div style={{ flexShrink: 0, padding: "10px 12px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, height: 30, padding: "0 9px", borderRadius: 6, border: "1px solid #3a3a40", background: "#222226" }}>
            <Icon name="search" size={14} />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder={card ? "글자 카드 검색" : "스티커 검색"} style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT }} />
          </div>
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 12 }}>
        <div style={{ fontSize: 12.5, color: C.sub, fontWeight: 600, margin: "0 0 8px" }}>{label}</div>
        <div style={{ display: "grid", gridTemplateColumns: card ? "1fr 1fr" : "repeat(auto-fill, minmax(104px, 1fr))", gap: 10 }}>
          {list.map((t) => <Card key={t.key} t={t} img={t.f ? t.f.url || t.f.thumb : thumbs[t.key]} wide={card} busy={busy === t.key} fav={favs.includes(t.key)} onAdd={() => void add(t)} onFav={t.f ? undefined : () => toggleGFav(t.key)} onDrag={(e) => drag(e, t)}
            onDel={t.f ? () => { saveMine(loadMine().filter((x) => x !== t.f!.id)); void reload(); } : undefined} />)}
        </div>
        {!list.length && !isMine && <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.7, wordBreak: "keep-all" }}>{words ? "맞는 것이 없어요." : "아직 별표한 스티커가 없어요."}</div>}
        {err && <div style={{ marginTop: 10, fontSize: 12.5, color: "#f87171", lineHeight: 1.6 }}>{err}</div>}
      </div>
    </div>
  );
}
