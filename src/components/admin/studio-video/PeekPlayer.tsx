"use client";
/**
 * 자료 미리 보기 — 타임라인 편집에서 자료 칸 그림을 누르면 가운데 플레이어에 (캡컷 "미리 보기 — 동영상", 2026-12-24 사장님)
 *  아래 줄: 지금 시각 / 전체 길이 · 소리 레벨(초록 막대) · 재생·멈춤. 스페이스 = 재생·멈춤, Esc = 닫기
 */
import { useEffect, useRef, useState } from "react";
import { C, FONT } from "./ui";

export type Peek = { kind: "video" | "image"; url: string; name: string; t: number; /** 열자마자 재생 */ auto?: boolean; /** 누를 때마다 다른 값 — 같은 자료를 다시 눌러도 처음부터 */ n?: number };

/** 00:00:03:21 — 시:분:초:프레임(30) */
const tc = (s: number) => {
  const v = Math.max(0, s || 0);
  const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), sec = Math.floor(v % 60), f = Math.floor((v % 1) * 30);
  return [h, m, sec, f].map((x) => String(x).padStart(2, "0")).join(":");
};

export default function PeekPlayer({ peek, onClose, onPos, seekTo }: { peek: Peek; onClose: () => void; /** 지금 자리 알리기 (자료 칸 그림의 세로 줄) — 1초에 10번쯤 */ onPos?: (s: { t: number; dur: number; playing: boolean }) => void; /** 자료 칸에서 마우스로 옮긴 자리 (멈춰 있을 때) */ seekTo?: { t: number; n: number } | null }) {
  const vid = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(peek.t || 0);
  const [dur, setDur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lv, setLv] = useState<[number, number]>([0, 0]);
  const audio = useRef<{ ctx: AudioContext; an: [AnalyserNode, AnalyserNode] } | null>(null);

  // 소리 레벨 — 왼쪽·오른쪽 (WebAudio). 처음 재생할 때 연결
  const hookAudio = () => {
    const v = vid.current;
    if (!v || audio.current) return;
    try {
      const ctx = new AudioContext();
      const src = ctx.createMediaElementSource(v);
      const split = ctx.createChannelSplitter(2);
      const a1 = ctx.createAnalyser(), a2 = ctx.createAnalyser();
      a1.fftSize = a2.fftSize = 512;
      src.connect(ctx.destination);
      src.connect(split);
      split.connect(a1, 0);
      split.connect(a2, 1);
      audio.current = { ctx, an: [a1, a2] };
    } catch { /* 레벨 없이 재생만 */ }
  };
  useEffect(() => {
    if (!playing) { setLv([0, 0]); return; }
    let raf = 0;
    const buf = new Float32Array(512);
    const rms = (a: AnalyserNode) => { a.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); };
    const tick = () => {
      const au = audio.current;
      if (au) {
        const db = (x: number) => Math.max(0, Math.min(1, (20 * Math.log10(x || 1e-6) + 60) / 60)); // -60dB ~ 0dB
        setLv([db(rms(au.an[0])), db(rms(au.an[1]))]);
      }
      if (vid.current) setT(vid.current.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  // 다른 영상으로 바뀌면(영상 칸을 새로 만든다) 소리 레벨 연결도 새로
  useEffect(() => () => { void audio.current?.ctx.close(); audio.current = null; }, [peek.url]);
  // 다른 자료를 누르면 그 자리부터
  useEffect(() => {
    const v = vid.current;
    if (!v || v.readyState < 1) return;
    v.currentTime = peek.t || 0; setT(peek.t || 0);
    if (peek.auto) { hookAudio(); void audio.current?.ctx.resume(); void v.play().catch(() => {}); }
  }, [peek.url, peek.t, peek.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // 자리 알리기 — 바뀔 때만, 재생 중엔 0.1초마다
  const last = useRef({ t: -1, at: 0, playing: false, dur: 0 });
  useEffect(() => {
    const L = last.current, now = performance.now();
    if (L.playing === playing && L.dur === dur && Math.abs(L.t - t) < 0.001) return;
    if (playing && L.playing === playing && now - L.at < 100) return;
    last.current = { t, at: now, playing, dur };
    onPos?.({ t, dur, playing });
  }, [t, dur, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  // 자료 칸 그림 위 마우스 자리로 (멈춰 있을 때만)
  useEffect(() => {
    const v = vid.current;
    if (!seekTo || !v || !v.paused) return;
    v.currentTime = seekTo.t; setT(seekTo.t);
  }, [seekTo?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => {
    const v = vid.current;
    if (!v) return;
    if (v.paused) { hookAudio(); void audio.current?.ctx.resume(); void v.play(); } else v.pause();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement | null;
      if (tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA" || tg.isContentEditable)) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.code === "Space" && peek.kind === "video") { e.preventDefault(); e.stopPropagation(); toggle(); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });

  const bar = (v: number) => (
    <span style={{ width: 4, height: 14, background: "#1d2a1f", borderRadius: 1, position: "relative", overflow: "hidden" }}>
      <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${v * 100}%`, background: v > 0.92 ? "#ef4444" : v > 0.8 ? "#facc15" : "#22c55e" }} />
    </span>
  );
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const v = vid.current, el = e.currentTarget;
    if (!v || !dur) return;
    const go = (x: number) => { const r = el.getBoundingClientRect(); const s = Math.max(0, Math.min(1, (x - r.left) / r.width)) * dur; v.currentTime = s; setT(s); };
    go(e.clientX);
    const mv = (ev: PointerEvent) => go(ev.clientX);
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", mv), { once: true });
  };
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 20, display: "flex", flexDirection: "column", background: C.panel, fontFamily: FONT }}>
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#000", position: "relative" }} onClick={peek.kind === "video" ? toggle : undefined}>
        {peek.kind === "video" ? (
          <video ref={vid} key={peek.url} src={peek.url} crossOrigin="anonymous" playsInline preload="auto"
            onLoadedMetadata={(e) => { const v = e.currentTarget; setDur(v.duration || 0); if (peek.t) v.currentTime = peek.t; if (peek.auto) { hookAudio(); void audio.current?.ctx.resume(); void v.play().catch(() => {}); } }}
            onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); if (vid.current) setT(vid.current.currentTime); }} onEnded={() => setPlaying(false)}
            onSeeked={(e) => setT(e.currentTarget.currentTime)}
            style={{ maxWidth: "100%", maxHeight: "100%", display: "block" }} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={peek.url} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block" }} />
        )}
      </div>
      {peek.kind === "video" && (
        <div onPointerDown={seek} title="눌러서 그 자리로" style={{ height: 6, background: "#2a2a2f", cursor: "pointer", position: "relative", flexShrink: 0 }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${dur ? (t / dur) * 100 : 0}%`, background: "#14b8c9" }} />
        </div>
      )}
      <div style={{ height: 40, flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "0 12px", borderTop: `1px solid ${C.line}` }}>
        {peek.kind === "video" ? (
          <>
            <span style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums", color: "#14b8c9", fontWeight: 600 }}>{tc(t)}</span>
            <span style={{ fontSize: 12.5, color: C.dim }}>/</span>
            <span style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums", color: C.text }}>{tc(dur)}</span>
            <span title="소리 레벨" style={{ display: "flex", gap: 2, marginLeft: 6 }}>{bar(lv[0])}{bar(lv[1])}</span>
          </>
        ) : (
          <span style={{ fontSize: 12.5, color: C.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "40%" }}>{peek.name}</span>
        )}
        <span style={{ flex: 1, display: "flex", justifyContent: "center" }}>
          {peek.kind === "video" && (
            <button type="button" onClick={toggle} title={playing ? "멈춤 (스페이스)" : "재생 (스페이스)"} style={{ width: 32, height: 32, border: 0, background: "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {playing
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5l12 7-12 7z" /></svg>}
            </button>
          )}
        </span>
        <button type="button" onClick={onClose} title="미리 보기 닫기 (Esc) — 타임라인 플레이어로" style={{ height: 28, padding: "0 12px", borderRadius: 6, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>타임라인으로</button>
      </div>
    </div>
  );
}
