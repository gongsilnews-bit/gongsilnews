import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getVacancyDetail, getAgencyInfo } from "@/app/actions/vacancy";
import MobileGongsilStandaloneDetail from "./MobileGongsilStandaloneDetail";
import NotFoundVacancy from "@/app/(map)/gongsil/detail/[id]/NotFoundVacancy";
import EndedVacancyNews from "@/components/EndedVacancyNews";
import { isEndedVacancy } from "@/app/sites/[subdomain]/gongsil/EndedVacancy";
import { getCleanAddrText, getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";
export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const res = await getVacancyDetail(id);
    if (res.success && res.data && isEndedVacancy(res.data) && String((res.data as any).owner_role || "").toUpperCase() !== "ADMIN") {
      // 거래가 끝난 매물 — 검색에 남기지 않는다 (2026-12-10 표시·광고)
      return { title: "거래가 끝난 매물 | 공실뉴스", robots: { index: false, follow: true } };
    }
    if (res.success && res.data) {
      const v = res.data;
      // 부동산노출 공실은 탭 제목·공유 미리보기에도 주소를 내지 않는다 (2026-12-19, 화면 가림과 같게)
      const addr = v.exposure_type === "부동산노출" ? "공실광고" : getCleanAddrText(v);
      const price = getPriceText(v);
      const title = `${addr} ${price} | 공실뉴스 모바일`;
      const description = `${v.property_type || "부동산"} · ${v.direction || "방향무관"} · 공급/전용 ${v.supply_m2 || 0}㎡/${v.exclusive_m2 || 0}㎡`;
      const images = res.photos && res.photos.length > 0 ? [res.photos[0].url] : [];

      return {
        title,
        description,
        openGraph: {
          title,
          description,
          images,
        },
      };
    }
  } catch (e) {
    console.error("Metadata generation failed:", e);
  }

  return {
    title: "공실 상세 정보 | 공실뉴스 모바일",
    description: "공실뉴스의 엄선된 공실 매물 상세 정보입니다.",
  };
}

export default async function MobileVacancyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let vacancy: any = null;
  let photos: any[] = [];
  let agencyInfo: any = null;

  try {
    const res = await getVacancyDetail(id);
    if (res.success && res.data) {
      vacancy = res.data;
      photos = res.photos || [];

      if (vacancy.owner_id) {
        const agencyRes = await getAgencyInfo(vacancy.owner_id);
        if (agencyRes.success) {
          agencyInfo = agencyRes.data;
        }
      }
    }
  } catch (err) {
    console.error("[MobileVacancyDetailPage] load error:", err);
  }

  if (!vacancy) {
    return <NotFoundVacancy />;
  }
  // 거래가 끝난 매물 — 내용 대신 안내 + 같은 부동산의 다른 매물 (2026-12-10 사장님: SNS·블로그 옛 링크)
  if (isEndedVacancy(vacancy) && String(vacancy.owner_role || "").toUpperCase() !== "ADMIN") {
    return <EndedVacancyNews vacancy={vacancy} mobile />;
  }

  return (
    <Suspense
      fallback={
        <div
          style={{
            maxWidth: 600,
            margin: "0 auto",
            height: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#fff",
            color: "#64748b",
            fontSize: 14,
          }}
        >
          공실 상세 정보를 불러오는 중입니다...
        </div>
      }
    >
      <MobileGongsilStandaloneDetail
        vacancy={vacancy}
        photos={photos}
        agencyInfo={agencyInfo}
      />
    </Suspense>
  );
}
