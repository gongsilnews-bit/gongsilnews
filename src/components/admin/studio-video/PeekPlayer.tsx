"use client";
/**
 * 자료 미리 보기 — 타임라인 편집에서 자료 칸 그림을 누르면 가운데 플레이어에 (캡컷 "미리 보기 — 동영상", 2026-12-24 사장님)
 *  스페이스 = 재생·멈춤, Esc = 닫기
 *  쓸 부분 (프리미어 In/Out, 2026-12-25 사장님 "직관적이고 보기 쉬워야") — 막대 양 끝 손잡이를 끌거나 [시작 I]·[끝 O].
 *   화면을 타임라인으로 끌면 그 구간만, 영상은 [화면만]·[소리만] 따로도. 찍은 자리는 srcMarks 에 자료마다 기억
 */
import { useEffect, useRef, useState } from "react";
import { C, FONT, Icon } from "./ui";
import { markOf, setMark, useMarks } from "./srcMarks";
import { voicePeaks } from "./TimelineView";
import { DRAG_MEDIA, blankDragImage, mediaDrag, type LibItem, type StockItem } from "./types";

/** 넣을 것 — 없으면 화면·소리 둘 다 */
export type PeekPart = "v" | "a";

export type Peek = { /** 끌어 놓을 자료 — id 로 찍은 자리를 기억 */ src: { lib: LibItem } | { stock: StockItem }; thumb?: string; kind: "video" | "image" | "audio"; url: string; name: string; t: number; /** 열자마자 재생 */ auto?: boolean; /** 누를 때마다 다른 값 — 같은 자료를 다시 눌러도 처음부터 */ n?: number };

/** 00:00:03:21 — 시:분:초:프레임(30) */
const tc = (s: number) => {
  const v = Math.max(0, s || 0);
  const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), sec = Math.floor(v % 60), f = Math.floor((v % 1) * 30);
  return [h, m, sec, f].map((x) => String(x).padStart(2, "0")).join(":");
};

export default function PeekPlayer({ peek, onClose, onPos, seekTo, onInsert }: { peek: Peek; onClose: () => void; /** 재생 막대 자리에 넣기 */ onInsert: (part?: PeekPart) => void; /** 지금 자리 알리기 (자료 칸 그림의 세로 줄) — 1초에 10번쯤 */ onPos?: (s: { t: number; dur: number; playing: boolean }) => void; /** 자료 칸에서 마우스로 옮긴 자리 (멈춰 있을 때) */ seekTo?: { t: number; n: number } | null }) {
  const vid = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(peek.t || 0);
  const [dur, setDur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lv, setLv] = useState<[number, number]>([0, 0]);
  const [bars, setBars] = useState<number[] | null>(null); // 소리 파일 모양
  const av = peek.kind !== "image";
  const id = "lib" in peek.src ? peek.src.lib.id : peek.src.stock.id;
  useMarks();
  const mark = av ? markOf(id) : null;
  const inP = mark ? Math.min(mark.s, dur || mark.s) : 0, outP = mark ? Math.min(mark.e, dur || mark.e) : dur;
  const put = (s: number, e: number) => {
    if (!dur) return;
    s = Math.max(0, s); e = Math.min(dur, e);
    if (e - s < 0.1) return;
    setMark(id, s <= 0.01 && e >= dur - 0.01 ? null : { s, e }); // 처음부터 끝까지면 표시 없음과 같다
  };
  const now = () => vid.current?.currentTime ?? t;
  // 지금 자리를 시작·끝으로 — 반대쪽보다 뒤(앞)면 반대쪽은 파일 끝(처음)으로
  const markIn = () => { const x = now(); put(x, outP > x + 0.1 ? outP : dur); };
  const markOut = () => { const x = now(); put(inP < x - 0.1 ? inP : 0, x); };
  const go = (x: number) => { const v = vid.current; if (!v || !dur) return; const n = Math.max(0, Math.min(dur, x)); v.currentTime = n; setT(n); };
  /** 끄는 동안 그 자리 소리를 짧게 (프리미어처럼, 2026-12-25 사장님) — 화면과 따로 소리 칸 하나로 0.12초씩 이어 들려주고, 손이 멈추면 그친다 */
  const snip = useRef<{ el: HTMLAudioElement; want: number | null; busy: boolean; tm: number } | null>(null);
  const snipStop = () => { const q = snip.current; if (!q) return; q.want = null; q.busy = false; window.clearTimeout(q.tm); q.el.onseeked = null; q.el.pause(); };
  const snipNext = () => {
    const q = snip.current;
    if (!q || q.busy) return;
    if (q.want === null) return q.el.pause();
    q.busy = true;
    const x = q.want;
    q.want = null;
    const done = () => { q.busy = false; snipNext(); };
    q.el.onseeked = () => {
      q.el.onseeked = null;
      window.clearTimeout(q.tm);
      void q.el.play().catch(() => {});
      q.tm = window.setTimeout(done, 120);
    };
    q.tm = window.setTimeout(done, 600); // 자리를 못 찾으면 넘어간다
    q.el.currentTime = x;
  };
  const blip = (x: number) => {
    const v = vid.current;
    if (!v || !v.paused || !dur) return; // 재생 중이면 그 소리가 이미 난다
    if (!snip.current) { const el = new Audio(peek.url); el.preload = "auto"; snip.current = { el, want: null, busy: false, tm: 0 }; }
    snip.current.want = Math.max(0, Math.min(dur - 0.15, x));
    snipNext();
  };
  useEffect(() => () => { snipStop(); snip.current?.el.removeAttribute("src"); snip.current = null; }, [peek.url]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = (d: number) => { vid.current?.pause(); const x = now() + d / 30; go(x); blip(x); };
  useEffect(() => {
    setBars(null);
    if (peek.kind !== "audio") return;
    const known = "lib" in peek.src ? peek.src.lib.duration : 0;
    if (known > 1800) return; // 30분 넘으면 모양 없이
    let dead = false;
    void voicePeaks(peek.url).then((pk) => {
      if (dead || !pk?.length) return;
      const top = pk.reduce((m, v) => Math.max(m, v), 0.01), N = 220;
      setBars(Array.from({ length: N }, (_, i) => {
        const a = Math.floor((i / N) * pk.length), z = Math.max(a + 1, Math.floor(((i + 1) / N) * pk.length));
        let m = 0;
        for (let j = a; j < z && j < pk.length; j++) m = Math.max(m, pk[j]);
        return m / top;
      }));
    });
    return () => { dead = true; };
  }, [peek.url]); // eslint-disable-line react-hooks/exhaustive-deps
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
    let was = vid.current?.currentTime ?? 0;
    const tick = () => {
      const au = audio.current;
      if (au) {
        const db = (x: number) => Math.max(0, Math.min(1, (20 * Math.log10(x || 1e-6) + 60) / 60)); // -60dB ~ 0dB
        setLv([db(rms(au.an[0])), db(rms(au.an[1]))]);
      }
      const v = vid.current;
      if (v) {
        const e = markOf(id)?.e;
        if (e !== undefined && was < e && v.currentTime >= e) { v.pause(); v.currentTime = e; } // 끝 표시에서 멈춘다 (그 뒤를 눌러 들으면 계속)
        was = v.currentTime;
        setT(v.currentTime);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 다른 영상으로 바뀌면(영상 칸을 새로 만든다) 소리 레벨 연결도 새로
  useEffect(() => () => { void audio.current?.ctx.close(); audio.current = null; }, [peek.url]);
  // 다른 자료를 누르면 그 자리부터
  useEffect(() => {
    const v = vid.current;
    if (!v || v.readyState < 1) return;
    v.pause(); // 듣던 자료를 다시 눌러도 멈춘 채로
    v.currentTime = peek.t || inP; setT(peek.t || inP);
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
    snipStop();
    if (v.paused) { if (mark && Math.abs(v.currentTime - outP) < 0.05) v.currentTime = inP; hookAudio(); void audio.current?.ctx.resume(); void v.play(); } else v.pause();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement | null;
      if (tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA" || tg.isContentEditable)) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      if (!av || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = ({ Space: toggle, KeyI: markIn, KeyO: markOut, ArrowLeft: () => step(e.shiftKey ? -30 : -1), ArrowRight: () => step(e.shiftKey ? 30 : 1) } as Record<string, () => void>)[e.code]; // e.code — 한글 자판이어도
      if (k) { e.preventDefault(); e.stopPropagation(); k(); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });

  const bar = (v: number) => (
    <span style={{ width: 4, height: 14, background: "#1d2a1f", borderRadius: 1, position: "relative", overflow: "hidden" }}>
      <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${v * 100}%`, background: v > 0.92 ? "#ef4444" : v > 0.8 ? "#facc15" : "#22c55e" }} />
    </span>
  );
  /** 막대 — 손잡이 근처를 잡으면 시작·끝, 그 밖은 그 자리로 */
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (e.button !== 0 || !vid.current || !dur) return;
    const r = el.getBoundingClientRect();
    const at = (x: number) => Math.max(0, Math.min(1, (x - r.left) / r.width)) * dur;
    const dl = Math.abs(e.clientX - (r.left + (inP / dur) * r.width)), dr = Math.abs(e.clientX - (r.left + (outP / dur) * r.width));
    const near = Math.min(11, Math.max(6, (((outP - inP) / dur) * r.width) / 4)); // 고른 구간이 좁아도 가운데를 잡을 자리를 남긴다
    const grab = Math.min(dl, dr) > near ? "" : dl <= dr ? "l" : "r";
    const x0 = at(e.clientX), onHead = Math.abs(e.clientX - (r.left + (t / dur) * r.width)) <= 5;
    canDrag.current = Boolean(mark && !grab && !onHead && x0 > inP && x0 < outP);
    if (canDrag.current) return; // 고른 구간 가운데 — 끌면 타임라인으로, 그냥 누르면 그 자리로 (onClick)
    e.preventDefault();
    if (grab) vid.current.pause();
    const mv = (x: number) => {
      const s = at(x);
      if (grab === "l") { const n = Math.min(s, outP - 0.1); put(n, outP); go(n); blip(n); }
      else if (grab === "r") { const n = Math.max(s, inP + 0.1); put(inP, n); go(n); blip(n); }
      else { go(s); blip(s); }
    };
    if (!grab) mv(e.clientX);
    const m = (ev: PointerEvent) => mv(ev.clientX);
    const up = () => { window.removeEventListener("pointermove", m); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
    window.addEventListener("pointermove", m);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  /** 끄는 동안 마우스를 따라다니는 그림 — 지금 장면(소리는 파형) + 길이. 타임라인의 놓일 자리를 가리지 않게 마우스 위에 띄운다 (2026-12-25 사장님 "드래그되는 모습도 보여줘") */
  const dragCard = (e: React.DragEvent, part?: PeekPart) => {
    const W = 148, H = 84, GAP = 14;
    const sound = peek.kind === "audio" || part === "a";
    const cv = document.createElement("canvas");
    cv.width = W * 2; cv.height = H * 2;
    cv.style.cssText = `width:${W}px;height:${H}px;display:block`;
    const g = cv.getContext("2d");
    if (!g) return blankDragImage(e);
    g.scale(2, 2);
    g.fillStyle = sound ? "#0f2c52" : "#000";
    g.fillRect(0, 0, W, H);
    if (sound) {
      const n = 36;
      g.fillStyle = "#6db3f5";
      for (let i = 0; i < n; i++) {
        const v = bars && dur ? bars[Math.min(bars.length - 1, Math.floor(((inP + ((outP - inP) * i) / n) / dur) * bars.length))] : 0.35 + 0.5 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
        const h = Math.max(2, v * 40);
        g.fillRect(8 + (i * (W - 16)) / n, 34 - h / 2, 2.2, h);
      }
    } else {
      const im = (peek.kind === "video" ? vid.current : (e.currentTarget as HTMLElement).querySelector("img")) as HTMLVideoElement | HTMLImageElement | null;
      const iw = im instanceof HTMLVideoElement ? im.videoWidth : im?.naturalWidth || 0, ih = im instanceof HTMLVideoElement ? im.videoHeight : im?.naturalHeight || 0;
      if (im && iw && ih) { const z = Math.max(W / iw, H / ih); try { g.drawImage(im, (W - iw * z) / 2, (H - ih * z) / 2, iw * z, ih * z); } catch { /* 그림 없이 */ } }
    }
    g.fillStyle = "rgba(0,0,0,.62)";
    g.fillRect(0, H - 22, W, 22);
    g.fillStyle = "#fff";
    g.font = `700 12px ${FONT}`;
    g.textBaseline = "middle";
    g.fillText(`${part === "v" ? "화면만 " : part === "a" ? "소리만 " : ""}${av ? lenText(outP - inP) : "사진"}`, 8, H - 10.5);
    const box = document.createElement("div");
    box.style.cssText = `position:fixed;left:-1000px;top:-1000px;width:${W + 4}px;padding-bottom:${GAP}px`; // 화면 밖에서 잠깐
    const card = document.createElement("div");
    card.style.cssText = "border:2px solid #14b8c9;border-radius:7px;overflow:hidden;box-sizing:border-box";
    card.appendChild(cv);
    box.appendChild(card);
    document.body.appendChild(box);
    e.dataTransfer.setDragImage(box, W / 2, H + GAP);
    setTimeout(() => box.remove(), 0);
  };
  // 넣을 것 — [✓ 화면] [✓ 소리] 를 따로 체크 (2026-12-25 사장님 "체크하는 것으로"). 끌거나 [타임라인에 넣기] 할 때 체크한 것만. 다른 자료를 열면 둘 다 켜진다
  const [inc, setInc] = useState({ v: true, a: true });
  useEffect(() => { setInc({ v: true, a: true }); }, [id]);
  const none = peek.kind === "video" && !inc.v && !inc.a;
  const want: PeekPart | undefined = peek.kind !== "video" || inc.v === inc.a ? undefined : inc.v ? "v" : "a";
  const canDrag = useRef(false); // 막대에서 고른 구간 가운데를 잡았나 (손잡이·재생 자리는 끌어 놓기가 아님)
  const [moving, setMoving] = useState(false);
  /** 끌어서 타임라인에 — 찍은 구간만 */
  const drag = (part?: PeekPart) => (e: React.DragEvent) => {
    e.stopPropagation();
    if (none) return e.preventDefault(); // 체크한 것이 없으면 끌 것도 없다
    e.dataTransfer.setData(DRAG_MEDIA, JSON.stringify({ ...peek.src, ...(mark ? { range: mark } : {}), ...(part ? { part } : {}) }));
    e.dataTransfer.effectAllowed = "copy";
    dragCard(e, part);
    snipStop();
    setTimeout(() => setMoving(true), 0);
    Object.assign(mediaDrag, { len: av ? Math.max(0.1, outP - inP) : 3, name: peek.name, thumb: part === "a" ? "" : peek.thumb || "", audio: peek.kind === "audio" || part === "a" });
  };
  const dragEnd = () => { mediaDrag.len = 0; setMoving(false); };
  const pct = (x: number) => `${dur ? (x / dur) * 100 : 0}%`;
  const SEL = "#14b8c9";
  const btn: React.CSSProperties = { height: 28, padding: "0 9px", borderRadius: 6, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT, display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", flexShrink: 0 };
  const cap = (k: string) => <span style={{ fontSize: 10.5, fontWeight: 700, color: C.sub, border: `1px solid ${C.line2}`, borderRadius: 3, padding: "0 4px", lineHeight: "14px" }}>{k}</span>;
  const ico = (title: string, fn: () => void, d: React.ReactNode, w = 28) => <button type="button" title={title} onClick={fn} style={{ width: w, height: 30, padding: 0, border: 0, background: "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">{d}</svg></button>;
  const lenText = (x: number) => (x < 60 ? `${x.toFixed(1)}초` : `${Math.floor(x / 60)}분 ${Math.floor(x % 60)}초`);
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 20, display: "flex", flexDirection: "column", background: C.panel, fontFamily: FONT }}>
      <div draggable data-peek="screen" title={mark ? "끌어서 타임라인에 놓으면 고른 부분만 들어가요" : "끌어서 타임라인에 놓으세요"} onDragStart={drag(want)} onDragEnd={dragEnd}
        style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", background: peek.kind === "audio" ? "#0f2c52" : "#000", position: "relative", cursor: "grab", overflow: "hidden" }}>{/* 화면을 눌러도 재생하지 않는다 — ▶ 단추·스페이스로만 (2026-12-25 사장님) */}
        {av ? (
          <video ref={vid} key={peek.url} src={peek.url} crossOrigin="anonymous" playsInline preload="auto" draggable={false}
            onLoadedMetadata={(e) => { const v = e.currentTarget; setDur(Number.isFinite(v.duration) ? v.duration : 0); const s0 = peek.t || markOf(id)?.s || 0; if (s0) v.currentTime = s0; if (peek.auto) { hookAudio(); void audio.current?.ctx.resume(); void v.play().catch(() => {}); } }}
            onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); if (vid.current) setT(vid.current.currentTime); }} onEnded={() => setPlaying(false)}
            onSeeked={(e) => setT(e.currentTarget.currentTime)}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", display: peek.kind === "audio" ? "none" : "block" }} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={peek.url} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
        )}
        {peek.kind === "audio" && (<>
          <span style={{ position: "absolute", left: 16, right: 16, top: 12, display: "flex", alignItems: "center", gap: 6, color: "#dbeafe", fontSize: 13, fontWeight: 600 }}><Icon name="music" size={15} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{peek.name}</span></span>
          <div style={{ position: "absolute", left: 12, right: 12, top: "22%", bottom: "14%" }}>
            {bars && <svg viewBox={`0 0 ${bars.length * 3} 100`} preserveAspectRatio="none" style={{ width: "100%", height: "100%", display: "block" }}>
              {bars.map((v, i) => { const h = Math.max(1.5, v * 98), x = ((i + 0.5) / bars.length) * dur; return <rect key={i} x={i * 3 + 0.5} y={50 - h / 2} width={2} height={h} fill={x >= inP && x <= outP ? "#6db3f5" : "#2c4f7a"} />; })}
            </svg>}
            <span style={{ position: "absolute", top: 0, bottom: 0, left: pct(t), width: 2, marginLeft: -1, background: "#fff" }} />
          </div>
        </>)}
      </div>
      {/* 쓸 부분 막대 — 고른 곳만 밝고, 양 끝 손잡이를 끈다 */}
      {av && (
        <div style={{ flexShrink: 0, padding: "7px 12px 3px", background: C.panel }}>
          <div data-peek="bar" onPointerDown={seek} title={mark ? undefined : "양 끝 손잡이를 끌어 쓸 부분을 고르세요"} style={{ height: 24, borderRadius: 4, background: "#26262a", cursor: "pointer", position: "relative", touchAction: "none" }}>
            <div data-peek="range" draggable={Boolean(mark)} title={mark ? "고른 부분 — 끌어서 타임라인에 놓으세요" : undefined}
              onDragStart={(e) => { if (canDrag.current) drag(want)(e); else e.preventDefault(); }} onDragEnd={dragEnd}
              onClick={(e) => { if (!canDrag.current || !dur) return; const r = e.currentTarget.parentElement!.getBoundingClientRect(); const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur; go(x); blip(x); }}
              style={{ cursor: mark ? "grab" : undefined, opacity: moving ? 0.55 : 1, position: "absolute", left: pct(inP), width: `calc(${pct(outP)} - ${pct(inP)})`, top: 0, bottom: 0, boxSizing: "border-box", background: mark ? "rgba(20,184,201,.32)" : "rgba(255,255,255,.07)", borderTop: `2px solid ${mark ? SEL : "#55555c"}`, borderBottom: `2px solid ${mark ? SEL : "#55555c"}` }} />
            {(["l", "r"] as const).map((k) => (
              <span key={k} title={k === "l" ? "시작 — 끌어서 옮기기" : "끝 — 끌어서 옮기기"} style={{ position: "absolute", top: 0, bottom: 0, left: k === "l" ? pct(inP) : `calc(${pct(outP)} - 10px)`, width: 10, borderRadius: k === "l" ? "4px 0 0 4px" : "0 4px 4px 0", background: mark ? SEL : "#6b6b73", cursor: "ew-resize", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ width: 2, height: 10, borderRadius: 1, background: "rgba(0,0,0,.55)" }} />
              </span>
            ))}
            <span style={{ position: "absolute", top: -3, bottom: -3, left: pct(t), width: 2, marginLeft: -1, background: "#fff", boxShadow: "0 0 2px #000", pointerEvents: "none" }} />
          </div>
        </div>
      )}
      {av && (
        <div style={{ height: 36, flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 12px" }}>
          <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, overflow: "hidden", whiteSpace: "nowrap", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
            <span style={{ color: SEL, fontWeight: 600 }}>{tc(t)}</span><span style={{ color: C.dim }}>/ {tc(dur)}</span>
            <span title="소리 레벨" style={{ display: "flex", gap: 2 }}>{bar(lv[0])}{bar(lv[1])}</span>
          </span>
          <button type="button" onClick={markIn} title="지금 자리를 시작으로 (I)" style={btn}>시작 {cap("I")}</button>
          <span style={{ display: "flex", alignItems: "center" }}>
            {ico("한 장면 뒤로 (←)", () => step(-1), <path d="M17 5L8 12l9 7zM5 5h2.4v14H5z" />)}
            {ico(playing ? "멈춤 (스페이스)" : "재생 (스페이스)", toggle, playing ? <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></> : <path d="M7 5l12 7-12 7z" />, 32)}
            {ico("한 장면 앞으로 (→)", () => step(1), <path d="M7 5l9 7-9 7zM16.6 5H19v14h-2.4z" />)}
          </span>
          <button type="button" onClick={markOut} title="지금 자리를 끝으로 (O)" style={btn}>끝 {cap("O")}</button>
          <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4, overflow: "hidden", whiteSpace: "nowrap", fontSize: 12 }}>
            {mark && <><span style={{ color: SEL, fontWeight: 700 }}>고른 부분 {lenText(outP - inP)}</span>
              <button type="button" onClick={() => setMark(id, null)} title="고른 부분 지우기 (전체 쓰기)" style={{ width: 24, height: 24, padding: 0, border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name="close" size={14} /></button></>}
          </span>
        </div>
      )}
      <div style={{ height: 42, flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: "0 12px", borderTop: `1px solid ${C.line}` }}>
        {peek.kind === "video" && ([["v", "화면"], ["a", "소리"]] as const).map(([k, label]) => {
          const on = inc[k];
          return (
            <button key={k} type="button" role="checkbox" aria-checked={on} data-peek={k} onClick={() => setInc((x) => ({ ...x, [k]: !x[k] }))} title={on ? `${label} 넣음 — 누르면 뺍니다` : `${label} 뺌 — 누르면 넣습니다`}
              style={{ ...btn, border: 0, padding: "0 8px 0 4px", fontSize: 13, color: on ? C.text : C.dim }}>
              <span style={{ width: 17, height: 17, boxSizing: "border-box", borderRadius: 4, border: `2px solid ${on ? "#14b8c9" : C.sub}`, background: on ? "#14b8c9" : "transparent", color: "#06262a", display: "flex", alignItems: "center", justifyContent: "center" }}>{on && <Icon name="check" size={12} stroke={3.4} />}</span>{label}
            </button>
          );
        })}
        <span style={{ flex: 1, minWidth: 0, fontSize: 11.5, color: C.dim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "center" }}>{av ? none ? "화면이나 소리를 체크해 주세요" : `${want === "v" ? "화면만 " : want === "a" ? "소리만 " : ""}끌어서 타임라인에 놓으세요` : peek.name}</span>
        <button type="button" disabled={none} onClick={() => onInsert(want)} title={none ? "화면이나 소리를 체크해 주세요" : "재생 막대 바로 뒤에 넣기"} style={{ ...btn, opacity: none ? 0.4 : 1, border: 0, background: C.sel, color: C.selText, fontWeight: 700 }}><Icon name="plus" size={14} />타임라인에 넣기</button>
        <button type="button" onClick={onClose} title="미리 보기 닫기 (Esc)" style={btn}>닫기</button>
      </div>
    </div>
  );
}
