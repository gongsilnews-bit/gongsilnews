import { Suspense } from "react";
import { getVacancyDetail, getAgencyInfo, isNetworkVacancy } from "@/app/actions/vacancy";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import MobileGongsilStandaloneDetail from "@/app/m/gongsil/detail/[id]/MobileGongsilStandaloneDetail";
import NotFoundVacancy from "@/app/(map)/gongsil/detail/[id]/NotFoundVacancy";
import { getCleanAddrText, getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";
import { pickTheme, siteCallNumber } from "../../../../theme";

export const revalidate = 60;

interface PageProps {
  params: Promise<{ subdomain: string; id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id, subdomain } = await params;
  try {
    const [res, site] = await Promise.all([getVacancyDetail(id), getHomepageSettingsBySubdomain(subdomain)]);
    if (res.success && res.data) {
      const v = res.data;
      // 공실네트워크 매물(남의 매물)은 검색엔진에 올리지 않는다 — 같은 매물이 수백 홈페이지에 복제되면 모두 점수가 깎인다 (2026-12-01)
      const robots = site.success && v.owner_id !== site.data?.member?.id ? { index: false, follow: true } : undefined;
      const title = `${getCleanAddrText(v)} ${getPriceText(v)}`;
      return { title, robots };
    }
  } catch (e) {
    console.error("Metadata generation failed:", e);
  }
  return { title: "공실 상세 정보" };
}

/**
 * 폰에서 여는 공실 상세.
 *
 * 폰에는 팝업 창이 없다. 띄우면 그냥 새 탭이 되고, 620px 팝업용 화면은 폰에서
 * 좁다. 그래서 포털이 쓰는 모바일 상세를 같은 자리에 그대로 올린다.
 */
export default async function SubdomainMobileGongsilDetailPage({ params }: PageProps) {
  const { subdomain, id } = await params;

  const [siteRes, res] = await Promise.all([
    getHomepageSettingsBySubdomain(subdomain),
    getVacancyDetail(id).catch(() => null),
  ]);

  const vacancy = res && res.success ? res.data : null;

  // 남의 매물을 자기 주소로 띄우지 못하게 막는다 — 공실네트워크 매물만 예외 (2026-12-01)
  const siteOwnerId = siteRes.success ? String(siteRes.data?.member?.id || "") : "";
  const mine = !!vacancy && !!siteOwnerId && vacancy.owner_id === siteOwnerId;
  if (!mine && !(vacancy && (await isNetworkVacancy(vacancy, siteOwnerId)))) return <NotFoundVacancy />;

  let agencyInfo: any = null;
  if (vacancy.owner_id) {
    const agencyRes = await getAgencyInfo(vacancy.owner_id);
    if (agencyRes.success) agencyInfo = agencyRes.data;
  }

  // 퍼 나른 링크가 포털이 아니라 이 중개사에게 사람을 보내도록 공유 주소를 중개사 것으로 준다.
  // 로컬에서 누르든 어디서 누르든 공유는 실제 서비스 주소여야 하므로 여기서 직접 만든다.
  const officeName =
    siteRes.data?.settings?.site_title ||
    siteRes.data?.companyProfile?.name ||
    siteRes.data?.companyProfile?.company_name ||
    siteRes.data?.member?.name ||
    "부동산";
  const shareUrl = `https://${subdomain}.gongsilnews.com/gongsil/detail/${vacancy.id}`;

  return (
    <Suspense
      fallback={
        <div style={{ maxWidth: 600, margin: "0 auto", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", color: "#64748b", fontSize: 14 }}>
          공실 상세 정보를 불러오는 중입니다...
        </div>
      }
    >
      <MobileGongsilStandaloneDetail
        siteContact={{ name: officeName, phone: siteCallNumber(siteRes.data) }} // 등록자정보 탭 빼고 연락은 홈페이지 주인에게 (2026-12-01)
        vacancy={vacancy}
        photos={(res as any)?.photos || []}
        agencyInfo={agencyInfo}
        hideFalseListingReport
        copyOnlyShare
        shareUrl={shareUrl}
        shareSiteName={officeName}
        accentColor={pickTheme(siteRes.data?.settings?.intake?.theme_color).primary}
      />
    </Suspense>
  );
}
