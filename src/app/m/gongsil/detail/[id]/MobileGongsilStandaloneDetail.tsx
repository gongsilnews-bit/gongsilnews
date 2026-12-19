"use client";

import VacancyReportSheet from "@/components/common/VacancyReportSheet";
import { useAreaUnit, AreaUnitToggle } from "@/utils/areaUnit";
import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCleanAddrText, formatAreaWithPy, getMaskedAddress, getJitteredCoords, getOptionSvg } from "@/app/(map)/gongsil/gongsilHelpers";
import { getInfrastructureEntries } from "@/utils/infrastructure";
import { mountKakaoRoadview } from "@/utils/kakaoRoadview";
import PhotoViewer from "./PhotoViewer";
import { kakaoShareUrl } from "@/utils/kakaoShareUrl";
import { prepareSiteKakao } from "@/utils/siteKakao";
import { loadKakaoShare } from "@/utils/loadKakaoShare";
import { formatMoveIn } from "@/utils/moveIn";
import { restroomText } from "@/utils/restroom";
import { getDongHosuText } from "@/app/(map)/gongsil/gongsilHelpers";
import { useViewer, hiddenFor, mayBeHidden } from "@/app/m/network/_lib/useViewer";

interface MobileGongsilStandaloneDetailProps {
  vacancy: any;
  /** 중개사 홈페이지: [등록자정보] 탭 빼고 [연락하기]는 홈페이지 주인 번호 (2026-12-01 사장님). 포털에서는 주지 않음 */
  siteContact?: { name: string; phone: string; /** 홈페이지 주인 — 이 사람 물건이 아니면 [문의하기] 탭에 홈페이지 부동산 카드 */ ownerId?: string; /** 홈페이지 부동산 사무소·주인 (등록자정보 카드와 같은 모양으로, 2026-12-14) */ agency?: any; member?: any };
  photos: any[];
  agencyInfo: any;
  ownerVacancies?: any[];
  hideFalseListingReport?: boolean;
  /** 공유로 내보낼 주소. 비우면 지금 보고 있는 주소 그대로 */
  shareUrl?: string;
  /** 공유 카드에 붙는 이름. 비우면 "공실뉴스" */
  shareSiteName?: string;
  /** 공유를 [URL 복사] 하나로만 둔다 (중개사 홈페이지) */
  copyOnlyShare?: boolean;
  /**
   * 강조색. 중개사 홈페이지에서 띄울 때 그 중개사의 테마색을 받는다.
   * 이 화면은 포털 공실열람과 같이 쓰므로, 줄 때만 바꾸고 안 주면 그대로 둔다.
   */
  accentColor?: string;
  /** 중개사 홈페이지: 공유 단추 옆에 [홈] (그 홈페이지 첫 화면으로, 2026-12-03 사장님) */
  homeSubdomain?: string;
}

// 🌟 글로벌 금액 포맷터 (기존 소스 100% 동일)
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

  if (trade === "월세" && rent > 0) {
    const monthlyManwon = Math.round(rent / 10000);
    return `${formatAmount(dep)}/${monthlyManwon}만`;
  }
  if (dep > 0) return `${formatAmount(dep)}`;
  return "";
}

// 옵션 아이콘 헬퍼 (기존 소스 100% 동일)

export default function MobileGongsilStandaloneDetail({
  vacancy,
  photos,
  agencyInfo,
  hideFalseListingReport = false,
  shareUrl,
  shareSiteName,
  copyOnlyShare = false,
  accentColor,
  siteContact,
  homeSubdomain,
}: MobileGongsilStandaloneDetailProps) {
  const areaUnit = useAreaUnit(); // 면적 ㎡/평 바꿔 보기 (2026-12-10)
  const router = useRouter();
  const [reportOpen, setReportOpen] = useState(false); // 오류제보 창 (2026-11-17)
  const [detailTab, setDetailTab] = useState<"info" | "realtor">("info");
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [noCopied, setNoCopied] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null); // 사진 크게 보기 (2026-11-30 사장님: 앱과 같이)
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showShareDropdown, setShowShareDropdown] = useState(false);
  const shareDropdownRef = useRef<HTMLDivElement | null>(null);

  // 병합 이미지 목록
  const images = (photos && photos.length > 0)
    ? photos.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((p) => p.url).filter(Boolean)
    : (vacancy.images && vacancy.images.length > 0)
    ? vacancy.images
    : vacancy.photo_url
    ? [vacancy.photo_url]
    : [];

  const selectedVacancy = {
    ...vacancy,
    images,
  };
  // 목록과 같은 가림 규칙 (2026-12-19 사장님: 목록은 가렸는데 상세가 다 보였음)
  // 부동산노출 공실은 부동산 회원·관리자·내 공실만, 경매·공매는 로그인하면 보임. 누구인지 읽기 전엔 가려 둔다
  // 중개사 홈페이지(siteContact)는 따로 정한 방식이라 건드리지 않음
  const who = useViewer();
  const isAuctionProperty = selectedVacancy.trade_type === "경매" || selectedVacancy.trade_type === "공매";
  const detailMasked = !siteContact && (who.known ? hiddenFor(selectedVacancy, who) : mayBeHidden(selectedVacancy));
  const siteNet = !!siteContact?.ownerId && String((selectedVacancy as any)?.owner_id || "") !== siteContact.ownerId; // 네트워크 물건 → [문의하기] 탭 (2026-12-14)

  const goBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/m");
    }
  };

  const handleCopyUrl = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(shareUrl || window.location.href);
      alert("URL이 복사되었습니다.");
      setShowShareDropdown(false);
    }
  };

  // 공유 메뉴를 열면 카카오 도구를 미리 받아 둔다 — 누를 때 기다리지 않게
  useEffect(() => { if (showShareDropdown) void loadKakaoShare().catch(() => {}); }, [showShareDropdown]);

  const handleKakaoShare = async () => {
    // 카카오 도구가 없으면(회원 홈페이지 화면) 먼저 불러온다 — 전엔 없으면 바로 주소 복사로 넘어갔다 (2026-12-02)
    const kakao = await loadKakaoShare().catch(() => null);
    if (kakao) {
    const link = await prepareSiteKakao(); // 그 부동산 카카오 키가 있으면 그 앱으로 (카드 아래 이름이 그 부동산)
      kakao.Share.sendDefault({
        objectType: "feed",
        content: {
          title: getCleanAddrText(selectedVacancy) || `${shareSiteName || "공실뉴스"} 매물`,
          description: `${selectedVacancy.trade_type} ${formatPrice(selectedVacancy)} | ${shareSiteName || "공실뉴스"}`,
          imageUrl: selectedVacancy.images?.[0] || "",
          link: {
            mobileWebUrl: link(shareUrl || window.location.href),
            webUrl: link(shareUrl || window.location.href),
          },
        },
      });
      setShowShareDropdown(false);
    } else {
      handleCopyUrl();
    }
  };

  const targetAgency = agencyInfo || (Array.isArray(selectedVacancy.members?.agencies) ? selectedVacancy.members.agencies[0] : selectedVacancy.members?.agencies);
  const targetPhone = targetAgency?.cell || targetAgency?.phone || selectedVacancy?.members?.phone || selectedVacancy?.client_phone || "";
  const targetAgencyOwn = targetAgency, selectedVacancyOwn = selectedVacancy; // 카드에서 홈페이지 부동산으로 바꿔 끼울 때 (2026-12-14)
  const firstPhone = siteContact ? siteContact.phone : targetPhone.split(",")[0].trim();

  const itemMapRef = useRef<HTMLDivElement | null>(null);
  const roadviewRef = useRef<HTMLDivElement | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mobileRoadviewOpen, setMobileRoadviewOpen] = useState(false);
  const mobileRoadviewCanvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileRoadviewOpen || !selectedVacancy) return;
    const kakao = (window as any).kakao;
    if (!kakao || !kakao.maps || !mobileRoadviewCanvasRef.current) return;

    const coords = getJitteredCoords(selectedVacancy, true);
    if (!coords.lat || !coords.lng) return;

    return mountKakaoRoadview({
      kakao,
      container: mobileRoadviewCanvasRef.current,
      lat: coords.lat,
      lng: coords.lng,
      background: "#111827",
      messageColor: "#d1d5db",
      failureMessage: "이 위치의 로드뷰를 불러올 수 없습니다.",
    });
  }, [mobileRoadviewOpen, selectedVacancy]);

  // 1. Load Kakao Maps SDK
  useEffect(() => {
    if ((window as any).kakao?.maps?.LatLng) {
      setMapLoaded(true);
      return;
    }

    const kakaoApiKey = process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";
    const existingScript = document.querySelector('script[src*="dapi.kakao.com"]');
    if (existingScript) {
      existingScript.addEventListener("load", () => {
        if ((window as any).kakao?.maps) {
          (window as any).kakao.maps.load(() => setMapLoaded(true));
        }
      });
      return;
    }

    const script = document.createElement("script");
    script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoApiKey}&libraries=services,clusterer&autoload=false`;
    script.onload = () => {
      if ((window as any).kakao?.maps) {
        (window as any).kakao.maps.load(() => setMapLoaded(true));
      }
    };
    document.head.appendChild(script);
  }, []);

  // 2. Render Mini Map & Roadview when ready
  useEffect(() => {
    if (!mapLoaded || !(window as any).kakao?.maps) return;
    if (detailTab !== "info") return;
    const kakao = (window as any).kakao;
    let cancelled = false;
    let cleanupRoadview: (() => void) | undefined;

    const lat = selectedVacancy.lat || selectedVacancy.latitude;
    const lng = selectedVacancy.lng || selectedVacancy.longitude;

    const renderMapAndRoadview = (pos: any, roadviewLat: number, roadviewLng: number) => {
      if (cancelled) return;
      const exp = selectedVacancy.address_exposure;
      const propType = selectedVacancy.property_type || "";
      const subCategory = selectedVacancy.sub_category || "";
      const isApt = ["아파트", "오피스텔", "도시형생활주택"].some((t: string) =>
        propType.includes(t) || subCategory.includes(t)
      );
      const isPrivateAddr = exp && exp !== "번지공개" && exp !== "지번공개" && exp !== "동/호수공개";
      const useCircle = isPrivateAddr && !isApt;

      if (itemMapRef.current) {
        itemMapRef.current.innerHTML = "";
        const map = new kakao.maps.Map(itemMapRef.current, {
          center: pos,
          level: useCircle ? 5 : 3,
        });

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
        cleanupRoadview?.();
        cleanupRoadview = mountKakaoRoadview({
          kakao,
          container: roadviewRef.current,
          lat: roadviewLat,
          lng: roadviewLng,
        });
      }
    };

    if (lat && lng) {
      const roadviewLat = Number(lat);
      const roadviewLng = Number(lng);
      const pos = new kakao.maps.LatLng(roadviewLat, roadviewLng);
      renderMapAndRoadview(pos, roadviewLat, roadviewLng);
    } else if (selectedVacancy.address) {
      const geocoder = new kakao.maps.services.Geocoder();
      geocoder.addressSearch(selectedVacancy.address, (result: any, status: any) => {
        if (!cancelled && status === kakao.maps.services.Status.OK && result[0]) {
          const roadviewLat = Number(result[0].y);
          const roadviewLng = Number(result[0].x);
          const pos = new kakao.maps.LatLng(roadviewLat, roadviewLng);
          renderMapAndRoadview(pos, roadviewLat, roadviewLng);
        }
      });
    }

    return () => {
      cancelled = true;
      cleanupRoadview?.();
    };
  }, [mapLoaded, selectedVacancy, detailTab]);

  return (
    <div style={{ maxWidth: 600, margin: "0 auto", background: "#fff", minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative" }}>
      {/* 🔒 열람 제한 — 지도 안 상세(GongsilMobileDetailPanel)와 같은 모양 */}
      {detailMasked && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(255,255,255,0.96)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", zIndex: 999, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "30px 20px", textAlign: "center", boxSizing: "border-box" }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)", border: "2px solid #f59e0b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, marginBottom: 16, boxShadow: "0 8px 20px rgba(245, 158, 11, 0.2)" }}>🔒</div>
          <h3 style={{ fontSize: 20, fontWeight: 900, color: "#0f172a", margin: "0 0 10px 0", letterSpacing: "-0.5px", lineHeight: 1.35 }}>
            {isAuctionProperty ? <>회원가입하시면<br />무료 열람</> : <>중개업소 회원만<br />열람할 수 있습니다</>}
          </h3>
          <p style={{ fontSize: 13.5, color: "#64748b", lineHeight: 1.6, margin: "0 0 24px 0", wordBreak: "keep-all", maxWidth: 300 }}>
            {isAuctionProperty ? <>로그인하시면 경매·공매 물건을 바로 보실 수 있습니다.</> : <>부동산 대표님이시라면 <strong>100% 무료 중개업소 등록</strong> 후 실매물을 즉시 열람하실 수 있습니다.</>}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxWidth: 280 }}>
            <button
              onClick={() => {
                const here = window.location.pathname + window.location.search;
                if (isAuctionProperty) {
                  window.location.replace("/m/login?returnTo=" + encodeURIComponent(here));
                } else if (!who.loggedIn) {
                  localStorage.setItem("signup_member_type", "broker");
                  window.location.replace("/m/login?returnTo=" + encodeURIComponent("/m/admin/settings?tab=agency"));
                } else {
                  window.location.href = "/m/admin/settings?tab=agency";
                }
              }}
              style={{ width: "100%", padding: "13px 0", background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)", color: "#ffffff", border: "none", borderRadius: 10, fontSize: 14.5, fontWeight: 800, cursor: "pointer", boxShadow: "0 4px 14px rgba(37, 99, 235, 0.3)" }}
            >
              {isAuctionProperty ? "✨ 무료 회원가입 후 열람하기" : "✨ 중개업소 무료 가입하기 →"}
            </button>
            {who.known && !who.loggedIn && (
              <button
                onClick={() => window.location.replace("/m/login?returnTo=" + encodeURIComponent(window.location.pathname + window.location.search))}
                style={{ width: "100%", padding: "11px 0", background: "#ffffff", color: "#475569", border: "1px solid #cbd5e1", borderRadius: 10, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}
              >
                🔑 로그인
              </button>
            )}
            <button onClick={goBack} style={{ width: "100%", padding: "8px 0", background: "transparent", color: "#94a3b8", border: "none", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              닫기 (다른 매물 둘러보기)
            </button>
          </div>
        </div>
      )}
      {/* ── 3. 정상 상세 헤더 (기존 src/app/m/gongsil/page.tsx 1770-1820줄 100% 동일) ── */}
      <div style={{ zIndex: 100, background: "#fff", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", position: "sticky", top: 0 }}>
        <button onClick={goBack} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", marginLeft: "-4px" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#111827", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", margin: 0 }}>
          {detailMasked ? "공실광고 상세" : getCleanAddrText(selectedVacancy) || "공실광고 상세"}
        </h2>
        {/* Action Buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {/* 홈 — 중개사 홈페이지 첫 화면으로 */}
          {homeSubdomain && (
            <button
              type="button"
              aria-label="홈으로"
              title="홈으로"
              onClick={() => { const b = `/sites/${homeSubdomain}`; window.location.href = window.location.pathname.startsWith(b) ? b : "/"; }}
              style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, width: 34, height: 34, cursor: "pointer", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#374151", boxSizing: "border-box" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></svg>
            </button>
          )}
          {/* 공유(전달) */}
          <div style={{ position: "relative" }} ref={shareDropdownRef}>
            <button
              onClick={() => (copyOnlyShare ? handleCopyUrl() : setShowShareDropdown(!showShareDropdown))}
              title={copyOnlyShare ? "URL 복사" : "공유하기"}
              // 공유 — 테두리 있는 둥근 네모 + 점 세 개 (2026-12-02 사장님: PC 매물·기사와 같게)
              style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, width: 34, height: 34, cursor: "pointer", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", color: showShareDropdown ? "#1a73e8" : "#374151", boxSizing: "border-box" }}
            >
              {copyOnlyShare ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
              )}
            </button>
            {!copyOnlyShare && showShareDropdown && (
              <div style={{ position: "absolute", top: "100%", right: 0, marginTop: "8px", background: "#fff", border: "1px solid #e0e0e0", borderRadius: "10px", boxShadow: "0 6px 24px rgba(0,0,0,0.15)", width: "200px", zIndex: 9999, overflow: "hidden" }}>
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

      {/* ── 본문 영역 (GongsilMobileDetailPanel.tsx 100% 원형 복사) ── */}
      <div style={{ flex: 1, overflowY: "auto", paddingBottom: "90px" }}>
        {/* 이미지 슬라이더 (맨 위로 이동) */}
        {selectedVacancy.images?.[0] && (
          <div style={{ position: "relative", width: "100%", height: "220px", backgroundColor: "transparent", overflow: "hidden" }}>
            <img 
              src={selectedVacancy.images[galleryIndex] || selectedVacancy.images[0]} 
              alt="" 
              style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" }} 
              onClick={() => setViewer(galleryIndex)}
              onError={(e) => {
                const wrapper = (e.currentTarget as HTMLImageElement).parentElement;
                if (wrapper) wrapper.style.display = "none";
              }}
            />
            {selectedVacancy.images.length > 1 && (
              <>
                <button onClick={(e) => { e.stopPropagation(); setGalleryIndex(Math.max(0, galleryIndex - 1)); }} style={{ position: "absolute", top: "50%", left: 0, transform: "translateY(-50%)", background: "rgba(0,0,0,0.3)", color: "#fff", border: "none", fontSize: "20px", padding: "12px 8px", cursor: "pointer", borderRadius: "0 4px 4px 0" }}>〈</button>
                <button onClick={(e) => { e.stopPropagation(); setGalleryIndex(Math.min(selectedVacancy.images.length - 1, galleryIndex + 1)); }} style={{ position: "absolute", top: "50%", right: 0, transform: "translateY(-50%)", background: "rgba(0,0,0,0.3)", color: "#fff", border: "none", fontSize: "20px", padding: "12px 8px", cursor: "pointer", borderRadius: "4px 0 0 4px" }}>〉</button>
                <div style={{ position: "absolute", bottom: "12px", right: "12px", background: "rgba(0,0,0,0.6)", color: "#fff", fontSize: "11px", fontWeight: 600, padding: "4px 10px", borderRadius: "20px" }}>
                  {galleryIndex + 1} / {selectedVacancy.images.length}
                </div>
              </>
            )}
          </div>
        )}

        {viewer !== null && <PhotoViewer images={selectedVacancy.images} start={viewer} onClose={() => setViewer(null)} />}

        {/* 상단 핵심 정보 영역 */}
        <div style={{ padding: "20px 16px", background: "#fff" }}>
          {/* 일반 공실 매물 전용 헤더 뷰 (두 번째 스크린샷 완벽 대응) */}
          <div style={{ borderBottom: "1px solid #f3f4f6", paddingBottom: "16px" }}>
            {/* Row 1: Date, Report */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "15px", fontWeight: 800, color: "#ef4444" }}>
                  {selectedVacancy.vacancy_no || '-'}
                </span>
                {/* 물건번호 복사 (2026-12-02 사장님) — 전화·문자로 "이 번호" 말할 때 */}
                {selectedVacancy.vacancy_no && (
                  <button type="button" aria-label="물건번호 복사"
                    onClick={async () => { try { await navigator.clipboard.writeText(String(selectedVacancy.vacancy_no)); setNoCopied(true); setTimeout(() => setNoCopied(false), 1500); } catch { /* 복사 막힘 */ } }}
                    style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "3px 7px", border: "1px solid #e5e7eb", borderRadius: 6, background: "#fff", color: noCopied ? "#059669" : "#6b7280", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
                    {noCopied ? "복사됨" : "복사"}
                  </button>
                )}
              </div>
              {/* 등록 날짜 — 오른쪽 위 (2026-11-17 사장님: 허위공실광고신고 자리로, 앱과 같게) */}
              <span style={{ fontSize: "13px", color: "#888" }}>
                {selectedVacancy.created_at ? new Date(selectedVacancy.created_at).toLocaleDateString("ko-KR").slice(0, -1) : ""}
              </span>
            </div>

            {/* Row 2: Title */}
            <h1 style={{ fontSize: "22px", fontWeight: 800, color: "#111827", lineHeight: 1.35, margin: "0 0 8px" }}>
              {getCleanAddrText(selectedVacancy)}
            </h1>

            {/* Row 3: Price */}
            <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginBottom: "10px" }}>
              <span style={{ fontSize: "24px", fontWeight: 800, color: accentColor || "#1a73e8" }}>
                {selectedVacancy.trade_type} {formatPrice(selectedVacancy)}
              </span>
            </div>

            {/* Row 4: Specs */}
            <div style={{ fontSize: "13px", color: "#4b5563", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px", marginBottom: "6px" }}>
              <span>{selectedVacancy.property_type || "건물"}</span>
              <span style={{ color: "#d1d5db" }}>|</span>
              <span>{selectedVacancy.direction || "남동향"}</span>
              <span style={{ color: "#d1d5db" }}>|</span>
              <span>공급/전용 면적: {selectedVacancy.supply_m2 ? formatAreaWithPy(selectedVacancy.supply_m2, areaUnit) : "-"} / {selectedVacancy.exclusive_m2 ? formatAreaWithPy(selectedVacancy.exclusive_m2, areaUnit) : "-"}</span>
              <AreaUnitToggle />
            </div>

            {/* Row 5: Details */}
            <div style={{ fontSize: "13px", color: "#6b7280", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
              <span>방 {selectedVacancy.room_count || 1}개</span>
              <span style={{ color: "#d1d5db" }}>|</span>
              <span>주차 {selectedVacancy.parking || "가능"}</span>
              {selectedVacancy.options && selectedVacancy.options.length > 0 && (
                <>
                  <span style={{ color: "#d1d5db" }}>|</span>
                  <span>{selectedVacancy.options.slice(0, 3).join(", ")}</span>
                </>
              )}
            </div>

            {/* 테마 키워드 (상세화면 전체 노출) */}
            {selectedVacancy.themes && selectedVacancy.themes.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "10px" }}>
                {selectedVacancy.themes.map((theme: string, idx: number) => (
                  <span
                    key={idx}
                    style={{ background: "#f3f4f6", color: "#4b5563", fontSize: 13, padding: "2px 8px", borderRadius: 4, fontWeight: 500, whiteSpace: "nowrap", flexShrink: 0 }}
                  >
                    {theme.replace(/^#\s*/, "")}
                  </span>
                ))}
              </div>
            )}

            {/* 오류제보하기 — 탭 바로 위 오른쪽 (2026-11-17 사장님: 직방처럼) */}
            {!hideFalseListingReport && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "10px" }}>
                <span onClick={() => setReportOpen(true)} style={{ fontSize: "12px", color: "#888", fontWeight: 600, cursor: "pointer" }}>오류제보하기 ›</span>
              </div>
            )}
          </div>
        </div>
        {/* 로그인 여부는 서버가 확인 — 로그인 전이면 로그인 화면으로 */}
        <VacancyReportSheet vacancyId={String(selectedVacancy.id)} open={reportOpen} onClose={() => setReportOpen(false)} loggedIn
          loginHref={"/m/login?returnTo=" + encodeURIComponent(`/m/gongsil?id=${selectedVacancy.id}`)} />

        {/* 탭 네비게이션 (공실광고정보 vs 등록자정보) */}
        <div style={{ display: "flex", borderBottom: "1px solid #e5e7eb", background: "#fff", position: "sticky", top: 52, zIndex: 9 }}>
          <button onClick={() => setDetailTab("info")} style={{ flex: 1, padding: "14px", fontSize: "15px", fontWeight: detailTab === "info" ? 800 : 500, color: detailTab === "info" ? "#111827" : "#6b7280", borderBottom: detailTab === "info" ? "3px solid #111827" : "3px solid transparent", background: "none", border: "none", cursor: "pointer" }}>
            공실광고정보
          </button>
{/* 홈페이지에도 등록자정보 탭 — 등록자 카드만 (2026-12-14 사장님) */}
                    {(
                    <button onClick={() => setDetailTab("realtor")} style={{ flex: 1, padding: "14px", fontSize: "15px", fontWeight: detailTab === "realtor" ? 800 : 500, color: detailTab === "realtor" ? "#111827" : "#6b7280", borderBottom: detailTab === "realtor" ? "3px solid #111827" : "3px solid transparent", background: "none", border: "none", cursor: "pointer" }}>
            {siteNet ? "문의하기" : "등록자정보"}
          </button>
          )}
        </div>

        {detailTab === "info" ? (
          <div>
            {/* 용도 / 기본 스펙 테이블 디자인 (PC 버전 100% 대응) */}
            <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", borderBottom: "10px solid #f5f5f5" }}>
              <div style={{ fontSize: 13, color: "#444", background: "#f4f5f7", fontWeight: "bold", display: "flex", alignItems: "center", padding: "16px 12px 16px 20px", borderBottom: "1px solid #eee" }}>공실번호</div>
              <div style={{ fontSize: 14, color: "#222", fontWeight: "bold", padding: "16px 20px 16px 16px", borderBottom: "1px solid #eee", lineHeight: 1.6, wordBreak: "break-all" }}>{selectedVacancy.vacancy_no}</div>
              <div style={{ fontSize: 13, color: "#444", background: "#f4f5f7", fontWeight: "bold", display: "flex", alignItems: "center", padding: "16px 12px 16px 20px", borderBottom: "1px solid #eee" }}>소재지</div>
              <div style={{ fontSize: 14, color: "#222", fontWeight: 500, padding: "16px 20px 16px 16px", borderBottom: "1px solid #eee", lineHeight: 1.6, wordBreak: "break-all" }}>
                {getMaskedAddress(selectedVacancy)}
              </div>
              {(() => {
                const getDynamicFields = (v: any) => {
                  const formatManwon = (val: number | string | null | undefined): string => {
                    if (val === undefined || val === null) return "-";
                    const num = typeof val === "string" ? parseInt(val, 10) : val;
                    if (isNaN(num) || num <= 0) return "-";
                    
                    const eok = Math.floor(num / 10000);
                    const man = num % 10000;
                    
                    let result = "";
                    if (eok > 0) result += `${eok}억`;
                    if (man > 0) {
                      const formattedMan = man.toLocaleString("ko-KR");
                      result += (result ? " " : "") + `${formattedMan}만`;
                    }
                    return result + "원";
                  };

                  const propType = v.property_type || "";
                  const subCategory = v.sub_category || "";
                  const tradeType = v.trade_type || "";
                  const meta = v.metadata || {};

                  const fields: { label: string; value: string }[] = [];

                  // 1. 단지명 / 건물명
                  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some(t => propType.includes(t) || subCategory.includes(t));
                  const exp = v.address_exposure;
                  const isPrivateAddr = !isApt && exp && exp !== "번지공개" && exp !== "지번공개" && exp !== "동/호수공개";
                  const displayBuildingName = isPrivateAddr ? "-" : (v.building_name || "-");
                  fields.push({
                    label: isApt ? "단지명" : "건물명",
                    value: displayBuildingName
                  });

                  // 1-2. 동/호수 — 손님에겐 아파트 동만(늘), 부동산 회원에겐 고른 공개 범위대로 (2026-12-10 사장님)
                  fields.push({
                    label: "동/호수",
                    value: getDongHosuText(v, false)
                  });

                  // 1-3. 거래구분
                  fields.push({
                    label: "거래구분",
                    value: tradeType || "-"
                  });

                  // 1-4. 금액
                  let displayPrice = "-";
                  const monthlyManwon = v.monthly_rent ? Math.round(v.monthly_rent / 10000) : 0;
                  if (v.trade_type === "매매" || v.trade_type === "전세") {
                    displayPrice = v.deposit ? formatAmount(v.deposit) : "-";
                  } else if (v.trade_type) {
                    displayPrice = `${v.deposit ? formatAmount(v.deposit) : "0"}/${monthlyManwon > 0 ? `${monthlyManwon}만` : "0"}`;
                  }
                  fields.push({
                    label: "금액",
                    value: displayPrice
                  });

                  // 1-5. 관리비
                  fields.push({
                    label: "관리비",
                    value: v.maintenance_fee ? `${v.maintenance_fee / 10000}만원` : "-"
                  });

                  // 카테고리 분류
                  const isVillaHouse = propType === "빌라·주택";
                  const isCommercial = propType === "상가·사무실·건물·공장·토지";

                  // 8. 대지면적
                  // 2026-12-10 사장님: 매물 광고라 "㎡ (평)" 같이 적기 없앰 — 고른 단위 하나만, 표에 [㎡ | 평] 단추
                  const ar = (x: unknown) => formatAreaWithPy(x as string, areaUnit) || "-";
                  if (meta.land_share_m2) {
                    fields.push({ label: "대지면적", value: ar(meta.land_share_m2) });
                  }

                  // 9. 공급/전용면적 또는 연면적
                  if (subCategory !== "토지") {
                    const isStandaloneBuilding = (isVillaHouse && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) ||
                                                 (isCommercial && ["건물/빌딩", "공장/창고"].includes(subCategory));
                    
                    if (tradeType === "매매" && isStandaloneBuilding) {
                      fields.push({
                        label: "연면적",
                        value: v.supply_m2 ? ar(v.supply_m2) : "-"
                      });
                    } else {
                      fields.push({
                        label: "공급/전용면적",
                        value: `${v.supply_m2 ? ar(v.supply_m2) : "-"} / ${v.exclusive_m2 ? ar(v.exclusive_m2) : "-"}`
                      });
                    }
                  }

                  // 7. 건물규모
                  const hasScale = meta.ground_floors !== undefined || meta.underground_floors !== undefined;
                  if (hasScale) {
                    const parts = [];
                    if (meta.ground_floors !== undefined && meta.ground_floors !== null && meta.ground_floors !== "") {
                      parts.push(`지상 ${meta.ground_floors}층`);
                    }
                    if (meta.underground_floors !== undefined && meta.underground_floors !== null && meta.underground_floors !== "") {
                      parts.push(`지하 ${meta.underground_floors}층`);
                    }
                    if (parts.length > 0) {
                      fields.push({ label: "건물규모", value: parts.join(" / ") });
                    }
                  }

                  // 12. 해당층/총층
                  if (!hasScale && subCategory !== "토지") {
                    fields.push({
                      label: "해당층/총층",
                      value: `${v.current_floor || "-"} / ${v.total_floor || v.total_floors || v.floor || "-"}`
                    });
                  }

                  // 15. 주차
                  if (subCategory !== "토지") {
                    fields.push({
                      label: isCommercial ? "주차대수" : "주차가능 여부",
                      value: v.parking || "없음"
                    });
                  }

                  // 13. 방/욕실수 (주거형)
                  if (!isCommercial) {
                    fields.push({
                      label: "방/욕실수",
                      value: v.room_count == null && v.bath_count == null && v.bathroom_count == null ? "-" : `${v.room_count ?? "-"}개 / ${v.bathroom_count ?? v.bath_count ?? "-"}개` /* 없으면 0개로 지어내지 않음 (2026-12-10) */
                    });
                  }

                  // 13-2. 화장실 (상가·사무실 — 표시·광고 기준, 2026-12-10)
                  if (isCommercial && subCategory !== "토지") {
                    fields.push({ label: "화장실", value: restroomText(v) || "-" });
                  }
                  // 위반건축물 — 건물이면 모두 (2025 표시·광고 기준, 2026-12-10)
                  if (subCategory !== "토지" && (isCommercial || meta.is_illegal != null)) {
                    fields.push({ label: "위반건축물", value: meta.is_illegal ? "적발(위반)" : "해당없음" });
                  }

                  // 14. 방향 (주거형)
                  if (!isCommercial) {
                    fields.push({
                      label: "방향",
                      value: v.direction || "-"
                    });
                  }

                  // 19. 입주가능일
                  fields.push({
                    label: subCategory === "토지" ? "사용 가능일" : "입주가능일",
                    value: formatMoveIn(v.move_in_date) || (subCategory === "토지" ? "즉시사용" : "즉시입주(공실)")
                  });

                  // 20-2. 중개보수/수수료
                  const commParts = [];
                  const baseComm = v.realtor_commission || v.commission_type;
                  if (baseComm) commParts.push(baseComm);
                  if (v.commission_amount) commParts.push(`${v.commission_amount}만원`);
                  if (v.commission_etc) commParts.push(`(${v.commission_etc})`);
                  if (commParts.length > 0 && !siteContact) { // 홈페이지(손님용)에는 수수료를 보이지 않는다 (2026-12-02 사장님)
                    fields.push({
                      label: "중개보수",
                      value: commParts.join(" ")
                    });
                  }

                  const filteredFields = fields.filter(field => {
                    const isRequired = [
                      "공실광고번호",
                      "소재지",
                      "단지명",
                      "건물명",
                      "동/호수",
                      "거래구분",
                      "금액",
                      "공급/전용면적",
                      "연면적",
                      "관리비",
                      "입주가능일",
                      "사용 가능일",
                      // ↓ 표시·광고 기준 필수 — 값이 없어도 줄을 보인다 (2026-12-10 사장님)
                      "해당층/총층",
                      "건물규모",
                      "방/욕실수",
                      "화장실",
                      "방향",
                      "주차대수",
                      "주차가능 여부",
                      "준공연도",
                      "위반건축물",
                      "사용가능일"
                    ].includes(field.label);
                    if (isRequired) return true;

                    const val = field.value?.trim();
                    return val && val !== "-" && val !== "없음" && val !== "0/0" && val !== "0층 / 0층" && val !== "지하 0층 / 지상 0층" && val !== "-개 / -개";
                  });

                  return filteredFields;
                };

                return (
                  <>
                    {getDynamicFields(selectedVacancy).map((f, idx, arr) => (
                      <React.Fragment key={idx}>
                        <div style={{ fontSize: 13, color: "#444", background: "#f4f5f7", fontWeight: "bold", display: "flex", alignItems: "center", padding: "16px 12px 16px 20px", borderBottom: "1px solid #eee" }}>{f.label}</div>
                        <div style={{ fontSize: 14, color: "#222", fontWeight: 500, padding: "16px 20px 16px 16px", borderBottom: "1px solid #eee", lineHeight: 1.6, wordBreak: "break-all" }}>{arr.findIndex((x) => ["대지면적", "연면적", "공급/전용면적"].includes(x.label)) === idx /* 첫 면적 줄에만 [㎡ | 평] */ ? <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>{f.value}<AreaUnitToggle /></span> : f.value}</div>
                      </React.Fragment>
                    ))}
                  </>
                );
              })()}
              <div style={{ fontSize: 13, color: "#444", background: "#f4f5f7", fontWeight: "bold", display: "flex", alignItems: "flex-start", padding: "16px 12px 16px 20px", borderBottom: "1px solid #eee" }}>상세설명</div>
              <div style={{ fontSize: 14, color: "#222", fontWeight: 500, padding: "16px 20px 16px 16px", borderBottom: "1px solid #eee", lineHeight: 1.6, wordBreak: "break-all", whiteSpace: "pre-line" }}>{selectedVacancy.description || "-"}</div>
            </div>

            {/* ──── 옵션 ──── */}
            {selectedVacancy.options && selectedVacancy.options.length > 0 && (
              <div style={{ padding: "20px 16px", background: "#fff", borderBottom: "8px solid #f3f4f6" }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: "#111827", marginBottom: 20 }}>옵션</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
                  {selectedVacancy.options.map((optName: string, idx: number) => (
                    <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, minWidth: 55 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, background: "#f8fafc", borderRadius: "50%", border: "1px solid #e2e8f0" }}>
                        {getOptionSvg(optName)}
                      </div>
                      <span style={{ fontSize: 12, color: "#333", fontWeight: "bold", textAlign: "center", whiteSpace: "nowrap" }}>{optName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ──── 위치정보 ──── */}
            <div style={{ padding: "20px 16px 0", background: "#fff" }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#111827", marginBottom: 6 }}>위치정보</div>
              <div style={{ fontSize: 13, color: "#4b5563", marginBottom: 10, fontWeight: 500 }}>
                {getCleanAddrText(selectedVacancy)}
              </div>
              <div
                style={{
                  width: "100%",
                  height: 200,
                  borderRadius: 8,
                  overflow: "hidden",
                  border: "1px solid #eee",
                  background: "#e8eaed",
                  marginBottom: 16,
                }}
              >
                <div ref={itemMapRef} style={{ width: "100%", height: "100%" }} />
              </div>
            </div>

            {/* ──── 로드뷰 ──── */}
            <div style={{ padding: "0 16px 20px", background: "#fff", borderBottom: "8px solid #f3f4f6" }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#111827", marginBottom: 12 }}>로드뷰</div>
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  height: 200,
                  borderRadius: 8,
                  overflow: "hidden",
                  border: "1px solid #eee",
                  background: "#e8eaed",
                }}
              >
                <div ref={roadviewRef} style={{ width: "100%", height: "100%" }} />
                <div
                  style={{
                    position: "absolute",
                    right: 10,
                    bottom: 10,
                    zIndex: 10,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setMobileRoadviewOpen(true)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "6px 12px",
                      background: "#ffffff",
                      border: "1px solid #d1d5db",
                      borderRadius: 4,
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#374151",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.12)",
                      cursor: "pointer",
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="22" y1="12" x2="18" y2="12"></line>
                      <line x1="6" y1="12" x2="2" y2="12"></line>
                      <line x1="12" y1="6" x2="12" y2="2"></line>
                      <line x1="12" y1="22" x2="12" y2="18"></line>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                    <span>로드뷰 보기</span>
                  </button>
                </div>
              </div>
            </div>

            {/* ──── 주변환경 (인프라) ──── */}
            {selectedVacancy.infrastructure && Object.keys(selectedVacancy.infrastructure).filter((k) => !k.startsWith("_")).length > 0 && (
              <div style={{ padding: "20px 16px", background: "#fff", borderBottom: "8px solid #f3f4f6" }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: "#111827", marginBottom: 16 }}>주변환경</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {getInfrastructureEntries(selectedVacancy.infrastructure)
                    .map(([catName, places]) => {
                      const placeList = Array.isArray(places) ? places : [];
                      return (
                        <div key={catName} style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                          <span style={{ fontSize: 13, fontWeight: "bold", color: "#666", width: 65, flexShrink: 0, marginTop: 4 }}>
                            {catName}
                          </span>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1, alignItems: "center" }}>
                            {placeList.length > 0 ? (
                              placeList.map((place: string, idx: number) => (
                                <div key={idx} style={{ fontSize: 12, color: "#4b5563", background: "#f3f4f6", padding: "4px 8px", borderRadius: 4, fontWeight: 500 }}>
                                  {place}
                                </div>
                              ))
                            ) : (
                              <span style={{ fontSize: 12, color: "#9ca3af" }}>-</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

          </div>
        ) : (() => {
          /* 탭 2: 등록자 정보 — 홈페이지 네트워크 물건이면 [문의하기] = 같은 카드에 홈페이지 부동산 (2026-12-14 사장님) */
          const targetAgency = siteNet ? (siteContact?.agency || null) : targetAgencyOwn;
          const selectedVacancy = siteNet ? { ...selectedVacancyOwn, owner_id: siteContact?.ownerId, members: siteContact?.member || { name: siteContact?.name, phone: siteContact?.phone }, client_name: siteContact?.name, client_phone: siteContact?.phone } as any : selectedVacancyOwn;
          return (
          <div style={{ background: "#fff" }}>
            <div style={{ padding: "20px 16px", borderBottom: "8px solid #f3f4f6" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "16px", marginBottom: "20px" }}>
                {/* 프로필 사진 */}
                {selectedVacancy.members?.profile_image_url || selectedVacancy.members?.profile_photo_url || targetAgency?.profile_photo_url || targetAgency?.logo_url ? (
                  <img 
                    src={selectedVacancy.members?.profile_image_url || selectedVacancy.members?.profile_photo_url || targetAgency?.profile_photo_url || targetAgency?.logo_url} 
                    alt="프로필" 
                    style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", flexShrink: 0, border: "2px solid #e5e7eb", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }} 
                  />
                ) : (
                  <div style={{ width: 64, height: 64, borderRadius: "50%", background: siteContact && accentColor ? `color-mix(in srgb, ${accentColor} 12%, #fff)` : "#e8f0fe", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 700, color: siteContact && accentColor ? accentColor : "#508bf5", flexShrink: 0, border: "2px solid #e5e7eb" }}>
                    {(targetAgency?.agency_name || targetAgency?.name || selectedVacancy.members?.name || selectedVacancy.client_name || "?")[0]}
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 17, fontWeight: 800, color: "#111827", marginBottom: "8px", display: "flex", alignItems: "center", gap: 8 }}>
                    {selectedVacancy.owner_id ? (
                      <Link 
                        href={`/reporter/${selectedVacancy.owner_id}`} 
                        style={{ 
                          color: "#111827", 
                          textDecoration: "none", 
                          cursor: "pointer",
                        }}
                      >
                        {targetAgency ? (targetAgency.agency_name || targetAgency.name) : (selectedVacancy.members?.name || selectedVacancy.client_name)}
                      </Link>
                    ) : (
                      <span>{targetAgency ? (targetAgency.agency_name || targetAgency.name) : (selectedVacancy.members?.name || selectedVacancy.client_name)}</span>
                    )}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {targetAgency ? (
                      <>
                        <span style={{ fontSize: 13, color: "#4b5563" }}>
                          대표 {targetAgency.ceo_name || targetAgency.leader || "-"} <span style={{ color: "#e5e7eb", margin: "0 4px" }}>|</span> 등록번호 {targetAgency.registration_no || targetAgency.reg_num || "-"}
                        </span>
                        <span style={{ fontSize: 13, color: "#4b5563", wordBreak: "break-all" }}>
                          {targetAgency.address || targetAgency.addr || "-"}
                        </span>
                      </>
                    ) : (
                      <span style={{ fontSize: 13, color: "#4b5563" }}>
                        일반회원 <span style={{ color: "#e5e7eb", margin: "0 4px" }}>|</span> {selectedVacancy.members?.name || selectedVacancy.client_name || "-"}
                      </span>
                    )}
                    <span style={{ fontSize: 13, fontWeight: "bold", color: siteContact && accentColor ? accentColor : "#1a73e8", marginTop: 2, display: "flex", alignItems: "center", gap: 4 }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                      </svg>
                      전화 {targetAgency?.phone ? `${targetAgency.phone}${targetAgency?.cell && targetAgency.cell !== targetAgency.phone ? `, ${targetAgency.cell}` : ""}` : (selectedVacancy.client_phone || selectedVacancy.members?.phone || "미등록")}
                    </span>
                  </div>
                </div>
              </div>

              {/* 부동산 소개란 */}
              {targetAgency?.intro && (
                <div style={{ marginTop: 12, padding: "10px 12px", background: "#f8f9fa", borderRadius: 6, fontSize: 13, color: "#444", border: "1px solid #eee", lineHeight: 1.5 }}>
                  <div style={{ fontWeight: "bold", fontSize: 11, color: "#888", marginBottom: 4 }}>부동산 소개</div>
                  {targetAgency.intro}
                </div>
              )}
            </div>
          </div>
          );
        })()}
      </div>

      {/* ── 하단 CTA 버튼 (기존 GongsilMobileDetailPanel.tsx 1667-1681줄 100% 동일) ── */}
      <div style={{ background: "#fff", borderTop: "1px solid #e5e7eb", padding: "14px 16px 24px", position: "fixed", bottom: 0, left: 0, right: 0, maxWidth: 600, margin: "0 auto", zIndex: 100 }}>
        <button
          onClick={() => {
            if (firstPhone) {
              window.location.href = `tel:${firstPhone}`;
            } else {
              alert("등록된 연락처가 없습니다.");
            }
          }}
          style={{ width: "100%", height: "52px", borderRadius: "6px", background: accentColor || "#1a73e8", color: "#fff", fontSize: "18px", fontWeight: 800, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          {siteContact ? "문의하기" : "연락하기"}
        </button>
      </div>
      {/* ──── 모바일 전체화면 로드뷰 모달 (하단 슬라이드업) ──── */}
      {mobileRoadviewOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 999999,
            background: "#fff",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* 상단 헤더 */}
          <div
            style={{
              height: 52,
              background: "#fff",
              borderBottom: "1px solid #eee",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={() => setMobileRoadviewOpen(false)}
              aria-label="닫기"
              style={{
                position: "absolute",
                left: 12,
                background: "none",
                border: "none",
                padding: "8px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#111",
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
            <span style={{ fontSize: 16, fontWeight: 700, color: "#111" }}>위치보기</span>
          </div>

          {/* 중앙 로드뷰 캔버스 */}
          <div
            ref={mobileRoadviewCanvasRef}
            style={{
              flex: 1,
              width: "100%",
              background: "#1e293b",
              position: "relative",
              overflow: "hidden",
            }}
          />

          {/* 하단 카카오맵 바로가기 바 */}
          {(() => {
            const coords = getJitteredCoords(selectedVacancy, true);
            return (
              <div
                style={{
                  height: 56,
                  background: "#fff",
                  borderTop: "1px solid #eee",
                  display: "flex",
                  alignItems: "center",
                  padding: "0 16px",
                  flexShrink: 0,
                }}
              >
                <a
                  href={`https://map.kakao.com/link/roadview/${coords.lat},${coords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    textDecoration: "none",
                    width: "100%",
                    color: "#333",
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 22,
                      height: 22,
                      borderRadius: 4,
                      background: "#fae100",
                      color: "#371d1e",
                      fontSize: 11,
                      fontWeight: 900,
                    }}
                  >
                    k
                  </span>
                  <span style={{ flex: 1, color: "#222" }}>카카오맵에서 자세히 보기</span>
                  <span style={{ color: "#999", fontSize: 18, lineHeight: 1 }}>›</span>
                </a>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
