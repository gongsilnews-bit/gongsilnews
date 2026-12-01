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

const noop = () => () => {};

export default function NetworkSiteHeader({ subdomain, officeName, logoUrl, brandMode = "both", themeName, items }: {
  subdomain: string;
  officeName: string;
  logoUrl?: string | null;
  brandMode?: "text" | "logo" | "both";
  logoSize?: "small" | "medium" | "large";
  themeName?: string;
  items: NavItem[];
}) {
  const theme = pickTheme(themeName);
  // 로컬은 /sites/{주소} 아래, 실제 서비스는 {주소}.gongsilnews.com 바로 아래
  const base = useSyncExternalStore(
    noop,
    () => (window.location.pathname.startsWith("/sites/") ? `/sites/${subdomain}` : ""),
    () => ""
  );
  useEffect(() => {
    if (window.innerWidth < 821) window.location.replace(`${base}/m/network`); // 휴대폰은 모바일 공실네트워크로
  }, [base]);

  const hrefOf = (id: string) => (id === "network" ? `${base}/network` : id === "top" ? `${base}/` : `${base}/#${id}`);
  const showLogo = Boolean(logoUrl) && brandMode !== "text";
  const showText = brandMode !== "logo" || !logoUrl;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 28, height: 64, padding: "0 20px", borderBottom: "1px solid #eef1f4", background: "#fff" }}>
      <a href={hrefOf("top")} style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", flexShrink: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {showLogo && <img src={logoUrl!} alt="" style={{ height: 36, maxWidth: 180, objectFit: "contain" }} />}
        {showText && <span style={{ fontSize: 20, fontWeight: 900, color: theme.dark || "#111827", letterSpacing: "-0.5px", whiteSpace: "nowrap" }}>{officeName}</span>}
      </a>
      <nav style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0, overflowX: "auto" }} className="no-scrollbar">
        {items.map((it) => {
          const on = it.id === "network";
          return (
            <a key={it.id} href={hrefOf(it.id)}
              style={{ position: "relative", display: "inline-flex", alignItems: "center", height: 64, padding: "0 12px", fontSize: 16, fontWeight: on ? 900 : 700, color: on ? theme.primary : "#374151", textDecoration: "none", whiteSpace: "nowrap" }}>
              {it.label}
              {on && <span style={{ position: "absolute", left: 10, right: 10, bottom: 0, height: 3, borderRadius: "3px 3px 0 0", background: theme.primary }} />}
            </a>
          );
        })}
      </nav>
      <a href={hrefOf("intake")}
        style={{ marginLeft: "auto", flexShrink: 0, padding: "9px 18px", borderRadius: 999, background: theme.primary, color: "#fff", fontSize: 14.5, fontWeight: 800, textDecoration: "none", whiteSpace: "nowrap" }}>
        물건 접수
      </a>
    </div>
  );
}
