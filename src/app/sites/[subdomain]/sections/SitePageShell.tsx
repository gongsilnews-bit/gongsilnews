"use client";

/**
 * 메뉴별 개별 페이지 틀 — 지금 홈과 같은 머리줄 · 바닥줄 · 폰 떠 있는 단추 (2026-12-01 사장님: "원페이지에서 이동이 아니라 개별적인 페이지")
 *  추천공실 /listings · 기사·칼럼 /news · 물건 접수 /intake · 문의하기 /contact (공실네트워크 /network 는 지도 페이지)
 *  메뉴를 누르면 그 페이지로, [홈]·로고는 홈으로
 */

import React, { useSyncExternalStore } from "react";
import SiteHeader, { type NavItem } from "./SiteHeader";
import MobileQuickActions from "./MobileQuickActions";
import SiteQuickMenu from "./SiteQuickMenu";
import IntakeModalHost from "./IntakeModalHost";
import SiteFooter, { type FooterInfo } from "./SiteFooter";
import type { Theme } from "../theme";

const noop = () => () => {};

/** 메뉴 id → 페이지 주소 (홈·개별 페이지가 같이 쓴다) */
export const PAGE_OF: Record<string, string> = { top: "/", vacancy: "/listings", network: "/network", article: "/news", notice: "/notice", intake: "/intake", contact: "/contact" };

export function useSitesBase(subdomain: string) {
  return useSyncExternalStore(noop, () => (window.location.pathname.startsWith(`/sites/${subdomain}`) ? `/sites/${subdomain}` : ""), () => "");
}

export default function SitePageShell({ subdomain, officeName, logoUrl, brandMode, logoSize, theme, items, activeId, legalName, callNumber, hideFooterBadge, title, desc, children, noTitle, footer, intake }: {
  subdomain: string; officeName: string; logoUrl: string | null; brandMode: "text" | "logo" | "both"; logoSize: "small" | "medium" | "large";
  theme: Theme; items: NavItem[]; activeId: string; legalName: string; callNumber: string; hideFooterBadge: boolean;
  title: string; desc?: string; children: React.ReactNode;
  /** 바닥줄 정보 (메뉴·매물 링크는 여기서 채운다) */
  footer: Omit<FooterInfo, "menu" | "listingsHref" | "onAdmin" | "officeName" | "legalName" | "hideBadge">;
  /** PC 물건 접수 창에 쓰는 값 — 주면 접수 링크가 창으로 열린다 (2026-12-06 사장님). 접수 페이지 자체는 안 준다 */
  intake?: { cfg: any; allowPhoto: boolean };
  /** 제목 칸 없이 머리줄 바로 아래부터 (추천물건 — 2026-12-01 사장님: "틈을 없애야 함") */
  noTitle?: boolean;
}) {
  const base = useSitesBase(subdomain);
  const anchor = (id: string) => ({
    href: id === "network" ? `${base}${PAGE_OF.network}` : `${base}${PAGE_OF[id] || "/"}`,
    onClick: (ev: React.MouseEvent) => {
      // 폰에서 공실네트워크는 모바일 지도로
      if (id === "network" && window.innerWidth < 821) { ev.preventDefault(); window.location.assign(`${base}/m/network`); }
    },
  });

  return (
    <div id="top" style={{ background: "#fff", minHeight: "100vh", fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif" }}>
      {/* 메뉴 줄 스크롤 막대 숨김 — 홈 화면과 같게 */}
      <style>{`.gs-scroll-x::-webkit-scrollbar{display:none}`}</style>
      <SiteHeader phone={callNumber} search={{ subdomain, base }} officeName={officeName} logoUrl={logoUrl} brandMode={brandMode} logoSize={logoSize} theme={theme} items={items} activeId={activeId} anchor={anchor} />

      {/* 페이지 제목 — 홈 칸 제목과 같은 모양 */}
      {noTitle ? <h1 style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{title}</h1> : (
      <div style={{ background: "#f1f3f5", padding: "44px 16px 36px", textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 900, color: "#16202b", letterSpacing: "-0.8px" }}>{title}</h1>
        <div style={{ width: 44, height: 3, background: theme.primary, margin: "14px auto 0", borderRadius: 2 }} />
        {desc && <p style={{ margin: "14px auto 0", maxWidth: 560, fontSize: 15, color: "#6b7684", lineHeight: 1.6, wordBreak: "keep-all" }}>{desc}</p>}
      </div>
      )}

      <main>{children}</main>

      <SiteFooter theme={theme} info={{
        ...footer, officeName, legalName, hideBadge: hideFooterBadge,
        listingsHref: `${base}/listings`,
        menu: items.map((n) => ({ label: n.label, href: anchor(n.id).href })),
        onAdmin: (ev) => {
          ev.preventDefault();
          const isPhone = window.innerWidth <= 768;
          const origin = window.location.hostname === "localhost" ? window.location.origin : "https://gongsilnews.com";
          window.open(`${origin}${isPhone ? "/m/admin/homepage" : "/realty_admin?menu=homepage"}`, "_blank", "noopener,noreferrer");
        },
      }} />

      <SiteQuickMenu theme={theme} nav={anchor} items={items} phone={callNumber} />
      {intake && items.some((n) => n.id === "intake") && <IntakeModalHost subdomain={subdomain} theme={theme} cfg={intake.cfg} phone={callNumber} allowPhoto={intake.allowPhoto} />}
      <MobileQuickActions theme={theme} phone={callNumber} anchor={anchor} nav={anchor} smsNumber={footer.mobile || callNumber} kakaoUrl={footer.kakaoChat} officeName={officeName} showIntake={items.some((n) => n.id === "intake")} />
    </div>
  );
}
