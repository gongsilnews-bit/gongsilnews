"use client";

// 모바일 기사 화면 위 — 공실뉴스 앱 기사 화면과 같은 흰 머리줄 (2026-11-30 사장님: "기사 볼때 위에 어플과 같이")
//  ‹ 뒤로 + 1차 분류 이름(공실뉴스·부동산·경제 …) 한 줄. 예전 [로고 · 뉴스 · 공실네트워크 · 🔍] 탭 줄 대신
//  앞 화면이 우리 사이트면 뒤로, 공유 링크로 바로 들어왔으면 뉴스 첫 화면으로

import React from "react";
import { useRouter } from "next/navigation";
import { goBack } from "../navTrack";

// 공유 링크로 바로 들어온 기사는 뉴스 첫 화면 대신 그 기사의 분류 칸으로 (2026-12-13)
const SECTION_PATH: Record<string, string> = {
  "공실뉴스": "/m/news_gongsil", "공실현장": "/m/news_gongsil",
  "부동산·경제": "/m/news_politics", "정책시장": "/m/news_politics",
  "AI마케팅": "/m/news_marketing", "AI중개실무": "/m/news_marketing",
  "라이프·오피니언": "/m/news_etc", "기타": "/m/news_etc",
};

export default function MobileArticleTopBar({ title }: { title: string }) {
  const router = useRouter();
  // 앞 화면이 우리 사이트면 뒤로 (보던 칸·자리로 돌아감), 아니면 이 기사의 분류 칸으로
  const back = () => goBack(router, SECTION_PATH[title] || "/m/news");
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
