import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import { getVacanciesByOwnerId, getNetworkVacancies } from "@/app/actions/vacancy";
import { getSiteArticles } from "@/app/actions/siteArticles"; // 내 기사 + 가져온 공실뉴스 기사 (2026-12-10)
import { canUseHomepage } from "@/utils/planCheck";
import { pickTheme, siteCallNumber } from "../theme";
import PortalHome from "./PortalHome";
import { isPhoneRequest } from "../phoneUA";

/**
 * 포털형 홈페이지 시안 (2026-12-01 사장님: "그렇게 해서 일단 시안 만들어줘")
 *  /portal?style=residential(주거형) | commercial(상업형) — 지금 홈페이지는 그대로, 시안은 이 주소에서만
 *  계획서 docs/2026-12-01_realtor_homepage_renewal_plan.md 11 · 검색엔진에 올리지 않는다
 */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function PortalPreviewPage({ params, searchParams }: { params: Promise<{ subdomain: string }>; searchParams: Promise<{ style?: string }> }) {
  const { subdomain } = await params;
  const { style } = await searchParams;
  const res = await getHomepageSettingsBySubdomain(subdomain);
  if (!res.success || !res.data) notFound();
  const d: any = res.data;
  const ownerId = String(d.member.id);
  const cfg = d.settings?.intake || {};
  const pro = canUseHomepage(d.member, d.member?.can_homepage);
  const theme = pickTheme(pro ? cfg.theme_color : undefined);
  const officeName = d.settings?.site_title || d.companyProfile?.name || d.companyProfile?.company_name || d.member?.name || "부동산";

  const [vacRes, artRes, netRes] = await Promise.all([
    getVacanciesByOwnerId(ownerId, { includeHomepageOnly: true }),
    getSiteArticles(ownerId),
    getNetworkVacancies(ownerId),
  ]);
  const mine = vacRes.success && vacRes.data ? (vacRes.data as any[]).slice(0, 80) : [];
  const network = netRes.success ? (netRes.data as any[]) : [];
  const articles = artRes.success && artRes.data ? (artRes.data as any[]).filter((a) => a.status === "APPROVED").slice(0, 12) : [];

  return (
    <PortalHome
      phoneFirst={await isPhoneRequest()}
      subdomain={subdomain}
      variant={style === "commercial" ? "commercial" : "residential"}
      officeName={officeName}
      logoUrl={pro ? d.settings?.logo_url || null : null}
      theme={theme}
      cfg={cfg}
      phone={siteCallNumber(d)}
      address={[d.companyProfile?.address, d.companyProfile?.address_detail].filter(Boolean).join(" ")}
      regNum={d.companyProfile?.reg_num || ""}
      ceo={d.companyProfile?.ceo_name || ""}
      mine={mine}
      network={network}
      articles={articles}
    />
  );
}
