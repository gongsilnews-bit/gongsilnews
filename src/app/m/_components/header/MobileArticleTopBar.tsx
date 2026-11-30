"use client";

// 모바일 기사 화면 위 — 공실뉴스 앱 기사 화면과 같은 흰 머리줄 (2026-11-30 사장님: "기사 볼때 위에 어플과 같이")
//  ‹ 뒤로 + 1차 분류 이름(공실뉴스·부동산·경제 …) 한 줄. 예전 [로고 · 뉴스 · 공실네트워크 · 🔍] 탭 줄 대신
//  앞 화면이 우리 사이트면 뒤로, 공유 링크로 바로 들어왔으면 뉴스 첫 화면으로

import React from "react";
import { useRouter } from "next/navigation";

export default function MobileArticleTopBar({ title }: { title: string }) {
  const router = useRouter();
  const back = () => {
    const fromUs = typeof document !== "undefined" && document.referrer && document.referrer.includes(window.location.host);
    if (fromUs && window.history.length > 1) router.back();
    else router.push("/m/news");
  };
  return (
    <>
      <div style={{ position: "fixed", top: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 448, height: 56, zIndex: 40, background: "#fff", display: "flex", alignItems: "center", gap: 2, padding: "0 8px", boxSizing: "border-box" }}>
        <button onClick={back} aria-label="뒤로가기" style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", padding: 0, cursor: "pointer", color: "#111827" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <h1 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 19, fontWeight: 800, color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", letterSpacing: "-0.3px" }}>{title}</h1>
      </div>
      <div style={{ height: 56 }} />
    </>
  );
}
