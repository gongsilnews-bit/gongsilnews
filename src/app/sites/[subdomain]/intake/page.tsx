import { loadSiteInfo } from "../siteInfo";
import SitePageShell from "../sections/SitePageShell";
import IntakeFormSection from "../sections/IntakeFormSection";
import { siteMeta } from "../siteMeta";

export async function generateMetadata({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  return siteMeta(subdomain, "물건 접수");
}

// 물건 접수 페이지 (2026-12-01 사장님: 개별 페이지) — 지금 홈의 접수 폼 그대로
export default async function SiteIntakePage({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const s = await loadSiteInfo(subdomain);
  return (
    <SitePageShell subdomain={subdomain} officeName={s.officeName} logoUrl={s.logoUrl} brandMode={s.brandMode} logoSize={s.logoSize} theme={s.theme}
      items={s.navItems} activeId="intake" legalName={s.legalName} callNumber={s.callNumber} hideFooterBadge={s.hideFooterBadge}
      footer={{ logoUrl: s.logoUrl, intro: s.intro, ceo: s.ceo, phone: s.phone, mobile: s.agentMobile, address: s.address, regNum: s.regNum, bizNum: s.bizNum, snsLinks: s.snsLinks, allowSns: s.allowSns, kinds: s.kinds, kakaoChat: s.kakaoChat }}
      title="물건 접수" desc="매매·임대로 내놓을 물건을 남겨 주시면 확인 후 바로 연락드립니다. 사진이 없어도 접수됩니다.">
      <IntakeFormSection subdomain={subdomain} theme={s.theme} cfg={s.cfg} phone={s.callNumber} allowPhoto={s.allowIntakePhoto} pageMode />
    </SitePageShell>
  );
}
