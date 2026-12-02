"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Theme } from "../theme";

interface Props {
  theme: Theme;
  count: number;
  children: React.ReactNode;
  /** PC 에서는 옆으로 밀지 않고 바둑판으로 편다. 점 표시도 숨긴다 */
  gridOnDesktop?: boolean;
  /** PC 에서만 배너처럼 2초마다 한 장씩 왼쪽으로 넘어가며 계속 돈다 (2026-12-02 사장님: 홈 추천물건, 한 방향만) */
  autoSlideDesktop?: boolean;
}

/**
 * 옆으로 미는 카드 줄.
 *
 * 폰에서 카드를 세로로 쌓으면 매물 12건에 화면 열두 판이 나오고, 그 아래 있는
 * 접수 폼까지 아무도 못 내려온다. 옆으로 밀게 하면 섹션 하나가 화면 한 판으로 끝난다.
 */
export default function Carousel({ theme, count, children, gridOnDesktop = false, autoSlideDesktop = false }: Props) {
  if (autoSlideDesktop && count > 4) {
    return (
      <>
        <style>{`.gs-as-desk{display:none}@media(min-width:821px){.gs-as-desk{display:block}.gs-as-mob{display:none!important}}`}</style>
        <div className="gs-as-mob"><Carousel theme={theme} count={count}>{children}</Carousel></div>
        <AutoSlider theme={theme} count={count}>{children}</AutoSlider>
      </>
    );
  }
  return <ScrollRow theme={theme} count={count} gridOnDesktop={gridOnDesktop}>{children}</ScrollRow>;
}

/**
 * PC 배너식 카드 줄 — 한 줄에 4장(좁으면 3장), 2초마다 한 장씩 왼쪽으로. 끝 다음엔 처음이 이어 붙어 같은 방향으로 계속 돈다.
 * 마우스를 올리면 멈춘다(보던 매물이 지나가지 않게). 화살표로 손으로도 넘긴다.
 */
function AutoSlider({ theme, count, children }: { theme: Theme; count: number; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const [anim, setAnim] = useState(true);
  const [paused, setPaused] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const measure = () => {
      const first = track.current?.firstElementChild as HTMLElement | null;
      if (first) setStep(first.offsetWidth + 20);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => { setAnim(true); setIdx((i) => i + 1); }, 2000);
    return () => clearInterval(t);
  }, [paused]);

  // 복사해 둔 둘째 묶음의 첫 장에 닿으면, 움직임 없이 진짜 첫 장으로 옮긴다 (눈에는 그대로 이어져 보인다)
  const onEnd = () => {
    if (idx >= count) { setAnim(false); setIdx(idx - count); }
  };
  useEffect(() => {
    if (anim) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setAnim(true)));
    return () => cancelAnimationFrame(r);
  }, [anim]);

  const prev = () => {
    if (idx <= 0) {
      setAnim(false); setIdx(count);
      requestAnimationFrame(() => requestAnimationFrame(() => { setAnim(true); setIdx(count - 1); }));
    } else { setAnim(true); setIdx(idx - 1); }
  };
  const next = () => { setAnim(true); setIdx((i) => Math.min(i + 1, count)); };

  const clones = React.Children.map(children, (c) => (React.isValidElement(c) ? React.cloneElement(c as React.ReactElement<any>, { key: `dup-${c.key}`, "aria-hidden": true } as any) : c));
  const arrow = (side: "left" | "right"): React.CSSProperties => ({
    position: "absolute", top: "50%", [side]: -6, transform: "translateY(-50%)", zIndex: 2, width: 40, height: 40, borderRadius: "50%",
    border: "1px solid #e5e7eb", background: "#fff", color: theme.primary, fontSize: 22, fontWeight: 800, lineHeight: 1, cursor: "pointer",
    boxShadow: "0 4px 12px rgba(0,0,0,.12)", display: "inline-flex", alignItems: "center", justifyContent: "center",
  } as React.CSSProperties);

  return (
    <div className="gs-as-desk" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      style={{ position: "relative", maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
      <style>{`.gs-as-track>.gs-vacancy-card{flex:0 0 auto!important;width:calc((100% - 40px)/3)!important}@media(min-width:1100px){.gs-as-track>.gs-vacancy-card{width:calc((100% - 60px)/4)!important}}`}</style>
      <div style={{ overflow: "hidden", padding: "6px 0 12px" }}>
        <div ref={track} className="gs-as-track" onTransitionEnd={onEnd}
          style={{ display: "flex", gap: 20, transform: `translateX(-${idx * step}px)`, transition: anim ? "transform .6s ease" : "none" }}>
          {children}
          {clones}
        </div>
      </div>
      <button type="button" aria-label="이전 매물" onClick={prev} style={arrow("left")}>‹</button>
      <button type="button" aria-label="다음 매물" onClick={next} style={arrow("right")}>›</button>
    </div>
  );
}

function ScrollRow({ theme, count, children, gridOnDesktop = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    if (!first) return;
    const step = first.offsetWidth + 12;
    setIdx(Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / step))));
  };

  return (
    <>
      <div
        ref={ref}
        onScroll={onScroll}
        className={`gs-scroll-x${gridOnDesktop ? " gs-carousel-grid-desktop" : ""}`}
        style={{
          display: "flex",
          gap: 12,
          padding: "2px 16px 4px",
          scrollSnapType: "x mandatory",
          scrollPaddingLeft: 16,
        }}
      >
        {children}
        {/* 마지막 카드가 화면 끝에 딱 붙지 않도록 여백을 하나 더 둔다 */}
        <span aria-hidden className="gs-carousel-spacer" style={{ flex: "0 0 4px" }} />
      </div>

      {count > 1 && (
        <div className={gridOnDesktop ? "gs-carousel-dots" : undefined} style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 16 }}>
          {Array.from({ length: Math.min(count, 8) }).map((_, i) => (
            <span
              key={i}
              style={{
                width: i === idx ? 18 : 6,
                height: 6,
                borderRadius: 999,
                background: i === idx ? theme.primary : "#dbe1e8",
                transition: "width .2s",
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
