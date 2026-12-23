"use client";

/**
 * 쇼츠 만들기 › ② 테마 (2026-11-05 사장님: "테마를 고르면 자막부터 음악·성우까지 · 디테일은 본인이 · 직관적으로")
 *  위: 테마 칸 (공실 첫 사진 위에 그 테마 제목·자막을 얹은 작은 세로 화면) — 기본 5 + 내 테마 3
 *  아래: 지금 정해진 성우 · 자막 · 음악 세 줄, 줄마다 [바꾸기]. 바꾸면 "내가 고침" → [내 테마로 저장]
 */
import React, { useEffect, useRef, useState } from "react";
import type { TypecastVoice } from "./types";
import { C, FONT, Icon } from "./ui";
import { fontCss } from "@/lib/studio-video/fonts";
import { loadFont } from "./Pickers";
import { BASIC_GROUPS, SubPresetGrid } from "./SubPresets";
import { VoiceAvatar, koVoice } from "./voiceKo";
import { drawSticker, warmApt } from "./Stickers";
import { CAM_TPLS } from "./camLayout";
import { LayoutSample } from "./CamTplPanel";
import { HIDDEN_THEMES, MY_THEME_SLOTS, SHORTS_MUSIC, THEME_ORDER, SHORTS_THEMES, YT_THEMES, isYtTheme, loadBaseThemes, loadMyThemes, saveMyThemes, type ShortsTheme } from "./webThemes";
import { WEB_VOICE_SPEED, WEB_VOICE_SPEEDS } from "./webBridge";

/** 웹 AI 목소리 빠르기 — 1.25배가 처음 값 (2026-11-05 사장님) */
const fontsOf = (t: ShortsTheme) => [t.sub.font, t.title.font, t.office.font].filter(Boolean) as string[];

/* 단지소개 미리보기 — 테마마다 다른 브랜드로 견본 (실제 영상은 고른 공실의 단지 이름으로 브랜드를 알아낸다) */
const APT_SAMPLE: Record<string, string> = { cx_sig: "hillstate", cx_ivory: "raemian", cx_green: "prugio", cx_night: "thesharp", cx_news: "xi" };
const aptPrev = new Map<string, string>();
function useAptFrame(t: ShortsTheme, place: string) {
  const a = t.kit?.apt;
  const key = a ? `${t.id}|${a.brand || ""}|${a.mode}|${a.fb}|${a.tag}|${place}` : "";
  const [url, setUrl] = useState(() => aptPrev.get(key) || "");
  useEffect(() => {
    if (!a || a.news) { setUrl(""); return; } // 뉴스칼럼은 배경 없이 (2026-11-07 쇼츠배경 없앰)
    if (aptPrev.has(key)) { setUrl(aptPrev.get(key)!); return; }
    let live = true;
    void warmApt().then(() => {
      if (!live) return;
      const brand = a.brand || APT_SAMPLE[t.id] || "raemian";
      const u = drawSticker({ style: "apt", text: `${a.tag}|${place || "단지 이름"}|`, icon: `${brand}:${a.mode}` }).toDataURL("image/png");
      aptPrev.set(key, u);
      setUrl(u);
    });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

/** 테마 미리보기 — 작은 세로 화면 (유튜브 16:9 면 가로 화면, 2026-12-23) */
function Mini({ t, photo, place, sample, w, wide }: { t: ShortsTheme; photo: string; place: string; sample: string; w: number; wide?: boolean }) {
  const lay = t.kit?.cam ? CAM_TPLS.find((x) => x.id === t.kit!.cam) : undefined;
  if (lay) return <LayoutSample t={lay} w={w} photo={photo} />; // 유튜브 템플릿 = 화면 배치 견본 (2026-12-23)
  const h = Math.round(wide ? (w * 9) / 16 : (w * 16) / 9);
  const sub = t.sub;
  const frame = useAptFrame(t, place);
  const fs = wide ? Math.max(7, Math.round(h * 0.11)) : Math.max(9, Math.round(w * 0.105 * Math.min(1, (Number(t.sub.size) || 118) / 118))); // 자막 크기를 줄인 테마는 미리보기도 작게 (2026-12-23)
  return (
    <div style={{ position: "relative", width: w, height: h, borderRadius: 8, overflow: "hidden", background: photo ? `#222 url("${photo}") center/cover` : "linear-gradient(160deg,#4b5675,#1f2433)" }}>
      {frame && <img src={frame} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />}
      {!frame && <div style={{ position: "absolute", ...(wide ? { left: "5%", top: "7%" } : { left: "50%", top: "8%", transform: "translateX(-50%)" }), maxWidth: wide ? "60%" : "88%", padding: "2px 6px", borderRadius: 3, background: t.kit?.titleStyle?.box === false ? "transparent" : t.title.boxColor, color: t.title.color, fontFamily: fontCss(t.title.font), fontWeight: 800, fontSize: wide ? Math.max(6, Math.round(h * 0.09)) : Math.max(7, Math.round(w * 0.075)), ...(t.kit?.titleStyle?.box === false ? stroke(t.kit.titleStyle as typeof sub, Math.max(7, Math.round(w * 0.075))) : {}), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{place}</div>}
      <div style={{ position: "absolute", left: "6%", right: "6%", top: wide ? "72%" : frame ? "70%" : "66%", textAlign: "center", lineHeight: 1.25, ...(wide ? { whiteSpace: "nowrap", overflow: "hidden" } : {}) }}>
        <span style={{ fontFamily: fontCss(sub.font), fontWeight: sub.bold === false ? 500 : 800, fontSize: fs, color: sub.color || "#fff", padding: sub.bg ? "1px 5px" : 0, borderRadius: 3,
          background: sub.bg ? hexA(sub.bgColor || "#000", sub.bgOpacity ?? 0.62) : undefined, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone", ...stroke(sub, fs) }}>{sample}</span>
      </div>
    </div>
  );
}
/** 작은 견본용 테두리·그림자 — 글자 뒤로 (paint-order) 얇게 */
function stroke(sub: ShortsTheme["sub"], fs: number): React.CSSProperties {
  const ow = sub.bg ? 0 : Number(sub.outlineWidth ?? 3);
  const sh = !sub.bg && Number(sub.shadow) > 0 ? `${Math.max(1, fs * 0.08)}px ${Math.max(1, fs * 0.08)}px 0 ${sub.shadowColor || "#000"}` : undefined;
  // 빛(glow) — 일본예능처럼 글자 둘레 색 빛도 미리보기에 (2026-12-23 사장님: "색이 적용되지 않았는데")
  const gs = Number((sub as { glowSize?: number }).glowSize ?? 1) || 1;
  const gl = !sub.bg && sub.glow ? `0 0 ${Math.max(2, fs * 0.22 * gs)}px ${sub.glow}, 0 0 ${Math.max(1, fs * 0.1 * gs)}px ${sub.glow}` : undefined;
  return { ...(ow > 0 ? { WebkitTextStroke: `${Math.min(3, Math.max(0.8, ow * fs * 0.035))}px ${sub.outline || "#000"}`, paintOrder: "stroke fill" } : {}), textShadow: [gl, sh].filter(Boolean).join(", ") || undefined };
}
function hexA(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* 테마 분류 탭 (2026-11-06 사장님: "테마를 3종류로 — 공실소개 · 단지소개 · 뉴스칼럼") — 기본 테마만 나누고, 내 테마는 어느 탭에서나 */
// 뉴스칼럼 탭·테마는 없앰 (2026-11-08 사장님: "아직 촌스러워 · 통째로 없애줘")
export type ThemeCat = "vacancy" | "complex";
export const THEME_CATS: [ThemeCat, string][] = [["vacancy", "공실소개"]]; // 단지소개 탭 없앰 (2026-11-10 사장님: "단지소개 싹다 없애줘")
// 기존 다섯 테마는 모두 공실소개 (2026-11-06 사장님: "있는 거에서 나누지 마") — 단지소개·뉴스칼럼 테마는 새로 만들어 넣는다
const CAT_OF: Record<string, ThemeCat> = { navy: "vacancy", impact: "vacancy", premium: "vacancy", fresh: "vacancy", news: "vacancy",
  cx_sig: "complex", cx_ivory: "vacancy" /* 래미안은 공실소개로 (2026-11-10) */, cx_green: "complex", cx_night: "complex", cx_news: "complex" }; // 단지소개 (2026-11-06)
export const catOfTheme = (id: string): ThemeCat => CAT_OF[id] || "vacancy";

export default function WebThemePick({ theme, onTheme, photo, place, sample, voices, voiceId, voiceOn, onVoiceOn, onPickVoice, disabled, cat: catProp, speed, onSpeed, free, onFree, ai, onAi, wide }: {
  /** 유튜브 16:9 — 유튜브 기본 템플릿 5개(YT_THEMES)를 가로 견본으로 (2026-12-23 사장님) */
  wide?: boolean;
  /** [AI편집] — 꾸밈은 내 AI 가 (복붙). 자유편집 칸 아래 반쪽 (2026-11-11) */
  ai?: boolean;
  onAi?: () => void;
  /** [자유편집] — 테마 꾸밈 없이 시작 (2026-11-11 사장님: "테마 없이도 시작 가능하게") */
  free?: boolean;
  onFree?: () => void;
  theme: ShortsTheme;
  onTheme: (t: ShortsTheme, fromTile: boolean) => void;
  photo: string;
  place: string;
  sample: string;
  voices: TypecastVoice[] | null;
  voiceId: string;
  voiceOn: boolean;
  onVoiceOn: (on: boolean) => void;
  onPickVoice: () => void;
  /** 목소리 빠르기 (배) — 처음 1.2 (2026-11-10) */
  speed: number;
  onSpeed: (v: number) => void;
  disabled?: boolean;
  /** 처음 탭 — 대본이 어디서 왔는지로 (공실 → 공실소개, 뉴스칼럼·자유 글 → 뉴스칼럼) */
  cat?: ThemeCat;
}) {
  const [mine, setMine] = useState<(ShortsTheme | null)[]>(() => Array.from({ length: MY_THEME_SLOTS }, () => null));
  const [base, setBase] = useState(theme.id); // 고른 칸 (고치면 theme 만 바뀌고 base 는 그대로)
  const [open, setOpen] = useState<"" | "sub" | "music" | "save">("");
  const [playing, setPlaying] = useState("");
  const au = useRef<HTMLAudioElement | null>(null);
  const [bases, setBases] = useState<ShortsTheme[]>(SHORTS_THEMES); // 최고관리자가 바꾼 기본 테마가 있으면 그것
  useEffect(() => { setMine(loadMyThemes()); void loadBaseThemes().then(setBases); }, []);
  useEffect(() => { if (theme.id) setBase(theme.id); }, [theme.id]); // 지난번 테마(내 테마 포함)로 열 때
  useEffect(() => { [...bases, ...YT_THEMES, ...mine.filter(Boolean)].flatMap((t) => fontsOf(t as ShortsTheme)).forEach((f) => loadFont(f).catch(() => {})); }, [mine, bases]);
  useEffect(() => () => au.current?.pause(), []);

  const play = (url: string, rate = 1) => {
    au.current?.pause();
    if (playing === url) { setPlaying(""); return; }
    const a = new Audio(url);
    a.volume = rate === 1 ? 0.6 : 1;
    a.playbackRate = rate;
    a.onended = () => setPlaying("");
    void a.play().catch(() => setPlaying(""));
    au.current = a;
    setPlaying(url);
  };
  const [cat, setCat] = useState<ThemeCat>("vacancy"); // 탭은 공실소개 하나 (2026-11-10)
  const catBases = wide ? YT_THEMES : bases.filter((t) => !HIDDEN_THEMES.has(t.id) && catOfTheme(t.id) === cat).sort((a, b) => (THEME_ORDER.indexOf(a.id) + 1 || 99) - (THEME_ORDER.indexOf(b.id) + 1 || 99));
  // 대본 종류가 바뀌면 그 탭으로 — 고른 테마가 그 탭에 없으면 탭의 첫 테마로
  useEffect(() => {
    if (!catProp) return;
    if (!bases.some((t) => catOfTheme(t.id) === catProp)) return; // 아직 테마가 없는 탭으로는 저절로 가지 않는다
    setCat(catProp);
    if (!theme.mine && catOfTheme(theme.id) !== catProp) { const f = bases.find((t) => catOfTheme(t.id) === catProp); if (f) { setBase(f.id); onTheme(f, true); } }
  }, [catProp]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickCat = (c: ThemeCat) => {
    setCat(c);
    if (!theme.mine && catOfTheme(theme.id) !== c) { const f = bases.find((t) => catOfTheme(t.id) === c); if (f) { setBase(f.id); setOpen(""); onTheme(f, true); } }
  };
  // 유튜브 ↔ 세로를 바꾸면 그 화면의 첫 기본 템플릿으로 (내 템플릿은 그대로)
  useEffect(() => {
    if (theme.mine || isYtTheme(theme.id) === Boolean(wide)) return;
    const f = catBases[0];
    if (f) { setBase(f.id); setOpen(""); onTheme(f, true); }
  }, [wide]); // eslint-disable-line react-hooks/exhaustive-deps
  const tiles = [...catBases, ...mine];
  const emptyCat = !catBases.length;
  const baseT = tiles.find((t) => t && t.id === base) as ShortsTheme | undefined;
  const changed = Boolean(baseT) && JSON.stringify({ ...baseT, id: "", name: "", mine: false }) !== JSON.stringify({ ...theme, id: "", name: "", mine: false });
  const v = (voices || []).find((x) => x.id === voiceId);
  const pick = (t: ShortsTheme) => { setBase(t.id); setOpen(""); onTheme(t, true); };
  const saveTo = (i: number) => {
    const t: ShortsTheme = { ...theme, voice: voiceOn && voiceId ? voiceId : theme.voice, id: `my${i + 1}-${Date.now().toString(36)}`, name: `내 템플릿 ${i + 1}`, mine: true };
    const next = mine.slice();
    next[i] = t;
    setMine(next);
    saveMyThemes(next);
    setBase(t.id);
    setOpen("");
    onTheme(t, false);
  };
  const remove = (i: number) => {
    if (!window.confirm(`내 템플릿 ${i + 1}을(를) 지울까요?`)) return;
    const next = mine.slice();
    next[i] = null;
    setMine(next);
    saveMyThemes(next);
    if (base === mine[i]?.id) pick(bases[0]);
  };

  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderTop: `1px solid ${C.line2}` };
  const label: React.CSSProperties = { width: 54, flexShrink: 0, fontSize: 13.5, fontWeight: 800, color: C.sub, display: "flex", alignItems: "center", gap: 5 };
  const change = (on: boolean): React.CSSProperties => ({ marginLeft: "auto", height: 32, padding: "0 12px", borderRadius: 6, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: on ? C.text : C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });
  const W = wide ? 210 : onFree ? 112 : 132; // 유튜브 가로 견본은 한 줄 3칸으로 크게 (2026-12-23) // 테마 칸 폭 — 자유편집 칸이 있으면 6칸이 한 줄에 들어가게 (2026-11-11) (2026-11-05 사장님: "테마 너무 작아 · 크게") — 기본 5개 한 줄, 내 테마 3개 아랫줄

  return (
    <div style={{ fontFamily: FONT }}>
      {/* 분류 탭 — 공실소개 · 단지소개 · 뉴스칼럼 */}
      {THEME_CATS.length > 1 && <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {THEME_CATS.map(([k, l]) => {
          const on = cat === k;
          return <button key={k} type="button" disabled={disabled} onClick={() => pickCat(k)}
            style={{ height: 34, padding: "0 16px", borderRadius: 17, border: `1.5px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", color: on ? "#fff" : C.sub, fontSize: 13.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>{l}</button>;
        })}
      </div>}
      {emptyCat && <div style={{ padding: "18px 14px", marginBottom: 10, borderRadius: 8, border: `1px dashed ${C.line2}`, color: C.sub, fontSize: 13.5, lineHeight: 1.6 }}>{THEME_CATS.find(([k]) => k === cat)?.[1]} 템플릿은 준비 중이에요. 지금은 [공실소개] 템플릿이나 아래 내 템플릿을 써 주세요.</div>}
      {/* 테마 칸 — 누르면 성우·자막·음악까지 한 번에 */}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${wide ? 3 : onFree ? 6 : 5}, ${W}px)`, columnGap: onFree ? 8 : 12, rowGap: 10, justifyContent: "space-between", paddingBottom: 4 }}>
        {/* 자유편집 · AI편집 — 한 칸을 위아래 반으로 (2026-11-11 사장님: "자유편집 또는 AI편집 테마를 하나 둬서") */}
        {onFree && (() => {
          const H = Math.round(wide ? ((W - 5) * 9) / 16 : ((W - 5) * 16) / 9);
          const half = (on: boolean, icon: string, name: string, sub: string, onClick: () => void, tip: string) => (
            <button type="button" disabled={disabled} onClick={onClick} title={tip}
              style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, width: W, height: onAi ? Math.round((H - 6) / 2) + 5 : H + 5, padding: 0, /* AI편집이 없으면 자유편집 한 칸이 테마 칸 높이 그대로 (2026-12-23) */ borderRadius: 10, border: `2.5px solid ${on ? C.accent : C.line2}`, background: C.card, color: C.text, cursor: "pointer", fontFamily: FONT, textAlign: "center" }}>
              {on && <span style={{ position: "absolute", left: 6, top: 6, width: 20, height: 20, borderRadius: 10, background: C.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="check" size={11} /></span>}
              <Icon name={icon} size={20} />
              <span style={{ fontSize: 14, fontWeight: 800 }}>{name}</span>
              <span style={{ fontSize: 11, color: C.sub, lineHeight: 1.35 }}>{sub}</span>
            </button>
          );
          return (
            <div key="free" style={{ width: W, display: "flex", flexDirection: "column", gap: 6 }}>
              {half(Boolean(free && !ai), "pen", "자유편집", "꾸밈 없이 시작", onFree, "템플릿 꾸밈 없이 시작해요. 자막·목소리만 넣고 나머지는 편집에서 직접 꾸며요")}
              {onAi && half(Boolean(ai), "ai", "AI편집", "내 AI가 꾸밈", onAi, "내 ChatGPT·Gemini 에 복사해 보내고, 답을 붙여 넣으면 제목·강조·사진·음악을 정해요")}
            </div>
          );
        })()}
        {tiles.flatMap((t, i) => [
          i === catBases.length ? <div key="myhead" style={{ gridColumn: "1 / -1", fontSize: 13.5, fontWeight: 800, color: C.sub, marginTop: 6 }}>내 템플릿 <span style={{ fontWeight: 600, color: C.dim, fontSize: 12.5 }}>— 아래에서 고친 뒤 [내 템플릿으로 저장] (3개까지)</span></div> : null,
          (() => {
          if (!t) {
            const n = i - catBases.length + 1;
            return (
              <div key={`empty${i}`} title="아래에서 성우·자막·음악을 바꾼 뒤 [내 템플릿으로 저장]을 누르면 여기에 들어가요" style={{ width: W }}>
                <div style={{ width: W, height: mine.some(Boolean) ? Math.round(wide ? (W * 9) / 16 : (W * 16) / 9) : wide ? 63 : 84, borderRadius: 8, border: `1.5px dashed ${C.line2}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, color: C.dim, fontSize: 11.5, textAlign: "center", lineHeight: 1.4 }}>
                  <Icon name="plus" size={22} />비어 있음
                </div>
                <div style={{ fontSize: 12, color: C.dim, textAlign: "center", marginTop: 5 }}>내 템플릿 {n}</div>
              </div>
            );
          }
          const on = !free && base === t.id;
          return (
            <div key={t.id} style={{ width: W, position: "relative" }}>
              <button type="button" disabled={disabled} onClick={() => pick(t)} title={`${t.name} — 누르면 성우·자막·음악까지 이 템플릿으로`}
                style={{ display: "block", padding: 0, border: `2.5px solid ${on ? C.accent : "transparent"}`, borderRadius: 10, background: "transparent", cursor: "pointer" }}>
                <Mini t={t} photo={photo} place={place} sample={sample} w={W - 5} wide={wide} />
              </button>
              {on && <span style={{ position: "absolute", left: 8, top: 8, width: 24, height: 24, borderRadius: 12, background: C.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="check" size={13} /></span>}
              <button type="button" onClick={() => play(t.music)} title={`음악 듣기 — ${t.musicName}`}
                style={{ position: "absolute", right: 8, top: 8, width: 28, height: 28, borderRadius: 14, border: 0, background: "rgba(0,0,0,0.55)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                {playing === t.music ? <span style={{ width: 7, height: 7, background: "#fff" }} /> : <Icon name="play" size={11} />}
              </button>
              {t.mine && <button type="button" onClick={() => remove(i - catBases.length)} title="내 템플릿 지우기"
                style={{ position: "absolute", right: 6, bottom: 30, width: 20, height: 20, borderRadius: 10, border: 0, background: "rgba(0,0,0,0.55)", color: "#fff", cursor: "pointer", fontSize: 12, lineHeight: "20px", padding: 0 }}>×</button>}
              <div style={{ fontSize: 13.5, fontWeight: on ? 800 : 600, color: on ? C.text : C.sub, textAlign: "center", marginTop: 6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.mine ? t.name.replace(/^내 테마/, "내 템플릿") : t.name}</div>
            </div>
          );
          })(),
        ])}
      </div>

      {/* 고른 테마의 세부 — 줄마다 [바꾸기] */}
      <div style={{ marginTop: 12, borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px" }}>
          <b style={{ fontSize: 14.5 }}>{ai ? "AI편집" : free ? "자유편집" : theme.name}</b>
          {free && <span style={{ fontSize: 12.5, color: C.dim }}>템플릿 없이 기본 자막·목소리만 (음악은 고르면 넣어요). 자막 모양은 편집에서</span>}
          {!free && changed && <span style={{ fontSize: 12, fontWeight: 800, color: "#F59E0B", border: "1px solid #F59E0B", borderRadius: 4, padding: "0 5px" }}>내가 고침</span>}
          {!free && <span style={{ fontSize: 12.5, color: C.dim }}>세부는 아래에서 바꿀 수 있어요</span>}
          <button type="button" disabled={disabled} onClick={() => setOpen(open === "save" ? "" : "save")} style={{ ...change(open === "save"), color: C.accent, borderColor: C.accent }}>내 템플릿으로 저장</button>
        </div>
        {open === "save" && (
          <div style={{ display: "flex", gap: 8, padding: "0 12px 12px", flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 13, color: C.sub }}>어느 칸에 저장할까요?</span>
            {mine.map((m, i) => <button key={i} type="button" onClick={() => { if (!m || window.confirm(`내 템플릿 ${i + 1}을(를) 지금 모양으로 바꿀까요?`)) saveTo(i); }} style={change(false)}>내 템플릿 {i + 1}{m ? " (바꾸기)" : ""}</button>)}
          </div>
        )}

        {/* 성우 */}
        <div style={row}>
          <span style={label}><Icon name="voice" size={15} />성우</span>
          {voiceOn ? (v ? <><VoiceAvatar seed={v.id} gender={v.gender} age={v.age} name={koVoice(v.name).name} size={34} /><span style={{ fontSize: 14 }}><b>{koVoice(v.name).name}</b><span style={{ color: C.sub, fontSize: 12.5, marginLeft: 6 }}>{koVoice(v.name).desc}</span></span>
              {v.preview && <button type="button" onClick={() => play(v.preview, speed)} title={`성우 목소리 미리 듣기 (${speed}배)`} style={{ height: 28, padding: "0 10px", borderRadius: 14, border: `1px solid ${playing === v.preview ? C.accent : C.line2}`, background: playing === v.preview ? C.accent : "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, fontWeight: 700, fontFamily: FONT }}>
                {playing === v.preview ? <span style={{ width: 8, height: 8, background: "#fff" }} /> : <Icon name="play" size={12} />}미리 듣기</button>}
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, color: C.sub }}>빠르기
                <select value={speed} disabled={disabled} onChange={(e) => onSpeed(Number(e.target.value))} title="목소리 빠르기 — 처음 값 1.2배"
                  style={{ height: 28, padding: "0 6px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                  {WEB_VOICE_SPEEDS.map((x) => <option key={x} value={x}>{x.toFixed(1)}배{x === WEB_VOICE_SPEED ? " (기본)" : ""}</option>)}
                </select></label></>
            : <span style={{ fontSize: 13.5, color: C.dim }}>{voices === null ? "성우 불러오는 중…" : "성우를 골라 주세요"}</span>)
            : <span style={{ fontSize: 13.5, color: C.sub }}>목소리 없이 — 자막과 음악만</span>}
          <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <button type="button" disabled={disabled} onClick={() => onVoiceOn(!voiceOn)} style={{ ...change(!voiceOn), marginLeft: 0 }}>{voiceOn ? "목소리 없이" : "목소리 넣기"}</button>
            {voiceOn && <button type="button" disabled={disabled || !voices?.length} onClick={onPickVoice} style={{ ...change(false), marginLeft: 0 }}>바꾸기</button>}
          </span>
        </div>

        {/* 자막 — 자유편집은 기본 자막으로 시작하고 편집에서 고른다 */}
        {!free && <div style={row}>
          <span style={label}><Icon name="text" size={15} />자막</span>
          <span style={{ padding: "3px 10px", borderRadius: 4, background: theme.sub.bg ? hexA(theme.sub.bgColor || "#000", theme.sub.bgOpacity ?? 0.62) : "#3a3f4b", fontFamily: fontCss(theme.sub.font), fontWeight: 800, fontSize: 16, color: theme.sub.color || "#fff", ...stroke(theme.sub, 16) }}>바로 입주 가능해요</span>
          <button type="button" disabled={disabled} onClick={() => setOpen(open === "sub" ? "" : "sub")} style={change(open === "sub")}>{open === "sub" ? "닫기" : "바꾸기"}</button>
        </div>}
        {!free && open === "sub" && (
          <div style={{ padding: "4px 12px 12px", maxHeight: 260, overflowY: "auto" }}>
            <SubPresetGrid value={theme.sub} groups={BASIC_GROUPS} sample="바로 입주" onPick={(look) => onTheme({ ...theme, sub: { ...look } }, false)} />
          </div>
        )}

        {/* 음악 */}
        <div style={row}>
          <span style={label}><Icon name="music" size={15} />음악</span>
          <span style={{ fontSize: 14 }}>{theme.musicName || "없음"}</span>
          {theme.music && <button type="button" onClick={() => play(theme.music)} title="듣기" style={{ width: 28, height: 28, borderRadius: 14, border: `1px solid ${C.line2}`, background: playing === theme.music ? C.accent : "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
            {playing === theme.music ? <span style={{ width: 8, height: 8, background: "#fff" }} /> : <Icon name="play" size={12} />}</button>}
          <button type="button" disabled={disabled} onClick={() => setOpen(open === "music" ? "" : "music")} style={change(open === "music")}>{open === "music" ? "닫기" : "바꾸기"}</button>
        </div>
        {open === "music" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6, padding: "4px 12px 12px" }}>
            {[...SHORTS_MUSIC, { url: "", name: "음악 없이" }].map((m) => {
              const on = theme.music === m.url;
              return (
                <div key={m.url || "none"} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 6, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent" }}>
                  {m.url ? <button type="button" onClick={() => play(m.url)} title="듣기" style={{ width: 26, height: 26, flexShrink: 0, borderRadius: 13, border: `1px solid ${C.line2}`, background: playing === m.url ? C.accent : "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                    {playing === m.url ? <span style={{ width: 7, height: 7, background: "#fff" }} /> : <Icon name="play" size={11} />}</button> : <span style={{ width: 26 }} />}
                  <button type="button" onClick={() => onTheme({ ...theme, music: m.url, musicName: m.url ? m.name : "" }, false)} style={{ flex: 1, textAlign: "left", border: 0, background: "transparent", color: on ? C.text : C.sub, fontWeight: on ? 800 : 600, fontSize: 13.5, fontFamily: FONT, cursor: "pointer" }}>{m.name}</button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
