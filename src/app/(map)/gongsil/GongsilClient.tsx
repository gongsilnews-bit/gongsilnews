"use client";

import { AptSiteContactCtx } from "./AptDetailPanel";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useMapFields } from "@/utils/useMapFields";
import { useSearchParams } from "next/navigation";
import { siteVacancyIntro } from "@/utils/vacancyIntro";
import { getVacancies, getAgencyInfo, getVacancyDetail, getVacanciesForMap, getVacancyByVacancyNo, getAuctionByMngNo, isNetworkVacancy } from "@/app/actions/vacancy";
import { searchMapPlaces, announceMapPin, levelFor } from "@/utils/mapAddressSearch";
import { getVacancyComments, createVacancyComment } from "@/app/actions/vacancyComments";
import { getVacancyUserData, toggleWishlistToDB, addRecentViewToDB } from "@/app/actions/vacancyUserData";
import { getPermissionLevel, isAdminRole } from "@/utils/permissionCheck";
import { handleLocationPermissionDenied, handleLocationUnavailable } from "@/utils/locationPermission";
import { mountKakaoRoadview } from "@/utils/kakaoRoadview";
import AuthModal from "@/components/AuthModal";
import BookmarkCategoryModal from "@/components/BookmarkCategoryModal";
import { getBookmarkCategories } from "@/app/actions/bookmark";

// Import modular components
import GongsilSidebar from "./GongsilSidebar";
import GongsilDetailPanel from "./GongsilDetailPanel";
import VacancyBalloon from "./VacancyBalloon";
import MyStarsBoard, { MY_DIM } from "./MyStarsBoard";
import KakaoMapView from "./KakaoMapView";
import WebCapture from "@/components/capture/WebCapture";
import GongsilFilterBar from "./GongsilFilterBar";
import GongsilListView from "./GongsilListView";
import { filterVacancies } from "./filterVacancies";
import ConditionChips from "./ConditionChips";
import { useGongsilFilterState } from "./useGongsilFilterState";
import {
  MAEMAE_SCALE,
  DEPOSIT_SCALE,
  RENT_SCALE,
  AREA_SCALE,
  YEAR_SCALE,
  UNIT_SCALE,
  getScaleIndex,
} from "./gongsilFilterScales";

// Import helpers and constants
import {
  type GroupTabId,
  GROUP_TABS,
  SINGLE_TYPE_GROUPS,
  RESALE_PILLS,
  isWholeBuildingPill,
  pcConditionCategory,
  pcWizardTabs,
  tradeTypesFor,
  pcOptionList,
  getGroupTab,
  groupTabsOf,
  groupOfVacancy,
  pillLabel,
  CATEGORY_CONFIG,
  CATEGORY_TO_PROPERTY_TYPE,
  PRICE_GRID,
  AREA_GRID,
  YEAR_GRID,
  UNIT_GRID,
  MAINT_PRESETS,
  getCleanAddrText,
  getPriceText,
  formatAmount,
  isApartmentType,
  getAuctionInfo,
  getJitteredCoords,
} from "./gongsilHelpers";
import { kakaoShareUrl } from "@/utils/kakaoShareUrl";
import NewsWideModal from "./NewsWideModal";
import Header from "@/components/Header";
import { ListModeHead, ListQuickMenu } from "./ListModeHead";
import { prepareSiteKakao } from "@/utils/siteKakao";
import { formatMoveIn } from "@/utils/moveIn";

/**
 * 중개사 홈페이지 공실네트워크 페이지에서 쓸 때 (2026-12-01 사장님, 계획서 docs/2026-12-01_realtor_homepage_renewal_plan.md 5)
 *  · 맨 위 줄은 그 부동산 머리줄(header) · 종류 탭에서 경매/공매·MY관심 빼기
 *  · 매물은 그 부동산 매물 + 공실네트워크 매물, 목록 맨 위에 내 매물 "추천"
 *  · 실거래가·분양·부동산·우리동네뉴스 층과 화면캡처는 없음 · 상세는 등록자정보 없이 연락은 홈페이지 주인
 *  공실뉴스 공실열람에서는 주지 않으므로 지금 그대로
 */
export type GongsilSiteMode = { ownerId: string; accent: string; contact: { name: string; phone: string; agency?: any; member?: any }; header: React.ReactNode; start?: { lat: number; lng: number } | null; title?: string; /** 주인이 [공실네트워크]에서 숨긴 종류 — 위쪽 칸에서도 뺀다 */ kindsOff?: string[]; /** 부동산 카카오 지도 키 */ kakaoKey?: string; /** 경매·공매 보이기 (기본 켜짐) */ auctionOn?: boolean; /** 물건열람신청을 받을 홈페이지 주소 */ subdomain?: string; /** 주인이 쓴 공통 소개글 */ commonIntro?: string };

export default function GongsilClient({ initialVacancies, ownerId, site }: { initialVacancies: any[]; ownerId?: string; site?: GongsilSiteMode }) {
  /* ── State & Refs ── */
  const searchParams = useSearchParams();
  const openWishlist = searchParams.get("tab") === "wish";
  const [dbVacancies, setDbVacancies] = useState<any[]>(() => {
    if (initialVacancies && initialVacancies.length > 0) {
      return initialVacancies.map((v: any) => ({
        ...v,
        images: v.images && v.images.length > 0
          ? v.images
          : (v.vacancy_photos
              ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
              : []),
      }));
    }
    return [];
  });

  // 홈페이지 공실네트워크: 처음부터 누른 종류(?kind=)로 연다 — 기본값(경매/공매)으로 먼저 열렸다가 바뀌며 깜빡였다 (2026-12-02)
  //  kind 가 없거나 숨긴 종류면 보이는 첫 종류. 공실뉴스 지도의 기억(마지막 칸)은 홈페이지에 가져오지 않는다
  const siteStartKind = site ? searchParams.get("kind") : null;
  const siteStartAuction = !!site && siteStartKind === "auction" && site.auctionOn !== false;
  const siteStartGroup: GroupTabId | null = site
    ? ((getGroupTab(siteStartKind) && !site.kindsOff?.includes(siteStartKind!) ? siteStartKind : GROUP_TABS.find((t) => !site.kindsOff?.includes(t.id))?.id || "apt") as GroupTabId)
    : null;
  const [activeCategory, setActiveCategory] = useState(() => {
    if (siteStartAuction) return "auction";
    if (siteStartGroup) return getGroupTab(siteStartGroup)?.base || "apart";
    if (openWishlist) return "wish";
    if (searchParams.get("netPick") === "sns") return "apart"; // 네트워크공실 가져오기 창은 일반 물건부터 (2026-12-10)
    const first = initialVacancies[0];
    if (first) {
      if (first.trade_type === "경매") return "auction";
      // 새 칸 나눔 (2026-11-17) — 단독/다가구·상가주택 매매처럼 큰 칸이 바뀌는 물건도 맞는 칸으로
      const g = groupOfVacancy(first);
      if (g) return g.group.base;
      const catEntry = Object.entries(CATEGORY_TO_PROPERTY_TYPE).find(
        ([, pType]) => pType === first.property_type
      );
      if (catEntry) return catEntry[0];
    }
    // 공실열람 메뉴 진입 시 언제나 매물이 가장 풍부한 '경매/공매' 탭이 기본으로 열림
    return "auction";
  });
  const [activePills, setActivePills] = useState<string[]>(() => {
    // 홈페이지: 처음 칸의 알약으로 시작 — 경매 알약으로 시작하면 칸을 맞추느라 칸이 오가며 지도를 계속 다시 불러왔다 (2026-12-02 긴급)
    if (siteStartAuction) return (CATEGORY_CONFIG["auction"]?.pills || []).filter((p) => p !== "오피스텔만 보기");
    if (siteStartGroup) return (getGroupTab(siteStartGroup)?.pills || []).filter((p) => p !== "오피스텔만 보기");
    if (openWishlist) return [];
    const first = initialVacancies[0];
    if (first) {
      if (first.trade_type === "경매") {
        const info = getAuctionInfo(first);
        return [info.category];
      } else {
        const g = groupOfVacancy(first);
        if (g) return [g.pill];
        if (first.sub_category) {
          return [first.sub_category];
        }
      }
    }
    const config = CATEGORY_CONFIG["auction"];
    if (config && config.pills) {
      return config.pills.filter((p) => p !== "오피스텔만 보기");
    }
    return ["아파트", "오피스텔", "단독/다가구", "빌라/주택", "상가/근생", "빌딩/사무실", "공장/창고", "토지"];
  });
  const [activeProperty, setActiveProperty] = useState<string | number | null>(() => {
    return initialVacancies[0]?.id || null;
  });
  const [prevPropertyId, setPrevPropertyId] = useState<string | number | null>(null);
  const [showDetail, setShowDetail] = useState(!openWishlist);
  const [activeDetailTab, setActiveDetailTab] = useState<
    "info" | "realtor" | "auction_detail" | "auction_property" | "auction_bid" | "auction_market"
  >(() => {
    const first = initialVacancies[0];
    if (first && first.trade_type === "경매") {
      return "auction_detail";
    }
    return "info";
  });
  const [showDetailFilters, setShowDetailFilters] = useState(false);
  const [activeFilterDropdown, setActiveFilterDropdown] = useState<string | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [showShareDropdown, setShowShareDropdown] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isAuctionMode, setIsAuctionMode] = useState(() => {
    if (site) return siteStartAuction;
    if (openWishlist) return false;
    if (searchParams.get("netPick") === "sns") return false;
    const first = initialVacancies[0];
    if (first) {
      return first.trade_type === "경매";
    }
    return true;
  });
  const [activeMode, setActiveMode] = useState<"공실" | "분양" | "경매">(() => {
    if (site) return siteStartAuction ? "경매" : "공실";
    if (openWishlist) return "공실";
    const first = initialVacancies[0];
    if (first) {
      return first.trade_type === "경매" ? "경매" : "공실";
    }
    return "경매";
  });
  const shareDropdownRef = useRef<HTMLDivElement>(null);
  // 위쪽 칸(GROUP_TABS) — 아파트 · 오피스텔 · 빌라/주택 … 공장/토지/기타 (2026-11-17 사장님: 9칸으로 나눔)
  //  activeCategory 는 예전 큰 칸(apart·villa·one·biz) 그대로 두고 상세 검색조건을 거기서 가져온다. 칸은 groupTab 으로
  const [groupTab, setGroupTab] = useState<GroupTabId>(() => siteStartGroup || groupOfVacancy(initialVacancies[0] || {})?.group.id || "apt");
  useEffect(() => {
    if (site) return; // 홈페이지는 공실뉴스 지도에서 마지막으로 본 칸을 가져오지 않는다
    try {
      const saved = sessionStorage.getItem("gongsil_group");
      if (getGroupTab(saved)) setGroupTab(saved as GroupTabId);
      else if (sessionStorage.getItem("gongsil_aptkind") === "offi") setGroupTab("offi");
    } catch {}
  }, []);
  useEffect(() => {
    const tabs = groupTabsOf(activeCategory);
    if (tabs.length === 0) return;
    // 예전 [건물/빌딩] 알약(빌딩·건물(통) 칸) 저장값 — 매매 아닌 거래만 골라 두었으면 [건물 통임대], 아니면 [빌딩/건물 매매] 칸 전부
    if (activePills.includes("건물/빌딩")) {
      const rentOnly = filterTradeTypes.length > 0 && !filterTradeTypes.includes("매매");
      const to = getGroupTab(rentOnly ? "office" : "bldg")!;
      setActiveCategory(to.base); setGroupTab(to.id); setActivePills(rentOnly ? ["건물 통임대"] : to.pills);
      return;
    }
    const cur = tabs.find((t) => t.id === groupTab);
    const fits = (t: (typeof tabs)[number]) => activePills.length > 0 && activePills.every((p) => t.pills.includes(p));
    // ① 지금 칸에 알약이 다 맞으면 그대로 ② 알약이 다 들어가는 칸 ③ 알약 하나라도 들어 있는 칸(예전 큰 칸 알약이 섞여 저장된 경우)
    let g = cur && fits(cur) ? cur : tabs.find(fits) || tabs.find((t) => activePills.some((p) => t.pills.includes(p)));
    if (!g) {
      g = cur || tabs[0];
      // 이 큰 칸의 예전 알약(예: 신축/분양 시절 "아파트" · 아파트·오피스텔 시절 "기타")이면 이 칸 알약 전부로
      const oldPills = CATEGORY_CONFIG[activeCategory]?.pills || [];
      if (activePills.length > 0 && activePills.every((p) => oldPills.includes(p))) {
        if (g.id !== groupTab) setGroupTab(g.id);
        setActivePills(g.pills.filter((p) => p !== "오피스텔만 보기"));
        return;
      }
      // 다른 큰 칸의 칸 알약이면 그 칸으로 (예: 없앤 전원주택/토지 칸에 저장된 [토지] → 공장/토지/기타)
      const other = activePills.length > 0 ? GROUP_TABS.find((t) => t.base !== activeCategory && activePills.every((p) => t.pills.includes(p))) : undefined;
      if (other) { setActiveCategory(other.base); setGroupTab(other.id); return; }
      // 칸에 없는 알약뿐(바로가기 sub_category 등) — 그대로 둔다
      if (g.id !== groupTab) setGroupTab(g.id);
      return;
    }
    if (g.id !== groupTab) setGroupTab(g.id);
    // 이 칸에 없는 알약은 빼고, 다 빠지면 이 칸 알약 전부
    const keep = activePills.filter((p) => g!.pills.includes(p));
    if (keep.length !== activePills.length) setActivePills(keep.length ? keep : g.pills.filter((p) => p !== "오피스텔만 보기"));
  }, [activeCategory, activePills, groupTab]); // eslint-disable-line react-hooks/exhaustive-deps
  // 아파트 · 오피스텔 · 상가 칸은 알약을 숨기므로 늘 그 칸 알약 전부 — 예전에 일부만(예: [기타]만) 저장된 것도 전부로 (숨은 필터에 갇히지 않게)
  useEffect(() => {
    const g = getGroupTab(groupTab);
    if (!g || g.base !== activeCategory || !SINGLE_TYPE_GROUPS.includes(g.id)) return;
    const all = g.pills.filter((p) => p !== "오피스텔만 보기");
    if (all.length !== activePills.length || !all.every((p) => activePills.includes(p))) setActivePills(all);
  }, [activeCategory, activePills, groupTab]);

  useMapFields("pc-gongsil-category", { activeCategory, groupTab, activePills, activeMode, isAuctionMode }, { activeCategory: setActiveCategory, groupTab: (v: string) => { if (getGroupTab(v)) setGroupTab(v as GroupTabId); }, activePills: setActivePills, activeMode: setActiveMode, isAuctionMode: setIsAuctionMode }, !site);

  const [wishTab, setWishTab] = useState<"wish" | "recent">("wish");
  const [recentViews, setRecentViews] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [wishlistData, setWishlistData] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null | "ALL">("ALL");

  // 폴더 이동 모달 상태
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [selectedVacancyId, setSelectedVacancyId] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userLevelRaw, setUserLevel] = useState<number>(0);
  // 홈페이지(손님용)는 로그인과 상관없이 늘 손님 기준 — 로컬은 공실뉴스 로그인이 같이 따라와 잠금이 풀려 보였다 (2026-12-02)
  const userLevel = site ? 0 : userLevelRaw;
  const isSuperAdmin =
    Boolean(
      (userLevel >= 5 || isAdminRole(currentUser?.role)) &&
      currentUser?.role !== "REALTOR" &&
      currentUser?.role !== "부동산회원" &&
      currentUser?.role !== "부동산관리자"
    ) || currentUser?.email === "gongsilmarketing@gmail.com";
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSecret, setIsSecret] = useState(true);
  const [replyTarget, setReplyTarget] = useState<any>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [realtorTradeType, setRealtorTradeType] = useState<string>("전체");

  // 필터 상태 한 묶음 — 3줄 검색조건 칩(ConditionChips)과 상세검색 창이 같이 쓴다
  const filterState = useGongsilFilterState();
  const {
    filterTradeTypes, setFilterTradeTypes, tempFilterTradeTypes, setTempFilterTradeTypes,
    tempMaemaeMin, setTempMaemaeMin, tempMaemaeMax, setTempMaemaeMax,
    tempDepositMin, setTempDepositMin, tempDepositMax, setTempDepositMax,
    tempRentMin, setTempRentMin, tempRentMax, setTempRentMax,
    filterAuctionDiscount, setFilterAuctionDiscount, filterAuctionBidCount, setFilterAuctionBidCount,
    filterAuctionStartDate, setFilterAuctionStartDate,
    filterAuctionAppraisalMin, setFilterAuctionAppraisalMin, filterAuctionAppraisalMax, setFilterAuctionAppraisalMax,
    filterAuctionBidPriceMin, setFilterAuctionBidPriceMin, filterAuctionBidPriceMax, setFilterAuctionBidPriceMax,
    sliderInteractions, setSliderInteractions, roomBathInteractions, setRoomBathInteractions,
    appliedMaemaeMin, setAppliedMaemaeMin, appliedMaemaeMax, setAppliedMaemaeMax,
    appliedDepositMin, setAppliedDepositMin, appliedDepositMax, setAppliedDepositMax,
    appliedRentMin, setAppliedRentMin, appliedRentMax, setAppliedRentMax,
    popoverSearchKeyword, setPopoverSearchKeyword, filterSearchKeyword, setFilterSearchKeyword,
    filterPriceMin, setFilterPriceMin, filterPriceMax, setFilterPriceMax,
    filterAreaMin, setFilterAreaMin, filterAreaMax, setFilterAreaMax, filterMaintIdx, setFilterMaintIdx,
    filterRoomCount, setFilterRoomCount, filterBathCount, setFilterBathCount,
    filterDirection, setFilterDirection, filterParking, setFilterParking,
    filterYearMin, setFilterYearMin, filterYearMax, setFilterYearMax,
    filterUnitMin, setFilterUnitMin, filterUnitMax, setFilterUnitMax,
    filterFloor, setFilterFloor, filterSaleStage, setFilterSaleStage,
    filterSaleType, setFilterSaleType, filterOptions, setFilterOptions,
    filterOwnerRole, setFilterOwnerRole, filterCommissionType, setFilterCommissionType,
    filterThemes, setFilterThemes,
  } = filterState;
  const [savedCategoryAlerts, setSavedCategoryAlerts] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const saved = localStorage.getItem("gongsil_saved_category_alerts");
    if (saved) {
      try {
        setSavedCategoryAlerts(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const handleToggleCategoryAlert = (cat: string) => {
    setSavedCategoryAlerts((prev) => {
      const isCurrentlySaved = prev[cat];
      const updated = { ...prev, [cat]: !isCurrentlySaved };
      localStorage.setItem("gongsil_saved_category_alerts", JSON.stringify(updated));
      
      if (!isCurrentlySaved) {
        setToastMessage(`${CATEGORY_CONFIG[cat]?.name || "해당"} 카테고리의 맞춤 필터 조건이 알림으로 등록되었습니다.`);
      } else {
        setToastMessage(`${CATEGORY_CONFIG[cat]?.name || "해당"} 카테고리의 알림 등록이 해제되었습니다.`);
      }
      return updated;
    });
  };

  const [activeSection, setActiveSection] = useState<string>("거래유형");
  const [isFilterCollapsed, setIsFilterCollapsed] = useState<boolean>(false);
  const [filterOffset, setFilterOffset] = useState({ x: 0, y: 0 });
  const [isDraggingFilter, setIsDraggingFilter] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const offsetStartRef = useRef({ x: 0, y: 0 });
  const scrollDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDragStart = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (
      target.tagName === "INPUT" ||
      target.tagName === "BUTTON" ||
      target.tagName === "SPAN" ||
      target.tagName === "A" ||
      target.closest(".dual-slider-container")
    ) {
      return;
    }
    setIsDraggingFilter(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    offsetStartRef.current = { ...filterOffset };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingFilter) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setFilterOffset({
        x: offsetStartRef.current.x + dx,
        y: offsetStartRef.current.y + dy,
      });
    };
    const handleMouseUp = () => {
      if (isDraggingFilter) {
        setIsDraggingFilter(false);
      }
    };
    if (isDraggingFilter) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDraggingFilter]);

  useEffect(() => {
    setFilterOffset({ x: 0, y: 0 });
  }, [activeFilterDropdown]);


  const [selectedClusterIds, setSelectedClusterIds] = useState<string[] | null>(null);
  // 지도 [부동산]에서 사무소를 고르면 — 왼쪽 목록에 그 사무소 공실 전부 (지도 화면과 상관없이, AgencyLayer · 2026-11-04 사장님)
  const [wishDetailOn, setWishDetailOn] = useState(false);
  useEffect(() => { if (activeCategory === "wish") { setWishDetailOn(false); setShowDetail(false); } }, [activeCategory]); // eslint-disable-line react-hooks/exhaustive-deps
  const dbVacanciesRef = useRef<any[]>([]);
  dbVacanciesRef.current = dbVacancies;
  // 사무소를 누르면 — 위에서 고른 종류(빌라·주택 등)·지도 범위와 상관없이 그 부동산이 올린 공실 전부 (2026-11-05 사장님: "부동산이 올린 건 다 볼 수 있게")
  const [agencyVacs, setAgencyVacs] = useState<any[] | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const a = (e as CustomEvent).detail as { ownerId: string } | null;
      if (!a) { setSelectedClusterIds(null); setAgencyVacs(null); return; }
      setSelectedClusterIds(dbVacanciesRef.current.filter((v) => v.owner_id === a.ownerId).map((v) => String(v.id)));
      setAgencyVacs(dbVacanciesRef.current.filter((v) => v.owner_id === a.ownerId)); // 먼저 가진 것으로, 아래에서 전부 받아 바꾼다
      void getVacanciesForMap({ ownerId: String(a.ownerId), is_auction: false }).then((res) => {
        if (res.success && Array.isArray(res.data)) setAgencyVacs(res.data);
      }).catch(() => {});
      setShowDetail(false);
    };
    // 사무소 화면을 닫으면(지도 공실을 누를 때 포함) 사무소 공실 묶음도 푼다 — 안 풀면 공실을 눌러도 왼쪽은 사무소 공실 그대로 (11-23)
    const off = () => setAgencyVacs(null);
    window.addEventListener("gs-agency-open", on);
    window.addEventListener("gs-agency-close", off);
    return () => { window.removeEventListener("gs-agency-open", on); window.removeEventListener("gs-agency-close", off); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 사무소 공실 묶음은 사무소 카드가 열려 있을 때만 (11-23 사장님: "지도를 움직이면 왼쪽은 언제나 지금 보이는 지도 공실")
  //  고른 것이 풀리면(지도 끌기·확대·축소·빈 곳·또 누르기) 같이 풀고, 위 종류 칸을 바꾸면 사무소 카드도 닫는다
  useEffect(() => { if (selectedClusterIds === null) setAgencyVacs(null); }, [selectedClusterIds]);
  const agencyVacsRef = useRef<any[] | null>(null);
  agencyVacsRef.current = agencyVacs;
  useEffect(() => {
    if (!agencyVacsRef.current) return;
    window.dispatchEvent(new CustomEvent("gs-agency-open", { detail: null }));
    window.dispatchEvent(new CustomEvent("gs-agency-close"));
  }, [activeCategory]);
  const [mapBounds, setMapBounds] = useState<any>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(6);
  const [selectedRegion, setSelectedRegion] = useState<{ sido: string; gugun: string; dong: string } | null>(null);
  const [mapCenterRegion, setMapCenterRegion] = useState<{ sido: string; gugun: string; dong: string } | null>(null);
  const [visibleCount, setVisibleCount] = useState(30);
  const [isFetchingVacancies, setIsFetchingVacancies] = useState(false);
  const fetchingLoadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const beginFetchingIndicator = () => {
    if (fetchingLoadingTimerRef.current) clearTimeout(fetchingLoadingTimerRef.current);
    fetchingLoadingTimerRef.current = setTimeout(() => setIsFetchingVacancies(true), 200);
  };

  const endFetchingIndicator = () => {
    if (fetchingLoadingTimerRef.current) {
      clearTimeout(fetchingLoadingTimerRef.current);
      fetchingLoadingTimerRef.current = null;
    }
    setIsFetchingVacancies(false);
  };

  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [agencyInfo, setAgencyInfo] = useState<any>(null);
  const detailHistoryInitializedRef = useRef(false);

  // Lazy Loading Detail Map
  const [fullDetailsMap, setFullDetailsMap] = useState<Record<string, any>>({});

  const itemMapRef = useRef<HTMLDivElement>(null);
  const roadviewRef = useRef<HTMLDivElement>(null);
  const kakaoMapRef = useRef<any>(null);
  const skipNextBboxFetchRef = useRef(false);

  useEffect(() => {
    const currentState = window.history.state || {};
    window.history.replaceState({ ...currentState, gongsilView: "list" }, "", window.location.href);
    if (showDetail && activeProperty !== null) {
      window.history.pushState({ gongsilView: "detail" }, "", window.location.href);
    }
    detailHistoryInitializedRef.current = true;

    const handlePopState = (event: PopStateEvent) => {
      const view = event.state?.gongsilView;
      if (view === "gallery") {
        setShowGalleryModal(false);
        setShowDetail(true);
      } else if (view === "detail") {
        setShowGalleryModal(false);
        setShowDetail(true);
      } else {
        setShowGalleryModal(false);
        setShowDetail(false);
        setFilterSearchKeyword("");
        setPopoverSearchKeyword("");
        if (typeof window !== "undefined") {
          const currentUrl = new URL(window.location.href);
          if (currentUrl.searchParams.has("id")) {
            currentUrl.searchParams.delete("id");
            window.history.replaceState({ gongsilView: "list" }, "", currentUrl.toString());
          }
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!detailHistoryInitializedRef.current || showGalleryModal) return;
    if (showDetail && window.history.state?.gongsilView === "list") {
      window.history.pushState({ ...window.history.state, gongsilView: "detail" }, "", window.location.href);
    }
  }, [showDetail, showGalleryModal]);

  useEffect(() => {
    if (activeFilterDropdown === "거래유형" || activeFilterDropdown === "거래방식") {
      setTempFilterTradeTypes(filterTradeTypes);
      setTempMaemaeMin(appliedMaemaeMin);
      setTempMaemaeMax(appliedMaemaeMax);
      setTempDepositMin(appliedDepositMin);
      setTempDepositMax(appliedDepositMax);
      setTempRentMin(appliedRentMin);
      setTempRentMax(appliedRentMax);
    }
  }, [activeFilterDropdown]);

  // 상세검색의 임시 금액값도 슬라이더를 움직이는 즉시 실제 목록 필터에 반영한다.
  useEffect(() => {
    setFilterTradeTypes(tempFilterTradeTypes);
    setAppliedMaemaeMin(tempMaemaeMin);
    setAppliedMaemaeMax(tempMaemaeMax);
    setAppliedDepositMin(tempDepositMin);
    setAppliedDepositMax(tempDepositMax);
    setAppliedRentMin(tempRentMin);
    setAppliedRentMax(tempRentMax);
  }, [tempFilterTradeTypes, tempMaemaeMin, tempMaemaeMax, tempDepositMin, tempDepositMax, tempRentMin, tempRentMax]);

  // Set initial data and ref
  useEffect(() => {
    if (initialVacancies && initialVacancies.length > 0) {
      const withImages = initialVacancies.map((v: any) => ({
        ...v,
        images: v.vacancy_photos
          ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
          : [],
      }));
      setDbVacancies(withImages);
    }
  }, [initialVacancies]);

  // 💡 Bbox(지도의 경계면) 변화 시 Supabase 실시간 Bbox 데이터 패치 적용 (성능 60fps 극대화)
  useEffect(() => {
    if (!mapBounds) return;

    // URL 파라미터 진입 시 panTo로 인한 불필요한 bbox fetch 스킵 (깜빡임 방지)
    if (skipNextBboxFetchRef.current) {
      skipNextBboxFetchRef.current = false;
      return;
    }

    const fetchBboxVacancies = async () => {
      beginFetchingIndicator();
      try {
        const sw = mapBounds.getSouthWest();
        const ne = mapBounds.getNorthEast();

        const swLat = sw.getLat();
        const swLng = sw.getLng();
        const neLat = ne.getLat();
        const neLng = ne.getLng();

        // Server Action 호출하여 범위 내 매물만 초고속 fetch
        const res = await getVacanciesForMap({
          bbox: { swLat, swLng, neLat, neLng },
          ownerId,
          // 홈페이지: 경매/공매 칸이면 경매·공매만 (공개 정보 — 주인 매물 조건 없이), 아니면 주인·공실네트워크 매물 (2026-12-02)
          ...(site ? (isAuctionMode && site.auctionOn !== false ? { is_auction: true } : { siteOwnerId: site.ownerId, is_auction: false }) : {}),
        });

        if (res.success && res.data) {
          const withImages = res.data.map((v: any) => ({
            ...v,
            images: v.vacancy_photos
              ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
              : [],
          }));
          // Bbox 조회 결과는 교체하지 않고 기존 캐시와 병합한다.
          // 상세주소 비공개 매물은 대표 좌표가 실제 좌표와 다를 수 있어, 줌인 시 재조회 결과에서 누락될 수 있다.
          setDbVacancies((prev) => {
            const nextById = new Map(prev.map((item) => [String(item.id), item]));
            withImages.forEach((item: any) => nextById.set(String(item.id), item));
            return Array.from(nextById.values());
          });
        }
      } catch (err) {
        console.error("Failed to fetch bbox vacancies:", err);
      } finally {
        endFetchingIndicator();
      }
    };

    fetchBboxVacancies();
  }, [mapBounds, site ? isAuctionMode : false]); // eslint-disable-line react-hooks/exhaustive-deps — 홈페이지는 경매 칸으로 바꾸면 다시 불러온다

  useEffect(() => {
    let localRecent: any[] = [];
    const savedRecent = localStorage.getItem("gongsil_recent_views");
    if (savedRecent) {
      try {
        localRecent = JSON.parse(savedRecent);
        setRecentViews(localRecent);
      } catch (e) {}
    }

    if (currentUser) {
      getVacancyUserData(currentUser.id).then((res) => {
        if (res.success) {
          const mergedWish = Array.from(new Set([...(res.wishlist || [])]));
          const mergedRecent = Array.from(new Set([...(res.recentViews || []), ...localRecent])).slice(0, 50);

          setWishlist(mergedWish);
          setWishlistData(res.wishlistData || []);
          setRecentViews(mergedRecent);
          localStorage.setItem("gongsil_recent_views", JSON.stringify(mergedRecent));
        }
      });
      getBookmarkCategories(currentUser.id, "VACANCY").then((res) => {
        if (res.success) setCategories(res.categories || []);
      });
    } else {
      setWishlist([]); // 로그아웃 시 찜 목록 초기화
      setWishlistData([]);
      setCategories([]);
    }
  }, [currentUser, showCategoryModal]);

  useEffect(() => {
    if (activeProperty) {
      setRecentViews((prev) => {
        const id = activeProperty;
        const newViews = [id, ...prev.filter((x) => x !== id)].slice(0, 50);
        localStorage.setItem("gongsil_recent_views", JSON.stringify(newViews));
        return newViews;
      });
      if (currentUser) {
        addRecentViewToDB(currentUser.id, String(activeProperty));
      }
    }
  }, [activeProperty, currentUser]);

  useEffect(() => {
    if (site) { if (site.title) document.title = site.title; return; } // 홈페이지 공실네트워크는 그 부동산 제목 그대로
    document.title = isAuctionMode ? "경/공매 | 공실뉴스" : "공실네트워크 | 공실뉴스";
  }, [isAuctionMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleWishlist = (id: any) => {
    if (!currentUser) {
      setToastMessage("관심공실로 등록하시려면 로그인이 필요합니다.");
      setIsAuthModalOpen(true);
      return;
    }

    const isWished = wishlist.includes(id);
    setToastMessage(isWished ? "찜을 해제했습니다." : "찜했습니다.");

    setWishlist((prev) => {
      return isWished ? prev.filter((x) => x !== id) : [id, ...prev];
    });

    toggleWishlistToDB(currentUser.id, String(id), !isWished);
  };

  // 지도·목록의 ★ (stars.ts) — 공실 찜은 여기 wishlist 를 그대로 쓴다 (2026-11-04 사장님)
  useEffect(() => { window.dispatchEvent(new CustomEvent("gs-vacancy-stars", { detail: wishlist.map(String) })); }, [wishlist]);
  const toggleWishRef = useRef(toggleWishlist); toggleWishRef.current = toggleWishlist;
  useEffect(() => {
    const star = (e: Event) => {
      const id = String((e as CustomEvent).detail);
      const v = dbVacanciesRef.current.find((x) => String(x.id) === id);
      toggleWishRef.current(v ? v.id : id);
    };
    const login = (e: Event) => { setToastMessage(String((e as CustomEvent).detail || "로그인이 필요합니다.")); setIsAuthModalOpen(true); };
    const toast = (e: Event) => setToastMessage(String((e as CustomEvent).detail || ""));
    window.addEventListener("gs-vacancy-star", star);
    window.addEventListener("gs-need-login", login);
    window.addEventListener("gs-toast", toast);
    return () => { window.removeEventListener("gs-vacancy-star", star); window.removeEventListener("gs-need-login", login); window.removeEventListener("gs-toast", toast); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const vacancyFilterOptions = {
    dbVacancies,
    activeCategory,
    activeGroup: groupTab,
    activePills,
    filterTradeTypes,
    appliedMaemaeMin,
    appliedMaemaeMax,
    appliedDepositMin,
    appliedDepositMax,
    appliedRentMin,
    appliedRentMax,
    filterPriceMin,
    filterPriceMax,
    filterAreaMin,
    filterAreaMax,
    filterMaintIdx,
    filterRoomCount,
    filterBathCount,
    filterDirection,
    filterParking,
    filterYearMin,
    filterYearMax,
    filterUnitMin,
    filterUnitMax,
    filterOwnerRole,
    filterFloor,
    filterOptions,
    filterCommissionType,
    filterThemes,
    filterSearchKeyword,
    wishTab,
    recentViews,
    wishlist,
    wishlistData,
    selectedCategoryId,
    isAuctionMode,
    filterAuctionAppraisalMin,
    filterAuctionAppraisalMax,
    filterAuctionBidPriceMin,
    filterAuctionBidPriceMax,
    filterAuctionDiscount,
    filterAuctionBidCount,
    filterAuctionStartDate,
  };
  const filteredVacancies = React.useMemo(() => filterVacancies(vacancyFilterOptions), [vacancyFilterOptions]);
  // [리스트검색] 화면 (2026-12-06) — 켜질 때 지도검색에서 보던 자리로 연다
  const [listMode, setListMode] = useState(false);
  const [listSearch, setListSearch] = useState(""); // 블럭지도검색 머리줄 검색칸 (2026-12-10)
  const listOn = listMode && !site && activeCategory !== "wish";
  // 블럭지도검색엔 신축/분양/재건축 · 경매/공매 칸이 없다 — 그 칸에서 들어오면 [전체]로 (2026-12-10 사장님)
  useEffect(() => { if (listOn && (activeCategory === "sale" || activeCategory === "auction")) handleCategoryChange("all"); }, [listOn, activeCategory]); // eslint-disable-line react-hooks/exhaustive-deps
  const [wideId, setWideId] = useState<string | null>(null);
  const closeWide = useCallback(() => setWideId(null), []);
  const [listStart, setListStart] = useState<{ lat: number; lng: number; level: number } | null>(null);

  // Reset pagination whenever the filtered list or cluster selection substantially changes
  const prevFilteredLenRef = useRef(filteredVacancies.length);
  const prevClusterIdsRef = useRef(selectedClusterIds);
  if (
    filteredVacancies.length !== prevFilteredLenRef.current ||
    selectedClusterIds !== prevClusterIdsRef.current
  ) {
    prevFilteredLenRef.current = filteredVacancies.length;
    prevClusterIdsRef.current = selectedClusterIds;
    if (visibleCount !== 30) {
      setVisibleCount(30);
    }
  }

  // ── 지도 범위 / 클러스터 선택 적용 ──
  const displayVacancies = React.useMemo(() => {
    let filtered = filteredVacancies;

    // MY관심공실인 경우, 지도 범위와 상관없이 모든 대상 항목을 그대로 보여줍니다.
    if (activeCategory === "wish") {
      return filtered;
    }
    // 사무소 공실 보기 — 종류·지역·지도 범위와 상관없이 그 부동산 공실 전부
    if (agencyVacs) return agencyVacs;

    if (selectedRegion) {
      filtered = filtered.filter((v) => {
        if (selectedRegion.sido && selectedRegion.sido !== "시/도 선택" && selectedRegion.sido !== "-") {
          const vSido = v.sido || "";
          const matchSido =
            vSido.includes(selectedRegion.sido) ||
            selectedRegion.sido.includes(vSido) ||
            selectedRegion.sido.substring(0, 2) === vSido.substring(0, 2);
          if (!matchSido) return false;
        }
        if (selectedRegion.gugun && selectedRegion.gugun !== "-") {
          const vGugun = v.sigungu || "";
          const matchGugun = vGugun.includes(selectedRegion.gugun) || selectedRegion.gugun.includes(vGugun);
          if (!matchGugun) return false;
        }
        if (selectedRegion.dong && selectedRegion.dong !== "-") {
          const vDong = v.dong || "";
          const matchDong = vDong.includes(selectedRegion.dong) || selectedRegion.dong.includes(vDong);
          if (!matchDong) return false;
        }
        return true;
      });
    } else if (selectedClusterIds) {
      filtered = filtered.filter((v) => selectedClusterIds.includes(String(v.id)));
    } else if (mapBounds && (window as any).kakao?.maps) {
      filtered = filtered.filter((v) => {
        const displayCoords = getJitteredCoords(v, zoomLevel <= 5);
        if (!displayCoords.lat || !displayCoords.lng) return false;
        const pos = new (window as any).kakao.maps.LatLng(displayCoords.lat, displayCoords.lng);
        return mapBounds.contain(pos);
      });
    }
    return filtered;
  }, [filteredVacancies, selectedClusterIds, mapBounds, activeCategory, selectedRegion, zoomLevel, agencyVacs]);

  const showArticleOnMap = useCallback((prop: any) => {
    // 대표님 지침: 리스트/매물 선택 시 지도가 강제로 움직이지 않도록 완전 고정
  }, []);

  // 보류된 지도 이동 좌표 (비동기 핸들러 → 지도 로딩 후 실행용, useState로 re-render 트리거)
  const [pendingPan, setPendingPan] = useState<{ lat: number; lng: number } | null>(null);

  // Handle ?id=X from main page navigation
  const idParamHandledRef = useRef<string | null>(initialVacancies[0] ? String(initialVacancies[0].id) : null);
  const idParamMapPannedRef = useRef<string | null>(initialVacancies[0] ? String(initialVacancies[0].id) : null);
  useEffect(() => {
    const idParam = searchParams.get("id");
    if (idParam && idParamHandledRef.current !== idParam) {
      const loadDirectVacancy = async () => {
        // First check if it's already in dbVacancies
        let target = dbVacancies.find((v) => String(v.id) === String(idParam));
        if (!target) {
          const res = await getVacancyDetail(idParam);
          // 내 홈페이지 전용 공실 — 올린 사람이 아니면 공실뉴스에서 보이지 않고 그 부동산 홈페이지로 (2026-11-05)
          // 홈페이지 공실네트워크에서 그 홈페이지 주인 물건이면 넘기지 않는다 — 뉴스·SNS자동화 캡처 창이 공실뉴스 상세로 넘어가 덮이던 것 (2026-12-10)
          if (res.success && res.data && String(res.data.exposure_type || "").replace(/\s/g, "") === "홈페이지전용" && String(res.data.owner_id) !== String(currentUser?.id || "") && !(site && String(res.data.owner_id) === String(site.ownerId))) {
            idParamHandledRef.current = idParam;
            const { homepageOnlyRedirect } = await import("@/app/actions/homepage");
            const r = await homepageOnlyRedirect(String(idParam));
            if (r.url) window.location.replace(r.url);
            return;
          }
          if (res.success && res.data) {
            target = res.data;
            setDbVacancies((prev) => {
              if (prev.some((v) => String(v.id) === String(idParam))) return prev;
              return [...prev, target];
            });
          }
        }

        if (target) {
          idParamHandledRef.current = idParam; // 동일 id에 대해 반복 실행 방지
          setActiveProperty(target.id);
          setShowDetail(true);

          // 경매 물건은 auction 카테고리로 정확히 라우팅
          if (target.trade_type === "경매") {
            setActiveCategory("auction");
            setIsAuctionMode(true);
            setActiveMode("경매");
            setActiveDetailTab("auction_detail");
            localStorage.setItem("gongsil_category", "auction");
            // pills 설정 (저장된 것 또는 기본값) — pills가 비어있으면 filteredVacancies가 []을 반환
            const savedPills = localStorage.getItem("gongsil_pills_auction");
            let pills: string[] = [];
            if (savedPills) { try { pills = JSON.parse(savedPills); } catch {} }
            if (pills.length === 0) {
              const c = CATEGORY_CONFIG["auction"];
              pills = c?.pills || [];
            }
            setActivePills(pills);
            localStorage.setItem("gongsil_pills", JSON.stringify(pills));
          } else {
            setActiveDetailTab("info");
            // 새 칸 나눔 (2026-11-17) — 물건이 들어갈 칸·알약으로 (단독/다가구·상가주택 매매 등)
            const tg = groupOfVacancy(target);
            if (tg) {
              setActiveCategory(tg.group.base);
              setGroupTab(tg.group.id);
              setIsAuctionMode(false);
              setActiveMode("공실");
              setActivePills([tg.pill]);
              localStorage.setItem("gongsil_pills", JSON.stringify([tg.pill]));
              sessionStorage.setItem("gongsil_category", tg.group.base);
            }
            const catEntry = tg ? undefined : Object.entries(CATEGORY_TO_PROPERTY_TYPE).find(
              ([, pType]) => pType === target.property_type
            );
            if (catEntry) {
              setActiveCategory(catEntry[0]);
              setIsAuctionMode(false);
              setActiveMode("공실");
              // pills 설정 (저장된 것 또는 기본값)
              const savedPills = localStorage.getItem(`gongsil_pills_${catEntry[0]}`);
              let pills: string[] = [];
              if (savedPills) { try { pills = JSON.parse(savedPills); } catch {} }
              if (pills.length === 0) {
                pills = target.sub_category ? [target.sub_category] : (CATEGORY_CONFIG[catEntry[0]]?.pills || []);
              }
              setActivePills(pills);
              localStorage.setItem("gongsil_pills", JSON.stringify(pills));
              sessionStorage.setItem("gongsil_category", catEntry[0]);
            }
          }

          if (target.lat && target.lng && idParamMapPannedRef.current !== idParam) {
            idParamMapPannedRef.current = idParam;
            skipNextBboxFetchRef.current = true;
            if (kakaoMapRef.current) {
              const kakao = (window as any).kakao;
              if (kakao?.maps) {
                kakaoMapRef.current.panTo(new kakao.maps.LatLng(target.lat, target.lng));
                kakaoMapRef.current.setLevel(5);
              }
            } else {
              setPendingPan({ lat: target.lat, lng: target.lng });
            }
          }
        }
      };

      loadDirectVacancy();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, mapLoaded]);

  // Handle ?mng=물건관리번호 from main page hero (경매 물건 — UUID 대신 안정적 식별자 사용)
  const mngParamHandledRef = useRef<string | null>(
    initialVacancies[0]
      ? (initialVacancies[0].metadata?.cltrMngNo || initialVacancies[0].metadata?.cltr_mng_no || null)
      : null
  );
  useEffect(() => {
    const mngParam = searchParams.get("mng");
    if (!mngParam || mngParamHandledRef.current === mngParam) return;

    const loadByMngNo = async () => {
      // 1) 현재 dbVacancies에서 cltrMngNo로 검색
      let target = dbVacancies.find((v) => {
        const m = v.metadata?.cltrMngNo || v.metadata?.cltr_mng_no;
        return m === mngParam;
      });

      // 2) 없으면 서버에서 직접 검색
      if (!target) {
        const { getVacancyByMngNo } = await import("@/app/actions/vacancy");
        const res = await getVacancyByMngNo(mngParam);
        if (res.success && res.data) {
          target = res.data;
          // dbVacancies에 추가
          setDbVacancies((prev) => {
            if (prev.some((v) => String(v.id) === String(target!.id))) return prev;
            return [...prev, target!];
          });
        }
      }

      if (!target) return; // 서버에서도 못 찾으면 포기

      mngParamHandledRef.current = mngParam;
      setActiveProperty(target.id);
      setShowDetail(true);
      setActiveCategory("auction");
      setIsAuctionMode(true);
      setActiveMode("경매");
      setActiveDetailTab("auction_detail");
      localStorage.setItem("gongsil_category", "auction");

      const savedPills = localStorage.getItem("gongsil_pills_auction");
      let pills: string[] = [];
      if (savedPills) { try { pills = JSON.parse(savedPills); } catch {} }
      if (pills.length === 0) { pills = CATEGORY_CONFIG["auction"]?.pills || []; }
      setActivePills(pills);
      localStorage.setItem("gongsil_pills", JSON.stringify(pills));

      // 지도를 해당 물건 위치로 이동 (지도 준비 전이면 보류)
      if (target.lat && target.lng) {
        skipNextBboxFetchRef.current = true;
        if (kakaoMapRef.current) {
          const kakao = (window as any).kakao;
          if (kakao?.maps) {
            kakaoMapRef.current.panTo(new kakao.maps.LatLng(target.lat, target.lng));
            kakaoMapRef.current.setLevel(5);
          }
        } else {
          setPendingPan({ lat: target.lat, lng: target.lng });
        }
      }
      setSelectedClusterIds([String(target.id)]);
    };

    loadByMngNo();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, mapLoaded]);

  // 보류된 지도 이동 실행 (지도가 준비된 후 + pendingPan 변경 시)
  useEffect(() => {
    if (mapLoaded && kakaoMapRef.current && pendingPan) {
      const kakao = (window as any).kakao;
      if (kakao?.maps) {
        skipNextBboxFetchRef.current = true;
        kakaoMapRef.current.panTo(new kakao.maps.LatLng(pendingPan.lat, pendingPan.lng));
        kakaoMapRef.current.setLevel(5);
        setPendingPan(null);
      }
    }
  }, [mapLoaded, pendingPan]);

  // On activeProperty change, reset detail scroll position
  useEffect(() => {
    const el = document.getElementById("detail-scroll-container");
    if (el) el.scrollTop = 0;
  }, [activeProperty, showDetail]);

  // Fetch full details for lazy loading
  useEffect(() => {
    if (showDetail && activeProperty && !fullDetailsMap[activeProperty]) {
      getVacancyDetail(String(activeProperty)).then((res) => {
        if (res.success && res.data) {
          const detailProp = {
            ...res.data,
            images: res.photos
              ? res.photos.sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
              : [],
          };
          setFullDetailsMap((prev) => ({ ...prev, [activeProperty]: detailProp }));
        }
      });
    }
  }, [showDetail, activeProperty]);

  useEffect(() => {
    if (showDetail && activeProperty && activeDetailTab === "realtor") {
      const prop = dbVacancies.find((v) => v.id === activeProperty);
      if (prop?.owner_id && prop?.owner_role === "REALTOR") {
        getAgencyInfo(prop.owner_id).then((res) => {
          if (res.success) setAgencyInfo(res.data);
          else setAgencyInfo(null);
        });
      } else {
        setAgencyInfo(null);
      }
    }
  }, [showDetail, activeProperty, activeDetailTab, dbVacancies]);

  /*
   * 상세의 [공실등록현황] 숫자와 그 아래 등록 물건 목록은 dbVacancies 에서 같은 등록자 것을 센다.
   * dbVacancies 는 지도에 불러온 범위만 들고 있어서, 지도 밖에 있는 그 등록자의 공실이 빠져
   * 숫자가 지도 위치에 따라 달라졌다. 상세를 열면 그 등록자의 공실 전체를 받아 채워 둔다.
   * 왼쪽 목록은 지도 범위로 다시 거르므로 여기에 섞여도 목록에는 나오지 않는다.
   */
  const ownerFetchedRef = useRef<Set<string>>(new Set());
  const activeOwnerId = showDetail && activeProperty
    ? dbVacancies.find((v) => v.id === activeProperty)?.owner_id
    : null;
  useEffect(() => {
    // 홈페이지 공실네트워크에서는 하지 않는다 — 그 등록자의 비공개(부동산노출) 공실까지 섞여 지도에 나오면 안 됨 (2026-12-01)
    if (site) return;
    if (!activeOwnerId || ownerFetchedRef.current.has(String(activeOwnerId))) return;
    ownerFetchedRef.current.add(String(activeOwnerId));
    getVacanciesForMap({ ownerId: String(activeOwnerId), is_auction: false }).then((res) => {
      if (!res.success || !res.data) {
        ownerFetchedRef.current.delete(String(activeOwnerId));
        return;
      }
      const rows = res.data.map((v: any) => ({
        ...v,
        images: v.vacancy_photos
          ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
          : [],
      }));
      setDbVacancies((prev) => {
        const have = new Set(prev.map((item) => String(item.id)));
        const missing = rows.filter((item: any) => !have.has(String(item.id)));
        return missing.length > 0 ? [...prev, ...missing] : prev;
      });
    });
  }, [activeOwnerId]);

  useEffect(() => {
    async function initUser() {
      const { createClient } = await import("@/utils/supabase/client");
      const client = createClient();
      const { data } = await client.auth.getUser();
      if (data?.user) {
        const { data: memberData } = await client
          .from("members")
          .select("role, plan_type, agencies(status)")
          .eq("id", data.user.id)
          .single();
        setCurrentUser({ ...data.user, role: memberData?.role });
        if (memberData) {
          const lvl = getPermissionLevel(memberData);
          setUserLevel(lvl);
        } else {
          setUserLevel(1);
        }
      }
    }
    initUser();
  }, []);

  const fetchComments = useCallback(async (vacancyId: string) => {
    const res = await getVacancyComments(vacancyId);
    if (res.success) setComments(res.data || []);
  }, []);

  // 해시 링크 네비게이션 처리 (댓글 알림에서 이동 시)
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.startsWith("#comment-") && comments.length > 0) {
      setTimeout(() => {
        const el = document.getElementById(hash.substring(1));
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.style.backgroundColor = "#eff6ff";
          el.style.transition = "background-color 1.5s ease-out";
          setTimeout(() => {
            el.style.backgroundColor = "transparent";
          }, 2000);
        }
      }, 300);
    }
  }, [comments]);

  const handleCommentSubmit = async () => {
    if (!activeProperty || !newComment.trim()) return;
    if (!currentUser) return alert("로그인 후 이용 가능합니다.");

    const authorNameValue = currentUser.user_metadata?.name || currentUser.email?.split("@")[0] || "회원";

    const res = await createVacancyComment({
      vacancy_id: String(activeProperty),
      author_id: currentUser.id,
      author_name: authorNameValue,
      content: newComment.trim(),
      is_secret: isSecret,
      parent_id: replyTarget?.id || undefined,
    });

    if (res.success) {
      setNewComment("");
      setReplyTarget(null);
      fetchComments(String(activeProperty));
    } else {
      console.error("Comment submit error:", res.error);
      alert("코멘트 등록 중 오류가 발생했습니다. " + (res.error || ""));
    }
  };

  useEffect(() => {
    let cleanupRoadview: (() => void) | undefined;

    if (showDetail && activeProperty) {
      const prop = dbVacancies.find((v) => v.id === activeProperty);
      if (prop?.id) fetchComments(prop.id.toString());
      if (
        (activeDetailTab === "info" || activeDetailTab === "auction_detail") &&
        prop?.lat &&
        prop?.lng &&
        mapLoaded &&
        (window as any).kakao?.maps
      ) {
        const kakao = (window as any).kakao;
        const coords = getJitteredCoords(prop, true);
        const pos = new kakao.maps.LatLng(coords.lat, coords.lng);

        const exp = prop.address_exposure;
        const propType = prop.property_type || "";
        const subCategory = prop.sub_category || "";
        const isApt = ["아파트", "오피스텔", "도시형생활주택"].some(t => propType.includes(t) || subCategory.includes(t));
        const isPrivateAddr = exp && exp !== "번지공개" && exp !== "지번공개" && exp !== "동/호수공개";
        const useCircle = isPrivateAddr && !isApt;

        if (itemMapRef.current) {
          const map = new kakao.maps.Map(itemMapRef.current, { center: pos, level: useCircle ? 5 : 3 });
          if (useCircle) {
            map.setMinLevel(5);
            map.setMaxLevel(8);
            new kakao.maps.Circle({
              center: pos,
              radius: 500,
              strokeWeight: 2,
              strokeColor: "#3b82f6",
              strokeOpacity: 0.6,
              strokeStyle: "solid",
              fillColor: "#3b82f6",
              fillOpacity: 0.15,
              map: map,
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
      }
    }

    return () => cleanupRoadview?.();
  }, [showDetail, activeProperty, activeDetailTab, dbVacancies, agencyInfo, mapLoaded]);

  const handlePanToProperty = (lat: number, lng: number) => {
    if (kakaoMapRef.current) {
      const kakao = (window as any).kakao;
      if (kakao && kakao.maps) {
        const pos = new kakao.maps.LatLng(lat, lng);
        kakaoMapRef.current.panTo(pos);
        if (kakaoMapRef.current.getLevel() > 4) {
          kakaoMapRef.current.setLevel(3);
        }
      }
    }
  };

  useEffect(() => {
    // 지도가 다 준비됐나 — 기본 지도(LatLng)만 먼저 생기고 묶음(MarkerClusterer)·주소 찾기(services)는 조금 뒤에 붙는다.
    //  다른 화면이 먼저 지도를 불러 둔 채로 들어오면 묶음이 아직 없을 때 그리다 "MarkerClusterer is not a constructor" 로 멈췄다 (2026-11-23)
    const ready = () => {
      const m = (window as any).kakao?.maps;
      return Boolean(m && typeof m.LatLng === "function" && typeof m.MarkerClusterer === "function" && m.services);
    };
    if (ready()) {
      setMapLoaded(true);
      return;
    }
    if ((window as any).kakao?.maps?.load) {
      // 이미 받아 둔 지도 — 덧붙는 것까지 불러 달라고 한 번 더 부탁하고, 준비될 때까지 본다
      try { (window as any).kakao.maps.load(() => { if (ready()) setMapLoaded(true); }); } catch { /* */ }
      const wait = setInterval(() => { if (ready()) { clearInterval(wait); setMapLoaded(true); } }, 100);
      // 끝내 묶음이 안 붙으면(다른 화면이 묶음 없이 불러 둠) 지도만이라도 띄운다 — 묶음 없이 낱개로 그린다(KakaoMapView)
      const giveUp = setTimeout(() => { clearInterval(wait); if (typeof (window as any).kakao?.maps?.LatLng === "function") setMapLoaded(true); }, 6000);
      return () => { clearInterval(wait); clearTimeout(giveUp); };
    }
    const scriptId = "kakao-map-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      const kakaoApiKey = site?.kakaoKey || process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";
      script.id = scriptId;
      script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoApiKey}&libraries=services,clusterer&autoload=false`;
      script.onerror = () => setMapError("카카오맵 JS 키가 유효하지 않거나 등록되지 않았습니다.");
      document.head.appendChild(script);
      script.onload = () => {
        (window as any).kakao.maps.load(() => {
          if (ready()) { setMapLoaded(true); return; }
          const w = setInterval(() => { if (ready()) { clearInterval(w); setMapLoaded(true); } }, 100);
        });
      };
    } else {
      const check = setInterval(() => {
        if (ready()) {
          clearInterval(check);
          setMapLoaded(true);
        }
      }, 100);
    }
  }, []);

  // Preload Kakao Share SDK
  useEffect(() => {
    const scriptId = "kakao-share-script";
    if (document.getElementById(scriptId)) return;
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";
    script.onload = () => {
      const Kakao = (window as any).Kakao;
      if (Kakao && !Kakao.isInitialized()) {
        const kakaoJsKey =
          process.env.NEXT_PUBLIC_KAKAO_JS_KEY ||
          process.env.NEXT_PUBLIC_KAKAO_APP_KEY ||
          "435d3602201a49ea712e5f5a36fe6efc";
        Kakao.init(kakaoJsKey);
      }
    };
    document.head.appendChild(script);
  }, []);

  // Close share dropdown on outside click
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

  // Toast auto-dismiss
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // ── 인쇄 핸들러 ──
  const handlePrint = (prop: any) => {
    const images = prop.images && prop.images.length > 0 && prop.images[0] ? prop.images : [];
    const imageHtml = images
      .map(
        (src: string) =>
          `<img src="${src}" style="max-width:100%;max-height:300px;object-fit:contain;border-radius:6px;margin-bottom:8px;" />`
      )
      .join("");
    const addrText = getCleanAddrText(prop);
    const fullAddr = [prop.sido, prop.sigungu, prop.dong, prop.detail_addr].filter(Boolean).join(" ");
    const priceText = getPriceText(prop);
    const printWindow = window.open("", "_blank", "width=800,height=1000");
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="ko">
      <head>
        <meta charset="UTF-8">
        <title>${addrText} - 공실뉴스</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; padding: 30px; color: #222; }
          .header { display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #1a73e8; padding-bottom: 15px; margin-bottom: 20px; }
          .header h1 { font-size: 22px; color: #1a73e8; }
          .header .sub { font-size: 12px; color: #888; }
          .gallery { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }
          .price { font-size: 24px; font-weight: 800; color: #1f5edb; margin-bottom: 12px; }
          .info-row { display: flex; border-bottom: 1px solid #eee; }
          .info-label { width: 120px; background: #f4f5f7; padding: 10px 14px; font-size: 13px; font-weight: bold; color: #444; flex-shrink: 0; }
          .info-value { flex: 1; padding: 10px 14px; font-size: 13px; color: #222; word-break: break-all; }
          .section-title { font-size: 16px; font-weight: 800; margin: 25px 0 10px; }
          .options { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 15px; }
          .option-tag { font-size: 12px; background: #f0f0f0; padding: 4px 10px; border-radius: 4px; }
          .footer { margin-top: 30px; border-top: 1px solid #ddd; padding-top: 15px; font-size: 11px; color: #999; text-align: center; }
          @media print { body { padding: 15px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>공실뉴스</h1>
          <span class="sub">부동산 중개망의 스마트한 변화</span>
        </div>
        <div class="gallery">${imageHtml}</div>
        <h2 style="font-size:18px;margin-bottom:8px;">${addrText}</h2>
        <div class="price">${priceText}</div>
        <div style="font-size:13px;color:#555;margin-bottom:20px;">${prop.property_type} · ${
      prop.direction || "방향없음"
    } · ${prop.trade_type === "매매" && ((prop.property_type === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(prop.sub_category)) || (prop.property_type === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(prop.sub_category))) ? `연면적: ${prop.supply_m2 || 0}㎡` : `공급/전용: ${prop.supply_m2 || 0}㎡ / ${prop.exclusive_m2 || 0}㎡`}</div>
        <div class="info-row"><div class="info-label">공실광고번호</div><div class="info-value">${
          prop.vacancy_no || "-"
        }</div></div>
        <div class="info-row"><div class="info-label">소재지</div><div class="info-value">${fullAddr || "-"}</div></div>
        <div class="info-row"><div class="info-label">${prop.trade_type === "매매" && ((prop.property_type === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(prop.sub_category)) || (prop.property_type === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(prop.sub_category))) ? "연면적" : "공급/전용면적"}</div><div class="info-value">${
          prop.trade_type === "매매" && ((prop.property_type === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(prop.sub_category)) || (prop.property_type === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(prop.sub_category))) 
            ? (prop.supply_m2 ? prop.supply_m2 + "m²" : "-")
            : `${prop.supply_m2 ? prop.supply_m2 + "m²" : "-"} / ${prop.exclusive_m2 ? prop.exclusive_m2 + "m²" : "-"}`
        }</div></div>
        <div class="info-row"><div class="info-label">해당층/총층</div><div class="info-value">${
          prop.current_floor || "-"
        } / ${prop.total_floor || "-"}</div></div>
        <div class="info-row"><div class="info-label">방/욕실</div><div class="info-value">${
          prop.room_count || 0
        }개 / ${prop.bathroom_count || 0}개</div></div>
        <div class="info-row"><div class="info-label">방향</div><div class="info-value">${prop.direction || "-"}</div></div>
        <div class="info-row"><div class="info-label">주차</div><div class="info-value">${prop.parking || "없음"}</div></div>
        <div class="info-row"><div class="info-label">입주가능일</div><div class="info-value">${
          formatMoveIn(prop.move_in_date) || "즉시입주(공실)"
        }</div></div>
        <div class="info-row"><div class="info-label">관리비</div><div class="info-value">${
          prop.maintenance_fee ? prop.maintenance_fee / 10000 + "만원" : "없음"
        }</div></div>
        ${
          prop.description
            ? `<div class="info-row"><div class="info-label">상세설명</div><div class="info-value" style="white-space:pre-line;">${prop.description}</div></div>`
            : ""
        }
        ${
          prop.options && prop.options.length > 0
            ? `<div class="section-title">옵션</div><div class="options">${prop.options
                .map((o: string) => `<span class="option-tag">${o}</span>`)
                .join("")}</div>`
            : ""
        }
        <div class="footer">공실뉴스 | https://gongsilnews.com/gongsil?id=${prop.id} | 인쇄일: ${new Date().toLocaleDateString(
      "ko-KR"
    )}</div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 1500);
  };

  // ── 카카오톡 공유 ──
  const handleKakaoShare = async (prop: any) => {
    const Kakao = (window as any).Kakao;
    if (!Kakao || !Kakao.isInitialized()) {
      alert("카카오 SDK가 로드되지 않았습니다. 잠시 후 다시 시도해 주세요.");
      return;
    }
    const addrText = getCleanAddrText(prop);
    const priceText = getPriceText(prop);
    // 홈페이지 공실네트워크는 그 홈페이지 매물 주소로 (2026-12-02 사장님: 공실뉴스가 아니라 그 부동산으로)
    const shareUrl = site?.subdomain ? `https://${site.subdomain}.gongsilnews.com/gongsil/detail/${prop.id}` : `https://gongsilnews.com/gongsil?id=${prop.id}`;
    const imageUrl = prop.images?.[0] || "";
    const link = await prepareSiteKakao();

    Kakao.Share.sendDefault({
      objectType: "feed",
      content: {
        title: `${addrText} ${priceText}`,
        description: `${prop.property_type} · ${prop.direction || "방향없음"} · ${prop.exclusive_m2 || 0}㎡`,
        imageUrl: imageUrl,
        link: { mobileWebUrl: link(shareUrl), webUrl: link(shareUrl) },
      },
      buttons: [{ title: site ? "매물 보기" : "공실광고 보기", link: { mobileWebUrl: link(shareUrl), webUrl: link(shareUrl) } }],
    });
    setShowShareDropdown(false);
  };

  // ── URL 복사 ──
  const handleCopyUrl = (propId: any) => {
    const url = site?.subdomain ? `https://${site.subdomain}.gongsilnews.com/gongsil/detail/${propId}` : `https://gongsilnews.com/gongsil?id=${propId}`;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setToastMessage("URL이 복사되었습니다.");
      })
      .catch(() => {
        const input = document.createElement("input");
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
        setToastMessage("URL이 복사되었습니다.");
      });
    setShowShareDropdown(false);
  };

  const scrollToSection = (sectionId: string) => {
    const container = document.getElementById("popover-scroll-container");
    if (sectionId === "적용하기") {
      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
        setActiveSection("테마");
      }
      return;
    }
    const section = document.getElementById(`section-${sectionId}`);
    if (container && section) {
      container.scrollTo({
        top: section.offsetTop - container.offsetTop,
        behavior: "smooth",
      });
      setActiveSection(sectionId);
    }
  };

  const handleSliderRelease = (sliderKey: string, type: "min" | "max", nextSectionId: string) => {
    setSliderInteractions((prev) => {
      const current = prev[sliderKey] || { min: false, max: false };
      const updated = { ...current, [type]: true };
      if (updated.min && updated.max) {
        setTimeout(() => {
          scrollToSection(nextSectionId);
        }, 800);
        return {
          ...prev,
          [sliderKey]: { min: false, max: false }
        };
      }
      return {
        ...prev,
        [sliderKey]: updated
      };
    });
  };

  const baseConfig = CATEGORY_CONFIG[activeCategory] || {
    name: "전체",
    pills: [],
    basicFilters: [],
    detailFilters: [],
    showToggle: false,
  };
  // 위쪽 칸(GROUP_TABS) — 큰 칸 검색조건은 그대로, 이름·알약만 칸마다 (2026-11-16 아파트·오피스텔 → 2026-11-17 9칸)
  const curGroup = getGroupTab(groupTab);
  // 상세 검색조건을 가져올 큰 칸 — [신축/분양/재건축] 에서 분양권·재건축 · 오피스텔분양권 알약을 고르면 아파트·오피스텔 조건 (2026-11-17)
  const condCategory = pcConditionCategory(activeCategory, activePills);
  // 2차 알약을 숨기는 칸 (아파트 · 오피스텔 · 상가)
  const hideSubPills = !isAuctionMode && Boolean(curGroup && curGroup.base === activeCategory && SINGLE_TYPE_GROUPS.includes(curGroup.id));
  // 지도 켜기·끄기 단추(실거래가·우리동네뉴스·부동산)를 그려 넣을 2줄 오른쪽 자리 (2026-11-17)
  const [toggleSlot, setToggleSlot] = useState<HTMLSpanElement | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  // 화면캡처 단추를 3줄 오른쪽 끝에 (2026-11-17 사장님: "화면캡쳐 위로 올려") — 3줄 위치를 재서 맞춘다, 3줄이 없으면 예전 자리
  const row3Ref = useRef<HTMLDivElement | null>(null);
  const [capTop, setCapTop] = useState<number | null>(null);
  // 위쪽 줄 크기가 바뀔 때(칸 바꿈·줄넘김·창 크기)만 다시 잰다 — 매 그림마다 재지 않게 (2026-11-17)
  useEffect(() => {
    const measure = () => {
      const r = row3Ref.current?.getBoundingClientRect();
      const next = r && r.height ? Math.round(r.top + Math.min(r.height, 56) / 2 - 19) : null;
      setCapTop((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && headerRef.current) ro.observe(headerRef.current);
    window.addEventListener("resize", measure);
    return () => { ro?.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  // 거래유형에 보일 항목 — 원룸투룸(풀옵션)은 매매 빼고, 빌딩/건물 매매는 매매만 (2026-11-17)
  const allowedTradeTypes = tradeTypesFor(activeCategory === "all" || activeCategory === "wish" || activeCategory === "auction" ? [] : activePills);
  const config = curGroup && curGroup.base === activeCategory ? { ...baseConfig, name: curGroup.name, pills: curGroup.pills } : baseConfig;
  const isOfficePill = (p: string) => p.includes("오피스텔");

  const getThemesByCategory = (category: string): string[] => {
    let themes = new Set<string>();
    const isEmpty = activePills.length === 0;
    // [신축/분양/재건축] 칸 — 분양권 알약 테마(아파트 쪽) + 신축 알약이 함께면 예전 분양 테마도
    if (category === "apart" && activeCategory === "sale") {
      if (activePills.some((p) => RESALE_PILLS.includes(p))) ["마이너스피", "무피", "로열층", "중도금무이자", "전매제한없음", "하이엔드", "수익형", "역세권", "뻥뷰", "급매"].forEach(t => themes.add(t));
      if (activePills.some((p) => !RESALE_PILLS.includes(p))) ["급매", "추천공실광고"].forEach(t => themes.add(t));
      return Array.from(themes);
    }

    if (category === "apart") {
      if (isEmpty || activePills.includes("아파트분양권") || activePills.includes("오피스텔분양권") || activePills.includes("분양권·재건축")) {
        ["마이너스피", "무피", "로열층", "중도금무이자", "전매제한없음", "하이엔드", "수익형", "역세권", "뻥뷰", "급매"].forEach(t => themes.add(t));
      }
      if (isEmpty || activePills.includes("아파트") || activePills.includes("오피스텔")) {
        ["신축첫입주", "특올수리", "로열층", "뻥뷰", "역세권", "풀옵션", "반려동물가능", "주차편리", "초품아", "숲세권", "전세대출가능", "즉시입주"].forEach(t => themes.add(t));
      }
      return Array.from(themes);
    }
    if (category === "villa") {
      return getThemesForVilla(activePills);
    }
    if (category === "one") {
      return ["가성비", "단기임대", "주차편리", "대로변안전", "여성안심", "오피스텔", "애완견가능"];
    }
    if (category === "biz") {
      if (isEmpty || activePills.includes("상가")) ["대로변상가", "가시성최상", "무권리", "카페추천", "음식점추천", "코너상가", "유동인구많음"].forEach(t => themes.add(t));
      if (isEmpty || activePills.includes("사무실")) ["역세권사무실", "채광우수", "가성비사무실", "사옥추천", "디자인사무실", "즉시입주", "주차편리"].forEach(t => themes.add(t));
      if (isEmpty || activePills.some(isWholeBuildingPill)) ["사옥추천", "통임대", "수익형건물", "메디컬빌딩", "리모델링빌딩", "코너건물", "가시성우수"].forEach(t => themes.add(t));
      if (isEmpty || activePills.includes("공장/창고")) ["IC인접", "대로변접", "민원없는곳", "신축공장", "물류창고", "단독공장", "저렴한임대료"].forEach(t => themes.add(t));
      if (isEmpty || activePills.includes("지식산업센터")) ["드라이브인", "섹션오피스", "역세권지산", "코너호실", "로얄층", "풀인테리어", "가성비매물"].forEach(t => themes.add(t));
      if (isEmpty || activePills.includes("토지")) ["공장부지", "창고부지", "전원주택지", "투자가치최상", "자연녹지", "급매물", "남향"].forEach(t => themes.add(t));
      return Array.from(themes);
    }
    return ["급매", "추천공실광고"];
  };

  const getThemesForVilla = (pills: string[]): string[] => {
    let themes = new Set<string>();
    const isEmpty = pills.length === 0;
    if (isEmpty || pills.includes("빌라/연립")) {
      ["신축첫입주", "특올수리", "엘리베이터있음", "주차편리", "역세권", "풀옵션", "전세대출가능", "반려동물가능", "안심전세", "투룸/쓰리룸"].forEach(t => themes.add(t));
    }
    if (isEmpty || pills.includes("단독/다가구") || pills.includes("전원주택") || pills.includes("상가주택")) {
      ["마당있음", "테라스/옥상", "수익형부동산", "통임대/통매매", "리모델링", "조용한동네", "반려동물환영", "전원생활", "층간소음프리", "대가족추천"].forEach(t => themes.add(t));
    }
    return Array.from(themes);
  };

  // 상세 검색조건 칸 — 큰 칸별 목록은 gongsilHelpers pcWizardTabs (신축/분양/재건축 + 분양권 알약이면 아파트·오피스텔 조건)
  const getWizardTabs = (): string[] => pcWizardTabs(condCategory);

  const resetAllFilters = () => {
    setFilterTradeTypes([]);
    setFilterPriceMin(null);
    setFilterPriceMax(null);
    setFilterAreaMin(null);
    setFilterAreaMax(null);
    setFilterMaintIdx(0);
    setFilterRoomCount(null);
    setFilterBathCount(null);
    setFilterDirection(null);
    setFilterParking(null);
    setFilterYearMin(null);
    setFilterYearMax(null);
    setFilterUnitMin(null);
    setFilterUnitMax(null);
    setFilterFloor(null);
    setFilterSaleStage([]);
    setFilterSaleType([]);
    setFilterOptions([]);
    setFilterOwnerRole(null);
    setFilterCommissionType(null);
    setFilterThemes([]);
    setActiveFilterDropdown(null);

    // Also reset unified filters
    setAppliedMaemaeMin(null);
    setAppliedMaemaeMax(null);
    setAppliedDepositMin(null);
    setAppliedDepositMax(null);
    setAppliedRentMin(null);
    setAppliedRentMax(null);

    // temp 필터 상태도 함께 초기화 (getTradeTypeFilterLabel이 temp 우선 참조하므로 필수)
    setTempFilterTradeTypes([]);
    setTempMaemaeMin(null);
    setTempMaemaeMax(null);
    setTempDepositMin(null);
    setTempDepositMax(null);
    setTempRentMin(null);
    setTempRentMax(null);

    // 슬라이더/인터랙션 상태 초기화
    setSliderInteractions({});
    setRoomBathInteractions({ room: false, bath: false });

    setFilterAuctionDiscount(0);
    setFilterAuctionBidCount("all");
    setFilterAuctionStartDate("all");
    setFilterAuctionAppraisalMin(null);
    setFilterAuctionAppraisalMax(null);
    setFilterAuctionBidPriceMin(null);
    setFilterAuctionBidPriceMax(null);
    setPopoverSearchKeyword("");
    setFilterSearchKeyword("");
  };

  // 알림 [새 실거래] 등으로 "이 단지 열기"가 오면 — MY관심(지도 없는 화면)에서는 [전체] 지도로 (2026-11-05 사장님)
  const toMapRef = useRef<() => void>(() => {});
  toMapRef.current = () => { if (activeCategory === "wish") handleCategoryChange("all"); };
  useEffect(() => {
    const on = () => toMapRef.current();
    window.addEventListener("gs-apt-open", on);
    return () => window.removeEventListener("gs-apt-open", on);
  }, []);

  const handleCategoryChange = (key: string) => {
    if (activeCategory === key) return;
    // 현재 탭의 pill 상태를 sessionStorage에 저장
    sessionStorage.setItem(`gongsil_pills_${activeCategory}`, JSON.stringify(activePills));

    const newKey = key;
    setActiveCategory(newKey);
    setIsAuctionMode(newKey === "auction");
    setActiveMode(newKey === "auction" ? "경매" : "공실");

    // 탭을 누를 때 뜨던 '내 공동중개 물건 무료 등록' 안내 창은 없앴다 (2026-11-02 사장님) —
    // 공실 등록 유도는 실거래가 단지 창의 [이 단지 첫 공실 무료 등록]이 맡는다
    
    // sessionStorage에서 이전 pill 상태 복원, 없으면 전체선택
    const savedPills = sessionStorage.getItem(`gongsil_pills_${newKey}`);
    let pills: string[] = [];
    if (savedPills) {
      try { pills = JSON.parse(savedPills); } catch {}
    }
    // 과거 6개 알약 저장 상태 호환성: 신규 8개 체계로 갱신
    if (newKey === "auction" && pills.length > 0 && (!pills.includes("상가/근생") || !pills.includes("오피스텔"))) {
      pills = [];
    }
    if (pills.length === 0) {
      const c = CATEGORY_CONFIG[newKey];
      pills = c && c.pills ? c.pills.filter(p => p !== "오피스텔만 보기") : [];
    }
    setActivePills(pills);

    setShowDetail(false);
    setShowDetailFilters(false);
    setSelectedClusterIds(null);
    resetAllFilters();
    sessionStorage.setItem("gongsil_category", newKey);
  };

  /** 위쪽 칸(아파트 · 오피스텔 · 빌라/주택 …) 누르기 — 큰 칸으로 옮기고 그 칸 알약을 다 고른 채로 */
  const pickGroupTab = (id: GroupTabId) => {
    const g = getGroupTab(id);
    if (!g) return;
    if (activeCategory === g.base && groupTab === id) return;
    if (activeCategory !== g.base) handleCategoryChange(g.base);
    // 같은 큰 칸 안에서 칸만 바꿔도 다른 칸 누를 때처럼 검색조건을 비운다 (칸마다 거래유형이 달라서 — 2026-11-17)
    else { setShowDetail(false); setSelectedClusterIds(null); resetAllFilters(); }
    const pills = g.pills.filter((p) => p !== "오피스텔만 보기");
    setGroupTab(id);
    setActivePills(pills);
    try { sessionStorage.setItem("gongsil_group", id); sessionStorage.setItem(`gongsil_pills_${g.base}`, JSON.stringify(pills)); } catch {}
  };
  // 홈페이지 공실네트워크 — 홈 종류 사진 타일에서 들어오면 그 종류로 연다 (/network?kind=apt · 2026-12-01)
  const siteKind = site ? searchParams.get("kind") : null;
  useEffect(() => {
    if (siteKind && getGroupTab(siteKind) && !site?.kindsOff?.includes(siteKind)) pickGroupTab(siteKind as GroupTabId);
  }, [siteKind]); // eslint-disable-line react-hooks/exhaustive-deps
  // 홈페이지: 숨긴 종류 칸에 머물러 있으면 보이는 첫 칸으로 (2026-12-02 사장님: "선택 안 했으면 나오면 안 됨")
  useEffect(() => {
    const off = site?.kindsOff || [];
    if (!off.length) return;
    const cur = getGroupTab(groupTab);
    if (cur && activeCategory === cur.base && off.includes(groupTab)) {
      const first = GROUP_TABS.find((t) => !off.includes(t.id));
      if (first) pickGroupTab(first.id);
    }
  }, [groupTab, activeCategory]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePill = (p: string) => {
    setActivePills((prev) => {
      let next;
      if (p === "오피스텔만 보기") {
        next = prev.includes(p) ? [] : [p];
      } else {
        const withoutOfficetel = prev.filter(x => x !== "오피스텔만 보기");
        next = withoutOfficetel.includes(p) ? withoutOfficetel.filter((x) => x !== p) : [...withoutOfficetel, p];
      }
      // sessionStorage에도 반영 (새로고침 시 유지)
      sessionStorage.setItem(`gongsil_pills_${activeCategory}`, JSON.stringify(next));
      return next;
    });
  };

  const toggleTradeType = (t: string) => {
    setFilterTradeTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleSearch = async (keyword: string) => {
    const trimmed = keyword.trim();
    if (!trimmed) {
      setFilterSearchKeyword("");
      return;
    }

    // 공실번호(숫자) 형식인 경우 글로벌 DB 검색 수행
    const isNum = /^\d+$/.test(trimmed);
    if (isNum) {
      const numVal = parseInt(trimmed, 10);
      
      // 1) 이미 로드된 매물 중에서 먼저 찾기
      let target = dbVacancies.find((v) => v.vacancy_no === numVal);
      
      // 2) 로드되어 있지 않다면 서버에서 직접 가져오기
      if (!target) {
        beginFetchingIndicator();
        try {
          const res = await getVacancyByVacancyNo(numVal);
          // 홈페이지 공실네트워크: 그 홈페이지에서 볼 수 있는 매물만 (주인 매물·공실네트워크 매물) — 2026-12-02
          const allowed = !site || !res.data || res.data.owner_id === site.ownerId || (await isNetworkVacancy(res.data, site.ownerId));
          if (res.success && res.data && allowed) {
            const data = res.data;
            const withImages = {
              ...data,
              images: data.vacancy_photos
                ? [...data.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url)
                : [],
            };
            target = withImages;
            // dbVacancies에 추가
            setDbVacancies((prev) => {
              if (prev.some((v) => String(v.id) === String(withImages.id))) return prev;
              return [withImages, ...prev];
            });
          }
        } catch (err) {
          console.error("Failed to query global vacancy by number:", err);
        } finally {
          endFetchingIndicator();
        }
      }

      // 3) 매물을 찾았을 경우 상세창 활성화, 카테고리/Pill 동기화, 지도 이동 처리
      if (target) {
        setActiveProperty(target.id);
        setShowDetail(true);

        if (target.trade_type === "경매") {
          setActiveCategory("auction");
          setIsAuctionMode(true);
          setActiveMode("경매");
          setActiveDetailTab("auction_detail");
          localStorage.setItem("gongsil_category", "auction");
          
          const savedPills = localStorage.getItem("gongsil_pills_auction");
          let pills: string[] = [];
          if (savedPills) { try { pills = JSON.parse(savedPills); } catch {} }
          if (pills.length === 0) {
            pills = CATEGORY_CONFIG["auction"]?.pills || [];
          }
          setActivePills(pills);
          localStorage.setItem("gongsil_pills", JSON.stringify(pills));
        } else {
          setActiveDetailTab("info");
          // 새 칸 나눔 (2026-11-17) — 물건이 들어갈 칸·알약으로 (단독/다가구·상가주택 매매 등)
          const tg = groupOfVacancy(target);
          if (tg) {
            setActiveCategory(tg.group.base);
            setGroupTab(tg.group.id);
            setIsAuctionMode(false);
            setActiveMode("공실");
            setActivePills([tg.pill]);
            localStorage.setItem("gongsil_pills", JSON.stringify([tg.pill]));
            sessionStorage.setItem("gongsil_category", tg.group.base);
          }
          const catEntry = tg ? undefined : Object.entries(CATEGORY_TO_PROPERTY_TYPE).find(
            ([, pType]) => pType === target!.property_type
          );
          if (catEntry) {
            setActiveCategory(catEntry[0]);
            setIsAuctionMode(false);
            setActiveMode("공실");
            
            const savedPills = localStorage.getItem(`gongsil_pills_${catEntry[0]}`);
            let pills: string[] = [];
            if (savedPills) { try { pills = JSON.parse(savedPills); } catch {} }
            if (pills.length === 0) {
              pills = target.sub_category ? [target.sub_category] : (CATEGORY_CONFIG[catEntry[0]]?.pills || []);
            }
            setActivePills(pills);
            localStorage.setItem("gongsil_pills", JSON.stringify(pills));
            sessionStorage.setItem("gongsil_category", catEntry[0]);
          }
        }

        // 지도 중심 이동
        if (target.lat && target.lng) {
          if (kakaoMapRef.current) {
            const kakao = (window as any).kakao;
            if (kakao?.maps) {
              kakaoMapRef.current.panTo(new kakao.maps.LatLng(target.lat, target.lng));
              kakaoMapRef.current.setLevel(5);
            }
          } else {
            setPendingPan({ lat: target.lat, lng: target.lng });
          }
        }
        setSelectedClusterIds([String(target.id)]);
        setFilterSearchKeyword(trimmed);
      } else {
        setToastMessage("입력하신 공실번호에 해당하는 활성 매물을 찾을 수 없습니다.");
        setFilterSearchKeyword(trimmed);
      }
    } else {
      // 1) 경매 관리번호 / 사건번호 매칭 검사 — 불러온 것에서 먼저, 없으면 서버 전체에서 (2026-11-05)
      let auctionTarget: any = dbVacancies.find((v) => {
        const meta = (v as any).metadata || {};
        const cltrNo = String(meta.cltrMngNo || meta.cltr_mng_no || "");
        return cltrNo && cltrNo.toLowerCase().includes(trimmed.toLowerCase());
      });
      if (!auctionTarget && /^\d{4}-\d{3,4}-\d{3,}$/.test(trimmed)) {
        beginFetchingIndicator();
        try {
          const res = await getAuctionByMngNo(trimmed);
          if (res.success && res.data) {
            const data: any = res.data;
            const withImages = { ...data, images: data.vacancy_photos ? [...data.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((p: any) => p.url) : [] };
            auctionTarget = withImages;
            setDbVacancies((prev) => (prev.some((v) => String(v.id) === String(withImages.id)) ? prev : [withImages, ...prev]));
          }
        } catch (err) {
          console.error("Failed to query auction by number:", err);
        } finally {
          endFetchingIndicator();
        }
        if (!auctionTarget) { setToastMessage("입력하신 경매번호에 해당하는 물건을 찾을 수 없습니다."); return; }
      }

      if (auctionTarget) {
        setActiveProperty(auctionTarget.id);
        setShowDetail(true);
        setActiveCategory("auction");
        setIsAuctionMode(true);
        setActiveMode("경매");
        setActiveDetailTab("auction_detail");
        localStorage.setItem("gongsil_category", "auction");

        if (auctionTarget.lat && auctionTarget.lng) {
          if (kakaoMapRef.current) {
            const kakao = (window as any).kakao;
            if (kakao?.maps) {
              kakaoMapRef.current.panTo(new kakao.maps.LatLng(auctionTarget.lat, auctionTarget.lng));
              kakaoMapRef.current.setLevel(5);
            }
          } else {
            setPendingPan({ lat: auctionTarget.lat, lng: auctionTarget.lng });
          }
        }
        setSelectedClusterIds([String(auctionTarget.id)]);
        setFilterSearchKeyword(trimmed);
        return;
      }

      // 2) 지도 검색 — 주소(지번·도로명)를 먼저, 그 다음 장소(역·동·건물). 지도 위 검색창과 같은 길 (utils/mapAddressSearch)
      //    주소면 가까이 가서 남색 주소 말풍선 핀 + 그 번지 단지 창 (2026-11-05 사장님: "이 검색도 그렇게 고쳐줘")
      const found = await searchMapPlaces(trimmed).catch(() => []);
      const it = found[0];
      if (it && kakaoMapRef.current) {
        const kakao = (window as any).kakao;
        kakaoMapRef.current.setLevel(levelFor(it));
        kakaoMapRef.current.panTo(new kakao.maps.LatLng(it.lat, it.lng));
        announceMapPin(it);
      } else if (it) {
        setPendingPan({ lat: it.lat, lng: it.lng });
        announceMapPin(it);
      }

      // 3) 글자로 목록 거르기 — 번지까지 맞은 주소는 거르지 않는다 (그 자리 둘레 공실을 보여 주려고)
      setFilterSearchKeyword(it && it.isAddr && it.jibun ? "" : trimmed);
    }
  };

  const hasActiveFilters =
    filterTradeTypes.length > 0 ||
    appliedMaemaeMin !== null ||
    appliedMaemaeMax !== null ||
    appliedDepositMin !== null ||
    appliedDepositMax !== null ||
    appliedRentMin !== null ||
    appliedRentMax !== null ||
    filterPriceMin !== null ||
    filterPriceMax !== null ||
    filterAreaMin !== null ||
    filterAreaMax !== null ||
    filterMaintIdx > 0 ||
    filterRoomCount !== null ||
    filterBathCount !== null ||
    filterDirection !== null ||
    filterYearMin !== null ||
    filterYearMax !== null ||
    filterUnitMin !== null ||
    filterUnitMax !== null ||
    filterOwnerRole !== null ||
    filterCommissionType !== null ||
    filterThemes.length > 0;

  const formatPriceLabel = (val: number | null) => {
    if (val === null) return "";
    const eok = Math.floor(val / 100000000);
    const remainder = val % 100000000;
    const man = Math.floor(remainder / 10000);

    if (eok > 0) {
      if (man > 0) {
        return `${eok}억 ${man}만`;
      }
      return `${eok}억`;
    }
    if (man > 0) {
      return `${man}만`;
    }
    return `${val}원`;
  };

  const getTradeTypeFilterLabel = () => {
    const activeMaemaeMin = tempMaemaeMin !== null ? tempMaemaeMin : appliedMaemaeMin;
    const activeMaemaeMax = tempMaemaeMax !== null ? tempMaemaeMax : appliedMaemaeMax;
    const activeDepositMin = tempDepositMin !== null ? tempDepositMin : appliedDepositMin;
    const activeDepositMax = tempDepositMax !== null ? tempDepositMax : appliedDepositMax;
    const activeRentMin = tempRentMin !== null ? tempRentMin : appliedRentMin;
    const activeRentMax = tempRentMax !== null ? tempRentMax : appliedRentMax;

    const hasPriceFilter =
      activeMaemaeMin !== null ||
      activeMaemaeMax !== null ||
      activeDepositMin !== null ||
      activeDepositMax !== null ||
      activeRentMin !== null ||
      activeRentMax !== null;

    if (filterTradeTypes.length === 0 && !hasPriceFilter) return "거래유형";
    
    // 사용자가 '매매/전세' 버튼은 안 누르고 슬라이더만 만졌을 때도 금액 표시
    if (filterTradeTypes.length === 0 && hasPriceFilter) {
      const parts: string[] = [];
      if (activeMaemaeMin !== null || activeMaemaeMax !== null) {
        parts.push(`매매 ${formatPriceLabel(activeMaemaeMin) || "~"}~${formatPriceLabel(activeMaemaeMax) || ""}`);
      }
      if (activeDepositMin !== null || activeDepositMax !== null) {
        parts.push(`보증금 ${formatPriceLabel(activeDepositMin) || "~"}~${formatPriceLabel(activeDepositMax) || ""}`);
      }
      if (activeRentMin !== null || activeRentMax !== null) {
        parts.push(`월세 ${formatPriceLabel(activeRentMin) || "~"}~${formatPriceLabel(activeRentMax) || ""}`);
      }
      return parts.join(" / ");
    }
    
    const typesStr = filterTradeTypes.join(",");
    if (!hasPriceFilter) return typesStr;
    
    if (filterTradeTypes.length === 1) {
      const t = filterTradeTypes[0];
      if (t === "매매") {
        if (activeMaemaeMin === null && activeMaemaeMax === null) return "매매";
        return `매매 ${formatPriceLabel(activeMaemaeMin) || "~"}~${formatPriceLabel(activeMaemaeMax) || ""}`;
      } else if (t === "전세") {
        if (activeDepositMin === null && activeDepositMax === null) return "전세";
        return `전세 ${formatPriceLabel(activeDepositMin) || "~"}~${formatPriceLabel(activeDepositMax) || ""}`;
      } else if (t === "월세") {
        const depStr = activeDepositMin !== null || activeDepositMax !== null 
          ? `보증금 ${formatPriceLabel(activeDepositMin) || "~"}~${formatPriceLabel(activeDepositMax) || ""}`
          : "";
        const rentStr = activeRentMin !== null || activeRentMax !== null
          ? `월세 ${formatPriceLabel(activeRentMin) || "~"}~${formatPriceLabel(activeRentMax) || ""}`
          : "";
        return `월세 ${[depStr, rentStr].filter(Boolean).join(" / ")}`;
      }
    }
    
    return `${typesStr} (필터됨)`;
  };
  const priceFilterLabel =
    filterPriceMin !== null || filterPriceMax !== null
      ? `가격대 ${formatPriceLabel(filterPriceMin) || "~"}~${formatPriceLabel(filterPriceMax) || ""}`
      : "가격대";
  const areaFilterLabel =
    filterAreaMin !== null || filterAreaMax !== null
      ? `면적 ${filterAreaMin ? Math.round(filterAreaMin / 3.3) + "평" : "~"}~${
          filterAreaMax ? Math.round(filterAreaMax / 3.3) + "평" : ""
        }`
      : "면적";
  const yearFilterLabel =
    filterYearMin !== null || filterYearMax !== null
      ? `사용승인일 ${filterYearMin || "~"}~${filterYearMax || ""}`
      : "사용승인일";
  const unitFilterLabel =
    filterUnitMin !== null || filterUnitMax !== null
      ? `세대수 ${filterUnitMin || "~"}~${filterUnitMax || ""}`
      : "세대수";

  const openGalleryModal = () => {
    window.history.pushState({ ...window.history.state, gongsilView: "gallery" }, "", window.location.href);
    setShowGalleryModal(true);
  };

  const closeGalleryModal = () => {
    if (window.history.state?.gongsilView === "gallery") {
      window.history.back();
    } else {
      setShowGalleryModal(false);
    }
  };

  const handleDetailBack = () => {
    setFilterSearchKeyword("");
    setPopoverSearchKeyword("");
    if (window.history.state?.gongsilView === "detail") {
      window.history.back();
    } else {
      setShowDetail(false);
      if (typeof window !== "undefined") {
        const currentUrl = new URL(window.location.href);
        if (currentUrl.searchParams.has("id")) {
          currentUrl.searchParams.delete("id");
          window.history.replaceState({ gongsilView: "list" }, "", currentUrl.toString());
        }
      }
    }
  };

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: "'Pretendard', sans-serif",
      }}
    >
      {/* ===== 상단 필터 바 ===== */}
      <div
        ref={headerRef}
        // 아래 화면(MY관심 3000·상세 창)보다 위 — 🔔 알림 목록·검색 창이 가려지지 않게 (2026-11-04)
        style={{ background: "#fff", width: "100%", zIndex: 3500, position: "relative", borderBottom: "1px solid #ccc", flexShrink: 0 }}
      >
        {/* 블럭지도검색 — 남색 윗줄 + 로고 · 매물 종류 칸 (2026-12-10 사장님: 뉴스 메뉴 대신 매물 메뉴로) */}
        {listOn ? (<>
          <Header topOnly />
          <ListModeHead activeCategory={activeCategory} groupTab={groupTab}
            onAll={() => handleCategoryChange("all")} onGroup={pickGroupTab} onAuction={() => handleCategoryChange("auction")}
            search={listSearch} onSearch={(kw) => {
              // 매물번호(숫자)면 그 매물 상세 창을 바로 연다 — 목록에 없어도 서버에서 찾음
              if (/^\d+$/.test(kw)) {
                void getVacancyByVacancyNo(parseInt(kw, 10)).then((res) => {
                  const d: any = res?.success ? res.data : null;
                  if (d && d.trade_type !== "경매" && d.trade_type !== "공매") setWideId(String(d.id));
                  else setListSearch(kw);
                }).catch(() => setListSearch(kw));
                return;
              }
              setListSearch(kw);
            }} />
        </>) : <GongsilFilterBar
          siteHeader={site?.header}
          siteAccent={site?.accent}
          siteKindsOff={site?.kindsOff}
          siteAuction={site ? site.auctionOn !== false : undefined}
          activeCategory={activeCategory}
          handleCategoryChange={handleCategoryChange}
          groupTab={groupTab}
          onPickGroupTab={pickGroupTab}
          popoverSearchKeyword={popoverSearchKeyword}
          setPopoverSearchKeyword={setPopoverSearchKeyword}
          handleSearch={handleSearch}
        />}

        {/* 3줄 (2026-11-17 사장님): 알약 · 칸 조건 칩 전부 · ↺ 조건삭제 (지역 검색은 지도 위 그대로) */}
        {activeCategory !== "wish" && activeCategory !== "all" && !listOn && (
          <div
            ref={row3Ref}
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap", // 3줄 — 좁으면 다음 줄로 (가로 넘침 없음, 2026-11-17)
              gap: 8,
              padding: "10px 140px 10px 20px", // 오른쪽 끝 140px = 화면캡처 단추 자리 (2026-11-17)
              borderBottom: "1px solid #e0e0e0",
              overflowX: "visible",
            }}
          >
            {/* 아파트 · 오피스텔 · 상가 칸은 2차 알약을 숨긴다 (늘 전부 고름, 2026-11-17 사장님) */}
            {config.pills.length > 0 && !hideSubPills && (
              <button
                onClick={() => {
                  const selectablePills = config.pills.filter(p => p !== "오피스텔만 보기");
                  const allSelected = selectablePills.length > 0 && selectablePills.every(p => activePills.includes(p));
                  if (allSelected) {
                    setActivePills([]);
                  } else {
                    setActivePills([...selectablePills]);
                  }
                }}
                style={{
                  background: (config.pills.filter(p => p !== "오피스텔만 보기").length > 0 && config.pills.filter(p => p !== "오피스텔만 보기").every(p => activePills.includes(p))) ? (isAuctionMode ? "#f3f0ff" : "#e8f0fe") : "#fff",
                  border: `1px solid ${(config.pills.filter(p => p !== "오피스텔만 보기").length > 0 && config.pills.filter(p => p !== "오피스텔만 보기").every(p => activePills.includes(p))) ? (isAuctionMode ? "#7048e8" : "#1a73e8") : "#ccc"}`,
                  fontSize: 13,
                  color: (config.pills.filter(p => p !== "오피스텔만 보기").length > 0 && config.pills.filter(p => p !== "오피스텔만 보기").every(p => activePills.includes(p))) ? (isAuctionMode ? "#7048e8" : "#1a73e8") : "#333",
                  cursor: "pointer",
                  padding: "6px 14px",
                  borderRadius: 20,
                  whiteSpace: "nowrap",
                  fontWeight: (config.pills.filter(p => p !== "오피스텔만 보기").length > 0 && config.pills.filter(p => p !== "오피스텔만 보기").every(p => activePills.includes(p))) ? "bold" : "normal",
                  fontFamily: "inherit",
                  flexShrink: 0,
                  transition: "all 0.15s",
                }}
              >
                {(config.pills.filter(p => p !== "오피스텔만 보기").length > 0 && config.pills.filter(p => p !== "오피스텔만 보기").every(p => activePills.includes(p))) ? "✓ 전체선택" : "전체선택"}
              </button>
            )}
            {!hideSubPills && config.pills.map((p, idx) => {
              let activeBg = "#e8f0fe";
              let activeBorder = "#1a73e8";
              let activeColor = "#1a73e8";

              if (isAuctionMode) {
                if (["상가/근생", "빌딩/사무실", "공장/창고", "토지"].includes(p)) {
                  activeBg = "#f3f0ff";
                  activeBorder = "#7048e8";
                  activeColor = "#7048e8";
                }
              }

              const isSelected = activePills.includes(p);

              return (
                <React.Fragment key={p}>
                  <button
                    onClick={() => togglePill(p)}
                    style={{
                      background: isSelected ? activeBg : "#fff",
                      border: `1px solid ${isSelected ? activeBorder : "#ccc"}`,
                      fontSize: 13,
                      color: isSelected ? activeColor : "#333",
                      cursor: "pointer",
                      padding: "6px 14px",
                      borderRadius: 20,
                      whiteSpace: "nowrap",
                      fontWeight: isSelected ? "bold" : "normal",
                      fontFamily: "inherit",
                      flexShrink: 0,
                      transition: "all 0.15s",
                    }}
                  >
                    {isSelected ? `✓ ${pillLabel(p)}` : pillLabel(p)}
                  </button>
                  {isAuctionMode && (p === "빌라/주택" || p === "토지") && (
                    <div style={{ width: 1, height: 16, background: "#ddd", margin: "0 6px", flexShrink: 0 }} />
                  )}
                </React.Fragment>
              );
            })}


            {/* Active filter text badges removed per user request, replaced by short summary next to search toggle */}

            {config.basicFilters.map((f: string) => {
              let filterName: string = String(f);
              // 대표님 지시: 나머지 알약 버튼 다 없애고, "검색열기" 버튼 딱 하나만 렌더링!
              if (!["거래유형"].includes(filterName)) return null;

              const isPremiumWizard = true;

              const tradeLabel = getTradeTypeFilterLabel();
              const areaLabel = areaFilterLabel;
              
              const summaryTexts = [];
              if (tradeLabel !== "거래유형") summaryTexts.push(tradeLabel);
              if (areaLabel !== "면적") summaryTexts.push(areaLabel);
              if (yearFilterLabel !== "사용승인일") summaryTexts.push(yearFilterLabel);
              if (unitFilterLabel !== "세대수") summaryTexts.push(unitFilterLabel);
              if (filterRoomCount !== null || filterBathCount !== null) {
                const roomStr = filterRoomCount ? `${filterRoomCount}룸` : "";
                const bathStr = filterBathCount ? `${filterBathCount}욕실` : "";
                summaryTexts.push(`방/욕실수: ${[roomStr, bathStr].filter(Boolean).join(", ")}`);
              }
              if (filterDirection !== null) summaryTexts.push(`방향: ${filterDirection}`);
              if (filterOwnerRole !== null) summaryTexts.push(`등록자: ${filterOwnerRole}`);
              if (filterCommissionType !== null) {
                const labelMap: Record<string, string> = {
                  "공동중개": "공동중개 가능",
                  "25": "수수료 25%이상",
                  "50": "수수료 50%이상",
                  "100": "수수료 100%(법정가)",
                };
                summaryTexts.push(`중개보수: ${labelMap[filterCommissionType] || filterCommissionType}`);
              }
              filterThemes.forEach((t) => summaryTexts.push(`#${t}`));
              
              const summaryString = summaryTexts.join(" · ");

              return (
                <div 
                  key={f} 
                  style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center"
                  }}
                >
                  {/* 3줄 검색조건 칩 (2026-11-17 사장님) — 칸 조건 전부, 칩마다 바로 아래 작은 창 */}
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    {/* 2차 카테고리 알약 | 검색조건 칩 사이 세로 구분선 (2026-11-17 사장님) */}
                    {!hideSubPills && <span aria-hidden style={{ width: 1, height: 22, background: "#d1d5db", margin: "0 6px 0 4px", flexShrink: 0 }} />}
                    {/* 칩마다 바로 아래 작은 창 (2026-11-17 사장님: 네이버처럼) — 같은 필터 상태를 바로 바꾼다 */}
                    <ConditionChips
                      siteMode={!!site}
                      isAuctionMode={isAuctionMode}
                      condCategory={condCategory}
                      allowedTradeTypes={allowedTradeTypes}
                      optionList={pcOptionList(condCategory, activePills)}
                      themeList={getThemesByCategory(condCategory)}
                      s={filterState}
                    />
                  </div>

                  {/* 예전 큰 상세검색 창(GongsilFilterPanel)은 PC 에서 뺐다 (2026-11-17 사장님) — 조건은 모두 ConditionChips 칩 */}
                      {filterName === "거래방식" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                          {["매매", "전세", "월세"].filter((type) => allowedTradeTypes.includes(type)).map((type) => (
                            <label
                              key={type}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                fontSize: 13,
                                cursor: "pointer",
                                userSelect: "none",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={filterTradeTypes.includes(type)}
                                onChange={() => toggleTradeType(type)}
                                style={{ width: 18, height: 18, accentColor: "#1a73e8", cursor: "pointer" }}
                              />
                              {type}
                            </label>
                          ))}
                        </div>
                      )}

                      {(filterName === "가격대" || filterName === "분양가/보증금") && (
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                            <input
                              type="number"
                              placeholder="최소(만원)"
                              value={filterPriceMin ? filterPriceMin / 10000 : ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseInt(e.target.value) * 10000 : null;
                                setFilterPriceMin(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                            <span>~</span>
                            <input
                              type="number"
                              placeholder="최대(만원)"
                              value={filterPriceMax ? filterPriceMax / 10000 : ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseInt(e.target.value) * 10000 : null;
                                setFilterPriceMax(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(3, 1fr)",
                              gap: 6,
                              maxHeight: 180,
                              overflowY: "auto",
                              paddingRight: 4,
                            }}
                          >
                            {PRICE_GRID.map((item) => (
                              <button
                                key={item.label}
                                onClick={() => {
                                  if (item.val === -1) {
                                    setFilterPriceMin(3000000000);
                                    setFilterPriceMax(null);
                                  } else {
                                    setFilterPriceMax(item.val);
                                  }
                                }}
                                style={{
                                  padding: "6px 0",
                                  border: "1px solid #eee",
                                  borderRadius: 4,
                                  background: "#f9f9f9",
                                  fontSize: 11,
                                  cursor: "pointer",
                                }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {filterName === "면적" && (
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                            <input
                              type="number"
                              placeholder="최소(평)"
                              value={filterAreaMin ? Math.round(filterAreaMin / 3.3) : ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseFloat(e.target.value) * 3.3 : null;
                                setFilterAreaMin(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                            <span>~</span>
                            <input
                              type="number"
                              placeholder="최대(평)"
                              value={filterAreaMax ? Math.round(filterAreaMax / 3.3) : ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseFloat(e.target.value) * 3.3 : null;
                                setFilterAreaMax(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(3, 1fr)",
                              gap: 6,
                              maxHeight: 180,
                              overflowY: "auto",
                              paddingRight: 4,
                            }}
                          >
                            {AREA_GRID.map((item) => (
                              <button
                                key={item.label}
                                onClick={() => {
                                  if (item.m2 === -1) {
                                    setFilterAreaMin(1650);
                                    setFilterAreaMax(null);
                                  } else {
                                    setFilterAreaMax(item.m2);
                                  }
                                }}
                                style={{
                                  padding: "6px 0",
                                  border: "1px solid #eee",
                                  borderRadius: 4,
                                  background: "#f9f9f9",
                                  fontSize: 11,
                                  cursor: "pointer",
                                }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {filterName === "사용승인일" && (
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                            <input
                              type="number"
                              placeholder="최소(년)"
                              value={filterYearMin || ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseInt(e.target.value) : null;
                                setFilterYearMin(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                            <span>~</span>
                            <input
                              type="number"
                              placeholder="최대(년)"
                              value={filterYearMax || ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseInt(e.target.value) : null;
                                setFilterYearMax(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(3, 1fr)",
                              gap: 6,
                              maxHeight: 180,
                              overflowY: "auto",
                              paddingRight: 4,
                            }}
                          >
                            {YEAR_GRID.map((item) => (
                              <button
                                key={item.label}
                                onClick={() => {
                                  setFilterYearMax(item.val);
                                }}
                                style={{
                                  padding: "6px 0",
                                  border: "1px solid #eee",
                                  borderRadius: 4,
                                  background: "#f9f9f9",
                                  fontSize: 11,
                                  cursor: "pointer",
                                }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {filterName === "세대수" && (
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                            <input
                              type="number"
                              placeholder="최소(세대)"
                              value={filterUnitMin || ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseInt(e.target.value) : null;
                                setFilterUnitMin(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                            <span>~</span>
                            <input
                              type="number"
                              placeholder="최대(세대)"
                              value={filterUnitMax || ""}
                              onChange={(e) => {
                                const val = e.target.value ? parseInt(e.target.value) : null;
                                setFilterUnitMax(val);
                              }}
                              style={{
                                width: 90,
                                padding: "6px 8px",
                                border: "1px solid #ccc",
                                borderRadius: 4,
                                fontSize: 12,
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(3, 1fr)",
                              gap: 6,
                              maxHeight: 180,
                              overflowY: "auto",
                              paddingRight: 4,
                            }}
                          >
                            {UNIT_GRID.map((item) => (
                              <button
                                key={item.label}
                                onClick={() => {
                                  setFilterUnitMax(item.val);
                                }}
                                style={{
                                  padding: "6px 0",
                                  border: "1px solid #eee",
                                  borderRadius: 4,
                                  background: "#f9f9f9",
                                  fontSize: 11,
                                  cursor: "pointer",
                                }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {filterName === "관리비" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {MAINT_PRESETS.map((m, idx) => (
                            <button
                              key={m.label}
                              onClick={() => {
                                setFilterMaintIdx(idx);
                                setActiveFilterDropdown(null);
                              }}
                              style={{
                                padding: "8px 12px",
                                border: "1px solid #eee",
                                borderRadius: 4,
                                background: filterMaintIdx === idx ? "#e8f0fe" : "#fff",
                                color: filterMaintIdx === idx ? "#1a73e8" : "#333",
                                fontSize: 12,
                                fontWeight: filterMaintIdx === idx ? "bold" : "normal",
                                cursor: "pointer",
                                textAlign: "left",
                              }}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {filterName === "방/욕실수" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                          <div>
                            <div style={{ fontSize: 11, color: "#888", marginBottom: 6 }}>방 개수</div>
                            <div style={{ display: "flex", gap: 4 }}>
                              {[1, 2, 3, 4].map((num) => (
                                <button
                                  key={num}
                                  onClick={() => setFilterRoomCount(filterRoomCount === num ? null : num)}
                                  style={{
                                    flex: 1,
                                    padding: "6px 0",
                                    border: "1px solid #eee",
                                    borderRadius: 4,
                                    background: filterRoomCount === num ? "#e8f0fe" : "#fff",
                                    color: filterRoomCount === num ? "#1a73e8" : "#333",
                                    fontSize: 12,
                                    cursor: "pointer",
                                  }}
                                >
                                  {num}개+
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: "#888", marginBottom: 6 }}>욕실 개수</div>
                            <div style={{ display: "flex", gap: 4 }}>
                              {[1, 2, 3].map((num) => (
                                <button
                                  key={num}
                                  onClick={() => setFilterBathCount(filterBathCount === num ? null : num)}
                                  style={{
                                    flex: 1,
                                    padding: "6px 0",
                                    border: "1px solid #eee",
                                    borderRadius: 4,
                                    background: filterBathCount === num ? "#e8f0fe" : "#fff",
                                    color: filterBathCount === num ? "#1a73e8" : "#333",
                                    fontSize: 12,
                                    cursor: "pointer",
                                  }}
                                >
                                  {num}개+
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {filterName === "방향" && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6 }}>
                          {["동향", "서향", "남향", "북향", "남동향", "남서향", "북동향", "북서향"].map((dir) => (
                            <button
                              key={dir}
                              onClick={() => {
                                setFilterDirection(filterDirection === dir ? null : dir);
                                setActiveFilterDropdown(null);
                              }}
                              style={{
                                padding: "6px 0",
                                border: "1px solid #eee",
                                borderRadius: 4,
                                background: filterDirection === dir ? "#e8f0fe" : "#fff",
                                color: filterDirection === dir ? "#1a73e8" : "#333",
                                fontSize: 12,
                                cursor: "pointer",
                              }}
                            >
                              {dir}
                            </button>
                          ))}
                        </div>
                      )}

                      {filterName === "등록자" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {[
                            { label: "전체", val: null },
                            { label: "중개사", val: "REALTOR" },
                            { label: "임대인", val: "OWNER" },
                          ].map((item) => (
                            <button
                              key={item.label}
                              onClick={() => {
                                setFilterOwnerRole(item.val);
                                setActiveFilterDropdown(null);
                              }}
                              style={{
                                padding: "8px 12px",
                                border: "1px solid #eee",
                                borderRadius: 4,
                                background: filterOwnerRole === item.val ? "#e8f0fe" : "#fff",
                                color: filterOwnerRole === item.val ? "#1a73e8" : "#333",
                                fontSize: 12,
                                cursor: "pointer",
                                textAlign: "left",
                              }}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {filterName === "중개보수" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {[
                            { label: "전체", val: null },
                            { label: "공동중개 가능", val: "공동중개" },
                            { label: "수수료 25%이상", val: "25" },
                            { label: "수수료 50%이상", val: "50" },
                            { label: "수수료 100%(법정가)", val: "100" },
                          ].map((item) => {
                            const isSelected = (() => {
                              if (filterCommissionType === null) return item.val === null;
                              if (item.val === null) return false;
                              if (filterCommissionType === "공동중개") {
                                return item.val === "공동중개" || item.val === "25" || item.val === "50" || item.val === "100";
                              }
                              if (filterCommissionType === "25") {
                                return item.val === "25" || item.val === "50" || item.val === "100";
                              }
                              if (filterCommissionType === "50") {
                                return item.val === "50" || item.val === "100";
                              }
                              if (filterCommissionType === "100") {
                                return item.val === "100";
                              }
                              return filterCommissionType === item.val;
                            })();
                            return (
                              <button
                                key={item.label}
                                onClick={() => {
                                  setFilterCommissionType(item.val);
                                  setActiveFilterDropdown(null);
                                }}
                                style={{
                                  padding: "8px 12px",
                                  border: `1px solid ${isSelected ? "#1a73e8" : "#eee"}`,
                                  borderRadius: 4,
                                  background: isSelected ? "#e8f0fe" : "#fff",
                                  color: isSelected ? "#1a73e8" : "#333",
                                  fontSize: 12,
                                  cursor: "pointer",
                                  textAlign: "left",
                                }}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {filterName === "테마" && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8, width: 240 }}>
                          {getThemesByCategory(condCategory).map((t) => {
                            const isThemeSelected = filterThemes.includes(t);
                            return (
                              <button
                                key={t}
                                onClick={() => {
                                  setFilterThemes((prev) =>
                                    isThemeSelected ? prev.filter((x) => x !== t) : [...prev, t]
                                  );
                                }}
                                style={{
                                  padding: "8px 0",
                                  border: `1px solid ${isThemeSelected ? "#1a73e8" : "#eee"}`,
                                  borderRadius: 4,
                                  background: isThemeSelected ? "#e8f0fe" : "#fff",
                                  color: isThemeSelected ? "#1a73e8" : "#333",
                                  fontSize: 12,
                                  fontWeight: "bold",
                                  cursor: "pointer",
                                }}
                              >
                                #{t}
                              </button>
                            );
                          })}
                        </div>
                      )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===== 메인 레이아웃 ===== */}
      <main style={{ flex: 1, display: "flex", overflow: "hidden", position: "relative" }}>
        {/* MY관심 — 지도 없이 넓게 (2026-11-04 사장님) */}
        {activeCategory === "wish" && (
          <MyStarsBoard
            vacancies={displayVacancies}
            allVacancies={dbVacancies}
            wishTab={wishTab}
            setWishTab={setWishTab}
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            setSelectedCategoryId={setSelectedCategoryId}
            onManageFolders={() => { setSelectedVacancyId(null); setShowCategoryModal(true); }}
            currentUser={site ? null : currentUser}
            userLevel={userLevel}
            onLogin={() => setIsAuthModalOpen(true)}
            detailId={showDetail ? activeProperty : null}
            onOpenVacancy={(prop) => {
              if (showDetail && String(activeProperty) === String(prop.id)) { setShowDetail(false); return; }
              setWishDetailOn(true);
              setPrevPropertyId(null);
              setActiveProperty(prop.id);
              setShowDetail(true);
              setActiveDetailTab(prop.trade_type === "경매" ? "auction_detail" : "info");
              setGalleryIndex(0);
            }}
            onCloseVacancy={() => setShowDetail(false)}
          />
        )}
        <GongsilSidebar
          siteOwnerId={site?.ownerId}
          siteAccent={site?.accent}
          activeCategory={activeCategory}
          wishTab={wishTab}
          setWishTab={setWishTab}
          // 홈페이지: 내 매물이 "추천"으로 맨 위 (2026-12-01 사장님)
          displayVacancies={site ? [...displayVacancies.filter((v: any) => v.owner_id === site.ownerId), ...displayVacancies.filter((v: any) => v.owner_id !== site.ownerId)] : displayVacancies}
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          setSelectedCategoryId={setSelectedCategoryId}
          zoomLevel={zoomLevel}
          isAuctionMode={isAuctionMode}
          selectedClusterIds={selectedClusterIds}
          visibleCount={visibleCount}
          setVisibleCount={setVisibleCount}
          activeProperty={activeProperty}
          setActiveProperty={setActiveProperty}
          showDetail={showDetail}
          setShowDetail={setShowDetail}
          setPrevPropertyId={setPrevPropertyId}
          setActiveDetailTab={setActiveDetailTab}
          setGalleryIndex={setGalleryIndex}
          showArticleOnMap={showArticleOnMap}
          currentUser={site ? null : currentUser}
          userLevel={userLevel}
          setIsAuthModalOpen={setIsAuthModalOpen}
          setSelectedVacancyId={setSelectedVacancyId}
          setShowCategoryModal={setShowCategoryModal}
        />

        {/* MY관심 화면 위에서도 공실 상세가 보이게 — 상세 창은 그대로, 바깥만 위로 (2026-11-04 사장님) */}
        {/* [리스트검색]에서도 같은 모양 — 목록 위 가운데 창 (2026-12-06 사장님: "공실홈페이지와 같이") */}
        <div className="gs-wish-detail" style={(activeCategory === "wish" && !(showDetail && wishDetailOn)) || (listOn && !showDetail) ? { display: "none" } : activeCategory === "wish" || listOn ? { position: "absolute", top: 20, bottom: 20, left: "calc(50% - 680px)", width: 980, zIndex: 3100, pointerEvents: "none" } : { display: "contents" }}>
          {/* 상세 창은 380px 옆에 그려진다 — 바깥을 왼쪽으로 680 당겨 상세(600)가 화면 가운데에 오게 */}
          {((activeCategory === "wish" && wishDetailOn) || listOn) && showDetail && <div style={{ ...MY_DIM, position: "fixed", pointerEvents: "auto" }} onClick={() => setShowDetail(false)} />}
        <style>{".gs-wish-detail > *{pointer-events:auto}"}</style>
        <GongsilDetailPanel
          siteContact={site ? { ...site.contact, ownerId: site.ownerId } : undefined}
          siteGate={site?.subdomain ? { subdomain: site.subdomain, accent: site.accent, phone: site.contact?.phone } : undefined}
          siteIntro={site ? (p: any) => siteVacancyIntro(site.commonIntro, p, p?.owner_id === site.ownerId, site.contact?.name || "부동산") : undefined}
          {...(site ? { accentColor: site.accent } : {})}
          showDetail={showDetail}
          activeProperty={activeProperty}
          dbVacancies={dbVacancies}
          fullDetailsMap={fullDetailsMap}
          galleryIndex={galleryIndex}
          setGalleryIndex={setGalleryIndex}
          prevPropertyId={prevPropertyId}
          setPrevPropertyId={setPrevPropertyId}
          setActiveProperty={setActiveProperty}
          setShowDetail={setShowDetail}
          onBack={handleDetailBack}
          activeDetailTab={activeDetailTab}
          setActiveDetailTab={setActiveDetailTab}
          userLevel={userLevel}
          handlePrint={handlePrint}
          wishlist={wishlist}
          toggleWishlist={toggleWishlist}
          showShareDropdown={showShareDropdown}
          setShowShareDropdown={setShowShareDropdown}
          shareDropdownRef={shareDropdownRef}
          handleKakaoShare={handleKakaoShare}
          handleCopyUrl={handleCopyUrl}
          itemMapRef={itemMapRef}
          roadviewRef={roadviewRef}
          comments={comments}
          currentUser={site ? null : currentUser}
          newComment={newComment}
          setNewComment={setNewComment}
          isSecret={isSecret}
          setIsSecret={setIsSecret}
          replyTarget={replyTarget}
          setReplyTarget={setReplyTarget}
          handleCommentSubmit={handleCommentSubmit}
          agencyInfo={agencyInfo}
          realtorTradeType={realtorTradeType}
          setRealtorTradeType={setRealtorTradeType}
          openGalleryModal={openGalleryModal}
          isAuctionMode={isAuctionMode}
          onPanToMap={handlePanToProperty}
        />
        </div>

        <VacancyBalloon
          kakaoMapRef={kakaoMapRef}
          vacancies={dbVacancies}
          userLevel={userLevel}
          currentUser={site ? null : currentUser}
          activeProperty={activeProperty}
          showDetail={showDetail}
          onToggle={(prop, open) => {
            if (!open) { setShowDetail(false); return; }
            setPrevPropertyId(null);
            setActiveProperty(prop.id);
            setShowDetail(true);
            setActiveDetailTab(prop.trade_type === "경매" ? "auction_detail" : "info");
            setGalleryIndex(0);
          }}
          onDismiss={() => setSelectedClusterIds(null)}
        />
        {/* 화면캡처·판서 막대 — 우리 사이트 안에서만 (2026-11-05 사장님). 빠른메뉴는 지도엔 넣지 않음 (2026-11-10 사장님) */}
        {/* 3줄 안에 둘 때는 위쪽 줄(겹침 3500)보다 위로 — 아래에 깔려 안 보이던 것 (2026-11-17) */}
        {/* 2026-11-21 사장님: 화면캡처는 지도 오른쪽 맨 아래로 — 오른쪽 위는 [시세][뉴스][부동산] 자리 */}
        {!site && <WebCapture launcherStyle={{ top: "auto", bottom: 24, right: 20, zIndex: 3600 }} />}
        {/* 홈페이지 단지 창 [전화하기]·[문자 문의] 연락처 (2026-12-15) */}
        <AptSiteContactCtx.Provider value={site ? { name: site.contact.name, phone: site.contact.phone, sms: site.contact.agency?.cell || site.contact.member?.phone || site.contact.phone } : null}>
        <KakaoMapView
          siteMode={!!site}
          siteStart={site?.start ?? null}
          toggleSlot={toggleSlot}
          activePills={activePills}
          onSwitchCategory={handleCategoryChange}
          kakaoMapRef={kakaoMapRef}
          mapLoaded={mapLoaded}
          mapError={mapError}
          initialVacancies={initialVacancies}
          filteredVacancies={filteredVacancies}
          activeCategory={activeCategory}
          activeProperty={activeProperty}
          isAuctionMode={isAuctionMode}
          setIsAuctionMode={setIsAuctionMode}
          setActiveMode={setActiveMode}
          setActiveCategory={setActiveCategory}
          setActivePills={setActivePills}
          showDetail={showDetail}
          setShowDetail={setShowDetail}
          selectedClusterIds={selectedClusterIds}
          setSelectedClusterIds={setSelectedClusterIds}
          selectedRegion={selectedRegion}
          setSelectedRegion={setSelectedRegion}
          zoomLevel={zoomLevel}
          setZoomLevel={setZoomLevel}
          mapCenterRegion={mapCenterRegion}
          setMapCenterRegion={setMapCenterRegion}
          setMapBounds={setMapBounds}
          handleLocationPermissionDenied={handleLocationPermissionDenied}
          handleLocationUnavailable={handleLocationUnavailable}
          activeFilterDropdown={activeFilterDropdown}
          dbVacancies={dbVacancies}
          onResetSearch={() => {
            setFilterSearchKeyword("");
            setPopoverSearchKeyword("");
          }}
          onListSearch={site ? undefined : () => {
            const map = kakaoMapRef.current;
            const c = map?.getCenter?.();
            setListStart(c ? { lat: c.getLat(), lng: c.getLng(), level: map.getLevel() } : null);
            setShowDetail(false);
            setListMode(true);
          }}
        />
        </AptSiteContactCtx.Provider>
        {/* [리스트검색] — 지도 화면 위에 덮는 목록 화면 (2026-12-06 사장님: 공실닷컴처럼 지도 + 블럭으로 찾기) */}
        {listMode && !site && activeCategory !== "wish" && (
          <>
          <ListQuickMenu
            registerHref={currentUser ? `${currentUser.role === "ADMIN" ? "/admin" : currentUser.role === "REALTOR" ? "/realty_admin" : "/user_admin"}?menu=gongsil&action=write` : `/login?returnTo=${encodeURIComponent("/realty_admin?menu=gongsil&action=write")}`}
            onMapSearch={() => { setShowDetail(false); setListMode(false); }}
            onWish={() => { setShowDetail(false); setListMode(false); setWishTab("wish"); handleCategoryChange("wish"); }}
            onRecent={() => { setShowDetail(false); setListMode(false); setWishTab("recent"); handleCategoryChange("wish"); }} />
          <GongsilListView
            filter={(arr) => filterVacancies({ ...vacancyFilterOptions, dbVacancies: arr })}
            base={(arr) => filterVacancies({ ...vacancyFilterOptions, activeCategory: "all", activePills: [], dbVacancies: arr })}
            showCommission={userLevel >= 2}
            search={listSearch} onSearch={setListSearch}
            headTabs={[
              { id: "all", name: "전체", on: activeCategory === "all", go: () => handleCategoryChange("all") },
              // 신축/분양/재건축 · 경매/공매는 뺌 (2026-12-10 사장님) — 위 큰 메뉴와 같게
              ...GROUP_TABS.filter((t) => t.id !== "sale").map((t) => ({ id: t.id, name: t.name, on: activeCategory === t.base && groupTab === t.id, go: () => pickGroupTab(t.id) })),
            ]}
            isAuctionMode={isAuctionMode}
            mapLoaded={mapLoaded}
            start={listStart}
            onMapSearch={() => { setShowDetail(false); setListMode(false); }}
            onOpen={(v) => {
              // 일반 매물은 홈페이지 추천매물처럼 넓은 팝업 (2026-12-06 사장님) · 경공매는 원래 상세
              if (v.trade_type !== "경매" && v.trade_type !== "공매") { setWideId(String(v.id)); return; }
              // 목록에서 고른 공실을 상세 창이 찾을 수 있게 넣어 두고 연다
              setDbVacancies((prev) => (prev.some((x) => String(x.id) === String(v.id)) ? prev : [...prev, { ...v, images: Array.isArray(v.vacancy_photos) ? [...v.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order).map((x: any) => x.url) : [] }]));
              setPrevPropertyId(null);
              setActiveProperty(v.id);
              setShowDetail(true);
              setActiveDetailTab(v.trade_type === "경매" ? "auction_detail" : "info");
              setGalleryIndex(0);
            }}
          />
          </>
        )}
        {listOn && wideId && <NewsWideModal id={wideId} onClose={closeWide} />}

        {/* 💡 지도가 너무 줌아웃되었을 때 뜨는 "줌인/확대안내" 오버레이 바
            2026-12-09 사장님: "너무 빨리 뜨네" — 9단계(수도권)에서도 매물 묶음이 다 보여서 11단계(전국)부터, 가운데 → 위쪽 검색줄 아래 작게. 공실홈페이지 네트워크 지도도 이 부품이라 같이 바뀜 */}
        {zoomLevel >= 11 && activeCategory !== "wish" && (
          <div
            style={{
              position: "absolute",
              top: 92,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 1000,
              background: "rgba(30, 41, 59, 0.9)", // 시인성을 높이기 위해 Slate 900 불투명도 약간 상승
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              padding: "10px 22px",
              borderRadius: "24px",
              boxShadow: "0 12px 30px rgba(0, 0, 0, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              display: "flex",
              alignItems: "center",
              gap: 10,
              pointerEvents: "none", // 지도 조작 방해 금지
              animation: "pulseGlow 2s infinite ease-in-out",
            }}
          >
            <style>{`
              @keyframes pulseGlow {
                0% { opacity: 0.95; transform: translateX(-50%) scale(1); }
                50% { opacity: 1; transform: translateX(-50%) scale(1.03); }
                100% { opacity: 0.95; transform: translateX(-50%) scale(1); }
              }
            `}</style>
            
            <span style={{ fontSize: 15 }}>🔍</span>
            <span
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: "#ffffff",
                letterSpacing: "-0.5px",
                fontFamily: "'Pretendard', sans-serif",
              }}
            >
              상세 매물 확인을 위해 지도를 확대해 주세요
            </span>
          </div>
        )}

        {/* 매물 조회 지연 시에만 표시하는 로딩 인디케이터 */}
        {isFetchingVacancies && (
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 10000,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 14px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.96)",
              boxShadow: "0 3px 12px rgba(15,23,42,0.14)",
              border: "1px solid rgba(226,232,240,0.9)",
              pointerEvents: "none",
            }}
          >
            <style>{`
              @keyframes pcMapLoadingDot {
                0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
                30% { transform: translateY(-7px); opacity: 1; }
              }
            `}</style>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 16 }}>
              {[0, 1, 2].map((index) => (
                <span key={index} style={{ width: 6, height: 6, borderRadius: "50%", background: "#2563eb", animation: `pcMapLoadingDot 1s ease-in-out ${index * 0.15}s infinite` }} />
              ))}
            </div>
            <span style={{ color: "#334155", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" }}>매물을 불러오는 중</span>
          </div>
        )}

      </main>

      {/* 하단 고지문 — 지도 화면엔 공용 바닥글이 없어서 맨 아래 한 줄로 (2026-12-10 사장님) */}
      {!site && (
        <div style={{ flexShrink: 0, borderTop: "1px solid #e5e7eb", background: "#f9fafb", padding: "6px 16px", fontSize: 11, lineHeight: 1.5, color: "#6b7280", textAlign: "center" }}>
          홈페이지내 내용에 대한 저작권 및 법적 책임은 자료제공자 또는 글쓴이에게 있습니다. 공실뉴스는 정보제공만을 목적으로 하며, 본 서비스를 이용함으로써 발생할 수 있는 이익이나 손해에 대하여 공실뉴스는 어떠한 책임도 지지 않습니다. 홈페이지내 모든 컨텐츠 및 자료에 대한 무단 복제나 전재, 도용을 금지합니다.
        </div>
      )}

      {/* 갤러리 풀스크린 모달 */}
      {showGalleryModal && activeProperty !== null && (() => {
        const baseProp = dbVacancies.find((v) => v.id === activeProperty);
        if (!baseProp) return null;
        const fullProp = fullDetailsMap[activeProperty] || {};
        const prop = { ...baseProp, ...fullProp };
        const images = prop.images && prop.images.length > 0 ? prop.images : [];
        if (images.length === 0 || (images.length === 1 && images[0] === "")) return null;
        return (
          <div
            onClick={() => closeGalleryModal()}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              background: "rgba(0,0,0,0.9)",
              zIndex: 99999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                closeGalleryModal();
              }}
              style={{
                position: "absolute",
                top: 20,
                right: 30,
                background: "none",
                border: "none",
                color: "#fff",
                fontSize: 50,
                cursor: "pointer",
                zIndex: 100000,
                fontWeight: 300,
                lineHeight: 1,
              }}
            >
              ×
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                width: "80%",
                maxWidth: 1000,
                height: "80%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <img src={images[galleryIndex]} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
              {images.length > 1 && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setGalleryIndex(Math.max(0, galleryIndex - 1));
                    }}
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: -80,
                      transform: "translateY(-50%)",
                      background: "rgba(255,255,255,0.15)",
                      color: "#fff",
                      border: "none",
                      width: 60,
                      height: 60,
                      borderRadius: "50%",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 28,
                      zIndex: 10000,
                    }}
                  >
                    〈
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setGalleryIndex(Math.min(images.length - 1, galleryIndex + 1));
                    }}
                    style={{
                      position: "absolute",
                      top: "50%",
                      right: -80,
                      transform: "translateY(-50%)",
                      background: "rgba(255,255,255,0.15)",
                      color: "#fff",
                      border: "none",
                      width: 60,
                      height: 60,
                      borderRadius: "50%",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 28,
                      zIndex: 10000,
                    }}
                  >
                    〉
                  </button>
                  <div
                    style={{
                      position: "absolute",
                      bottom: -50,
                      left: "50%",
                      transform: "translateX(-50%)",
                      color: "#fff",
                      fontSize: 16,
                      fontWeight: "bold",
                      background: "rgba(255,255,255,0.2)",
                      padding: "6px 20px",
                      borderRadius: 20,
                    }}
                  >
                    {galleryIndex + 1} / {images.length}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* 토스트 알림 */}
      {toastMessage && (
        <div
          style={{
            position: "fixed",
            top: "30%",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(0,0,0,0.8)",
            color: "#fff",
            padding: "12px 28px",
            borderRadius: 8,
            fontSize: 14,
            fontWeight: "bold",
            zIndex: 999999,
            boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
            animation: "toastFadeIn 0.2s ease",
            whiteSpace: "nowrap",
          }}
        >
          {toastMessage}
        </div>
      )}

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} initialTab="signup" />

      {currentUser && showCategoryModal && (
        <BookmarkCategoryModal
          isOpen={showCategoryModal}
          onClose={() => {
            setShowCategoryModal(false);
            setSelectedVacancyId(null);
          }}
          userId={currentUser.id}
          itemId={selectedVacancyId}
          type="VACANCY"
          onSuccess={() => alert("폴더 이동이 완료되었습니다.")}
        />
      )}

       <style>{`
        @keyframes toastFadeIn { from { opacity: 0; transform: translateX(-50%) translateY(-10px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
        @keyframes dropdownFadeIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        .no-scrollbar::-webkit-scrollbar { display: none !important; }
        .no-scrollbar { -ms-overflow-style: none !important; scrollbar-width: none !important; }
        .sub-gnb-scroll::-webkit-scrollbar { display: none !important; }
        .sub-gnb-scroll { -ms-overflow-style: none !important; scrollbar-width: none !important; }
      `}</style>
    </div>
  );
}
