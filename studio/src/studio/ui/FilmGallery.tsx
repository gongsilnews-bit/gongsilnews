"use client";
/** 영상 샘플 — 쇼츠 100 · 롱폼 100. 번호를 고르고 주제를 넣으면 그 방식으로 영상을 만든다 (2026-12-26 사장님) */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { FILMS, filmStill, filmVideo, isShort, type Film } from "../film";
import { newProject, type Project } from "../projects";
import { T, btn, field } from "./theme";

const PAGE = 20;
const LENS = ["3분", "5분", "7분", "10분"];

function Card({ f, onOpen }: { f: Film; onOpen: () => void }) {
  const [on, setOn] = useState(false);
  return (
    <button type="button" onClick={onOpen} onMouseEnter={() => setOn(true)} onMouseLeave={() => setOn(false)} title={f.desc}
      style={{ border: `1px solid ${T.line}`, borderRadius: 12, overflow: "hidden", background: T.card, padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.sans }}>
      <div style={{ position: "relative", width: "100%", aspectRatio: isShort(f.no) ? "9 / 16" : "16 / 9", background: "#111" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={filmStill(f.no)} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        {on && <video src={filmVideo(f.no)} muted loop playsInline autoPlay style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
      </div>
      <div style={{ padding: "8px 12px 10px", fontSize: 14, color: T.text, lineHeight: 1.5 }}>
        <b style={{ color: T.accent }}>{f.no}</b> {f.name}
        <div style={{ fontSize: 12, color: T.dim }}>{f.kind}</div>
      </div>
    </button>
  );
}

export default function FilmGallery({ onStart }: { onStart: (p: Project) => void }) {
  const [short, setShort] = useState(true);
  const [kind, setKind] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [big, setBig] = useState<Film | null>(null);
  const [topic, setTopic] = useState("");
  const [len, setLen] = useState("5분");
  const all = useMemo(() => FILMS.filter((f) => isShort(f.no) === short), [short]);
  const kinds = useMemo(() => [...new Set(all.map((f) => f.kind))], [all]);
  const list = kind ? all.filter((f) => f.kind === kind) : all;
  useEffect(() => { setShown(PAGE); }, [short, kind]);
  useEffect(() => {
    if (!big) return;
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") setBig(null); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [big]);
  const more = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = more.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setShown((n) => Math.min(n + PAGE, list.length)); }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list.length, shown]);
  const start = () => {
    const t = topic.trim();
    if (!big || !t) return;
    onStart(newProject({ topic: t, title: t.split("\n")[0].slice(0, 40), film: big.no, length: isShort(big.no) ? "" : len, autoAi: true }));
  };
  const chip = (on: boolean): React.CSSProperties => ({ border: `1px solid ${on ? T.accent : T.line}`, background: on ? T.accent : T.card, color: on ? "#fff" : T.text, borderRadius: 999, padding: "6px 14px", fontSize: 13.5, cursor: "pointer", fontFamily: T.sans });
  return (
    <div style={{ maxWidth: 1240, width: "100%", margin: "0 auto", padding: "36px 28px 60px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 6 }}>
        <div style={{ fontFamily: T.serif, fontSize: 26 }}>영상 샘플</div>
        <div role="group" aria-label="쇼츠 롱폼" style={{ display: "inline-flex", border: `1px solid ${T.line}`, borderRadius: 999, padding: 3, background: T.card }}>
          {([[true, "쇼츠"], [false, "롱폼"]] as const).map(([v, label]) => (
            <button key={label} type="button" aria-pressed={short === v} onClick={() => { setShort(v); setKind(""); }}
              style={{ border: 0, borderRadius: 999, padding: "6px 20px", fontSize: 14, cursor: "pointer", fontFamily: T.sans, background: short === v ? T.accent : "transparent", color: short === v ? "#fff" : T.text }}>{label}</button>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 14, color: T.sub, marginBottom: 16 }}>마음에 드는 번호를 누르고 주제를 넣으면 그 방식으로 영상을 만들어요.</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20, position: "sticky", top: 0, background: T.bg, padding: "8px 0", zIndex: 2 }}>
        {["", ...kinds].map((k) => <button key={k || "전체"} type="button" onClick={() => setKind(k)} style={chip(kind === k)}>{k || "전체"} <span style={{ opacity: 0.7, fontSize: 12 }}>{k ? all.filter((f) => f.kind === k).length : all.length}</span></button>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${short ? 190 : 300}px, 1fr))`, gap: 14 }}>
        {list.slice(0, shown).map((f) => <Card key={f.no} f={f} onOpen={() => { setBig(f); }} />)}
      </div>
      {shown < list.length && <div ref={more} style={{ padding: "24px 0", textAlign: "center", color: T.dim, fontSize: 13 }}>더 불러오는 중… ({shown}/{list.length})</div>}
      {big && (
        <div onClick={() => setBig(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>
          <div role="dialog" aria-label={`샘플 ${big.no}`} onClick={(e) => e.stopPropagation()} style={{ display: "flex", flexDirection: short ? "row" : "column", width: short ? "min(900px, 94vw)" : "min(980px, 92vw, 118vh)", maxHeight: "94vh", overflow: "auto", background: T.card, borderRadius: 14 }}>
            <video key={big.no} src={filmVideo(big.no)} poster={filmStill(big.no)} autoPlay controls loop playsInline style={{ background: "#000", display: "block", flex: "none", ...(short ? { height: "min(80vh, 760px)", aspectRatio: "9 / 16" } : { width: "100%", aspectRatio: "16 / 9" }) }} />
            <div style={{ flex: 1, minWidth: 0, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                <div style={{ flex: 1, fontSize: 18, fontWeight: 700, lineHeight: 1.4 }}><span style={{ color: T.accent }}>{big.no}</span> {big.name}</div>
                <button type="button" onClick={() => setBig(null)} style={{ ...btn(), padding: "4px 12px", fontSize: 13 }}>닫기</button>
              </div>
              <div style={{ fontSize: 14, color: T.sub, lineHeight: 1.7 }}>{big.desc}</div>
              <textarea autoFocus value={topic} onChange={(e) => setTopic(e.target.value)} rows={short ? 6 : 3} placeholder={`주제를 적어 주세요 — 샘플 주제: ${big.topic}`} style={{ ...field, width: "100%", resize: "vertical", fontSize: 15, lineHeight: 1.6 }} />
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {!short && LENS.map((x) => <button key={x} type="button" aria-pressed={len === x} onClick={() => setLen(x)} style={chip(len === x)}>{x}</button>)}
                <button type="button" disabled={!topic.trim()} onClick={start} style={{ ...btn(true), marginLeft: "auto", padding: "10px 20px", fontSize: 15, opacity: topic.trim() ? 1 : 0.5 }}>이 샘플로 만들기</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
