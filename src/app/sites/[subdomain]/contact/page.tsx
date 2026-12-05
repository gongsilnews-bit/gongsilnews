import { loadSiteInfo } from "../siteInfo";
import SitePageShell from "../sections/SitePageShell";
import OfficeMap from "../sections/OfficeMap";
import { heroSlides, siteKakaoKey } from "../theme";
import { siteMeta } from "../siteMeta";

export async function generateMetadata({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  return siteMeta(subdomain, "회사소개");
}

// 오시는 길 페이지 (2026-12-01 사장님: 메뉴 "문의하기" 대신 "오시는 길") — 사무소 지도 · 주소 · 전화 · 길찾기
export default async function SiteContactPage({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const s = await loadSiteInfo(subdomain, { withListings: true });
  return (
    <SitePageShell subdomain={subdomain} officeName={s.officeName} logoUrl={s.logoUrl} brandMode={s.brandMode} logoSize={s.logoSize} theme={s.theme}
      items={s.navItems} activeId="contact" legalName={s.legalName} callNumber={s.callNumber} hideFooterBadge={s.hideFooterBadge}
      footer={{ logoUrl: s.logoUrl, intro: s.intro, ceo: s.ceo, phone: s.phone, mobile: s.agentMobile, address: s.address, regNum: s.regNum, bizNum: s.bizNum, snsLinks: s.snsLinks, allowSns: s.allowSns, kinds: s.kinds, kakaoChat: s.kakaoChat }}
      intake={{ cfg: s.cfg, allowPhoto: s.allowIntakePhoto }}
      title="회사소개">
      <OfficeMap theme={s.theme} officeName={s.officeName} address={s.address} phone={s.phone || s.callNumber} mobile={s.agentMobile} ceo={s.ceo} regNum={s.regNum} intro={s.intro} snsLinks={s.allowSns ? s.snsLinks : null} about={s.cfg} kakaoKey={siteKakaoKey(s.cfg)}
        image={heroSlides(s.cfg, 1)[0]?.image || s.listings.find((v: any) => v.images?.[0])?.images?.[0] || null} />
    </SitePageShell>
  );
}
