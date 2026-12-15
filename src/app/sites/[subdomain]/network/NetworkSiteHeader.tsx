"use client";

/**
 * 공실네트워크 페이지 맨 위 — 그 부동산 머리줄 한 줄 (2026-12-01 사장님: 공실네트워크를 누르면 공실열람 같은 지도 페이지로 · "디자인 잡아줘")
 *  [로고·상호] 홈 · 추천공실 · 공실네트워크 · 기사·칼럼 · 물건 접수 · 문의하기 …………… [물건 접수]
 *  지도 화면이라 홈처럼 두 줄로 두면 지도가 좁아진다 — 한 줄로, 아래 종류 탭과 같은 왼쪽 여백(20px)에 맞춘다
 *  메뉴를 누르면 홈의 그 칸으로. 공실네트워크는 지금 페이지
 *  휴대폰은 모바일 공실네트워크(/m/network)로 보낸다
 */

import React, { useEffect, useSyncExternalStore } from "react";
import type { NavItem } from "../sections/SiteHeader";
import { pickTheme } from "../theme";
import { useSiteOwner } from "../sections/siteOwner";
import OwnerAdminLink from "../sections/OwnerAdminLink";

const noop = () => () => {};

export default function NetworkSiteHeader({ subdomain, officeName, logoUrl, brandMode = "both", themeName, items, phone }: {
  phone?: string;
  subdomain: string;
  officeName: string;
  logoUrl?: string | null;
  brandMode?: "text" | "logo" | "both";
  logoSize?: "small" | "medium" | "large";
  themeName?: string;
  items: NavItem[];
}) {
  const theme = pickTheme(themeName);
  // 홈페이지 주인이면 [관리자페이지] + 지도에서 누른 매물은 공실뉴스 상세로 (2026-12-09 사장님)
  const isOwner = useSiteOwner(subdomain);
  // 로컬은 /sites/{주소} 아래, 실제 서비스는 {주소}.gongsilnews.com 바로 아래
  const base = useSyncExternalStore(
    noop,
    () => (window.location.pathname.startsWith("/sites/") ? `/sites/${subdomain}` : ""),
    () => ""
  );
  useEffect(() => {
    if (window.innerWidth >= 821) return;
    // 휴대폰은 모바일 공실네트워크로 — 단지 링크(?apt=)는 그 단지 창이 열린 지도로 (SNS 단지시세정보, 2026-12-10 사장님)
    const apt = new URLSearchParams(window.location.search).get("apt");
    window.location.replace(apt ? `${base}/m/network/map?cat=apart&apt=${encodeURIComponent(apt)}` : `${base}/m/network`);
  }, [base]);

  // 메뉴마다 각각의 페이지 (2026-12-01 사장님)
  const PAGE: Record<string, string> = { top: "/", vacancy: "/listings", network: "/network", article: "/news", notice: "/notice", intake: "/intake", contact: "/contact" };
  const hrefOf = (id: string) => `${base}${PAGE[id] || "/"}`;
  const showLogo = Boolean(logoUrl) && brandMode !== "text";
  const showText = brandMode !== "logo" || !logoUrl;

  // 홈·추천물건·기사·칼럼과 같은 한 줄 머리줄 — 상호 · 가운데 메뉴(지금 메뉴는 고유색 네모) · ＋ 물건 접수, 폭 1200 (2026-12-01 사장님: "메뉴 위치 고정")
  return (
    <div style={{ background: "#fff", borderBottom: "1px solid #eef1f4" }}>
      {/* 지도 페이지는 화면 전체 폭 — 상호·메뉴를 왼쪽 끝부터, 아래 종류 탭과 같은 왼쪽 선 (2026-12-01 사장님: "네트워크에서는 좌측 정렬") */}
      <div style={{ display: "flex", alignItems: "center", gap: 28, height: 76, padding: "0 20px" }}>
        <a href={hrefOf("top")} style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, textDecoration: "none", maxWidth: 360 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {showLogo && <img src={logoUrl!} alt="" style={{ height: 40, maxWidth: 180, objectFit: "contain" }} />}
          {showText && <span style={{ fontSize: 20, fontWeight: 900, color: theme.dark, letterSpacing: "-0.4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{officeName}</span>}
        </a>
        <nav style={{ flex: 1, display: "flex", justifyContent: "flex-start", alignItems: "stretch", gap: 2, height: "100%" }}>
          {items.map((it) => {
            const on = it.id === "network";
            return (
              <a key={it.id} href={hrefOf(it.id)}
                style={{ display: "inline-flex", alignItems: "center", padding: "0 16px", margin: "16px 0", borderRadius: 4, textDecoration: "none", fontSize: 16, fontWeight: 800, whiteSpace: "nowrap", letterSpacing: "-0.3px", color: on ? "#fff" : "#111827", background: on ? theme.primary : "transparent" }}>
                {it.label}
              </a>
            );
          })}
        </nav>
        {/* 검색 — 공실뉴스 공실네트워크와 같은 큰 검색 창(물건번호·경매번호·지역·단지)을 연다 (2026-12-02 사장님) */}
        <button type="button" aria-label="검색" onClick={() => window.dispatchEvent(new Event("gs-network-search"))}
          style={{ flexShrink: 0, width: 42, height: 42, borderRadius: "50%", border: `1.5px solid ${theme.primary}`, background: "#fff", color: theme.primary, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
        {phone && (
          <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} aria-label="전화하기"
            style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 4px", marginRight: -18, color: theme.primary, fontSize: 21, fontWeight: 900, letterSpacing: "-0.3px", textDecoration: "none", whiteSpace: "nowrap" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
            {phone}
          </a>
        )}
        <a href={hrefOf("intake")}
          style={{ flexShrink: 0, padding: "11px 20px", borderRadius: 999, border: "none", color: "#fff", background: theme.primary, fontSize: 15, fontWeight: 900, textDecoration: "none", whiteSpace: "nowrap" }}>
          ＋ 물건 접수
        </a>
        {isOwner && <OwnerAdminLink />}
      </div>
    </div>
  );
}
