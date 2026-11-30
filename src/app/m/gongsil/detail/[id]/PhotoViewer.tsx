"use client";

// 공실 사진 크게 보기 — 앱 공실 상세(app/vacancy/[id].tsx 사진 크게 보기)와 같게 (2026-11-30 사장님: "공실매물을 클릭하면 크게 보여야 하는데 어플과 같이")
//  검은 전체 화면 · 좌우로 밀어 넘기기 · 위 "n / 전체" · ✕ 닫기 · 휴대폰 뒤로가기로 닫기 · 두 손가락 확대는 브라우저 기본

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export default function PhotoViewer({ images, start, onClose }: { images: string[]; start: number; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(start);

  // 연 자리로 바로 + 뒤로가기 = 닫기 (기록 한 칸 넣고, 닫을 때 그 칸을 되돌린다)
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = el.clientWidth * start;
    window.history.pushState({ modal: "vacancy-photo" }, "");
    const onPop = () => onClose();
    window.addEventListener("popstate", onPop);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("popstate", onPop); document.body.style.overflow = prev; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { if (window.history.state?.modal === "vacancy-photo") window.history.back(); else onClose(); };
  const go = (d: number) => { const el = box.current; if (el) el.scrollTo({ left: el.clientWidth * Math.min(images.length - 1, Math.max(0, page + d)), behavior: "smooth" }); };

  return createPortal(
    <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 2147483000, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 18px", color: "#fff" }}>
        <span style={{ fontSize: 15, fontWeight: 700 }}>{page + 1} / {images.length}</span>
        <button onClick={close} aria-label="닫기" style={{ background: "none", border: "none", color: "#fff", fontSize: 28, lineHeight: 1, cursor: "pointer", padding: 4 }}>✕</button>
      </div>
      <div ref={box} onScroll={(e) => { const el = e.currentTarget; setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}
        style={{ flex: 1, display: "flex", overflowX: "auto", overflowY: "hidden", scrollSnapType: "x mandatory", scrollbarWidth: "none" }}>
        {images.map((u, i) => (
          <div key={u + i} style={{ flex: "0 0 100%", height: "100%", scrollSnapAlign: "center", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <img src={u} alt={`공실 사진 ${i + 1}`} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", userSelect: "none" }} />
          </div>
        ))}
      </div>
      {/* PC 에서는 밀기가 어려워 ‹ › 단추도 */}
      {images.length > 1 && (
        <>
          {page > 0 && <button onClick={() => go(-1)} aria-label="이전 사진" style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", fontSize: 24, width: 40, height: 56, borderRadius: 8, cursor: "pointer" }}>‹</button>}
          {page < images.length - 1 && <button onClick={() => go(1)} aria-label="다음 사진" style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", fontSize: 24, width: 40, height: 56, borderRadius: 8, cursor: "pointer" }}>›</button>}
        </>
      )}
    </div>,
    document.body,
  );
}
