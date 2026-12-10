"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { createVacancy, updateVacancy, getVacancyDetail, syncVacancyPhotos, uploadVacancyPhoto } from "@/app/actions/vacancy";
import { getPhotoLibrary, togglePhotoFavorite, hidePhotoFromLibrary } from "@/app/actions/article";
import { geocodeAddress } from "@/app/actions/geocode";
import { generateLocalPropertyDescription, type ToneType } from "@/utils/generateLocalPropertyDescription";
import { getInfrastructureEntries } from "@/utils/infrastructure";
import imageCompression from "browser-image-compression";
import { useFormDraft, formatDraftAge } from "@/hooks/useFormDraft";
import AgencyQuickEditModal, { type AgencyQuickInfo } from "@/components/admin/AgencyQuickEditModal";
import WatermarkPicker, { useWatermarkChoice } from "@/components/admin/WatermarkPicker";
import { applyCenterWatermark, type WatermarkChoice } from "@/utils/centerWatermark";
import MoveInPicker from "@/components/admin/MoveInPicker";
import { isValidMoveIn } from "@/utils/moveIn";
import { RESTROOM_COUNTS, RESTROOM_LOCS } from "@/utils/restroom";
import RegisterNotice from "@/components/admin/RegisterNotice";

const SUB_CATEGORIES: Record<string, string[]> = {
  "아파트·오피스텔": ["아파트", "아파트분양권", "오피스텔", "오피스텔분양권"],
  "빌라·주택": ["빌라/연립", "다세대(통매매)", "단독/다가구", "전원주택", "상가주택"],
  "원룸·투룸(풀옵션)": ["원룸", "1.5룸", "투룸"],
  "상가·사무실·건물·공장·토지": ["상가", "사무실", "건물/빌딩", "공장/창고", "지식산업센터", "토지"],
  "분양": ["아파트", "오피스텔", "빌라", "도시형생활주택", "생활숙박시설", "상가/업무"],
};

/* ── WebP 압축 (browser-image-compression 활용) ── */
const compressToWebP = async (file: File, maxWidth = 1920, quality = 0.8): Promise<File> => {
  if (!file.type.startsWith("image/") && !file.name.toLowerCase().endsWith(".heic")) {
    return file;
  }
  try {
    const options = {
      maxSizeMB: 1, // 최대 1MB 이하로 압축
      maxWidthOrHeight: maxWidth, // 최대 해상도 제한
      useWebWorker: true,
      fileType: "image/webp", // WebP 변환 강제
      initialQuality: quality
    };
    const compressedBlob = await imageCompression(file, options);
    const newName = file.name.replace(/\.[^.]+$/, ".webp");
    return new File([compressedBlob], newName, { type: "image/webp" });
  } catch (error) {
    console.error("Image compression failed, returning original file:", error);
    return file;
  }
};

function MobileVacancyWrite() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");

  const [memberId, setMemberId] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhone, setUserPhone] = useState("");
  const [userRole, setUserRole] = useState("USER");
  const [authChecked, setAuthChecked] = useState(false);
  const [fetchingLedger, setFetchingLedger] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittingLabel, setSubmittingLabel] = useState("공실 등록 중입니다...");
  const submittingRef = React.useRef(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const TOTAL_STEPS = 4;
  const STEP_LABELS = ["분류/주소", "가격/면적", "사진·상세", "최종확인"];

  // 공실광고 기본
  
  const [mainUsage, setMainUsage] = useState("");
  const [elevatorCnt, setElevatorCnt] = useState("");
  const [isIllegal, setIsIllegal] = useState(false);
  const [buildingStructure, setBuildingStructure] = useState("");
  const [propertyType, setPropertyTypeRaw] = useState("아파트·오피스텔");
  const [subCategory, setSubCategory] = useState("아파트");

  // 대분류 변경 시 주소노출범위 기본값도 맞춰 갱신
  const setPropertyType = (type: string) => {
    setPropertyTypeRaw(type);
    if (type === "아파트·오피스텔") {
      setAddressExposure("비공개");
    } else {
      setAddressExposure("기본주소만공개");
    }
  };

  // 작성 중 보관본을 불러올 때는 보관된 주소노출범위를 그대로 둔다
  const skipExposureDefaultRef = React.useRef(false);
  useEffect(() => {
    if (skipExposureDefaultRef.current) { skipExposureDefaultRef.current = false; return; }
    if (subCategory === "지식산업센터") {
      setAddressExposure("비공개");
    } else if (propertyType === "상가·사무실·건물·공장·토지") {
      setAddressExposure("기본주소만공개");
    }
  }, [subCategory, propertyType]);
  const [tradeType, setTradeType] = useState("매매");

  // 원룸·투룸(풀옵션)은 매매 버튼이 없으므로, 기본값 "매매"가 남아 금액 칸이 "매매가"로 뜨지 않게 전세로 맞춘다.
  useEffect(() => {
    if (propertyType === "원룸·투룸(풀옵션)" && tradeType === "매매") setTradeType("전세");
    // 다세대(통매매)는 매매만 (2026-11-17 사장님)
    if (subCategory === "다세대(통매매)" && tradeType !== "매매") setTradeType("매매");
  }, [propertyType, subCategory, tradeType]);

  // 금액
  const [deposit, setDeposit] = useState("");
  const [monthly, setMonthly] = useState("");
  const [maintenance, setMaintenance] = useState("");

  // 면적/층
  const [exclusiveM2, setExclusiveM2] = useState("");
  const [exclusivePy, setExclusivePy] = useState("");
  const [supplyM2, setSupplyM2] = useState("");
  const [supplyPy, setSupplyPy] = useState("");
  const [landShareM2, setLandShareM2] = useState("");
  const [landSharePy, setLandSharePy] = useState("");
  const [zoning, setZoning] = useState("");
  const [landPurpose, setLandPurpose] = useState("");
  const [terrain, setTerrain] = useState(""); // 지형/형상
  const [developmentPotential, setDevelopmentPotential] = useState(""); // 개발가능
  const [existingMetadata, setExistingMetadata] = useState<any>({});
  const [areaUnit, setAreaUnit] = useState<"m2"|"py">("py");
  const [currentFloor, setCurrentFloor] = useState("");
  const [totalFloor, setTotalFloor] = useState("");
  const [roomCount, setRoomCount] = useState("");
  const [bathCount, setBathCount] = useState("");
  const [restroomLoc, setRestroomLoc] = useState(""); // 상가 화장실 위치 — metadata.restroom_location (2026-12-10)
  const [direction, setDirection] = useState("");
  const [approvalYear, setApprovalYear] = useState("");

  // 주소
  const [sido, setSido] = useState("");
  const [sigungu, setSigungu] = useState("");
  const [dong, setDong] = useState("");
  const [addressSearchCompleted, setAddressSearchCompleted] = useState(false);
  const [buildingName, setBuildingName] = useState("");
  const [detailAddr, setDetailAddr] = useState("");
  const [aptDong, setAptDong] = useState("");
  const [hosu, setHosu] = useState("");
  const [addressExposure, setAddressExposure] = useState("비공개"); // 아파트·오피스텔 기본값

  // 건축물대장 연동용 법정동 코드 및 지번
  const [sigunguCd, setSigunguCd] = useState("");
  const [bjdongCd, setBjdongCd] = useState("");
  const [platGbCd, setPlatGbCd] = useState("0");
  const [bun, setBun] = useState("");
  const [ji, setJi] = useState("");

  // 기타
  const [parking, setParking] = useState("없음");
  const [moveInDate, setMoveInDate] = useState("즉시입주(공실)");
  const [buildingCoverage, setBuildingCoverage] = useState(""); // 건폐율
  const [floorAreaRatio, setFloorAreaRatio] = useState(""); // 용적률
  const [currentUsage, setCurrentUsage] = useState(""); // 현용도
  const [currentRentalDeposit, setCurrentRentalDeposit] = useState(""); // 현재 임대 보증금 (만원)
  const [currentRentalMonthly, setCurrentRentalMonthly] = useState(""); // 현재 임대 월세 (만원)
  const [loanAmount, setLoanAmount] = useState(""); // 융자금 (만원)
  const [loanRate, setLoanRate] = useState(""); // 대출 연이율 (%)
  const [premiumFee, setPremiumFee] = useState(""); // 권리금 (만원)

  // 건물 매매 추가 필드
  const [roadWidth, setRoadWidth] = useState("");
  const [roadDirection, setRoadDirection] = useState("");
  const [groundFloors, setGroundFloors] = useState("");
  const [undergroundFloors, setUndergroundFloors] = useState("");

  // 지식산업센터 특화 스펙
  const [jisanUsage, setJisanUsage] = useState("");
  const [ceilingHeight, setCeilingHeight] = useState("");
  const [powerCapacity, setPowerCapacity] = useState("");
  const [hasDriveIn, setHasDriveIn] = useState(false);
  const [hasDoorToDoor, setHasDoorToDoor] = useState(false);
  const [hasFreightElevator, setHasFreightElevator] = useState(false);
  const [freeParkingCnt, setFreeParkingCnt] = useState("");
  const [description, setDescription] = useState("");
  const [aiTone, setAiTone] = useState<ToneType>("formal");
  /** 초안을 쓰는 중(1초) / 방금 채웠음 — PC 공실등록과 같게, 알림창 대신 칸 아래 안내로 알린다 */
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
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [commissionType, setCommissionType] = useState("법정수수료");
  const [commissionEtc, setCommissionEtc] = useState("");
  const [ownerRelation, setOwnerRelation] = useState("본인");
  const [coords, setCoords] = useState<{lat:number;lng:number}|null>(null);

  /* 아파트·오피스텔 단지정보 자동 채우기 (2026-10-24 사장님 — PC 공실등록과 같다)
     주소·동·호를 넣으면 뒤에서 조용히 받아 빈 칸만 채움 · 단지정보는 metadata.complex_info · 못 찾은 값은 비워 둠 */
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
        setComplexNote(filled.length || r.complexInfo ? `${nm ? `${nm} · ` : ""}${filled.length ? `${filled.join("·")}을(를) 채웠어요` : "단지 정보를 받았어요"}. 다르면 고쳐 주세요.` : "");
      } catch { /* 조용히 넘어간다 */ }
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyType, coords?.lat, coords?.lng, aptDong, hosu]);
  const setCx = (k: string, v: any) => setComplexInfo((prev) => ({ ...(prev || {}), [k]: v, edited: Array.from(new Set([...(prev?.edited || []), k])) }));
  // 단지 정보 상자의 총 세대수·준공연도는 아래 건물 칸과 같은 값을 함께 쓴다
  const cxVal = (k: string) => (k === "@units" ? totalUnits : k === "@year" ? approvalYear : complexInfo?.[k] ?? "");
  const cxSet = (k: string, v: string) => (k === "@units" ? setTotalUnits(v.replace(/[^0-9]/g, "")) : k === "@year" ? setApprovalYear(v.replace(/[^0-9]/g, "").slice(0, 4)) : setCx(k, v));

  // 옵션/테마/주변환경
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [customOptionInput, setCustomOptionInput] = useState("");
  const [customThemeInput, setCustomThemeInput] = useState("");
  const [infrastructure, setInfrastructure] = useState<Record<string, string[]>>({});
  const [addInfraInput, setAddInfraInput] = useState<Record<string, string>>({});

  // 부동산 전용
  const [realtorCommission, setRealtorCommission] = useState("공동중개");
  const [exposureType, setExposureType] = useState("부동산노출 + 일반인노출"); // 처음 값은 모두에게 노출 (2026-10-29 사장님)
  const [landlordName, setLandlordName] = useState("");
  const [landlordPhone, setLandlordPhone] = useState("");
  const [landlordMemo, setLandlordMemo] = useState("");

  const [rCompany, setRCompany] = useState("");
  const [rRegNum, setRRegNum] = useState("");
  const [rBoss, setRBoss] = useState("");
  const [rBizNum, setRBizNum] = useState("");
  const [rTel, setRTel] = useState("");
  const [rCell, setRCell] = useState("");
  const [rAddr, setRAddr] = useState("");

  // 사진 (대표사진 및 순서 관리)
  interface MobilePhotoItem {
    id: string;
    type: 'existing' | 'new';
    url?: string;
    file?: File;
    previewUrl: string;
  }
  const [photoItems, setPhotoItems] = useState<MobilePhotoItem[]>([]);
  // 사진 가운데 복사방지 로고 (기본: 켜짐, 우리 사무소 상호명)
  const [savedWmChoice, setWmChoice] = useWatermarkChoice();
  // 일반회원은 고르지 않고 공실뉴스 로고가 항상 들어간다
  const wmLocked = userRole !== "REALTOR" && userRole !== "ADMIN";
  const wmChoice: WatermarkChoice = wmLocked ? { on: true, kind: "logo" } : savedWmChoice;
  const finishPhoto = async (f: File) => {
    const small = await compressToWebP(f);
    return wmChoice.on ? applyCenterWatermark(small, wmChoice.kind, isRealtor ? rCompany : "") : small;
  };

  /* ── 포토 DB 상태 ── */
  const [showPhotoDbModal, setShowPhotoDbModal] = useState(false);
  const [photoDbItems, setPhotoDbItems] = useState<any[]>([]);
  const [photoDbSearch, setPhotoDbSearch] = useState("");
  const [photoDbTab, setPhotoDbTab] = useState<"전체사진" | "즐겨찾기">("전체사진");
  const [isPhotoDbLoading, setIsPhotoDbLoading] = useState(false);

  const isCommercial = propertyType === "상가·사무실·건물·공장·토지";
  // 분류별 필수 입력 항목 (PC 등록폼과 동일)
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
  const reqStar = <span style={{color:"#ef4444"}}>*</span>;
  const priceReq = hasRequiredRule ? reqStar : null;
  const areaReq = areaRequired ? reqStar : null;
  const landReq = isCommercial && subCategory === "토지" ? reqStar : null;
  const getRequiredMissing = () => {
    const missing: { label: string; id: string }[] = [];
    if (!hasRequiredRule) return missing;
    if (!deposit) missing.push({ label: tradeType === "매매" ? "매매가" : "보증금", id: "input-deposit" });
    if ((tradeType === "월세" || tradeType === "단기") && !monthly) missing.push({ label: "월세", id: "input-monthly" });
    if (areaRequired && !supplyM2 && !supplyPy) missing.push({ label: "공급면적", id: areaUnit === "m2" ? "input-supplyM2" : "input-supplyPy" });
    if (areaRequired && !exclusiveM2 && !exclusivePy) missing.push({ label: "전용면적", id: areaUnit === "m2" ? "input-exclusiveM2" : "input-exclusivePy" });
    if (landReq && !landShareM2 && !landSharePy) missing.push({ label: "대지면적", id: areaUnit === "m2" ? "input-landShareM2" : "input-landSharePy" });
    if (roomRequired && !roomCount) missing.push({ label: "방 개수", id: "input-roomCount" });
    if (roomRequired && !bathCount) missing.push({ label: "욕실 개수", id: "input-bathCount" });
    return missing;
  };
  const isRealtor = userRole === "REALTOR" || userRole === "ADMIN";

  // 모바일 키보드 감지 (하단 버튼 숨김용)
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const threshold = window.innerHeight * 0.75;
    const onResize = () => setIsKeyboardOpen(vv.height < threshold);
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  // PC와 동일한 주소 공개/비공개 판정 로직
  const isFieldExposed = (field: "detailAddr" | "buildingName" | "aptDong" | "hosu") => {
    if (propertyType === "아파트·오피스텔" || (propertyType === "상가·사무실·건물·공장·토지" && subCategory === "지식산업센터")) {
      if (field === "detailAddr") return addressExposure !== "비공개";
      if (field === "buildingName") return true;
      if (field === "aptDong") return addressExposure !== "비공개";
      if (field === "hosu") return addressExposure === "동/호수공개";
    } else {
      if (field === "detailAddr") return addressExposure !== "기본주소만공개";
      if (field === "buildingName" || field === "hosu") return addressExposure === "번지공개";
    }
    return true;
  };
  const PrivateTag = () => <span style={{ color:"#f97316", fontSize:11, fontWeight:600 }}>(비공개)</span>;

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/m/login?returnTo=" + encodeURIComponent("/m/admin/vacancy/write")); return; }
      const { data } = await supabase.from("members").select("id, name, phone, role").eq("id", user.id).single();
      if (data) { setMemberId(data.id); setUserName(data.name||""); setUserPhone(data.phone||""); setClientName(data.name||""); setClientPhone(data.phone||""); setUserRole((data as any).role || "USER"); }
      setAuthChecked(true);
    })();
  }, []);

  // 부동산/기업 정보: 실제 등록된 정보를 불러온다
  const loadAgency = useCallback(async () => {
    if (!memberId) return;
    const supabase = createClient();
    const { data } = await supabase.from("agencies").select("*").eq("owner_id", memberId).maybeSingle();
    if (!data) return;
    setRCompany(data.name || "");
    setRRegNum(data.reg_num || "");
    setRBoss(data.ceo_name || "");
    setRBizNum(data.biz_num || "");
    setRTel(data.phone || "");
    setRCell(data.cell || "");
    setRAddr((data.address || "") + (data.address_detail ? ` ${data.address_detail}` : ""));
  }, [memberId]);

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
    setRAddr(info.address + (info.address_detail ? ` ${info.address_detail}` : ""));
  };

  // 공실열람 실거래가 지도 [무료 공실등록] — 그 단지 주소·이름·종류·주변 인프라를 미리 채운다 (2026-11-02 사장님: 모바일도)
  const complexParam = searchParams.get("complex");
  const [complexId, setComplexId] = useState("");
  useEffect(() => {
    if (editId || !complexParam) return;
    (async () => {
      const res = await fetch(`/api/apt-prices?id=${encodeURIComponent(complexParam)}`).then((r) => r.json()).catch(() => null);
      const c = res?.success ? res.complex : null;
      if (!c) return;
      const { LAWD_NAMES } = await import("@/utils/aptMapShared");
      const [sd = "", ...rest] = String(LAWD_NAMES[c.lawd_cd] || "").split(" ");
      setPropertyType("아파트·오피스텔");
      setSubCategory(c.kind === "offi" ? "오피스텔" : "아파트");
      setSido(sd); setSigungu(rest.join(" ")); setDong(c.dong); setDetailAddr(c.jibun); setBuildingName(c.name);
      setAddressSearchCompleted(true);
      setComplexId(c.id);
      if (c.lat && c.lng) {
        setCoords({ lat: c.lat, lng: c.lng });
        try {
          const { searchNearbyInfrastructure } = await import("@/app/actions/geocode");
          setInfrastructure(await searchNearbyInfrastructure(c.lat, c.lng));
        } catch (e) { console.error(e); }
      }
    })();
  }, [editId, complexParam]); // eslint-disable-line react-hooks/exhaustive-deps

  // 수정 모드: 데이터 로드
  useEffect(() => {
    if (!editId) return;
    (async () => {
      setLoadingEdit(true);
      const res = await getVacancyDetail(editId);
      if (res.success && res.data) {
        const d = res.data;
        if (d.property_type) setPropertyType(d.property_type);
        if (d.sub_category) setSubCategory(d.sub_category);
        if (d.trade_type) setTradeType(d.trade_type);
        if (d.deposit) setDeposit(String(d.deposit / 10000));
        if (d.monthly_rent) setMonthly(String(d.monthly_rent / 10000));
        if (d.maintenance_fee) setMaintenance(String(d.maintenance_fee / 10000));
        if (d.exclusive_m2) {
          setExclusiveM2(String(d.exclusive_m2));
          setExclusivePy((Number(d.exclusive_m2) * 0.3025).toFixed(1));
        }
        if (d.supply_m2) {
          setSupplyM2(String(d.supply_m2));
          setSupplyPy((Number(d.supply_m2) * 0.3025).toFixed(1));
        }
        if (d.metadata) {
          setExistingMetadata(d.metadata);
          if (d.metadata.land_share_m2) {
            setLandShareM2(String(d.metadata.land_share_m2));
            setLandSharePy((Number(d.metadata.land_share_m2) * 0.3025).toFixed(1));
          }
          if (d.metadata.zoning) setZoning(d.metadata.zoning);
          if (d.metadata.restroom_location) setRestroomLoc(d.metadata.restroom_location);
          if (d.metadata.land_purpose) setLandPurpose(d.metadata.land_purpose);
          if (d.metadata.terrain) setTerrain(d.metadata.terrain);
          if (d.metadata.development_potential) setDevelopmentPotential(d.metadata.development_potential);
          if (d.metadata.building_coverage) setBuildingCoverage(String(d.metadata.building_coverage));
          if (d.metadata.floor_area_ratio) setFloorAreaRatio(String(d.metadata.floor_area_ratio));
          if (d.metadata.current_usage) setCurrentUsage(d.metadata.current_usage);
          if (d.metadata.current_rental_deposit) setCurrentRentalDeposit(String(d.metadata.current_rental_deposit));
          if (d.metadata.current_rental_monthly) setCurrentRentalMonthly(String(d.metadata.current_rental_monthly));
          if (d.metadata.loan_amount) setLoanAmount(String(d.metadata.loan_amount));
          if (d.metadata.loan_rate) setLoanRate(String(d.metadata.loan_rate));
          if (d.metadata.premium_fee) setPremiumFee(String(d.metadata.premium_fee));
          if (d.metadata.road_width) setRoadWidth(String(d.metadata.road_width));
          if (d.metadata.road_direction) setRoadDirection(d.metadata.road_direction);
          if (d.metadata.ground_floors) setGroundFloors(String(d.metadata.ground_floors));
          if (d.metadata.underground_floors) setUndergroundFloors(String(d.metadata.underground_floors));
          if (d.metadata.jisan_usage) setJisanUsage(d.metadata.jisan_usage);
          if (d.metadata.ceiling_height) setCeilingHeight(String(d.metadata.ceiling_height));
          if (d.metadata.power_capacity) setPowerCapacity(String(d.metadata.power_capacity));
          if (d.metadata.has_drive_in !== undefined) setHasDriveIn(!!d.metadata.has_drive_in);
          if (d.metadata.has_door_to_door !== undefined) setHasDoorToDoor(!!d.metadata.has_door_to_door);
          if (d.metadata.has_freight_elevator !== undefined) setHasFreightElevator(!!d.metadata.has_freight_elevator);
          if (d.metadata.free_parking_cnt) setFreeParkingCnt(String(d.metadata.free_parking_cnt));
        }
        if (d.current_floor) setCurrentFloor(d.current_floor);
        if (d.total_floor) setTotalFloor(d.total_floor);
        if (d.room_count) setRoomCount(String(d.room_count));
        if (d.bath_count != null) setBathCount(String(d.bath_count)); // 상가 화장실 0개도 불러오게
        if (d.direction) setDirection(d.direction);
        if (d.metadata?.approval_year) setApprovalYear(String(d.metadata.approval_year));
        if (d.metadata?.total_units) setTotalUnits(String(d.metadata.total_units));
        if (d.metadata?.complex_info) setComplexInfo(d.metadata.complex_info);
        if (d.sido) {
          setSido(d.sido);
          setAddressSearchCompleted(true);
        }
        if (d.sigungu) setSigungu(d.sigungu);
        if (d.dong) setDong(d.dong);
        if (d.building_name) setBuildingName(d.building_name);
        if (d.detail_addr) setDetailAddr(d.detail_addr);
        if (d.apt_dong) setAptDong(d.apt_dong);
        if (d.hosu) setHosu(d.hosu);
        if (d.address_exposure) setAddressExposure(d.address_exposure);
        if (d.parking) setParking(d.parking);
        if (d.move_in_date) setMoveInDate(d.move_in_date);
        if (d.description) setDescription(d.description);
        if (d.client_name) setClientName(d.client_name);
        if (d.client_phone) setClientPhone(d.client_phone);
        if (d.commission_type) setCommissionType(d.commission_type);
        if (d.commission_etc) setCommissionEtc(d.commission_etc);
        if (d.owner_relation) setOwnerRelation(d.owner_relation);
        if (d.lat && d.lng) setCoords({lat:d.lat,lng:d.lng});
        if (d.realtor_commission) setRealtorCommission(d.realtor_commission);
        if (d.exposure_type) setExposureType(d.exposure_type);
        if (d.landlord_name) setLandlordName(d.landlord_name);
        if (d.landlord_phone) setLandlordPhone(d.landlord_phone);
        if (d.landlord_memo) setLandlordMemo(d.landlord_memo);
        if (d.options) setSelectedOptions(d.options);
        if (d.themes) setSelectedThemes(d.themes);
        if (d.infrastructure) setInfrastructure(d.infrastructure);
        // 기존 사진 로드 (조인 데이터 → 별도 쿼리 폴백)
        const photoData = d.vacancy_photos && d.vacancy_photos.length > 0 
          ? d.vacancy_photos 
          : (res.photos && res.photos.length > 0 ? res.photos : []);
        if (photoData.length > 0) {
          const sorted = [...photoData].sort((a: any, b: any) => a.sort_order - b.sort_order);
          setPhotoItems(sorted.map((p: any, idx: number) => ({
            id: `exist_${idx}_${p.url}`,
            type: 'existing',
            url: p.url,
            previewUrl: p.url
          })));
        }
      }
      setLoadingEdit(false);
    })();
  }, [editId]);

  /* ── 포토DB 로직 ── */
  const openPhotoDbModal = () => {
    setShowPhotoDbModal(true);
    setPhotoDbTab("전체사진");
    setPhotoDbSearch("");
    fetchPhotoDb("", false);
  };

  const fetchPhotoDb = async (searchStr: string, favOnly: boolean) => {
    setIsPhotoDbLoading(true);
    const res = await getPhotoLibrary({ search: searchStr, isFavorite: favOnly, authorId: memberId });
    if (res.success && res.data) {
      setPhotoDbItems(res.data);
    } else {
      setPhotoDbItems([]);
    }
    setIsPhotoDbLoading(false);
  };

  useEffect(() => {
    if (showPhotoDbModal) {
      fetchPhotoDb(photoDbSearch, photoDbTab === "즐겨찾기");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoDbTab]);

  const handlePhotoDbSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPhotoDb(photoDbSearch, photoDbTab === "즐겨찾기");
  };

  const handleToggleFav = async (e: React.MouseEvent, photoId: string, currentFav: boolean) => {
    e.stopPropagation();
    const res = await togglePhotoFavorite(photoId, !currentFav);
    if (res.success) {
      setPhotoDbItems(prev => prev.map(p => p.id === photoId ? { ...p, is_favorite: !currentFav } : p));
      if (photoDbTab === "즐겨찾기") {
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
      if (photoItems.length >= 5) {
        alert("사진은 최대 5장까지만 등록 가능합니다.");
        return;
      }
      const response = await fetch(photo.url, { cache: 'no-cache' });
      if (!response.ok) throw new Error("Network response was not ok");
      const blob = await response.blob();
      const ext = photo.filename ? photo.filename.split(".").pop() : "webp";
      const file = new File([blob], photo.filename || `db_photo_${Date.now()}.${ext}`, { type: blob.type });
      
      const compressed = await finishPhoto(file);
      const pv = URL.createObjectURL(compressed);
      setPhotoItems(prev => [...prev, {
        id: `new_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: 'new',
        file: compressed,
        previewUrl: pv
      }]);
    } catch (err: any) {
      alert(`사진을 불러오는 중 오류가 발생했습니다.\n(${err.message || err})`);
    }
  };

  /* ── WebP 압축 변환 ── */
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

  // 다이나믹 옵션 관리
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

  const handlePostcodeSearch = () => {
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
          setBuildingName(data.buildingName || "");
          
          let remainingAddr = data.roadAddress || data.jibunAddress || data.address || "";
          const prefixes = [parsedSido, parsedSigungu, parsedDong].filter(Boolean);
          prefixes.forEach(p => {
            if (remainingAddr.startsWith(p)) remainingAddr = remainingAddr.slice(p.length).trim();
          });
          setDetailAddr(remainingAddr);

          // 건축물대장 연동용 파라미터 추출
          setSigunguCd(data.sigunguCode || "");
          setBjdongCd(data.bcode ? data.bcode.substring(5) : "");
          const targetJibun = data.jibunAddress || data.autoJibunAddress || "";
          const match = targetJibun.match(/(\d+)(?:-(\d+))?/);
          if (match) {
            setBun(match[1]);
            setJi(match[2] || "0");
          }
          setPlatGbCd(targetJibun.includes("산 ") ? "1" : "0");

          // 자동 좌표 설정
          const addr = data.address || data.jibunAddress || "";
          if (addr) {
            const res = await geocodeAddress(addr);
            if (res.success && res.lat && res.lng) {
              setCoords({lat:res.lat, lng:res.lng});
              try {
                const { searchNearbyInfrastructure } = await import("@/app/actions/geocode");
                const infra = await searchNearbyInfrastructure(res.lat, res.lng);
                setInfrastructure(infra);
              } catch (e) { console.error(e); }
            }
          }
        }
      }).open();
    };
    document.head.appendChild(script);
  };

  const handleGeocode = async () => {
    // sido, sigungu, dong, detailAddr 를 합쳐서 좌표 검색 (건물명은 좌표 검색 시 오류 유발 가능성이 높아 제외)
    const addr = [sido, sigungu, dong, detailAddr].filter(Boolean).join(" ");
    if (!addr.trim()) { alert("주소를 입력해주세요."); return; }
    const res = await geocodeAddress(addr);
    if (res.success && res.lat && res.lng) { 
      setCoords({lat:res.lat, lng:res.lng}); 
      try {
        const { searchNearbyInfrastructure } = await import("@/app/actions/geocode");
        const infra = await searchNearbyInfrastructure(res.lat, res.lng);
        setInfrastructure(infra);
      } catch (e) { console.error(e); }
      alert("좌표 및 주변환경(인프라) 설정 완료!"); 
    }
    else alert(`주소를 찾을 수 없습니다. (이유: ${res.error || "결과 없음"})`);
  };

  const handleAddInfra = (category: string) => {
    const value = addInfraInput[category]?.trim();
    if (!value) return;
    setInfrastructure((prev) => ({
      ...prev,
      [category]: [...(Array.isArray(prev[category]) ? prev[category] : []), value],
    }));
    setAddInfraInput((prev) => ({ ...prev, [category]: "" }));
  };

  const handleRemoveInfra = (category: string, index: number) => {
    setInfrastructure((prev) => ({
      ...prev,
      [category]: (Array.isArray(prev[category]) ? prev[category] : []).filter((_: string, itemIndex: number) => itemIndex !== index),
    }));
  };


  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    if (photoItems.length >= 5) {
      alert("사진은 최대 5장까지만 등록 가능합니다.");
      return;
    }
    const files = Array.from(e.target.files).slice(0, 5 - photoItems.length);
    
    // WebP 압축 적용
    const compressed = await Promise.all(files.map(f => finishPhoto(f)));
    const newItems: MobilePhotoItem[] = compressed.map((f, idx) => ({
      id: `new_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
      type: 'new',
      file: f,
      previewUrl: URL.createObjectURL(f)
    }));
    setPhotoItems(prev => [...prev, ...newItems]);
  };

  const setRepresentativePhoto = (index: number) => {
    if (index === 0) return;
    setPhotoItems(prev => {
      const target = prev[index];
      const rest = prev.filter((_, i) => i !== index);
      return [target, ...rest];
    });
  };

  const movePhotoLeft = (index: number) => {
    if (index <= 0) return;
    setPhotoItems(prev => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const movePhotoRight = (index: number) => {
    setPhotoItems(prev => {
      if (index >= prev.length - 1) return prev;
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const removePhoto = (i: number) => {
    setPhotoItems(prev => {
      const item = prev[i];
      if (item && item.type === 'new' && item.previewUrl.startsWith('blob:')) {
        try { URL.revokeObjectURL(item.previewUrl); } catch (_) {}
      }
      return prev.filter((_, idx) => idx !== i);
    });
  };

  const formatPhone = (v: string) => {
    let val = v.replace(/[^0-9]/g, "");
    if (val.startsWith("02")) {
      if (val.length < 3) return val;
      if (val.length < 6) return val.replace(/(\d{2})(\d{1,3})/, "$1-$2");
      if (val.length < 10) return val.replace(/(\d{2})(\d{3})(\d{1,4})/, "$1-$2-$3");
      return val.replace(/(\d{2})(\d{4})(\d{1,4})/, "$1-$2-$3");
    } else if (val.startsWith("15") || val.startsWith("16") || val.startsWith("18")) {
      // 1588-0000 
      if (val.length < 5) return val;
      return val.replace(/(\d{4})(\d{1,4})/, "$1-$2");
    } else {
      if (val.length < 4) return val;
      if (val.length < 7) return val.replace(/(\d{3})(\d{1,3})/, "$1-$2");
      if (val.length < 11) return val.replace(/(\d{3})(\d{3})(\d{1,4})/, "$1-$2-$3");
      return val.replace(/(\d{3})(\d{4})(\d{1,4})/, "$1-$2-$3");
    }
  };

  // 만원 → "5,000만원" · "1억 5,000만원" (세 자리마다 쉼표 — 앱 공실등록과 같게, 2026-11-16)
  const formatKorean = (v: string) => {
    const n = parseInt(String(v).replace(/,/g, "")); if (isNaN(n) || n<=0) return "";
    const comma = (x: number) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const eok = Math.floor(n/10000); const man = n%10000;
    let result = "";
    if (eok > 0) result += `${comma(eok)}억`;
    if (man > 0) result += (result ? " " : "") + comma(man) + "만";
    return (result || "0") + "원";
  };

  const handleSubmit = async (status: string) => {
    if (!propertyType || !tradeType) { alert("공실광고 분류와 거래유형을 선택하세요."); return; }
    if (!sido || !dong) { alert("주소를 입력하세요."); return; }
    if (status !== "DRAFT" && !isValidMoveIn(moveInDate)) { alert("입주가능일을 다시 골라 주세요.\n\n즉시입주 · 날짜 지정 · 시기 지정(초순·중순·하순) 중 하나여야 합니다. (부동산 표시·광고 기준)"); return; } // 2026-12-10
    if (status !== "DRAFT") {
      const reqMissing = getRequiredMissing();
      if (reqMissing.length) { alert(`${propertyType} 필수 입력 항목을 채워주세요.\n\n- ${reqMissing.map(m => m.label).join("\n- ")}`); return; }
    }
    // 느린 응답 중 연타로 인한 중복 등록 방지
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmittingLabel(status === "DRAFT" ? "임시저장 중입니다..." : editId ? "공실 수정 중입니다..." : "공실 등록 중입니다...");
    setSubmitting(true);
    let navigating = false;
    try {
      const payload: any = {
        owner_id: memberId, owner_role: "USER",
        property_type: propertyType, sub_category: subCategory, trade_type: tradeType,
        deposit: (parseInt(deposit)||0)*10000, monthly_rent: (parseInt(monthly)||0)*10000, maintenance_fee: (parseInt(maintenance)||0)*10000,
        exclusive_m2: exclusiveM2 ? parseFloat(exclusiveM2) : undefined,
        exclusive_py: exclusiveM2 ? (parseFloat(exclusiveM2)*0.3025).toFixed(1) : undefined,
        supply_m2: supplyM2 ? parseFloat(supplyM2) : undefined,
        current_floor: currentFloor||undefined, total_floor: totalFloor||undefined,
        room_count: isCommercial ? undefined : parseInt(roomCount)||1,
        bath_count: isCommercial ? (subCategory !== "토지" && bathCount !== "" ? parseInt(bathCount) : undefined) : parseInt(bathCount)||1, // 상가는 화장실 수 (선택, 2026-12-10)
        direction: isCommercial ? undefined : direction,

        sido, sigungu, dong, building_name: buildingName||undefined, detail_addr: detailAddr||undefined,
        ...(complexId ? { complex_id: complexId } : {}),
        apt_dong: aptDong||undefined, hosu: hosu||undefined, address_exposure: addressExposure,
        lat: coords?.lat, lng: coords?.lng,
        parking, move_in_date: moveInDate, description: description||undefined,
        client_name: clientName, client_phone: clientPhone,
        commission_type: isRealtor ? undefined : commissionType,
        commission_etc: isRealtor ? undefined : commissionEtc,
        owner_relation: isRealtor ? undefined : ownerRelation,
        options: selectedOptions, themes: selectedThemes, infrastructure,
        realtor_commission: isRealtor ? realtorCommission : undefined,
        exposure_type: isRealtor ? exposureType : undefined,
        landlord_name: isRealtor ? landlordName : undefined,
        landlord_phone: isRealtor ? landlordPhone : undefined,
        landlord_memo: isRealtor ? landlordMemo : undefined,
        metadata: {
          ...existingMetadata,
          land_share_m2: landShareM2 ? parseFloat(landShareM2) : undefined,
          land_share_py: landSharePy ? parseFloat(landSharePy) : undefined,
          main_usage: mainUsage,
          restroom_location: isCommercial && subCategory !== "토지" ? (restroomLoc || null) : null,
          elevator_cnt: elevatorCnt,
          is_illegal: isIllegal,
          building_structure: buildingStructure,
          approval_year: approvalYear ? parseInt(approvalYear) : undefined,
          total_units: propertyType === "아파트·오피스텔" && totalUnits ? parseInt(totalUnits) || undefined : undefined,
          complex_info: propertyType === "아파트·오피스텔" ? (complexInfo || undefined) : undefined,
          jisan_usage: jisanUsage || undefined,
          ceiling_height: ceilingHeight || undefined,
          power_capacity: powerCapacity || undefined,
          has_drive_in: hasDriveIn,
          has_door_to_door: hasDoorToDoor,
          has_freight_elevator: hasFreightElevator,
          free_parking_cnt: freeParkingCnt || undefined,
          zoning: zoning || undefined,
          land_purpose: landPurpose || undefined,
          terrain: terrain || undefined,
          development_potential: developmentPotential || undefined,
          building_coverage: buildingCoverage ? parseFloat(buildingCoverage) : undefined,
          floor_area_ratio: floorAreaRatio ? parseFloat(floorAreaRatio) : undefined,
          current_usage: currentUsage || undefined,
          premium_fee: (tradeType !== "매매" && premiumFee) ? parseFloat(premiumFee) : undefined,
          current_rental_deposit: currentRentalDeposit ? parseFloat(currentRentalDeposit) : undefined,
          current_rental_monthly: currentRentalMonthly ? parseFloat(currentRentalMonthly) : undefined,
          loan_amount: loanAmount ? parseFloat(loanAmount) : undefined,
          loan_rate: loanRate ? parseFloat(loanRate) : undefined,
          road_width: roadWidth ? parseFloat(roadWidth) : undefined,
          road_direction: roadDirection || undefined,
          ground_floors: groundFloors ? parseInt(groundFloors) : undefined,
          underground_floors: undergroundFloors ? parseInt(undergroundFloors) : undefined,
        },
        consent: true, status,
      };

      let result;
      if (editId) {
        const res = await updateVacancy(editId, payload);
        result = { success: res.success, id: editId, error: res.error };
      } else {
        result = await createVacancy(payload);
      }

      if (!result.success) { alert("실패: " + result.error); return; }

      // 사진 업로드 및 순서 동기화 (사용자가 정렬한 순서 그대로 정렬 반영)
      if (result.id) {
        let photoErrors: string[] = [];
        const uploadPromises = photoItems.map(async (item, i) => {
          if (item.type === 'existing' && item.url) {
            return item.url;
          }
          if (item.type === 'new' && item.file) {
            try {
              const path = `${result.id}/${i}_${Date.now()}.webp`;
              const formData = new FormData();
              formData.append('file', item.file);
              formData.append('path', path);
              const up = await uploadVacancyPhoto(formData);
              if (up.success && up.url) {
                return up.url;
              } else {
                photoErrors.push(`업로드: ${up.error}`);
              }
            } catch (e: any) {
              photoErrors.push(`오류: ${e.message}`);
            }
          }
          return null;
        });
        const finalUrls = (await Promise.all(uploadPromises)).filter(Boolean) as string[];
        if (photoErrors.length > 0) {
          alert(`사진 저장 오류:\n${photoErrors.join('\n')}`);
        }
        await syncVacancyPhotos(result.id, finalUrls);
      }

      draft.clear();
      alert(status === "DRAFT" ? "임시저장 완료!" : editId ? "수정 완료!" : "등록 완료! 광고가 바로 시작됩니다.");
      // 목록으로 이동하는 동안에도 로딩 화면을 유지해 재클릭을 막는다
      navigating = true;
      router.replace("/m/admin/vacancy");
    } catch (err: any) { alert("오류: " + err.message); } finally {
      if (!navigating) {
        submittingRef.current = false;
        setSubmitting(false);
      }
    }
  };

  const inputStyle: React.CSSProperties = { 
    width:"100%", 
    height:44, 
    padding:"0 14px", 
    border:"1px solid #e2e8f0", 
    borderRadius:10, 
    fontSize:14, 
    outline:"none", 
    background:"#fff", 
    color:"#1f2937", 
    boxShadow:"0 1px 2px rgba(0,0,0,0.02)",
    transition:"all 0.2s" 
  };
  const labelStyle: React.CSSProperties = { 
    fontSize:13, 
    fontWeight:700, 
    color:"#4b5563", 
    marginBottom:6, 
    display:"block",
    letterSpacing:"-0.01em" 
  };
  const SBtn = ({label,sel,onClick}:{label:string;sel:boolean;onClick:()=>void}) => (
    <button 
      type="button" 
      onClick={onClick} 
      style={{ 
        flex:1, 
        minHeight:42, 
        padding:"8px 4px", 
        border: sel ? "1px solid #1a73e8" : "1px solid #e5e7eb", 
        borderRadius:10, 
        background: sel ? "#1a73e8" : "#fff", 
        color: sel ? "#fff" : "#4b5563", 
        fontSize:13, 
        fontWeight: sel ? 800 : 600, 
        cursor:"pointer", 
        wordBreak:"keep-all", 
        lineHeight:1.3, 
        textAlign:"center",
        boxShadow: sel ? "0 2px 6px rgba(26,115,232,0.15)" : "none",
        transition: "all 0.15s ease" 
      }}
    >
      {label}
    </button>
  );

  // ── 작성 중 자동 보관 (다른 화면으로 가거나 새로고침해도 되살릴 수 있게) ──
  const draftFields: Record<string, [any, (v: any) => void]> = {
    currentStep: [currentStep, setCurrentStep],
    mainUsage: [mainUsage, setMainUsage],
    elevatorCnt: [elevatorCnt, setElevatorCnt],
    isIllegal: [isIllegal, setIsIllegal],
    buildingStructure: [buildingStructure, setBuildingStructure],
    propertyType: [propertyType, setPropertyTypeRaw],
    subCategory: [subCategory, setSubCategory],
    tradeType: [tradeType, setTradeType],
    deposit: [deposit, setDeposit],
    monthly: [monthly, setMonthly],
    maintenance: [maintenance, setMaintenance],
    exclusiveM2: [exclusiveM2, setExclusiveM2],
    exclusivePy: [exclusivePy, setExclusivePy],
    supplyM2: [supplyM2, setSupplyM2],
    supplyPy: [supplyPy, setSupplyPy],
    landShareM2: [landShareM2, setLandShareM2],
    landSharePy: [landSharePy, setLandSharePy],
    zoning: [zoning, setZoning],
    landPurpose: [landPurpose, setLandPurpose],
    terrain: [terrain, setTerrain],
    developmentPotential: [developmentPotential, setDevelopmentPotential],
    areaUnit: [areaUnit, setAreaUnit],
    currentFloor: [currentFloor, setCurrentFloor],
    totalFloor: [totalFloor, setTotalFloor],
    roomCount: [roomCount, setRoomCount],
    bathCount: [bathCount, setBathCount],
    direction: [direction, setDirection],
    approvalYear: [approvalYear, setApprovalYear],
    sido: [sido, setSido],
    sigungu: [sigungu, setSigungu],
    dong: [dong, setDong],
    addressSearchCompleted: [addressSearchCompleted, setAddressSearchCompleted],
    buildingName: [buildingName, setBuildingName],
    detailAddr: [detailAddr, setDetailAddr],
    aptDong: [aptDong, setAptDong],
    hosu: [hosu, setHosu],
    addressExposure: [addressExposure, setAddressExposure],
    sigunguCd: [sigunguCd, setSigunguCd],
    bjdongCd: [bjdongCd, setBjdongCd],
    platGbCd: [platGbCd, setPlatGbCd],
    bun: [bun, setBun],
    ji: [ji, setJi],
    parking: [parking, setParking],
    moveInDate: [moveInDate, setMoveInDate],
    buildingCoverage: [buildingCoverage, setBuildingCoverage],
    floorAreaRatio: [floorAreaRatio, setFloorAreaRatio],
    currentUsage: [currentUsage, setCurrentUsage],
    currentRentalDeposit: [currentRentalDeposit, setCurrentRentalDeposit],
    currentRentalMonthly: [currentRentalMonthly, setCurrentRentalMonthly],
    loanAmount: [loanAmount, setLoanAmount],
    loanRate: [loanRate, setLoanRate],
    premiumFee: [premiumFee, setPremiumFee],
    roadWidth: [roadWidth, setRoadWidth],
    roadDirection: [roadDirection, setRoadDirection],
    groundFloors: [groundFloors, setGroundFloors],
    undergroundFloors: [undergroundFloors, setUndergroundFloors],
    jisanUsage: [jisanUsage, setJisanUsage],
    ceilingHeight: [ceilingHeight, setCeilingHeight],
    powerCapacity: [powerCapacity, setPowerCapacity],
    hasDriveIn: [hasDriveIn, setHasDriveIn],
    hasDoorToDoor: [hasDoorToDoor, setHasDoorToDoor],
    hasFreightElevator: [hasFreightElevator, setHasFreightElevator],
    freeParkingCnt: [freeParkingCnt, setFreeParkingCnt],
    description: [description, setDescription],
    aiTone: [aiTone, setAiTone],
    clientName: [clientName, setClientName],
    clientPhone: [clientPhone, setClientPhone],
    commissionType: [commissionType, setCommissionType],
    commissionEtc: [commissionEtc, setCommissionEtc],
    ownerRelation: [ownerRelation, setOwnerRelation],
    coords: [coords, setCoords],
    selectedOptions: [selectedOptions, setSelectedOptions],
    selectedThemes: [selectedThemes, setSelectedThemes],
    infrastructure: [infrastructure, setInfrastructure],
    realtorCommission: [realtorCommission, setRealtorCommission],
    exposureType: [exposureType, setExposureType],
    landlordName: [landlordName, setLandlordName],
    landlordPhone: [landlordPhone, setLandlordPhone],
    landlordMemo: [landlordMemo, setLandlordMemo],
  };
  const draftSnapshot: Record<string, any> = {};
  for (const k of Object.keys(draftFields)) draftSnapshot[k] = draftFields[k][0];
  // 새 사진은 브라우저에 보관할 수 없어, 이미 올라가 있는 사진 주소만 보관한다
  draftSnapshot.savedPhotoUrls = photoItems.filter(p => p.type === 'existing' && p.url).map(p => p.url);
  const draftKey = authChecked && memberId ? `gongsil-vacancy-draft:m:${memberId}:${editId || "new"}` : null;
  const draft = useFormDraft(draftKey, draftSnapshot);
  const restoreDraft = () => {
    const data = draft.takePending();
    if (!data) return;
    skipExposureDefaultRef.current = true;
    window.setTimeout(() => { skipExposureDefaultRef.current = false; }, 0);
    for (const k of Object.keys(draftFields)) {
      if (k in data) draftFields[k][1](data[k]);
    }
    if (Array.isArray(data.savedPhotoUrls) && data.savedPhotoUrls.length > 0) {
      setPhotoItems(data.savedPhotoUrls.map((url: string, idx: number) => ({ id: `draft_${idx}_${url}`, type: 'existing' as const, url, previewUrl: url })));
    }
  };

  if (!authChecked || loadingEdit) return (
    <div style={{ display:"flex", height:"100dvh", alignItems:"center", justifyContent:"center", background:"#f4f5f7" }}>
      <div style={{ textAlign:"center", color:"#9ca3af" }}>
        <div style={{ fontSize:36, marginBottom:12 }}>{loadingEdit?"📋":"🔐"}</div>
        <div style={{ fontSize:14, fontWeight:600 }}>{loadingEdit?"공실광고 정보 불러오는 중...":"권한 확인 중..."}</div>
      </div>
    </div>
  );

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

        if (p) setMainUsage(p);
        if (ledger.strctCdNm) setBuildingStructure(ledger.strctCdNm);
        const elvt = (Number(ledger.rideUseElvtCnt) || 0) + (Number(ledger.emgenUseElvtCnt) || 0);
        if (elvt > 0) setElevatorCnt(elvt.toString());
        
        const addInfo = [];
        if (addInfo.length > 0) {
          setDescription(prev => (prev ? prev + "\n" : "") + "[건축물대장 추가 정보]\n" + addInfo.join("\n"));
        }
        
        alert(
          "✨ AI 건축물대장 분석 완료!\n" +
          "층수, 주용도, 승강기 정보 등이 자동 입력되었습니다.\n\n" +
          "⚠️ 주의사항:\n" +
          "불러온 데이터는 공공장부 기준이므로 실제 현황과 다를 수 있습니다.\n" +
          "반드시 자동 입력된 내용이 정확한지 다시 한번 확인해 주세요!\n" +
          "(※ 면적은 연동되지 않으므로 수기로 직접 입력해 주세요)"
        );
      }
    } catch (err) {
      console.error(err);
      alert("건축물대장 조회 중 오류가 발생했습니다.");
    } finally {
      setFetchingLedger(false);
    }
  };

  const handleNextStep = () => {
    if (currentStep === 2) {
      if (hasRequiredRule) {
        const reqMissing = getRequiredMissing();
        if (reqMissing.length) {
          alert(`${propertyType} 필수 입력 항목을 채워주세요.\n\n- ${reqMissing.map(m => m.label).join("\n- ")}`);
          const el = document.getElementById(reqMissing[0].id);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus();
          return;
        }
      } else {
        if (!deposit) {
          const el = document.getElementById("input-deposit");
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus();
          return;
        }
        if ((tradeType === "월세" || tradeType === "단기") && !monthly) {
          const el = document.getElementById("input-monthly");
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus();
          return;
        }
        if (!exclusiveM2 && !exclusivePy) {
          const el = areaUnit === "m2" ? document.getElementById("input-exclusiveM2") : document.getElementById("input-exclusivePy");
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus();
          return;
        }
      }
    }
    
    if (currentStep === 1) {
      if (!sido) {
        const el = document.getElementById("input-sido");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
        return;
      }
      if (!sigungu) {
        const el = document.getElementById("input-sigungu");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
        return;
      }
      if (!dong) {
        const el = document.getElementById("input-dong");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
        return;
      }
      if (!detailAddr) {
        const el = document.getElementById("input-detailAddr");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
        return;
      }
    }
    
    setCurrentStep(s => s + 1);
    window.scrollTo(0, 0);
  };

  const StepIndicator = () => (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", padding:"16px 24px 8px", gap:0 }}>
      {STEP_LABELS.map((label, i) => {
        const step = i + 1;
        const isActive = currentStep === step;
        const isDone = currentStep > step;
        return (
          <React.Fragment key={step}>
            {i > 0 && <div style={{ width:28, height:2, background: isDone ? "#10b981" : "#e5e7eb", flexShrink:0 }} />}
            <div onClick={() => { if (isDone || isActive) { setCurrentStep(step); window.scrollTo(0, 0); } }} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:4, cursor: isDone || isActive ? "pointer" : "default", minWidth: 52 }}>
              <div style={{ width:28, height:28, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:800, color: isActive ? "#fff" : isDone ? "#fff" : "#9ca3af", background: isActive ? "#1a73e8" : isDone ? "#10b981" : "#e5e7eb", transition:"all 0.2s" }}>
                {isDone ? "✓" : step}
              </div>
              <span style={{ fontSize:11, fontWeight: isActive ? 800 : 500, color: isActive ? "#1a73e8" : isDone ? "#10b981" : "#9ca3af", whiteSpace:"nowrap" }}>{label}</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );

  const BottomNav = () => (
    <div style={{ position:"fixed", bottom:0, left:0, right:0, zIndex:50, background:"#fff", borderTop:"1px solid #e5e7eb", padding:"10px 16px", paddingBottom:"max(10px, env(safe-area-inset-bottom))", display:"flex", gap:8, alignItems:"center", transform: isKeyboardOpen ? 'translateY(100%)' : 'translateY(0)', transition: 'transform 0.2s ease' }}>
      <button type="button" disabled={submitting} onClick={()=>handleSubmit("DRAFT")}
        style={{ height:46, padding:"0 14px", background:"#f9fafb", color:"#6b7280", border:"1px solid #d1d5db", borderRadius:10, fontSize:13, fontWeight:700, cursor:"pointer", flexShrink:0 }}>
        💾 임시저장
      </button>
      <div style={{ flex:1 }} />
      
      {currentStep > 1 && (
        <button type="button" onClick={()=>{ setCurrentStep(s=>s-1); window.scrollTo(0,0); }}
          style={{ height:46, padding:"0 20px", background:"#fff", color:"#374151", border:"1px solid #d1d5db", borderRadius:10, fontSize:14, fontWeight:700, cursor:"pointer" }}>
          ← 이전
        </button>
      )}

      {currentStep < TOTAL_STEPS ? (
        <button type="button" onClick={handleNextStep}
          style={{ height:46, padding:"0 24px", background:"#1a73e8", color:"#fff", border:"none", borderRadius:10, fontSize:14, fontWeight:800, cursor:"pointer", boxShadow:"0 4px 12px rgba(26,115,232,0.25)" }}>
          다음 →
        </button>
      ) : (
        <button type="button" disabled={submitting} onClick={()=>handleSubmit("ACTIVE")}
          style={{ height:46, padding:"0 24px", background: submitting?"#9ca3af":"linear-gradient(135deg,#10b981,#059669)", color:"#fff", border:"none", borderRadius:10, fontSize:14, fontWeight:800, cursor: submitting?"not-allowed":"pointer", boxShadow:"0 2px 8px rgba(16,185,129,0.3)" }}>
          {submitting ? "처리중..." : editId ? "✅ 수정완료" : "✅ 광고등록"}
        </button>
      )}
    </div>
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
        <div style={{ display: "flex", gap: 6, flex: 1 }}>
          <input
            type="text"
            placeholder={placeholder}
            value={value === " " ? "" : value}
            onChange={(e) => setValue(e.target.value || " ")}
            style={{ flex: 1, height: 46, borderRadius: 8, border: "1px solid #d1d5db", padding: "0 14px", fontSize: 14, background: "#fff" }}
            autoFocus
          />
          <button
            type="button"
            onClick={() => setValue("")}
            style={{ padding: "0 12px", border: "1px solid #d1d5db", borderRadius: 8, background: "#f8fafc", color: "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}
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
        style={{ flex: 1, height: 46, borderRadius: 8, border: "1px solid #d1d5db", padding: "0 14px", fontSize: 14, background: "#fff" }}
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

  return (
    <div style={{ minHeight:"100dvh", background:"#f4f5f7", fontFamily:"'Pretendard Variable', -apple-system, sans-serif" }} onChangeCapture={draft.markDirty} onClickCapture={draft.markDirty}>
      {/* 헤더 */}
      <div style={{ position:"fixed", top:0, left:0, right:0, zIndex:50, background:"#fff", borderBottom:"1px solid #e5e7eb", padding:"0 16px", height:56, display:"flex", alignItems:"center", gap:12 }}>
        <button onClick={() => { if (currentStep > 1) { setCurrentStep(s=>s-1); } else { router.replace("/m/admin/vacancy"); }}} style={{ background:"none", border:"none", cursor:"pointer", padding:4, display:"flex" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M15 18L9 12L15 6" stroke="#333" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
        <h1 style={{ fontSize:18, fontWeight:800, color:"#111", margin:0, flex:1 }}>{editId ? "공실수정" : "공실등록"} <span style={{fontSize:13, color:"#6b7280", fontWeight:600}}>({currentStep}/{TOTAL_STEPS})</span></h1>
      </div>
      <div style={{ height:56 }} />

      <StepIndicator />
      {/* ── 작성 중이던 내용 되살리기 ── */}
      {draft.pendingSavedAt && (
        <div style={{ margin:"8px 16px 0", padding:"12px 14px", borderRadius:12, background:"#eff6ff", border:"1px solid #bfdbfe" }}>
          <div style={{ fontSize:14, color:"#1e3a8a", lineHeight:1.5, marginBottom:10 }}>
            📝 <strong>작성 중이던 내용이 있습니다.</strong> ({formatDraftAge(draft.pendingSavedAt)} 자동 보관)
            <div style={{ fontSize:12, opacity:0.85 }}>새로 고른 사진은 보관되지 않아 다시 올려 주셔야 해요.</div>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <button type="button" onClick={restoreDraft} style={{ flex:2, height:40, borderRadius:8, border:"none", background:"#2563eb", color:"#fff", fontSize:14, fontWeight:700, cursor:"pointer" }}>불러오기</button>
            <button type="button" onClick={() => { if (confirm("보관된 내용을 지울까요?")) draft.discardPending(); }} style={{ flex:1, height:40, borderRadius:8, border:"1px solid #cbd5e1", background:"#fff", color:"#6b7280", fontSize:13, fontWeight:600, cursor:"pointer" }}>지우기</button>
          </div>
        </div>
      )}
      <div style={{ padding:"8px 16px 100px" }}>
        {/* ═══ STEP 1: 분류/주소 ═══ */}
        {currentStep === 1 && (<>
        {/* 1. 공실광고분류 */}
        <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
          <div style={{ fontSize:16, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>공실광고분류</div>
          <label style={labelStyle}>대분류 <span style={{color:"#ef4444"}}>*</span></label>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6, marginBottom:12 }}>
            {Object.keys(SUB_CATEGORIES).map(t => <SBtn key={t} label={t} sel={propertyType===t} onClick={() => { 
              setPropertyType(t); 
              const defaultSub = SUB_CATEGORIES[t][0] || "";
              setSubCategory(defaultSub); 
              if (defaultSub === "원룸" || defaultSub === "1.5룸") setRoomCount("1");
              if (defaultSub === "투룸") setRoomCount("2");
            }} />)}
          </div>
          <label style={labelStyle}>소분류</label>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:6 }}>
            {(SUB_CATEGORIES[propertyType]||[]).map(s => <SBtn key={s} label={s === "빌라/연립" ? "빌라/연립(다세대)" /* 글자만, 저장 값은 그대로 (2026-11-17) */ : s} sel={subCategory===s} onClick={() => {
              setSubCategory(s);
              if (s === "원룸" || s === "1.5룸") setRoomCount("1");
              if (s === "투룸") setRoomCount("2");
            }} />)}
          </div>
        </div>

        {/* 4. 주소 */}
        <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
          <div style={{ fontSize:16, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>위치/주소</div>
          <button type="button" onClick={handlePostcodeSearch} style={{ width:"100%", height:46, background:"linear-gradient(135deg,#10b981,#059669)", color:"#fff", border:"none", borderRadius:10, fontSize:15, fontWeight:800, cursor:"pointer", marginBottom: addressSearchCompleted ? 14 : 10, display:"flex", alignItems:"center", justifyContent:"center", gap:8, boxShadow:"0 2px 8px rgba(16,185,129,0.2)" }}>
            🔍 주소 먼저 검색
          </button>
          {!addressSearchCompleted && (
            <div style={{ marginBottom:14, padding:"12px 14px", background:"#ecfdf5", border:"1px solid #a7f3d0", borderRadius:8, color:"#047857", fontSize:13, fontWeight:700, lineHeight:1.5 }}>
              1단계: <strong>주소 먼저 검색</strong> 버튼을 눌러 주소를 선택해주세요. 선택하면 시/도와 상세 주소가 자동으로 입력됩니다.
            </div>
          )}
          <div style={{ display:"flex", gap:8, marginBottom:10 }}>
            <div style={{flex:1}}><label style={labelStyle}>시/도 <span style={{color:"#ef4444"}}>*</span></label><input id="input-sido" type="text" value={sido} onChange={e=>setSido(e.target.value)} disabled={!addressSearchCompleted} placeholder="주소검색 후 자동입력" style={{...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed"}}/></div>
            <div style={{flex:1}}><label style={labelStyle}>시/군/구</label><input id="input-sigungu" type="text" value={sigungu} onChange={e=>setSigungu(e.target.value)} disabled={!addressSearchCompleted} placeholder="주소검색 후 자동입력" style={{...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed"}}/></div>
          </div>
          <div style={{ display:"flex", gap:8, marginBottom:10 }}>
            <div style={{flex:1}}><label style={labelStyle}>동/읍/면 <span style={{color:"#ef4444"}}>*</span></label><input id="input-dong" type="text" value={dong} onChange={e=>setDong(e.target.value)} disabled={!addressSearchCompleted} placeholder="주소검색 후 자동입력" style={{...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed"}}/></div>
            <div style={{flex:1}}><label style={labelStyle}>상세주소 {!isFieldExposed("detailAddr") && isRealtor && <PrivateTag/>}</label><input id="input-detailAddr" type="text" value={detailAddr} onChange={e=>setDetailAddr(e.target.value)} disabled={!addressSearchCompleted} placeholder="주소검색 후 상세주소 입력" style={{...inputStyle, background: addressSearchCompleted ? inputStyle.background : "#f3f4f6", cursor: addressSearchCompleted ? "text" : "not-allowed"}}/></div>
          </div>
          <label style={labelStyle}>{propertyType === "아파트·오피스텔" ? "단지명" : "건물명"} {!isFieldExposed("buildingName") && isRealtor && <PrivateTag/>}</label>
          <input type="text" value={buildingName} onChange={e=>setBuildingName(e.target.value)} placeholder={propertyType === "아파트·오피스텔" ? "단지명" : "건물명"} style={{...inputStyle, marginBottom:10}}/>

          {/* 동/호수 (아파트 또는 지식산업센터인 경우) */}
          {(propertyType === "아파트·오피스텔" || subCategory === "지식산업센터") ? (
            <div style={{ display:"flex", gap:8, marginBottom:10 }}>
              <div style={{flex:1}}><label style={labelStyle}>동 {!isFieldExposed("aptDong") && isRealtor && <PrivateTag/>}</label><input type="text" value={aptDong} onChange={e=>setAptDong(e.target.value)} placeholder="예: 101동, A동" style={inputStyle}/></div>
              <div style={{flex:1}}><label style={labelStyle}>호수 {!isFieldExposed("hosu") && isRealtor && <PrivateTag/>}</label><input type="text" value={hosu} onChange={e=>setHosu(e.target.value)} placeholder="405호" style={inputStyle}/></div>
            </div>
          ) : (
            <div style={{ marginBottom:10 }}>
              <label style={labelStyle}>호수 {!isFieldExposed("hosu") && isRealtor && <PrivateTag/>}</label>
              <input type="text" value={hosu} onChange={e=>setHosu(e.target.value)} placeholder="101호" style={inputStyle}/>
            </div>
          )}

          {propertyType === "아파트·오피스텔" && complexNote && (
            <div style={{ marginTop: -4, marginBottom: 10, fontSize: 11.5, color: "#6b7280" }}>ⓘ {complexNote}</div>
          )}

          {propertyType === "아파트·오피스텔" && (
            <div style={{ marginTop: -2, marginBottom: 12 }}>
              <button type="button" onClick={() => setComplexOpen(!complexOpen)} style={{ border: 0, background: "none", padding: 0, cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#6b7280" }}>
                {complexOpen ? "▾" : "▸"} 단지 정보 <span style={{ fontWeight: 500 }}>{complexInfo?.checked ? "· ✓ 확인함 (눌러서 다시 보기)" : "(자동으로 채움 · 눌러서 확인·수정)"}</span>
              </button>
              {complexOpen && (
                <div style={{ marginTop: 10, background: "#f9fafb", padding: 12, borderRadius: 10, border: "1px solid #e5e7eb" }}>
                  {([["@units", "총 세대수", ""], ["@year", "준공연도", ""], ["builder", "시공사", "예: GS건설"], ["heating", "난방 방식", "예: 지역난방"], ["dongs", "동 수", "예: 8"], ["topFloor", "최고층", "예: 29"], ["hall", "복도 유형", "예: 계단식"], ["parking", "총 주차대수", "예: 506"], ["subway", "가까운 역", "예: 7호선 반포역"], ["subwayTime", "역까지", "예: 5분이내"], ["sizeMix", "평형 구성", ""], ["school", "학교", "예: 원촌초, 원촌중"]] as [string, string, string][]).map((c) => (
                    <div key={c[0]} style={{ marginBottom: 10 }}>
                      <label style={labelStyle}>{c[1]}</label>
                      <input type="text" placeholder="자료 없음 · 직접 입력" value={cxVal(c[0])} onChange={(e) => cxSet(c[0], e.target.value)} style={inputStyle} />
                    </div>
                  ))}
                  <div style={{ fontSize: 11.5, color: "#6b7280", marginBottom: 10 }}>건축물대장·공동주택관리정보 기준이라 실제와 다를 수 있어요. 비워 둔 칸은 공실열람에 나오지 않아요.</div>
                  <button type="button" onClick={() => { setComplexOpen(false); setCx("checked", true); }} style={{ width: "100%", padding: "11px 0", borderRadius: 10, border: 0, background: "#1a3a6b", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>확인</button>
                </div>
              )}
            </div>
          )}

          {/* 주소 공개 설정 */}
          {isRealtor && (
            <div style={{ background:"#f9fafb", padding:12, borderRadius:10, border:"1px solid #e5e7eb", marginBottom:12 }}>
              <div style={{ fontSize:13, fontWeight:700, color:"#374151", marginBottom:8 }}>🔒 주소 노출 범위</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {propertyType === "아파트·오피스텔" || (propertyType === "상가·사무실·건물·공장·토지" && subCategory === "지식산업센터") ? (
                  <>
                    {["동/호수공개","동수공개","비공개"].map(opt => (
                      <label key={opt} style={{ display:"flex", alignItems:"center", gap:4, fontSize:13, cursor:"pointer", padding:"6px 10px", borderRadius:8, background: addressExposure===opt?"#eff6ff":"#fff", border: addressExposure===opt?"1px solid #1a73e8":"1px solid #d1d5db" }}>
                        <input type="radio" name="addrExp" checked={addressExposure===opt} onChange={()=>setAddressExposure(opt)} style={{accentColor:"#1a73e8"}}/>
                        {opt === "비공개" ? "동호수비공개" : opt}
                      </label>
                    ))}
                  </>
                ) : (
                  <>
                    {["번지공개","본번지만공개","기본주소만공개"].map(opt => (
                      <label key={opt} style={{ display:"flex", alignItems:"center", gap:4, fontSize:13, cursor:"pointer", padding:"6px 10px", borderRadius:8, background: addressExposure===opt?"#eff6ff":"#fff", border: addressExposure===opt?"1px solid #1a73e8":"1px solid #d1d5db" }}>
                        <input type="radio" name="addrExp" checked={addressExposure===opt} onChange={()=>setAddressExposure(opt)} style={{accentColor:"#1a73e8"}}/>
                        {opt}
                      </label>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          <button type="button" onClick={handleGeocode} style={{ width:"100%", height:40, background:"#374151", color:"#fff", border:"none", borderRadius:8, fontSize:13, fontWeight:700, cursor:"pointer" }}>
            📍 좌표 자동설정
          </button>
          {coords && <div style={{ marginTop:6, fontSize:12, color:"#10b981", fontWeight:600 }}>✓ 좌표: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</div>}

          {/* 주변환경 (좌표 기반 자동생성) */}
          <div style={{ marginTop:12 }}>
            <label style={labelStyle}>🏙️ 주변환경 (좌표 기반 자동생성)</label>
            <div style={{ background:"#f9fafb", border:"1px solid #e5e7eb", borderRadius:8, padding:12, fontSize:13, color:"#6b7280" }}>
              {coords || Object.keys(infrastructure).some((category) => !category.startsWith("_")) ? (
                getInfrastructureEntries(infrastructure).map(([category, items]) => (
                  <div key={category} style={{ display:"flex", alignItems:"flex-start", gap:8, marginBottom:10 }}>
                    <strong style={{ color:"#374151", width:64, flexShrink:0, paddingTop:5 }}>{category}</strong>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:6, flex:1 }}>
                      {items.map((place, index) => (
                        <span key={`${place}-${index}`} style={{ display:"inline-flex", alignItems:"center", gap:3, padding:"3px 7px 3px 9px", background:"#fff", border:"1px solid #e5e7eb", borderRadius:14, color:"#4b5563" }}>
                          {place}
                          <button type="button" onClick={() => handleRemoveInfra(category, index)} aria-label={`${place} 삭제`} style={{ border:0, background:"transparent", color:"#ef4444", padding:"0 2px", cursor:"pointer", fontSize:13 }}>✕</button>
                        </span>
                      ))}
                      <div style={{ display:"flex", gap:4, flex:"1 1 170px", minWidth:0 }}>
                        <input
                          type="text"
                          value={addInfraInput[category] || ""}
                          onChange={(event) => setAddInfraInput((prev) => ({ ...prev, [category]: event.target.value }))}
                          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); handleAddInfra(category); } }}
                          placeholder="직접 추가"
                          style={{ minWidth:0, flex:1, height:28, padding:"0 8px", border:"1px dashed #d1d5db", borderRadius:14, background:"#fff", color:"#374151", fontSize:12 }}
                        />
                        <button type="button" onClick={() => handleAddInfra(category)} style={{ height:28, padding:"0 9px", border:"1px solid #d1d5db", borderRadius:14, background:"#fff", color:"#374151", fontSize:12, fontWeight:700, cursor:"pointer" }}>추가</button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                "위 '좌표 자동설정' 버튼을 누르면 주변 인프라가 자동 검색됩니다."
              )}
            </div>
          </div>
        </div>
        </>)}

        {/* ═══ STEP 2: 가격/면적 ═══ */}
        {currentStep === 2 && (<>







        {/* 2. 거래 및 상세 정보 */}
        <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
          <div style={{ fontSize:16, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>거래 및 상세 정보</div>
          <label style={labelStyle}>거래유형 <span style={{color:"#ef4444"}}>*</span></label>
          <div style={{ display:"flex", gap:8, marginBottom:14 }}>
            {["매매","전세","월세","단기"]
              .filter(t => !(propertyType === "원룸·투룸(풀옵션)" && t === "매매"))
              .filter(t => !(subCategory === "다세대(통매매)" && t !== "매매")) /* 다세대(통매매)는 매매만 */
              .map(t => <SBtn key={t} label={t} sel={tradeType===t} onClick={() => setTradeType(t)} />)}
          </div>

          <label style={labelStyle}>{tradeType==="매매"?"매매가":"보증금"} {priceReq} {deposit && <span style={{color:"#1a73e8", fontWeight:600}}>{formatKorean(deposit)}</span>}</label>
          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:6 }}>
            <input id="input-deposit" type="number" value={deposit} onChange={e=>setDeposit(e.target.value)} placeholder="만원 단위" style={inputStyle} />
            <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>만원</span>
          </div>
          <div style={{ display:"flex", gap:4, flexWrap:"wrap", marginBottom:10 }}>
            {[{l:"+50억",v:500000},{l:"+5억",v:50000},{l:"+1억",v:10000},{l:"+5000만",v:5000},{l:"+1000만",v:1000},{l:"+500만",v:500},{l:"+100만",v:100},{l:"+50만",v:50},{l:"+10만",v:10}].map(b=><button key={b.l} type="button" onClick={()=>setDeposit(String((parseInt(deposit||"0")||0)+b.v))} style={{padding:"4px 8px",fontSize:11,background:"#f1f3f5",border:"1px solid #e5e7eb",borderRadius:6,cursor:"pointer",color:"#6b7280",fontWeight:600}}>{b.l}</button>)}
            <button type="button" onClick={()=>setDeposit("")} style={{padding:"4px 8px",fontSize:11,background:"#fef2f2",border:"1px solid #fca5a5",borderRadius:6,cursor:"pointer",color:"#ef4444",fontWeight:600}}>초기화</button>
          </div>

          {(tradeType==="월세"||tradeType==="단기") && (
            <>
              <label style={labelStyle}>월세 {priceReq} {monthly && <span style={{color:"#1a73e8",fontWeight:600}}>{formatKorean(monthly)}</span>}</label>
              <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:6 }}>
                <input id="input-monthly" type="number" value={monthly} onChange={e=>setMonthly(e.target.value)} placeholder="만원 단위" style={inputStyle} />
                <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>만원</span>
              </div>
              <div style={{ display:"flex", gap:4, flexWrap:"wrap", marginBottom:10 }}>
                {[{l:"+500만",v:500},{l:"+100만",v:100},{l:"+50만",v:50},{l:"+10만",v:10},{l:"+5만",v:5},{l:"+1만",v:1}].map(b=><button key={b.l} type="button" onClick={()=>setMonthly(String((parseInt(monthly||"0")||0)+b.v))} style={{padding:"4px 8px",fontSize:11,background:"#f1f3f5",border:"1px solid #e5e7eb",borderRadius:6,cursor:"pointer",color:"#6b7280",fontWeight:600}}>{b.l}</button>)}
                <button type="button" onClick={()=>setMonthly("")} style={{padding:"4px 8px",fontSize:11,background:"#fef2f2",border:"1px solid #fca5a5",borderRadius:6,cursor:"pointer",color:"#ef4444",fontWeight:600}}>초기화</button>
              </div>
            </>
          )}

          <label style={labelStyle}>관리비 {maintenance && <span style={{color:"#1a73e8", fontWeight:600}}>{formatKorean(maintenance)}</span>}</label>
          <div style={{ display:"flex", alignItems:"center", gap:6 }}>
            <input type="number" value={maintenance} onChange={e=>setMaintenance(e.target.value)} placeholder="만원 단위" style={inputStyle} />
            <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>만원</span>
          </div>

          {/* 면적·층수 */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14, marginTop:16, borderTop:"1px dashed #e5e7eb", paddingTop:16 }}>
            <div style={{ fontSize:14, fontWeight:800, color:"#111" }}>면적·층수</div>
            <div style={{ display:"flex", borderRadius:8, overflow:"hidden", border:"1px solid #e5e7eb" }}>
              <button type="button" onClick={()=>setAreaUnit("py")} style={{ padding:"6px 14px", fontSize:12, fontWeight:800, border:"none", cursor:"pointer", background: areaUnit==="py"?"#1a73e8":"#fff", color: areaUnit==="py"?"#fff":"#6b7280" }}>평</button>
              <button type="button" onClick={()=>setAreaUnit("m2")} style={{ padding:"6px 14px", fontSize:12, fontWeight:800, border:"none", cursor:"pointer", background: areaUnit==="m2"?"#1a73e8":"#fff", color: areaUnit==="m2"?"#fff":"#6b7280" }}>m²</button>
            </div>
          </div>
          {subCategory !== "토지" && !(tradeType === "매매" && ((propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory)))) && (
          <>
          <div style={{ display:"flex", gap:10, marginBottom:4 }}>
            <div style={{flex:1}}>
              <label style={labelStyle}>공급면적({areaUnit==="m2"?"m²":"평"}) {areaReq}</label>
              {areaUnit==="m2" ? (
                <input id="input-supplyM2" type="number" value={supplyM2} onChange={e=>handleM2Change(e.target.value, setSupplyM2, setSupplyPy)} placeholder="84" style={inputStyle}/>
              ) : (
                <input id="input-supplyPy" type="number" value={supplyPy} onChange={e=>handlePyChange(e.target.value, setSupplyPy, setSupplyM2)} placeholder="25.4" style={inputStyle}/>
              )}
            </div>
            <div style={{flex:1}}>
              <label style={labelStyle}>전용면적({areaUnit==="m2"?"m²":"평"}) {areaReq}</label>
              {areaUnit==="m2" ? (
                <input id="input-exclusiveM2" type="number" value={exclusiveM2} onChange={e=>handleM2Change(e.target.value, setExclusiveM2, setExclusivePy)} placeholder="59" style={inputStyle}/>
              ) : (
                <input id="input-exclusivePy" type="number" value={exclusivePy} onChange={e=>handlePyChange(e.target.value, setExclusivePy, setExclusiveM2)} placeholder="17.8" style={inputStyle}/>
              )}
            </div>
          </div>
          <div style={{ display:"flex", gap:10, marginBottom:10, fontSize:12, color:"#1a73e8", fontWeight:600, padding:"0 2px" }}>
            <div style={{flex:1}}>{supplyM2 ? (areaUnit==="m2" ? `≈ ${(parseFloat(supplyM2)*0.3025).toFixed(1)}평` : `≈ ${parseFloat(supplyM2).toFixed(1)}m²`) : ""}</div>
            <div style={{flex:1}}>{exclusiveM2 ? (areaUnit==="m2" ? `≈ ${(parseFloat(exclusiveM2)*0.3025).toFixed(1)}평` : `≈ ${parseFloat(exclusiveM2).toFixed(1)}m²`) : ""}</div>
          </div>
          </>
          )}
          {(propertyType === "빌라·주택" || propertyType === "상가·사무실·건물·공장·토지") && (tradeType === "매매" || subCategory === "토지") && subCategory !== "지식산업센터" && (
            <>
              <div style={{ display:"flex", gap:10, marginBottom:4 }}>
                <div style={{flex:1}}>
                  <label style={labelStyle}>대지면적 ({areaUnit==="m2"?"m²":"평"}) {landReq}</label>
                  {areaUnit==="m2" ? (
                    <input id="input-landShareM2" type="number" value={landShareM2} onChange={e=>handleM2Change(e.target.value, setLandShareM2, setLandSharePy)} placeholder="33" style={inputStyle}/>
                  ) : (
                    <input id="input-landSharePy" type="number" value={landSharePy} onChange={e=>handlePyChange(e.target.value, setLandSharePy, setLandShareM2)} placeholder="10" style={inputStyle}/>
                  )}
                </div>
                <div style={{flex:1}}>
                  {tradeType === "매매" && ((propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory))) ? (
                    <>
                      <label style={labelStyle}>연면적 ({areaUnit==="m2"?"m²":"평"})</label>
                      {areaUnit==="m2" ? (
                        <input type="number" value={supplyM2} onChange={e=>handleM2Change(e.target.value, setSupplyM2, setSupplyPy)} placeholder="84" style={inputStyle}/>
                      ) : (
                        <input type="number" value={supplyPy} onChange={e=>handlePyChange(e.target.value, setSupplyPy, setSupplyM2)} placeholder="25.4" style={inputStyle}/>
                      )}
                    </>
                  ) : (
                    <>
                      <label style={labelStyle}>용도지역</label>
                      <select value={zoning} onChange={e=>setZoning(e.target.value)} style={inputStyle}>
                        <option value="">선택</option>
                        {["1종전용주거", "2종전용주거", "1종일반주거", "2종일반주거", "3종일반주거", "준주거", "중심상업", "일반상업", "근린상업", "유통상업", "보전녹지", "생산녹지", "자연녹지", "보전관리", "생산관리", "계획관리", "농림지역", "자연환경보전"].map(v => (
                          <option key={v} value={v}>{v}</option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              </div>
              <div style={{ display:"flex", gap:10, marginBottom:10, fontSize:12, color:"#1a73e8", fontWeight:600, padding:"0 2px" }}>
                <div style={{flex:1}}>{landShareM2 ? (areaUnit==="m2" ? `≈ ${(parseFloat(landShareM2)*0.3025).toFixed(1)}평` : `≈ ${parseFloat(landShareM2).toFixed(1)}m²`) : ""}</div>
                <div style={{flex:1}}>
                  {tradeType === "매매" && ((propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory))) && supplyM2 ? (
                    areaUnit==="m2" ? `≈ ${(parseFloat(supplyM2)*0.3025).toFixed(1)}평` : `≈ ${parseFloat(supplyM2).toFixed(1)}m²`
                  ) : ""}
                </div>
              </div>
              {tradeType === "매매" && ((propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory)) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory))) && (
                <div style={{ display:"flex", gap:10, marginBottom:10 }}>
                  <div style={{flex:1}}>
                    <label style={labelStyle}>건폐율</label>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      <input type="number" value={buildingCoverage} onChange={e=>setBuildingCoverage(e.target.value)} placeholder="예: 60" style={inputStyle} />
                      <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>%</span>
                    </div>
                  </div>
                  <div style={{flex:1}}>
                    <label style={labelStyle}>용적률</label>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      <input type="number" value={floorAreaRatio} onChange={e=>setFloorAreaRatio(e.target.value)} placeholder="예: 200" style={inputStyle} />
                      <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>%</span>
                    </div>
                  </div>
                  <div style={{flex:1}}>
                    <label style={labelStyle}>용도지역</label>
                    <select value={zoning} onChange={e=>setZoning(e.target.value)} style={inputStyle}>
                      <option value="">선택</option>
                      {["1종전용주거", "2종전용주거", "1종일반주거", "2종일반주거", "3종일반주거", "준주거", "중심상업", "일반상업", "근린상업", "유통상업", "보전녹지", "생산녹지", "자연녹지", "보전관리", "생산관리", "계획관리", "농림지역", "자연환경보전"].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              
              {subCategory === "토지" && (
                <>
                  <div style={{ display:"flex", gap:10, marginBottom:10 }}>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>토지 용도(지목)</label>
                      <select value={landPurpose} onChange={e=>setLandPurpose(e.target.value)} style={inputStyle}>
                        <option value="">선택</option>
                        {["전", "답", "과수원", "목장용지", "임야", "광천지", "염전", "대", "공장용지", "학교용지", "주차장", "주유소용지", "창고용지", "도로", "철도용지", "제방", "하천", "구거", "유지", "양어장", "수도용지", "공원", "체육용지", "유원지", "종교용지", "사적지", "묘지", "잡종지"].map(v => (
                          <option key={v} value={v}>{v}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>도로 폭</label>
                      <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                        <input type="number" placeholder="예: 6" value={roadWidth} onChange={(e) => setRoadWidth(e.target.value)} style={inputStyle} />
                        <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>m</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display:"flex", gap:10, marginBottom:10 }}>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>건폐율</label>
                      <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                        <input type="number" placeholder="예: 60" value={buildingCoverage} onChange={(e) => setBuildingCoverage(e.target.value)} style={inputStyle} />
                        <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>%</span>
                      </div>
                    </div>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>용적률</label>
                      <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                        <input type="number" placeholder="예: 200" value={floorAreaRatio} onChange={(e) => setFloorAreaRatio(e.target.value)} style={inputStyle} />
                        <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>%</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display:"flex", gap:10, marginBottom:10 }}>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>현재이용 (현용도)</label>
                      {renderSelectOrInput(
                        currentUsage,
                        setCurrentUsage,
                        ["나대지", "농경지", "주차장", "과수원", "잡종지", "창고지"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>지형/형상</label>
                      {renderSelectOrInput(
                        terrain,
                        setTerrain,
                        ["평지", "완경사", "급경사", "고지", "저지"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                  </div>

                  <div style={{ display:"flex", gap:10, marginBottom:10 }}>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>개발가능 여부</label>
                      {renderSelectOrInput(
                        developmentPotential,
                        setDevelopmentPotential,
                        ["즉시 가능", "허가 필요", "개발 불가", "협의 필요"].map(v => ({ label: v, value: v })),
                        "직접 입력"
                      )}
                    </div>
                    <div style={{flex:1}}>
                      <label style={labelStyle}>사용 가능일</label>
                      <MoveInPicker value={moveInDate} onChange={setMoveInDate} nowLabel="즉시사용" inputStyle={inputStyle} />
                    </div>
                  </div>
                </>
              )}
            </>
          )}
          {(tradeType === "매매" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)", "빌딩/건물", "공장/창고", "상가건물", "상가/업무"].includes(subCategory || "") || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(subCategory || ""))) ? (
            <>
              <div style={{ display:"flex", gap:10, marginBottom:14 }}>
                <div style={{flex:1}}>
                  <label style={labelStyle}>지상 층수</label>
                  <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <input type="number" placeholder="예: 5" value={groundFloors} onChange={(e) => setGroundFloors(e.target.value)} style={inputStyle} />
                    <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>층</span>
                  </div>
                </div>
                <div style={{flex:1}}>
                  <label style={labelStyle}>지하 층수</label>
                  <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <input type="number" placeholder="예: 1" value={undergroundFloors} onChange={(e) => setUndergroundFloors(e.target.value)} style={inputStyle} />
                    <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>층</span>
                  </div>
                </div>
              </div>
              <div style={{ display:"flex", gap:10, marginBottom:14 }}>
                <div style={{flex:1}}>
                  <label style={labelStyle}>도로 폭</label>
                  <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <input type="number" placeholder="예: 6" value={roadWidth} onChange={(e) => setRoadWidth(e.target.value)} style={inputStyle} />
                    <span style={{ color:"#6b7280", fontSize:13, flexShrink:0 }}>m</span>
                  </div>
                </div>
                <div style={{flex:1}}>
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
            <div style={{ display:"flex", gap:10, marginBottom:14 }}>
              <div style={{flex:1}}>
                <label style={labelStyle}>해당층 <span style={{fontSize:11, color:"#9ca3af", fontWeight:400}}>(직접입력)</span></label>
                <input type="text" inputMode="numeric" value={currentFloor} onChange={e=>setCurrentFloor(e.target.value)} placeholder={propertyType === "상가·사무실·건물·공장·토지" ? "예: 1, B1, 1~2, 1층전체" : (propertyType === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(subCategory) ? "예: 일부, 1, 2, 전체" : "예: 3")} style={{...inputStyle, marginBottom: 8}}/>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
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
                        padding:"4px 12px", borderRadius:20, 
                        border: currentFloor === f ? "1px solid #1a73e8" : "1px solid #e5e7eb", 
                        background: currentFloor === f ? "#1a73e8" : "#fff", 
                        fontSize:12, fontWeight: currentFloor === f ? 800 : 600, 
                        color: currentFloor === f ? "#fff" : "#6b7280", 
                        boxShadow: currentFloor === f ? "0 2px 6px rgba(26,115,232,0.15)" : "none",
                        cursor:"pointer", transition:"all 0.15s ease" 
                      }}
                    >
                      {f}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCurrentFloor("")}
                    style={{
                      padding:"4px 12px", borderRadius:20,
                      border: "1px solid #fca5a5",
                      background: "#fef2f2",
                      color: "#ef4444",
                      fontSize:12, fontWeight: 700,
                      cursor:"pointer", transition:"all 0.15s ease"
                    }}
                  >
                    초기화
                  </button>
                </div>
              </div>
              <div style={{flex:1}}>
                <label style={labelStyle}>전체층</label>
                <input type="number" value={totalFloor} onChange={e=>setTotalFloor(e.target.value)} placeholder="15" style={inputStyle}/>
              </div>
            </div>
          )}
          
          {propertyType === "상가·사무실·건물·공장·토지" && ["상가", "사무실", "지식산업센터"].includes(subCategory) && (
            <div style={{ display:"flex", gap:10, marginBottom:14 }}>
              <div style={{flex:1}}>
                <label style={labelStyle}>현재 용도 (현용도)</label>
                <div style={{ display:"flex", gap:6 }}>
                  {renderSelectOrInput(
                    currentUsage,
                    setCurrentUsage,
                    ["공실", "사무실", "식당/카페", "학원/병원", "미용/뷰티", "판매/소매", "창고/공장"].map(v => ({ label: v, value: v })),
                    "직접 입력"
                  )}
                </div>
              </div>
              {tradeType !== "매매" && (
                <div style={{flex:1}}>
                  <label style={labelStyle}>권리금
                    {premiumFee && <span style={{ color: "#3b82f6", fontSize: 12, fontWeight: 700 }}> {formatKorean(premiumFee)}</span>}
                  </label>
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <input type="number" placeholder="예: 3000" value={premiumFee} onChange={(e) => setPremiumFee(e.target.value)} style={{ ...inputStyle, flex: 1 }} />
                    <span style={{ color: "#6b7280", fontSize: 11, flexShrink: 0 }}>만원</span>
                  </div>
                </div>
              )}
            </div>
          )}
          {/* 상가·사무실 화장실 — 필수 아님 (2026-12-10 사장님) */}
          {isCommercial && subCategory !== "토지" && (
            <div style={{ display:"flex", gap:10, marginBottom: 12 }}>
              <div style={{flex:1}}>
                <label style={labelStyle}>화장실 수</label>
                <select value={bathCount} onChange={e=>setBathCount(e.target.value)} style={{...inputStyle, cursor:"pointer"}}>
                  <option value="">선택</option>
                  {RESTROOM_COUNTS.map(n=><option key={n} value={n === "3개 이상" ? "3" : n}>{n === "3개 이상" ? n : `${n}개`}</option>)}
                </select>
              </div>
              <div style={{flex:1}}>
                <label style={labelStyle}>화장실 위치</label>
                <select value={restroomLoc} onChange={e=>setRestroomLoc(e.target.value)} style={{...inputStyle, cursor:"pointer"}}>
                  <option value="">선택</option>
                  {RESTROOM_LOCS.map(l=><option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>
          )}
          {!isCommercial && (
            <div style={{ display:"flex", gap:10 }}>
              <div style={{flex:1}}>
                <label style={labelStyle}>방 {priceReq}</label>
                <select id="input-roomCount" value={roomCount} onChange={e=>setRoomCount(e.target.value)} style={{...inputStyle, cursor:"pointer"}}>
                  <option value="">선택</option>
                  {["1","2","3","4","5","6","7개 이상"].map(n=><option key={n}>{n}</option>)}
                </select>
              </div>
              <div style={{flex:1}}>
                <label style={labelStyle}>욕실 {priceReq}</label>
                <select id="input-bathCount" value={bathCount} onChange={e=>setBathCount(e.target.value)} style={{...inputStyle, cursor:"pointer"}}>
                  <option value="">선택</option>
                  {["1","2","3","4","5개 이상"].map(n=><option key={n}>{n}</option>)}
                </select>
              </div>
              <div style={{flex:1}}>
                <label style={labelStyle}>방향</label>
                <select value={direction} onChange={e=>setDirection(e.target.value)} style={{...inputStyle, cursor:"pointer"}}>
                  <option value="">선택</option>
                  {["남향","남동향","남서향","동향","서향","북향"].map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
          )}

          {(propertyType === "빌라·주택" || propertyType === "아파트·오피스텔") && (
            <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>준공연도</label>
                <select value={approvalYear} onChange={(e) => setApprovalYear(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                  <option value="">선택</option>
                  {Array.from({length: 2026 - 1980 + 1}, (_, i) => 2026 - i).map(y => (
                    <option key={y} value={y}>{y}년</option>
                  ))}
                  <option value="1979">1980년 이전</option>
                </select>
              </div>
              {propertyType === "아파트·오피스텔" && (
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>총 세대수</label>
                  <input type="text" inputMode="numeric" placeholder="예: 438" value={totalUnits} onChange={(e) => setTotalUnits(e.target.value.replace(/[^0-9]/g, ""))} style={inputStyle} />
                </div>
              )}
            </div>
          )}

          {propertyType === "상가·사무실·건물·공장·토지" && !((tradeType === "매매" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)", "빌딩/건물", "공장/창고", "토지", "상가건물", "상가/업무"].includes(subCategory || "")) || (propertyType === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고", "토지"].includes(subCategory || ""))) && (
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>준공연도</label>
              <select value={approvalYear} onChange={(e) => setApprovalYear(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                <option value="">선택 (선택사항)</option>
                {Array.from({length: 2026 - 1980 + 1}, (_, i) => 2026 - i).map(y => (
                  <option key={y} value={y}>{y}년</option>
                ))}
                <option value="1979">1980년 이전</option>
              </select>
            </div>
          )}

          {/* 주차·입주 */}
          <div style={{ borderTop:"1px dashed #e5e7eb", marginTop:16, paddingTop:16 }}></div>
          <div style={{ display:"flex", gap:10 }}>
            <div style={{flex:1}}>
              <label style={labelStyle}>주차</label>
              <select value={parking} onChange={e=>setParking(e.target.value)} style={{...inputStyle,cursor:"pointer"}}>
                {propertyType === "상가·사무실·건물·공장·토지" ? (
                  ["없음", "1대", "2대", "3대", "4대", "5대이상"].map(o=><option key={o} value={o}>{o}</option>)
                ) : (
                  ["없음", "가능", "1대", "2대", "3대", "4대", "5대이상"].map(o=><option key={o} value={o}>{o}</option>)
                )}
              </select>
            </div>
            <div style={{flex:1}}>
              <label style={labelStyle}>{subCategory === "토지" ? "사용 가능일" : (tradeType === "매매" || isCommercial) ? "사용가능일" : "입주가능일"}</label>
              {/* 2026-12-10 사장님: 표시·광고 세부기준 — 즉시 / 날짜 / 시기(초·중·하순)만, "날짜 협의"·"N개월 이내" 없앰 */}
              <MoveInPicker value={moveInDate} onChange={setMoveInDate} nowLabel={subCategory === "토지" ? "즉시사용" : (tradeType === "매매" || isCommercial) ? "즉시사용" : "즉시입주(공실)"} inputStyle={inputStyle} />
            </div>
          </div>
        </div>

        {/* 지식산업센터 특화 제원 */}
        {subCategory === "지식산업센터" && (
          <div style={{ background: "#f0fdf4", border: "1px solid #10b981", borderRadius: 14, padding: 16, marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#065f46", marginBottom: 16, display: "flex", alignItems: "center", gap: 6 }}>
              <span>⚙️ 지식산업센터 특화 제원</span>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#4b5563", marginBottom: 6, display: "block" }}>호실 용도</label>
              <select value={jisanUsage} onChange={(e) => setJisanUsage(e.target.value)} style={{ width: "100%", height: 46, borderRadius: 8, border: "1px solid #d1d5db", padding: "0 14px", fontSize: 14, background: "#fff" }}>
                <option value="">선택</option>
                {["제조형 공장", "업무형 공장", "지원시설(상가)", "지원시설(업무)", "창고", "기숙사", "기타"].map(v => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#4b5563", marginBottom: 6, display: "block" }}>해당 호실 무료 주차 (대)</label>
              <input type="number" placeholder="예: 2" value={freeParkingCnt} onChange={(e) => setFreeParkingCnt(e.target.value)} style={{ width: "100%", height: 46, borderRadius: 8, border: "1px solid #d1d5db", padding: "0 14px", fontSize: 14, background: "#fff" }} />
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#4b5563", marginBottom: 6, display: "block" }}>층고 (m)</label>
                <input type="number" placeholder="예: 5.5" value={ceilingHeight} onChange={(e) => setCeilingHeight(e.target.value)} style={{ width: "100%", height: 46, borderRadius: 8, border: "1px solid #d1d5db", padding: "0 14px", fontSize: 14, background: "#fff" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#4b5563", marginBottom: 6, display: "block" }}>사용 전력 (kW)</label>
                <input type="number" placeholder="예: 20" value={powerCapacity} onChange={(e) => setPowerCapacity(e.target.value)} style={{ width: "100%", height: 46, borderRadius: 8, border: "1px solid #d1d5db", padding: "0 14px", fontSize: 14, background: "#fff" }} />
              </div>
            </div>

            <div style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#4b5563", marginBottom: 8, display: "block" }}>특화 구조 / 접근성 (다중 선택)</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <button type="button" onClick={() => setHasDriveIn(!hasDriveIn)} style={{ padding: "8px 12px", borderRadius: 8, border: hasDriveIn ? "1px solid #10b981" : "1px solid #d1d5db", background: hasDriveIn ? "#d1fae5" : "#fff", color: hasDriveIn ? "#065f46" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                  {hasDriveIn ? "✅ 드라이브인" : "드라이브인"}
                </button>
                <button type="button" onClick={() => setHasDoorToDoor(!hasDoorToDoor)} style={{ padding: "8px 12px", borderRadius: 8, border: hasDoorToDoor ? "1px solid #10b981" : "1px solid #d1d5db", background: hasDoorToDoor ? "#d1fae5" : "#fff", color: hasDoorToDoor ? "#065f46" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                  {hasDoorToDoor ? "✅ 도어투도어" : "도어투도어"}
                </button>
                <button type="button" onClick={() => setHasFreightElevator(!hasFreightElevator)} style={{ padding: "8px 12px", borderRadius: 8, border: hasFreightElevator ? "1px solid #10b981" : "1px solid #d1d5db", background: hasFreightElevator ? "#d1fae5" : "#fff", color: hasFreightElevator ? "#065f46" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                  {hasFreightElevator ? "✅ 화물 승강기" : "화물 승강기"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 상세 제원 필드를 일반 입력란으로 배치 */}
        {propertyType === "상가·사무실·건물·공장·토지" && subCategory !== "토지" && subCategory !== "지식산업센터" && (
          <>
            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>건축물 주용도</label>
              <div style={{ display: "flex", gap: 6 }}>
                {renderSelectOrInput(
                  mainUsage,
                  setMainUsage,
                  ["제1종근린생활시설", "제2종근린생활시설", "판매시설", "업무시설", "교육연구시설", "의료시설", "숙박시설", "단독주택", "공동주택", "공장", "창고시설"].map(v => ({ label: v, value: v })),
                  "직접 입력"
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>건물 구조</label>
                <div style={{ display: "flex", gap: 6 }}>
                  {renderSelectOrInput(
                    buildingStructure,
                    setBuildingStructure,
                    ["철근콘크리트구조", "철골구조", "경량철골구조", "일반철골구조", "벽돌구조", "목구조"].map(v => ({ label: v, value: v })),
                    "직접 입력"
                  )}
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>엘리베이터</label>
                <div style={{ display: "flex", gap: 6 }}>
                  {renderSelectOrInput(
                    elevatorCnt,
                    setElevatorCnt,
                    [
                      { label: "없음", value: "없음" },
                      { label: "1대", value: "1" },
                      { label: "2대", value: "2" },
                      { label: "3대", value: "3" },
                      { label: "4대", value: "4" },
                      { label: "5대+", value: "5" }
                    ],
                    "입력"
                  )}
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, height: 42, background: isIllegal ? "#fef2f2" : "#fff", border: `1px solid ${isIllegal ? "#ef4444" : "#e2e8f0"}`, borderRadius: 8, padding: "0 12px", cursor: "pointer" }}>
                <input type="checkbox" checked={isIllegal} onChange={(e) => setIsIllegal(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#ef4444" }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: isIllegal ? "#ef4444" : "#4b5563" }}>⚠️ 위반건축물 여부</span>
              </label>
            </div>
          </>
        )}

        {/* 💰 수익률 계산기 - 상가/사무실/건물/지식산업센터 매매일 때 */}
        {tradeType === "매매" && propertyType === "상가·사무실·건물·공장·토지" && ["상가", "사무실", "건물/빌딩", "공장/창고", "상가/업무", "지식산업센터"].includes(subCategory) && (
          <div style={{ background: "#fffbeb", border: "1px solid #f59e0b", borderRadius: 14, padding: 16, marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#92400e", marginBottom: 12 }}>
              💰 수익률 계산기
            </div>
            <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#4b5563", marginBottom: 4, display: "block" }}>임차인 보증금
                  {currentRentalDeposit && <span style={{ color: "#3b82f6", fontWeight: 700 }}> {formatKorean(currentRentalDeposit)}</span>}
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <input type="number" placeholder="3000" value={currentRentalDeposit} onChange={e=>setCurrentRentalDeposit(e.target.value)} style={{...inputStyle, flex: 1, background: "#fff"}} />
                  <span style={{ fontSize: 11, color: "#6b7280" }}>만원</span>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#4b5563", marginBottom: 4, display: "block" }}>현재 월세
                  {currentRentalMonthly && <span style={{ color: "#3b82f6", fontWeight: 700 }}> {formatKorean(currentRentalMonthly)}</span>}
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <input type="number" placeholder="150" value={currentRentalMonthly} onChange={e=>setCurrentRentalMonthly(e.target.value)} style={{...inputStyle, flex: 1, background: "#fff"}} />
                  <span style={{ fontSize: 11, color: "#6b7280" }}>만원</span>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#4b5563", marginBottom: 4, display: "block" }}>융자금 (선택)
                  {loanAmount && <span style={{ color: "#3b82f6", fontWeight: 700 }}> {formatKorean(loanAmount)}</span>}
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <input type="number" placeholder="40000" value={loanAmount} onChange={e=>setLoanAmount(e.target.value)} style={{...inputStyle, flex: 1, background: "#fff"}} />
                  <span style={{ fontSize: 11, color: "#6b7280" }}>만원</span>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#4b5563", marginBottom: 4, display: "block" }}>연이율 (선택)</label>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <input type="number" step="0.1" placeholder="4.5" value={loanRate} onChange={e=>setLoanRate(e.target.value)} style={{...inputStyle, flex: 1, background: "#fff"}} />
                  <span style={{ fontSize: 11, color: "#6b7280" }}>%</span>
                </div>
              </div>
            </div>
            {deposit && currentRentalMonthly && parseFloat(currentRentalMonthly) > 0 && parseFloat(deposit) > 0 && (
              <div style={{ background: "#fff", border: "1px solid #fbbf24", borderRadius: 8, padding: 10, marginTop: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#92400e", marginBottom: 4 }}>
                  📊 단순 수익률: <span style={{ fontSize: 15, color: "#dc2626" }}>{((parseFloat(currentRentalMonthly) * 12 / parseFloat(deposit)) * 100).toFixed(2)}%</span>
                </div>
                {loanAmount && loanRate && parseFloat(loanAmount) > 0 && parseFloat(loanRate) > 0 && (() => {
                  const mRent = parseFloat(currentRentalMonthly);
                  const sp = parseFloat(deposit);
                  const td = parseFloat(currentRentalDeposit || "0");
                  const ln = parseFloat(loanAmount);
                  const rt = parseFloat(loanRate);
                  const mi = ln * (rt / 100) / 12;
                  const net = mRent - mi;
                  const ri = sp - td - ln;
                  if (ri <= 0) return <span style={{ fontSize: 11, color: "#6b7280" }}>실투자금 0 이하</span>;
                  return (
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#92400e" }}>
                      🏦 실투자: <span style={{ fontSize: 15, color: "#2563eb" }}>{(net * 12 / ri * 100).toFixed(2)}%</span>
                      <span style={{ fontSize: 10, color: "#6b7280", marginLeft: 6 }}>(실투자금 {formatKorean(String(ri))})</span>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}
        </>)}

        {/* ═══ STEP 3: 사진·상세 ═══ */}
        {currentStep === 3 && (<>
        {/* 5. 추가 */}
        <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
          <div style={{ fontSize:16, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>상세정보</div>
          {/* 옵션 & 테마 & 주변환경 */}
          <div>
            {/* 테마 */}
            <label style={labelStyle}>테마 선택</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {currentThemeList.map(t => (
                <button 
                  key={t} 
                  type="button" 
                  onClick={()=>toggleTheme(t)} 
                  style={{ 
                    padding:"6px 14px", 
                    borderRadius:20, 
                    fontSize:12, 
                    fontWeight: selectedThemes.includes(t) ? 800 : 600, 
                    cursor:"pointer", 
                    border: selectedThemes.includes(t) ? "1px solid #1a73e8" : "1px solid #e5e7eb", 
                    background: selectedThemes.includes(t) ? "#1a73e8" : "#fff", 
                    color: selectedThemes.includes(t) ? "#fff" : "#6b7280",
                    boxShadow: selectedThemes.includes(t) ? "0 2px 6px rgba(26,115,232,0.15)" : "none",
                    transition:"all 0.15s ease"
                  }}
                >
                  {t.startsWith('#')?t:`#${t}`}
                </button>
              ))}
            </div>
            <div style={{ display:"flex", gap:6, marginBottom: 16 }}>
              <input type="text" value={customThemeInput} onChange={e=>setCustomThemeInput(e.target.value)} placeholder="직접 입력 (예: 반려동물)" style={{...inputStyle, flex:1}} onKeyDown={e=>{if(e.key==='Enter') {e.preventDefault(); addCustomTheme();}}} />
              <button type="button" onClick={addCustomTheme} style={{ background:"#374151", color:"#fff", border:"none", borderRadius:10, padding:"0 16px", fontWeight:700, fontSize:13 }}>추가</button>
            </div>

            {/* 옵션 */}
            <label style={labelStyle}>옵션 선택</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {currentOptionList.map(opt => (
                <button 
                  key={opt} 
                  type="button" 
                  onClick={()=>toggleOption(opt)} 
                  style={{ 
                    padding:"6px 14px", 
                    borderRadius:8, 
                    fontSize:12, 
                    fontWeight: selectedOptions.includes(opt) ? 800 : 600, 
                    cursor:"pointer", 
                    border: selectedOptions.includes(opt) ? "1px solid #1a73e8" : "1px solid #e5e7eb", 
                    background: selectedOptions.includes(opt) ? "#1a73e8" : "#fff", 
                    color: selectedOptions.includes(opt) ? "#fff" : "#6b7280",
                    boxShadow: selectedOptions.includes(opt) ? "0 2px 6px rgba(26,115,232,0.15)" : "none",
                    transition:"all 0.15s ease"
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div style={{ display:"flex", gap:6, marginBottom: 16 }}>
              <input type="text" value={customOptionInput} onChange={e=>setCustomOptionInput(e.target.value)} placeholder="직접 입력 (예: 붙박이장)" style={{...inputStyle, flex:1}} onKeyDown={e=>{if(e.key==='Enter') {e.preventDefault(); addCustomOption();}}} />
              <button type="button" onClick={addCustomOption} style={{ background:"#374151", color:"#fff", border:"none", borderRadius:10, padding:"0 16px", fontWeight:700, fontSize:13 }}>추가</button>
            </div>
          </div>

          <div style={{ marginTop: 16, borderTop: "1px dashed #e5e7eb", paddingTop: 16, position: "relative" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>전달사항 / 공실광고설명</label>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {/* 톤 토글 */}
                <div style={{ display: "flex", alignItems: "center", gap: 0, borderRadius: 14, overflow: "hidden", border: "1px solid #d1d5db" }}>
                  <button type="button" onClick={() => setAiTone("formal")} style={{
                    padding: "3px 8px", border: "none", fontSize: 11, fontWeight: 700, cursor: "pointer",
                    background: aiTone === "formal" ? "#4f46e5" : "#f9fafb",
                    color: aiTone === "formal" ? "#fff" : "#6b7280",
                  }}>하십시오</button>
                  <button type="button" onClick={() => setAiTone("friendly")} style={{
                    padding: "3px 8px", border: "none", borderLeft: "1px solid #d1d5db", fontSize: 11, fontWeight: 700, cursor: "pointer",
                    background: aiTone === "friendly" ? "#4f46e5" : "#f9fafb",
                    color: aiTone === "friendly" ? "#fff" : "#6b7280",
                  }}>해요체</button>
                </div>
                <button 
                  type="button" 
                  onClick={handleGenerateAI}
                  disabled={aiWriting}
                  style={{
                    height: 28, padding: "0 12px", border: "none", borderRadius: 14,
                    background: "#fef3c7",
                    cursor: aiWriting ? "wait" : "pointer",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12, fontWeight: 700, 
                    color: "#d97706", transition: "all 0.2s" 
                  }} 
                >
                  {aiWriting ? "✨ 작성 중..." : "✨ AI초안글쓰기"}
                </button>
              </div>
            </div>
            <style>{`
              @keyframes aiDraftDot { 0%, 80%, 100% { opacity: .2 } 40% { opacity: 1 } }
              @keyframes aiDraftIn { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
            `}</style>
            {aiWriting ? (
              <div style={{ ...inputStyle, height: 110, padding: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 2, fontSize: 14, fontWeight: 700, color: "#d97706", background: "#fffbeb", borderColor: "#fcd34d", textAlign: "center" }}>
                ✨ AI가 전달사항 초안을 작성 중입니다
                {[0, 1, 2].map(i => (
                  <span key={i} style={{ animation: `aiDraftDot 1s ${i * 0.2}s infinite`, marginLeft: i === 0 ? 3 : 0 }}>·</span>
                ))}
              </div>
            ) : (
              <textarea key={aiFilled ? "ai-filled" : "plain"} value={description} onChange={e=>setDescription(e.target.value)} placeholder="공실광고에 대한 추가 설명을 입력하세요" rows={4} style={{ ...inputStyle, height:"auto", padding:12, resize:"vertical", lineHeight:1.5, ...(aiFilled ? { animation: "aiDraftIn .5s ease-out" } : {}) }}/>
            )}
            {aiFilled && !aiWriting && (
              <div style={{ marginTop: 6, fontSize: 12, fontWeight: 600, color: "#b45309", lineHeight: 1.5 }}>
                ✨ 초안을 채웠습니다. 꼭 읽어 보시고 실제 매물 정보에 맞게 고쳐 주세요.
              </div>
            )}
          </div>
        </div>

        {/* 6. 사진 */}
        <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
          <div style={{ fontSize:16, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>사진 등록 ({photoItems.length}/5)</div>
          
          {/* 업로드된 사진 목록 (대표 뱃지 + 원터치 순서변경) */}
          {photoItems.length > 0 && (
            <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:14 }}>
              {photoItems.map((item, i) => {
                const isMain = i === 0;
                return (
                  <div
                    key={item.id}
                    style={{
                      width: 96,
                      borderRadius: 10,
                      overflow: "hidden",
                      border: isMain ? "2px solid #1a73e8" : "1px solid #e5e7eb",
                      boxShadow: isMain ? "0 2px 8px rgba(26,115,232,0.25)" : "0 1px 3px rgba(0,0,0,0.04)",
                      display: "flex",
                      flexDirection: "column",
                      background: "#fff"
                    }}
                  >
                    {/* 이미지 & 뱃지/삭제 */}
                    <div style={{ position: "relative", width: "100%", height: 75, background: "#f3f4f6" }}>
                      <img src={item.previewUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      {isMain && (
                        <div style={{ position: "absolute", top: 3, left: 3, background: "#1a73e8", color: "#fff", fontSize: 9, fontWeight: 800, padding: "2px 5px", borderRadius: 4 }}>
                          ★ 대표
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        style={{
                          position: "absolute",
                          top: 3,
                          right: 3,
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
                          justifyContent: "center"
                        }}
                      >
                        ✕
                      </button>
                    </div>

                    {/* 조작 버튼 (대표지정 + ◀ ▶) */}
                    <div style={{ padding: "4px", display: "flex", flexDirection: "column", gap: 3, background: "#f9fafb", borderTop: "1px solid #f3f4f6" }}>
                      {!isMain ? (
                        <button
                          type="button"
                          onClick={() => setRepresentativePhoto(i)}
                          style={{
                            width: "100%",
                            padding: "3px 0",
                            fontSize: 10,
                            fontWeight: 700,
                            color: "#1a73e8",
                            background: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            borderRadius: 4,
                            cursor: "pointer"
                          }}
                        >
                          ★ 대표로
                        </button>
                      ) : (
                        <div style={{ width: "100%", padding: "3px 0", fontSize: 10, fontWeight: 800, color: "#1a73e8", textAlign: "center" }}>
                          대표사진
                        </div>
                      )}
                      <div style={{ display: "flex", gap: 3 }}>
                        <button
                          type="button"
                          onClick={() => movePhotoLeft(i)}
                          disabled={i === 0}
                          style={{
                            flex: 1,
                            height: 20,
                            border: "1px solid #e5e7eb",
                            borderRadius: 3,
                            background: "#fff",
                            color: i === 0 ? "#cbd5e1" : "#374151",
                            fontSize: 9,
                            cursor: i === 0 ? "not-allowed" : "pointer"
                          }}
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          onClick={() => movePhotoRight(i)}
                          disabled={i === photoItems.length - 1}
                          style={{
                            flex: 1,
                            height: 20,
                            border: "1px solid #e5e7eb",
                            borderRadius: 3,
                            background: "#fff",
                            color: i === photoItems.length - 1 ? "#cbd5e1" : "#374151",
                            fontSize: 9,
                            cursor: i === photoItems.length - 1 ? "not-allowed" : "pointer"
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
          )}

          {/* 사진 추가 버튼 */}
          {photoItems.length < 5 && (
            <WatermarkPicker choice={wmChoice} onChange={setWmChoice} companyName={isRealtor ? rCompany : ""} mobile locked={wmLocked} />
          )}
          {photoItems.length < 5 && (
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <label style={{ width: 80, height: 75, borderRadius: 10, border: "2px dashed #d1d5db", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 26, color: "#9ca3af", background: "#f9fafb" }}>
                +<input type="file" accept="image/*" multiple hidden onChange={handlePhotoChange}/>
              </label>
              <button type="button" onClick={openPhotoDbModal} style={{ width: 80, height: 75, borderRadius: 10, border: "2px dashed #d1d5db", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#9ca3af", background: "#fff" }}>
                <span style={{ fontSize: 20, fontWeight: 800 }}>DB</span>
                <span style={{ fontSize: 10, marginTop: 4, fontWeight: 700 }}>포토DB</span>
              </button>
            </div>
          )}

          <div style={{ fontSize:12, color:"#1a73e8", fontWeight:600 }}>* 첫 번째(대표) 사진이 공실열람 및 목록의 대표사진으로 노출됩니다.</div>
        </div>
        </>)}

        {/* ═══ STEP 4: 최종확인 ═══ */}
        {currentStep === 4 && (<>
        {/* 미리보기 요약 */}
        <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #10b981" }}>
          <div style={{ fontSize:16, fontWeight:800, color:"#10b981", borderLeft:"4px solid #10b981", paddingLeft:10, marginBottom:14 }}>입력 정보 요약</div>
          <div style={{ display:"flex", flexDirection:"column", gap:10, fontSize:14, color:"#374151" }}>
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>매물유형</span><span style={{fontWeight:700}}>{propertyType} · {subCategory}</span></div>
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>거래유형</span><span style={{fontWeight:700}}>{tradeType}</span></div>
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>{tradeType==="매매"?"매매가":"보증금"}</span><span style={{fontWeight:700, color:"#ef4444"}}>{deposit ? formatKorean(deposit) : "미입력"}</span></div>
            {(tradeType==="월세"||tradeType==="단기") && <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>월세</span><span style={{fontWeight:700, color:"#ef4444"}}>{monthly ? formatKorean(monthly) : "미입력"}</span></div>}
            <div style={{ borderTop:"1px dashed #e5e7eb", paddingTop:10 }} />
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>위치</span><span style={{fontWeight:700}}>{[sido,sigungu,dong].filter(Boolean).join(" ") || "미입력"}</span></div>
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>면적</span><span style={{fontWeight:700}}>{exclusiveM2 ? `전용 ${exclusiveM2}m²` : "미입력"}{supplyM2 ? ` / 공급 ${supplyM2}m²` : ""}</span></div>
            {!isCommercial && <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>방/욕실/방향</span><span style={{fontWeight:700}}>{roomCount||"-"}방 {bathCount||"-"}욕실 {direction}</span></div>}
            <div style={{ borderTop:"1px dashed #e5e7eb", paddingTop:10 }} />
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>사진</span><span style={{fontWeight:700}}>{photoItems.length}장 등록됨</span></div>
            <div style={{ display:"flex", justifyContent:"space-between" }}><span style={{color:"#6b7280"}}>좌표</span><span style={{fontWeight:700, color: coords ? "#10b981" : "#ef4444"}}>{coords ? "✓ 설정됨" : "✗ 미설정"}</span></div>
            {selectedThemes.length > 0 && <div style={{ display:"flex", justifyContent:"space-between", flexWrap:"wrap" }}><span style={{color:"#6b7280"}}>테마</span><span style={{fontWeight:600, color:"#1a73e8"}}>{selectedThemes.map(t=>`#${t}`).join(" ")}</span></div>}
            {!isRealtor && (
              <div style={{ display:"flex", justifyContent:"space-between" }}>
                <span style={{color:"#6b7280"}}>중개보수</span>
                <span style={{fontWeight:700, color:"#1a73e8"}}>{commissionType}{commissionEtc ? ` (${commissionEtc})` : ""}</span>
              </div>
            )}
          </div>
          <div style={{ marginTop:12, display:"flex", gap:6 }}>
            {[1,2,3].map(s => (
              <button key={s} type="button" onClick={()=>setCurrentStep(s)} style={{ flex:1, height:36, background:"#eff6ff", color:"#1a73e8", border:"1px solid #bfdbfe", borderRadius:8, fontSize:12, fontWeight:700, cursor:"pointer" }}>
                {STEP_LABELS[s-1]} 수정
              </button>
            ))}
          </div>
        </div>

        {/* 7. 등록자 / 부동산 기업 정보 */}
        {isRealtor ? (
          <div style={{ background:"#f9fafb", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #e5e7eb" }}>
            <div style={{ fontSize:15, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14, display:"flex", alignItems:"center" }}>
              부동산 / 기업 정보
              <button type="button" onClick={() => setShowAgencyEdit(true)} style={{ marginLeft:"auto", padding:"4px 12px", fontSize:12, fontWeight:700, color:"#e11d48", background:"#ffe4e6", border:"1px solid #fda4af", borderRadius:6, cursor:"pointer", display:"flex", alignItems:"center", gap:4 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                수정
              </button>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px 10px", marginBottom:12 }}>
              <div><label style={{...labelStyle,fontSize:12,marginBottom:4}}>상호명</label><input type="text" value={rCompany} readOnly style={{...inputStyle, background:"#f3f4f6", color:"#6b7280"}}/></div>
              <div><label style={{...labelStyle,fontSize:12,marginBottom:4}}>중개등록번호</label><input type="text" value={rRegNum} readOnly style={{...inputStyle, background:"#f3f4f6", color:"#6b7280"}}/></div>
              <div><label style={{...labelStyle,fontSize:12,marginBottom:4}}>대표자명</label><input type="text" value={rBoss} readOnly style={{...inputStyle, background:"#f3f4f6", color:"#6b7280"}}/></div>
              <div><label style={{...labelStyle,fontSize:12,marginBottom:4}}>사업자등록번호</label><input type="text" value={rBizNum} readOnly style={{...inputStyle, background:"#f3f4f6", color:"#6b7280"}}/></div>
              <div><label style={{...labelStyle,fontSize:12,marginBottom:4}}>일반번호</label><input type="tel" value={rTel} readOnly style={{...inputStyle, background:"#f3f4f6", color:"#6b7280"}}/></div>
              <div><label style={{...labelStyle,fontSize:12,marginBottom:4}}>휴대번호</label><input type="tel" value={rCell} readOnly style={{...inputStyle, background:"#f3f4f6", color:"#6b7280"}}/></div>
            </div>
            <div>
              <label style={{...labelStyle,fontSize:12,marginBottom:4}}>부동산 주소</label>
              <input type="text" value={rAddr} readOnly style={{...inputStyle, background:"#f3f4f6", color:"#6b7280"}}/>
            </div>
          </div>
        ) : (
          <>
            {/* 7-1. 중개수수료 동의 및 지급여부 설정 */}
            <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
              <div style={{ fontSize:16, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>중개수수료</div>
              <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <label style={{ display:"flex", alignItems:"center", gap:6, fontSize:14, fontWeight:600, color:"#374151", flexShrink:0 }}>
                    <input type="radio" checked readOnly style={{ accentColor:"#1a73e8", width:18, height:18 }} />
                    법정수수료 지급
                  </label>
                  <input type="text" placeholder="예: 추가사항 입력 (선택)" value={commissionEtc} onChange={(e) => setCommissionEtc(e.target.value)}
                    style={{ ...inputStyle, flex:1, height:38, fontSize:13 }} />
                </div>
                <div style={{ background:"#eff6ff", borderRadius:10, padding:"12px 14px", fontSize:12, color:"#1e40af", border:"1px solid #bfdbfe", lineHeight:1.5 }}>
                  ⓘ 공실광고의뢰서 작성자는 법정수수료를 지급하는 것에 대하여 동의하며, 중개수수료 지급관련 민원이 발생될 경우 <strong>공실뉴스</strong> 공실광고 등록에 제한이 될 수 있음을 확인합니다.
                </div>
              </div>
            </div>

            {/* 7-2. 등록자 정보 및 관계 */}
            <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
              <div style={{ fontSize:16, fontWeight:800, color:"#111", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>등록자 정보</div>
              <div style={{ display:"flex", gap:10, marginBottom:12 }}>
                <div style={{flex:1}}><label style={labelStyle}>이름</label><input type="text" value={clientName} onChange={e=>setClientName(e.target.value)} style={inputStyle}/></div>
                <div style={{flex:1}}><label style={labelStyle}>연락처</label><input type="tel" value={clientPhone} onChange={e=>setClientPhone(formatPhone(e.target.value))} placeholder="010-0000-0000" style={inputStyle}/></div>
              </div>
              <div>
                <label style={labelStyle}>소유주와의 관계</label>
                <select value={ownerRelation} onChange={(e) => setOwnerRelation(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
                  <option>본인</option><option>가족</option><option>지인</option><option>임차인</option><option>법인</option><option>기타</option>
                </select>
              </div>
            </div>
          </>
        )}

        {/* 8. 부동산 전용 (REALTOR/ADMIN만) */}
        {isRealtor && (
          <div style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:12, boxShadow:"0 1px 3px rgba(0,0,0,0.03)", border:"1px solid #f3f4f6" }}>
            <div style={{ fontSize:16, fontWeight:800, color:"#1a73e8", borderLeft:"4px solid #1a73e8", paddingLeft:10, marginBottom:14 }}>부동산 전용</div>

            <label style={labelStyle}>중개보수 지급</label>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:14 }}>
              {["공동중개","수수료25%","수수료50%","수수료75%","수수료100%"].map(opt => (
                <button 
                  key={opt} 
                  type="button" 
                  onClick={()=>setRealtorCommission(opt)} 
                  style={{ 
                    padding:"8px 12px", 
                    borderRadius:10, 
                    fontSize:12, 
                    fontWeight: realtorCommission===opt?800:600, 
                    border: realtorCommission===opt?"1px solid #1a73e8":"1px solid #e5e7eb", 
                    background: realtorCommission===opt?"#1a73e8":"#fff", 
                    color: realtorCommission===opt?"#fff":"#374151", 
                    cursor:"pointer",
                    boxShadow: realtorCommission===opt?"0 2px 6px rgba(26,115,232,0.15)":"none",
                    transition:"all 0.15s ease"
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>

            <label style={labelStyle}>노출선택</label>
            <div style={{ display:"flex", gap:10, marginBottom:14 }}>
              <div onClick={()=>setExposureType("부동산노출")} style={{ flex:1, padding:12, borderRadius:10, cursor:"pointer", border: exposureType==="부동산노출"?"1px solid #1a73e8":"1px solid #e5e7eb", background: exposureType==="부동산노출"?"#eff6ff":"#fff", transition:"all 0.15s ease" }}>
                <div style={{ fontSize:14, fontWeight:800, color: exposureType==="부동산노출"?"#1a73e8":"#374151", marginBottom:4 }}>부동산노출</div>
                <div style={{ fontSize:11, color: exposureType==="부동산노출"?"#1a73e8":"#9ca3af", lineHeight:1.4 }}>
                  비로그인, 일반인로그인시 공실광고상세보기는 부동산엔 열람 가능하고<br/>
                  비회원 일반인에게는 비공개
                </div>
              </div>
              <div onClick={()=>setExposureType("부동산노출 + 일반인노출")} style={{ flex:1, padding:12, borderRadius:10, cursor:"pointer", border: exposureType==="부동산노출 + 일반인노출"?"1px solid #1a73e8":"1px solid #e5e7eb", background: exposureType==="부동산노출 + 일반인노출"?"#eff6ff":"#fff", transition:"all 0.15s ease" }}>
                <div style={{ fontSize:14, fontWeight:800, color: exposureType==="부동산노출 + 일반인노출"?"#1a73e8":"#374151", marginBottom:4 }}>부동산+일반인노출</div>
                <div style={{ fontSize:11, color: exposureType==="부동산노출 + 일반인노출"?"#1a73e8":"#9ca3af" }}>모두에게 노출</div>
              </div>
            </div>
            {/* 공실네트워크 안내 (2026-12-01 사장님: 광고중 = 네트워크 광고, 시작 전에 알리기) */}
            <div style={{ margin:"-4px 0 14px", padding:"9px 11px", borderRadius:10, background:"#f0f7ff", border:"1px solid #cfe3ff", fontSize:12, lineHeight:1.55, color:"#1f2937", wordBreak:"keep-all" }}>
              ⓘ <b>광고하면 공실네트워크에 참여한 부동산 홈페이지에도 공동중개 매물로 함께 보입니다.</b><br />
              <span style={{ color:"#6b7280" }}>원하지 않으면 공실관리 목록의 광고설정에서 [홈페이지만]으로 바꿀 수 있어요.</span>
            </div>

            {/* 임대인 정보 */}
            <div style={{ background:"#fff7ed", padding:12, borderRadius:10, border:"1px solid #fed7aa", borderLeft:"4px solid #ea580c" }}>
              <div style={{ fontSize:13, fontWeight:700, color:"#ea580c", marginBottom:8 }}>🔐 임대인 정보 (비공개)</div>
              <div style={{ display:"flex", gap:8, marginBottom:8 }}>
                <div style={{flex:1}}><label style={{...labelStyle,fontSize:12}}>임대인명</label><input type="text" value={landlordName} onChange={e=>setLandlordName(e.target.value)} placeholder="이름" style={inputStyle}/></div>
                <div style={{flex:1}}><label style={{...labelStyle,fontSize:12}}>연락처</label><input type="tel" value={landlordPhone} onChange={e=>setLandlordPhone(formatPhone(e.target.value))} placeholder="010-0000-0000" style={inputStyle}/></div>
              </div>
              <label style={{...labelStyle,fontSize:12}}>메모</label>
              <textarea value={landlordMemo} onChange={e=>setLandlordMemo(e.target.value)} placeholder="임대인 특이사항 등 중개사님만 보는 메모" rows={2} style={{...inputStyle, height:"auto", padding:10, resize:"vertical", lineHeight:1.4}}/>
            </div>
          </div>
        )}

        {/* 맨 아래 작은 회색 안내 (2026-12-10 사장님) */}
        <RegisterNotice mobile style={{ margin:"16px 4px 8px", fontSize:11 }} />
        </>)}
      </div>

      <BottomNav />

      {/* ── 공실 등록/임시저장 로딩 오버레이 ── */}
      {submitting && (
        <div style={{ position: "fixed", inset: 0, zIndex: 20000, background: "rgba(17,24,39,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <style>{`
            @keyframes save-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
          `}</style>
          <div style={{ background: "#fff", borderRadius: 16, padding: "28px 24px", width: "100%", maxWidth: 300, textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div style={{ width: 40, height: 40, margin: "0 auto 16px", border: "4px solid #dbeafe", borderTop: "4px solid #2563eb", borderRadius: "50%", animation: "save-spin 1s linear infinite" }} />
            <div style={{ color: "#1d4ed8", fontSize: 16, fontWeight: 800 }}>{submittingLabel}</div>
            <div style={{ color: "#6b7280", fontSize: 13, marginTop: 6 }}>잠시만 기다려주세요!</div>
            <div style={{ color: "#9ca3af", fontSize: 11, marginTop: 10 }}>사진이 많으면 시간이 조금 걸릴 수 있어요</div>
          </div>
        </div>
      )}

      {/* ── 포토 DB 모달 ── */}
      {showPhotoDbModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 10000, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "#fff", width: "100%", maxWidth: 500, maxHeight: "90vh", borderRadius: 16, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f9fafb" }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>포토DB 불러오기</h3>
              <button type="button" onClick={() => setShowPhotoDbModal(false)} style={{ background: "none", border: "none", fontSize: 24, cursor: "pointer", color: "#9ca3af" }}>×</button>
            </div>
            
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #e5e7eb" }}>
              <form onSubmit={handlePhotoDbSearch} style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  placeholder="이미지 검색어 입력"
                  value={photoDbSearch}
                  onChange={e => setPhotoDbSearch(e.target.value)}
                  style={{ flex: 1, padding: "0 12px", height: 40, border: "1px solid #d1d5db", borderRadius: 8, fontSize: 14, outline: "none" }}
                />
                <button type="submit" style={{ padding: "0 16px", background: "#374151", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>검색</button>
              </form>
            </div>

            <div style={{ display: "flex", borderBottom: "1px solid #e5e7eb", background: "#f9fafb" }}>
              <button type="button" onClick={() => setPhotoDbTab("전체사진")} style={{ flex: 1, padding: "12px 0", border: "none", background: "none", fontSize: 14, fontWeight: photoDbTab === "전체사진" ? 800 : 600, color: photoDbTab === "전체사진" ? "#3b82f6" : "#6b7280", borderBottom: photoDbTab === "전체사진" ? "2px solid #3b82f6" : "2px solid transparent", cursor: "pointer" }}>전체사진</button>
              <button type="button" onClick={() => setPhotoDbTab("즐겨찾기")} style={{ flex: 1, padding: "12px 0", border: "none", background: "none", fontSize: 14, fontWeight: photoDbTab === "즐겨찾기" ? 800 : 600, color: photoDbTab === "즐겨찾기" ? "#3b82f6" : "#6b7280", borderBottom: photoDbTab === "즐겨찾기" ? "2px solid #3b82f6" : "2px solid transparent", cursor: "pointer" }}>즐겨찾기 ⭐️</button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: 16, background: "#f3f4f6" }}>
              {isPhotoDbLoading ? (
                <div style={{ textAlign: "center", padding: "40px 0", color: "#6b7280", fontSize: 14 }}>불러오는 중...</div>
              ) : photoDbItems.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0", color: "#9ca3af", fontSize: 14 }}>검색 결과가 없습니다.</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 10 }}>
                  {photoDbItems.map((item, idx) => (
                    <div key={idx} style={{ background: "#fff", borderRadius: 8, overflow: "hidden", border: "1px solid #e5e7eb", cursor: "pointer", position: "relative" }} onClick={() => handleSelectFromPhotoDb(item)}>
                      <div style={{ width: "100%", aspectRatio: "1/1", background: "#f3f4f6", backgroundImage: `url(${item.url})`, backgroundSize: "cover", backgroundPosition: "center" }} />
                      <button type="button" title="내 포토DB에서 삭제" onClick={(e) => handleHidePhoto(e, item.id)} style={{ position: "absolute", top: 4, left: 4, width: 24, height: 24, borderRadius: "50%", background: "rgba(255,255,255,0.9)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                      <button type="button" onClick={(e) => handleToggleFav(e, item.id, item.is_favorite)} style={{ position: "absolute", top: 4, right: 4, width: 24, height: 24, borderRadius: "50%", background: "rgba(255,255,255,0.9)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                        {item.is_favorite ? "⭐️" : "☆"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isRealtor && memberId && (
        <AgencyQuickEditModal
          open={showAgencyEdit}
          ownerId={memberId}
          mobile
          settingsHref="/m/admin/settings?tab=agency"
          onClose={() => setShowAgencyEdit(false)}
          onSaved={handleAgencySaved}
        />
      )}
    </div>
  );
}

export default function Page() { return <Suspense fallback={null}><MobileVacancyWrite/></Suspense>; }
