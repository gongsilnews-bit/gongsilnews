import { Suspense } from "react";
import { getVacancyDetail, getAgencyInfo, isNetworkVacancy } from "@/app/actions/vacancy";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import GongsilStandaloneDetail from "@/app/(map)/gongsil/detail/[id]/GongsilStandaloneDetail";
import NotFoundVacancy from "@/app/(map)/gongsil/detail/[id]/NotFoundVacancy";
import { getCleanAddrText, getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";
import { pickTheme, siteCallNumber } from "../../../theme";
import ViewRequestGate from "../../../sections/ViewRequestGate";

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
      const description = `${v.property_type || "부동산"} · ${v.direction || "방향무관"} · 공급/전용 ${v.supply_m2 || 0}㎡/${v.exclusive_m2 || 0}㎡`;
      const images = res.photos && res.photos.length > 0 ? [res.photos[0].url] : [];
      return { title, description, openGraph: { title, description, images }, robots };
    }
  } catch (e) {
    console.error("Metadata generation failed:", e);
  }
  return { title: "공실 상세 정보" };
}

/**
 * 중개사 서브도메인에서 여는 공실 상세 — 기사에 붙는 [추천 공실] 팝업과 같은 화면.
 *
 * 화면을 새로 만들지 않고 포털이 쓰는 GongsilStandaloneDetail 을 그대로 띄운다.
 * 연락처 보기·허위매물 신고·등록자정보처럼 이미 다듬어 둔 것들이 전부 딸려오고,
 * 포털에서 고치면 중개사 홈페이지도 같이 고쳐진다.
 *
 * 다른 점은 주소뿐이다. 주소창에 gongsilnews.com 이 아니라 중개사 자기 도메인이
 * 남는다 — 방문자 눈에는 그 부동산이 가진 매물 페이지다.
 */
export default async function SubdomainGongsilDetailPage({ params }: PageProps) {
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

  // 부동산에게만 보이는 매물(중개업소 공개) — 손님용 홈페이지에서는 내용 없이 공실번호와 [물건열람신청]만 (2026-12-02 사장님)
  if (String(vacancy.exposure_type || "").replace(/\s/g, "") === "부동산노출" && vacancy.trade_type !== "경매" && vacancy.trade_type !== "공매") {
    const cfgT = (siteRes as any).data?.settings?.intake?.theme_color;
    return (
      <div style={{ minHeight: "100vh", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <ViewRequestGate subdomain={subdomain} vacancyNo={vacancy.vacancy_no} accent={pickTheme(cfgT).primary} phone={siteCallNumber((siteRes as any).data)} />
      </div>
    );
  }

  let agencyInfo: any = null;
  if (vacancy.owner_id && vacancy.owner_role === "REALTOR") {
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
        <div style={{ width: "100vw", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", color: "#64748b" }}>
          공실 상세 정보를 불러오는 중입니다...
        </div>
      }
    >
      <GongsilStandaloneDetail
        siteContact={{ name: officeName, phone: siteCallNumber(siteRes.data) }} // 등록자정보 탭 빼고 연락은 홈페이지 주인에게 (2026-12-01)
        initialVacancy={vacancy}
        photos={(res as any)?.photos || []}
        flyer={(res as any)?.flyer || null}
        agencyInfo={agencyInfo}
        hideFalseListingReport
        hidePrint
        hideWishlist
        shareUrl={shareUrl}
        shareSiteName={officeName}
        accentColor={pickTheme(siteRes.data?.settings?.intake?.theme_color).primary}
      />
    </Suspense>
  );
}
