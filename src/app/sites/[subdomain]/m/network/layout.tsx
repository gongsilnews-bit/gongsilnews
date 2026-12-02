import { notFound } from "next/navigation";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import { canUseHomepage } from "@/utils/planCheck";
import { NetworkSiteProvider } from "@/app/m/network/_lib/site";
import type { Metadata } from "next";
import { pickTheme, siteCallNumber, siteKakaoKey } from "../../theme";
import { officeStart } from "../../officeStart";
import { loadSiteInfo } from "../../siteInfo";
import { getNetworkVacancies } from "@/app/actions/vacancy";
import { groupOfVacancy } from "@/app/(map)/gongsil/gongsilHelpers";

/**
 * 중개사 홈페이지 모바일 공실네트워크 (2026-12-01 사장님: "모바일도 만들어줘야지 · 우리 모바일 같이")
 *  /m/network(종류 칸) · /m/network/map(지도) · /m/network/list(목록) — 공실뉴스 모바일 화면 그대로에 홈페이지 값만 넣는다
 *  계획서 docs/2026-12-01_realtor_homepage_renewal_plan.md 5
 */
export async function generateMetadata({ params }: { params: Promise<{ subdomain: string }> }): Promise<Metadata> {
  const { subdomain } = await params;
  const res = await getHomepageSettingsBySubdomain(subdomain);
  const d: any = res.data;
  const name = d?.settings?.site_title || d?.companyProfile?.name || d?.companyProfile?.company_name || d?.member?.name || "부동산";
  return { title: `공실네트워크 | ${name}` };
}

export default async function SiteNetworkLayout({ children, params }: { children: React.ReactNode; params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const res = await getHomepageSettingsBySubdomain(subdomain);
  if (!res.success || !res.data) notFound();
  const d: any = res.data;
  const cfg = d.settings?.intake || {};
  const pro = canUseHomepage(d.member, d.member?.can_homepage);
  const info = await loadSiteInfo(subdomain).catch(() => null);
  // 바로 열 종류 — 공실네트워크 매물이 가장 많은 종류 (숨긴 종류는 이미 빠져 있다), 없으면 아파트 (2026-12-02 사장님: 종류 고르는 화면 없이 바로 지도)
  const net = await getNetworkVacancies(String(d.member.id), 500).catch(() => ({ success: false, data: [] as any[] }));
  const cnt = new Map<string, number>();
  ((net as any).data || []).forEach((v: any) => { const g = groupOfVacancy(v)?.group.id; if (g) cnt.set(g, (cnt.get(g) || 0) + 1); });
  const topG = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "apt";
  const startCat = topG === "apt" ? "apart" : topG;
  const officeName = d.settings?.site_title || d.companyProfile?.name || d.companyProfile?.company_name || d.member?.name || "부동산";
  return (
    <NetworkSiteProvider
      site={{
        subdomain,
        ownerId: String(d.member.id),
        officeName,
        accent: pickTheme(pro ? cfg.theme_color : undefined).primary,
        phone: siteCallNumber(d),
        start: await officeStart(String(d.companyProfile?.address || "")),
        kindsOff: Array.isArray(cfg.network_kinds_off) ? cfg.network_kinds_off : [],
        kakaoKey: siteKakaoKey(cfg),
        startCat,
        auctionOn: cfg.network_auction !== false,
        header: info ? { logoUrl: info.logoUrl, brandMode: info.brandMode, logoSize: info.logoSize, theme: info.theme, items: info.navItems, smsNumber: info.agentMobile || info.callNumber } : undefined,
      }}
    >
      {children}
    </NetworkSiteProvider>
  );
}
