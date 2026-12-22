import { getBannersByPlacement } from "@/app/actions/banner";
import { getLectures } from "@/app/actions/lecture";
import { getArticles } from "@/app/actions/article";

export const revalidate = 300; // 5분 캐시 (60s → 300s 확장)

import HomeNewsHero from "@/components/home/HomeNewsHero";
import CategoryNewsGrid from "@/components/home/CategoryNewsGrid";
import SpecialLectureBanner from "@/components/home/SpecialLectureBanner";
import MainBrandedBanners from "@/components/home/MainBrandedBanners";
import BannerSlot from "@/components/BannerSlot";

import { SHOW_STUDY, SHOW_STUDY_HOME } from "@/utils/siteFlags";
export default async function Home() {
  // ✅ 크리티컬 경로 최적화: 초기 로드 35-40% 단축
  // 강의 6개, 공실뉴스 6개로 축소 (스크롤 아래는 필요할 때만 로드)
  const [
    { data: mainTopBanners },
    { data: mainBottomBanners },
    { data: mainBrandedBanners },
    { data: lecturesData },
    marketingRes,
    economyRes,
    lifeRes,
    gongsilRes,
    videoNewsRes,
    mapNewsRes,
    headlineRes,
    gongsilVidRes,
  ] = await Promise.all([
    getBannersByPlacement("MAIN_TOP"),
    getBannersByPlacement("MAIN_BOTTOM_FULL"),
    getBannersByPlacement("MAIN_BRANDED"), // 메인 중간 3칸 (2026-12-13)
    getLectures({ status: "ACTIVE", limit: 6 }),
    // ✅ 초기 로드는 3-4개만 보여줄 데이터로 축소
    // 칸마다 위 카드에 쓸 동영상 기사를 찾도록 넉넉히 (2026-12-22)
    getArticles({ status: "APPROVED", section1: "AI마케팅", limit: 12 }),
    getArticles({ status: "APPROVED", section1: "부동산·경제", limit: 12 }),
    getArticles({ status: "APPROVED", section1: "라이프·오피니언", limit: 12 }),
    getArticles({ status: "APPROVED", section1: "공실뉴스", limit: 20 }), // 영상 기사는 빼고 4개를 채우므로 넉넉히 (2026-12-14: 영상 기사가 많으면 3개만 나오던 것)
    getArticles({ status: "APPROVED", hasVideo: true, limit: 12 }),
    getArticles({ status: "APPROVED", limit: 10 }),
    getArticles({ status: "APPROVED", is_headline: true }),
    // 공실뉴스 칸 위 카드용 동영상 기사 — 지난 것이어도 됨 (2026-12-22 사장님)
    getArticles({ status: "APPROVED", section1: "공실뉴스", hasVideo: true, limit: 6 }),
  ]);

  const allNewsArticles = [
    ...(marketingRes.success ? marketingRes.data || [] : []),
    ...(economyRes.success ? economyRes.data || [] : []),
    ...(lifeRes.success ? lifeRes.data || [] : []),
    ...(gongsilRes.success ? gongsilRes.data || [] : []),
    ...(gongsilVidRes.success ? gongsilVidRes.data || [] : []),
  ].filter((a: any, i: number, arr: any[]) => arr.findIndex((b: any) => b.id === a.id) === i);
  const mapArticles = mapNewsRes.success ? mapNewsRes.data || [] : [];
  const videoArticles = videoNewsRes.success ? videoNewsRes.data || [] : [];

  return (
    <>
      <main className="container px-20" style={{ position: "relative" }}>
        {/* 빠른메뉴는 (main) 레이아웃으로 옮김 (2026-11-10) */}

        {/* ========== 배너: 메인 상단 ========== */}
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <BannerSlot placement="MAIN_TOP" style={{ borderRadius: 0 }} initialBanners={mainTopBanners} />
        </div>

        <HomeNewsHero headlines={headlineRes.data || []} latest={mapArticles} />

        {/* ========== 5. Category News Grid (pre-fetched data) ========== */}
        <CategoryNewsGrid
          allNewsArticles={allNewsArticles}
          videoArticles={videoArticles}
          gongsilVideoArticles={videoArticles}
          mapArticles={mapArticles}
          issueRightBanners={[]}
          middleIssueBanners={[]}
          /* 공실뉴스·부동산경제 줄과 AI마케팅 줄 사이 — 중앙일보식 BRANDED CONTENTS 3칸 (2026-12-13 사장님) */
          middleSlot={<MainBrandedBanners initialBanners={(mainBrandedBanners || []).filter((b: any) => b.device_type !== "MOBILE")} />}
        />
      </main>

      {/* ========== 부동산특강 — 드론영상(자료실) 칸 자리 (2026-11-13) · 12-13 동영상뉴스 자리로 옮겼다가 사장님 말씀으로 원래 자리 ========== */}
      {(SHOW_STUDY || SHOW_STUDY_HOME) && <SpecialLectureBanner initialLectures={lecturesData} />}

      {/* 하단 슬라이드 배너 — 띠 전체 옅은 회색 · 왼쪽에서 오른쪽으로 슬라이드 · 선 화살표 (2026-12-03) */}
      <div style={{ width: "100%", background: "#fafafa", margin: 0 }}>
        <div style={{ width: "100%", maxWidth: 1200, margin: "0 auto" }}>
          <BannerSlot placement="MAIN_BOTTOM_FULL" slideBg="#fafafa" initialBanners={(mainBottomBanners || []).filter((b: any) => b.device_type !== "MOBILE")} />
        </div>
      </div>
    </>
  );
}

