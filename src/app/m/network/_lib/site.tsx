"use client";

/**
 * 중개사 홈페이지 모바일 공실네트워크 (2026-12-01 사장님: "모바일도 만들어줘야지 · 우리 모바일 같이")
 * 계획서 docs/2026-12-01_realtor_homepage_renewal_plan.md 5 — 공실뉴스 모바일 공실네트워크(/m/network)를 그대로 쓰고
 * 홈페이지에서 열 때만 이 값을 넣는다. 없으면(공실뉴스) 지금 그대로.
 *
 *  · 매물: 그 부동산 매물 + 공실네트워크 매물만, 목록 맨 위에 내 매물 "추천"
 *  · 공실뉴스용 장치 없음: 공실등록 말풍선·단추, 우리동네뉴스·부동산 층, 단지 창 찜·입점부동산·뉴스
 *  · 링크는 그 부동산 주소 안에서 (로컬은 /sites/{주소} 아래)
 */

import React, { createContext, useContext, useSyncExternalStore } from "react";
import { NETWORK_PICKS_ONLY } from "@/utils/networkKinds";

export type NetworkSite = {
  subdomain: string;
  ownerId: string;
  officeName: string;
  accent: string;
  phone: string;
  /** 지도 첫 자리 = 사무소 (없으면 공실뉴스 기본) */
  start?: { lat: number; lng: number } | null;
  /** 주인이 숨긴 종류 (편집기 [공실네트워크]) — 다른 사람 매물에만 */
  kindsOff?: string[];
  /** 주인이 [가져오기]로 고른 네트워크 물건 번호 — 이것만 보인다 (2026-12-10 사장님 회의) */
  pickedIds?: string[];
  /** 경매·공매 보이기 (기본 켜짐) */
  auctionOn?: boolean;
  /** [공실네트워크]를 누르면 바로 열 종류 — 이 홈페이지에서 매물이 가장 많은 종류 (모바일 칸 이름) */
  startCat?: string;
  /** 부동산 카카오 지도 키 — 지도 틀에 넘긴다 */
  kakaoKey?: string;
  /** 홈페이지 머리줄·아래 메뉴 (2026-12-02 사장님: 공실네트워크에도 상단 메뉴와 전화가 있어야) */
  header?: {
    logoUrl: string | null;
    brandMode: "text" | "logo" | "both";
    logoSize: "small" | "medium" | "large";
    theme: any;
    items: { id: string; label: string }[];
    smsNumber: string;
    kakaoUrl?: string;
  };
};

const Ctx = createContext<NetworkSite | null>(null);
const noop = () => () => {};

export function NetworkSiteProvider({ site, children }: { site: NetworkSite; children: React.ReactNode }) {
  return <Ctx.Provider value={site}>{children}</Ctx.Provider>;
}

/** 홈페이지 모드 값 — 공실뉴스에서는 null */
export function useNetworkSite() {
  return useContext(Ctx);
}

/** 링크 앞자리 — 홈페이지면 로컬은 /sites/{주소}, 실제 서비스는 "" · 공실뉴스는 "" */
export function useSiteBase() {
  const site = useContext(Ctx);
  return useSyncExternalStore(
    noop,
    () => (site && window.location.pathname.startsWith(`/sites/${site.subdomain}`) ? `/sites/${site.subdomain}` : ""),
    () => ""
  );
}

/** 홈페이지 공실네트워크 매물 조건 (서버 getNetworkVacancies 와 같은 기준) — 주인 매물 전부 + 주인이 가져온 네트워크 물건만 (2026-12-10) */
export const siteNetworkOr = (ownerId: string, pickedIds: string[] = []) => {
  const ids = pickedIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!NETWORK_PICKS_ONLY) return `owner_id.eq.${ownerId},and(owner_role.neq.ADMIN,or(exposure_type.eq."부동산노출 + 일반인노출",owner_role.eq.USER))`; // 다 보이게 (2026-12-14)
  return ids.length
    ? `owner_id.eq.${ownerId},and(id.in.(${ids.join(",")}),owner_role.neq.ADMIN,or(exposure_type.eq."부동산노출 + 일반인노출",owner_role.eq.USER))`
    : `owner_id.eq.${ownerId}`;
};
