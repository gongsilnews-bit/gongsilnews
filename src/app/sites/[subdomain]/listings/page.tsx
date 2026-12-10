import { loadSiteInfo } from "../siteInfo";
import SitePageShell from "../sections/SitePageShell";
import ListingsPage from "./ListingsPage";
import { siteMeta } from "../siteMeta";
import { isPhoneRequest } from "../phoneUA";

export async function generateMetadata({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  return siteMeta(subdomain, "추천물건");
}

/**
 * 추천물건 페이지 (2026-12-01 사장님: 메뉴를 누르면 원페이지 이동이 아니라 개별 페이지) — 지금 홈 디자인 그대로
 *  내 매물 전부 · 지역 · 종류 · 거래 · 테마 · 키워드로 거르기 · 정렬 · 카드형/목록형 · 지도로 보기 (참고 villa.bugisa.com/grid)
 */
export default async function SiteListingsPage({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const [s, phoneFirst] = await Promise.all([loadSiteInfo(subdomain, { withListings: true }), isPhoneRequest()]);
  return (
    <SitePageShell subdomain={subdomain} officeName={s.officeName} logoUrl={s.logoUrl} brandMode={s.brandMode} logoSize={s.logoSize} theme={s.theme}
      items={s.navItems} activeId="vacancy" legalName={s.legalName} callNumber={s.callNumber} hideFooterBadge={s.hideFooterBadge}
      footer={{ logoUrl: s.logoUrl, intro: s.intro, ceo: s.ceo, phone: s.phone, mobile: s.agentMobile, address: s.address, regNum: s.regNum, bizNum: s.bizNum, snsLinks: s.snsLinks, allowSns: s.allowSns, kinds: s.kinds, kakaoChat: s.kakaoChat }}
      intake={{ cfg: s.cfg, allowPhoto: s.allowIntakePhoto }}
      noTitle title="추천물건" desc={`${s.officeName}이 직접 받은 물건입니다. 궁금한 물건은 바로 문의해 주세요.`}>
      <ListingsPage subdomain={subdomain} officeName={s.officeName} logoUrl={s.logoUrl} theme={s.theme} listings={s.listings} phone={s.callNumber} phoneFirst={phoneFirst} />
    </SitePageShell>
  );
}
