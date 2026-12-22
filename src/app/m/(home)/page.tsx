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
    gongsilVidRes,
  ] = await Promise.all([
    getArticles({ status: "APPROVED", is_headline: true, limit: 8 }),
    getArticles({ status: "APPROVED", section1: "공실뉴스", limit: 30 }),
    getArticles({ status: "APPROVED", section1: "부동산·경제", limit: 12 }),
    getArticles({ status: "APPROVED", section1: "AI마케팅", limit: 12 }),
    getArticles({ status: "APPROVED", section1: "라이프·오피니언", limit: 12 }),
    getLectures({ status: "ACTIVE" }),
    getBoardPosts("drone"),
    getAuctionCount(),
    getArticles({ status: "APPROVED", hasVideo: true, limit: 12 }),
    getBannersByPlacement("MAIN_BOTTOM_FULL"),
    // 공실뉴스 칸 위 카드용 동영상 기사 — 지난 것이어도 됨 (2026-12-22 사장님)
    getArticles({ status: "APPROVED", section1: "공실뉴스", hasVideo: true, limit: 6 }),
  ]);

  const headlineArticles = headlineRes.success ? (headlineRes.data || []) : [];
  const gongsilArticles = [
    ...(gongsilRes.success ? (gongsilRes.data || []) : []),
    ...(gongsilVidRes.success ? (gongsilVidRes.data || []) : []),
  ].filter((a: any, i: number, arr: any[]) => arr.findIndex((b: any) => b.id === a.id) === i);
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
