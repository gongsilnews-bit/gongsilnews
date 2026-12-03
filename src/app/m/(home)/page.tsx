import React from "react";
import { getVacanciesForMap, getAuctionCount } from "@/app/actions/vacancy";
import { getLectures } from "@/app/actions/lecture";
import { getArticles } from "@/app/actions/article";
import { getBoardPosts } from "@/app/actions/board";
import { getBannersByPlacement } from "@/app/actions/banner";
import MobileHomeClient from "../_components/home/MobileHomeClient";
import MobileFooter from "../_components/MobileFooter";

export const revalidate = 300;

export default async function MobileHomePage() {
  const [
    headlineRes,
    gongsilRes,
    realestateRes,
    marketingRes,
    lifeRes,
    lecturesRes,
    droneRes,
    auctionCount,
    videoRes,
    bottomBannerRes,
  ] = await Promise.all([
    getArticles({ status: "APPROVED", is_headline: true, limit: 8 }),
    getArticles({ status: "APPROVED", section1: "공실뉴스", limit: 30 }),
    getArticles({ status: "APPROVED", section1: "부동산·경제", limit: 6 }),
    getArticles({ status: "APPROVED", section1: "AI마케팅", limit: 6 }),
    getArticles({ status: "APPROVED", section1: "라이프·오피니언", limit: 6 }),
    getLectures({ status: "ACTIVE" }),
    getBoardPosts("drone"),
    getAuctionCount(),
    getArticles({ status: "APPROVED", hasVideo: true, limit: 12 }),
    getBannersByPlacement("MAIN_BOTTOM_FULL"),
  ]);

  const headlineArticles = headlineRes.success ? (headlineRes.data || []) : [];
  const gongsilArticles = gongsilRes.success ? (gongsilRes.data || []) : [];
  const realestateArticles = realestateRes.success ? (realestateRes.data || []) : [];
  const marketingArticles = marketingRes.success ? (marketingRes.data || []) : [];
  const lifeArticles = lifeRes.success ? (lifeRes.data || []) : [];
  const lectures = lecturesRes.success ? (lecturesRes.data || []) : [];
  const dronePosts = droneRes.data?.slice(0, 8) || [];
  const videoArticles = videoRes.success ? (videoRes.data || []) : [];
  // 메인 최하단 롤링 중 [모바일 첫 화면에도 보이기] 체크한 것만
  const bottomBanners = (bottomBannerRes.data || []).filter((b: any) => b.device_type === "BOTH" || b.device_type === "MOBILE");

  return (
    <>
      <MobileHomeClient
        vacancies={[]}
        headlineArticles={headlineArticles}
        gongsilArticles={gongsilArticles}
        realestateArticles={realestateArticles}
        marketingArticles={marketingArticles}
        lifeArticles={lifeArticles}
        lectures={lectures.slice(0, 4)}
        dronePosts={dronePosts}
        auctionCount={auctionCount}
        videoArticles={videoArticles}
        bottomBanners={bottomBanners}
      />
      <div style={{ width: '100%', maxWidth: '448px', margin: '0 auto' }}>
        <MobileFooter />
      </div>
    </>
  );
}
