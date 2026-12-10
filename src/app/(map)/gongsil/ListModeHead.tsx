"use client";

/**
 * 공실네트워크 [블럭지도검색] 머리줄 · 오른쪽 빠른 메뉴 (2026-12-10 사장님: "블록지도 검색 하면 이렇게 · 헤더 메뉴도 다 바꿔야")
 *  위: 공실뉴스 남색 윗줄(알림·admin·포인트·로그아웃)은 그대로 (Header topOnly)
 *  그 아래: 로고 · 매물 종류 칸 (지도검색과 같은 칸 — 전체 · 아파트 … 공장/토지/기타 · 신축/분양/재건축 · 경매/공매)
 *   — 뉴스 메뉴(공실뉴스·부동산·경제…) 대신. 로고를 누르면 공실뉴스 첫 화면
 *  오른쪽: 빠른 메뉴 — 공실 등록 · 지도검색 · 관심 매물 · 최근 본 매물 · 카톡 상담
 */

import React from "react";
import Link from "next/link";
import { GROUP_TABS, type GroupTabId } from "./gongsilHelpers";
import { openKakaoChat } from "@/utils/kakaoChat";
import GongsilSearchModal from "./GongsilSearchModal";

const NAVY = "#2845B3";

export function ListModeHead({ activeCategory, groupTab, onAll, onGroup, onAuction, search, onSearch }: {
  activeCategory: string;
  groupTab: GroupTabId;
  onAll: () => void;
  onGroup: (id: GroupTabId) => void;
  onAuction: () => void;
  /** 오른쪽 검색칸 — 건물명·단지명·매물번호 (2026-12-10 사장님: "검색으로 넣어줘") */
  search?: string;
  onSearch?: (q: string) => void;
}) {
  const [findOpen, setFindOpen] = React.useState(false);
  const tabs = [
    { id: "all", name: "전체", on: activeCategory === "all", go: onAll },
    // 블럭지도검색엔 신축/분양/재건축 · 경매/공매 칸 없음 (2026-12-10 사장님: "신축 경매 빼줘")
    ...GROUP_TABS.filter((t) => t.id !== "sale").map((t) => ({ id: t.id, name: t.name, on: activeCategory === t.base && groupTab === t.id, go: () => onGroup(t.id) })),
  ];
  return (
    <div style={{ background: "#fff", borderBottom: "1px solid #e5e7eb" }}>
      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "0 20px", display: "flex", alignItems: "center", gap: 28 }}>
        <Link href="/" title="공실뉴스 첫 화면" style={{ display: "inline-flex", alignItems: "center", flexShrink: 0, padding: "10px 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="공실뉴스" style={{ height: 40 }} />
        </Link>
        <nav className="no-scrollbar" style={{ display: "flex", alignItems: "stretch", gap: "clamp(12px, 1.4vw, 22px)", overflowX: "auto", minWidth: 0, flex: 1, alignSelf: "stretch" }}>
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={t.go}
              style={{ background: "none", border: 0, borderBottom: `3px solid ${t.on ? NAVY : "transparent"}`, padding: "0 2px", fontSize: 15.5, fontWeight: t.on ? 900 : 700, color: t.on ? NAVY : "#374151", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>
              {t.name}
            </button>
          ))}
        </nav>
        {onSearch && <GongsilSearchModal isOpen={findOpen} onClose={() => setFindOpen(false)} onSearch={(kw) => { setFindOpen(false); onSearch(kw.trim()); }} initialKeyword={search || ""} />}
        {/* [검색] — 지도보기 머리줄의 검색과 같은 창 (2026-12-10 사장님: "검색을 연결해줘") */}
        {onSearch && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {search && (
              <button type="button" onClick={() => onSearch("")} title="검색어 지우기"
                style={{ height: 34, padding: "0 10px 0 12px", borderRadius: 999, border: `1px solid ${NAVY}`, background: "#eef2ff", color: NAVY, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", maxWidth: 160, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {search} ✕
              </button>
            )}
            <button type="button" onClick={() => setFindOpen(true)} title="매물번호 · 건물명 · 단지명 · 지역 검색"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 38, padding: "0 16px", borderRadius: 999, border: "1px solid #d1d5db", background: "#fff", color: "#111827", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              검색
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

const Ico = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const ICON = {
  add: "M12 5v14M5 12h14",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  chat: "M12 4C7 4 3 7.1 3 10.9c0 2.4 1.6 4.6 4.1 5.8l-.9 3.3 3.9-2.6c.6.1 1.2.2 1.9.2 5 0 9-3.1 9-6.9S17 4 12 4z",
};

export function ListQuickMenu({ registerHref, onMapSearch, onWish, onRecent }: {
  registerHref: string;
  onMapSearch: () => void;
  onWish: () => void;
  onRecent: () => void;
}) {
  const item = (label: string, d: string, go: () => void) => (
    <button key={label} type="button" onClick={go}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: "100%", padding: "11px 4px", border: 0, borderTop: "1px solid #f1f3f5", background: "#fff", color: "#374151", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
      onMouseEnter={(e) => { e.currentTarget.style.color = NAVY; e.currentTarget.style.background = "#f5f7ff"; }}
      onMouseLeave={(e) => { e.currentTarget.style.color = "#374151"; e.currentTarget.style.background = "#fff"; }}>
      <Ico d={d} />{label}
    </button>
  );
  return (
    <div style={{ position: "fixed", right: 20, top: "50%", transform: "translateY(-50%)", zIndex: 2600, width: 86, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden", boxShadow: "0 6px 20px rgba(0,0,0,0.08)" }}>
      <div style={{ padding: "8px 0", background: NAVY, color: "#fff", fontSize: 12, fontWeight: 800, textAlign: "center" }}>빠른메뉴</div>
      {item("공실 등록", ICON.add, () => { window.location.href = registerHref; })}
      {item("지도검색", ICON.map, onMapSearch)}
      {item("관심 매물", ICON.heart, onWish)}
      {item("최근 본 매물", ICON.clock, onRecent)}
      {item("카톡 상담", ICON.chat, openKakaoChat)}
    </div>
  );
}
