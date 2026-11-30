"use client";

// 모바일 화면 위 — ‹ 뒤로 · 제목 · 🏠 (2026-11-30 사장님: 공실뉴스·공실네트워크 화면처럼 뒤로 가기)
//  높이 56 고정 — 옛 MobileTopBarHeader 와 같은 높이라 아래 고정 줄(특강 탭 등) 자리가 그대로다
//  앞 화면이 우리 사이트면 뒤로, 공유 링크 등으로 바로 들어왔으면 fallback(기본 홈)으로

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { VacancyLocationSearchOverlay } from "../MobileTopBarHeader";

/** onLocationMove 를 주면 🔍 지역 검색 (옛 공실·경공매 지도 화면 — 옛 머리줄에 있던 기능 그대로)
 *  right 를 주면 🏠 자리에 그 단추 (부동산특강 [내 강의실] — 앱과 같게, 2026-11-30) */
export default function MobileBackTopBar({ title, color = "#111827", fallback = "/m", onLocationMove, right }: { title: string; color?: string; fallback?: string; onLocationMove?: (lat: number, lng: number, zoom: number) => void; right?: React.ReactNode }) {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const back = () => {
    if (window.history.length > 1 && document.referrer.includes(window.location.host)) router.back();
    else router.push(fallback);
  };
  return (
    <>
    <div style={{ position: "fixed", top: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 448, height: 56, zIndex: 40, background: "#fff", display: "flex", alignItems: "center", gap: 4, padding: "0 6px", boxSizing: "border-box" }}>
      <button onClick={back} aria-label="뒤로가기" style={{ width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", padding: 0, color: "#111827" }}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
      </button>
      <span style={{ flex: 1, minWidth: 0, fontSize: 18, fontWeight: 800, color, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
      {onLocationMove && (
        <button onClick={() => setSearchOpen(true)} aria-label="지역 검색" style={{ width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", padding: 0, color: "#111827" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
        </button>
      )}
      {right ?? (
        <Link href="/m" aria-label="홈으로" style={{ width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", color: "#111827" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V21h5v-6h4v6h5V9.5" /></svg>
        </Link>
      )}
    </div>
    {searchOpen && onLocationMove && <VacancyLocationSearchOverlay onClose={() => setSearchOpen(false)} onLocationMove={(lat, lng, zoom) => { setSearchOpen(false); onLocationMove(lat, lng, zoom); }} />}
    </>
  );
}

/** 부동산특강 [🎓 내 강의실] — 앱 부동산특강 위 오른쪽 단추와 같은 모양 (초록 테두리) */
export function MyLecturesButton() {
  return (
    <Link href="/m/my_lectures" style={{ display: "flex", alignItems: "center", gap: 4, border: "1px solid #065f46", borderRadius: 8, padding: "6px 10px", marginRight: 6, textDecoration: "none", color: "#065f46", fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap" }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10L12 5 2 10l10 5 10-5z" /><path d="M6 12v5c3 2 9 2 12 0v-5" /></svg>
      내 강의실
    </Link>
  );
}
