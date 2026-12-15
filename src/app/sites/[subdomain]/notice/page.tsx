import { notFound } from "next/navigation";
import { loadSiteInfo } from "../siteInfo";
import SitePageShell from "../sections/SitePageShell";
import { SiteNoticeList } from "../sections/SiteNoticeBody";
import { listSiteNotices } from "@/app/actions/siteNotices";
import { siteMeta } from "../siteMeta";

export async function generateMetadata({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  return siteMeta(subdomain, "공지사항");
}

// 공지사항 목록 (2026-12-15 사장님 회의) — 공실뉴스부동산(유료)만, 손님은 읽기만. PC·모바일 같은 주소
export default async function SiteNoticeListPage({ params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const s = await loadSiteInfo(subdomain);
  if (!s.pro) notFound();
  const notices = await listSiteNotices(s.ownerId);
  return (
    <SitePageShell subdomain={subdomain} officeName={s.officeName} logoUrl={s.logoUrl} brandMode={s.brandMode} logoSize={s.logoSize} theme={s.theme}
      items={s.navItems} activeId="notice" legalName={s.legalName} callNumber={s.callNumber} hideFooterBadge={s.hideFooterBadge}
      footer={{ logoUrl: s.logoUrl, intro: s.intro, ceo: s.ceo, phone: s.phone, mobile: s.agentMobile, address: s.address, regNum: s.regNum, bizNum: s.bizNum, snsLinks: s.snsLinks, allowSns: s.allowSns, kinds: s.kinds, kakaoChat: s.kakaoChat }}
      intake={{ cfg: s.cfg, allowPhoto: s.allowIntakePhoto }}
      title="공지사항" desc={`${s.officeName}의 새 소식과 안내입니다.`}>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "8px 16px 60px" }}>
        <SiteNoticeList subdomain={subdomain} theme={s.theme} notices={notices} />
      </div>
    </SitePageShell>
  );
}
