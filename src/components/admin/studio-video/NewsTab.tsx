"use client";

// 타임라인 편집 — [텍스트 › 뉴스자막] 우리 뉴스 자막 (2026-12-25 사장님 "우리 뉴스 자막 있잖아 그거 적용해줘 · 상단 하단 · 이름표")
//  하단 자막 = 캡션의 모양(띠) · 소제목·이름표 = 타임라인에 따로 놓는 막대(Layer.nt) — 녹화 창과 같은 그림(newsSub·newsGfx). 일반 텍스트에서는 그 글자 뒤에 띠만 깐다
import { useEffect, useState } from "react";
import { C, FONT } from "./ui";
import { NEWS_LIST } from "./NewsPick";
import { drawBand, drawNameTab, getBandImgs, lightBand } from "./newsGfx";
import { BAND_TPLS, NEWS_TPLS, type NewsTpl } from "./newsTpls";
import { drawTpl } from "./newsTplDraw";
import { loadFont } from "./Pickers";
import type { NewsPiece } from "./newsSub";
import { DRAG_TIP, PlusDot, addDrag } from "./dragAdd";

type NewsTabPart = "top" | "bar";

const thumbs = new Map<string, string>();
/** 고르는 그림 — 실제로 놓이는 모양 */
function thumb(part: NewsTabPart, b: string) {
  const k = `${part}|${b}`;
  let u = thumbs.get(k);
  if (u) return u;
  const c = document.createElement("canvas");
  c.width = 300; c.height = 112;
  const g = c.getContext("2d")!;
  const say = (t: string, x: number, y: number, px: number, fg: string) => { g.fillStyle = fg; g.font = `800 ${px}px ${FONT}`; g.textBaseline = "middle"; g.fillText(t, x, y); };
  const fg = b !== "none" && lightBand(b) ? "#111111" : "#ffffff";
  if (part === "bar") { const d = b || "s:dark"; const nm = drawNameTab(g, b || undefined, 14, 18, 116, 26); say("이름", 26, 32, 17, nm.fg); drawBand(g, d, 14, 44, 272, 48, false, true); say("글자를 써 주세요", 32, 69, 27, fg); }
  else {
    drawBand(g, b || "s:red", 14, 16, 250, 42, false, true); say("소제목", 30, 38, 26, fg);
    g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(14, 58); g.lineTo(258, 58); g.lineTo(276, 96); g.lineTo(14, 96); g.fill(); say("둘째 줄", 30, 78, 22, "#151515");
  }
  u = c.toDataURL();
  if (document.fonts.check(`800 20px Pretendard`)) thumbs.set(k, u);
  return u;
}

/** 템플릿 그림 — 실제 그리는 것 그대로 작게 */
function tplThumb(t: NewsTpl) {
  const k = `tpl|${t.id}`;
  let u = thumbs.get(k);
  if (u) return u;
  const c = document.createElement("canvas");
  c.width = 330; c.height = 128;
  const g = c.getContext("2d")!, base: { font: string; bold: boolean; outlineWidth: number } = { font: "Pretendard", bold: true, outlineWidth: 0 };
  const a = t.a || (t.part === "top" ? "윗줄 제목" : "이름"), b = [t.part === "top" ? "아랫줄 제목" : "글자를 써 주세요"];
  const go = (x: number, y: number) => drawTpl(g, t, a, b, { ...base, ...t.r1.look }, { ...base, ...t.r2.look }, x, y, t.part === "top" ? 460 : 640, 1);
  const [, , w, h] = go(-9000, 0), s = Math.min(296 / w, 100 / h);
  g.save(); g.translate((330 - w * s) / 2, (128 - h * s) / 2); g.scale(s, s); go(0, 0); g.restore();
  u = c.toDataURL();
  if ([t.r1.look.font, t.r2.look.font].every((f) => ready.has(f || ""))) thumbs.set(k, u);
  return u;
}
/** 견본에 쓰는 글꼴 — 받은 것 */
const ready = new Set<string>([""]);
function useTplFonts() {
  const [, set] = useState(0);
  useEffect(() => {
    let on = true;
    const all = [...new Set(NEWS_TPLS.flatMap((t) => [t.r1.look.font, t.r2.look.font]))].filter((f): f is string => Boolean(f) && !ready.has(f!));
    if (all.length) void Promise.all(all.map((f) => loadFont(f).then(() => document.fonts.load(`800 40px '${f}'`, "가A")).then(() => { ready.add(f); }, () => {}))).then(() => { if (on) set((n) => n + 1); });
    return () => { on = false; };
  }, []);
}

export function NewsTab({ show = "news", sub, onAdd, piece, drag }: {
  /** 왼쪽 [텍스트 추가] — 눌러서는 안 들어가고 끌거나 [+] 로 */
  drag?: boolean;
  /** 뉴스 = 이름표 + 하단 자막 · 소제목 = 윗줄 + 아랫줄 — 어디서 열어도 같은 2단 그림 (2026-12-25 사장님 "2단을 맞춰줘") */
  show?: "news" | "head";
  /** 캡션 — 하단 자막 띠 (set null = 없음) */
  sub?: { on: boolean; band: string; /** 16:9 · 9:16 */ ok: boolean; set: (b: string | null) => void };
  /** 새로 넣기 (또는 고른 글자를 이 모양으로) */
  onAdd?: (part: "top" | "bar", band: string, tpl?: string) => void;
  /** 넣은 뉴스·소제목 띠 바꾸기 (글·글꼴은 [기본] 칸) */
  piece?: { nt: NewsPiece; set: (patch: Partial<NewsPiece>) => void };
}) {
  const p: NewsTabPart = (piece ? piece.nt.part === "top" : show === "head") ? "top" : "bar";
  const cur = piece ? (piece.nt.tpl ? undefined : p === "bar" ? piece.nt.sub || "" : piece.nt.band) : sub ? (sub.on ? sub.band : null) : undefined;
  useTplFonts();
  const tpls = sub ? [] : NEWS_TPLS.filter((t) => t.part === (p === "top" ? "top" : "name"));
  const pick = (b: string | null) => {
    if (piece) return piece.set(p === "bar" ? { tpl: undefined, sub: b || "", band: "" } : { tpl: undefined, band: b || "" });
    if (sub) return sub.set(b);
    onAdd?.(p, b || "");
  };
  const kindName = p === "top" ? "소제목" : "뉴스", pickTpl = (id: string) => (piece ? piece.set({ tpl: id }) : onAdd?.(p, "", id));
  const card = (b: string | null, title: string, inner: React.ReactNode) => (
    <button key={b === null ? "off" : b || "def"} type="button" title={drag ? `${title} — ${DRAG_TIP}` : title} data-news={`${p}:${b === null ? "off" : b}`} className={drag ? "drag-tile" : undefined} {...(drag ? addDrag(kindName, () => pick(b)) : { onClick: () => pick(b) })}
      style={{ position: "relative", height: 58, padding: 0, borderRadius: 6, border: `2px solid ${cur === b ? C.sel : "transparent"}`, background: "#3a3b40", overflow: "hidden", cursor: drag ? "grab" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT }}>{inner}{drag && <PlusDot onAdd={() => pick(b)} />}</button>
  );
  const pic = (src: string, alt: string) => <img src={src} alt={alt} draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} />; // eslint-disable-line @next/next/no-img-element
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {sub && !sub.ok ? <div style={{ fontSize: 12.5, color: C.dim }}>하단 자막 띠는 16:9 · 9:16 영상에서 쓸 수 있어요.</div> : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          {sub && card(null, "없음", "없음")}
          {NEWS_LIST.filter(([b]) => b || p !== "top").map(([b, n]) => card(b, n, pic(thumb(p, b), n)))}
          {sub && BAND_TPLS.map((t) => card(`t:${t.id}`, t.label, pic(thumb("bar", `t:${t.id}`), t.label)))}
          {getBandImgs().map((m) => card(`u:${m.id}`, "내 사진", pic(m.url, "내 사진")))}
        </div>
      )}
      {[...new Set(tpls.map((t) => t.group))].map((gr) => (
        <div key={gr}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: C.sub, margin: "8px 0 7px" }}>{gr}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {tpls.filter((t) => t.group === gr).map((t) => (
              <button key={t.id} type="button" title={drag ? `${t.label} — ${DRAG_TIP}` : t.label} data-tpl={t.id} className={drag ? "drag-tile" : undefined} {...(drag ? addDrag(kindName, () => pickTpl(t.id)) : { onClick: () => pickTpl(t.id) })}
                style={{ position: "relative", height: 70, padding: 0, borderRadius: 6, border: `2px solid ${piece?.nt.tpl === t.id ? C.sel : "transparent"}`, background: "#54575f", overflow: "hidden", cursor: drag ? "grab" : "pointer" }}>{pic(tplThumb(t), t.label)}{drag && <PlusDot onAdd={() => pickTpl(t.id)} />}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
