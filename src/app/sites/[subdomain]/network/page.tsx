import { Suspense } from "react";
import { siteAgencyCard } from "../siteAgencyCard";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import { getVacanciesByOwnerId, getNetworkVacancies } from "@/app/actions/vacancy";
import { getSiteArticles } from "@/app/actions/siteArticles"; // 내 기사 + 가져온 공실뉴스 기사 (2026-12-10)
import { isPermissionAlive, canUseHomepage } from "@/utils/planCheck";
import GongsilClient from "@/app/(map)/gongsil/GongsilClient";
import NetworkSiteHeader from "./NetworkSiteHeader";
import { pickTheme, siteCallNumber, siteNavItems, hasSiteNotice, siteKakaoKey } from "../theme";
import { officeStart } from "../officeStart";

/**
 * 중개사 홈페이지 공실네트워크 페이지 — PC (2026-12-01 사장님: [공실네트워크]를 누르면 공실열람 같은 지도 페이지로)
 * 계획서 docs/2026-12-01_realtor_homepage_renewal_plan.md 5 — 공실열람 화면에 "홈페이지 모드"(site)만 준다
 */

export const revalidate = 60;

interface PageProps {
  params: Promise<{ subdomain: string }>;
}

const officeNameOf = (d: any) => d?.settings?.site_title || d?.companyProfile?.name || d?.companyProfile?.company_name || d?.member?.name || "부동산";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { subdomain } = await params;
  const res = await getHomepageSettingsBySubdomain(subdomain);
  return { title: `공실네트워크 | ${res.success ? officeNameOf(res.data) : "부동산"}` };
}

export default async function SubdomainNetworkPage({ params }: PageProps) {
  const { subdomain } = await params;
  const res = await getHomepageSettingsBySubdomain(subdomain);
  if (!res.success || !res.data) notFound();
  const d: any = res.data;
  const ownerId = String(d.member.id);
  const cfg = d.settings?.intake || {};
  const pro = canUseHomepage(d.member, d.member?.can_homepage);
  const allowLogo = pro && isPermissionAlive(d.member, d.member?.can_site_logo);
  const theme = pickTheme(pro ? cfg.theme_color : undefined);
  const officeName = officeNameOf(d);

  // 지도 처음 자리 = 사무소 주소 (카카오 주소 검색), 안 되면 내 매물 가운데
  const address = [d.companyProfile?.address].filter(Boolean).join(" ");
  const start = await officeStart(address);

  // 메뉴는 홈과 같은 기준 — 내용이 없는 칸은 빼기
  const [vacRes, artRes, netRes] = await Promise.all([
    getVacanciesByOwnerId(ownerId, { includeHomepageOnly: true }),
    getSiteArticles(ownerId),
    getNetworkVacancies(ownerId, 1),
  ]);
  const mineXY = ((vacRes.success ? (vacRes.data as any[]) : []) || []).filter((v: any) => Number(v.lat) && Number(v.lng));
  const center = start || (mineXY.length ? { lat: mineXY.reduce((s: number, v: any) => s + Number(v.lat), 0) / mineXY.length, lng: mineXY.reduce((s: number, v: any) => s + Number(v.lng), 0) / mineXY.length } : null);
  const items = siteNavItems(cfg, {
    vacancy: !!(vacRes.success && (vacRes.data as any[])?.length),
    network: !!(netRes.success && (netRes.data as any[])?.length) || cfg.network_auction !== false, // 가져온 물건 또는 경매·공매 (2026-12-10)
    article: !!(artRes.success && (artRes.data as any[])?.some((a: any) => a.status === "APPROVED")),
    notice: hasSiteNotice(cfg, pro),
  });

  return (
    <Suspense fallback={<div style={{ padding: 50, textAlign: "center" }}>지도를 불러오는 중…</div>}>
      <GongsilClient
        initialVacancies={[]}
        site={{
          ownerId,
          accent: theme.primary,
          contact: { name: officeName, phone: siteCallNumber(d), ...siteAgencyCard(d) },
          start: center,
          title: `공실네트워크 | ${officeName}`,
          kindsOff: Array.isArray(cfg.network_kinds_off) ? cfg.network_kinds_off : [],
          kakaoKey: siteKakaoKey(cfg),
          auctionOn: cfg.network_auction !== false,
          subdomain,
          commonIntro: cfg.common_intro || "",
          header: (
            <NetworkSiteHeader
              subdomain={subdomain}
              officeName={officeName}
              logoUrl={allowLogo ? d.settings?.logo_url : null}
              brandMode={cfg.brand_mode || "both"}
              logoSize={cfg.logo_size || "medium"}
              themeName={pro ? cfg.theme_color : undefined}
              items={items}
              phone={siteCallNumber(d)}
            />
          ),
        }}
      />
    </Suspense>
  );
}
