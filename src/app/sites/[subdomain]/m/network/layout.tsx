import { notFound } from "next/navigation";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import { canUseHomepage } from "@/utils/planCheck";
import { NetworkSiteProvider } from "@/app/m/network/_lib/site";
import { getSitePickedIds } from "@/app/actions/vacancy";
import type { Metadata } from "next";
import { pickTheme, siteCallNumber, siteKakaoKey } from "../../theme";
import { officeStart } from "../../officeStart";
import { loadSiteInfo } from "../../siteInfo";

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
        auctionOn: cfg.network_auction !== false,
        pickedIds: await getSitePickedIds(String(d.member.id)), // 가져온 네트워크 물건만 (2026-12-10)
        header: info ? { logoUrl: info.logoUrl, brandMode: info.brandMode, logoSize: info.logoSize, theme: info.theme, items: info.navItems, smsNumber: info.agentMobile || info.callNumber, kakaoUrl: info.kakaoChat } : undefined,
      }}
    >
      {children}
    </NetworkSiteProvider>
  );
}
