import { Suspense } from "react";
import { siteAgencyCard } from "@/app/sites/[subdomain]/siteAgencyCard";
import { getVacancyDetail, getAgencyInfo, isNetworkVacancy } from "@/app/actions/vacancy";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import GongsilStandaloneDetail from "@/app/(map)/gongsil/detail/[id]/GongsilStandaloneDetail";
import NotFoundVacancy from "@/app/(map)/gongsil/detail/[id]/NotFoundVacancy";
import { getCleanAddrText, getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";
import { pickTheme, siteCallNumber } from "../../../theme";
import ViewRequestGate from "../../../sections/ViewRequestGate";
import { siteVacancyIntro } from "@/utils/vacancyIntro";
import EndedVacancy, { isEndedVacancy } from "../../EndedVacancy";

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
      // 거래가 끝난 물건 — 내용 없이 안내만, 검색엔진에도 올리지 않는다 (2026-12-03)
      if (isEndedVacancy(v)) return { title: "거래가 끝난 물건입니다", robots: { index: false, follow: true } };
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
  // 거래가 끝난 물건 — 블로그·SNS의 옛 링크로 온 손님에게 "거래가 끝난 물건입니다" + 이 홈페이지의 비슷한 물건 (2026-12-03 회의)
  //  관리자 경매·공매는 빼고, 내 물건·네트워크 물건 모두
  if (vacancy && siteOwnerId && isEndedVacancy(vacancy) && String(vacancy.owner_role || "").toUpperCase() !== "ADMIN") {
    return <EndedVacancy subdomain={subdomain} vacancy={vacancy} />;
  }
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

  // 상세설명 자리 — 주인이 쓴 소개글 · 내 매물은 원래 설명 · 다른 부동산 매물은 기본 소개글(그쪽 상호·연락처가 새지 않게, 2026-12-02)
  {
    const sd: any = (siteRes as any).data || {};
    const office = sd.settings?.site_title || sd.companyProfile?.name || sd.companyProfile?.company_name || sd.member?.name || "부동산";
    vacancy.description = siteVacancyIntro(sd.settings?.intake?.common_intro, vacancy, mine, office);
  }

  // 다른 부동산·일반인 매물이면 등록자(상호·대표·연락처)와 의뢰인 정보를 화면으로 보내지 않는다 — 보이지 않는 데이터로도 새지 않게 (2026-12-02)
  if (!mine) {
    vacancy.members = null;
    for (const k of ["client_name", "client_phone", "landlord_name", "landlord_phone", "realtor_commission", "commission_type", "commission_amount", "commission_etc"]) (vacancy as any)[k] = null;
  }
  let agencyInfo: any = null;
  if (mine && vacancy.owner_id && vacancy.owner_role === "REALTOR") {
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
        siteContact={{ name: officeName, phone: siteCallNumber(siteRes.data), ownerId: siteOwnerId, ...siteAgencyCard(siteRes.data) }} // 등록자정보 탭 빼고 연락은 홈페이지 주인에게 (2026-12-01)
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
