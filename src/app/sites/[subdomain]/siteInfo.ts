import { notFound } from "next/navigation";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import { canUseHomepage, isPermissionAlive } from "@/utils/planCheck";
import { clampIntro, hasSiteNotice, pickTheme, siteCallNumber, siteNavItems } from "./theme";
import { getVacanciesByOwnerId, getNetworkVacancies } from "@/app/actions/vacancy";
import { getSiteArticles } from "@/app/actions/siteArticles"; // 내 기사 + 가져온 공실뉴스 기사 (2026-12-10)

/** 메뉴별 개별 페이지(추천공실·기사·칼럼·물건 접수·문의하기)가 같이 쓰는 그 부동산 정보 (2026-12-01) — 홈(SiteClient)과 같은 규칙 */
export async function loadSiteInfo(subdomain: string, opts?: { withListings?: boolean; withArticles?: boolean; /** 메뉴 계산 없이 (넓은 상세 팝업 — 기사·공실네트워크를 다시 받지 않는다) */ light?: boolean }) {
  const res = await getHomepageSettingsBySubdomain(subdomain);
  if (!res.success || !res.data) notFound();
  const d: any = res.data;
  const settings = d.settings || {};
  const cfg = settings.intake || {};
  const member = d.member || {};
  const cp = d.companyProfile || {};
  const pro = canUseHomepage(member, member?.can_homepage);
  const officeName = settings.site_title || cp.name || cp.company_name || member.name || "부동산";
  const phone = settings.contact_phone || cp.phone || member.phone || "";
  const agentMobile = cfg.contact_mobile != null ? cfg.contact_mobile : cp.cell || member.phone || "";
  const ownerId = String(member.id);
  // 메뉴는 홈과 같은 기준 — 켜져 있고 내용이 있는 칸만
  const [vacRes, artRes, netRes] = await Promise.all([
    getVacanciesByOwnerId(ownerId, { includeHomepageOnly: true }),
    // 넓은 상세 팝업은 메뉴가 필요 없다 — 기사 전부·공실네트워크 매물(최대 500건)을 매번 다시 받느라 상세가 늦게 떴다 (2026-12-02)
    opts?.light ? Promise.resolve({ success: true, data: [] as any[] }) : getSiteArticles(ownerId),
    opts?.light ? Promise.resolve({ success: true, data: [] as any[] }) : getNetworkVacancies(ownerId, 1),
  ]);
  const listings = vacRes.success && vacRes.data ? (vacRes.data as any[]) : [];
  const articles = artRes.success && artRes.data ? (artRes.data as any[]).filter((a: any) => a.status === "APPROVED") : [];
  const navItems = siteNavItems(cfg, { vacancy: listings.length > 0, network: !!(netRes.success && (netRes.data as any[]).length) || cfg.network_auction !== false /* 가져온 물건 또는 경매·공매 (2026-12-10) */, article: articles.length > 0, notice: hasSiteNotice(cfg, pro) });
  return {
    d,
    ownerId,
    pro,
    navItems,
    listings: opts?.withListings ? listings : [],
    articles: opts?.withArticles ? articles : [],
    brandMode: (cfg.brand_mode || "both") as "text" | "logo" | "both",
    logoSize: (cfg.logo_size || "medium") as "small" | "medium" | "large",
    hideFooterBadge: pro && isPermissionAlive(member, member?.can_hide_footer_badge),
    cfg,
    theme: pickTheme(pro ? cfg.theme_color : undefined),
    officeName,
    logoUrl: pro && isPermissionAlive(member, member?.can_site_logo) ? settings.logo_url || null : null,
    callNumber: siteCallNumber(d),
    phone,
    agentMobile,
    representative: cp.ceo_name ? `대표 공인중개사 ${cp.ceo_name}` : "",
    ceo: cp.ceo_name || "",
    intro: clampIntro(settings.company_intro || cp.intro),
    address: [cp.address, cp.address_detail].filter(Boolean).join(" "),
    regNum: cp.reg_num || "",
    bizNum: cp.biz_num || "",
    kinds: [...new Set(listings.map((v: any) => String(v.sub_category || "").trim() || String(v.property_type || "").split("·")[0].trim()).filter(Boolean))] as string[],
    legalName: cp.name || cp.company_name || officeName,
    snsLinks: member.sns_links,
    allowSns: isPermissionAlive(member, member?.can_sns_links),
    allowIntakePhoto: isPermissionAlive(member, member?.can_intake_photo),
    kakaoChat: String(cfg.kakao_chat_url || "").trim(),
  };
}
export type SiteInfo = Awaited<ReturnType<typeof loadSiteInfo>>;
