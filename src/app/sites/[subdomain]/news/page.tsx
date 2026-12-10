import { loadSiteInfo } from "../siteInfo";
import SitePageShell from "../sections/SitePageShell";
import SiteNewsBody from "../sections/SiteNewsBody";
import { siteMeta } from "../siteMeta";

export async function generateMetadata({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  return siteMeta(subdomain, "기사·칼럼");
}

// 기사·칼럼 페이지 (2026-12-01 사장님: 개별 페이지) — 지금 홈 디자인 그대로. 상세는 /news/[article_id]
export default async function SiteNewsListPage({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const s = await loadSiteInfo(subdomain, { withArticles: true });
  return (
    <SitePageShell subdomain={subdomain} officeName={s.officeName} logoUrl={s.logoUrl} brandMode={s.brandMode} logoSize={s.logoSize} theme={s.theme}
      items={s.navItems} activeId="article" legalName={s.legalName} callNumber={s.callNumber} hideFooterBadge={s.hideFooterBadge}
      footer={{ logoUrl: s.logoUrl, intro: s.intro, ceo: s.ceo, phone: s.phone, mobile: s.agentMobile, address: s.address, regNum: s.regNum, bizNum: s.bizNum, snsLinks: s.snsLinks, allowSns: s.allowSns, kinds: s.kinds, kakaoChat: s.kakaoChat }}
      intake={{ cfg: s.cfg, allowPhoto: s.allowIntakePhoto }}
      title="기사 · 칼럼" desc={`${s.officeName}이 전하는 부동산 소식입니다.`}>
      <SiteNewsBody subdomain={subdomain} officeName={s.officeName} theme={s.theme} articles={s.articles} />
    </SitePageShell>
  );
}
