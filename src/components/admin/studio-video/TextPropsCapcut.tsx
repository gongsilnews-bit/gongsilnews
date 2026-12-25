"use client";

// 타임라인 편집 — 텍스트 속성의 캡컷식 탭 (2026-12-25 사장님 "텍스트 애니메이션 트래킹 텍스트에서음성으로 이렇게 만들어줘")
//  [캡션] = AI 보이스로 만든 자막일 때만 · [편집효과] 모양 고르기 · [트래킹] · [텍스트에서 음성으로]
import React, { useEffect, useMemo, useRef, useState } from "react";
import { STUDIO_VOICES, findVoice, isEleven, isTypecast, voicePhoto, MY_VOICE_ID } from "@/lib/studio-video/voices";
import { C, FONT, Icon } from "./ui";
import { FavStar, useVoiceFavs } from "./TypecastVoices";
import { VoicePanel } from "./Panels";
import { SubPresetGrid, BASIC_GROUPS, EFFECT_GROUPS, type TextLook } from "./SubPresets";
import { VarietyGrid } from "./Variety";

const searchBox = (q: string, setQ: (v: string) => void, hint: string) => (
  <div style={{ display: "flex", alignItems: "center", gap: 8, height: 30, padding: "0 10px", borderRadius: 6, background: "#1c1c20", border: `1px solid ${C.line}`, flexShrink: 0 }}>
    <span style={{ display: "flex", color: C.dim }}><Icon name="search" size={13} /></span>
    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint} style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT }} />
  </div>
);
const pill = (on: boolean): React.CSSProperties => ({ height: 26, padding: "0 11px", borderRadius: 13, border: 0, background: on ? "#4a4a52" : "#2a2a2e", color: on ? "#fff" : C.sub, fontSize: 12, fontWeight: 600, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 });

/* ── 캡션 목록 ── */
export type CapRow = { id: string; n: number; text: string };
let capScroll = 0; // 줄을 누를 때마다 칸이 새로 그려져도 보던 자리 그대로
export function CaptionList({ rows, cur, onPick, onText }: { rows: CapRow[]; cur: string; onPick: (id: string) => void; onText: (id: string, text: string) => void }) {
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ id: string; v: string } | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.scrollTop = capScroll;
    el.querySelector<HTMLElement>("[data-cap-on]")?.scrollIntoView({ block: "nearest" });
  }, [cur]);
  const save = () => {
    if (!edit) return;
    const was = rows.find((r) => r.id === edit.id)?.text;
    if (was !== undefined && edit.v.trim() !== was.trim()) onText(edit.id, edit.v);
    setEdit(null);
  };
  // 쓰다가 바로 다른 것을 골라 칸이 사라져도 쓴 글을 넣는다
  const left = useRef<() => void>(() => {});
  useEffect(() => { left.current = save; });
  useEffect(() => () => left.current(), []);
  const list = rows.filter((r) => !q.trim() || r.text.includes(q.trim()));
  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "2px 16px 8px" }}>{searchBox(q, setQ, "캡션 검색")}</div>
      <div ref={box} onScroll={(e) => { capScroll = e.currentTarget.scrollTop; }} style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px 16px" }}>
        {list.map((r) => {
          const on = r.id === cur;
          return (
            <div key={r.id} data-cap={r.id} data-cap-on={on || undefined}
              onClick={() => { if (edit?.id === r.id) return; if (on) setEdit({ id: r.id, v: r.text }); else onPick(r.id); }}
              title={on ? "한 번 더 누르면 글을 고쳐요" : "누르면 그 자리로 가요"}
              style={{ display: "flex", gap: 12, padding: "14px 4px", borderBottom: `1px solid ${C.line}`, cursor: on ? "text" : "pointer", alignItems: "center" }}>
              <span style={{ width: 20, flexShrink: 0, textAlign: "right", fontSize: 12, color: on ? C.sel : C.dim, fontVariantNumeric: "tabular-nums" }}>{r.n}</span>
              {edit?.id === r.id ? (
                <textarea autoFocus value={edit.v} rows={Math.min(8, Math.max(2, Math.ceil(edit.v.length / 24)))}
                  onChange={(e) => setEdit({ id: r.id, v: e.target.value })} onBlur={save}
                  onKeyDown={(e) => { if (e.key === "Escape") setEdit(null); }}
                  style={{ flex: 1, minWidth: 0, boxSizing: "border-box", resize: "vertical", padding: "6px 8px", border: `1px solid ${C.sel}`, borderRadius: 5, outline: "none", background: "#1c1c20", color: C.text, fontSize: 13, lineHeight: 1.6, fontFamily: FONT }} />
              ) : (
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "keep-all", overflowWrap: "anywhere", color: on ? C.sel : r.text ? C.text : C.dim }}>{r.text || "(자막 없음)"}</span>
              )}
            </div>
          );
        })}
        {!list.length && <div style={{ padding: "20px 4px", fontSize: 12.5, color: C.dim }}>찾는 캡션이 없어요.</div>}
      </div>
    </div>
  );
}

/* ── 편집효과 — 글자 모양 한 번에 ── */
const FX_GROUPS = [...BASIC_GROUPS, ...EFFECT_GROUPS, "예능 자막"].filter((x) => x !== "뉴스 자막"); // 뉴스 자막은 따로 한 칸 (NewsTab)
let fxGroup = FX_GROUPS[0];
export function TextFxGrid({ value, sample, onPick, flat }: { /** [기본 › 사전 설정 스타일] 안에 — 바깥 여백 없이 */ flat?: boolean; value: TextLook; sample: string; onPick: (look: TextLook) => void }) {
  const [g, setG] = useState(fxGroup);
  return (
    <div style={{ padding: flat ? 0 : "4px 16px 16px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 10 }}>
        {FX_GROUPS.map((x) => <button key={x} type="button" onClick={() => { fxGroup = x; setG(x); }} style={pill(g === x)}>{x}</button>)}
      </div>
      {g === "예능 자막" ? <VarietyGrid flat value={value} sample={sample} onPick={(lk) => onPick(lk)} /> : <SubPresetGrid value={value} noNote groups={[g]} sample={sample} onPick={(lk) => onPick(lk)} />}
    </div>
  );
}

/* ── 트래킹 — 메뉴 자리 (움직이는 것을 따라가는 기능은 아직 없다) ── */
export function TrackTab() {
  const card = (on: boolean): React.CSSProperties => ({ width: 76, height: 76, borderRadius: 8, border: `2px solid ${on ? C.sel : "transparent"}`, background: "#2a2a2e", color: C.text, display: "flex", alignItems: "center", justifyContent: "center" });
  const name: React.CSSProperties = { marginTop: 6, fontSize: 12, color: C.sub, textAlign: "center" };
  return (
    <div style={{ padding: "8px 16px" }}>
      <div style={{ display: "flex", gap: 14 }}>
        <div><div style={card(true)}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg></div><div style={name}>없음</div></div>
        <div style={{ opacity: 0.4 }}><div style={card(false)}><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6V2h4M18 2h4v4M22 18v4h-4M6 22H2v-4" /><circle cx="13" cy="6.4" r="1.5" /><path d="M9 11.5l3-2 2 3 2.5.6M12 9.6l-1 4 2.4 1.8.4 3M11 13.6l-1 2.6-2.2 1.6" /></svg></div><div style={name}>모션 추적</div></div>
      </div>
      <div style={{ marginTop: 14, fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>모션 추적은 준비 중이에요. 화면에서 움직이는 것을 글자가 따라가게 하는 기능이에요.</div>
    </div>
  );
}

/* ── 텍스트에서 음성으로 ── */
let lastVoice = "";
export function TtsTab({ voiceId, note, can, busy, web, onMake }: { voiceId: string; note: string; can: boolean; busy: boolean; web?: boolean; onMake: (o: { id: string; emotion?: string }) => void }) {
  const [id, setId] = useState(lastVoice || voiceId);
  const [emotion, setEmotion] = useState<string | undefined>(undefined);
  const [q, setQ] = useState("");
  const [f, setF] = useState<"rec" | "fav" | "여성" | "남성" | "all">("rec");
  const [more, setMore] = useState(false);
  const [favs, toggleFav] = useVoiceFavs();
  const [playing, setPlaying] = useState("");
  const au = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => au.current?.pause(), []);
  const take = (v: string) => { lastVoice = v; setId(v); };
  const play = (v: string) => {
    au.current?.pause();
    if (playing === v) return setPlaying("");
    const a = new Audio(voicePhoto(v).replace(/\.webp(\?.*)?$/, ".mp3"));
    a.onended = a.onerror = () => setPlaying("");
    au.current = a;
    setPlaying(v);
    a.play().catch(() => setPlaying(""));
  };
  const list = useMemo(() => {
    const t = q.trim();
    if (t) return STUDIO_VOICES.filter((v) => `${v.name} ${v.kind} ${v.mood} ${v.age} ${v.tags.join(" ")}`.includes(t));
    return STUDIO_VOICES.filter((v) => f === "all" || (f === "rec" ? v.recommended : f === "fav" ? favs.includes(v.id) : v.gender === f));
  }, [q, f, favs]);
  const ext = isTypecast(id) || isEleven(id) || id === MY_VOICE_ID;
  const pick = findVoice(id);
  const okVoice = Boolean(pick) && (!web || isEleven(id)); // 웹은 일레븐랩스 성우만
  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "2px 16px 12px" }}>
        {!web && searchBox(q, setQ, "성우 검색 (이름·느낌)")}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
          {!web && ([["rec", "추천"], ["fav", "즐겨찾기"], ["여성", "여성"], ["남성", "남성"], ["all", "전체"]] as const).map(([k, t]) => <button key={k} type="button" onClick={() => { setQ(""); setF(k); }} style={pill(!q.trim() && f === k)}>{t}</button>)}
          <button type="button" onClick={() => setMore(true)} title={web ? "성우 고르기" : "내 목소리 · 타입캐스트 · 일레븐랩스"} style={pill(ext)}>{web ? "성우 고르기" : "다른 성우"}</button>
        </div>
        {ext && pick && <div style={{ padding: "10px 12px", marginBottom: 8, borderRadius: 7, border: `1px solid ${C.sel}`, background: "#2a2a2e", fontSize: 13, fontWeight: 700 }}>{pick.name} <span style={{ color: C.sub, fontWeight: 500, fontSize: 12 }}>{pick.kind}</span></div>}
        {!web && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {list.map((v) => (
              <div key={v.id} role="button" tabIndex={0} data-tts={v.id} onClick={() => take(v.id)} onKeyDown={(e) => { if (e.key === "Enter") take(v.id); }} title={`${v.name} · ${v.kind} · ${v.age}`}
                style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, height: 54, padding: "0 4px 0 7px", borderRadius: 7, border: `1px solid ${id === v.id ? C.sel : "transparent"}`, background: "#2a2a2e", cursor: "pointer" }}>
                <button type="button" onClick={(e) => { e.stopPropagation(); play(v.id); }} title={playing === v.id ? "멈추기" : "견본 듣기"}
                  style={{ position: "relative", width: 38, height: 38, flexShrink: 0, padding: 0, border: 0, borderRadius: 6, overflow: "hidden", background: "#1c1c20", cursor: "pointer" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={voicePhoto(v.id)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  <span style={{ position: "absolute", right: 2, bottom: 2, width: 16, height: 16, borderRadius: 8, background: playing === v.id ? C.sel : "rgba(0,0,0,.65)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="8" height="8" viewBox="0 0 10 10" fill="currentColor">{playing === v.id ? <path d="M2 1h2v8H2zM6 1h2v8H6z" /> : <path d="M2 1l7 4-7 4z" />}</svg></span>
                </button>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: C.text }}>{v.name}</span>
                  <span style={{ display: "block", fontSize: 11.5, color: C.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v.kind}</span>
                </span>
                <span style={{ display: "flex", zoom: 0.72 } as React.CSSProperties}><FavStar on={favs.includes(v.id)} onToggle={() => toggleFav(v.id)} /></span>
              </div>
            ))}
          </div>
        )}
        {!web && !list.length && <div style={{ padding: "16px 2px", fontSize: 12.5, color: C.dim }}>{f === "fav" && !q.trim() ? "별표를 누른 성우가 여기에 모여요." : "찾는 성우가 없어요."}</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderTop: `1px solid ${C.line}`, flexShrink: 0 }}>
        <span style={{ flex: 1, minWidth: 0, fontSize: 11.5, color: C.dim, lineHeight: 1.5 }}>{note}</span>
        <button type="button" disabled={!can || busy || !okVoice} onClick={() => onMake({ id, emotion })}
          style={{ height: 32, padding: "0 16px", border: 0, borderRadius: 6, background: C.sel, color: C.selText, fontSize: 13, fontWeight: 800, fontFamily: FONT, cursor: "pointer", opacity: !can || busy || !okVoice ? 0.35 : 1, whiteSpace: "nowrap" }}>{busy ? "만드는 중…" : "음성 생성"}</button>
      </div>
      {more && <VoicePanel web={web} initial={{ id, speed: 1, volume: 1, ...(emotion ? { emotion } : {}) } as never} pickLabel="이 목소리로" targetCount={0} onClose={() => setMore(false)} onApply={(o) => { take(o.id); setEmotion(o.emotion); setMore(false); }} />}
    </div>
  );
}

/* ── 그래픽 글자 — 모양은 그대로, 글자만 다시 그린다 (텍스트 본문 칸과 같은 모양) ── */
export function GfxText({ text, ok, onText }: { text: string; ok: boolean; onText: (t: string) => Promise<void> }) {
  const [v, setV] = useState(text);
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(text), [text]);
  const go = async () => {
    const t = v.trim();
    if (!t || t === text || busy) return setV(t || text);
    setBusy(true);
    try { await onText(t); } finally { setBusy(false); }
  };
  if (!ok) return null;
  return (
    <div style={{ padding: "4px 16px 12px", borderBottom: `1px solid ${C.line}` }}>
      <input value={v} disabled={busy} maxLength={20} placeholder="글자를 써 주세요" onChange={(e) => setV(e.target.value)} onBlur={() => void go()} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        style={{ width: "100%", boxSizing: "border-box", height: 36, padding: "0 10px", border: 0, outline: "none", borderRadius: 6, background: "#2a2a2e", color: C.text, fontSize: 13, fontFamily: FONT }} />
    </div>
  );
}
