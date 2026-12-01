"use client";

/**
 * 포털형 시안 머리줄 — 홈·추천물건 페이지가 같이 쓴다 (2026-12-01)
 *  ☎ 전화 · 상호(가운데) · [물건 접수] / 메뉴: 홈 · 추천공실 · 공실네트워크 · 기사·칼럼 · 물건 접수 · 문의하기 — 메뉴마다 각각의 페이지
 */

import React from "react";

export type PortalVariant = "residential" | "commercial";

export default function PortalHeader({ variant, base, officeName, logoUrl, phone, ink, accent, isPhone, active }: {
  variant: PortalVariant; base: string; officeName: string; logoUrl: string | null; phone: string;
  ink: string; accent: string; isPhone: boolean; active?: "home" | "listings" | "article" | "intake" | "contact";
}) {
  const biz = variant === "commercial";
  const q = `?style=${variant}`;
  const menu = [
    { id: "home", label: "홈", href: `${base}/portal${q}` },
    { id: "listings", label: "추천물건", href: `${base}/listings${q}` },
    { id: "network", label: "공실네트워크", href: isPhone ? `${base}/m/network` : `${base}/network` },
    { id: "article", label: "기사·칼럼", href: `${base}/news${q}` },
    { id: "intake", label: "물건 접수", href: `${base}/intake${q}` },
    { id: "contact", label: "Contact Us", href: `${base}/contact${q}` },
  ];
  return (
    <header style={{ background: "#fff", borderBottom: biz ? "2px solid #111" : "1px solid #eef1f4", position: "sticky", top: 0, zIndex: 50 }}>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 20px", height: isPhone ? 56 : 72, display: "flex", alignItems: "center", gap: 16 }}>
        {!isPhone && phone && <a href={`tel:${phone}`} style={{ fontSize: 14, fontWeight: 700, color: "#374151", textDecoration: "none" }}>☎ {phone}</a>}
        <a href={`${base}/portal${q}`} style={{ flex: 1, textAlign: isPhone ? "left" : "center", textDecoration: "none", fontSize: isPhone ? 18 : 24, fontWeight: 900, color: ink, letterSpacing: "-0.6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logoUrl ? <img src={logoUrl} alt={officeName} style={{ height: isPhone ? 30 : 40, verticalAlign: "middle" }} /> : officeName}
        </a>
        <a href={`${base}/intake${q}`} style={{ padding: "9px 16px", borderRadius: biz ? 4 : 999, background: accent, color: "#fff", fontSize: 14, fontWeight: 800, textDecoration: "none", whiteSpace: "nowrap" }}>물건 접수</a>
      </div>
      <nav className="pt-scroll" style={{ maxWidth: 1200, margin: "0 auto", display: "flex", justifyContent: isPhone ? "flex-start" : "center", gap: isPhone ? 4 : 40, padding: "0 12px", overflowX: "auto", borderTop: "1px solid #f1f3f5" }}>
        {menu.map((m) => {
          const on = m.id === active;
          return (
            <a key={m.id} href={m.href} style={{ position: "relative", padding: "13px 8px", fontSize: isPhone ? 15 : 16.5, fontWeight: on ? 900 : 800, color: on ? accent : "#1f2937", textDecoration: "none", whiteSpace: "nowrap" }}>
              {m.label}
              {on && <span style={{ position: "absolute", left: 8, right: 8, bottom: 0, height: 3, background: accent }} />}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
