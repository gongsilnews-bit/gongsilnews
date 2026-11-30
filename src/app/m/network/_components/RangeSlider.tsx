"use client";

// 양쪽 손잡이 막대 — 앱 gongsilnews-app/src/components/RangeSlider.tsx 와 같은 모양 (남색 줄 · 흰 동그라미 손잡이), 웹은 손가락·마우스 끌기 (2026-11-30)
import { useLayoutEffect, useRef, useState } from "react";

const NAVY = "#1a4282";
type Props = { min: number; max: number; step: number; low: number; high: number; onChange: (low: number, high: number) => void };

export default function RangeSlider({ min, max, step, low, high, onChange }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const st = useRef({ low, high, onChange, startX: 0, startV: 0 });
  useLayoutEffect(() => { st.current.low = low; st.current.high = high; st.current.onChange = onChange; });
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setW(Math.max(0, el.clientWidth - 24));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toX = (v: number) => ((v - min) / (max - min)) * (w || 1);
  const down = (which: "low" | "high") => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    st.current.startX = e.clientX;
    st.current.startV = st.current[which];
  };
  const move = (which: "low" | "high") => (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const ww = w || 1;
    const raw = st.current.startV + ((e.clientX - st.current.startX) / ww) * (max - min);
    const v = Math.round(Math.max(min, Math.min(max, raw)) / step) * step;
    if (which === "low") st.current.onChange(Math.min(v, st.current.high - step), st.current.high);
    else st.current.onChange(st.current.low, Math.max(v, st.current.low + step));
  };
  const thumb = (which: "low" | "high", v: number) => (
    <div onPointerDown={down(which)} onPointerMove={move(which)}
      style={{ position: "absolute", left: toX(v), top: 6, width: 24, height: 24, borderRadius: 12, background: "#fff", border: `2px solid ${NAVY}`, boxSizing: "border-box", boxShadow: "0 1px 3px rgba(0,0,0,.2)", touchAction: "none", cursor: "grab" }} />
  );

  return (
    <div ref={wrap} style={{ position: "relative", height: 36 }}>
      <div style={{ position: "absolute", left: 12, right: 12, top: 15.5, height: 5, borderRadius: 3, background: "#e5e7eb" }} />
      <div style={{ position: "absolute", left: 12 + toX(low), top: 15.5, width: Math.max(0, toX(high) - toX(low)), height: 5, borderRadius: 3, background: NAVY }} />
      {thumb("low", low)}
      {thumb("high", high)}
    </div>
  );
}
