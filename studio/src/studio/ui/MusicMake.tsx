"use client";
/** 음악만들기 — 왼쪽에서 정하고 [만들기] → 오른쪽에 두 곡 (2026-12-26 사장님 "수노와 같은 작곡 기능") */
import React, { useEffect, useRef, useState } from "react";
import { makeSong, musicInfo, pc, songDelete, songList, type Song, type SongAsk } from "../music";
import { openLogin, useMember } from "../member";
import { T, btn, field } from "./theme";

const STYLES: { name: string; list: string[] }[] = [
  { name: "장르", list: ["발라드", "케이팝", "트로트", "어쿠스틱", "시티팝", "로파이", "힙합", "재즈", "록", "EDM", "오케스트라", "국악풍"] },
  { name: "분위기", list: ["밝은", "잔잔한", "따뜻한", "고급스러운", "신나는", "감동적인", "긴장되는", "신비로운", "웅장한", "슬픈"] },
  { name: "악기", list: ["피아노", "통기타", "현악기", "신시사이저", "드럼", "색소폰", "가야금", "베이스"] },
];
const VOICES = [["", "알아서"], ["female", "여자"], ["male", "남자"], ["duet", "남녀 함께"], ["choir", "합창"]] as const;
const LENS = [[60, "1분"], [120, "2분"], [180, "3분"], [240, "4분"]] as const;
const NEW: SongAsk = { mode: "song", idea: "", lyrics: "", styles: [], voice: "", seconds: 120, title: "" };
const KEY = "ns-music-ask";

const mmss = (n: number) => (Number.isFinite(n) ? `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}` : "0:00");
const day = (n: number) => new Date(n).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
const Label = ({ children }: { children: React.ReactNode }) => <div style={{ fontSize: 14, fontWeight: 600, margin: "20px 0 8px" }}>{children}</div>;
const Pick = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} style={{ ...btn(on), padding: "6px 12px", fontSize: 13.5 }}>{children}</button>
);
const row: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 6 };

/* 만드는 중인 일은 화면 밖에 둔다 — 다른 메뉴에 다녀와도 이어진다 */
let making = 0;
const subs = new Set<() => void>();
const ring = () => subs.forEach((f) => f());

export default function MusicMake() {
  const m = useMember();
  const [ask, setAsk] = useState<SongAsk>(NEW);
  const [own, setOwn] = useState(false); // 가사 직접 쓰기
  const [info, setInfo] = useState<{ ready: boolean; rate: number; balance: number } | null>(null);
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(making);
  const [cur, setCur] = useState<Song | null>(null);
  const [open, setOpen] = useState(""); // 가사 펼친 곡
  const [play, setPlay] = useState(false);
  const [at, setAt] = useState(0);
  const [len, setLen] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const set = (o: Partial<SongAsk>) => setAsk((a) => { const n = { ...a, ...o }; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {} return n; });

  const load = () => void songList().then(setSongs).catch(() => setSongs([]));
  useEffect(() => {
    try { const a = JSON.parse(localStorage.getItem(KEY) || "null"); if (a) { setAsk({ ...NEW, ...a }); setOwn(Boolean(a.lyrics)); } } catch {}
    load();
    const f = () => { setBusy(making); load(); };
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  useEffect(() => {
    if (!m) { setInfo(null); return; }
    void musicInfo().then((x) => { setInfo(x); setErr(""); }).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [m?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const can = Boolean(ask.idea.trim() || ask.styles.length || (own && ask.lyrics.trim()));
  const go = async () => {
    if (!m) { openLogin(); return; }
    if (!can || making) return;
    const a: SongAsk = { ...ask, lyrics: ask.mode === "song" && own ? ask.lyrics : "", voice: ask.mode === "song" ? ask.voice : "" };
    const batch = crypto.randomUUID();
    setErr("");
    making = 2; ring();
    const one = () => makeSong(a, batch).finally(() => { making--; ring(); });
    const r = await Promise.allSettled([one(), one()]);
    const bad = r.find((x) => x.status === "rejected") as PromiseRejectedResult | undefined;
    if (bad) setErr(bad.reason instanceof Error ? bad.reason.message : String(bad.reason));
    void musicInfo().then(setInfo).catch(() => {});
  };

  const toggle = (s: Song) => {
    const el = audio.current;
    if (!el) return;
    if (cur?.id === s.id) { if (el.paused) void el.play().catch(() => {}); else el.pause(); return; }
    setCur(s); setAt(0); setLen(0);
    el.src = s.url;
    void el.play().catch(() => setErr("이 곡을 재생하지 못했어요."));
  };
  const del = async (s: Song) => {
    if (!window.confirm(pc() ? `"${s.title}" 곡을 휴지통으로 보낼까요?` : `"${s.title}" 곡을 지울까요? 되살릴 수 없어요.`)) return;
    if (cur?.id === s.id) { audio.current?.pause(); setCur(null); }
    await songDelete(s).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
    load();
  };

  const price = info ? info.rate * 2 : 0;
  const small: React.CSSProperties = { ...btn(), padding: "5px 10px", fontSize: 13 };
  return (
    <div style={{ maxWidth: 1240, width: "100%", margin: "0 auto", padding: "30px 32px 110px", boxSizing: "border-box" }}>
      <h1 style={{ fontFamily: T.serif, fontSize: 26, fontWeight: 400, margin: "0 0 20px" }}>음악만들기</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 28, alignItems: "flex-start" }}>
        <section style={{ flex: "1 1 380px", maxWidth: 460, background: T.card, border: `1px solid ${T.line}`, borderRadius: 14, padding: 20, boxSizing: "border-box" }}>
          <div style={row}>
            <Pick on={ask.mode === "song"} onClick={() => set({ mode: "song" })}>노래</Pick>
            <Pick on={ask.mode === "inst"} onClick={() => set({ mode: "inst" })}>연주곡</Pick>
          </div>
          <Label>어떤 음악인가요</Label>
          <textarea aria-label="어떤 음악인가요" value={ask.idea} maxLength={600} rows={3} onChange={(e) => set({ idea: e.target.value })}
            placeholder={ask.mode === "song" ? "예: 새집으로 이사하는 날의 설렘, 봄 아침처럼" : "예: 아파트 소개 영상에 깔 밝고 가벼운 음악"} style={{ ...field, resize: "vertical", lineHeight: 1.6 }} />
          {STYLES.map((g) => (
            <div key={g.name}>
              <Label>{g.name}</Label>
              <div style={row}>{g.list.map((x) => <Pick key={x} on={ask.styles.includes(x)} onClick={() => set({ styles: ask.styles.includes(x) ? ask.styles.filter((y) => y !== x) : [...ask.styles, x].slice(-8) })}>{x}</Pick>)}</div>
            </div>
          ))}
          {ask.mode === "song" && <>
            <Label>가사</Label>
            <div style={row}>
              <Pick on={!own} onClick={() => setOwn(false)}>알아서 써 주기</Pick>
              <Pick on={own} onClick={() => setOwn(true)}>직접 쓰기</Pick>
            </div>
            {own && <textarea aria-label="가사" value={ask.lyrics} maxLength={3000} rows={9} onChange={(e) => set({ lyrics: e.target.value })} placeholder={"[1절]\n\n[후렴]\n"} style={{ ...field, marginTop: 8, resize: "vertical", lineHeight: 1.7 }} />}
            <Label>목소리</Label>
            <div style={row}>{VOICES.map(([id, n]) => <Pick key={id} on={ask.voice === id} onClick={() => set({ voice: id })}>{n}</Pick>)}</div>
          </>}
          <Label>길이</Label>
          <div style={row}>{LENS.map(([n, t]) => <Pick key={n} on={ask.seconds === n} onClick={() => set({ seconds: n })}>{t}</Pick>)}</div>
          <Label>제목</Label>
          <input aria-label="제목" value={ask.title} maxLength={60} onChange={(e) => set({ title: e.target.value })} placeholder="비워 두면 설명으로 지어요" style={field} />
          <button type="button" onClick={() => void go()} disabled={Boolean(m) && (!can || busy > 0 || !info?.ready)}
            style={{ ...btn(true), width: "100%", marginTop: 22, padding: "13px 16px", fontSize: 16, opacity: m && (!can || busy > 0 || !info?.ready) ? 0.5 : 1 }}>
            {!m ? "로그인하고 만들기" : busy ? "만드는 중" : info?.ready ? `두 곡 만들기 · ${price.toLocaleString("ko-KR")}P` : "만들기"}
          </button>
          {info && <div style={{ fontSize: 13, color: T.sub, marginTop: 8, textAlign: "center" }}>{info.ready ? `남은 포인트 ${info.balance.toLocaleString("ko-KR")}P` : "준비 중이에요"}</div>}
          {err && <div role="alert" style={{ fontSize: 14, color: T.danger, marginTop: 10, lineHeight: 1.6 }}>{err}</div>}
        </section>

        <section style={{ flex: "2 1 460px", minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>내 음악{songs?.length ? ` ${songs.length}` : ""}</div>
          {Array.from({ length: busy }, (_, i) => <div key={i} style={{ padding: "18px 16px", border: `1px solid ${T.line}`, borderRadius: 12, background: T.accentSoft, color: T.accent, fontSize: 14.5, marginBottom: 8 }}>곡을 만들고 있어요</div>)}
          {songs && !songs.length && !busy && <div style={{ padding: "50px 0", textAlign: "center", color: T.sub, fontSize: 15 }}>아직 만든 곡이 없어요</div>}
          {songs?.map((s) => (
            <div key={s.id} style={{ border: `1px solid ${cur?.id === s.id ? T.accent : T.line}`, borderRadius: 12, background: T.card, padding: "12px 14px", marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <button type="button" aria-label={cur?.id === s.id && play ? `${s.title} 멈춤` : `${s.title} 재생`} onClick={() => toggle(s)} style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 20, border: 0, background: T.accent, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width={16} height={16} viewBox="0 0 16 16" fill="currentColor" aria-hidden>{cur?.id === s.id && play ? <path d="M3 2h4v12H3zM9 2h4v12H9z" /> : <path d="M4 2l10 6-10 6z" />}</svg>
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</div>
                  <div style={{ fontSize: 13, color: T.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{[s.mode === "inst" ? "연주곡" : "노래", ...(s.styles || []), day(s.at)].join(" · ")}</div>
                </div>
                {s.lyrics && <button type="button" style={small} aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? "" : s.id)}>가사</button>}
                {s.ask && <button type="button" style={small} title="이 곡을 만든 설정을 왼쪽에 다시 불러와요" onClick={() => { set({ ...NEW, ...s.ask }); setOwn(Boolean(s.ask!.lyrics)); window.scrollTo({ top: 0 }); }}>다시</button>}
                {s.file ? <button type="button" style={small} onClick={() => void pc()?.show(s.file!)}>폴더</button>
                  : <a href={s.url} download={`${s.title}.${/wav/.test(s.mime || "") ? "wav" : "mp3"}`} style={{ ...small, textDecoration: "none" }}>내려받기</a>}
                <button type="button" style={small} onClick={() => void del(s)}>삭제</button>
              </div>
              {open === s.id && <div style={{ whiteSpace: "pre-wrap", fontSize: 14.5, lineHeight: 1.8, color: T.text, padding: "12px 4px 2px 52px" }}>{s.lyrics}</div>}
            </div>
          ))}
        </section>
      </div>
      <audio ref={audio} onPlay={() => setPlay(true)} onPause={() => setPlay(false)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setLen(e.currentTarget.duration)} />
      {cur && (
        <div style={{ position: "fixed", left: 260, right: 0, bottom: 0, background: T.card, borderTop: `1px solid ${T.line}`, padding: "12px 32px", display: "flex", alignItems: "center", gap: 14, zIndex: 20 }}>
          <button type="button" style={small} onClick={() => toggle(cur)}>{play ? "멈춤" : "재생"}</button>
          <span style={{ fontSize: 14, fontWeight: 600, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cur.title}</span>
          <input type="range" aria-label="재생 위치" min={0} max={len || 1} step={0.1} value={at} onChange={(e) => { if (audio.current) audio.current.currentTime = Number(e.target.value); }} style={{ flex: 1, accentColor: T.accent }} />
          <span style={{ fontSize: 13, color: T.sub, fontVariantNumeric: "tabular-nums" }}>{mmss(at)} / {mmss(len)}</span>
        </div>
      )}
    </div>
  );
}
