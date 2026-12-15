import { notFound } from "next/navigation";
import { loadSiteInfo } from "../../siteInfo";
import SitePageShell from "../../sections/SitePageShell";
import { SiteNoticeView } from "../../sections/SiteNoticeBody";
import { getSiteNotice } from "@/app/actions/siteNotices";
import { siteMeta } from "../../siteMeta";

type P = { params: Promise<{ subdomain: string; no: string }> };

export async function generateMetadata({ params }: P) {
  const { subdomain } = await params;
  return siteMeta(subdomain, "공지사항");
}

// 공지 글 보기 (2026-12-15) — /notice/번호. 카톡으로 공유해도 바로 열린다
export default async function SiteNoticePage({ params }: P) {
  const { subdomain, no } = await params;
  const n = Number(no);
  if (!Number.isInteger(n) || n <= 0) notFound();
  const s = await loadSiteInfo(subdomain);
  if (!s.pro) notFound();
  const notice = await getSiteNotice(s.ownerId, n);
  if (!notice) notFound();
  return (
    <SitePageShell subdomain={subdomain} officeName={s.officeName} logoUrl={s.logoUrl} brandMode={s.brandMode} logoSize={s.logoSize} theme={s.theme}
      items={s.navItems} activeId="notice" legalName={s.legalName} callNumber={s.callNumber} hideFooterBadge={s.hideFooterBadge}
      footer={{ logoUrl: s.logoUrl, intro: s.intro, ceo: s.ceo, phone: s.phone, mobile: s.agentMobile, address: s.address, regNum: s.regNum, bizNum: s.bizNum, snsLinks: s.snsLinks, allowSns: s.allowSns, kinds: s.kinds, kakaoChat: s.kakaoChat }}
      intake={{ cfg: s.cfg, allowPhoto: s.allowIntakePhoto }}
      title="공지사항" noTitle>
      <div style={{ padding: "28px 16px 60px" }}>
        <SiteNoticeView subdomain={subdomain} theme={s.theme} notice={notice} />
      </div>
    </SitePageShell>
  );
}
