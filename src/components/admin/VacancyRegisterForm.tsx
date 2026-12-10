"use client";

import React, { useState, useCallback, useEffect } from "react";
import { geocodeAddress } from "@/app/actions/geocode";
import { createClient } from "@/utils/supabase/client";
import { createVacancy, syncVacancyPhotos, updateVacancy, uploadVacancyPhoto } from "@/app/actions/vacancy";
import { getPhotoLibrary, togglePhotoFavorite, hidePhotoFromLibrary } from "@/app/actions/article";
import { generateLocalPropertyDescription, type ToneType } from "@/utils/generateLocalPropertyDescription";
import { getInfrastructureEntries } from "@/utils/infrastructure";
import { useRouter } from "next/navigation";
import { useFormDraft, formatDraftAge } from "@/hooks/useFormDraft";
import AgencyQuickEditModal, { type AgencyQuickInfo } from "./AgencyQuickEditModal";
import WatermarkPicker, { useWatermarkChoice } from "./WatermarkPicker";
import { useStudioLight, Ico, ICON, NAVY } from "@/components/admin/studioLight";
import { applyCenterWatermark, type WatermarkChoice } from "@/utils/centerWatermark";
import MoveInPicker from "@/components/admin/MoveInPicker";
import { isValidMoveIn } from "@/utils/moveIn";
import { RESTROOM_COUNTS, RESTROOM_LOCS } from "@/utils/restroom";
import RegisterNotice from "@/components/admin/RegisterNotice";

/* ──────────────────────────────────────────────
   공실등록 폼 컴포넌트 (register.html 1:1 복제)
   - 챗봇 제외
   - 건축물대장 자동등록 제외
   ────────────────────────────────────────────── */

interface VacancyRegisterFormProps {
  onBack: () => void;
  darkMode?: boolean;
  userRole?: "admin" | "realtor" | "user";
  initialClientName?: string;
  initialClientPhone?: string;
  ownerId?: string;
  editData?: any;
}

interface VacancyPhotoItem {
  id: string;
  type: 'existing' | 'new';
  url?: string;
  file?: File;
  previewUrl: string;
}

// ── 전화번호 자동 하이픈 변환 유틸 ──
const formatPhoneNumber = (val: string) => {
  if (!val) return "";
  let onlyNums = val.replace(/[^0-9]/g, "");
  if (onlyNums.startsWith("02")) {
    if (onlyNums.length <= 2) return onlyNums;
    if (onlyNums.length <= 5) return `${onlyNums.slice(0, 2)}-${onlyNums.slice(2)}`;
    if (onlyNums.length <= 9) return `${onlyNums.slice(0, 2)}-${onlyNums.slice(2, 5)}-${onlyNums.slice(5)}`;
    return `${onlyNums.slice(0, 2)}-${onlyNums.slice(2, 6)}-${onlyNums.slice(6, 10)}`;
  } else if (onlyNums.startsWith("1")) {
    if (onlyNums.length <= 4) return onlyNums;
    return `${onlyNums.slice(0, 4)}-${onlyNums.slice(4, 8)}`;
  } else {
    if (onlyNums.length <= 3) return onlyNums;
    if (onlyNums.length <= 7) return `${onlyNums.slice(0, 3)}-${onlyNums.slice(3)}`;
    if (onlyNums.length <= 10) return `${onlyNums.slice(0, 3)}-${onlyNums.slice(3, 6)}-${onlyNums.slice(6)}`;
    return `${onlyNums.slice(0, 3)}-${onlyNums.slice(3, 7)}-${onlyNums.slice(7, 11)}`;
  }
};

// ── 금액 포맷 헬퍼 ──
const formatAmount = (amt: number) => {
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

const formatPrice = (v: any): string => {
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
};

// ── 1차→2차 카테고리 매핑 (원본 register.html에서 추출) ──
const SUB_CATEGORIES: Record<string, string[]> = {
  "아파트·오피스텔": ["아파트", "아파트분양권", "오피스텔", "오피스텔분양권"],
  "빌라·주택": ["빌라/연립", "다세대(통매매)", "단독/다가구", "전원주택", "상가주택"],
  "원룸·투룸(풀옵션)": ["원룸", "1.5룸", "투룸"],
  "상가·사무실·건물·공장·토지": ["상가", "사무실", "건물/빌딩", "공장/창고", "지식산업센터", "토지"],
  "분양": ["아파트", "오피스텔", "빌라", "도시형생활주택", "생활숙박시설", "상가/업무"],
};

// 상업용 카테고리 (해당층/전체층 표시, 방/욕실/방향 숨김)
const COMMERCIAL_CATEGORY = "상가·사무실·건물·공장·토지";

export default function VacancyRegisterForm({ onBack, darkMode = false, userRole = "admin", initialClientName = "", initialClientPhone = "", ownerId = "", editData }: VacancyRegisterFormProps) {
  const router = useRouter();
  // 앱 밝은 화면 — 파랑을 남색으로, 주소 검색·등록 단추 녹색도 남색으로 (2026-11-03 사장님 "공실관리도 남색 테마에 SVG, 색상으로 포인트")
  //  웹·어두운 화면은 원래 색 그대로. 체크리스트 녹색·(비공개) 주황 같은 포인트 색은 남긴다
  const stLight = useStudioLight(darkMode);
  const VPAL: Record<string, string> = { "#3b82f6": NAVY, "#2563eb": NAVY, "#1d4ed8": NAVY, "#1e3a8a": NAVY, "#eff6ff": "#eef1f7", "#bfdbfe": "#c9d3e3" };
  const VPAL_G: Record<string, string> = { "#10b981": NAVY, "#059669": NAVY, "#ecfdf5": "#f7f8fa", "#a7f3d0": "#e5e7eb", "#047857": "#374151", "#f97316": NAVY };
  const vcol = (c: string) => (stLight ? VPAL[c] || c : c);
  const vcolG = (c: string) => (stLight ? VPAL_G[c] || c : c);

  // ── 상태 관리 ──
  const [mainUsage, setMainUsage] = useState("");
  const [elevatorCnt, setElevatorCnt] = useState("");
  const [isIllegal, setIsIllegal] = useState(false);
  const [buildingStructure, setBuildingStructure] = useState("");
  const [propertyType, setPropertyType] = useState<string>("아파트·오피스텔");
  const [subCategory, setSubCategory] = useState<string>("아파트");
  const [tradeType, setTradeType] = useState<string>("매매");

  // 원룸·투룸(풀옵션)은 매매 버튼이 없으므로, 기본값 "매매"가 남아 금액 칸이 "매매가"로 뜨지 않게 전세로 맞춘다.
  useEffect(() => {
    if (propertyType === "원룸·투룸(풀옵션)" && tradeType === "매매") setTradeType("전세");
    // 다세대(통매매)는 매매만 (2026-11-17 사장님)
    if (subCategory === "다세대(통매매)" && tradeType !== "매매") setTradeType("매매");
  }, [propertyType, subCategory, tradeType]);
  const [commissionType, setCommissionType] = useState<string>("법정수수료");
  const [commissionAmount, setCommissionAmount] = useState("");
  const [commissionEtc, setCommissionEtc] = useState("");
  const [parking, setParking] = useState<string>("없음");
  const [moveInDate, setMoveInDate] = useState<string>("즉시입주(공실)");
  const [ownerRelation, setOwnerRelation] = useState<string>("본인");
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittingLabel, setSubmittingLabel] = useState("공실 등록 중입니다...");
  const submittingRef = React.useRef(false);

  // 주거형 추가 필드
  const [roomCount, setRoomCount] = useState("");
  const [bathCount, setBathCount] = useState("");
  const [restroomLoc, setRestroomLoc] = useState(""); // 상가 화장실 위치 — metadata.restroom_location (2026-12-10)
  const [direction, setDirection] = useState("");

  // 상업형 추가 필드
  const [currentFloor, setCurrentFloor] = useState("");
  const [totalFloor, setTotalFloor] = useState("");

  const isCommercial = propertyType === COMMERCIAL_CATEGORY;
  const isLand = subCategory === "토지";

  // 금액 필드
  const [deposit, setDeposit] = useState("");
  const [monthly, setMonthly] = useState("");
  const [maintenance, setMaintenance] = useState("");

  // 면적
  const [supplyM2, setSupplyM2] = useState("");
  const [supplyPy, setSupplyPy] = useState("");
  const [exclusiveM2, setExclusiveM2] = useState("");
  const [exclusivePy, setExclusivePy] = useState("");
  const [landShareM2, setLandShareM2] = useState("");
  const [landSharePy, setLandSharePy] = useState("");

  // 주소
  const [sido, setSido] = useState("");
  const [sigungu, setSigungu] = useState("");
  const [dong, setDong] = useState("");
  const [detailAddr, setDetailAddr] = useState("");
  const [addressSearchCompleted, setAddressSearchCompleted] = useState(false);
  const [buildingName, setBuildingName] = useState("");
  const [aptDong, setAptDong] = useState("");
  const [hosu, setHosu] = useState("");
  const [addressExposure, setAddressExposure] = useState("비공개");

  // 건축물대장용 코드 저장
  const [bjdongCd, setBjdongCd] = useState("");
  const [sigunguCd, setSigunguCd] = useState("");
  const [bun, setBun] = useState("");
  const [ji, setJi] = useState("");
  const [platGbCd, setPlatGbCd] = useState("0");
  /** 시세 지도 단지 번호 — apt_complexes.id 와 같은 규칙 (아파트 "11680:논현동:276-1", 오피스텔 "o:11680:역삼동:832-3").
   *  아파트·오피스텔 공실이고 주소 검색으로 구 코드·지번을 받았을 때만. 화면에는 보이지 않는다 */
  const complexIdOf = () => {
    if (propertyType !== "아파트·오피스텔" || !["아파트", "오피스텔"].includes(subCategory)) return "";
    if (!sigunguCd || !dong || !bun) return "";
    const jibun = `${platGbCd === "1" ? "산" : ""}${Number(bun)}${ji && Number(ji) ? `-${Number(ji)}` : ""}`;
    return `${subCategory === "오피스텔" ? "o:" : ""}${sigunguCd}:${dong}:${jibun}`;
  };
  const [fetchingLedger, setFetchingLedger] = useState(false);

  // 인프라 기능
  const [infraRadius, setInfraRadius] = useState("2000");
  const [isInfraLoading, setIsInfraLoading] = useState(false);
  const [infrastructure, setInfrastructure] = useState<Record<string, string[]>>({});
  const [addInfraInput, setAddInfraInput] = useState<Record<string, string>>({});

  // 동적 옵션 기능
  const [customOptionInput, setCustomOptionInput] = useState("");
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  
  // 토지 관련 옵션
  const [zoning, setZoning] = useState("");
  const [landPurpose, setLandPurpose] = useState("");
  const [terrain, setTerrain] = useState(""); // 지형/형상
  const [developmentPotential, setDevelopmentPotential] = useState(""); // 개발가능

  // 건물 매매 추가 필드
  const [roadWidth, setRoadWidth] = useState("");
  const [roadDirection, setRoadDirection] = useState(""); // 도로방향
  const [groundFloors, setGroundFloors] = useState("");
  const [undergroundFloors, setUndergroundFloors] = useState("");
  const [buildingCoverage, setBuildingCoverage] = useState(""); // 건폐율
  const [floorAreaRatio, setFloorAreaRatio] = useState(""); // 용적률
  const [currentUsage, setCurrentUsage] = useState(""); // 현용도
  const [currentRentalDeposit, setCurrentRentalDeposit] = useState(""); // 현재 임대 보증금 (만원)
  const [currentRentalMonthly, setCurrentRentalMonthly] = useState(""); // 현재 임대 월세 (만원)
  const [loanAmount, setLoanAmount] = useState(""); // 융자금 (만원)
  const [loanRate, setLoanRate] = useState(""); // 대출 연이율 (%)
  const [premiumFee, setPremiumFee] = useState(""); // 권리금 (만원)
  // 지식산업센터 특화 스펙
  const [jisanUsage, setJisanUsage] = useState("");
  const [ceilingHeight, setCeilingHeight] = useState("");
  const [powerCapacity, setPowerCapacity] = useState("");
  const [hasDriveIn, setHasDriveIn] = useState(false);
  const [hasDoorToDoor, setHasDoorToDoor] = useState(false);
  const [hasFreightElevator, setHasFreightElevator] = useState(false);
  const [freeParkingCnt, setFreeParkingCnt] = useState("");
  const [approvalYear, setApprovalYear] = useState("");

  // 전달사항
  const [description, setDescription] = useState("");
  const [aiTone, setAiTone] = useState<ToneType>("formal");
  /** 초안을 쓰는 중(1초) / 방금 채웠음 — 글이 한꺼번에 튀어나오지 않고, 알림창 대신 칸 아래 안내로 알린다 */
  const [aiWriting, setAiWriting] = useState(false);
  const [aiFilled, setAiFilled] = useState(false);

  const handleGenerateAI = () => {
    if (aiWriting) return;
    const payload = {
      propertyType,
      subCategory,
      tradeType,
      deposit,
      monthly,
      maintenance,
      currentFloor,
      totalFloor,
      exclusivePy,
      supplyPy,
      roomCount,
      bathCount,
      direction,
      selectedOptions,
      parking,
      moveInDate,
      infrastructure,
      buildingName,
      dong,
      sido,
      sigungu,
      ceilingHeight,
      powerCapacity,
      hasDriveIn,
      hasDoorToDoor,
      hasFreightElevator,
      freeParkingCnt,
      zoning,
      landPurpose,
      terrain,
      developmentPotential,
      roadWidth,
      groundFloors,
      undergroundFloors,
      realtorInfo: userRole === "realtor" ? {
        company: rCompany,
        boss: rBoss,
        tel: rTel,
        cell: rCell,
        addr: rAddr
      } : null
    };
    const text = generateLocalPropertyDescription(payload, aiTone);
    // 글은 바로 만들어지지만, 1초쯤 "작성 중"을 보여 준 뒤 채운다
    setAiFilled(false);
    setAiWriting(true);
    setTimeout(() => {
      setDescription(text);
      setAiWriting(false);
      setAiFilled(true);
    }, 1000);
  };

  // 의뢰인
  const [clientName, setClientName] = useState(initialClientName);
  const [clientPhone, setClientPhone] = useState(initialClientPhone);

  const fetchBuildingLedger = async () => {
    if (!sigunguCd || !bjdongCd || !bun) {
      alert("먼저 [주소 검색]을 통해 정확한 주소를 입력해주세요.");
      return;
    }
    setFetchingLedger(true);
    try {
      const url = `/api/building-ledger?sigunguCd=${sigunguCd}&bjdongCd=${bjdongCd}&bun=${bun}&ji=${ji}&platGbCd=${platGbCd}`;
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || json.message || "건축물대장 조회에 실패했습니다.");
        return;
      }
      const ledger = json.data;
      if (ledger) {
        if (ledger.totPkngCnt !== undefined) setParking(ledger.totPkngCnt.toString());
        if (ledger.useAprDay) {
          const rawDate = ledger.useAprDay;
          // 사용승인일은 입주가능일이 아니다 — 예전엔 입주가능일 칸에 "2019년 05월 승인"을 넣었음 (2026-12-10 없앰)
          // 대신 준공연도(사용승인) 칸에 연도를 넣는다 — 표시·광고 기준 항목
          if (/^\d{8}$/.test(rawDate)) setApprovalYear(rawDate.substring(0, 4));
        }
        if (ledger.grndFlrCnt) setTotalFloor(ledger.grndFlrCnt.toString());
        
        let p = ledger.mainPurpsCdNm || "";
        
        // 중개사의 카테고리 선택을 100% 존중하기 위해 강제 이동 로직 삭제
        
        // 새로 만든 UI 입력칸 전용 상태값에 곧바로 꽂아넣기
        if (p) setMainUsage(p);
        if (ledger.strctCdNm) setBuildingStructure(ledger.strctCdNm);
        const elvt = (Number(ledger.rideUseElvtCnt) || 0) + (Number(ledger.emgenUseElvtCnt) || 0);
        if (elvt > 0) setElevatorCnt(elvt.toString());
        
        alert(
          "✨ AI 건축물대장 분석 완료!\n" +
          "층수, 주용도, 승강기 정보 등이 자동 입력되었습니다.\n\n" +
          "⚠️ 주의사항:\n" +
          "불러온 데이터는 공공장부 기준이므로 실제 현황과 다를 수 있습니다.\n" +
          "반드시 자동 입력된 내용이 정확한지 다시 한번 확인해 주세요!\n" +
          "(※ 면적은 연동되지 않으므로 수기로 직접 입력해 주세요)"
        );
      }
    } catch (e) {
      console.error(e);
      alert("건축물대장 연동 중 오류가 발생했습니다.");
    } finally {
      setFetchingLedger(false);
    }
  };

  // AI 연동

  useEffect(() => {
    if (initialClientName) setClientName(initialClientName);
    if (initialClientPhone) setClientPhone(initialClientPhone);
  }, [initialClientName, initialClientPhone]);

  // ── 테마 관리 ──
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [customThemeInput, setCustomThemeInput] = useState("");

  // ── 수정 모드: editData가 있으면 폼 채우기 ──
  useEffect(() => {
    if (!editData) return;
    if (editData.property_type) setPropertyType(editData.property_type);
    if (editData.sub_category) setSubCategory(editData.sub_category);
    if (editData.trade_type) setTradeType(editData.trade_type);
    if (editData.commission_type) setCommissionType(editData.commission_type);
    if (editData.commission_amount) setCommissionAmount(editData.commission_amount);
    if (editData.commission_etc) setCommissionEtc(editData.commission_etc);
    if (editData.parking) setParking(editData.parking);
    if (editData.move_in_date) setMoveInDate(editData.move_in_date);
    if (editData.owner_relation) setOwnerRelation(editData.owner_relation);
    if (editData.room_count) setRoomCount(String(editData.room_count));
    if (editData.bath_count != null) setBathCount(String(editData.bath_count)); // 상가 화장실 0개도 불러오게
    if (editData.direction) setDirection(editData.direction);
    if (editData.current_floor) setCurrentFloor(editData.current_floor);
    if (editData.total_floor) setTotalFloor(editData.total_floor);
    if (editData.metadata?.approval_year) setApprovalYear(String(editData.metadata.approval_year));
    if (editData.metadata?.total_units) setTotalUnits(String(editData.metadata.total_units));
    if (editData.metadata?.complex_info) setComplexInfo(editData.metadata.complex_info);
    if (editData.deposit) setDeposit(String(editData.deposit / 10000));
    if (editData.monthly_rent) setMonthly(String(editData.monthly_rent / 10000));
    if (editData.maintenance_fee) setMaintenance(String(editData.maintenance_fee / 10000));
    if (editData.supply_m2) { setSupplyM2(String(editData.supply_m2)); setSupplyPy((Number(editData.supply_m2) * 0.3025).toFixed(1)); }
    if (editData.exclusive_m2) { setExclusiveM2(String(editData.exclusive_m2)); setExclusivePy((Number(editData.exclusive_m2) * 0.3025).toFixed(1)); }
    if (editData.metadata?.land_share_m2) { setLandShareM2(String(editData.metadata.land_share_m2)); setLandSharePy((Number(editData.metadata.land_share_m2) * 0.3025).toFixed(1)); }
    if (editData.sido) {
      setSido(editData.sido);
      setAddressSearchCompleted(true);
    }
    if (editData.sigungu) setSigungu(editData.sigungu);
    if (editData.dong) setDong(editData.dong);
    if (editData.metadata?.main_usage) setMainUsage(editData.metadata.main_usage);
    if (editData.metadata?.restroom_location) setRestroomLoc(editData.metadata.restroom_location);
    if (editData.metadata?.elevator_cnt) setElevatorCnt(editData.metadata.elevator_cnt);
    if (editData.metadata?.is_illegal) setIsIllegal(editData.metadata.is_illegal);
    if (editData.metadata?.zoning) setZoning(editData.metadata.zoning);
    if (editData.metadata?.land_purpose) setLandPurpose(editData.metadata.land_purpose);
    if (editData.metadata?.terrain) setTerrain(editData.metadata.terrain);
    if (editData.metadata?.development_potential) setDevelopmentPotential(editData.metadata.development_potential);
    if (editData.metadata?.building_coverage) setBuildingCoverage(String(editData.metadata.building_coverage));
    if (editData.metadata?.floor_area_ratio) setFloorAreaRatio(String(editData.metadata.floor_area_ratio));
    if (editData.metadata?.floor_area_ratio) setFloorAreaRatio(String(editData.metadata.floor_area_ratio));
    if (editData.metadata?.current_usage) setCurrentUsage(editData.metadata.current_usage);
    if (editData.metadata?.current_rental_deposit) setCurrentRentalDeposit(String(editData.metadata.current_rental_deposit));
    if (editData.metadata?.current_rental_monthly) setCurrentRentalMonthly(String(editData.metadata.current_rental_monthly));
    if (editData.metadata?.loan_amount) setLoanAmount(String(editData.metadata.loan_amount));
    if (editData.metadata?.loan_rate) setLoanRate(String(editData.metadata.loan_rate));
    if (editData.metadata?.premium_fee) setPremiumFee(String(editData.metadata.premium_fee));
    if (editData.metadata?.road_width) setRoadWidth(String(editData.metadata.road_width));
    if (editData.metadata?.road_direction) setRoadDirection(editData.metadata.road_direction);
    if (editData.metadata?.ground_floors) setGroundFloors(String(editData.metadata.ground_floors));
    if (editData.metadata?.underground_floors) setUndergroundFloors(String(editData.metadata.underground_floors));
    if (editData.metadata?.jisan_usage) setJisanUsage(editData.metadata.jisan_usage);
    if (editData.metadata?.ceiling_height) setCeilingHeight(String(editData.metadata.ceiling_height));
    if (editData.metadata?.power_capacity) setPowerCapacity(String(editData.metadata.power_capacity));
    if (editData.metadata?.has_drive_in !== undefined) setHasDriveIn(!!editData.metadata.has_drive_in);
    if (editData.metadata?.has_door_to_door !== undefined) setHasDoorToDoor(!!editData.metadata.has_door_to_door);
    if (editData.metadata?.has_freight_elevator !== undefined) setHasFreightElevator(!!editData.metadata.has_freight_elevator);
    if (editData.metadata?.free_parking_cnt) setFreeParkingCnt(String(editData.metadata.free_parking_cnt));

    if (editData.detail_addr) setDetailAddr(editData.detail_addr);
    if (editData.building_name) setBuildingName(editData.building_name);
    if (editData.apt_dong) setAptDong(editData.apt_dong);
    if (editData.hosu) setHosu(editData.hosu);
    if (editData.address_exposure) setAddressExposure(editData.address_exposure);
    if (editData.options) setSelectedOptions(editData.options);
    if (editData.themes) setSelectedThemes(editData.themes);
    if (editData.description) setDescription(editData.description);
    if (editData.client_name) setClientName(editData.client_name);
    if (editData.client_phone) setClientPhone(editData.client_phone);
    if (editData.realtor_commission) setRealtorCommission(editData.realtor_commission);
    if (editData.exposure_type) setExposureType(editData.exposure_type);
    if (editData.landlord_name) setLandlordName(editData.landlord_name);
    if (editData.landlord_phone) setLandlordPhone(editData.landlord_phone);
    if (editData.landlord_memo) setLandlordMemo(editData.landlord_memo);
    if (editData.lat && editData.lng) setCoords({ lat: editData.lat, lng: editData.lng });
    if (editData.infrastructure) setInfrastructure(editData.infrastructure);
    // 공실열람 시세 지도 [무료 공실등록]으로 단지만 채워 들어왔으면 주소 검색 때처럼 주변 인프라도 찾는다 (2026-11-02 사장님)
    else if (!editData.id && editData.complex_id && editData.lat && editData.lng) {
      import("@/app/actions/geocode")
        .then(({ searchNearbyInfrastructure }) => searchNearbyInfrastructure(editData.lat, editData.lng, 2000))
        .then((infra) => setInfrastructure((prev) => (Object.keys(prev || {}).length ? prev : infra)))
        .catch((e) => console.error("인프라 추출 실패:", e));
    }
    if (editData.consent !== undefined) setConsent(editData.consent);
    if (editData.vacancy_photos && editData.vacancy_photos.length > 0) {
      const sorted = [...editData.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order);
      setPhotoList(sorted.map((p: any, idx: number) => ({
        id: `exist_${idx}_${p.url}`,
        type: 'existing',
        url: p.url,
        previewUrl: p.url
      })));
    }
  }, [editData]);

  // 부동산 회원 전용 (Landlord/Realtor info)
  const [realtorCommission, setRealtorCommission] = useState("공동중개");
  const [exposureType, setExposureType] = useState("부동산노출 + 일반인노출"); // 처음 값은 모두에게 노출 (2026-10-29 사장님)
  
  // 수정 가능한 부동산/기업정보
  const [rCompany, setRCompany] = useState("");
  const [rRegNum, setRRegNum] = useState("");
  const [rBoss, setRBoss] = useState("");
  const [rBizNum, setRBizNum] = useState("");
  const [rTel, setRTel] = useState("");
  const [rCell, setRCell] = useState("");
  const [rAddr, setRAddr] = useState("");

  const loadAgency = useCallback(async () => {
    if (userRole !== "realtor" || !ownerId) return;
    const supabase = createClient();
    const { data } = await supabase.from('agencies').select('*').eq('owner_id', ownerId).single();
    if (data) {
      if (data.name) setRCompany(data.name);
      if (data.reg_num) setRRegNum(data.reg_num);
      if (data.ceo_name) setRBoss(data.ceo_name);
      if (data.biz_num) setRBizNum(data.biz_num);
      setRTel(data.phone || "");
      if (data.cell) setRCell(data.cell);
      if (data.address) setRAddr(data.address + (data.address_detail ? ` ${data.address_detail}` : ''));
    }
  }, [userRole, ownerId]);

  useEffect(() => {
    loadAgency();
    // 정보설정을 새 창에서 고치고 돌아오면 바뀐 정보로 다시 보여 준다
    window.addEventListener("focus", loadAgency);
    return () => window.removeEventListener("focus", loadAgency);
  }, [loadAgency]);

  // [수정] → 페이지 이동 대신 팝업 (작성 중인 공실 내용이 사라지지 않게)
  const [showAgencyEdit, setShowAgencyEdit] = useState(false);
  const handleAgencySaved = (info: AgencyQuickInfo) => {
    setRCompany(info.name);
    setRBoss(info.ceo_name);
    setRTel(info.phone);
    setRCell(info.cell);
    setRAddr(info.address + (info.address_detail ? ` ${info.address_detail}` : ''));
  };

  const [landlordName, setLandlordName] = useState("");
  const [landlordPhone, setLandlordPhone] = useState("");
  const [landlordMemo, setLandlordMemo] = useState("");

  // 좌표
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  /* 아파트·오피스텔 단지정보 자동 채우기 (2026-10-24 사장님)
     - 주소·동·호를 넣으면 뒤에서 조용히 받아 "빈 칸만" 채운다 (중개사가 쓴 값은 그대로)
     - 시공사·난방·역·학교 같은 단지정보는 metadata.complex_info 에 저장 → 공실열람 상세·매물보고서가 쓴다
     - 못 찾은 값은 비워 둔다 (지어내지 않음). 접힌 [단지 정보] 줄에서 고칠 수 있고, 고친 칸은 다시 받아도 그대로 */
  const [totalUnits, setTotalUnits] = useState("");
  const [complexInfo, setComplexInfo] = useState<Record<string, any> | null>(null);
  const [complexOpen, setComplexOpen] = useState(false);
  const [complexNote, setComplexNote] = useState("");
  const complexSeq = React.useRef(0);
  useEffect(() => {
    if (propertyType !== "아파트·오피스텔" || !coords) return;
    const seq = ++complexSeq.current;
    const t = setTimeout(async () => {
      try {
        const q = `lat=${coords.lat}&lng=${coords.lng}&name=${encodeURIComponent(buildingName)}&dong=${encodeURIComponent(aptDong)}&ho=${encodeURIComponent(hosu)}`;
        const r = await fetch(`/api/vacancy/complex?${q}`).then((x) => x.json());
        if (seq !== complexSeq.current || !r?.ok) return;
        const f: Record<string, string> = r.fill || {};
        const filled: string[] = [];
        const fillIf = (cur: string, set: (v: string) => void, v: string | undefined, label: string) => { if (v && !String(cur || "").trim()) { set(v); filled.push(label); } };
        fillIf(buildingName, setBuildingName, f.buildingName, "단지명");
        fillIf(totalUnits, setTotalUnits, f.totalUnits, "세대수");
        fillIf(approvalYear, setApprovalYear, f.approvalYear, "준공연도");
        fillIf(totalFloor, setTotalFloor, f.totalFloor, "전체층");
        fillIf(currentFloor, setCurrentFloor, f.currentFloor, "해당층");
        if (f.exclusiveM2 && !exclusiveM2) { setExclusiveM2(f.exclusiveM2); setExclusivePy((Number(f.exclusiveM2) * 0.3025).toFixed(1)); filled.push("전용면적"); }
        if (f.supplyM2 && !supplyM2) { setSupplyM2(f.supplyM2); setSupplyPy((Number(f.supplyM2) * 0.3025).toFixed(1)); filled.push("공급면적"); }
        if (r.complexInfo) {
          setComplexInfo((prev) => {
            const edited: string[] = prev?.edited || [];
            const keep = Object.fromEntries(edited.map((k) => [k, prev?.[k]]));
            return { ...r.complexInfo, ...keep, edited };
          });
        }
        const nm = f.buildingName || r.complexInfo?.name || "";
        setComplexNote(filled.length || r.complexInfo ? `${nm ? `${nm} · ` : ""}건축물대장·단지정보로 ${filled.length ? `${filled.join("·")}을(를) 채웠어요` : "단지 정보를 받았어요"}. 다르면 고쳐 주세요.` : "");
      } catch { /* 조용히 넘어간다 */ }
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyType, coords?.lat, coords?.lng, aptDong, hosu]);
  const setCx = (k: string, v: any) => setComplexInfo((prev) => ({ ...(prev || {}), [k]: v, edited: Array.from(new Set([...(prev?.edited || []), k])) }));
  // 단지 정보 상자의 총 세대수·준공연도는 아래 건물 칸과 같은 값을 함께 쓴다
  const cxVal = (k: string) => (k === "@units" ? totalUnits : k === "@year" ? approvalYear : complexInfo?.[k] ?? "");
  const cxSet = (k: string, v: string) => (k === "@units" ? setTotalUnits(v.replace(/[^0-9]/g, "")) : k === "@year" ? setApprovalYear(v.replace(/[^0-9]/g, "").slice(0, 4)) : setCx(k, v));
  const [geocoding, setGeocoding] = useState(false);

  // 좌측 도구 - 면적 계산기
  const [calcM2, setCalcM2] = useState("");
  const [calcPy, setCalcPy] = useState("");

  // 사진 목록 (대표사진 0번 인덱스 및 순서 관리)
  const [photoList, setPhotoList] = useState<VacancyPhotoItem[]>([]);
  // 사진 가운데 복사방지 로고 (기본: 꺼짐, 켜면 우리 사무소 상호명 — 2026-10-29)
  const [savedWmChoice, setWmChoice] = useWatermarkChoice();
  // 일반회원은 고르지 않고 공실뉴스 로고가 항상 들어간다
  const wmLocked = userRole === "user";
  const wmChoice: WatermarkChoice = wmLocked ? { on: true, kind: "logo" } : savedWmChoice;

  /* ── 이전 공실광고 모달 상태 ── */
  const [showPrevMenuModal, setShowPrevMenuModal] = useState(false);
  const [prevVacancies, setPrevVacancies] = useState<any[]>([]);
  const [isPrevLoading, setIsPrevLoading] = useState(false);

  const openPrevMenuModal = async () => {
    setShowPrevMenuModal(true);
    setIsPrevLoading(true);
    const supabase = createClient();
    let query = supabase.from('vacancies').select('*').order('created_at', { ascending: false }).limit(30);
    if (ownerId && userRole !== "admin") {
      query = query.eq('owner_id', ownerId);
    }
    const { data } = await query;
    setPrevVacancies(data || []);
    setIsPrevLoading(false);
  };

  const handleSelectPrevVacancy = (editData: any) => {
    if (editData.property_type) setPropertyType(editData.property_type);
    if (editData.sub_category) setSubCategory(editData.sub_category);
    if (editData.trade_type) setTradeType(editData.trade_type);
    if (editData.commission_type) setCommissionType(editData.commission_type);
    if (editData.commission_amount) setCommissionAmount(editData.commission_amount);
    if (editData.commission_etc) setCommissionEtc(editData.commission_etc);
    if (editData.parking) setParking(editData.parking);
    if (editData.move_in_date) setMoveInDate(editData.move_in_date);
    if (editData.owner_relation) setOwnerRelation(editData.owner_relation);
    if (editData.room_count) setRoomCount(String(editData.room_count));
    if (editData.bath_count != null) setBathCount(String(editData.bath_count)); // 상가 화장실 0개도 불러오게
    if (editData.direction) setDirection(editData.direction);
    if (editData.current_floor) setCurrentFloor(editData.current_floor);
    if (editData.total_floor) setTotalFloor(editData.total_floor);
    if (editData.deposit) setDeposit(String(editData.deposit / 10000));
    if (editData.monthly_rent) setMonthly(String(editData.monthly_rent / 10000));
    if (editData.maintenance_fee) setMaintenance(String(editData.maintenance_fee / 10000));
    if (editData.supply_m2) { setSupplyM2(String(editData.supply_m2)); setSupplyPy((Number(editData.supply_m2) * 0.3025).toFixed(1)); }
    if (editData.exclusive_m2) { setExclusiveM2(String(editData.exclusive_m2)); setExclusivePy((Number(editData.exclusive_m2) * 0.3025).toFixed(1)); }
    if (editData.sido) setSido(editData.sido);
    if (editData.sigungu) setSigungu(editData.sigungu);
    if (editData.dong) setDong(editData.dong);
    if (editData.metadata?.main_usage) setMainUsage(editData.metadata.main_usage);
    if (editData.metadata?.restroom_location) setRestroomLoc(editData.metadata.restroom_location);
    if (editData.metadata?.elevator_cnt) setElevatorCnt(editData.metadata.elevator_cnt);
    if (editData.metadata?.is_illegal) setIsIllegal(editData.metadata.is_illegal);
    if (editData.metadata?.zoning) setZoning(editData.metadata.zoning);
    if (editData.metadata?.land_purpose) setLandPurpose(editData.metadata.land_purpose);
    if (editData.metadata?.terrain) setTerrain(editData.metadata.terrain);
    if (editData.metadata?.development_potential) setDevelopmentPotential(editData.metadata.development_potential);
    if (editData.metadata?.building_coverage) setBuildingCoverage(String(editData.metadata.building_coverage));
    if (editData.metadata?.floor_area_ratio) setFloorAreaRatio(String(editData.metadata.floor_area_ratio));
    if (editData.metadata?.floor_area_ratio) setFloorAreaRatio(String(editData.metadata.floor_area_ratio));
    if (editData.metadata?.current_usage) setCurrentUsage(editData.metadata.current_usage);
    if (editData.metadata?.road_width) setRoadWidth(String(editData.metadata.road_width));
    if (editData.metadata?.road_direction) setRoadDirection(editData.metadata.road_direction);
    if (editData.metadata?.ground_floors) setGroundFloors(String(editData.metadata.ground_floors));
    if (editData.metadata?.underground_floors) setUndergroundFloors(String(editData.metadata.underground_floors));

    if (editData.detail_addr) setDetailAddr(editData.detail_addr);
    if (editData.building_name) setBuildingName(editData.building_name);
    if (editData.apt_dong) setAptDong(editData.apt_dong);
    if (editData.hosu) setHosu(editData.hosu);
    if (editData.address_exposure) setAddressExposure(editData.address_exposure);
    if (editData.options) setSelectedOptions(editData.options);
    if (editData.themes) setSelectedThemes(editData.themes);
    if (editData.description) setDescription(editData.description);
    if (editData.client_name) setClientName(editData.client_name);
    if (editData.client_phone) setClientPhone(editData.client_phone);
    if (editData.realtor_commission) setRealtorCommission(editData.realtor_commission);
    if (editData.exposure_type) setExposureType(editData.exposure_type);
    if (editData.landlord_name) setLandlordName(editData.landlord_name);
    if (editData.landlord_phone) setLandlordPhone(editData.landlord_phone);
    if (editData.landlord_memo) setLandlordMemo(editData.landlord_memo);
    if (editData.lat && editData.lng) setCoords({ lat: editData.lat, lng: editData.lng });
    if (editData.infrastructure) setInfrastructure(editData.infrastructure);
    if (editData.consent !== undefined) setConsent(editData.consent);

    if (editData.metadata) {
      if (editData.metadata.jisan_usage) setJisanUsage(editData.metadata.jisan_usage);
      if (editData.metadata.ceiling_height) setCeilingHeight(editData.metadata.ceiling_height);
      if (editData.metadata.power_capacity) setPowerCapacity(editData.metadata.power_capacity);
      if (editData.metadata.has_drive_in) setHasDriveIn(editData.metadata.has_drive_in);
      if (editData.metadata.has_door_to_door) setHasDoorToDoor(editData.metadata.has_door_to_door);
      if (editData.metadata.has_freight_elevator) setHasFreightElevator(editData.metadata.has_freight_elevator);
      if (editData.metadata.free_parking_cnt) setFreeParkingCnt(editData.metadata.free_parking_cnt);
    }

    if (editData.vacancy_photos && editData.vacancy_photos.length > 0) {
      const sorted = [...editData.vacancy_photos].sort((a: any, b: any) => a.sort_order - b.sort_order);
      setPhotoList(sorted.map((p: any, idx: number) => ({
        id: `prev_${idx}_${p.url}`,
        type: 'existing',
        url: p.url,
        previewUrl: p.url
      })));
    }
    
    setShowPrevMenuModal(false);
  };

  /* ── 포토DB 모달 상태 ── */
  const [showPhotoDbModal, setShowPhotoDbModal] = useState(false);
  const [photoDbTab, setPhotoDbTab] = useState<'전체사진' | '즐겨찾기'>('전체사진');
  const [photoDbSearch, setPhotoDbSearch] = useState('');
  const [photoDbItems, setPhotoDbItems] = useState<any[]>([]);
  const [isPhotoDbLoading, setIsPhotoDbLoading] = useState(false);

  const openPhotoDbModal = () => {
    setShowPhotoDbModal(true);
    setPhotoDbTab('전체사진');
    setPhotoDbSearch('');
    fetchPhotoDb('', false);
  };
  const fetchPhotoDb = async (searchStr: string, favOnly: boolean) => {
    setIsPhotoDbLoading(true);
    const res = await getPhotoLibrary({ search: searchStr, isFavorite: favOnly, authorId: ownerId });
    if (res.success && res.data) {
      setPhotoDbItems(res.data);
    } else {
      setPhotoDbItems([]);
    }
    setIsPhotoDbLoading(false);
  };
  useEffect(() => {
    if (showPhotoDbModal) {
      fetchPhotoDb(photoDbSearch, photoDbTab === '즐겨찾기');
    }
  }, [photoDbTab]);

  const handlePhotoDbSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPhotoDb(photoDbSearch, photoDbTab === '즐겨찾기');
  };

  const handleToggleFav = async (e: React.MouseEvent, photoId: string, currentFav: boolean) => {
    e.stopPropagation();
    const res = await togglePhotoFavorite(photoId, !currentFav);
    if (res.success) {
      setPhotoDbItems(prev => prev.map(p => p.id === photoId ? { ...p, is_favorite: !currentFav } : p));
      if (photoDbTab === '즐겨찾기') {
        fetchPhotoDb(photoDbSearch, true); 
      }
    } else {
      alert("상태 변경에 실패했습니다.");
    }
  };

  const handleHidePhoto = async (e: React.MouseEvent, photoId: string) => {
    e.stopPropagation();
    if (!confirm("이 사진을 내 포토DB에서 삭제할까요?\n기사·공실에 이미 쓰인 사진은 그대로 남습니다.")) return;
    const res = await hidePhotoFromLibrary(photoId);
    if (res.success) {
      setPhotoDbItems(prev => prev.filter(p => p.id !== photoId));
    } else {
      alert("삭제에 실패했습니다.");
    }
  };

  const handleSelectFromPhotoDb = async (photo: any) => {
    setShowPhotoDbModal(false);
    try {
      const response = await fetch(photo.url);
      const blob = await response.blob();
      const ext = photo.filename ? photo.filename.split('.').pop() : 'webp';
      const file = new File([blob], photo.filename || `db_photo_${Date.now()}.${ext}`, { type: blob.type });
      addPhotos([file]);
    } catch (err) {
      alert("사진을 불러오는 중 오류가 발생했습니다.");
    }
  };

  // ── WebP 압축 ──
  const compressToWebP = (file: File): Promise<File> => {
    if (!file.type.startsWith("image/")) return Promise.resolve(file);
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1920;
        const MAX_HEIGHT = 1080;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
        } else {
          if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) { URL.revokeObjectURL(url); return resolve(file); }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (!blob) return resolve(file);
          const newName = file.name.replace(/\.[^/.]+$/, "") + ".webp";
          resolve(new File([blob], newName, { type: "image/webp" }));
        }, "image/webp", 0.8);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  };

  const addPhotos = async (files: File[]) => {
    if (photoList.length >= 5) { alert('사진은 최대 5장까지만 등록 가능합니다.'); return; }
    const allowedFiles = files.slice(0, 5 - photoList.length);
    const compressed = await Promise.all(allowedFiles.map(async f => {
      const small = await compressToWebP(f);
      return wmChoice.on ? applyCenterWatermark(small, wmChoice.kind, rCompany) : small;
    }));
    const newItems: VacancyPhotoItem[] = compressed.map((file, idx) => ({
      id: `new_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
      type: 'new',
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPhotoList(prev => [...prev, ...newItems]);
  };

  const setRepresentativePhoto = (index: number) => {
    if (index === 0) return;
    setPhotoList(prev => {
      const target = prev[index];
      const rest = prev.filter((_, i) => i !== index);
      return [target, ...rest];
    });
  };

  const movePhotoLeft = (index: number) => {
    if (index <= 0) return;
    setPhotoList(prev => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const movePhotoRight = (index: number) => {
    setPhotoList(prev => {
      if (index >= prev.length - 1) return prev;
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const removePhoto = (index: number) => {
    setPhotoList(prev => {
      const item = prev[index];
      if (item && item.type === 'new' && item.previewUrl.startsWith('blob:')) {
        try { URL.revokeObjectURL(item.previewUrl); } catch (_) {}
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  // ── 면적 자동 변환 ──
  const handleM2Change = useCallback((val: string, setter: (v: string) => void, pySetter: (v: string) => void) => {
    setter(val);
    if (val && !isNaN(Number(val))) {
      pySetter((Number(val) * 0.3025).toFixed(1));
    } else {
      pySetter("");
    }
  }, []);

  const handlePyChange = useCallback((val: string, pySetter: (v: string) => void, m2Setter: (v: string) => void) => {
    pySetter(val);
    if (val && !isNaN(Number(val))) {
      m2Setter((Number(val) / 0.3025).toFixed(1));
    } else {
      m2Setter("");
    }
  }, []);

  // ── 주소 노출 여부 판별 ──
  const isFieldExposed = (field: "detailAddr" | "buildingName" | "aptDong" | "hosu") => {
    if (propertyType === "아파트·오피스텔") {
      if (field === "detailAddr") return true; 
      if (field === "buildingName") return true; 
      if (field === "aptDong") return addressExposure !== "비공개"; 
      if (field === "hosu") return addressExposure === "동/호수공개";
    } else {
      if (field === "detailAddr") return addressExposure !== "기본주소만공개";
      if (field === "buildingName" || field === "hosu") return addressExposure === "번지공개";
    }
    return true;
  };

  // ── 인프라 관리 ──
  const handleRadiusChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newRadius = e.target.value;
    setInfraRadius(newRadius);
    if (coords) {
      setIsInfraLoading(true);
      try {
        const { searchNearbyInfrastructure } = await import("@/app/actions/geocode");
        // 강제 딜레이 0.6초 부여 (너무 빨리 끝나면 사용자가 안 바뀌었다고 오해함)
        const [infra] = await Promise.all([
          searchNearbyInfrastructure(coords.lat, coords.lng, parseInt(newRadius, 10)),
          new Promise(res => setTimeout(res, 600))
        ]);
        setInfrastructure(infra);
      } catch (err) {
        console.error(err);
      } finally {
        setIsInfraLoading(false);
      }
    }
  };

  const handleAddInfra = (category: string) => {
    const value = addInfraInput[category];
    if (value && value.trim()) {
      setInfrastructure(prev => ({
        ...prev,
        [category]: [...(prev[category] || []), value.trim()]
      }));
      setAddInfraInput(prev => ({ ...prev, [category]: "" }));
    }
  };

  const handleRemoveInfra = (category: string, index: number) => {
    setInfrastructure(prev => ({
      ...prev,
      [category]: (prev[category] || []).filter((_, i) => i !== index)
    }));
  };

  // ── 다이나믹 옵션 관리 ──
  const currentOptionList = React.useMemo(() => {
    let base = ["주차", "엘리베이터"];
    if (propertyType === "아파트·오피스텔" || propertyType === "원룸·투룸(풀옵션)") {
      if (subCategory === "아파트분양권" || subCategory === "오피스텔분양권") {
        base = ["풀퍼니시드(풀옵션)", "시스템에어컨", "빌트인냉장고", "세탁기", "건조기", "스타일러", "식기세척기", "인덕션", "중문설치", "붙박이장"];
      } else {
        base = ["시스템에어컨", "세탁기", "건조기", "빌트인냉장고", "식기세척기", "인덕션", "붙박이장", "침대", "TV", "비데", "도어락", "무인택배함"];
      }
    } else if (propertyType === "상가·사무실·건물·공장·토지") {
      if (subCategory === "상가") {
        base = ["천장형에어컨", "테라스", "수도설비", "도시가스", "덕트설비", "전면통유리"];
      } else if (subCategory === "사무실") {
        base = ["시스템에어컨", "탕비실", "인테리어완비", "룸(회의실)", "개별난방", "남녀분리화장실", "승강기"];
      } else if (subCategory === "건물/빌딩") {
        base = ["승강기", "자주식주차", "기계식주차", "옥상정원", "시스템에어컨", "통유리외관", "관리가능"];
      } else if (subCategory === "공장/창고") {
        base = ["호이스트", "마당넓음", "높은층고(5m이상)", "대형차량진입", "동력넉넉", "에폭시바닥", "컨테이너진입가능"];
      } else if (subCategory === "지식산업센터") {
        base = ["드라이브인", "도어투도어", "화물엘리베이터", "발코니", "층고높음", "기숙사", "시스템에어컨"];
      } else if (subCategory === "토지") {
        base = ["도로접", "건축허가득", "지하수설비", "전기인입", "배수관", "평탄화완료"];
      } else {
        base = ["냉난방기", "수도설비", "가스설비", "화물용승강기", "보안시스템"];
      }
    } else if (propertyType === "빌라·주택") {
      if (subCategory === "빌라/연립") {
        base = ["시스템에어컨", "벽걸이에어컨", "세탁기", "건조기", "냉장고", "가스레인지/인덕션", "붙박이장", "비데", "도어락", "엘리베이터", "무인택배함", "CCTV"];
      } else {
        base = ["개인차고지", "마당/정원", "옥상(루프탑)", "단독테라스", "창고", "태양광설비", "방범창", "CCTV", "시스템에어컨", "붙박이장"];
      }
    }
    return Array.from(new Set([...base, ...selectedOptions]));
  }, [propertyType, subCategory, selectedOptions]);

  const toggleOption = (opt: string) => {
    setSelectedOptions(prev => prev.includes(opt) ? prev.filter(o => o !== opt) : [...prev, opt]);
  };

  const addCustomOption = () => {
    if (customOptionInput && customOptionInput.trim() && !currentOptionList.includes(customOptionInput.trim())) {
      setSelectedOptions(prev => [...prev, customOptionInput.trim()]);
      setCustomOptionInput("");
    }
  };

  const currentThemeList = React.useMemo(() => {
    if (propertyType === "아파트·오피스텔") {
      if (subCategory === "아파트분양권" || subCategory === "오피스텔분양권") {
        return Array.from(new Set(["마이너스피", "무피", "로열층", "중도금무이자", "전매제한없음", "하이엔드", "수익형", "역세권", "뻥뷰", "급매", ...selectedThemes]));
      }
      return Array.from(new Set(["신축첫입주", "특올수리", "로열층", "뻥뷰", "역세권", "풀옵션", "반려동물가능", "주차편리", "초품아", "숲세권", "전세대출가능", "즉시입주", ...selectedThemes]));
    } else if (propertyType === "원룸·투룸(풀옵션)") {
      return Array.from(new Set(["가성비", "단기임대", "주차편리", "대로변안전", "여성안심", "오피스텔", "애완견가능", ...selectedThemes]));
    } else if (propertyType === "상가·사무실·건물·공장·토지") {
      let defaultThemes: string[] = [];
      if (subCategory === "상가") {
        defaultThemes = ["대로변상가", "가시성최상", "무권리", "카페추천", "음식점추천", "코너상가", "유동인구많음"];
      } else if (subCategory === "사무실") {
        defaultThemes = ["역세권사무실", "채광우수", "가성비사무실", "사옥추천", "디자인사무실", "즉시입주", "주차편리"];
      } else if (subCategory === "건물/빌딩") {
        defaultThemes = ["사옥추천", "통임대", "수익형건물", "메디컬빌딩", "리모델링빌딩", "코너건물", "가시성우수"];
      } else if (subCategory === "공장/창고") {
        defaultThemes = ["IC인접", "대로변접", "민원없는곳", "신축공장", "물류창고", "단독공장", "저렴한임대료"];
      } else if (subCategory === "지식산업센터") {
        defaultThemes = ["드라이브인", "섹션오피스", "역세권지산", "코너호실", "로얄층", "풀인테리어", "가성비매물"];
      } else if (subCategory === "토지") {
        defaultThemes = ["공장부지", "창고부지", "전원주택지", "투자가치최상", "자연녹지", "급매물", "남향"];
      } else {
        defaultThemes = ["무권리", "코너자리", "유동인구많음", "주차대수많음", "인테리어잘됨", "층고높음", "대로변"];
      }
      return Array.from(new Set([...defaultThemes, ...selectedThemes]));
    } else if (propertyType === "빌라·주택") {
      if (subCategory === "빌라/연립") {
        return Array.from(new Set(["신축첫입주", "특올수리", "엘리베이터있음", "주차편리", "역세권", "풀옵션", "전세대출가능", "반려동물가능", "안심전세", "투룸/쓰리룸", ...selectedThemes]));
      } else {
        return Array.from(new Set(["마당있음", "테라스/옥상", "수익형부동산", "통임대/통매매", "리모델링", "조용한동네", "반려동물환영", "전원생활", "층간소음프리", "대가족추천", ...selectedThemes]));
      }
    }
    return Array.from(new Set(["급매", "추천공실광고", ...selectedThemes]));
  }, [propertyType, subCategory, selectedThemes]);

  const toggleTheme = (theme: string) => {
    setSelectedThemes(prev => prev.includes(theme) ? prev.filter(t => t !== theme) : [...prev, theme]);
  };

  const addCustomTheme = () => {
    if (customThemeInput && customThemeInput.trim() && !currentThemeList.includes(customThemeInput.trim())) {
      setSelectedThemes(prev => [...prev, customThemeInput.trim()]);
      setCustomThemeInput("");
    }
  };

  // ── 한글 금액 변환 및 키패드 ──
  const formatKoreanAmount = (value: string) => {
    const num = parseInt(value, 10);
    if (isNaN(num) || num <= 0) return "";
    let eok = Math.floor(num / 10000);
    let man = num % 10000;
    let result = "";
    if (eok > 0) result += `${eok}억 `;
    if (man > 0) {
      let manStr = "";
      const cheon = Math.floor(man / 1000);
      const rest = man % 1000;

      if (cheon > 0) manStr += `${cheon}천`;
      if (rest > 0) {
        manStr += rest;
      }
      result += `${manStr}만`;
    }
    return result.trim() + "원";
  };

  const addAmount = (amount: number, setter: (val: string) => void, currentValue: string) => {
    const currentNum = parseInt(currentValue || "0", 10);
    setter(String(currentNum + amount));
  };

  const AmountKeypad = ({ value, setter }: { value: string, setter: (val: string) => void }) => (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {[
        { label: "+50억", val: 500000 },
        { label: "+5억", val: 50000 },
        { label: "+1억", val: 10000 },
        { label: "+5000만", val: 5000 },
        { label: "+1000만", val: 1000 },
        { label: "+500만", val: 500 },
        { label: "+100만", val: 100 },
        { label: "+50만", val: 50 },
        { label: "+10만", val: 10 },
      ].map((btn, i) => (
        <button key={i} type="button" onClick={() => addAmount(btn.val, setter, value)}
          style={{ padding: "4px 8px", fontSize: 12, background: darkMode ? "#2c2d33" : "#f1f3f5", border: `1px solid ${darkMode ? "#444" : "#e5e7eb"}`, borderRadius: 6, cursor: "pointer", color: textSecondary }}>
          {btn.label}
        </button>
      ))}
      <button type="button" onClick={() => setter("")}
        style={{ padding: "4px 8px", fontSize: 12, background: "#fef2f2", border: `1px solid #fca5a5`, borderRadius: 6, cursor: "pointer", color: "#ef4444" }}>
        초기화
      </button>
    </div>
  );

  // ── 스타일 토큰 ──
  const bg = darkMode ? "#1a1b1e" : "#f4f5f7";
  const cardBg = darkMode ? "#25262b" : "#fff";
  const textPrimary = darkMode ? "#e1e4e8" : "#111827";
  const textSecondary = darkMode ? "#9ca3af" : "#6b7280";
  const border = darkMode ? "#333" : "#e1e4e8";
  const inputBg = darkMode ? "#2c2d31" : "#fff";

  // ── 공통 입력 스타일 ──
  const inputStyle: React.CSSProperties = stLight ? {
    width: "100%", height: 42, padding: "0 12px",
    border: "1px solid #d9dde3", borderRadius: 5, fontSize: 14,
    color: "#1f2937", background: "#fff", outline: "none",
    transition: "border-color 0.2s",
  } : {
    width: "100%", height: 48, padding: "0 16px",
    border: `1px solid ${border}`, borderRadius: 8, fontSize: 14,
    color: textPrimary, background: inputBg, outline: "none",
    transition: "border-color 0.2s",
  };

  const labelStyle: React.CSSProperties = stLight
    ? { fontSize: 14, fontWeight: 800, color: "#1f2937", marginBottom: 8, display: "block" }
    : { fontSize: 14, fontWeight: 700, color: textPrimary, marginBottom: 10, display: "block" };

  const reqMark = <span style={{ color: "#ef4444", marginLeft: 4 }}>*</span>;
  // 분류별 필수 입력 항목 (모바일 등록폼과 동일)
  // - 아파트·오피스텔: 금액(매매가/보증금/월세)·공급/전용면적·방/욕실 개수
  // - 빌라·주택: 금액(매매가/보증금/월세)·방/욕실 개수
  // - 원룸·투룸(풀옵션): 금액(보증금/월세)·방/욕실 개수
  // - 상가·사무실·건물·공장·토지: 금액(매매가/보증금/월세)·공급/전용면적
  //   (단, 공급/전용면적 칸이 없는 토지와 건물/빌딩·공장/창고 매매는 면적 제외, 토지는 대지면적 필수)
  // - 분양(주거형: 아파트·오피스텔·빌라·도시형생활주택·생활숙박시설): 금액(매매가/보증금/월세)·방/욕실 개수
  // - 분양(상가/업무): 금액(매매가/보증금/월세)·공급/전용면적
  const isApt = propertyType === "아파트·오피스텔";
  const isVilla = propertyType === "빌라·주택";
  const isOneRoom = propertyType === "원룸·투룸(풀옵션)";
  const isBunyang = propertyType === "분양";
  const isBunyangBiz = isBunyang && subCategory === "상가/업무";
  const hasRequiredRule = isApt || isVilla || isOneRoom || isCommercial || isBunyang;
  const isWholeBuildingSale = tradeType === "매매" && ((isVilla && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (isCommercial && ["건물/빌딩", "공장/창고"].includes(subCategory)));
  const areaRequired = (isApt || isCommercial || isBunyangBiz) && subCategory !== "토지" && !isWholeBuildingSale;
  const roomRequired = isApt || isVilla || isOneRoom || (isBunyang && !isBunyangBiz);
  const priceReq = hasRequiredRule ? reqMark : null;
  const areaReq = areaRequired ? reqMark : null;
  const landReq = isCommercial && isLand ? reqMark : null;
  const getRequiredMissing = () => {
    const missing: string[] = [];
    if (!hasRequiredRule) return missing;
    if (!deposit) missing.push(tradeType === "매매" ? "매매가" : "보증금");
    if ((tradeType === "월세" || tradeType === "단기") && !monthly) missing.push("월세");
    if (areaRequired && !supplyM2 && !supplyPy) missing.push("공급면적");
    if (areaRequired && !exclusiveM2 && !exclusivePy) missing.push("전용면적");
    if (landReq && !landShareM2 && !landSharePy) missing.push("대지면적");
    if (roomRequired && !roomCount) missing.push("방 개수");
    if (roomRequired && !bathCount) missing.push("욕실 개수");
    return missing;
  };

  // ── 선택 버튼 렌더러 ──
  const SelectBtn = ({ label, selected, onClick, flex }: { label: string; selected: boolean; onClick: () => void; flex?: number }) => (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: flex || 1, minHeight: stLight ? 42 : 48, border: stLight ? `1px solid ${selected ? NAVY : "#d9dde3"}` : selected ? `2px solid ${vcol("#1d4ed8")}` : `1px solid ${border}`,
        borderRadius: stLight ? 5 : 8, background: stLight ? (selected ? NAVY : "#fff") : selected ? (darkMode ? "#1e3a5f" : vcol("#eff6ff")) : cardBg,
        color: stLight ? (selected ? "#fff" : "#374151") : selected ? vcol("#1d4ed8") : textPrimary, fontSize: 14, fontWeight: stLight ? 700 : selected ? 700 : 500,
        cursor: "pointer", transition: "all 0.2s",
        whiteSpace: "normal", wordBreak: "keep-all", lineHeight: 1.3, padding: "4px"
      }}
    >
      {label}
    </button>
  );

  const renderSelectOrInput = (
    value: string,
    setValue: (val: string) => void,
    options: { label: string; value: string }[],
    placeholder: string
  ) => {
    const isCustom = value !== "" && !options.some(o => o.value === value);

    if (isCustom) {
      return (
        <div style={{ display: "flex", gap: 8, flex: 1 }}>
          <input
            type="text"
            placeholder={placeholder}
            value={value === " " ? "" : value}
            onChange={(e) => setValue(e.target.value || " ")}
            style={{ ...inputStyle, background: "#fff", flex: 1 }}
            autoFocus
          />
          <button
            type="button"
            onClick={() => setValue("")}
            style={{ padding: "0 12px", border: `1px solid ${border}`, borderRadius: 8, background: "#f8fafc", color: textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", flexShrink: 0 }}
          >
            취소
          </button>
        </div>
      );
    }

    return (
      <select
        value={value}
        onChange={(e) => setValue(e.target.value === "기타" ? " " : e.target.value)}
        style={{ ...inputStyle, background: "#fff", flex: 1 }}
      >
        <option value="">선택</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        <option value="기타">기타 (직접입력)</option>
      </select>
    );
  };

  // ── 작성 중 자동 보관 (다른 메뉴로 가거나 새로고침해도 되살릴 수 있게) ──
  const draftFields: Record<string, [any, (v: any) => void]> = {
    mainUsage: [mainUsage, setMainUsage],
    elevatorCnt: [elevatorCnt, setElevatorCnt],
    isIllegal: [isIllegal, setIsIllegal],
    buildingStructure: [buildingStructure, setBuildingStructure],
    propertyType: [propertyType, setPropertyType],
    subCategory: [subCategory, setSubCategory],
    tradeType: [tradeType, setTradeType],
    commissionType: [commissionType, setCommissionType],
    commissionAmount: [commissionAmount, setCommissionAmount],
    commissionEtc: [commissionEtc, setCommissionEtc],
    parking: [parking, setParking],
    moveInDate: [moveInDate, setMoveInDate],
    ownerRelation: [ownerRelation, setOwnerRelation],
    consent: [consent, setConsent],
    roomCount: [roomCount, setRoomCount],
    bathCount: [bathCount, setBathCount],
    direction: [direction, setDirection],
    currentFloor: [currentFloor, setCurrentFloor],
    totalFloor: [totalFloor, setTotalFloor],
    deposit: [deposit, setDeposit],
    monthly: [monthly, setMonthly],
    maintenance: [maintenance, setMaintenance],
    supplyM2: [supplyM2, setSupplyM2],
    supplyPy: [supplyPy, setSupplyPy],
    exclusiveM2: [exclusiveM2, setExclusiveM2],
    exclusivePy: [exclusivePy, setExclusivePy],
    landShareM2: [landShareM2, setLandShareM2],
    landSharePy: [landSharePy, setLandSharePy],
    sido: [sido, setSido],
    sigungu: [sigungu, setSigungu],
    dong: [dong, setDong],
    detailAddr: [detailAddr, setDetailAddr],
    addressSearchCompleted: [addressSearchCompleted, setAddressSearchCompleted],
    buildingName: [buildingName, setBuildingName],
    aptDong: [aptDong, setAptDong],
    hosu: [hosu, setHosu],
    addressExposure: [addressExposure, setAddressExposure],
    bjdongCd: [bjdongCd, setBjdongCd],
    sigunguCd: [sigunguCd, setSigunguCd],
    bun: [bun, setBun],
    ji: [ji, setJi],
    platGbCd: [platGbCd, setPlatGbCd],
    infraRadius: [infraRadius, setInfraRadius],
    infrastructure: [infrastructure, setInfrastructure],
    selectedOptions: [selectedOptions, setSelectedOptions],
    zoning: [zoning, setZoning],
    landPurpose: [landPurpose, setLandPurpose],
    terrain: [terrain, setTerrain],
    developmentPotential: [developmentPotential, setDevelopmentPotential],
    roadWidth: [roadWidth, setRoadWidth],
    roadDirection: [roadDirection, setRoadDirection],
    groundFloors: [groundFloors, setGroundFloors],
    undergroundFloors: [undergroundFloors, setUndergroundFloors],
    buildingCoverage: [buildingCoverage, setBuildingCoverage],
    floorAreaRatio: [floorAreaRatio, setFloorAreaRatio],
    currentUsage: [currentUsage, setCurrentUsage],
    currentRentalDeposit: [currentRentalDeposit, setCurrentRentalDeposit],
    currentRentalMonthly: [currentRentalMonthly, setCurrentRentalMonthly],
    loanAmount: [loanAmount, setLoanAmount],
    loanRate: [loanRate, setLoanRate],
    premiumFee: [premiumFee, setPremiumFee],
    jisanUsage: [jisanUsage, setJisanUsage],
    ceilingHeight: [ceilingHeight, setCeilingHeight],
    powerCapacity: [powerCapacity, setPowerCapacity],
    hasDriveIn: [hasDriveIn, setHasDriveIn],
    hasDoorToDoor: [hasDoorToDoor, setHasDoorToDoor],
    hasFreightElevator: [hasFreightElevator, setHasFreightElevator],
    freeParkingCnt: [freeParkingCnt, setFreeParkingCnt],
    approvalYear: [approvalYear, setApprovalYear],
    description: [description, setDescription],
    aiTone: [aiTone, setAiTone],
    clientName: [clientName, setClientName],
    clientPhone: [clientPhone, setClientPhone],
    selectedThemes: [selectedThemes, setSelectedThemes],
    realtorCommission: [realtorCommission, setRealtorCommission],
    exposureType: [exposureType, setExposureType],
    landlordName: [landlordName, setLandlordName],
    landlordPhone: [landlordPhone, setLandlordPhone],
    landlordMemo: [landlordMemo, setLandlordMemo],
    coords: [coords, setCoords],
  };
  const draftSnapshot: Record<string, any> = {};
  for (const k of Object.keys(draftFields)) draftSnapshot[k] = draftFields[k][0];
  // 새 사진은 브라우저에 보관할 수 없어, 이미 올라가 있는 사진 주소만 보관한다
  draftSnapshot.savedPhotoUrls = photoList.filter(p => p.type === 'existing' && p.url).map(p => p.url);
  const draftKey = (userRole === "realtor" && !ownerId) ? null : `gongsil-vacancy-draft:${userRole}:${ownerId || "me"}:${editData?.id || "new"}`;
  const draft = useFormDraft(draftKey, draftSnapshot);
  const restoreDraft = () => {
    const data = draft.takePending();
    if (!data) return;
    for (const k of Object.keys(draftFields)) {
      if (k in data) draftFields[k][1](data[k]);
    }
    if (Array.isArray(data.savedPhotoUrls) && data.savedPhotoUrls.length > 0) {
      setPhotoList(data.savedPhotoUrls.map((url: string, idx: number) => ({ id: `draft_${idx}_${url}`, type: 'existing', url, previewUrl: url })));
    }
  };

  // ── 체크리스트 계산 ──
  const checkItems = [
    { label: "공실광고 분류 선택 완료", done: !!propertyType },
    { label: "소재지 상세 주소", done: !!sido && !!sigungu && !!dong },
    { label: "거래유형/금액 입력", done: !!tradeType && (!!deposit || tradeType === "매매") },
    { label: "홍보용 사진 등록", done: photoList.length > 0 },
    { label: "의뢰인 정보 기입", done: !!clientName && !!clientPhone },
  ];
  const doneCount = checkItems.filter(c => c.done).length;
  const progress = Math.round((doneCount / checkItems.length) * 100);

  return (
    <div className={stLight ? "gs-vf" : undefined} style={{ flex: 1, background: stLight ? "#f7f8fa" : bg, position: "relative", overflowY: "auto", height: "100%" }} onChangeCapture={draft.markDirty} onClickCapture={draft.markDirty}>
      {stLight && <style>{VF_CSS}</style>}
      {/* AI 멘트 로딩 오버레이 제거됨 - 로컬 템플릿 기반 즉시 생성 */}
      {/* ── 타이틀 및 백버튼 ── */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "28px 24px 20px", borderBottom: `1px solid ${border}`, background: cardBg }}>
        <button type="button" onClick={onBack} style={{ height: 36, padding: "0 16px", background: "#fff", color: "#4b5563", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}>
          ← 목록으로
        </button>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: textPrimary, margin: 0 }}>{editData?.id ? "공실수정" : "공실등록"}</h1>
      </div>

      {/* ── 작성 중이던 내용 되살리기 ── */}
      {draft.pendingSavedAt && (
        <div style={{ maxWidth: 1360, width: "calc(100% - 40px)", boxSizing: "border-box", margin: "16px auto 0", padding: "14px 20px", borderRadius: 10, background: darkMode ? "#1e3a5f" : vcol("#eff6ff"), border: `1px solid ${darkMode ? vcol("#1d4ed8") : vcol("#bfdbfe")}`, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          {stLight ? <span style={{ color: NAVY, display: "flex" }}><Ico size={18} d={ICON.folder} /></span> : <span style={{ fontSize: 18 }}>📝</span>}
          <div style={{ flex: 1, minWidth: 240, fontSize: 14, color: darkMode ? vcol("#bfdbfe") : vcol("#1e3a8a"), lineHeight: 1.5 }}>
            <strong>작성 중이던 내용이 있습니다.</strong> ({formatDraftAge(draft.pendingSavedAt)} 자동 보관)
            <div style={{ fontSize: 12, opacity: 0.85 }}>새로 고른 사진은 보관되지 않아 다시 올려 주셔야 해요.</div>
          </div>
          <button type="button" onClick={(e) => { e.stopPropagation(); restoreDraft(); }} style={{ height: 36, padding: "0 18px", borderRadius: 8, border: "none", background: vcol("#2563eb"), color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>불러오기</button>
          <button type="button" onClick={(e) => { e.stopPropagation(); if (confirm("보관된 내용을 지울까요?")) draft.discardPending(); }} style={{ height: 36, padding: "0 14px", borderRadius: 8, border: `1px solid ${darkMode ? "#444" : "#cbd5e1"}`, background: darkMode ? "#2c2d31" : "#fff", color: textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>지우기</button>
        </div>
      )}

      {/* ── 3단 레이아웃 ── */}
      <div style={{ display: "flex", gap: 0, maxWidth: 1400, margin: "0 auto", padding: "24px 20px 120px", alignItems: "flex-start" }}>

        {/* ============ 좌측 사이드바: 빠른 입력 / 도구 ============ */}
        <div style={{ width: 300, flexShrink: 0, marginRight: 20, position: "sticky", top: 24 }}>
          <div className="gs-vf-card" style={{ background: cardBg, borderRadius: 14, padding: "28px 24px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <h2 className="gs-vf-side" style={{ fontSize: 17, fontWeight: 800, color: textPrimary, margin: "0 0 8px", borderBottom: `2px solid ${textPrimary}`, paddingBottom: 12 }}>빠른 입력 / 도구</h2>

            {/* 이전 공실광고 불러오기 */}
            <button type="button" onClick={openPrevMenuModal} style={{ width: "100%", height: 48, border: `1px solid ${border}`, borderRadius: 8, background: cardBg, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 14, fontWeight: 600, color: textPrimary, marginTop: 16 }}>
              ↻ 이전 공실광고 불러오기
            </button>

            {/* 구분선 */}
            <div style={{ borderTop: `1px dashed ${border}`, margin: "20px 0" }} />

            {/* 면적 계산기 */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: textPrimary, marginBottom: 10 }}>면적 계산기 (m² ↔ 평)</div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden" }}>
                <input type="number" placeholder="m²" value={calcM2} onChange={(e) => { setCalcM2(e.target.value); if (e.target.value) setCalcPy((Number(e.target.value) * 0.3025).toFixed(1)); else setCalcPy(""); }}
                  style={{ ...inputStyle, width: 80, minWidth: 0, flex: "1 1 0", height: 40, padding: "0 8px" }} />
                <span style={{ color: textSecondary, fontSize: 14, fontWeight: 600, flexShrink: 0 }}>=</span>
                <input type="text" placeholder="평" value={calcPy} readOnly
                  style={{ ...inputStyle, width: 80, minWidth: 0, flex: "1 1 0", height: 40, padding: "0 8px", background: darkMode ? "#1a1b1e" : "#f9fafb" }} />
              </div>
            </div>


          </div>
        </div>

        {/* ============ 중앙 메인 폼 ============ */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="gs-vf-card gs-vf-main" style={{ background: cardBg, borderRadius: 14, padding: "36px 40px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>

            {/* ── 섹션 1: 분류 및 주소 ── */}
            <h2 className="gs-vf-sec" style={{ fontSize: 20, fontWeight: 800, color: textPrimary, margin: "0 0 24px", borderBottom: `2px solid ${textPrimary}`, paddingBottom: 16 }}>
              공실 분류 및 위치 주소
            </h2>

            {/* 공실광고 대분류 */}
            <label style={labelStyle}>공실광고 대분류 (1차) {reqMark}</label>
            <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
              {["아파트·오피스텔", "빌라·주택", "원룸·투룸(풀옵션)", "상가·사무실·건물·공장·토지", "분양"].map(t => (
                <SelectBtn key={t} label={t} selected={propertyType === t} onClick={() => { 
                  setPropertyType(t); 
                  const defaultSub = SUB_CATEGORIES[t]?.[0] || "";
                  setSubCategory(defaultSub); 
                  if (t === "아파트·오피스텔") setAddressExposure("비공개"); else setAddressExposure("기본주소만공개");
                  if (defaultSub === "원룸" || defaultSub === "1.5룸") setRoomCount("1");
                  if (defaultSub === "투룸") setRoomCount("2");
                }} />
              ))}
            </div>

            {/* 상세 종류 선택 (2차) */}
            {SUB_CATEGORIES[propertyType] && (
              <div style={{ marginBottom: 24 }}>
                <label style={{ ...labelStyle, color: "#f97316", fontSize: 13 }}>상세 종류 선택 (2차)</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {SUB_CATEGORIES[propertyType].map(s => (
                    <SelectBtn key={s} label={s === "빌라/연립" ? "빌라/연립(다세대)" /* 글자만, 저장 값은 그대로 (2026-11-17) */ : s} selected={subCategory === s} onClick={() => {
                      setSubCategory(s);
                      if (s === "원룸" || s === "1.5룸") setRoomCount("1");
                      if (s === "투룸") setRoomCount("2");
                    }} />
                  ))}
                </div>
              </div>
            )}

            {/* ── 구분선 ── */}
            <div style={{ borderTop: `1px dashed ${border}`, margin: "32px 0" }} />

            {/* ── 위치/주소 ── */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <h2 className="gs-vf-subt" style={{ fontSize: 20, fontWeight: 800, color: textPrimary, margin: 0 }}>위치/주소</h2>
              <button type="button" onClick={() => {
                if (typeof window !== "undefined") {
                  const script = document.createElement("script");
                  script.src = "//t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
                  script.onload = () => {
                    new (window as any).daum.Postcode({
                      oncomplete: async (data: any) => {
                        const parsedSido = data.sido || "";
                        const parsedSigungu = data.sigungu || "";
                        const parsedDong = data.bname || "";
                        setSido(parsedSido);
                        setSigungu(parsedSigungu);
                        setDong(parsedDong);
                        setAddressSearchCompleted(true);
                        
                        let remainingAddr = data.roadAddress || data.jibunAddress || "";
                        const prefixes = [parsedSido, parsedSigungu, parsedDong].filter(Boolean);
                        prefixes.forEach(p => {
                          if (remainingAddr.startsWith(p)) remainingAddr = remainingAddr.slice(p.length).trim();
                        });
                        
                        setDetailAddr(remainingAddr);
                        setBuildingName(data.buildingName || "");

                        // 건축물대장용 파라미터 추출
                        setSigunguCd(data.sigunguCode || "");
                        setBjdongCd(data.bcode ? data.bcode.substring(5) : "");
                        const targetJibun = data.jibunAddress || data.autoJibunAddress || "";
                        const match = targetJibun.match(/(\d+)(?:-(\d+))?/);
                        if (match) {
                          setBun(match[1]);
                          setJi(match[2] || "0");
                        }
                        setPlatGbCd(targetJibun.includes("산 ") ? "1" : "0");

                        // 카카오 Geocoder REST API로 좌표 자동 추출
                        setGeocoding(true);
                        try {
                          const result = await geocodeAddress(data.address || data.roadAddress || data.jibunAddress);
                          if (result.success && result.lat && result.lng) {
                            setCoords({ lat: result.lat, lng: result.lng });
                            console.log(`\u2705 좌표 변환 성공: ${result.lat}, ${result.lng}`);
                            
                            try {
                              const { searchNearbyInfrastructure } = await import("@/app/actions/geocode");
                              // infraRadius 초기값이 2000이므로 2000으로 인프라 기본 탐색 실행
                              const infra = await searchNearbyInfrastructure(result.lat, result.lng, 2000);
                              setInfrastructure(infra);
                            } catch(e) {
                              console.error("인프라 추출 실패:", e);
                            }
                          } else {
                            console.warn('\u26a0\ufe0f 좌표 변환 실패:', result.error);
                            setCoords(null);
                          }
                        } catch (err) {
                          console.error('\uc88c\ud45c \ubcc0\ud658 \uc911 \uc624\ub958:', err);
                          setCoords(null);
                        } finally {
                          setGeocoding(false);
                        }
                      }
                    }).open();
                  };
                  document.head.appendChild(script);
                }
              }} style={{ height: 42, padding: "0 18px", background: vcolG("#10b981"), color: "#fff", border: "none", borderRadius: 7, fontSize: 15, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 2px 5px rgba(16,185,129,0.25)" }}>
                {stLight ? <Ico size={16} d={ICON.search} /> : "🔍 "}주소 먼저 검색
              </button>
            </div>

            {!addressSearchCompleted && (
              <div style={{ marginBottom: 16, padding: "13px 16px", background: vcolG("#ecfdf5"), border: `1px solid ${vcolG("#a7f3d0")}`, borderRadius: 8, color: vcolG("#047857"), fontSize: 14, fontWeight: 700 }}>
                1단계: 위의 <strong>주소 먼저 검색</strong> 버튼을 눌러 주소를 선택해주세요. 선택하면 시/도와 상세 주소가 자동으로 입력됩니다.
              </div>
            )}

            <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>시/도 {reqMark}</label>
                <input type="text" placeholder="주소검색 후 자동입력" value={sido} onChange={(e) => setSido(e.target.value)} disabled={!addressSearchCompleted} style={{ ...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>시/군/구 {reqMark}</label>
                <input type="text" placeholder="주소검색 후 자동입력" value={sigungu} onChange={(e) => setSigungu(e.target.value)} disabled={!addressSearchCompleted} style={{ ...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>읍/면/동/리 {reqMark}</label>
                <input type="text" placeholder="주소검색 후 자동입력" value={dong} onChange={(e) => setDong(e.target.value)} disabled={!addressSearchCompleted} style={{ ...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>상세주소 {!isFieldExposed("detailAddr") && userRole !== "user" && <span style={{ color: "#f97316", fontSize: 12 }}>(비공개)</span>}</label>
                <input type="text" placeholder="주소검색 후 상세주소 입력" value={detailAddr} onChange={(e) => setDetailAddr(e.target.value)} disabled={!addressSearchCompleted} style={{ ...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
              <div style={{ flex: propertyType === "아파트·오피스텔" ? 1.5 : 1 }}>
                <label style={labelStyle}>{propertyType === "아파트·오피스텔" ? "단지명" : "건물명"} {!isFieldExposed("buildingName") && userRole !== "user" && <span style={{ color: "#f97316", fontSize: 12 }}>(비공개)</span>}</label>
                <input type="text" placeholder={propertyType === "아파트·오피스텔" ? "예: 래미안아파트" : "예: 행복빌라"} value={buildingName} onChange={(e) => setBuildingName(e.target.value)} style={inputStyle} />
              </div>
              
              {propertyType === "아파트·오피스텔" ? (
                <>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>동 {!isFieldExposed("aptDong") && userRole !== "user" && <span style={{ color: "#f97316", fontSize: 12 }}>(비공개)</span>}</label>
                    <input type="text" placeholder="예: 101동" value={aptDong} onChange={(e) => setAptDong(e.target.value)} style={inputStyle} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>호수 {!isFieldExposed("hosu") && userRole !== "user" && <span style={{ color: "#f97316", fontSize: 12 }}>(비공개)</span>}</label>
                    <input type="text" placeholder="예: 405호" value={hosu} onChange={(e) => setHosu(e.target.value)} style={inputStyle} />
                  </div>
                </>
              ) : (
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>호수 {!isFieldExposed("hosu") && userRole !== "user" && <span style={{ color: "#f97316", fontSize: 12 }}>(비공개)</span>}</label>
                  <input type="text" placeholder="예: 101호" value={hosu} onChange={(e) => setHosu(e.target.value)} style={inputStyle} />
                </div>
              )}
            </div>

            {propertyType === "아파트·오피스텔" && complexNote && (
              <div style={{ marginTop: -8, marginBottom: 16, fontSize: 12.5, color: textSecondary }}>ⓘ {complexNote}</div>
            )}

            {/* 단지 정보 — 처음엔 접혀 있다. 자동으로 받은 값을 확인·수정 (비우면 공실열람에 안 나옴) */}
            {propertyType === "아파트·오피스텔" && (
              <div style={{ marginTop: -4, marginBottom: 16 }}>
                <button type="button" onClick={() => setComplexOpen(!complexOpen)} style={{ border: 0, background: "none", padding: 0, cursor: "pointer", fontSize: 13.5, fontWeight: 700, color: textSecondary }}>
                  {complexOpen ? "▾" : "▸"} 단지 정보 <span style={{ fontWeight: 500 }}>{complexInfo?.checked ? "· ✓ 확인함 (눌러서 다시 보기)" : "(자동으로 채움 · 눌러서 확인·수정)"}</span>
                </button>
                {complexOpen && (
                  // 주변 인프라 칸과 같은 회색 상자 (2026-10-24 사장님)
                  <div style={{ marginTop: 12, background: darkMode ? "#1a1b1e" : "#f9fafb", padding: 16, borderRadius: 8, border: `1px solid ${border}` }}>
                    {([
                      [["@units", "총 세대수", ""], ["@year", "준공연도", ""]],
                      [["builder", "시공사", "예: GS건설"], ["heating", "난방 방식", "예: 지역난방"]],
                      [["dongs", "동 수", "예: 8"], ["topFloor", "최고층", "예: 29"]],
                      [["hall", "복도 유형", "예: 계단식"], ["parking", "총 주차대수", "예: 506"]],
                      [["subway", "가까운 역", "예: 7호선 반포역"], ["subwayTime", "역까지", "예: 5분이내"]],
                      [["sizeMix", "평형 구성", ""]], // 한 줄이 길어 칸 전체
                      [["school", "학교", "예: 원촌초등학교, 원촌중학교"], null],
                    ] as ([string, string, string] | null)[][]).map((row, i) => (
                      <div key={i} style={{ display: "flex", gap: 24, marginBottom: 12 }}>
                        {row.map((c, j) => c ? (
                          <div key={j} style={{ flex: 1 }}>
                            <label style={labelStyle}>{c[1]}</label>
                            <input type="text" placeholder="자료 없음 · 직접 입력" value={cxVal(c[0])} onChange={(e) => cxSet(c[0], e.target.value)} style={inputStyle} />
                          </div>
                        ) : <div key={j} style={{ flex: 1 }} />)}
                      </div>
                    ))}
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ flex: 1, fontSize: 12, color: textSecondary }}>건축물대장·공동주택관리정보 기준이라 실제와 다를 수 있어요. 비워 둔 칸은 공실열람에 나오지 않아요.</div>
                      {/* [확인] — 다 봤으면 접는다 (2026-10-24 사장님) */}
                      <button type="button" onClick={() => { setComplexOpen(false); setCx("checked", true); }} style={{ flexShrink: 0, padding: "8px 18px", borderRadius: 8, border: 0, background: "#1a3a6b", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>확인</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 노출 범위 설정 */}
            {userRole !== "user" && (
              <div style={{ background: darkMode ? "#1a1b1e" : "#f9fafb", padding: "16px 20px", borderRadius: 10, border: `1px solid ${border}`, marginBottom: 24 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: textPrimary, marginBottom: 12 }}>주소 노출 범위 설정</div>
                <div style={{ display: "flex", gap: 20 }}>
                  {propertyType === "아파트·오피스텔" ? (
                    <>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer" }}>
                        <input type="radio" name="addressExposure" checked={addressExposure === "동/호수공개"} onChange={() => setAddressExposure("동/호수공개")} /> 동/호수공개
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer" }}>
                        <input type="radio" name="addressExposure" checked={addressExposure === "동수공개"} onChange={() => setAddressExposure("동수공개")} /> 동수공개
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer" }}>
                        <input type="radio" name="addressExposure" checked={addressExposure === "비공개"} onChange={() => setAddressExposure("비공개")} /> 동호수비공개
                      </label>
                    </>
                  ) : (
                    <>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer" }}>
                        <input type="radio" name="addressExposure" checked={addressExposure === "번지공개"} onChange={() => setAddressExposure("번지공개")} /> 번지공개
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer" }}>
                        <input type="radio" name="addressExposure" checked={addressExposure === "본번지만공개"} onChange={() => setAddressExposure("본번지만공개")} /> 본번지만공개
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer" }}>
                        <input type="radio" name="addressExposure" checked={addressExposure === "기본주소만공개"} onChange={() => setAddressExposure("기본주소만공개")} /> 기본주소만공개
                      </label>
                    </>
                  )}
                </div>
              </div>
            )}

            <div style={{ background: darkMode ? "#1e3a5f" : vcol("#eff6ff"), borderRadius: 8, padding: "12px 16px", marginBottom: 8, fontSize: 13, color: vcol("#3b82f6"), fontWeight: 600 }}>
              확인 주소: {(() => {
                if (!sido) return "주소를 입력해주세요.";
                const parts = [sido, sigungu, dong];
                
                let exposedDetail = "";
                if (isFieldExposed("detailAddr") && detailAddr) {
                  if (addressExposure === "본번지만공개") {
                    if (detailAddr.includes("-")) {
                      exposedDetail = detailAddr.split("-")[0].trim();
                    } else {
                      const dParts = detailAddr.trim().split(" ");
                      if (dParts.length > 1 && !isNaN(Number(dParts[dParts.length - 1]))) {
                        dParts.pop();
                      }
                      exposedDetail = dParts.join(" ");
                    }
                  } else {
                    exposedDetail = detailAddr;
                  }
                }
                if (exposedDetail) parts.push(exposedDetail);

                if (isFieldExposed("buildingName") && buildingName) parts.push(buildingName);
                if (propertyType === "아파트·오피스텔" && isFieldExposed("aptDong") && aptDong) parts.push(aptDong);
                if (isFieldExposed("hosu") && hosu) parts.push(hosu);
                return parts.join(" ");
              })()}
            </div>
            {geocoding && (
              <div style={{ fontSize: 12, color: vcol("#3b82f6"), marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                ⏳ 주소로부터 좌표를 추출하는 중...
              </div>
            )}
            {!geocoding && coords && (
              <div style={{ fontSize: 12, color: "#10b981", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                ✅ 좌표 추출 완료: 위도 {coords.lat.toFixed(6)}, 경도 {coords.lng.toFixed(6)}
              </div>
            )}
            {!geocoding && sido && !coords && (
              <div style={{ fontSize: 12, color: "#f59e0b", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                ⚠️ 좌표 추출 실패 — 주소를 다시 검색해 주세요.
              </div>
            )}

            {/* 인프라/주변정보 */}
            {coords && (
              <div style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>주변 인프라 (자동 완성)</label>
                  <select value={infraRadius} onChange={handleRadiusChange} style={{ padding: "4px 8px", fontSize: 12, borderRadius: 6, border: `1px solid ${border}`, background: cardBg, color: textPrimary, outline: "none", cursor: "pointer" }}>
                    <option value="500">반경 500m</option>
                    <option value="1000">반경 1km</option>
                    <option value="2000">반경 2km</option>
                    <option value="3000">반경 3km</option>
                    <option value="5000">반경 5km</option>
                  </select>
                </div>
                {isInfraLoading ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center", justifyContent: "center", background: darkMode ? "#1a1b1e" : "#f8fafc", padding: "40px 16px", borderRadius: 8, border: `1px dashed ${border}` }}>
                    <div style={{ fontSize: 24 }}>⏳</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: textPrimary }}>반경 {(parseInt(infraRadius)/1000).toFixed(1).replace('.0', '')}km 내 주변 인프라 재검색 중...</div>
                    <div style={{ fontSize: 12, color: textSecondary }}>가장 가까운 순서대로 새로운 데이터를 불러오고 있습니다.</div>
                  </div>
                ) : (
                 <div style={{ display: "flex", flexDirection: "column", gap: 12, background: darkMode ? "#1a1b1e" : "#f9fafb", padding: 16, borderRadius: 8, border: `1px solid ${border}` }}>
                  {getInfrastructureEntries(infrastructure)
                    .map(([catName, places]) => {
                      const placeList = Array.isArray(places) ? places : [];
                      return (
                        <div key={catName} style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, color: textPrimary, width: 65, flexShrink: 0, marginTop: 4 }}>
                            {catName}
                          </span>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, flex: 1 }}>
                            {placeList.map((place, idx) => (
                              <div key={idx} style={{ display: "flex", alignItems: "center", padding: "2px 8px 2px 10px", background: cardBg, border: `1px solid ${border}`, borderRadius: 16 }}>
                                <span style={{ fontSize: 13, color: textSecondary }}>{place}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveInfra(catName, idx)}
                                  style={{ marginLeft: 4, background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 14, fontWeight: 700, padding: "0 4px", display: "flex", alignItems: "center" }}
                                  title="삭제"
                                >✕</button>
                              </div>
                            ))}
                            <div style={{ display: "flex", alignItems: "center" }}>
                              <input type="text" value={addInfraInput[catName] || ""} onChange={(e) => setAddInfraInput(prev => ({ ...prev, [catName]: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddInfra(catName); } }}
                                placeholder="+ 직접 추가 (엔터)"
                                style={{ fontSize: 12, padding: "3px 10px", borderRadius: 16, border: `1px dashed ${border}`, background: "transparent", outline: "none", width: 120, color: textPrimary }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                 </div>
                )}
              </div>
            )}



            {/* ── 구분선 ── */}
            <div style={{ borderTop: `1px dashed ${border}`, margin: "32px 0" }} />

            {/* ── 섹션 2: 거래 및 상세 정보 ── */}
            <div className="gs-vf-sec" style={{ display: "flex", alignItems: "center", margin: "0 0 24px", borderBottom: `2px solid ${textPrimary}`, paddingBottom: 16 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: textPrimary, margin: 0 }}>
                거래 및 상세 정보
              </h2>
            </div>

            {/* 거래유형 */}
            <label style={labelStyle}>거래유형 {reqMark}</label>
            <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
              {["매매", "전세", "월세", "단기"]
                .filter(t => !(propertyType === "원룸·투룸(풀옵션)" && t === "매매"))
                .filter(t => !(subCategory === "다세대(통매매)" && t !== "매매")) /* 다세대(통매매)는 매매만 */
                .map(t => (
                <SelectBtn key={t} label={t} selected={tradeType === t} onClick={() => setTradeType(t)} />
              ))}
            </div>

            {/* 금액 입력 (거래유형에 따라 동적) */}
            {tradeType === "매매" && (
              <div style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>매매가{priceReq}</label>
                  {deposit && <span style={{ color: "#f97316", fontSize: 13, fontWeight: 700 }}>{formatKoreanAmount(deposit)}</span>}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <input type="number" placeholder="예: 30000" value={deposit} onChange={(e) => setDeposit(e.target.value)} style={{ ...inputStyle, flex: 1 }} />
                  <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>만원</span>
                </div>
                <AmountKeypad value={deposit} setter={setDeposit} />
              </div>
            )}
            {(tradeType === "전세") && (
              <div style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>보증금{priceReq}</label>
                  {deposit && <span style={{ color: "#f97316", fontSize: 13, fontWeight: 700 }}>{formatKoreanAmount(deposit)}</span>}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <input type="number" placeholder="예: 20000" value={deposit} onChange={(e) => setDeposit(e.target.value)} style={{ ...inputStyle, flex: 1 }} />
                  <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>만원</span>
                </div>
                <AmountKeypad value={deposit} setter={setDeposit} />
              </div>
            )}
            {(tradeType === "월세" || tradeType === "단기") && (
              <>
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <label style={{ ...labelStyle, marginBottom: 0 }}>보증금{priceReq}</label>
                      {deposit && <span style={{ color: vcol("#3b82f6"), fontSize: 13, fontWeight: 700 }}>{formatKoreanAmount(deposit)}</span>}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <input type="number" placeholder="예: 1000" value={deposit} onChange={(e) => setDeposit(e.target.value)} style={{ ...inputStyle }} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>만원</span>
                    </div>
                    <AmountKeypad value={deposit} setter={setDeposit} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                       <label style={{ ...labelStyle, marginBottom: 0 }}>월세{priceReq}</label>
                       {monthly && <span style={{ color: vcol("#3b82f6"), fontSize: 13, fontWeight: 700 }}>{formatKoreanAmount(monthly)}</span>}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <input type="number" placeholder="예: 50" value={monthly} onChange={(e) => setMonthly(e.target.value)} style={{ ...inputStyle }} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>만원</span>
                    </div>
                    <AmountKeypad value={monthly} setter={setMonthly} />
                  </div>
                </div>
              </>
            )}

            {/* 관리비 (토지 제외) */}
            {!isLand && (
            <>
            <label style={labelStyle}>관리비 {maintenance && <span style={{ color: vcol("#3b82f6"), fontSize: 13, fontWeight: 700 }}>{formatKoreanAmount(maintenance)}</span>}</label>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 24, maxWidth: 400 }}>
              <input type="text" placeholder="예: 10" value={maintenance} onChange={(e) => setMaintenance(e.target.value)} style={{ ...inputStyle }} />
              <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>만원</span>
            </div>
            </>
            )}

            {/* 면적 */}
            {!isLand && !(tradeType === "매매" && ((propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory)))) && (
            <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>공급면적{areaReq}</label>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input type="number" placeholder="예: 25.4" value={supplyPy}
                    onChange={(e) => handlePyChange(e.target.value, setSupplyPy, setSupplyM2)}
                    style={{ ...inputStyle, flex: 1 }} />
                  <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>평</span>
                  <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>=</span>
                  <input type="number" placeholder="예: 84" value={supplyM2}
                    onChange={(e) => handleM2Change(e.target.value, setSupplyM2, setSupplyPy)}
                    style={{ ...inputStyle, flex: 1 }} />
                  <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>m²</span>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>전용면적{areaReq}</label>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input type="number" placeholder="예: 18.8" value={exclusivePy}
                    onChange={(e) => handlePyChange(e.target.value, setExclusivePy, setExclusiveM2)}
                    style={{ ...inputStyle, flex: 1 }} />
                  <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>평</span>
                  <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>=</span>
                  <input type="number" placeholder="예: 59" value={exclusiveM2}
                    onChange={(e) => handleM2Change(e.target.value, setExclusiveM2, setExclusivePy)}
                    style={{ ...inputStyle, flex: 1 }} />
                  <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>m²</span>
                </div>
              </div>
            </div>
            )}

            {(propertyType === "빌라·주택" || propertyType === COMMERCIAL_CATEGORY) && (tradeType === "매매" || isLand) && subCategory !== "지식산업센터" && (
              <>
              {/* 1행: 대지면적 | 용도지역 (또는 연면적) */}
              <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>대지면적{landReq}</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input type="number" placeholder="예: 10" value={landSharePy}
                      onChange={(e) => handlePyChange(e.target.value, setLandSharePy, setLandShareM2)}
                      style={{ ...inputStyle, flex: 1 }} />
                    <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>평</span>
                    <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>=</span>
                    <input type="number" placeholder="예: 33" value={landShareM2}
                      onChange={(e) => handleM2Change(e.target.value, setLandShareM2, setLandSharePy)}
                      style={{ ...inputStyle, flex: 1 }} />
                    <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>m²</span>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  {tradeType === "매매" && ((propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory))) ? (
                    <>
                      <label style={labelStyle}>연면적</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <input type="number" placeholder="예: 25.4" value={supplyPy}
                          onChange={(e) => handlePyChange(e.target.value, setSupplyPy, setSupplyM2)}
                          style={{ ...inputStyle, flex: 1 }} />
                        <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>평</span>
                        <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>=</span>
                        <input type="number" placeholder="예: 84" value={supplyM2}
                          onChange={(e) => handleM2Change(e.target.value, setSupplyM2, setSupplyPy)}
                          style={{ ...inputStyle, flex: 1 }} />
                        <span style={{ color: textSecondary, fontSize: 13, flexShrink: 0 }}>m²</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <label style={labelStyle}>용도지역</label>
                      <select
                        value={zoning}
                        onChange={(e) => setZoning(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">선택</option>
                    {["1종전용주거", "2종전용주거", "1종일반주거", "2종일반주거", "3종일반주거", "준주거", "중심상업", "일반상업", "근린상업", "유통상업", "보전녹지", "생산녹지", "자연녹지", "보전관리", "생산관리", "계획관리", "농림지역", "자연환경보전"].map(v => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                  </>
                  )}
                </div>
              </div>
              {/* 2행 이하: 토지 전용 필드 */}
              {isLand && (
              <>
                {/* 2행: 토지 용도(지목) | 도로 폭 */}
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>토지 용도(지목)</label>
                    <select
                      value={landPurpose}
                      onChange={(e) => setLandPurpose(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">선택</option>
                      {["전", "답", "과수원", "목장용지", "임야", "광천지", "염전", "대", "공장용지", "학교용지", "주차장", "주유소용지", "창고용지", "도로", "철도용지", "제방", "하천", "구거", "유지", "양어장", "수도용지", "공원", "체육용지", "유원지", "종교용지", "사적지", "묘지", "잡종지"].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>도로 폭</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input type="number" placeholder="예: 6" value={roadWidth} onChange={(e) => setRoadWidth(e.target.value)} style={inputStyle} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>m</span>
                    </div>
                  </div>
                </div>

                {/* 3행: 건폐율 | 용적률 */}
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>건폐율</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input type="number" placeholder="예: 60" value={buildingCoverage} onChange={(e) => setBuildingCoverage(e.target.value)} style={inputStyle} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>%</span>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>용적률</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input type="number" placeholder="예: 200" value={floorAreaRatio} onChange={(e) => setFloorAreaRatio(e.target.value)} style={inputStyle} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>%</span>
                    </div>
                  </div>
                </div>

                {/* 4행: 현재이용 | 지형/형상 */}
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>현재이용 (현용도)</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {renderSelectOrInput(
                        currentUsage,
                        setCurrentUsage,
                        ["나대지", "농경지", "주차장", "과수원", "잡종지", "창고지"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>지형/형상</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {renderSelectOrInput(
                        terrain,
                        setTerrain,
                        ["평지", "완경사", "급경사", "고지", "저지"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                  </div>
                </div>

                {/* 5행: 개발가능 | 사용 가능일 */}
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>개발가능 여부</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {renderSelectOrInput(
                        developmentPotential,
                        setDevelopmentPotential,
                        ["즉시 가능", "허가 필요", "개발 불가", "협의 필요"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>사용 가능일</label>
                    <MoveInPicker value={moveInDate} onChange={setMoveInDate} nowLabel="즉시사용" inputStyle={inputStyle} />
                  </div>
                </div>
              </>
              )}
              </>
            )}
            {!isLand && tradeType === "매매" && ((propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory))) && (
              <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>건폐율</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="number" placeholder="예: 60" value={buildingCoverage} onChange={(e) => setBuildingCoverage(e.target.value)} style={inputStyle} />
                    <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>%</span>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>용적률</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="number" placeholder="예: 200" value={floorAreaRatio} onChange={(e) => setFloorAreaRatio(e.target.value)} style={inputStyle} />
                    <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>%</span>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>용도지역</label>
                  <select
                    value={zoning}
                    onChange={(e) => setZoning(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">선택</option>
                    {["1종전용주거", "2종전용주거", "1종일반주거", "2종일반주거", "3종일반주거", "준주거", "중심상업", "일반상업", "근린상업", "유통상업", "보전녹지", "생산녹지", "자연녹지", "보전관리", "생산관리", "계획관리", "농림지역", "자연환경보전"].map(v => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* 공통 필드: 해당층 / 전체층 (단독 건물 매매 시 지상/지하 층수 및 도로 폭으로 대체) */}
            {isLand ? null : (tradeType === "매매" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)", "빌딩/건물", "공장/창고", "상가건물", "상가/업무"].includes(subCategory || "") || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory || ""))) ? (
              <>
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>지상 층수</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input type="number" placeholder="예: 5" value={groundFloors} onChange={(e) => setGroundFloors(e.target.value)} style={inputStyle} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>층</span>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>지하 층수</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input type="number" placeholder="예: 1" value={undergroundFloors} onChange={(e) => setUndergroundFloors(e.target.value)} style={inputStyle} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>층</span>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>도로 폭</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input type="number" placeholder="예: 6" value={roadWidth} onChange={(e) => setRoadWidth(e.target.value)} style={inputStyle} />
                      <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>m</span>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    {propertyType === "상가·사무실·건물·공장·토지" ? (
                      <>
                        <label style={labelStyle}>준공연도</label>
                        <select value={approvalYear} onChange={(e) => setApprovalYear(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                          <option value="">선택 (선택사항)</option>
                          {Array.from({length: 2026 - 1980 + 1}, (_, i) => 2026 - i).map(y => (
                            <option key={y} value={y}>{y}년</option>
                          ))}
                          <option value="1979">1980년 이전</option>
                        </select>
                      </>
                    ) : (
                      propertyType === "빌라·주택" && (
                        <>
                          <label style={labelStyle}>도로 방향</label>
                          <select value={roadDirection} onChange={(e) => setRoadDirection(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                            <option value="">선택</option>
                            {["남","북","동","서","남동","남서","북동","북서","남측","북측","동측","서측","남동측","남서측","북동측","북서측","남향","북향","동향","서향"].map(d => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                        </>
                      )
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div style={{ display: "flex", gap: 24, marginBottom: isCommercial ? 24 : 16 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>해당층</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <input type="text" placeholder={propertyType === "상가·사무실·건물·공장·토지" ? "예: 1, B1, 1~2, 1층전체" : (propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory) ? "예: 일부, 1, 2, 전체" : "예: 3, 저층, 고층")} value={currentFloor} onChange={(e) => setCurrentFloor(e.target.value)} style={inputStyle} />
                    {(!currentFloor || !isNaN(Number(currentFloor))) && <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>층</span>}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {(() => {
                      if (propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) return ['일부', '1층', '2층', '전체'];
                      if (propertyType === "상가·사무실·건물·공장·토지") return tradeType === "매매" ? ['지하', '루프탑', '통매매'] : ['지하', '루프탑', '통임대'];
                      if (propertyType === "빌라·주택" || propertyType === "원룸·투룸(풀옵션)") return ['지하', '저층', '중층', '고층', '옥탑'];
                      return ['저층', '중층', '고층'];
                    })().map(f => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setCurrentFloor(currentFloor === f ? "" : f)}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 20,
                          border: currentFloor === f ? `1px solid ${vcol("#3b82f6")}` : `1px solid ${border}`,
                          background: currentFloor === f ? (darkMode ? vcol("#1e3a8a") : vcol("#eff6ff")) : cardBg,
                          color: currentFloor === f ? vcol("#3b82f6") : textSecondary,
                          fontSize: 12,
                          fontWeight: currentFloor === f ? 700 : 500,
                          cursor: "pointer",
                          transition: "all 0.2s"
                        }}
                      >
                        {f}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setCurrentFloor("")}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 20,
                        border: "1px solid #fca5a5",
                        background: "#fef2f2",
                        color: "#ef4444",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        transition: "all 0.2s"
                      }}
                    >
                      초기화
                    </button>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>전체층</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="number" placeholder="예: 5" value={totalFloor} onChange={(e) => setTotalFloor(e.target.value)} style={inputStyle} />
                    <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>층</span>
                  </div>
                </div>
              </div>
            )}
            
            {propertyType === "상가·사무실·건물·공장·토지" && ["상가", "사무실", "지식산업센터"].includes(subCategory) && (
              <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>현재 용도 (현용도)</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {renderSelectOrInput(
                      currentUsage,
                      setCurrentUsage,
                      ["공실", "사무실", "식당/카페", "학원/병원", "미용/뷰티", "판매/소매", "창고/공장"].map(v => ({ label: v, value: v })),
                      "직접 입력"
                    )}
                  </div>
                </div>
                {tradeType !== "매매" && (
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>권리금
                      {premiumFee && <span style={{ color: vcol("#3b82f6"), fontSize: 13, fontWeight: 700 }}> {formatKoreanAmount(premiumFee)}</span>}
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input type="number" placeholder="예: 3000" value={premiumFee} onChange={(e) => setPremiumFee(e.target.value)} style={{ ...inputStyle, flex: 1 }} />
                      <span style={{ color: "#6b7280", fontSize: 12, flexShrink: 0 }}>만원</span>
                    </div>
                  </div>
                )}
              </div>
            )}




            {/* 상가·사무실 화장실 — 표시·광고 기준에 화장실 수 예외가 없어 넣음, 필수 아님 (2026-12-10 사장님). 옵션의 "전용화장실"은 위치로 옮김 */}
            {isCommercial && subCategory !== "토지" && (
              <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>화장실 수</label>
                  <select value={bathCount} onChange={(e) => setBathCount(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                    <option value="">선택</option>
                    {RESTROOM_COUNTS.map(n => <option key={n} value={n === "3개 이상" ? "3" : n}>{n === "3개 이상" ? n : `${n}개`}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>화장실 위치</label>
                  <select value={restroomLoc} onChange={(e) => setRestroomLoc(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                    <option value="">선택</option>
                    {RESTROOM_LOCS.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>
            )}

            {/* 동적 필드: 주거형 = 방/욕실/방향 */}
            {!isCommercial && (
              <>
                <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>방 개수{priceReq}</label>
                    <select value={roomCount} onChange={(e) => setRoomCount(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                      <option value="">선택</option>
                      {["1","2","3","4","5","6","7개 이상"].map(n => <option key={n}>{n}</option>)}
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>욕실 개수{priceReq}</label>
                    <select value={bathCount} onChange={(e) => setBathCount(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                      <option value="">선택</option>
                      {["1","2","3","4","5개 이상"].map(n => <option key={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>방향 (거실 등 주실 기준)</label>
                    <select value={direction} onChange={(e) => setDirection(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                      <option value="">선택</option>
                      {["남향","남동향","남서향","동향","서향","북향","북동향","북서향"].map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    {(propertyType === "빌라·주택" || propertyType === "아파트·오피스텔") && (
                      <>
                        <label style={labelStyle}>준공연도</label>
                        <select value={approvalYear} onChange={(e) => setApprovalYear(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                          <option value="">선택</option>
                          {Array.from({length: 2026 - 1980 + 1}, (_, i) => 2026 - i).map(y => (
                            <option key={y} value={y}>{y}년</option>
                          ))}
                          <option value="1979">1980년 이전</option>
                        </select>
                      </>
                    )}
                  </div>
                  {propertyType === "아파트·오피스텔" && (
                    <div style={{ flex: 1 }}>
                      <label style={labelStyle}>총 세대수</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input type="text" inputMode="numeric" placeholder="예: 438" value={totalUnits} onChange={(e) => setTotalUnits(e.target.value.replace(/[^0-9]/g, ""))} style={inputStyle} />
                        <span style={{ color: textSecondary, fontSize: 14, flexShrink: 0 }}>세대</span>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* 준공연도 (도로 폭이 없는 상가/사무실/지식산업센터 등의 경우) */}
            {propertyType === "상가·사무실·건물·공장·토지" && !((tradeType === "매매" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)", "빌딩/건물", "공장/창고", "토지", "상가건물", "상가/업무"].includes(subCategory || "")) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고", "토지"].includes(subCategory || ""))) && (
              <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>준공연도</label>
                  <select value={approvalYear} onChange={(e) => setApprovalYear(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                    <option value="">선택 (선택사항)</option>
                    {Array.from({length: 2026 - 1980 + 1}, (_, i) => 2026 - i).map(y => (
                      <option key={y} value={y}>{y}년</option>
                    ))}
                    <option value="1979">1980년 이전</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}></div>
              </div>
            )}

            {/* 주차 / 입주가능일 (토지 제외) */}
            {!isLand && (
            <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>주차가능 여부</label>
                <select value={parking} onChange={(e) => setParking(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                  <option value="없음">없음</option>
                  {propertyType === "상가·사무실·건물·공장·토지" ? (
                    <>
                      <option value="1대">1대</option>
                      <option value="2대">2대</option>
                      <option value="3대">3대</option>
                      <option value="4대">4대</option>
                      <option value="5대이상">5대이상</option>
                    </>
                  ) : (
                    <>
                      <option value="가능">가능</option>
                      <option value="1대">1대</option>
                      <option value="2대">2대</option>
                      <option value="3대">3대</option>
                      <option value="4대">4대</option>
                      <option value="5대이상">5대이상</option>
                    </>
                  )}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>{(tradeType === "매매" || isCommercial) ? "사용가능일" : "입주가능일"}</label>
                {/* 2026-12-10 사장님: 표시·광고 세부기준 — 즉시 / 날짜 / 시기(초·중·하순)만, "날짜 협의"·"N개월 이내" 없앰 */}
                <MoveInPicker value={moveInDate} onChange={setMoveInDate} nowLabel={(tradeType === "매매" || isCommercial) ? "즉시사용" : "즉시입주(공실)"} inputStyle={inputStyle} />
              </div>
            </div>
            )}

            {/* 지식산업센터 특화 제원 */}
            {subCategory === "지식산업센터" && (
              <div style={{ background: "#f0fdf4", border: "1px solid #10b981", borderRadius: 8, padding: 16, marginBottom: 24 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#065f46", marginBottom: 16, display: "flex", alignItems: "center", gap: 6 }}>
                  <span>⚙️ 지식산업센터 특화 제원</span>
                </div>
                
                <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>호실 용도</label>
                    <select value={jisanUsage} onChange={(e) => setJisanUsage(e.target.value)} style={{...inputStyle, background: "#fff", width: "100%"}}>
                      <option value="">선택</option>
                      {["제조형 공장", "업무형 공장", "지원시설(상가)", "지원시설(업무)", "창고", "기숙사", "기타"].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>해당 호실 무료 주차 (대)</label>
                    <input type="number" placeholder="예: 2" value={freeParkingCnt} onChange={(e) => setFreeParkingCnt(e.target.value)} style={{...inputStyle, background: "#fff", width: "100%"}} />
                  </div>
                </div>

                <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>층고 (m)</label>
                    <input type="number" placeholder="예: 5.5" value={ceilingHeight} onChange={(e) => setCeilingHeight(e.target.value)} style={{...inputStyle, background: "#fff", width: "100%"}} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>사용 전력 (kW)</label>
                    <input type="number" placeholder="예: 20" value={powerCapacity} onChange={(e) => setPowerCapacity(e.target.value)} style={{...inputStyle, background: "#fff", width: "100%"}} />
                  </div>
                </div>

                <div style={{ marginBottom: 8 }}>
                  <label style={{...labelStyle, marginBottom: 8}}>특화 구조 / 접근성 (다중 선택)</label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <button type="button" onClick={() => setHasDriveIn(!hasDriveIn)} style={{ padding: "8px 16px", borderRadius: 8, border: hasDriveIn ? "1px solid #10b981" : "1px solid #d1d5db", background: hasDriveIn ? "#d1fae5" : "#fff", color: hasDriveIn ? "#065f46" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                      {hasDriveIn ? "✅ 드라이브인" : "드라이브인"}
                    </button>
                    <button type="button" onClick={() => setHasDoorToDoor(!hasDoorToDoor)} style={{ padding: "8px 16px", borderRadius: 8, border: hasDoorToDoor ? "1px solid #10b981" : "1px solid #d1d5db", background: hasDoorToDoor ? "#d1fae5" : "#fff", color: hasDoorToDoor ? "#065f46" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                      {hasDoorToDoor ? "✅ 도어투도어" : "도어투도어"}
                    </button>
                    <button type="button" onClick={() => setHasFreightElevator(!hasFreightElevator)} style={{ padding: "8px 16px", borderRadius: 8, border: hasFreightElevator ? "1px solid #10b981" : "1px solid #d1d5db", background: hasFreightElevator ? "#d1fae5" : "#fff", color: hasFreightElevator ? "#065f46" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                      {hasFreightElevator ? "✅ 화물 승강기" : "화물 승강기"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 추가 정보 (용도, 구조, 승강기 등) - 지식산업센터/토지 제외, 일반 입력란으로 배치 */}
            {propertyType === "상가·사무실·건물·공장·토지" && subCategory !== "토지" && subCategory !== "지식산업센터" && (
              <>
                <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>건축물 주용도</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {renderSelectOrInput(
                        mainUsage,
                        setMainUsage,
                        ["제1종근린생활시설", "제2종근린생활시설", "판매시설", "업무시설", "교육연구시설", "의료시설", "숙박시설", "단독주택", "공동주택", "공장", "창고시설"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>건물 구조</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {renderSelectOrInput(
                        buildingStructure,
                        setBuildingStructure,
                        ["철근콘크리트구조", "철골구조", "경량철골구조", "일반철골구조", "벽돌구조", "목구조"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>엘리베이터 갯수</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {renderSelectOrInput(
                        elevatorCnt,
                        setElevatorCnt,
                        [
                          { label: "없음", value: "없음" },
                          { label: "1대", value: "1" },
                          { label: "2대", value: "2" },
                          { label: "3대", value: "3" },
                          { label: "4대", value: "4" },
                          { label: "5대 이상", value: "5" }
                        ],
                        "직접 입력(숫자)"
                      )}
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", background: isIllegal ? "#fef2f2" : "#fff", border: `1px solid ${isIllegal ? "#ef4444" : "#e2e8f0"}`, height: 46, padding: "0 12px", borderRadius: 8, marginTop: 28 }}>
                      <input type="checkbox" checked={isIllegal} onChange={(e) => setIsIllegal(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#ef4444" }} />
                      <span style={{ fontSize: 14, fontWeight: 700, color: isIllegal ? "#ef4444" : textPrimary }}>⚠️ 위반건축물 여부 (체크)</span>
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* 💰 수익률 계산기 - 상가/사무실/건물/지식산업센터 매매일 때 */}
            {tradeType === "매매" && propertyType === "상가·사무실·건물·공장·토지" && ["상가", "사무실", "건물/빌딩", "공장/창고", "상가/업무", "지식산업센터"].includes(subCategory) && (
              <div style={{ background: "#fffbeb", border: "1px solid #f59e0b", borderRadius: 8, padding: 16, marginBottom: 24 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#92400e", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
                  <span>💰 수익률 계산기</span>
                </div>

                <div style={{ display: "flex", gap: 16, marginBottom: 12 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>현재 임차인 보증금
                      {currentRentalDeposit && <span style={{ color: vcol("#3b82f6"), fontSize: 13, fontWeight: 700 }}> {formatKoreanAmount(currentRentalDeposit)}</span>}
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input type="number" placeholder="예: 3000" value={currentRentalDeposit} onChange={(e) => setCurrentRentalDeposit(e.target.value)} style={{ ...inputStyle, flex: 1, background: "#fff" }} />
                      <span style={{ color: "#6b7280", fontSize: 12, flexShrink: 0 }}>만원</span>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>현재 월세
                      {currentRentalMonthly && <span style={{ color: vcol("#3b82f6"), fontSize: 13, fontWeight: 700 }}> {formatKoreanAmount(currentRentalMonthly)}</span>}
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input type="number" placeholder="예: 150" value={currentRentalMonthly} onChange={(e) => setCurrentRentalMonthly(e.target.value)} style={{ ...inputStyle, flex: 1, background: "#fff" }} />
                      <span style={{ color: "#6b7280", fontSize: 12, flexShrink: 0 }}>만원</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 16, marginBottom: 12 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>융자금 (선택)
                      {loanAmount && <span style={{ color: vcol("#3b82f6"), fontSize: 13, fontWeight: 700 }}> {formatKoreanAmount(loanAmount)}</span>}
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input type="number" placeholder="예: 40000" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} style={{ ...inputStyle, flex: 1, background: "#fff" }} />
                      <span style={{ color: "#6b7280", fontSize: 12, flexShrink: 0 }}>만원</span>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{...labelStyle, marginBottom: 6}}>대출 연이율 (선택)</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input type="number" step="0.1" placeholder="예: 4.5" value={loanRate} onChange={(e) => setLoanRate(e.target.value)} style={{ ...inputStyle, flex: 1, background: "#fff" }} />
                      <span style={{ color: "#6b7280", fontSize: 12, flexShrink: 0 }}>%</span>
                    </div>
                  </div>
                </div>

                {deposit && currentRentalMonthly && parseFloat(currentRentalMonthly) > 0 && parseFloat(deposit) > 0 && (
                  <div style={{ background: "#fff", border: "1px solid #fbbf24", borderRadius: 8, padding: 12, marginTop: 8 }}>
                    <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#92400e" }}>
                        📊 단순 수익률: <span style={{ fontSize: 16, color: "#dc2626" }}>{((parseFloat(currentRentalMonthly) * 12 / parseFloat(deposit)) * 100).toFixed(2)}%</span>
                      </div>
                      {loanAmount && loanRate && parseFloat(loanAmount) > 0 && parseFloat(loanRate) > 0 && (() => {
                        const monthlyRent = parseFloat(currentRentalMonthly);
                        const salePrice = parseFloat(deposit);
                        const tenantDeposit = parseFloat(currentRentalDeposit || "0");
                        const loan = parseFloat(loanAmount);
                        const rate = parseFloat(loanRate);
                        const monthlyInterest = loan * (rate / 100) / 12;
                        const netMonthly = monthlyRent - monthlyInterest;
                        const realInvestment = salePrice - tenantDeposit - loan;
                        if (realInvestment <= 0) return <span style={{ fontSize: 13, color: "#6b7280" }}>실투자금이 0 이하입니다</span>;
                        const realYield = (netMonthly * 12 / realInvestment) * 100;
                        return (
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#92400e" }}>
                            🏦 실투자 수익률: <span style={{ fontSize: 16, color: vcol("#2563eb") }}>{realYield.toFixed(2)}%</span>
                            <span style={{ fontSize: 11, color: "#6b7280", marginLeft: 8 }}>(실투자금: {formatKoreanAmount(String(realInvestment))}, 월이자: {formatKoreanAmount(String(Math.round(monthlyInterest)))})</span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── 섹션 4: 상세 ── */}
            <h2 className="gs-vf-sec" style={{ fontSize: 20, fontWeight: 800, color: textPrimary, margin: "32px 0 24px", borderBottom: `2px solid ${textPrimary}`, paddingBottom: 16 }}>
              상세 (특징, 전달사항 등)
            </h2>
            {/* ── 편의시설 / 옵션 ── */}
            <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>옵션</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, background: darkMode ? "#1a1b1e" : "#f9fafb", padding: 16, borderRadius: 8, border: `1px solid ${border}` }}>
                  {currentOptionList.map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleOption(opt)}
                      style={{
                        padding: "6px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer",
                        border: selectedOptions.includes(opt) ? `1px solid ${vcol("#3b82f6")}` : `1px solid ${stLight ? "#d9dde3" : border}`,
                        background: selectedOptions.includes(opt) ? (darkMode ? vcol("#1e3a8a") : stLight ? NAVY : vcol("#eff6ff")) : cardBg,
                        color: selectedOptions.includes(opt) ? (stLight ? "#fff" : vcol("#3b82f6")) : stLight ? "#374151" : textSecondary,
                        fontWeight: selectedOptions.includes(opt) ? 700 : 500,
                        transition: "all 0.2s"
                      }}
                    >
                      {opt} {selectedOptions.includes(opt) && "✓"}
                    </button>
                  ))}
                  <div style={{ display: "flex", alignItems: "center", width: "100%", marginTop: 8 }}>
                    <input type="text" placeholder="+ 옵션 직접 입력" value={customOptionInput} onChange={e => setCustomOptionInput(e.target.value)} onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addCustomOption())}
                      style={{ flex: 1, padding: "8px 12px", border: `1px dashed ${border}`, borderRadius: 20, fontSize: 13, background: "transparent", outline: "none", color: textPrimary }} />
                    <button type="button" onClick={addCustomOption} style={{ marginLeft: 8, padding: "6px 12px", background: vcol("#3b82f6"), color: "#fff", border: "none", borderRadius: 20, fontSize: 13, cursor: "pointer" }}>추가</button>
                  </div>
                </div>
              </div>
            </div>

            {/* ── 테마 섹션 ── */}
            <div style={{ display: "flex", gap: 24, marginBottom: 24 }}>
              <div style={{ flex: 1 }}>
                <label style={{ ...labelStyle, display: "flex", alignItems: "center", gap: 6 }}>
                  테마 (해시태그) <span style={{ fontSize: 12, fontWeight: 500, color: textSecondary }}>홈페이지 및 목록에 노출됩니다</span>
                </label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, background: darkMode ? "#1a1b1e" : stLight ? "#f7f8fa" : "#f0fdf4", padding: 16, borderRadius: 8, border: `1px solid ${darkMode ? "#333" : stLight ? "#e5e7eb" : "#bbf7d0"}` }}>
                  {currentThemeList.map(theme => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => toggleTheme(theme)}
                      style={{
                        padding: "6px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer",
                        border: selectedThemes.includes(theme) ? `1px solid ${stLight ? NAVY : "#10b981"}` : `1px solid ${stLight ? "#d9dde3" : border}`,
                        background: selectedThemes.includes(theme) ? (darkMode ? "#064e3b" : stLight ? NAVY : "#d1fae5") : cardBg,
                        color: selectedThemes.includes(theme) ? (stLight ? "#fff" : "#10b981") : stLight ? "#374151" : textSecondary,
                        fontWeight: selectedThemes.includes(theme) ? 700 : 500,
                        transition: "all 0.2s"
                      }}
                    >
                      # {theme} {selectedThemes.includes(theme) && "✓"}
                    </button>
                  ))}
                  <div style={{ display: "flex", alignItems: "center", width: "100%", marginTop: 8 }}>
                    <input type="text" placeholder="+ 테마 직접 입력" value={customThemeInput} onChange={e => setCustomThemeInput(e.target.value)} onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addCustomTheme())}
                      style={{ flex: 1, padding: "8px 12px", border: `1px dashed ${darkMode ? "#444" : stLight ? "#d9dde3" : "#86efac"}`, borderRadius: 20, fontSize: 13, background: "transparent", outline: "none", color: textPrimary }} />
                    <button type="button" onClick={addCustomTheme} style={{ marginLeft: 8, padding: "6px 12px", background: stLight ? NAVY : "#10b981", color: "#fff", border: "none", borderRadius: 20, fontSize: 13, cursor: "pointer" }}>추가</button>
                  </div>
                </div>
              </div>
            </div>

            {/* ── 전달사항 ── */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 12, marginTop: 32, marginBottom: 10, flexWrap: "wrap" }}>
              <label style={{ ...labelStyle, margin: 0 }}>전달사항 (특징, 입주일 등)</label>
              {/* 톤 토글 */}
              <div style={{ display: "flex", alignItems: "center", gap: 0, borderRadius: 8, overflow: "hidden", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}` }}>
                <button type="button" onClick={() => setAiTone("formal")} style={{
                  padding: "4px 10px", border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
                  background: aiTone === "formal" ? (darkMode ? "#4338ca" : "#4f46e5") : (darkMode ? "#1f2937" : "#f9fafb"),
                  color: aiTone === "formal" ? "#fff" : (darkMode ? "#9ca3af" : "#6b7280"),
                }}>하십시오체</button>
                <button type="button" onClick={() => setAiTone("friendly")} style={{
                  padding: "4px 10px", border: "none", borderLeft: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
                  background: aiTone === "friendly" ? (darkMode ? "#4338ca" : "#4f46e5") : (darkMode ? "#1f2937" : "#f9fafb"),
                  color: aiTone === "friendly" ? "#fff" : (darkMode ? "#9ca3af" : "#6b7280"),
                }}>해요체</button>
              </div>
              <button 
                type="button" 
                onClick={handleGenerateAI}
                disabled={aiWriting}
                style={{
                  height: 32, padding: "0 14px", border: "none", borderRadius: 8,
                  background: darkMode ? "#3b2f1e" : "#fef3c7",
                  cursor: aiWriting ? "wait" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13, fontWeight: 700, 
                  color: "#d97706", transition: "all 0.2s" 
                }} 
                onMouseEnter={e => (e.currentTarget.style.opacity = "0.8")} 
                onMouseLeave={e => (e.currentTarget.style.opacity = "1")}
              >
                {aiWriting ? "✨ 작성 중..." : "✨ AI초안글쓰기"}
              </button>
            </div>
            <style>{`
              @keyframes aiDraftDot { 0%, 80%, 100% { opacity: .2 } 40% { opacity: 1 } }
              @keyframes aiDraftIn { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
            `}</style>
            {aiWriting ? (
              <div style={{ ...inputStyle, height: 162, padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "center", gap: 2, fontSize: 15, fontWeight: 700, color: "#d97706", background: darkMode ? "#2a2418" : "#fffbeb", border: "1px solid #fcd34d" }}>
                ✨ AI가 전달사항 초안을 작성 중입니다
                {[0, 1, 2].map(i => (
                  <span key={i} style={{ animation: `aiDraftDot 1s ${i * 0.2}s infinite`, marginLeft: i === 0 ? 4 : 0 }}>·</span>
                ))}
              </div>
            ) : (
              <textarea
                key={aiFilled ? "ai-filled" : "plain"}
                placeholder="공실광고의 특징, 입주 가능일 등 상세 내용을 입력해주세요."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                style={{ ...inputStyle, height: "auto", padding: "14px 16px", resize: "vertical", fontFamily: "inherit", lineHeight: 1.6, ...(aiFilled ? { animation: "aiDraftIn .5s ease-out" } : {}) }}
              />
            )}
            {aiFilled && !aiWriting && (
              <div style={{ marginTop: 8, fontSize: 13, fontWeight: 600, color: "#b45309" }}>
                ✨ 초안을 채웠습니다. 꼭 읽어 보시고 실제 매물 정보에 맞게 고쳐 주세요.
              </div>
            )}

            {/* ── 섹션 3: 사진 ── */}
            <h2 className="gs-vf-sec" style={{ fontSize: 20, fontWeight: 800, color: textPrimary, margin: "32px 0 24px", borderBottom: `2px solid ${textPrimary}`, paddingBottom: 16 }}>
              사진 (최대 5장)
            </h2>
            <WatermarkPicker choice={wmChoice} onChange={setWmChoice} companyName={userRole === "realtor" ? rCompany : ""} darkMode={darkMode} locked={wmLocked} />
            {/* ── 사진 등록 컨트롤 (포토DB + 드래그앤드롭) ── */}
            <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
              {/* 왼쪽: 사진 마우스 끌어오기 */}
              <div style={{ flex: 1.5, display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 10 }}>내 PC에서 직접 업로드</div>
                <div
                  style={{
                    border: `2px dashed ${border}`, borderRadius: 12, padding: "24px 20px",
                    textAlign: "center", cursor: "pointer", flex: 1, minHeight: 120,
                    display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
                    transition: "border-color 0.2s, background 0.2s", boxSizing: "border-box"
                  }}
                  onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = vcol("#3b82f6"); e.currentTarget.style.background = darkMode ? "#1e3a5f" : vcol("#eff6ff"); }}
                  onDragLeave={(e) => { e.currentTarget.style.borderColor = border; e.currentTarget.style.background = "transparent"; }}
                  onDrop={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = border; e.currentTarget.style.background = "transparent"; const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith("image/")); addPhotos(files); }}
                  onClick={() => { const input = document.createElement("input"); input.type = "file"; input.accept = "image/*"; input.multiple = true; input.onchange = (e: any) => { const files = Array.from(e.target.files || []) as File[]; addPhotos(files); }; input.click(); }}
                >
                  <div style={{ fontSize: 28, color: "#9ca3af", marginBottom: 8 }}>☁️</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: textPrimary }}>사진 마우스 끌어오기</div>
                  <div style={{ fontSize: 12, color: textSecondary, marginTop: 4 }}>또는 클릭하여 업로드 (자동 압축)</div>
                </div>
              </div>

              {/* 오른쪽: 포토DB 간편검색 */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: textPrimary, marginBottom: 10 }}>포토DB에서 불러오기</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="text" placeholder="포토DB 간편검색" value={photoDbSearch} onChange={e => setPhotoDbSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handlePhotoDbSearch(e); } }} onClick={openPhotoDbModal} style={{ ...inputStyle, height: 48, flex: 1 }} />
                  <button type="button" onClick={openPhotoDbModal} style={{ width: 48, height: 48, border: `1px solid ${border}`, borderRadius: 8, background: cardBg, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>🔍</button>
                </div>
                <div style={{ fontSize: 12, color: textSecondary, marginTop: 10, lineHeight: 1.5 }}>
                  * 키워드를 검색하거나 돋보기를 클릭하여<br/>기존 포토DB에 저장된 사진을 간편하게 추가하세요.
                </div>
              </div>
            </div>

            {/* 업로드된 사진 미리보기 & 대표사진 순서 관리 */}
            {photoList.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: textSecondary, marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span>등록된 사진 ({photoList.length}/5) <span style={{ color: vcol("#2563eb"), fontWeight: 700 }}>★ 첫 번째 사진이 공실열람 및 목록의 대표사진으로 노출됩니다.</span></span>
                </div>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {photoList.map((item, i) => {
                    const isMain = i === 0;
                    return (
                      <div
                        key={item.id}
                        style={{
                          width: 104,
                          borderRadius: 10,
                          overflow: "hidden",
                          position: "relative",
                          border: isMain ? `2px solid ${vcol("#2563eb")}` : `1px solid ${border}`,
                          background: cardBg,
                          boxShadow: isMain ? "0 2px 8px rgba(37,99,235,0.2)" : "0 1px 3px rgba(0,0,0,0.05)",
                          display: "flex",
                          flexDirection: "column",
                          transition: "all 0.2s"
                        }}
                      >
                        {/* 이미지 영역 */}
                        <div style={{ width: "100%", height: 80, position: "relative", background: "#f3f4f6" }}>
                          <img
                            src={item.previewUrl}
                            alt=""
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                          {/* 대표사진 뱃지 */}
                          {isMain && (
                            <div style={{
                              position: "absolute",
                              top: 4,
                              left: 4,
                              background: vcol("#2563eb"),
                              color: "#fff",
                              fontSize: 10,
                              fontWeight: 800,
                              padding: "2px 6px",
                              borderRadius: 4,
                              boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
                              display: "flex",
                              alignItems: "center",
                              gap: 2
                            }}>
                              ★ 대표
                            </div>
                          )}
                          {/* 삭제 버튼 */}
                          <button
                            type="button"
                            onClick={() => removePhoto(i)}
                            title="사진 삭제"
                            style={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              width: 20,
                              height: 20,
                              borderRadius: "50%",
                              background: "rgba(0,0,0,0.6)",
                              color: "#fff",
                              border: "none",
                              fontSize: 11,
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              lineHeight: 1
                            }}
                          >
                            ✕
                          </button>
                        </div>

                        {/* 조작 버튼 영역 (대표지정 + 순서이동) */}
                        <div style={{
                          padding: "6px 4px",
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                          background: darkMode ? "#1f2937" : "#fafafa",
                          borderTop: `1px solid ${border}`
                        }}>
                          {!isMain ? (
                            <button
                              type="button"
                              onClick={() => setRepresentativePhoto(i)}
                              style={{
                                width: "100%",
                                padding: "4px 0",
                                fontSize: 11,
                                fontWeight: 700,
                                color: vcol("#2563eb"),
                                background: darkMode ? "#1e3a5f" : vcol("#eff6ff"),
                                border: `1px solid ${vcol("#bfdbfe")}`,
                                borderRadius: 4,
                                cursor: "pointer",
                                textAlign: "center"
                              }}
                            >
                              ★ 대표로
                            </button>
                          ) : (
                            <div style={{
                              width: "100%",
                              padding: "4px 0",
                              fontSize: 11,
                              fontWeight: 800,
                              color: vcol("#2563eb"),
                              textAlign: "center"
                            }}>
                              대표사진
                            </div>
                          )}

                          {/* 좌우 이동 버튼 */}
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>
                            <button
                              type="button"
                              onClick={() => movePhotoLeft(i)}
                              disabled={i === 0}
                              title="앞으로 이동"
                              style={{
                                flex: 1,
                                height: 22,
                                border: `1px solid ${border}`,
                                borderRadius: 4,
                                background: cardBg,
                                color: i === 0 ? "#cbd5e1" : textPrimary,
                                fontSize: 10,
                                cursor: i === 0 ? "not-allowed" : "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center"
                              }}
                            >
                              ◀
                            </button>
                            <button
                              type="button"
                              onClick={() => movePhotoRight(i)}
                              disabled={i === photoList.length - 1}
                              title="뒤로 이동"
                              style={{
                                flex: 1,
                                height: 22,
                                border: `1px solid ${border}`,
                                borderRadius: 4,
                                background: cardBg,
                                color: i === photoList.length - 1 ? "#cbd5e1" : textPrimary,
                                fontSize: 10,
                                cursor: i === photoList.length - 1 ? "not-allowed" : "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center"
                              }}
                            >
                              ▶
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tip */}
            <div style={{ background: darkMode ? "#1a1b1e" : "#fffbeb", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#92400e", lineHeight: 1.5, marginBottom: 32 }}>
              💡 <strong>Tip:</strong> 드래그 앤 드롭으로 방 사진을 편리하게 추가하세요. 위에서 [복사방지 로고 넣기]를 켜 두면 새로 올리는 사진 가운데에 로고가 새겨집니다.
            </div>

            {userRole !== "realtor" ? (
              <>
                {/* ── 구분선 ── */}
                <div style={{ borderTop: `1px dashed ${border}`, margin: "32px 0" }} />

                {/* ── 섹션 3: 중개수수료 ── */}
                <label style={labelStyle}>중개수수료</label>
                <div style={{ border: `1px solid ${border}`, borderRadius: 10, padding: "20px 24px", marginBottom: 24 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "default", fontSize: 14, fontWeight: 600, color: textPrimary, flexShrink: 0 }}>
                        {/* 일반회원은 법정수수료 고정 */}
                        <input type="radio" checked readOnly style={{ accentColor: vcol("#3b82f6"), width: 18, height: 18 }} />
                        법정수수료 지급
                      </label>
                      <input type="text" placeholder="예: 추가사항 입력 (선택)" value={commissionEtc} onChange={(e) => setCommissionEtc(e.target.value)}
                        style={{ ...inputStyle, flex: 1, height: 36, padding: "0 12px", background: darkMode ? "#1a1b1e" : "#f9fafb" }} />
                    </div>
                  </div>
                  <div style={{ marginTop: 16, background: darkMode ? "#1e3a5f" : vcol("#eff6ff"), borderRadius: 8, padding: "12px 16px", fontSize: 12, color: vcol("#3b82f6"), lineHeight: 1.6 }}>
                    ⓘ 공실광고의뢰서 작성자는 법정수수료를 지급하는 것에 대하여 동의하며, 중개수수료 지급관련 민원이 발생될 경우 <strong>공실뉴스</strong> 공실광고 등록에 제한이 될 수 있음을 확인합니다.
                  </div>
                </div>

                {/* ── 구분선 ── */}
                <div style={{ borderTop: `1px dashed ${border}`, margin: "32px 0" }} />

                {/* ── 섹션 4: 의뢰인 정보 ── */}
                <h2 className="gs-vf-sec" style={{ fontSize: 20, fontWeight: 800, color: textPrimary, margin: "0 0 24px" }}>의뢰인 정보</h2>

                <label style={labelStyle}>의뢰인명 {reqMark}</label>
                <input type="text" placeholder="의뢰인 이름" value={clientName} onChange={(e) => setClientName(e.target.value)} style={{ ...inputStyle, marginBottom: 20 }} />

                <label style={labelStyle}>의뢰인 연락처 {reqMark}</label>
                <input type="tel" placeholder="010-0000-0000" value={clientPhone} onChange={(e) => setClientPhone(formatPhoneNumber(e.target.value))} style={{ ...inputStyle, marginBottom: 20 }} />

                <label style={labelStyle}>소유주와의 관계</label>
                <select value={ownerRelation} onChange={(e) => setOwnerRelation(e.target.value)} style={{ ...inputStyle, marginBottom: 24, cursor: "pointer" }}>
                  <option>본인</option><option>가족</option><option>지인</option><option>임차인</option><option>법인</option><option>기타</option>
                </select>

                {/* 동의 체크박스 - (해당 롤 전용이 아닌 경우에는 하단으로 이동하였지만 일반유저는 여기서도 렌더링 생략하고 공통부로 뺌) */}
              </>
            ) : (
              <>
                {/* ── 구분선 ── */}
                <div style={{ borderTop: `1px dashed ${border}`, margin: "32px 0" }} />
                
                {/* ── 중개보수 지급 / 노출 선택 ── */}
                <div style={{ marginBottom: 24 }}>
                  <label style={labelStyle}>중개보수 지급</label>
                  <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
                    {["공동중개", "수수료25%", "수수료50%", "수수료75%", "수수료100%"].map(opt => (
                      <button
                        key={opt} type="button" onClick={() => setRealtorCommission(opt)}
                        style={{
                          flex: 1, padding: "10px 0", borderRadius: 8, fontSize: 13, cursor: "pointer",
                          border: realtorCommission === opt ? `1px solid ${vcol("#1d4ed8")}` : `1px solid ${border}`,
                          background: realtorCommission === opt ? (darkMode ? "#1e3a5f" : vcol("#eff6ff")) : cardBg,
                          color: realtorCommission === opt ? vcol("#1d4ed8") : textSecondary,
                          fontWeight: realtorCommission === opt ? 700 : 500, transition: "all 0.2s"
                        }}
                      >{opt}</button>
                    ))}
                  </div>

                  <label style={labelStyle}>노출선택</label>
                  <div style={{ display: "flex", gap: 16 }}>
                    <div
                      onClick={() => setExposureType("부동산노출")}
                      style={{
                        flex: 1, padding: "16px", borderRadius: 8, cursor: "pointer",
                        border: exposureType === "부동산노출" ? `2px solid ${vcol("#3b82f6")}` : `1px solid ${border}`,
                        background: exposureType === "부동산노출" ? (darkMode ? vcol("#1e3a8a") : "#ebf5ff") : cardBg,
                      }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: exposureType === "부동산노출" ? vcol("#2563eb") : textPrimary, marginBottom: 6 }}>부동산노출</div>
                      <div style={{ fontSize: 12, color: exposureType === "부동산노출" ? vcol("#3b82f6") : textSecondary, lineHeight: 1.5 }}>
                        비로그인, 일반인로그인시 공실광고상세보기는 부동산엔 열람가능하고<br/>
                        비회원 일반인에게는 비공개
                      </div>
                    </div>
                    <div
                      onClick={() => setExposureType("부동산노출 + 일반인노출")}
                      style={{
                        flex: 1, padding: "16px", borderRadius: 8, cursor: "pointer",
                        border: exposureType === "부동산노출 + 일반인노출" ? `2px solid ${vcol("#3b82f6")}` : `1px solid ${border}`,
                        background: exposureType === "부동산노출 + 일반인노출" ? (darkMode ? vcol("#1e3a8a") : "#ebf5ff") : cardBg,
                      }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: exposureType === "부동산노출 + 일반인노출" ? vcol("#2563eb") : textPrimary, marginBottom: 6 }}>부동산노출 + 일반인노출</div>
                      <div style={{ fontSize: 12, color: exposureType === "부동산노출 + 일반인노출" ? vcol("#3b82f6") : textSecondary }}>모두에게 노출</div>
                    </div>
                  </div>
                  {/* 공실네트워크 안내 (2026-12-01 사장님: 광고중 = 네트워크 광고, 시작 전에 알리기) */}
                  <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 8, background: darkMode ? "#1e293b" : "#f0f7ff", border: `1px solid ${darkMode ? "#334155" : "#cfe3ff"}`, fontSize: 12.5, lineHeight: 1.6, color: textPrimary }}>
                    ⓘ <b>광고하면 공실네트워크에 참여한 부동산 홈페이지에도 공동중개 매물로 함께 보입니다.</b><br />
                    <span style={{ color: textSecondary }}>원하지 않으면 공실관리 목록의 광고설정에서 [홈페이지만]으로 바꿀 수 있어요.</span>
                  </div>
                </div>

                <div style={{ borderTop: `1px dashed ${border}`, margin: "32px 0" }} />

                {/* ── 부동산 / 기업 정보 ── */}
                <div style={{ background: darkMode ? "#1a1b1e" : "#f0f2f5", padding: "20px 24px", borderRadius: 10, border: `1px solid ${border}`, marginBottom: 24 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 16px", display: "flex", gap: 8, alignItems: "center" }}>
                    <span>🏘️</span> 부동산 / 기업 정보
                    <button type="button" onClick={() => setShowAgencyEdit(true)} style={{ marginLeft: "auto", padding: "4px 12px", fontSize: 12, fontWeight: 700, color: "#e11d48", background: "#ffe4e6", border: "1px solid #fda4af", borderRadius: 6, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      수정
                    </button>
                  </h3>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px 24px", marginBottom: 16 }}>
                    <div>
                      <label style={{ ...labelStyle, fontSize: 12, marginBottom: 6 }}>상호명</label>
                      <input type="text" value={rCompany} readOnly style={{ ...inputStyle, background: darkMode ? "#333" : "#e5e7eb", color: darkMode ? "#9ca3af" : "#6b7280" }} />
                    </div>
                    <div>
                      <label style={{ ...labelStyle, fontSize: 12, marginBottom: 6 }}>중개등록번호</label>
                      <input type="text" value={rRegNum} readOnly style={{ ...inputStyle, background: darkMode ? "#333" : "#e5e7eb", color: darkMode ? "#9ca3af" : "#6b7280" }} />
                    </div>
                    <div>
                      <label style={{ ...labelStyle, fontSize: 12, marginBottom: 6 }}>대표자명</label>
                      <input type="text" value={rBoss} readOnly style={{ ...inputStyle, background: darkMode ? "#333" : "#e5e7eb", color: darkMode ? "#9ca3af" : "#6b7280" }} />
                    </div>
                    <div>
                      <label style={{ ...labelStyle, fontSize: 12, marginBottom: 6 }}>사업자등록번호</label>
                      <input type="text" value={rBizNum} readOnly style={{ ...inputStyle, background: darkMode ? "#333" : "#e5e7eb", color: darkMode ? "#9ca3af" : "#6b7280" }} />
                    </div>
                    <div>
                      <label style={{ ...labelStyle, fontSize: 12, marginBottom: 6 }}>일반번호</label>
                      <input type="text" value={rTel} readOnly style={{ ...inputStyle, background: darkMode ? "#333" : "#e5e7eb", color: darkMode ? "#9ca3af" : "#6b7280" }} />
                    </div>
                    <div>
                      <label style={{ ...labelStyle, fontSize: 12, marginBottom: 6 }}>휴대번호</label>
                      <input type="text" value={rCell} readOnly style={{ ...inputStyle, background: darkMode ? "#333" : "#e5e7eb", color: darkMode ? "#9ca3af" : "#6b7280" }} />
                    </div>
                  </div>
                  <div>
                    <label style={{ ...labelStyle, fontSize: 12, marginBottom: 6 }}>부동산 주소</label>
                    <input type="text" value={rAddr} readOnly style={{ ...inputStyle, background: darkMode ? "#333" : "#e5e7eb", color: darkMode ? "#9ca3af" : "#6b7280" }} />
                  </div>
                </div>

                {/* ── 임대인 정보 (메모) ── */}
                <div style={{ border: `1px solid ${darkMode ? "#f9731655" : "#fed7aa"}`, borderRadius: 10, background: darkMode ? "#331c12" : "#fff7ed", padding: "20px 24px", position: "relative", overflow: "hidden", marginBottom: 24 }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: "#ea580c" }} />
                  <label style={{ ...labelStyle, marginTop: 0 }}>
                    임대인명 <span style={{ color: "#ea580c", fontSize: 12, fontWeight: 600 }}>[중개사님만 확인 가능한 비공개 메모 정보입니다.]</span>
                  </label>
                  <input type="text" placeholder="예: 착한임대" value={landlordName} onChange={(e) => setLandlordName(e.target.value)} style={{ ...inputStyle, marginBottom: 16, background: cardBg }} />

                  <label style={labelStyle}>임대인 연락처</label>
                  <input type="text" placeholder="예: 010-8831-9450" value={landlordPhone} onChange={(e) => setLandlordPhone(formatPhoneNumber(e.target.value))} style={{ ...inputStyle, marginBottom: 16, background: cardBg }} />

                  <label style={labelStyle}>메모</label>
                  <textarea placeholder="임대인 특이사항 등 중개사님만 보는 메모를 입력하세요." value={landlordMemo} onChange={(e) => setLandlordMemo(e.target.value)} rows={4} style={{ ...inputStyle, height: "auto", resize: "vertical", background: cardBg }} />
                </div>
              </>
            )}

            {/* 동통: 동의 체크박스 (일반회원/관리자용, 부동산회원은 제외) */}
            {userRole !== "realtor" && (
              <div style={{ display: "flex", gap: 12, padding: "20px", border: `1px solid ${border}`, borderRadius: 10, marginBottom: 24, alignItems: "flex-start" }}>
                <input type="checkbox" id="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)}
                  style={{ marginTop: 3, accentColor: vcol("#3b82f6"), width: 18, height: 18, flexShrink: 0, cursor: "pointer" }} />
                <label htmlFor="consent" style={{ fontSize: 13, color: textSecondary, lineHeight: 1.6, cursor: "pointer" }}>
                  <strong style={{ color: textPrimary }}>공실광고 광고 진행에 동의합니다.</strong><br />
                  공실뉴스 부동산이 빠른 계약을 위해 네이버부동산, 유튜브, 블로그 등 다양한 광고를 진행하는 것에 동의합니다.
                </label>
              </div>
            )}



            {/* ── 공실 등록/저장 로딩 오버레이 ── */}
            {submitting && (
              <div style={{ position: "fixed", inset: 0, zIndex: 20000, background: "rgba(17,24,39,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
                <style>{`
                  @keyframes save-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                `}</style>
                <div style={{ background: "#fff", borderRadius: 16, padding: "32px 28px", width: "100%", maxWidth: 340, textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
                  <div style={{ width: 44, height: 44, margin: "0 auto 18px", border: "4px solid #dbeafe", borderTop: `4px solid ${vcol("#2563eb")}`, borderRadius: "50%", animation: "save-spin 1s linear infinite" }} />
                  <div style={{ color: vcol("#1d4ed8"), fontSize: 17, fontWeight: 800 }}>{submittingLabel}</div>
                  <div style={{ color: "#6b7280", fontSize: 14, marginTop: 6 }}>잠시만 기다려주세요!</div>
                  <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 10 }}>사진이 많으면 시간이 조금 걸릴 수 있어요</div>
                </div>
              </div>
            )}

            {/* ── 공실 등록하기 / 승인 / 반려 / 수정저장 버튼 ── */}
            {(() => {
              const handleSubmit = async (customStatus?: string) => {
                const isDraft = customStatus === "DRAFT";
                if (!propertyType || !tradeType) {
                  alert("공실광고 분류와 거래유형은 필수입니다.");
                  return;
                }
                if (!isDraft && (!sido || !sigungu || !dong)) {
                  alert("시/도, 시/군/구, 읍/면/동/리는 필수입니다.");
                  return;
                }
                if (!isDraft) {
                  const reqMissing = getRequiredMissing();
                  if (reqMissing.length) {
                    alert(`${propertyType} 필수 입력 항목을 채워주세요.\n\n- ${reqMissing.join("\n- ")}`);
                    return;
                  }
                }
                if (!isDraft && !isValidMoveIn(moveInDate)) { // 2026-12-10 표시·광고 기준
                  alert("입주가능일을 다시 골라 주세요.\n\n즉시입주 · 날짜 지정 · 시기 지정(초순·중순·하순) 중 하나여야 합니다. (부동산 표시·광고 기준)");
                  return;
                }
                if (!isDraft && userRole !== 'realtor' && (!clientName || !clientPhone)) {
                  alert("의뢰인 이름과 연락처는 필수입니다.");
                  return;
                }

                // 느린 응답 중 연타로 인한 중복 등록 방지
                if (submittingRef.current) return;
                submittingRef.current = true;
                setSubmittingLabel(
                  customStatus === "DRAFT" ? "임시저장 중입니다..."
                  : customStatus === "REJECTED" ? "반려 처리 중입니다..."
                  : customStatus === "ACTIVE" && userRole === "admin" && editData?.id ? "승인 처리 중입니다..."
                  : editData?.id ? "공실 수정 중입니다..."
                  : "공실 등록 중입니다..."
                );
                setSubmitting(true);
                try {
                  const roleMap: Record<string, string> = { admin: 'ADMIN', realtor: 'REALTOR', user: 'USER' };

                  const vacancyPayload: any = {
                    owner_id: editData?.owner_id || ownerId,
                    owner_role: editData?.owner_role || roleMap[userRole] || 'USER',
                    property_type: propertyType,
                    sub_category: subCategory,
                    trade_type: tradeType,
                    deposit: (parseInt(deposit) || 0) * 10000,
                    monthly_rent: (parseInt(monthly) || 0) * 10000,
                    maintenance_fee: (parseInt(maintenance) || 0) * 10000,
                    commission_type: commissionType,
                    commission_amount: commissionAmount || null,
                    commission_etc: commissionEtc || null,
                    supply_m2: supplyM2 ? parseFloat(supplyM2) : null,
                    supply_py: supplyPy ? parseFloat(supplyPy) : null,
                    exclusive_m2: exclusiveM2 ? parseFloat(exclusiveM2) : null,
                    exclusive_py: exclusivePy ? parseFloat(exclusivePy) : null,
                    room_count: isCommercial ? null : parseInt(roomCount) || 1,
                    bath_count: isCommercial ? (subCategory !== "토지" && bathCount !== "" ? parseInt(bathCount) : null) : parseInt(bathCount) || 1, // 상가는 화장실 수 (선택, 2026-12-10)
                    direction: isCommercial ? null : direction,
                    current_floor: currentFloor || null,
                    total_floor: totalFloor || null,
                    parking,
                    move_in_date: moveInDate,

                    options: selectedOptions,
                    themes: selectedThemes,
                    sido, sigungu, dong,
                    detail_addr: detailAddr || null,
                    building_name: buildingName || null,
                    // 시세 지도 단지 번호 (2026-11-02 사장님) — 주소 검색 값으로 만들 수 있을 때만 (못 만들면 넣지 않아 예전 값 유지)
                    // 시세 지도 [무료 공실등록]으로 들어왔으면 그 단지 번호 (editData.complex_id)
                    ...((complexIdOf() || editData?.complex_id) ? { complex_id: complexIdOf() || editData?.complex_id } : {}),
                    apt_dong: aptDong || null,
                    hosu: hosu || null,
                    address_exposure: addressExposure,
                    lat: coords?.lat,
                    lng: coords?.lng,
                    metadata: {
                      ...(editData?.metadata || {}),
                      land_share_m2: landShareM2 ? parseFloat(landShareM2) : null,
                      land_share_py: landSharePy ? parseFloat(landSharePy) : null,
                      main_usage: mainUsage,
                      restroom_location: isCommercial && subCategory !== "토지" ? (restroomLoc || null) : null,
                      elevator_cnt: elevatorCnt,
                      is_illegal: isIllegal,
                      building_structure: buildingStructure,
                      zoning: zoning || null,
                      land_purpose: landPurpose || null,
                      terrain: terrain || null,
                      development_potential: developmentPotential || null,
                      road_width: roadWidth ? parseFloat(roadWidth) : null,
                      road_direction: roadDirection || null,
                      ground_floors: groundFloors ? parseInt(groundFloors) : null,
                      underground_floors: undergroundFloors ? parseInt(undergroundFloors) : null,
                      building_coverage: buildingCoverage ? parseFloat(buildingCoverage) : null,
                      floor_area_ratio: floorAreaRatio ? parseFloat(floorAreaRatio) : null,
                      current_usage: currentUsage || null,
                      premium_fee: (tradeType !== "매매" && premiumFee) ? parseFloat(premiumFee) : null,
                      current_rental_deposit: currentRentalDeposit ? parseFloat(currentRentalDeposit) : null,
                      current_rental_monthly: currentRentalMonthly ? parseFloat(currentRentalMonthly) : null,
                      loan_amount: loanAmount ? parseFloat(loanAmount) : null,
                      loan_rate: loanRate ? parseFloat(loanRate) : null,
                      approval_year: approvalYear ? parseInt(approvalYear) : null,
                      total_units: propertyType === "아파트·오피스텔" && totalUnits ? parseInt(totalUnits) || null : undefined,
                      complex_info: propertyType === "아파트·오피스텔" ? (complexInfo || undefined) : undefined,
                      jisan_usage: jisanUsage || undefined,
                      ceiling_height: ceilingHeight || undefined,
                      power_capacity: powerCapacity || undefined,
                      has_drive_in: hasDriveIn,
                      has_door_to_door: hasDoorToDoor,
                      has_freight_elevator: hasFreightElevator,
                      free_parking_cnt: freeParkingCnt || undefined,
                    },
                    client_name: clientName,
                    client_phone: clientPhone,
                    owner_relation: ownerRelation,
                    description: description || null,
                    realtor_commission: userRole === 'realtor' ? (realtorCommission || null) : undefined,
                    exposure_type: userRole === 'realtor' ? (exposureType || null) : undefined,
                    landlord_name: userRole === 'realtor' ? (landlordName || null) : undefined,
                    landlord_phone: userRole === 'realtor' ? (landlordPhone || null) : undefined,
                    landlord_memo: userRole === 'realtor' ? (landlordMemo || null) : undefined,
                    consent,
                    infrastructure: Object.keys(infrastructure).length > 0 ? infrastructure : null,
                  };

                  if (customStatus) {
                    vacancyPayload.status = customStatus;
                  }

                  let result;
                  if (editData?.id) {
                    // 수정 모드
                    const res = await updateVacancy(editData.id, vacancyPayload);
                    result = { success: res.success, id: editData.id, error: res.error };
                  } else {
                    // 신규 등록
                    result = await createVacancy(vacancyPayload);
                  }

                  if (!result.success) {
                    alert((editData?.id ? "수정" : "등록") + " 실패: " + result.error);
                    return;
                  }

                  // 사진 업로드 및 순서 동기화 (사용자가 정렬한 순서 그대로 정렬 반영)
                  if (result.id) {
                    const uploadPromises = photoList.map(async (item, i) => {
                      if (item.type === 'existing' && item.url) {
                        return item.url;
                      }
                      if (item.type === 'new' && item.file) {
                        const formData = new FormData();
                        formData.append('file', item.file);
                        formData.append('path', `${result.id}/${i}_${Date.now()}.webp`);
                        const uploadRes = await uploadVacancyPhoto(formData);
                        if (uploadRes.success && uploadRes.url) {
                          return uploadRes.url;
                        }
                      }
                      return null;
                    });
                    const finalUrls = (await Promise.all(uploadPromises)).filter(Boolean) as string[];
                    await syncVacancyPhotos(result.id, finalUrls);
                  }

                  draft.clear();
                  if (customStatus) {
                     if (customStatus === "DRAFT") {
                       alert("💾 임시저장 되었습니다.\n\n공실관리 목록에서 이어서 작성하실 수 있습니다.");
                     } else if (customStatus === "ACTIVE") {
                       alert("공실광고가 발행(등록) 되었습니다.");
                     } else {
                       alert("공실광고가 반려 처리되었습니다.");
                     }
                  } else {
                     const statusMsg = editData?.id ? '공실 수정이 완료되었습니다!' : '공실이 등록되었습니다! 광고가 바로 시작됩니다.';
                     alert(statusMsg);
                  }
                  onBack();
                } catch (err: any) {
                  alert("오류 발생: " + err.message);
                } finally {
                  submittingRef.current = false;
                  setSubmitting(false);
                }
              };

              if (userRole === "admin" && editData) {
                return (
                  <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
                    <button type="button" disabled={submitting} onClick={() => handleSubmit("ACTIVE")}
                      style={{ flex: 1, height: 56, background: vcolG("#10b981"), color: "#fff", border: "none", borderRadius: 10, fontSize: 16, fontWeight: 800, cursor: submitting ? "not-allowed" : "pointer" }}>
                      ✔ 승인 (바로 발행)
                    </button>
                    <button type="button" disabled={submitting} onClick={() => handleSubmit("REJECTED")}
                      style={{ flex: 1, height: 56, background: "#ef4444", color: "#fff", border: "none", borderRadius: 10, fontSize: 16, fontWeight: 800, cursor: submitting ? "not-allowed" : "pointer" }}>
                      반려 (보류)
                    </button>
                    <button type="button" disabled={submitting} onClick={() => handleSubmit()}
                      style={{ flex: 1, height: 56, background: darkMode ? "#4b5563" : "#475569", color: "#fff", border: "none", borderRadius: 10, fontSize: 16, fontWeight: 800, cursor: submitting ? "not-allowed" : "pointer" }}>
                      수정저장
                    </button>
                  </div>
                );
              }

              if (userRole === "admin" && !editData?.id) {
                return (
                  <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit("DRAFT")}
                      style={{
                        flex: "0 0 140px", height: 56, border: `1px solid ${border}`, borderRadius: 10,
                        background: darkMode ? "#2c2d33" : "#f1f5f9", color: darkMode ? "#e1e4e8" : "#475569",
                        fontSize: 15, fontWeight: 700, cursor: submitting ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 6
                      }}
                    >
                      💾 임시저장
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit("ACTIVE")}
                      style={{
                        flex: 1, height: 56, border: "none", borderRadius: 10,
                        background: submitting ? "#9ca3af" : `linear-gradient(135deg, ${vcolG("#10b981")} 0%, ${vcolG("#059669")} 100%)`,
                        color: "#fff", fontSize: 18, fontWeight: 800,
                        cursor: submitting ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 8
                      }}
                    >
                      {submitting ? "처리 중..." : (
                        <><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg> 광고등록</>
                      )}
                    </button>
                  </div>
                );
              }

              if (userRole === "realtor") {
                return (
                  <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit("DRAFT")}
                      style={{
                        flex: "0 0 140px", height: 56, border: `1px solid ${border}`, borderRadius: 10,
                        background: darkMode ? "#2c2d33" : "#f1f5f9", color: darkMode ? "#e1e4e8" : "#475569",
                        fontSize: 15, fontWeight: 700, cursor: submitting ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 6
                      }}
                    >
                      💾 임시저장
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmit("ACTIVE")}
                      style={{
                        flex: 1, height: 56, border: "none", borderRadius: 10,
                        background: submitting ? "#9ca3af" : `linear-gradient(135deg, ${vcol("#3b82f6")} 0%, ${vcol("#2563eb")} 100%)`,
                        color: "#fff", fontSize: 18, fontWeight: 800,
                        cursor: submitting ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 8
                      }}
                    >
                      {submitting ? "처리 중..." : (editData?.id ? (
                        <>✅ 수정완료</>
                      ) : (
                        <><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg> 광고등록</>
                      ))}
                    </button>
                  </div>
                );
              }

              return (
                <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmit("DRAFT")}
                    style={{
                      flex: 1, padding: "18px 0", borderRadius: 10, border: "none",
                      background: darkMode ? "#4b5563" : "#64748b", color: "#fff",
                      fontSize: 16, fontWeight: 700, cursor: submitting ? "not-allowed" : "pointer",
                    }}
                  >
                    임시저장
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmit("ACTIVE")}
                    style={{
                      flex: 1, padding: "18px 0", borderRadius: 10, border: "none",
                      background: `linear-gradient(135deg, ${vcolG("#10b981")} 0%, ${vcolG("#059669")} 100%)`, color: "#fff",
                      fontSize: 16, fontWeight: 700, cursor: submitting ? "not-allowed" : "pointer",
                      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.2)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8
                    }}
                  >
                    {submitting ? "처리 중..." : (editData?.id ? (
                      <>✅ 수정완료</>
                    ) : (
                      <><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg> 광고등록</>
                    ))}
                  </button>
                </div>
              );
            })()}
            {/* 맨 아래 작은 회색 안내 (2026-12-10 사장님) */}
            <RegisterNotice style={{ margin: "16px 0 0" }} />
          </div>
        </div>

        {/* ============ 우측 사이드바: 공실광고 사진 / 라이브러리 ============ */}
        <div style={{ width: 320, flexShrink: 0, marginLeft: 20, position: "sticky", top: 24 }}>
          {/* 사진 기능이 중앙 메인 폼으로 이동됨 */}

          {/* 작성 체크리스트 */}
          <div className="gs-vf-card" style={{ background: cardBg, borderRadius: 14, padding: "28px 24px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <h2 className="gs-vf-side" style={{ fontSize: 17, fontWeight: 800, color: textPrimary, margin: "0 0 16px", borderBottom: `2px solid ${textPrimary}`, paddingBottom: 12 }}>작성 체크리스트</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
              {checkItems.map((item, i) => {
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
                    {item.done ? (
                      <span style={{ color: "#10b981", fontWeight: 700 }}>✓</span>
                    ) : (
                      <span style={{ color: "#d1d5db", fontSize: 16 }}>○</span>
                    )}
                    <span style={{ color: item.done ? "#10b981" : textSecondary, fontWeight: item.done ? 600 : 400 }}>{item.label}</span>
                  </div>
                );
              })}
            </div>
            {/* 프로그레스 바 */}
            <div style={{ height: 8, background: darkMode ? "#333" : "#e5e7eb", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${progress}%`, background: "#10b981", borderRadius: 4, transition: "width 0.4s ease" }} />
            </div>
            <div style={{ textAlign: "right", fontSize: 12, color: textSecondary, marginTop: 6 }}>진행률 {progress}%</div>
          </div>
        </div>
      </div>

      {/* ═══ 포토DB 모달 ═══ */}
      {showPhotoDbModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(2px)', zIndex: 9999
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, width: 800, maxWidth: '90%', maxHeight: '90%', display: "flex", flexDirection: "column",
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)', overflow: 'hidden', animation: 'scaleUp 0.3s ease-out'
          }}>
            {/* 헤더 */}
            <div style={{ background: vcol("#3b82f6"), padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>🖼️</span>
                <span style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>포토DB</span>
              </div>
              <button type="button" onClick={() => setShowPhotoDbModal(false)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            {/* 검색바 & 탭 */}
            <div style={{ padding: '20px 24px 0 24px' }}>
              <form onSubmit={handlePhotoDbSearch} style={{ display: "flex", gap: 10, marginBottom: 20 }}>
                <input type="text" placeholder="사진 설명 또는 파일명으로 검색"
                  value={photoDbSearch} onChange={e => setPhotoDbSearch(e.target.value)}
                  style={{ flex: 1, padding: "12px 16px", border: `1px solid ${border}`, borderRadius: 8, fontSize: 14, outline: "none" }} />
                <button type="submit" style={{ padding: "0 24px", background: "#374151", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>검색</button>
              </form>

              <div style={{ display: "flex", gap: 24, borderBottom: `1px solid ${border}` }}>
                {['전체사진', '즐겨찾기'].map(tab => (
                  <button key={tab} type="button" onClick={() => setPhotoDbTab(tab as any)}
                    style={{
                      background: "none", border: "none", borderBottom: photoDbTab === tab ? `3px solid ${vcolG("#f97316")}` : "3px solid transparent",
                      padding: "8px 4px", fontSize: 15, fontWeight: photoDbTab === tab ? 800 : 600,
                      color: photoDbTab === tab ? vcolG("#f97316") : textSecondary, cursor: "pointer", transition: "all 0.2s"
                    }}>
                    {tab === '즐겨찾기' && <span style={{ color: '#f59e0b', marginRight: 4 }}>⭐</span>}
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* 메인 리스트 영역 */}
            <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", background: "#f9fafb" }}>
              {isPhotoDbLoading ? (
                <div style={{ textAlign: "center", padding: "40px", color: textSecondary }}>⏳ 불러오는 중...</div>
              ) : photoDbItems.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: textSecondary }}>저장된 사진이 없습니다.</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 16 }}>
                  {photoDbItems.map(photo => (
                    <div key={photo.id} style={{ 
                      background: "#fff", borderRadius: 8, border: `1px solid ${border}`, overflow: "hidden", 
                      boxShadow: "0 1px 3px rgba(0,0,0,0.05)", cursor: "pointer", transition: "transform 0.2s"
                    }}
                    onMouseOver={e => e.currentTarget.style.transform = "translateY(-4px)"}
                    onMouseOut={e => e.currentTarget.style.transform = "translateY(0)"}
                    onClick={() => handleSelectFromPhotoDb(photo)}>
                      <div style={{ position: "relative", width: "100%", paddingTop: "100%", background: "#f3f4f6" }}>
                        <img src={photo.url} alt="" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                        {/* 포토DB에서 삭제(숨김) 버튼 */}
                        <button type="button" title="내 포토DB에서 삭제" onClick={(e) => handleHidePhoto(e, photo.id)}
                          style={{
                            position: "absolute", top: 6, left: 6, width: 28, height: 28, background: "rgba(255,255,255,0.9)",
                            borderRadius: "50%", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                            boxShadow: "0 1px 4px rgba(0,0,0,0.2)"
                          }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                        </button>
                        {/* 즐겨찾기 별모양 버튼 */}
                        <button type="button" onClick={(e) => handleToggleFav(e, photo.id, photo.is_favorite)}
                          style={{
                            position: "absolute", top: 6, right: 6, width: 28, height: 28, background: "rgba(255,255,255,0.9)",
                            borderRadius: "50%", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                            boxShadow: "0 1px 4px rgba(0,0,0,0.2)"
                          }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill={photo.is_favorite ? "#f59e0b" : "none"} stroke={photo.is_favorite ? "#f59e0b" : "#9ca3af"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                          </svg>
                        </button>
                      </div>
                      <div style={{ padding: "8px", fontSize: 11, color: textSecondary }}>
                        <div style={{ fontWeight: 600, color: textPrimary, marginBottom: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{photo.filename || "무제"}</div>
                        <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{photo.caption || "설명 없음"}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ 이전 공실광고 불러오기 모달 ═══ */}
      {showPrevMenuModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(2px)', zIndex: 9999
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, width: 800, maxWidth: '90%', maxHeight: '80%', display: "flex", flexDirection: "column",
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)', overflow: 'hidden', animation: 'scaleUp 0.3s ease-out'
          }}>
            {/* 헤더 */}
            <div style={{ background: vcol("#3b82f6"), padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>↻</span>
                <span style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>이전 공실광고 불러오기</span>
              </div>
              <button type="button" onClick={() => setShowPrevMenuModal(false)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            {/* 리스트 영역 */}
            <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", background: "#f9fafb" }}>
              {isPrevLoading ? (
                <div style={{ textAlign: "center", padding: "40px", color: textSecondary }}>⏳ 불러오는 중...</div>
              ) : prevVacancies.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: textSecondary }}>이전 공실광고가 없습니다.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {prevVacancies.map(v => (
                    <div key={v.id} style={{
                      background: "#fff", borderRadius: 8, border: `1px solid ${border}`, padding: "16px",
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.05)", cursor: "pointer", transition: "transform 0.2s"
                    }}
                    onMouseOver={e => e.currentTarget.style.transform = "translateY(-2px)"}
                    onMouseOut={e => e.currentTarget.style.transform = "translateY(0)"}
                    onClick={() => handleSelectPrevVacancy(v)}>
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: textPrimary, marginBottom: 4 }}>
                          [{v.sub_category || v.property_type}] ({v.trade_type}) {formatPrice(v)}
                        </div>
                        <div style={{ fontSize: 13, color: textSecondary }}>
                          {v.sido} {v.sigungu} {v.dong} {v.detail_addr}
                        </div>
                      </div>
                      <button style={{ padding: "8px 16px", background: vcolG("#f97316"), color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                        불러오기
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {userRole === "realtor" && ownerId && (
        <AgencyQuickEditModal
          open={showAgencyEdit}
          ownerId={ownerId}
          darkMode={darkMode}
          settingsHref="/realty_admin?menu=settings&tab=agency"
          onClose={() => setShowAgencyEdit(false)}
          onSaved={handleAgencySaved}
        />
      )}
    </div>
  );
}

/** 앱 밝은 화면 — 대본 작성과 같은 모양 (흰 칸·얇은 테두리·번호 동그라미 제목·각진 단추, 2026-11-03 사장님) */
const VF_CSS = [
  ".gs-vf .gs-vf-card{border-radius:8px!important;box-shadow:none!important;border:1px solid #e5e7eb}",
  ".gs-vf .gs-vf-main{counter-reset:vfsec;padding:30px 34px!important}",
  ".gs-vf .gs-vf-sec{counter-increment:vfsec;display:flex!important;align-items:center;gap:9px;font-size:17px!important;color:#111827!important;border-bottom:1px solid #e5e7eb!important;padding-bottom:12px!important}",
  ".gs-vf .gs-vf-sec h2{font-size:17px!important;color:#111827!important}",
  ".gs-vf .gs-vf-sec::before{content:counter(vfsec);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:24px;height:24px;border-radius:50%;background:#1e3a6e;color:#fff;font-size:13px;font-weight:800}",
  ".gs-vf .gs-vf-subt{font-size:15.5px!important;color:#111827!important}",
  ".gs-vf .gs-vf-side{font-size:15.5px!important;border-bottom:1px solid #e5e7eb!important;padding-bottom:10px!important}",
  ".gs-vf select,.gs-vf textarea{border-radius:5px!important;border-color:#d9dde3!important}",
  ".gs-vf input:focus,.gs-vf select:focus,.gs-vf textarea:focus{border-color:#1e3a6e!important;outline:none}",
  ".gs-vf button[style*='border-radius: 20px'],.gs-vf input[style*='border-radius: 20px']{border-radius:5px!important}",
  ".gs-vf input[type=checkbox],.gs-vf input[type=radio]{accent-color:#1e3a6e}",
].join("");
