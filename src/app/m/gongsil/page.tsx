"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getVacancyDetail, getVacanciesForMap } from "@/app/actions/vacancy";
import { toggleVacancyBookmark, getVacancyBookmarks } from "@/app/actions/bookmark";
import { getPermissionLevel, isAdminRole } from "@/utils/permissionCheck";
import { handleLocationPermissionDenied, handleLocationUnavailable } from "@/utils/locationPermission";
import AuthModal from "@/components/AuthModal";
import BookmarkCategoryModal from "@/components/BookmarkCategoryModal";
import MobileFilterBar from "./MobileFilterBar";
import { initialFilterState, useVacancyFilters } from "./filters/useVacancyFilters";
import MobileBackTopBar from "../_components/header/MobileBackTopBar";
import { getJitteredCoords, getCleanAddrText, getMarkerDimensions } from "@/app/(map)/gongsil/gongsilHelpers";
import { GongsilMobileDetailPanel } from "./GongsilMobileDetailPanel";
import { GongsilMobileDrawerList } from "./GongsilMobileDrawerList";
import GongsilRegisterPromoOverlay from "@/app/(map)/gongsil/GongsilRegisterPromoOverlay";
import { mountKakaoRoadview } from "@/utils/kakaoRoadview";
import AptPriceLayer from "@/app/(map)/gongsil/AptPriceLayer";
import NewsLayer from "@/app/(map)/gongsil/NewsLayer";
import AgencyLayer from "@/app/(map)/gongsil/AgencyLayer";
import PresaleLayer from "@/app/(map)/gongsil/PresaleLayer";
import type { MapAgency } from "@/app/actions/mapAgencies";
import MobileNewsDetailPanel from "../_components/MobileNewsDetailPanel";
import { keepAptMark } from "@/utils/aptHistory";
import { kakaoShareUrl } from "@/utils/kakaoShareUrl";

/**
 * 부동산 이름표 [상세보기] → 그 사무소가 올린 공실 전부를 공실 목록 화면("공실광고 N개")에 (2026-11-11)
 *  PC GongsilClient 와 같은 방식 — 가진 것으로 먼저 보여 주고, 서버에서 전부 받아 바꾼다
 */
function AgencyVacancyList({ vacancies, onList, onUpdate }: { vacancies: any[] | null; onList: (l: any[], a: MapAgency) => void; onUpdate: (l: any[]) => void }) {
  const vacRef = useRef(vacancies);
  vacRef.current = vacancies;
  useEffect(() => {
    const on = (e: Event) => {
      const a = (e as CustomEvent).detail as MapAgency | null;
      if (!a) return;
      onList((vacRef.current || []).filter((v: any) => v.owner_id === a.ownerId), a);
      void getVacanciesForMap({ ownerId: String(a.ownerId), is_auction: false }).then((res: any) => {
        if (res?.success && Array.isArray(res.data)) onUpdate(res.data);
      }).catch(() => {});
    };
    window.addEventListener("gs-agency-open", on);
    return () => window.removeEventListener("gs-agency-open", on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

const KAKAO_APP_KEY = process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";
const MAX_MOBILE_MAP_LEVEL = 6;

// 🌟 글로벌 금액 포맷터 (경공매/일반 전체 재사용)
export const formatAmount = (amt: number) => {
  if (!amt) return "";
  const m = Math.round(amt / 10000);
  if (m === 0) return "";

  const e = Math.floor(m / 10000);
  const r = m % 10000;

  let result = "";
  if (e > 0) result += `${e}억`;
  if (r > 0) {
    const c = Math.floor(r / 1000);
    const rem = r % 1000;
    let rest = "";
    if (c > 0) rest += `${c}천`;
    if (rem > 0) rest += `${rem}`;
    result += (result ? " " : "") + rest + "만";
  }
  return result || "";
};

function formatPrice(v: any): string {
  const dep = v.deposit || 0;
  const rent = v.monthly_rent || 0;
  const trade = v.trade_type || "";

  if (trade === "경매") {
    const meta = v.metadata || {};
    const appraisalPrice = meta.appraisal_price || parseInt(meta.apslEvlAmt || "0", 10) || (dep && dep > 100000 ? dep : dep * 10000);
    const lowestBidPrice = meta.lowest_bid_price || parseInt(meta.lowstBidPrcIndctCont || "0", 10) || 0;
    const displayPrice = lowestBidPrice > 0 ? lowestBidPrice : appraisalPrice;
    return `${formatAmount(displayPrice)}`;
  }
  if (trade === "월세" && rent > 0) {
    const monthlyManwon = Math.round(rent / 10000);
    return `${formatAmount(dep)}/${monthlyManwon}만`;
  }
  if (dep > 0) return `${formatAmount(dep)}`;
  return "-";
}

function MobileGongsilContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [vacancies, setVacancies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const mapRef = useRef<HTMLDivElement>(null);
  const kakaoMapRef = useRef<any>(null);
  const clustererRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const detailPanelRef = useRef<HTMLDivElement>(null);

  const [selectedCluster, setSelectedCluster] = useState<any[] | null>(null);
  // 부동산 이름표 [상세보기]로 연 사무소 — 공실 목록 위에 사무소 카드 (다른 묶음을 열면 지운다, 2026-11-11)
  const [agencyPicked, setAgencyPicked] = useState<MapAgency | null>(null);
  useEffect(() => { if (!selectedCluster) setAgencyPicked(null); }, [selectedCluster]);
  const [selectedVacancy, setSelectedVacancy] = useState<any | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [priceSlot, setPriceSlot] = useState<HTMLSpanElement | null>(null);
  const [quickSlot, setQuickSlot] = useState<HTMLSpanElement | null>(null); // [아파트 실거래] 단추 자리 (겹쳐 보기 아이콘 아래, 2026-12-06)
  const [layerOpen, setLayerOpen] = useState(false); // [지도 표시] 창 (겹쳐 보기 아이콘, 2026-11-22)
  const [aptHiddenIds, setAptHiddenIds] = useState<Set<string>>(new Set()); // 단지 실거래가 표시에 숫자로 붙은 공실 — 지도에 따로 안 그림 // [아파트 실거래가][오피스텔 실거래가] 단추 자리 (내 위치 아래)
  const [detailLoading, setDetailLoading] = useState(false);

  /*
   * 상세의 [공실등록현황] 숫자와 등록 물건 목록은 넘겨준 목록에서 같은 등록자 것을 센다.
   * vacancies 는 지도·지역으로 불러온 범위만 들고 있어 숫자가 지도 위치에 따라 달라졌다.
   * 그 등록자의 공실 전체를 따로 받아 상세에만 합쳐 넘긴다 — 목록·지도에는 섞지 않는다.
   */
  const [ownerVacancies, setOwnerVacancies] = useState<{ ownerId: string; rows: any[] } | null>(null);
  const selectedOwnerId = selectedVacancy?.owner_id ? String(selectedVacancy.owner_id) : null;
  useEffect(() => {
    if (!selectedOwnerId || ownerVacancies?.ownerId === selectedOwnerId) return;
    let cancelled = false;
    getVacanciesForMap({ ownerId: selectedOwnerId, is_auction: false }).then((res) => {
      if (cancelled || !res.success || !res.data) return;
      const rows = res.data.map((v: any) => ({
        ...v,
        images: v.vacancy_photos
          ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
          : [],
      }));
      setOwnerVacancies({ ownerId: selectedOwnerId, rows });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedOwnerId]);
  const detailVacancies = React.useMemo(() => {
    if (!ownerVacancies || ownerVacancies.ownerId !== selectedOwnerId) return vacancies;
    const have = new Set(vacancies.map((v) => String(v.id)));
    const missing = ownerVacancies.rows.filter((v) => !have.has(String(v.id)));
    return missing.length > 0 ? [...vacancies, ...missing] : vacancies;
  }, [vacancies, ownerVacancies, selectedOwnerId]);
  
  // 🚀 위치 역지오코딩 & 상단 라벨 실시간 갱신용 React State
  const [locLabel, setLocLabel] = useState("위치");
  const geocoderRef = useRef<any>(null);
  const skipGeocodingSyncRef = useRef<boolean>(false);
  
  // 🚀 초고속 Bbox 데이터 실시간 갱신용 React State
  const [mapBounds, setMapBounds] = useState<any>(null);
  const [isFetchingVacancies, setIsFetchingVacancies] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(7);
  // Keep the first server and client render identical; URL mode is applied after mount.
  const [activeMode, setActiveMode] = useState<"공실" | "경매">("공실");
  const effectiveMode: "공실" | "경매" = "공실";
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showShareDropdown, setShowShareDropdown] = useState(false);
  const shareDropdownRef = useRef<HTMLDivElement>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  
  const [showGalleryFullscreen, setShowGalleryFullscreen] = useState(false);

  // Gallery Fullscreen Modal History management for browser back button support
  useEffect(() => {
    const handlePopState = () => {
      if (showGalleryFullscreen) {
        setShowGalleryFullscreen(false);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [showGalleryFullscreen]);

  const openGalleryFullscreen = () => {
    window.history.pushState({ ...keepAptMark(), modal: "gallery-m" }, "", "");
    setShowGalleryFullscreen(true);
  };

  const closeGalleryFullscreen = () => {
    if (window.history.state?.modal === "gallery-m") {
      window.history.back();
    } else {
      setShowGalleryFullscreen(false);
    }
  };

  const [detailTab, setDetailTab] = useState<"info" | "realtor">("info");
  const [activeDetailTab, setActiveDetailTab] = useState<"auction_detail" | "auction_property" | "auction_bid" | "auction_market">("auction_detail");
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [realtorFilter, setRealtorFilter] = useState("전체");

  // 권한 관련 State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userLevel, setUserLevel] = useState<number>(0);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const isSuperAdmin =
    Boolean(
      (userLevel >= 5 || isAdminRole(currentUser?.role)) &&
      currentUser?.role !== "REALTOR" &&
      currentUser?.role !== "부동산회원" &&
      currentUser?.role !== "부동산관리자"
    ) || currentUser?.email === "gongsilmarketing@gmail.com";
  const [showRegisterPromoOverlay, setShowRegisterPromoOverlay] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // 권한 파생 값
  const showCommission = userLevel >= 2;

  // 필터 State 및 필터링 로직 (Hook으로 분리) - 현재 활성 모드(공실/경매) 연동
  const { filters, filteredVacancies, updateFilter, resetFilters, setFilters } = useVacancyFilters(vacancies, effectiveMode);

  const AUCTION_PROPERTY_TYPES = ["아파트", "오피스텔", "단독/다가구", "빌라/주택", "상가/근생", "빌딩/사무실", "공장/창고", "토지"];

  const STORAGE_KEY = "m_gongsil_map_state_v1";

  // 실시간 공실 및 법원 경공매의 필터와 지도 위치를 각각 독립적으로 기억
  const savedGongsilFiltersRef = useRef<any>(null);
  const savedAuctionFiltersRef = useRef<any>(null);
  const savedGongsilLocRef = useRef<{ centerLat: number; centerLng: number; mapZoom: number; locLabel: string } | null>(null);
  const savedAuctionLocRef = useRef<{ centerLat: number; centerLng: number; mapZoom: number; locLabel: string } | null>(null);

  // 마지막 검색 조건 및 지도 상태 저장 헬퍼 (로그인/비로그인 무관하게 로컬스토리지 보존)
  const saveLastSearchState = (
    currFilters?: any,
    currMode?: string,
    currLabel?: string,
    customLat?: number | null,
    customLng?: number | null,
    customZoom?: number | null
  ) => {
    if (typeof window === "undefined") return;
    if (!initialFilterRestoredRef.current) return;

    const f = currFilters ?? filters;
    const m = currMode ?? effectiveMode ?? activeMode;
    const label = currLabel ?? locLabel;

    let centerLat = customLat ?? null;
    let centerLng = customLng ?? null;
    let mapZoom = customZoom ?? null;

    if (kakaoMapRef.current && (centerLat === null || centerLng === null)) {
      try {
        const center = kakaoMapRef.current.getCenter();
        centerLat = center.getLat();
        centerLng = center.getLng();
        mapZoom = kakaoMapRef.current.getLevel();
      } catch (e) {}
    }

    const currentLoc = {
      centerLat: centerLat ?? 37.5172,
      centerLng: centerLng ?? 127.0473,
      mapZoom: mapZoom ?? MAX_MOBILE_MAP_LEVEL,
      locLabel: label || "위치"
    };

    if (m === "공실") {
      savedGongsilFiltersRef.current = f;
      if (centerLat) savedGongsilLocRef.current = currentLoc;
    } else {
      savedAuctionFiltersRef.current = f;
      if (centerLat) savedAuctionLocRef.current = currentLoc;
    }

    const stateToSave = {
      filters: f,
      activeMode: m,
      locLabel: label,
      centerLat: currentLoc.centerLat,
      centerLng: currentLoc.centerLng,
      mapZoom: currentLoc.mapZoom,
      gongsilFilters: m === "공실" ? f : (savedGongsilFiltersRef.current || initialFilterState),
      auctionFilters: m === "경매" ? f : (savedAuctionFiltersRef.current || { ...initialFilterState, propertyTypes: AUCTION_PROPERTY_TYPES }),
      gongsilLocation: savedGongsilLocRef.current || currentLoc,
      auctionLocation: savedAuctionLocRef.current || currentLoc,
      updatedAt: Date.now()
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));

    } catch (e) {
      console.error("Failed to save mobile search state:", e);
    }
  };

  const initialFilterRestoredRef = useRef(false);

  // 1) 마지막 검색 조건 및 모드 복구 (비회원/회원 모두 최초 마운트 시 1회 실행)
  useEffect(() => {
    if (initialFilterRestoredRef.current) return;

    const modeParam = searchParams.get("mode");

    try {
      const savedStr =
        ['id', 'mng', 'lat', 'lng'].some(key => searchParams.has(key)) ? null : localStorage.getItem(STORAGE_KEY);

      if (savedStr) {
        const parsed = JSON.parse(savedStr);
        if (parsed.gongsilFilters) {
          savedGongsilFiltersRef.current = parsed.gongsilFilters;
        }
        if (parsed.auctionFilters) {
          savedAuctionFiltersRef.current = parsed.auctionFilters;
        }
        if (parsed.gongsilLocation) {
          savedGongsilLocRef.current = parsed.gongsilLocation;
        }
        if (parsed.auctionLocation) {
          savedAuctionLocRef.current = parsed.auctionLocation;
        }

        const resolvedMode: "공실" | "경매" = "공실";

        setActiveMode(resolvedMode);

        const currentFilters = parsed.gongsilFilters || (parsed.activeMode !== "경매" ? parsed.filters : null) || initialFilterState;

        let restoredPropertyTypes = currentFilters.propertyTypes;
        if (resolvedMode === "경매") {
          // 경매 모드인데 과거 6개이거나, 일반공실용 15개이거나, 비어있거나, 오피스텔/상가근생/빌라주택/빌딩사무실이 누락된 구버전인 경우 8대 전체로 자동 마이그레이션!
          if (
            !restoredPropertyTypes ||
            restoredPropertyTypes.length === 0 ||
            restoredPropertyTypes.length >= 10 ||
            !restoredPropertyTypes.includes("빌라/주택") ||
            !restoredPropertyTypes.includes("상가/근생") ||
            !restoredPropertyTypes.includes("빌딩/사무실")
          ) {
            restoredPropertyTypes = AUCTION_PROPERTY_TYPES;
          }
          if (currentFilters.auctionBidCount === 0) {
            currentFilters.auctionBidCount = "all";
          }
        } else {
          if (!restoredPropertyTypes || restoredPropertyTypes.length === 0) {
            restoredPropertyTypes = initialFilterState.propertyTypes;
          }
        }

        setFilters({
          ...initialFilterState,
          ...currentFilters,
          propertyTypes: restoredPropertyTypes,
          locationSearchType: "map",
        });

        const currentLoc = resolvedMode === "경매" ? (parsed.auctionLocation || parsed) : (parsed.gongsilLocation || parsed);
        if (currentLoc && currentLoc.locLabel) {
          setLocLabel(currentLoc.locLabel);
        } else if (parsed.locLabel) {
          setLocLabel(parsed.locLabel);
        }
      } else {
        setActiveMode("공실");
        setFilters(initialFilterState);
      }
    } catch (e) {
      console.error("Failed to restore mobile search state:", e);
    } finally {
      initialFilterRestoredRef.current = true;
    }
  }, []);

  // 2) 실시간 공실 ↔ 법원 경공매 탭 전환 시 직전 필터 및 지도 위치를 보존하고 대상 모드 필터/위치 불러오기
  const switchMode = (newMode: "공실" | "경매") => {
    if (newMode === "공실") {
      if (!isSuperAdmin) {
        setShowRegisterPromoOverlay(true);
      }
    } else {
      setShowRegisterPromoOverlay(false);
    }

    if (effectiveMode === newMode) return;

    const kakao = (window as any).kakao;
    const currentCenter = kakaoMapRef.current?.getCenter();
    const currentZoom = kakaoMapRef.current?.getLevel();

    // 현재 모드의 필터 및 위치 저장
    const currentLoc = {
      centerLat: currentCenter ? currentCenter.getLat() : 37.5172,
      centerLng: currentCenter ? currentCenter.getLng() : 127.0473,
      mapZoom: currentZoom ?? MAX_MOBILE_MAP_LEVEL,
      locLabel: locLabel
    };

    if (effectiveMode === "공실") {
      savedGongsilFiltersRef.current = { ...filters };
      savedGongsilLocRef.current = currentLoc;
    } else {
      savedAuctionFiltersRef.current = { ...filters };
      savedAuctionLocRef.current = currentLoc;
    }

    // 대상 모드의 이전 필터 복원 (없으면 기본값)
    let targetFilters: any;
    if (newMode === "공실") {
      targetFilters = savedGongsilFiltersRef.current || {
        ...initialFilterState,
        propertyTypes: [
          "아파트", "빌라/연립", "오피스텔", "원룸", "1.5룸", "투룸", "단독/다가구",
          "전원주택", "상가주택", "재건축", "재개발",
          "상가", "사무실", "토지", "건물", "공장/창고", "지식산업센터"
        ]
      };
    } else {
      targetFilters = savedAuctionFiltersRef.current || {
        ...initialFilterState,
        propertyTypes: AUCTION_PROPERTY_TYPES,
        auctionBidCount: "all",
      };
      if (
        !targetFilters.propertyTypes ||
        targetFilters.propertyTypes.length === 0 ||
        targetFilters.propertyTypes.length >= 10 ||
        !targetFilters.propertyTypes.includes("빌라/주택") ||
        !targetFilters.propertyTypes.includes("상가/근생") ||
        !targetFilters.propertyTypes.includes("빌딩/사무실")
      ) {
        targetFilters.propertyTypes = AUCTION_PROPERTY_TYPES;
      }
      if (targetFilters.auctionBidCount === 0) {
        targetFilters.auctionBidCount = "all";
      }
    }

    // 대상 모드의 이전 위치 복원
    const targetLoc = newMode === "공실" ? savedGongsilLocRef.current : savedAuctionLocRef.current;
    if (targetLoc && targetLoc.centerLat && targetLoc.centerLng && kakaoMapRef.current && kakao) {
      skipGeocodingSyncRef.current = true;
      kakaoMapRef.current.setCenter(new kakao.maps.LatLng(targetLoc.centerLat, targetLoc.centerLng));
      if (targetLoc.mapZoom) {
        kakaoMapRef.current.setLevel(Math.min(targetLoc.mapZoom, MAX_MOBILE_MAP_LEVEL));
      }
      setMapBounds(kakaoMapRef.current.getBounds());
      setZoomLevel(kakaoMapRef.current.getLevel());
      if (targetLoc.locLabel) {
        setLocLabel(targetLoc.locLabel);
      }
      setTimeout(() => {
        skipGeocodingSyncRef.current = false;
      }, 1200);
    }

    // 🚀 모드 전환 시 이전 비동기 패치 즉각 무효화 및 검색 캐시키 초기화
    currentFetchIdRef.current++;
    lastVacancySearchKeyRef.current = null;
    setActiveMode(newMode);
    setFilters(targetFilters);
    setVacancies([]);
    setSelectedVacancy(null);
    setSelectedCluster(null);
    router.replace(`/m/gongsil?mode=${newMode === "경매" ? "auction" : "gongsil"}`, { scroll: false });

    saveLastSearchState(
      targetFilters,
      newMode,
      targetLoc?.locLabel || locLabel,
      targetLoc?.centerLat,
      targetLoc?.centerLng,
      targetLoc?.mapZoom
    );
  };

  // 3) 필터 및 모드, 라벨 변경 시 실시간 로컬스토리지 자동 저장
  useEffect(() => {
    if (!initialFilterRestoredRef.current) return;
    saveLastSearchState(filters, effectiveMode, locLabel);
  }, [filters, effectiveMode, locLabel]);

  // 4) 지도 객체 로드 완료 시 URL 좌표가 있으면 최우선 적용
  useEffect(() => {
    if (!mapLoaded || !kakaoMapRef.current) return;

    const urlLat = searchParams.get("lat");
    const urlLng = searchParams.get("lng");
    const urlLevel = searchParams.get("level");

    if (urlLat && urlLng) {
      const kakao = (window as any).kakao;
      if (kakao) {
        const latVal = parseFloat(urlLat);
        const lngVal = parseFloat(urlLng);
        kakaoMapRef.current.setCenter(new kakao.maps.LatLng(latVal, lngVal));
        if (urlLevel) {
          kakaoMapRef.current.setLevel(Math.min(parseInt(urlLevel, 10), MAX_MOBILE_MAP_LEVEL));
        }
        setMapBounds(kakaoMapRef.current.getBounds());
        setZoomLevel(kakaoMapRef.current.getLevel());
      }
    }
  }, [mapLoaded, searchParams]);

  // 현재 지도 화면 내에 보이는 공실광고 개수 상태
  const [visibleCount, setVisibleCount] = useState(0);
  const [visibleVacancies, setVisibleVacancies] = useState<any[]>([]);

  // 일반 리스트 뷰 상태
  const [showListView, setShowListView] = useState(false);
  const [listViewMode, setListViewMode] = useState<"map" | "filter">("map");

  // Swipe gesture states
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEndHandler = () => {
    if (touchStart === null || touchEnd === null) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;
    const isRightSwipe = distance < -50;
    
    if (isLeftSwipe && selectedVacancy?.images) {
      setGalleryIndex(prev => Math.min(selectedVacancy.images.length - 1, prev + 1));
    }
    if (isRightSwipe && selectedVacancy?.images) {
      setGalleryIndex(prev => Math.max(0, prev - 1));
    }
  };

  const itemMapRef = useRef<HTMLDivElement>(null);
  const roadviewRef = useRef<HTMLDivElement>(null);
  const vacancyStackRef = useRef<any[]>([]);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const listScrollTopRef = useRef(0);
  const lastVacancySearchKeyRef = useRef<string | null>(null);
  const currentFetchIdRef = useRef<number>(0);
  const directViewLoadedRef = useRef(false); // 다이렉트 뷰 중복 로드 방지

  // 다이렉트 뷰 상태 (URL에 id가 있는 경우 지도를 가리고 상세 정보를 보여줌)
  const idFromUrl = searchParams.get("id");
  const [isDirectView, setIsDirectView] = useState(Boolean(idFromUrl));
  const lastLoadedDirectIdRef = useRef<string | null>(null);
  const [isEmbedded] = useState(searchParams.get("embed") === "true");
  const [isLocating, setIsLocating] = useState(false);

  // 사용자 권한 확인
  useEffect(() => {
    async function initUser() {
      const { createClient } = await import("@/utils/supabase/client");
      const client = createClient();
      const { data } = await client.auth.getUser();
      if (data?.user) {
        const { data: memberData } = await client.from('members').select('role, plan_type, agencies(status)').eq('id', data.user.id).single();
        setCurrentUser({ ...data.user, role: memberData?.role });
        if (memberData) {
          const lvl = getPermissionLevel(memberData);
          setUserLevel(lvl);
          const isSuper =
            Boolean(
              (lvl >= 5 || isAdminRole(memberData.role)) &&
              memberData.role !== "REALTOR" &&
              memberData.role !== "부동산회원" &&
              memberData.role !== "부동산관리자"
            ) || data.user.email === "gongsilmarketing@gmail.com";
          if (isSuper) {
            setShowRegisterPromoOverlay(false);
          }
        } else {
          setUserLevel(1);
          if (data.user.email === "gongsilmarketing@gmail.com") {
            setShowRegisterPromoOverlay(false);
          }
        }
      }
    }
    initUser().finally(() => setIsAuthLoading(false));
  }, []);

  // 공실 모드 진입 시 일반 사용자에게 등록 유도 오버레이 노출
  useEffect(() => {
    if (effectiveMode === "공실" && !isSuperAdmin) {
      setShowRegisterPromoOverlay(true);
    } else {
      setShowRegisterPromoOverlay(false);
    }
  }, [effectiveMode, isSuperAdmin]);

  useEffect(() => {
    let cleanupRoadview: (() => void) | undefined;
    let renderTimer: ReturnType<typeof setTimeout> | undefined;

    if (selectedVacancy && detailTab === "info") {
      const kakao = (window as any).kakao;
      if (!kakao || !kakao.maps) return;

      const coords = getJitteredCoords(selectedVacancy, true);
      const pos = new kakao.maps.LatLng(coords.lat, coords.lng);
      
      const exp = selectedVacancy.address_exposure;
      const propType = selectedVacancy.property_type || "";
      const subCategory = selectedVacancy.sub_category || "";
      const isApt = ["아파트", "오피스텔", "도시형생활주택"].some(t => propType.includes(t) || subCategory.includes(t));
      const isPrivateAddr = exp && exp !== "번지공개" && exp !== "지번공개" && exp !== "동/호수공개";
      const useCircle = isPrivateAddr && !isApt;
      
      renderTimer = setTimeout(() => {
        if (itemMapRef.current) {
          itemMapRef.current.innerHTML = "";
          const map = new kakao.maps.Map(itemMapRef.current, { center: pos, level: useCircle ? 5 : 3 });
          if (useCircle) {
            map.setMinLevel(5);
            map.setMaxLevel(8);
            new kakao.maps.Circle({
              center: pos, radius: 500, strokeWeight: 2, strokeColor: '#3b82f6', strokeOpacity: 0.6,
              strokeStyle: 'solid', fillColor: '#3b82f6', fillOpacity: 0.15, map: map
            });
          } else {
            new kakao.maps.Marker({ position: pos, map: map });
          }
        }

        if (roadviewRef.current) {
          cleanupRoadview = mountKakaoRoadview({
            kakao,
            container: roadviewRef.current,
            lat: coords.lat,
            lng: coords.lng,
          });
        }
      }, 100);
    }

    return () => {
      if (renderTimer) clearTimeout(renderTimer);
      cleanupRoadview?.();
    };
  }, [selectedVacancy, detailTab]);

  useEffect(() => {
    if (selectedVacancy && currentUser) {
      getVacancyBookmarks(currentUser.id).then(res => {
        if (res.success && res.bookmarkIds) {
          setIsBookmarked(res.bookmarkIds.includes(selectedVacancy.id));
        }
      });
    } else {
      setIsBookmarked(false);
    }
  }, [selectedVacancy, currentUser]);

  const toggleBookmark = async () => {
    if (!selectedVacancy) return;
    if (!currentUser) {
      alert("찜하려면 로그인이 필요합니다.");
      setIsAuthModalOpen(true);
      return;
    }
    
    const res = await toggleVacancyBookmark(currentUser.id, selectedVacancy.id);
    if (res.success) {
      setIsBookmarked(res.isBookmarked!);
      alert(res.isBookmarked ? "기본 폴더에 저장되었습니다." : "찜을 해제했습니다.");
      if (res.isBookmarked) {
        setShowCategoryModal(true);
      }
    } else {
      alert("처리 중 오류가 발생했습니다.");
    }
  };

  const handleKakaoShare = () => {
    if (!selectedVacancy) return;
    const Kakao = (window as any).Kakao;
    if (!Kakao || !Kakao.isInitialized()) {
      alert("카카오 SDK 로드 중입니다. 잠시 후 시도해 주세요.");
      return;
    }
    // 무조건 운영 서버 도메인으로 하드코딩
    const shareUrl = `https://gongsilnews.com/m/gongsil?id=${selectedVacancy.id}`;
    Kakao.Share.sendDefault({
      objectType: "feed",
      content: {
        title: getCleanAddrText(selectedVacancy) || "공실광고 상세",
        description: `${selectedVacancy.trade_type} ${formatPrice(selectedVacancy)}`,
        imageUrl: selectedVacancy.images?.[0] || "https://gongsilnews.com/new_logo.png",
        link: { mobileWebUrl: kakaoShareUrl(shareUrl), webUrl: kakaoShareUrl(shareUrl) },
      },
      buttons: [{ title: "공실광고 보기", link: { mobileWebUrl: kakaoShareUrl(shareUrl), webUrl: kakaoShareUrl(shareUrl) } }],
    });
    setShowShareDropdown(false);
  };

  const handleCopyUrl = () => {
    if (!selectedVacancy) return;
    // 무조건 운영 서버 도메인으로 하드코딩
    const shareUrl = `https://gongsilnews.com/m/gongsil?id=${selectedVacancy.id}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      alert("URL이 복사되었습니다.");
    }).catch(() => {
      alert("URL 복사에 실패했습니다.");
    });
    setShowShareDropdown(false);
  };

  useEffect(() => {
    if (!showShareDropdown) return;
    const handleClick = (e: MouseEvent) => {
      if (shareDropdownRef.current && !shareDropdownRef.current.contains(e.target as Node)) {
        setShowShareDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showShareDropdown]);

  // 뒤로 가기(안드로이드 하드웨어 백버튼 등) 처리
  useEffect(() => {
    const handlePopState = (e: any) => {
      // 갤러리 풀스크린 모달이 닫히는 popstate인 경우, 상세패널 닫기 동작을 방지
      if (e?.state?.modal === "gallery-m" || window.history.state?.modal === "gallery-m" || showGalleryFullscreen) {
        return;
      }
      if (vacancyStackRef.current.length > 0) {
        const prev = vacancyStackRef.current.pop();
        if (prev && prev.vacancy) {
          setSelectedVacancy(prev.vacancy);
          setDetailTab("realtor");
          setTimeout(() => { if (detailScrollRef.current) detailScrollRef.current.scrollTo(0, prev.scrollY || 0); }, 50);
        } else {
          setSelectedVacancy(prev);
          setDetailTab("realtor");
          setTimeout(() => { if (detailScrollRef.current) detailScrollRef.current.scrollTo(0, 0); }, 50);
        }
      } else if (selectedVacancy) {
        if (isEmbedded) {
          window.parent.postMessage({ type: 'CLOSE_VACANCY_OVERLAY' }, '*');
          return;
        }
        vacancyStackRef.current = [];
        setSelectedVacancy(null);
        setIsDirectView(false);
        directViewLoadedRef.current = false;

        // URL에서 id 파라미터가 남아있다면 깔끔하게 제거
        if (typeof window !== "undefined") {
          const currentUrl = new URL(window.location.href);
          if (currentUrl.searchParams.has("id")) {
            currentUrl.searchParams.delete("id");
            window.history.replaceState({ panel: "map" }, "", currentUrl.toString());
          }
        }

        requestAnimationFrame(() => {
          if (listScrollRef.current) listScrollRef.current.scrollTop = listScrollTopRef.current;
        });
        // 리스트 뷰에서 상세 진입한 경우 지도 relayout 하지 않음 (리스트가 그대로 보여야 함)
        if (!showListView) {
          setTimeout(() => kakaoMapRef.current?.relayout(), 50);
        }
      } else if ((selectedCluster || showListView) && window.history.state?.panel !== "cluster") {
        // 목록 위에 연 기사 화면에서 [뒤로]로 돌아온 것(지금 자리가 목록)이면 목록은 그대로 (2026-11-11)
        vacancyStackRef.current = [];
        setSelectedCluster(null);
        setShowListView(false);
        setTimeout(() => kakaoMapRef.current?.relayout(), 50);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [selectedVacancy, selectedCluster, isEmbedded, showListView, showGalleryFullscreen]);

  // 💡 [대표님 지침] Bbox(지도의 화면 영역) 변화 또는 필터 기반(B스타일) 행정구역 검색 시 Supabase에서 실시간으로 범위 내/지역 내 매물 패치!
  useEffect(() => {
    // 모바일은 항상 현재 지도 영역만 조회한다.
    if (filters.locationSearchType !== 'map') {
      updateFilter({
        locationSearchType: 'map',
      });
      return;
    }

    if (!mapBounds) return;

    const fetchVacanciesData = async () => {
      const fetchId = ++currentFetchIdRef.current;
      const requestedMode = effectiveMode;
      const isAuction = requestedMode === "경매";
      const filterSearchKey = `filter:${requestedMode}:${filters.sido || ""}:${filters.sigungu || ""}:${filters.dong || ""}`;
      let searchKey = filterSearchKey;

      if (filters.locationSearchType === "filter" && lastVacancySearchKeyRef.current === searchKey) return;

      setIsFetchingVacancies(true);
      try {
        let res;

        if (filters.locationSearchType === 'filter') {
          // B스타일: 행정구역 텍스트 기반 전체 데이터 쿼리 (전국 포함)
          res = await getVacanciesForMap({
            sido: filters.sido || undefined,
            sigungu: filters.sigungu || undefined,
            dong: filters.dong || undefined,
            is_auction: isAuction,
            limit: 10000
          });

          // '전국' 선택 시 지도를 대한민국 전역(level: 12)으로 자동 줌아웃
          if (!filters.sido && !filters.sigungu && !filters.dong) {
            const kakao = (window as any).kakao;
            if (kakaoMapRef.current && kakao) {
              skipGeocodingSyncRef.current = true;
              kakaoMapRef.current.setCenter(new kakao.maps.LatLng(36.3, 127.8));
              kakaoMapRef.current.setLevel(MAX_MOBILE_MAP_LEVEL);
              setTimeout(() => {
                skipGeocodingSyncRef.current = false;
              }, 1200);
            }
          }
        } else {
          // A스타일: 지도 영역(Bbox) 기반 쿼리
          if (!mapBounds) return;
          const sw = mapBounds.getSouthWest();
          const ne = mapBounds.getNorthEast();
          searchKey = `map:${requestedMode}:${sw.getLat()}:${sw.getLng()}:${ne.getLat()}:${ne.getLng()}`;
          if (lastVacancySearchKeyRef.current === searchKey) return;
          res = await getVacanciesForMap({
            bbox: { swLat: sw.getLat(), swLng: sw.getLng(), neLat: ne.getLat(), neLng: ne.getLng() },
            is_auction: isAuction
          });
        }

        // 🚀 비동기 응답 도착 시점 검증: 다른 요청이 시작되었거나 탭이 바뀌었다면 지체 없이 폐기(Discard)
        if (fetchId !== currentFetchIdRef.current || requestedMode !== effectiveMode) {
          return;
        }

        lastVacancySearchKeyRef.current = searchKey;

        if (res && res.success && res.data) {
          // 현재 모드에 부합하는 매물만 철저히 선별
          const filteredRows = res.data.filter((v: any) =>
            isAuction ? v.trade_type === "경매" : v.trade_type !== "경매"
          );
          const withImages = filteredRows.map((v: any) => ({
            ...v,
            images: v.vacancy_photos
              ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
              : [],
          }));
          if (filters.locationSearchType === "filter") {
            setVacancies(withImages);
          } else {
            setVacancies((prev) => {
              // 🚀 이전 누적 캐시에서도 현재 모드와 다른 물건을 즉각 필터링하여 혼입 잔류 방지
              const validPrev = prev.filter((item) =>
                isAuction ? item.trade_type === "경매" : item.trade_type !== "경매"
              );
              const nextById = new Map(validPrev.map((item) => [String(item.id), item]));
              withImages.forEach((item: any) => nextById.set(String(item.id), item));
              return Array.from(nextById.values());
            });
          }

          // URL에 id 파라미터가 있는 경우의 다이렉트 디테일 조회 지원
          // 💡 directViewLoadedRef가 이미 true이면 loadSingleDirectVacancy에서 이미 처리 완료됨 → 중복 호출 방지
          if (typeof window !== "undefined" && !directViewLoadedRef.current) {
            const params = new URLSearchParams(window.location.search);
            const idParam = params.get("id");
            if (idParam) {
              const target = withImages.find((item: any) => item.id === idParam);
              if (target) {
                directViewLoadedRef.current = true;
                setIsDirectView(true);
                handleVacancyClick(target, true);
              }
            }
          }
        }
      } catch (err) {
        console.error("Failed to fetch mobile vacancies:", err);
      } finally {
        if (fetchId === currentFetchIdRef.current) {
          setIsFetchingVacancies(false);
          setLoading(false);
        }
      }
    };

    fetchVacanciesData();
  }, [mapBounds, effectiveMode, filters.locationSearchType, filters.sido, filters.sigungu, filters.dong]);

  // 💡 URL의 id 파라미터를 감지하여 다이렉트 상세 정보 실시간 로드
  useEffect(() => {
    if (!idFromUrl) {
      if (isDirectView) {
        setIsDirectView(false);
        setSelectedVacancy(null);
      }
      return;
    }

    if (lastLoadedDirectIdRef.current === idFromUrl && selectedVacancy?.id === idFromUrl) {
      return;
    }

    lastLoadedDirectIdRef.current = idFromUrl;
    setIsDirectView(true);
    setDetailLoading(true);

    const loadDirectVacancy = async () => {
      try {
        const res = await getVacancyDetail(idFromUrl);
        // 내 홈페이지 전용 공실 — 공실뉴스에서는 보이지 않고 그 부동산 홈페이지로 (2026-11-05)
        if (res.success && res.data && String(res.data.exposure_type || "").replace(/\s/g, "") === "홈페이지전용") {
          const { homepageOnlyRedirect } = await import("@/app/actions/homepage");
          const r = await homepageOnlyRedirect(String(idFromUrl));
          if (r.url) { window.location.replace(r.url.replace("/gongsil/detail/", "/m/gongsil/detail/")); return; }
          return;
        }
        if (res.success && res.data) {
          const detail = {
            ...res.data,
            images: res.data.vacancy_photos
              ? [...res.data.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
              : [],
          };
          setSelectedVacancy(detail);
          setDetailTab("info");
        } else {
          setSelectedVacancy({ _notFound: true, id: idFromUrl });
        }
      } catch (err) {
        console.error("Failed to load direct vacancy:", err);
        setSelectedVacancy({ _notFound: true, id: idFromUrl });
      } finally {
        setDetailLoading(false);
      }
    };

    loadDirectVacancy();
  }, [idFromUrl]);

  // 카카오 지도 초기화
  useEffect(() => {
    const initMap = () => {
      if (!mapRef.current || kakaoMapRef.current) return;
      const kakao = (window as any).kakao;
      if (!kakao?.maps) return;

      // 모바일 공실/경매 첫 진입 기본 위치는 서울 강남구로 시작한다.
      let initialLat = 37.5172;
      let initialLng = 127.0473;
      let initialLevel = MAX_MOBILE_MAP_LEVEL;

      const urlLat = searchParams.get("lat");
      const urlLng = searchParams.get("lng");
      const urlLevel = searchParams.get("level");

      if (urlLat && urlLng) {
        initialLat = parseFloat(urlLat);
        initialLng = parseFloat(urlLng);
        if (urlLevel) {
          initialLevel = Math.min(parseInt(urlLevel, 10), MAX_MOBILE_MAP_LEVEL);
        }
      } else {
        try {
          const savedStr =
            localStorage.getItem(STORAGE_KEY);
          if (savedStr) {
            const parsed = JSON.parse(savedStr);
            const modeParam = searchParams.get("mode");
            const curMode = modeParam === "auction" ? "경매" : modeParam === "gongsil" ? "공실" : (parsed.activeMode || "공실");
            const loc = curMode === "경매" ? (parsed.auctionLocation || parsed) : (parsed.gongsilLocation || parsed);
            if (loc && loc.centerLat && loc.centerLng) {
              initialLat = Number(loc.centerLat);
              initialLng = Number(loc.centerLng);
              if (loc.mapZoom) {
                initialLevel = Math.min(Number(loc.mapZoom), MAX_MOBILE_MAP_LEVEL);
              }
            }
          }
        } catch (e) {}
      }

      const map = new kakao.maps.Map(mapRef.current, {
        center: new kakao.maps.LatLng(initialLat, initialLng),
        level: initialLevel,
      });

      kakao.maps.event.addListener(map, "click", () => {
        vacancyStackRef.current = [];
        setSelectedCluster(null);
        setSelectedVacancy(null);
      });

      // 🚀 지도가 생성되자마자 mapBounds와 zoomLevel을 즉각 셋팅하여 최초 1회 로드 프리징 해결!
      setZoomLevel(map.getLevel());
      setMapBounds(map.getBounds());

      // 🚀 위치 역지오코딩용 Geocoder 인스턴스 생성 및 초기 중심점 주소 동기화
      const geocoder = new kakao.maps.services.Geocoder();
      geocoderRef.current = geocoder;
      geocoder.coord2RegionCode(initialLng, initialLat, (result: any, status: any) => {
        if (status === kakao.maps.services.Status.OK) {
          const region = result.find((r: any) => r.region_type === 'B') || result[0];
          if (region) {
            const label = [region.region_2depth_name, region.region_3depth_name].filter(Boolean).join(" ");
            if (label) setLocLabel(label);
          }
        }
      });

      kakaoMapRef.current = map;
      setMapLoaded(true);
    };

    if ((window as any).kakao?.maps?.LatLng) {
      initMap();
    } else {
      const scriptId = "kakao-map-script";
      if (!document.getElementById(scriptId)) {
        const script = document.createElement("script");
        script.id = scriptId;
        script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_APP_KEY}&libraries=services,clusterer&autoload=false`;
        script.onload = () => (window as any).kakao.maps.load(initMap);
        document.head.appendChild(script);
      } else {
        const timer = setInterval(() => {
          if ((window as any).kakao?.maps?.LatLng) { clearInterval(timer); initMap(); }
        }, 100);
      }
    }
  }, []);

  // 카카오 Share SDK 로드 (공유 기능용)
  useEffect(() => {
    const scriptId = "kakao-share-script";
    if (document.getElementById(scriptId)) return;
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";
    script.onload = () => {
      const Kakao = (window as any).Kakao;
      if (Kakao && !Kakao.isInitialized()) {
        const kakaoJsKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || KAKAO_APP_KEY;
        Kakao.init(kakaoJsKey);
      }
    };
    document.head.appendChild(script);
  }, []);

  // 마커 그리기
  useEffect(() => {
    if (!kakaoMapRef.current || !mapLoaded) return;
    const kakao = (window as any).kakao;
    const map = kakaoMapRef.current;
    const currentLevel = map.getLevel();

    // 🚀 모드 전환 시 기존 클러스터러 스타일 동적 갱신
    if (clustererRef.current) {
      clustererRef.current.clear();
      clustererRef.current.setStyles([
        { width: '56px', height: '56px', background: effectiveMode === "경매" ? "#1a4282" : '#1a73e8', color: '#fff', textAlign: 'center', lineHeight: '50px', borderRadius: '50%', fontWeight: 'bold', fontSize: '18px', border: '3px solid #ffffff', boxShadow: effectiveMode === "경매" ? '0 4px 12px rgba(26,66,130,0.35)' : '0 4px 12px rgba(0,0,0,0.25)' }
      ]);
    }
    markersRef.current.forEach((m: any) => m.setMap(null));
    markersRef.current = [];

    // [대표님 지침] 줌아웃 레벨 9 이상에서는 모바일 렌더링 부하를 막기 위해 마커 생성을 전면 생략!
    if (currentLevel >= 9) return;
    if (vacancies.length === 0) return;

    if (!clustererRef.current) {
      clustererRef.current = new kakao.maps.MarkerClusterer({
        map: map,
        averageCenter: true,
        minLevel: 4,
        gridSize: 60,
        disableClickZoom: true,
        calculator: [10, 30, 50],
        texts: (count: number) => count.toString(),
        styles: [
          { width: '56px', height: '56px', background: effectiveMode === "경매" ? "#1a4282" : '#1a73e8', color: '#fff', textAlign: 'center', lineHeight: '50px', borderRadius: '50%', fontWeight: 'bold', fontSize: '18px', border: '3px solid #ffffff', boxShadow: effectiveMode === "경매" ? '0 4px 12px rgba(26,66,130,0.35)' : '0 4px 12px rgba(0,0,0,0.25)' }
        ]
      });

      kakao.maps.event.addListener(clustererRef.current, 'clusterclick', (cluster: any) => {
        const mks = cluster.getMarkers();
        const items = mks.flatMap((m: any) => m.customData || []);
        window.history.pushState({ ...keepAptMark(), panel: "cluster" }, "");
        setSelectedVacancy(null);
        setSelectedCluster(items);
      });

      kakao.maps.event.addListener(clustererRef.current, 'clustered', (clusters: any[]) => {
        clusters.forEach((cluster) => {
          const markers = cluster.getMarkers();
          const totalCount = markers.reduce((sum: number, m: any) => sum + (m.customData ? m.customData.length : 1), 0);
          const overlay = cluster.getClusterMarker().getContent();
          if (overlay) {
            overlay.innerText = totalCount.toString();
          }
        });
      });
    }

    // Group vacancies by unique coordinate
    const isZoomedIn = zoomLevel <= 5;
    const coordinateGroups = new Map<string, any[]>();
    filteredVacancies.filter((v) => !aptHiddenIds.has(String(v.id))).forEach((v) => {
      const coords = getJitteredCoords(v, isZoomedIn);
      if (coords.lat && coords.lng) {
        const key = `${coords.lat.toFixed(6)}_${coords.lng.toFixed(6)}`;
        if (!coordinateGroups.has(key)) {
          coordinateGroups.set(key, []);
        }
        coordinateGroups.get(key)!.push({ ...v, lat: coords.lat, lng: coords.lng });
      }
    });

    coordinateGroups.forEach((group) => {
      if (group.length === 0) return;
      const v = group[0];
      const count = group.length;

      const { size, fontSize } = getMarkerDimensions(count);
      const color = effectiveMode === "경매" ? "#1a4282" : "#1a73e8";

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
        <circle cx="${size/2}" cy="${size/2}" r="${size/2-3}" fill="${color}" stroke="white" stroke-width="3"/>
        <text x="50%" y="50%" dy="1px" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="${fontSize}" font-weight="bold" font-family="sans-serif">${count}</text>
      </svg>`;

      const img = new kakao.maps.MarkerImage(
        `data:image/svg+xml,${encodeURIComponent(svg)}`,
        new kakao.maps.Size(size, size),
        { offset: new kakao.maps.Point(size / 2, size / 2) }
      );
      const marker = new kakao.maps.Marker({
        position: new kakao.maps.LatLng(v.lat, v.lng),
        image: img,
      });
      marker.customData = group;

      kakao.maps.event.addListener(marker, "click", () => {
        window.history.pushState({ ...keepAptMark(), panel: "cluster" }, "");
        setSelectedVacancy(null);
        setSelectedCluster(group);
      });
      markersRef.current.push(marker);
    });

    clustererRef.current.addMarkers(markersRef.current);
  }, [filteredVacancies, mapLoaded, zoomLevel, effectiveMode, aptHiddenIds]);

  // 지도 범위 내 공실광고 개수 업데이트 및 지도 변화(이벤트) 연동
  useEffect(() => {
    if (!kakaoMapRef.current || !mapLoaded) return;
    const kakao = (window as any).kakao;
    const map = kakaoMapRef.current;

    const updateVisibleCount = () => {
      const bounds = map.getBounds();
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      const swLat = sw.getLat();
      const swLng = sw.getLng();
      const neLat = ne.getLat();
      const neLng = ne.getLng();

      // [대표님 지침] 카카오 LatLng 인스턴스 5,000개 동적 난사 렉을 완전히 박멸하고 단순 대소 비교 연산으로 60 FPS 달성!
      const isZoomedIn = zoomLevel <= 5;
      const visible = filteredVacancies.filter((v) => {
        const coords = getJitteredCoords(v, isZoomedIn);
        if (!coords.lat || !coords.lng) return false;
        return coords.lat >= swLat && coords.lat <= neLat && coords.lng >= swLng && coords.lng <= neLng;
      });
      setVisibleVacancies(visible);
      setVisibleCount(visible.length);
    };

    // 🚀 지도의 bounds 및 zoomLevel 변화 시 부모 상태로 동기화
    const handleMapIdle = () => {
      if (map.getLevel() > MAX_MOBILE_MAP_LEVEL) {
        map.setLevel(MAX_MOBILE_MAP_LEVEL);
        return;
      }
      const center = map.getCenter();
      setMapBounds(map.getBounds());
      setZoomLevel(map.getLevel());
      updateVisibleCount();

      // 지역 필터 검색 중에는 지도 이동으로 검색 방식을 지도 범위 검색으로 덮어쓰지 않는다.
      if (skipGeocodingSyncRef.current || filters.locationSearchType === 'filter') return;

      // 🚀 [대표님 기획 지침] 지도 드래그 이동 시 중심점 주소를 획득하여 상단 📍 위치 탭 및 필터 행정구역 자동 동기화
      if (geocoderRef.current) {
        geocoderRef.current.coord2RegionCode(center.getLng(), center.getLat(), (result: any, status: any) => {
          if (status === (window as any).kakao.maps.services.Status.OK) {
            const region = result.find((r: any) => r.region_type === 'B') || result[0];
            if (region) {
              const sido = region.region_1depth_name; // 예: "서울특별시"
              const sigungu = region.region_2depth_name; // 예: "강남구"
              const dong = region.region_3depth_name; // 예: "논현동"
              
              const label = [sigungu, dong].filter(Boolean).join(" ");
              setLocLabel(label || "위치");

              // 지도 위치 이동에 맞춰 필터 상태의 행정구역도 완벽 동기화 및 A스타일로 강제 전환!
              updateFilter({
                sido: sido || null,
                sigungu: sigungu || null,
                dong: dong || null,
                locationSearchType: 'map'
              });

              const nextFilters = {
                ...filters,
                sido: sido || null,
                sigungu: sigungu || null,
                dong: dong || null,
                locationSearchType: 'map' as const
              };
              saveLastSearchState(nextFilters, effectiveMode, label || "위치", center.getLat(), center.getLng(), map.getLevel());
            }
          }
        });
      }

      saveLastSearchState(filters, effectiveMode, locLabel, center.getLat(), center.getLng(), map.getLevel());
    };

    // 초기 계산
    updateVisibleCount();

    // 지도의 이동/확대축소가 끝났을 때 업데이트 등록
    kakao.maps.event.addListener(map, "idle", handleMapIdle);

    return () => {
      kakao.maps.event.removeListener(map, "idle", handleMapIdle);
    };
  }, [filteredVacancies, mapLoaded, filters.locationSearchType]);

  // 상세 조회
  const handleVacancyClick = async (v: any, isDirect: boolean = false) => {
    if (!isDirect) {
      listScrollTopRef.current = listScrollRef.current?.scrollTop || 0;
      const currentParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
      currentParams.set("id", v.id);
      window.history.pushState({ ...keepAptMark(), panel: "detail", id: v.id, t: Date.now() }, "", "/m/gongsil?" + currentParams.toString());
    }
    if (detailScrollRef.current) {
      detailScrollRef.current.scrollTop = 0;
    }
    setDetailLoading(true);
    setSelectedVacancy(v); // 먼저 기본 정보 표시
    setDetailTab("info");
    const res = await getVacancyDetail(v.id);
    if (res.success && res.data) {
      const detail = {
        ...v,
        ...res.data,
        images: res.data.vacancy_photos
          ? [...res.data.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
          : v.images || [],
      };
      setSelectedVacancy(detail);
    }
    setDetailLoading(false);
  };

  const goBack = () => {
    // 1) 상세 내비게이션 스택이 쌓여 있는 경우
    if (vacancyStackRef.current.length > 0) {
      window.history.back();
      return;
    }
    // 2) 임베디드 iframe 모드
    if (isEmbedded) {
      if (detailPanelRef.current) detailPanelRef.current.classList.add("slide-out");
      setTimeout(() => window.parent.postMessage({ type: 'CLOSE_VACANCY_OVERLAY' }, '*'), 350);
      return;
    }
    // 3) 다이렉트 뷰(?id=...)인 경우 뒤로가기 처리
    if (isDirectView) {
      if (typeof window !== "undefined" && window.history.length > 1) {
        window.history.back();
      } else {
        router.replace("/m/gongsil");
      }
      return;
    }
    // 4) 지도 상에서 열린 상세 패널인 경우
    if (selectedVacancy) {
      if (window.history.state?.panel === "detail") {
        window.history.back();
        return;
      }
      if (detailPanelRef.current) detailPanelRef.current.classList.add("slide-out");
      setTimeout(() => {
        if (window.opener && !window.opener.closed) {
          window.close();
        } else {
          setSelectedVacancy(null);
          setIsDirectView(false);
          directViewLoadedRef.current = false;
          if (typeof window !== "undefined") {
            const cleanParams = new URLSearchParams(window.location.search);
            cleanParams.delete("id");
            const cleanUrl = window.location.pathname + (cleanParams.toString() ? `?${cleanParams.toString()}` : "");
            window.history.replaceState({ panel: (selectedCluster || showListView) ? "list" : "map" }, "", cleanUrl);
          }
          if (!showListView && !selectedCluster) {
            setTimeout(() => kakaoMapRef.current?.relayout(), 50);
          }
        }
      }, 200);
      return;
    }
    // 4) 리스트 패널(selectedCluster 또는 showListView)이 열려 있는 경우 -> 지도로 복귀!
    if (selectedCluster || showListView) {
      if (window.history.state?.panel === "list" || window.history.state?.panel === "cluster") {
        window.history.back();
        return;
      }
      setSelectedCluster(null);
      setShowListView(false);
      setTimeout(() => kakaoMapRef.current?.relayout(), 50);
      return;
    }
  };

  return (
    <div style={{ width: "100%", backgroundColor: isEmbedded ? "transparent" : "#F4F6F8", height: "calc(100vh - 60px)", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
      {currentUser && showCategoryModal && selectedVacancy && (
        <BookmarkCategoryModal
          isOpen={showCategoryModal}
          onClose={() => setShowCategoryModal(false)}
          userId={currentUser.id}
          itemId={selectedVacancy.id}
          type="VACANCY"
          onSuccess={() => alert("폴더 이동이 완료되었습니다.")}
        />
      )}
      {!isEmbedded && (
        <MobileBackTopBar
          title="공실네트워크"
          fallback="/m/network"
          onLocationMove={(lat, lng, zoom) => {
            const kakao = (window as any).kakao;
            if (kakaoMapRef.current && kakao) {
              skipGeocodingSyncRef.current = true;
              kakaoMapRef.current.setCenter(new kakao.maps.LatLng(lat, lng));
              kakaoMapRef.current.setLevel(Math.min(zoom, MAX_MOBILE_MAP_LEVEL));
              setMapBounds(kakaoMapRef.current.getBounds());
              setZoomLevel(kakaoMapRef.current.getLevel());
              saveLastSearchState(filters, effectiveMode, locLabel, lat, lng, Math.min(zoom, MAX_MOBILE_MAP_LEVEL));
              setTimeout(() => {
                skipGeocodingSyncRef.current = false;
              }, 2500);
            }
          }}
        />
      )}
      
      <style>{`
        ${isEmbedded ? `
          main { background: transparent !important; }
          div[style*="padding-bottom: 60px"] { padding-bottom: 0 !important; background: transparent !important; }
          nav { display: none !important; }
          body { background: transparent !important; }
          html { background: transparent !important; }
        ` : ''}
        .no-scrollbar::-webkit-scrollbar{display:none;}
        .no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}
        .list-panel{position:fixed;top:0;left:50%;width:100%;max-width:448px;margin-left:-224px;height:100dvh;background:#fff;z-index:9998;transform:translateX(100vw);transition:transform 0.35s cubic-bezier(0.25,1,0.5,1);overflow-y:hidden;display:flex;flex-direction:column;}
        @media (max-width: 448px) { .list-panel { margin-left: -50vw; } }
        .list-panel.open{transform:translateX(0);}
        .detail-panel{position:fixed;top:0;left:50%;width:100%;max-width:448px;margin-left:-224px;height:100dvh;background:#fff;z-index:9999;transform:translateX(100vw);transition:transform 0.35s cubic-bezier(0.25,1,0.5,1);overflow-y:auto;}
        @media (max-width: 448px) { .detail-panel { margin-left: -50vw; } }
        .detail-panel.open{transform:translateX(0);}
        .detail-panel.direct-view{transform:translateX(0); ${isEmbedded ? '' : 'animation: slideInRight 0.35s cubic-bezier(0.25,1,0.5,1) forwards;'}}
        .detail-panel.slide-out{transform:translateX(100vw) !important; transition: transform 0.35s cubic-bezier(0.25,1,0.5,1) !important;}
        @keyframes slideInRight { from { transform: translateX(100vw); } to { transform: translateX(0); } }
        .skeleton{background:linear-gradient(90deg,#f3f4f6 25%,#e5e7eb 50%,#f3f4f6 75%);background-size:200% 100%;animation:shimmer 1.5s infinite;border-radius:6px;}
        @keyframes shimmer{0%{background-position:200% 0;}100%{background-position:-200% 0;}}
        .v-card:active{background:#f9fafb;}
        @keyframes mobileVacancyLoadingDot { 0%,60%,100% { transform: translateY(0); opacity: 0.45; } 30% { transform: translateY(-5px); opacity: 1; } }
        @keyframes pulseGlow {
          0% { transform: translate(-50%, -50%) scale(0.96); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2); }
          50% { transform: translate(-50%, -50%) scale(1.02); box-shadow: 0 15px 35px rgba(96, 165, 250, 0.25); }
          100% { transform: translate(-50%, -50%) scale(0.96); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      
      <div style={{ flex: 1, display: "flex", flexDirection: "column", paddingTop: isEmbedded ? "0" : "56px" }}>
        {!isEmbedded && (
          <div style={{ height: "0px", backgroundColor: "#F4F6F8", width: "100%", flexShrink: 0 }} />
        )}

        {/* 🚀 [대표님 승인안] 실시간 공실 vs 법원 경공매 듀얼 알약 세그먼트 스위치 */}
        {!isEmbedded && !isDirectView && (
          <div style={{ padding: "8px 16px", backgroundColor: "#fff", display: "flex", justifyContent: "center", borderBottom: "1px solid #f3f4f6" }}>
            <div style={{ display: "flex", width: "100%", background: "#f1f5f9", borderRadius: "12px", padding: "4px" }}>
              <button
                onClick={() => {}}
                style={{
                  flex: 1,
                  padding: "10px 0",
                  borderRadius: "8px",
                  border: "none",
                  fontSize: "14px",
                  fontWeight: 800,
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  backgroundColor: "#1a73e8",
                  color: "#ffffff",
                  boxShadow: "0 4px 12px rgba(26,115,232,0.25)"
                }}
              >
                ● 실시간 공실
              </button>
              <button
                onClick={() => router.push("/m/auction")}
                style={{
                  flex: 1,
                  padding: "10px 0",
                  borderRadius: "8px",
                  border: "none",
                  fontSize: "14px",
                  fontWeight: 800,
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  backgroundColor: "transparent",
                  color: "#64748b",
                  boxShadow: "none"
                }}
              >
                🔨 법원 경·공매
              </button>
            </div>
          </div>
        )}

        {/* 🌟 [대표님 지침] 실시간 공실 vs 법원 경공매 탭 바로 아래 영역 (필터바 + 지도) 래퍼 */}
        <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
          {/* 필터 바 */}
          {!isEmbedded && !isDirectView && (
            <MobileFilterBar
              vacancies={visibleVacancies}
              filteredCount={visibleVacancies.length}
              filters={filters}
              onFilterChange={updateFilter}
              onLocationMove={(lat, lng, zoom) => {
                const kakao = (window as any).kakao;
                if (kakaoMapRef.current && kakao) {
                  skipGeocodingSyncRef.current = true;
                  kakaoMapRef.current.setCenter(new kakao.maps.LatLng(lat, lng));
                  kakaoMapRef.current.setLevel(Math.min(zoom, MAX_MOBILE_MAP_LEVEL));
                  setMapBounds(kakaoMapRef.current.getBounds());
                  setZoomLevel(kakaoMapRef.current.getLevel());
                  saveLastSearchState(filters, effectiveMode, locLabel, lat, lng, Math.min(zoom, MAX_MOBILE_MAP_LEVEL));
                  setTimeout(() => {
                    skipGeocodingSyncRef.current = false;
                  }, 2500);
                }
              }}
              onShowList={(mode) => {
                setSelectedVacancy(null);
                setSelectedCluster(null);
                setListViewMode(mode || "filter");
                window.history.pushState({ ...keepAptMark(), panel: "list" }, "");
                setShowListView(true);
              }}
              locLabel={locLabel}
              setLocLabel={setLocLabel}
              activeMode={effectiveMode}
            />
          )}

          {/* 지도 및 오버레이 컨테이너 */}
          <div style={{ position: "relative", flex: 1, display: isDirectView ? "none" : "flex", flexDirection: "column", backgroundColor: "#fff" }}>
            {/* 카카오 지도 */}
            <div ref={mapRef} style={{ width: "100%", flex: 1 }} />

            {/* 아파트·오피스텔 실거래가 (PC 공실열람과 같은 것, 2026-11-02 사장님: 모바일에도) */}
            {/* 위쪽 [초기화]와 [내 위치] 사이 가운데에 나란히 (2026-11-02 사장님) */}
            {/* 2026-11-11: [뉴스] 단추가 늘어 [초기화]·[내 위치] 줄과 겹쳐서 — 단추 줄은 그 아래 한 줄로, 넘치면 옆으로 밀어 본다 */}
            {/* 2026-11-22 사장님: 줄 단추 대신 앱처럼 겹쳐 보기 아이콘 하나([내 위치] 아래) — 누르면 [지도 표시] 창에 체크 줄
                실거래·뉴스·부동산 단추는 그대로 이 창(priceSlot) 안에 그려진다. 닫아도 켜 둔 것은 그대로 */}
            <button type="button" aria-label="지도 표시" aria-expanded={layerOpen} onClick={() => setLayerOpen((o) => !o)}
              style={{ position: "absolute", top: 60, right: 16, zIndex: 21, width: 40, height: 40, borderRadius: 8, cursor: "pointer",
                background: "#fff", border: `1.5px solid ${layerOpen ? "#1a2e5a" : "#ddd"}`, boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1a2e5a" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 3 2 8l10 5 10-5-10-5Z" /><path d="m2 12 10 5 10-5" /><path d="m2 16 10 5 10-5" /></svg>
            </button>
            {/* [아파트 실거래] — 겹쳐 보기 아이콘 바로 아래, 켜지면 파랑 · 꺼지면 흰 바탕 (2026-12-06 사장님) */}
            <span ref={setQuickSlot} style={{ position: "absolute", top: 106, right: 16, zIndex: 21, display: "flex" }} />
            <span ref={setPriceSlot} style={{ position: "absolute", top: 148, right: 16, zIndex: 21, display: layerOpen ? "flex" : "none", flexDirection: "column", minWidth: 150,
              background: "#fff", borderRadius: 10, padding: "4px 12px", boxShadow: "0 2px 10px rgba(0,0,0,0.15)", pointerEvents: "auto" }} />
            <AptPriceLayer
              mobile
              autoShow
              buttonSlot={priceSlot}
              quickSlot={quickSlot}
              kakaoMapRef={kakaoMapRef}
              mapLoaded={mapLoaded}
              vacancies={filteredVacancies}
              onShowVacancies={(ids) => {
                const list = (vacancies || []).filter((v: any) => ids.includes(String(v.id)));
                window.history.pushState({ ...keepAptMark(), panel: "cluster" }, "");
                setSelectedVacancy(null);
                setSelectedCluster(list);
              }}
              onHideVacancies={(ids) => setAptHiddenIds((before) => (before.size === ids.size && [...ids].every((id) => before.has(id)) ? before : ids))}
              // 모바일 경매는 별도 화면 — 1건이면 그 물건, 여러 건이면 그 단지 위치로 (2026-11-02)
              onShowAuctions={(ids) => {
                const c = kakaoMapRef.current?.getCenter();
                router.push(ids.length === 1 ? `/m/auction?id=${ids[0]}` : `/m/auction?lat=${c?.getLat()}&lng=${c?.getLng()}&level=3`);
              }}
            />
            {/* 기사 동그라미 — PC 우리동네부동산 [우리동네뉴스]와 같은 것 (2026-11-11 사장님). 들어올 때는 꺼진 채로, 단추는 단지 단추들 뒤에 */}
            <NewsLayer mobile kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} buttonSlot={priceSlot} category="all" />
            {/* 회원 부동산 이름표 — PC [부동산]과 같은 것 (2026-11-11 사장님: "부동산도 나타나게, 모바일에서"). PC 처럼 켜진 채로 시작 */}
            {/* 2026-12-09 사장님: 지도 위 부동산 당분간 숨김 — 다시 켤 때 false 를 지운다 */}
            {false && <AgencyLayer mobile kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} buttonSlot={priceSlot} />}
            {/* 청약홈 분양 단지(보라) — [지도 표시] 창의 "분양 단지" 줄, 처음엔 꺼 둠 (2026-11-26 사장님: 모바일에도) */}
            <PresaleLayer mobile enabled kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} buttonSlot={priceSlot} />
            {/* 지도에서 연 기사는 우리동네뉴스 기사 화면 모양으로 (2026-11-11 사장님) */}
            <MobileNewsDetailPanel />
            <AgencyVacancyList vacancies={vacancies} onList={(list, a) => { window.history.pushState({ ...keepAptMark(), panel: "cluster" }, ""); setSelectedVacancy(null); setAgencyPicked(a); setSelectedCluster(list); }} onUpdate={(list) => setSelectedCluster((cur: any) => (cur ? list : cur))} />

            {/* [대표님 지침] 모바일 줌인(Zoom In) 안내 오버레이 (정중앙 펄스 효과) */}
          {mapLoaded && zoomLevel >= 9 && (
            <div style={{
              position: "absolute",
              top: "70px",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 100,
              pointerEvents: "none",
              animation: "pulseGlow 2.5s infinite ease-in-out"
            }}>
              <div style={{
                background: "rgba(15, 23, 42, 0.92)",
                backdropFilter: "blur(12px)",
                borderRadius: "28px",
                padding: "12px 24px",
                boxShadow: "0 10px 30px rgba(0, 0, 0, 0.25), inset 0 1px 0 rgba(255,255,255,0.1)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                whiteSpace: "nowrap"
              }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 4px rgba(96,165,250,0.5))" }}>
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
                <span style={{
                  color: "#f8fafc",
                  fontSize: "14px",
                  fontWeight: 800,
                  fontFamily: "'Pretendard', sans-serif",
                  letterSpacing: "-0.3px"
                }}>
                  지도를 조금만 더 확대해 주세요
                </span>
              </div>
            </div>
          )}

          {/* 실시간 매물 갱신 로딩 */}
          {isFetchingVacancies && (
            <div style={{
              position: "absolute",
              top: mapLoaded && zoomLevel >= 9 ? "138px" : "70px",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 100,
              pointerEvents: "none"
            }}>
              <div style={{
                background: "rgba(255, 255, 255, 0.85)",
                backdropFilter: "blur(8px)",
                borderRadius: "26px",
                padding: "15px 22px",
                boxShadow: "0 4px 15px rgba(0,0,0,0.1)",
                border: "1px solid rgba(255, 255, 255, 0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 11,
                whiteSpace: "nowrap"
              }}>
                <span style={{ color: "#334155", fontSize: 16, fontWeight: 800 }}>매물을 불러오고 있습니다</span>
                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  {[0, 1, 2].map((index) => (
                    <span key={index} style={{ width: 8, height: 8, borderRadius: "50%", background: "#2563eb", animation: `mobileVacancyLoadingDot 1s ease-in-out ${index * 0.15}s infinite` }} />
                  ))}
                </span>
              </div>
            </div>
          )}

        {/* 지도 로딩 중 */}
        {!mapLoaded && (
          <div style={{ position: "absolute", inset: 0, background: "#e8ecf0", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 5 }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "40px", marginBottom: "12px" }}>🗺️</div>
              <p style={{ color: "#6b7280", fontSize: "14px" }}>지도를 불러오는 중...</p>
            </div>
          </div>
        )}

        {/* 초기화 버튼 (좌측 상단 컴팩트하게) */}
        {mapLoaded && (
          <div style={{ position: "absolute", top: "16px", left: "16px", zIndex: 20 }}>
            <button 
              onClick={() => {
                resetFilters();
                setLocLabel("위치");
                saveLastSearchState(
                  effectiveMode === "경매"
                    ? {
                        ...initialFilterState,
                        propertyTypes: AUCTION_PROPERTY_TYPES,
                        auctionBidCount: "all",
                        auctionStartDate: "all",
                        auctionDiscount: 0,
                        auctionAppraisalMin: null,
                        auctionAppraisalMax: null,
                        auctionBidPriceMin: null,
                        auctionBidPriceMax: null,
                      }
                    : initialFilterState,
                  effectiveMode,
                  "위치"
                );
              }}
              style={{ background: "rgba(255,255,255,0.9)", borderRadius: "20px", padding: "8px 14px", border: "1px solid #ddd", fontSize: "13px", fontWeight: 700, color: "#1a73e8", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px", boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}
            >
              <span style={{ fontSize: "15px", lineHeight: 1 }}>↻</span>
              초기화
            </button>
          </div>
        )}

        {/* 🏢 하단 버튼 영역: 지도 위 공실 + 공실등록 나란히 (activeMode 연동 오렌지/블루 동적 테마 스위칭) */}
        {mapLoaded && zoomLevel < 9 && (
          <div style={{ position: "fixed", bottom: "calc(76px + env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)", zIndex: 20, display: "flex", gap: "10px", alignItems: "center" }}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setListViewMode("map");
                window.history.pushState({ ...keepAptMark(), panel: "list" }, "");
                setShowListView(true);
              }}
              style={{
                background: effectiveMode === "경매" ? "linear-gradient(135deg, #1a4282, #0f172a)" : "linear-gradient(135deg, #1a73e8, #3b82f6)",
                borderRadius: "28px",
                padding: "14px 24px",
                fontSize: "15px",
                fontWeight: 800,
                color: "#ffffff",
                boxShadow: effectiveMode === "경매" ? "0 6px 20px rgba(26, 66, 130, 0.4)" : "0 6px 20px rgba(26, 115, 232, 0.4)",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                whiteSpace: "nowrap",
                transition: "all 0.25s cubic-bezier(0.25, 1, 0.5, 1), transform 0.1s ease"
              }}
              onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
              onMouseUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
              onTouchStart={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
              onTouchEnd={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
            >
              {effectiveMode === "경매" ? (
                // 🔨 경공매 전용 법률 낙찰 망치 SVG 아이콘
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <path d="m14 13-5 5m6-6-2.5 2.5m6.5-6.5a2.5 2.5 0 0 0-3.5-3.5L8.5 8 5.7 5.2a1 1 0 0 0-1.4 0L2.8 6.6a1 1 0 0 0 0 1.4L5.6 10.8l-4.2 4.2a1 1 0 0 0 0 1.4l1.4 1.4a1 1 0 0 0 1.4 0l4.2-4.2 2.8 2.8a1 1 0 0 0 1.4 0l1.4-1.4a1 1 0 0 0 0-1.4L11.2 12l6.8-6.8a2.5 2.5 0 0 0 3.5 3.5Z" />
                </svg>
              ) : (
                // 🏢 일반 공실 빌딩 SVG 아이콘
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
                  <line x1="9" y1="22" x2="9" y2="16" />
                  <line x1="15" y1="22" x2="15" y2="16" />
                  <line x1="9" y1="16" x2="15" y2="16" />
                  <path d="M8 6h2v2H8V6zm6 0h2v2h-2V6zm-6 5h2v2H8v-2zm6 0h2v2h-2v-2z" />
                </svg>
              )}
              {effectiveMode === "경매" ? `경공매 물건 ${visibleCount}건` : `검색된 공실 ${visibleCount}개`}
            </button>
            {effectiveMode !== "경매" && (
              <button
                onClick={() => {
                  if (!currentUser) {
                    alert("공실을 등록하려면 로그인이 필요합니다.\n로그인 페이지로 이동합니다.");
                    setIsAuthModalOpen(true);
                  } else {
                    router.push("/m/admin/vacancy/write");
                  }
                }}
                style={{
                  borderRadius: "28px",
                  background: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
                  color: "#fff",
                  border: "none",
                  boxShadow: "0 6px 20px rgba(29, 78, 216, 0.4)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "14px 20px",
                  gap: "4px",
                  whiteSpace: "nowrap",
                  transition: "all 0.25s cubic-bezier(0.25, 1, 0.5, 1), transform 0.15s ease",
                }}
                onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.92)"; }}
                onMouseUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
                onTouchStart={(e) => { e.currentTarget.style.transform = "scale(0.92)"; }}
                onTouchEnd={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
              >
                <span style={{ fontSize: "20px", fontWeight: 300, lineHeight: 1 }}>+</span>
                <span style={{ fontSize: "15px", fontWeight: 800 }}>
                  공실등록
                </span>
              </button>
            )}
          </div>
        )}

        {/* 내 위치 버튼 */}
        {mapLoaded && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (navigator.geolocation && kakaoMapRef.current) {
                setIsLocating(true);
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    const kakao = (window as any).kakao;
                    kakaoMapRef.current.panTo(new kakao.maps.LatLng(pos.coords.latitude, pos.coords.longitude));
                    kakaoMapRef.current.setLevel(5);
                    setIsLocating(false);
                  },
                  (err) => {
                    console.error("Geolocation error:", err);
                    setIsLocating(false);
                    handleLocationPermissionDenied();
                  },
                  { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
                );
              } else {
                handleLocationUnavailable();
              }
            }}
            style={{
              position: "absolute",
              top: "16px",
              right: "16px",
              zIndex: 20,
              background: "#fff",
              border: "1px solid #ddd",
              borderRadius: "8px",
              padding: "8px 12px",
              fontSize: "13px",
              fontWeight: 700,
              color: "#333",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
            }}
          >
            {isLocating ? (
              <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>
            )}
            내 위치
          </button>
        )}

        {/* 위치 검색 로딩 오버레이 */}
        {isLocating && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(255,255,255,0.85)", backdropFilter: "blur(4px)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
            <style>{`
              @keyframes pulseRing {
                0% { transform: scale(0.8); opacity: 0.5; }
                100% { transform: scale(1.5); opacity: 0; }
              }
            `}</style>
            <div style={{ position: "relative", width: "60px", height: "60px", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px" }}>
              <div style={{ position: "absolute", width: "100%", height: "100%", borderRadius: "50%", background: "#4b89ff", animation: "pulseRing 1.5s cubic-bezier(0.215, 0.61, 0.355, 1) infinite" }} />
              <div style={{ position: "relative", width: "32px", height: "32px", borderRadius: "50%", background: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.12)", border: "1px solid rgba(0,0,0,0.06)" }}>
                <style>{`
                  @keyframes spinCircleLocating {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                  }
                `}</style>
                <div style={{
                  width: 18,
                  height: 18,
                  border: "2.5px solid rgba(26, 115, 232, 0.15)",
                  borderTop: "2.5px solid #1a73e8",
                  borderRadius: "50%",
                  animation: "spinCircleLocating 0.8s linear infinite"
                }} />
              </div>
            </div>
            <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#1a2e50", marginBottom: "8px" }}>현재 위치를 찾고 있습니다</h3>
            <p style={{ fontSize: "14px", color: "#6b7280", textAlign: "center", lineHeight: 1.5 }}>
              GPS 상태에 따라<br/>수 초 정도 소요될 수 있습니다.
            </p>
          </div>
        )}
      </div>

      {/* 🌟 모바일 무료등록 오버레이 삭제됨 (지도가 바로 열리도록 처리) */}
    </div>
    </div>

      {/* 상세 패널 */}
      <div ref={detailPanelRef} className={`detail-panel ${selectedVacancy ? "open" : ""} ${isDirectView ? "direct-view" : ""}`} onClick={(e) => e.stopPropagation()} style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* 1. 다이렉트 뷰 로딩 중 UI (흰 화면 완전 방지) */}
        {isDirectView && (!selectedVacancy || detailLoading) && (
          <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#fff" }}>
            <div style={{ zIndex: 10, background: "#fff", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px" }}>
              <button onClick={goBack} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", marginLeft: "-4px" }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#111827", flex: 1 }}>공실 정보 로딩 중</h2>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
              <div style={{ width: 40, height: 40, border: "3px solid #f3f4f6", borderTop: "3px solid #1a73e8", borderRadius: "50%", animation: "spinCircleLocating 0.8s linear infinite" }} />
              <p style={{ fontSize: 15, fontWeight: 700, color: "#4b5563" }}>공실 상세 정보를 불러오고 있습니다...</p>
            </div>
          </div>
        )}

        {/* 2. 매물을 찾을 수 없는 경우 안내 UI */}
        {isDirectView && selectedVacancy?._notFound && !detailLoading && (
          <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#fff" }}>
            <div style={{ zIndex: 10, background: "#fff", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px" }}>
              <button onClick={goBack} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", marginLeft: "-4px" }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#111827", flex: 1 }}>안내</h2>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: "0 24px", textAlign: "center" }}>
              <div style={{ fontSize: 48 }}>🏢</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: "#111" }}>해당 공실을 찾을 수 없습니다</h3>
              <p style={{ fontSize: 14, color: "#666", lineHeight: 1.5 }}>이미 거래 완료되었거나 삭제된 공실입니다.</p>
              <button onClick={goBack} style={{ marginTop: 12, padding: "12px 24px", background: "#1a73e8", color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                이전 화면으로 돌아가기
              </button>
            </div>
          </div>
        )}

        {/* 3. 정상 상세 헤더 */}
        {selectedVacancy && !selectedVacancy._notFound && !detailLoading && (
          <div style={{ zIndex: 10, background: "#fff", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", position: "sticky", top: 0 }}>
            <button onClick={goBack} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", marginLeft: "-4px" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#111827", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {(() => {
                const isMyProperty = currentUser?.id && selectedVacancy.owner_id === currentUser.id;
                const isAuctionProperty = selectedVacancy.trade_type === "경매" || selectedVacancy.trade_type === "공매";
                const isDetailMasked = isAuctionProperty
                  ? userLevel < 1
                  : selectedVacancy.exposure_type === "부동산노출" && userLevel < 2 && !isMyProperty;
                return isDetailMasked ? "XX" : (getCleanAddrText(selectedVacancy) || "공실광고 상세");
              })()}
            </h2>
            {/* Action Buttons */}
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              {/* 찜하기 */}
              <button onClick={toggleBookmark} style={{ background: "none", border: "none", cursor: "pointer", padding: "0", display: "flex", alignItems: "center", color: isBookmarked ? "#1a73e8" : "#6b7280" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill={isBookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                </svg>
              </button>
              {/* 공유(전달) */}
              <div style={{ position: "relative" }} ref={shareDropdownRef}>
                <button onClick={() => setShowShareDropdown(!showShareDropdown)} style={{ background: "none", border: "none", cursor: "pointer", padding: "0", display: "flex", alignItems: "center", color: showShareDropdown ? "#1a73e8" : "#6b7280" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                  </svg>
                </button>
                {showShareDropdown && (
                  <div style={{ position: "absolute", top: "100%", right: 0, marginTop: "8px", background: "#fff", border: "1px solid #e0e0e0", borderRadius: "10px", boxShadow: "0 6px 24 rgba(0,0,0,0.15)", width: "200px", zIndex: 9999, overflow: "hidden" }}>
                    <button onClick={handleKakaoShare} style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", background: "none", border: "none", borderBottom: "1px solid #f0f0f0", cursor: "pointer", fontSize: "14px", color: "#333", fontWeight: 600 }}>
                      <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#FEE500", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="#3C1E1E"><path d="M12 3c-5.5 0-10 3.5-10 7.8 0 2.8 1.8 5.2 4.4 6.5l-1 3.7c-.1.3.3.6.5.4l4.3-2.9c.6.1 1.2.1 1.8.1 5.5 0 10-3.5 10-7.8S17.5 3 12 3z"></path></svg>
                      </div>
                      카카오톡 공유
                    </button>
                    <button onClick={handleCopyUrl} style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", background: "none", border: "none", cursor: "pointer", fontSize: "14px", color: "#333", fontWeight: 600 }}>
                      <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                      </div>
                      URL 복사
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {selectedVacancy && !selectedVacancy._notFound && !detailLoading && (
          <GongsilMobileDetailPanel
            selectedVacancy={selectedVacancy}
            isDirectView={isDirectView}
            goBack={goBack}
            isBookmarked={isBookmarked}
            toggleBookmark={toggleBookmark}
            showShareDropdown={showShareDropdown}
            setShowShareDropdown={setShowShareDropdown}
            shareDropdownRef={shareDropdownRef}
            handleKakaoShare={handleKakaoShare}
            handleCopyUrl={handleCopyUrl}
            detailScrollRef={detailScrollRef}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEndHandler={onTouchEndHandler}
            galleryIndex={galleryIndex}
            setGalleryIndex={setGalleryIndex}
            openGalleryFullscreen={openGalleryFullscreen}
            currentUser={currentUser}
            userLevel={userLevel}
            isAuthLoading={isAuthLoading}
            setIsAuthModalOpen={setIsAuthModalOpen}
            activeMode={activeMode}
            detailTab={detailTab}
            setDetailTab={setDetailTab}
            activeDetailTab={activeDetailTab}
            setActiveDetailTab={setActiveDetailTab}
            itemMapRef={itemMapRef}
            roadviewRef={roadviewRef}
            realtorFilter={realtorFilter}
            setRealtorFilter={setRealtorFilter}
            vacancies={detailVacancies}
            vacancyStackRef={vacancyStackRef}
            handleVacancyClick={handleVacancyClick}
            formatPrice={formatPrice}
            showCommission={showCommission}
          />
        )}
      </div>

      <GongsilMobileDrawerList
        selectedCluster={selectedCluster}
        showListView={showListView}
        goBack={goBack}
        activeMode={effectiveMode}
        listViewMode={listViewMode}
        visibleVacancies={visibleVacancies}
        filteredVacancies={listViewMode === "filter" ? visibleVacancies : filteredVacancies}
        currentUser={currentUser}
        userLevel={userLevel}
        showCommission={showCommission}
        setIsAuthModalOpen={setIsAuthModalOpen}
        handleVacancyClick={handleVacancyClick}
        formatPrice={formatPrice}
        listScrollRef={listScrollRef}
        agency={selectedCluster ? agencyPicked : null}
      />


      {/* 갤러리 풀스크린 모달 */}
      {showGalleryFullscreen && selectedVacancy?.images && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#000", zIndex: 10000, display: "flex", flexDirection: "column" }}>
          <div style={{ padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", color: "#fff" }}>
            <div style={{ fontSize: "15px", fontWeight: 600 }}>{galleryIndex + 1} / {selectedVacancy.images.length}</div>
            <button onClick={() => closeGalleryFullscreen()} style={{ background: "none", border: "none", color: "#fff", fontSize: "24px", cursor: "pointer", padding: "4px" }}>✕</button>
          </div>
          <div 
            style={{ flex: 1, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEndHandler}
          >
            <img 
              src={selectedVacancy.images[galleryIndex]} 
              style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} 
              alt="갤러리 확대" 
            />
            {selectedVacancy.images.length > 1 && (
              <>
                <button onClick={() => setGalleryIndex(Math.max(0, galleryIndex - 1))} style={{ position: "absolute", top: "50%", left: 0, transform: "translateY(-50%)", background: "none", color: "#fff", border: "none", fontSize: "36px", padding: "20px", cursor: "pointer" }}>〈</button>
                <button onClick={() => setGalleryIndex(Math.min(selectedVacancy.images.length - 1, galleryIndex + 1))} style={{ position: "absolute", top: "50%", right: 0, transform: "translateY(-50%)", background: "none", color: "#fff", border: "none", fontSize: "36px", padding: "20px", cursor: "pointer" }}>〉</button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 권한 인증 모달 */}
      {isAuthModalOpen && (
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          initialTab="login"
        />
      )}



    </div>
  );
}

export default function MobileGongsilPage() {
  return (
    <Suspense fallback={null}>
      <MobileGongsilContent />
    </Suspense>
  );
}
