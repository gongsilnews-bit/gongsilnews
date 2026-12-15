import React from "react";

/**
 * 공실홈페이지 편집기 왼쪽 칸 — PC·휴대폰 편집기가 같이 쓴다 (2026-12-02 사장님: "산만해, 카테고리 정리")
 *  3묶음: 기본 / 페이지 꾸미기(홈페이지 위에서 아래 순서) / 연결. 아이콘은 같은 선 아이콘 하나로
 *  [매물 소개글]은 [공실네트워크] 안으로 옮겼다
 */
export type PanelKey = "basic" | "design" | "hero" | "popup" | "notice" | "sections" | "network" | "fields" | "company" | "kakao";

const P = (d: string) => (color: string) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export const PANEL_GROUPS: { title: string; items: { key: PanelKey; label: string; desc: string; icon: (color: string) => React.ReactNode }[] }[] = [
  {
    title: "기본",
    items: [
      { key: "basic", label: "기본설정", desc: "도메인·상호·로고", icon: P("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z") },
      { key: "design", label: "디자인", desc: "대표색·글꼴", icon: P("M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-1.5a1.5 1.5 0 0 0-1 2.6A1.5 1.5 0 0 1 14.5 22zM7.5 11h.01M10.5 7h.01M15 7h.01M17.5 11h.01") },
    ],
  },
  {
    title: "페이지 꾸미기",
    items: [
      { key: "sections", label: "섹션", desc: "칸 켜고 끄기", icon: P("M4 5h16M4 12h16M4 19h16") },
      { key: "hero", label: "첫 화면", desc: "사진·영상·문구", icon: P("M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6") },
      { key: "popup", label: "팝업", desc: "첫 화면 알림 창 · 공실뉴스부동산", icon: P("M4 4h16v12H4zM8 20h8M12 16v4") },
      { key: "network", label: "공실네트워크", desc: "종류·사진·경매·매물 소개글", icon: P("M9.5 5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M2.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M16.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M10.8 7.2 6.2 15.8M13.2 7.2l4.6 8.6M7.5 18h9") },
      { key: "fields", label: "물건 접수", desc: "배경·문구·입력 칸", icon: P("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 18v-6M9 15h6") },
      { key: "company", label: "회사소개", desc: "인사말·연락처·사진", icon: P("M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6") },
      { key: "notice", label: "공지사항", desc: "홈페이지 소식 · 공실뉴스부동산", icon: P("M4 4h16v16H4zM8 9h8M8 13h8M8 17h5") }, // 회사소개 뒤 (2026-12-15 사장님)
    ],
  },
  {
    title: "연결",
    items: [
      { key: "kakao", label: "카카오 지도", desc: "지도 키", icon: P("M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z") },
    ],
  },
];

export const PANELS = PANEL_GROUPS.flatMap((g) => g.items);
