"use client";

import { actionFor } from "@/utils/menuAction";
import { useStudioLight, StudioListCss, Ico, ICON, C_GREEN, C_RED, C_GRAY } from "@/components/admin/studioLight";
import React, { useState, useEffect } from "react";
import { AdminSectionProps } from "./types";
import VacancyRegisterForm from "@/components/admin/VacancyRegisterForm";
import VacancyDetailPanel from "./VacancyDetailPanel";
import WebSnsNewsModal from "./WebSnsNewsModal";
import { createPortal } from "react-dom";
import { isHomepageOnly, HOMEPAGE_ONLY } from "@/utils/tier";
import VacancyCardGrid from "./VacancyCardGrid";
import type { VacancyAdvSearch } from "@/app/actions/vacancy";

/** 공실관리 상세검색 빈 값 (2026-12-09) */
const EMPTY_ADV: VacancyAdvSearch = { depositMin: "", depositMax: "", rentMin: "", rentMax: "", priceMin: "", priceMax: "", exMin: "", exMax: "", supMin: "", supMax: "", floor: "전체", rooms: "전체", commission: "전체" };
/** 중개보수 지급 — 공실등록 화면 선택지와 같게 (VacancyRegisterForm) */
const ADV_COMMISSIONS = ["공동중개", "수수료25%", "수수료50%", "수수료75%", "수수료100%"];
import { getVacancies, updateVacancyStatus, updateVacancy, deleteVacancy, getVacancyDetail, getVacancyTabCounts, getVacancyFlyerStates } from "@/app/actions/vacancy";
import { useRouter, useSearchParams } from "next/navigation";

interface VacancySectionProps extends AdminSectionProps {
  role: "admin" | "realtor" | "user";
  ownerId: string;
  ownerName?: string;
  ownerPhone?: string;
  initialData?: any[];
}

export default function VacancySection({ theme, role, ownerId, ownerName, ownerPhone, initialData }: VacancySectionProps) {
  const { bg, cardBg, textPrimary, textSecondary, darkMode, border } = theme;
  // 앱 밝은 화면 — 남색 + 선 픽토그램 + 상태 색 (2026-11-03 사장님 "공실관리도 남색 테마에 SVG, 색상으로 포인트")
  const st = useStudioLight(darkMode);
  const router = useRouter();
  const searchParams = useSearchParams();
  const action = actionFor(searchParams, "gongsil"); // 다른 메뉴 주소에 남은 action 은 따르지 않는다
  const editId = searchParams.get("id");
  const copyId = searchParams.get("copy"); // 사본 만들기 — 내용만 채우고 새로 등록 (2026-10-28)
  const complexParam = searchParams.get("complex"); // 공실열람 시세 지도 [무료 공실등록] — 그 단지 주소·이름·종류를 미리 채움 (2026-11-02)
  // 보기 방식 (2026-10-28 사장님): 카드형(기본 — 홈 "내 공실 홍보현황"과 같은 카드) / 목록형(표 — 여러 개 골라 처리)
  // 최고관리자 화면은 전체 공실이라 표만 · 회원이 고른 보기는 이 기기에 기억
  const canCard = role !== "admin";
  // 처음 화면은 앱·웹 모두 등록형(표) (2026-10-29 사장님)
  const [view, setView] = useState<"card" | "list">("list");
  const [cardQ, setCardQ] = useState(""); // 카드형 찾기 칸 (2026-10-28 사장님)
  const pickView = (v: "card" | "list") => {
    setView(v);
  };
  
  const [dbVacancies, setDbVacancies] = useState<any[]>(initialData || []);
  const [editingVacancy, setEditingVacancy] = useState<any>(null);
  const [flyerMap, setFlyerMap] = useState<Record<string, { flyer: boolean; report: boolean }>>({});
  const [snsNewsTarget, setSnsNewsTarget] = useState<{ id: string; title: string } | null>(null); // [SNS뉴스발행] 창 (2026-10-26)
  // 광고설정 고르기 — 광고중(공실뉴스) · 홈페이지만(내 홈페이지 전용, PRO) · 광고종료 (2026-11-04 사장님)
  const [statusMenu, setStatusMenu] = useState<string | null>(null);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>({ x: 0, y: 0 }); // 화면 좌표 — 표 밖(body)에 띄워 잘리지 않게
  const setAdState = async (row: any, k: "광고중" | "홈페이지만" | "광고종료") => {
    setStatusMenu(null);
    const home = isHomepageOnly(row);
    const active = row.status === "ACTIVE";
    if ((k === "광고중" && active && !home) || (k === "홈페이지만" && active && home) || (k === "광고종료" && !active)) return;
    let res: { success: boolean; error?: string };
    if (k === "광고종료") res = await updateVacancyStatus(row.id, "STOPPED");
    else if (k === "홈페이지만") res = await updateVacancy(row.id, { status: "ACTIVE", exposure_type: HOMEPAGE_ONLY });
    // 홈페이지만 → 광고중: 공실뉴스에는 처음 값(모두에게 노출)으로 건다
    else res = home ? await updateVacancy(row.id, { status: "ACTIVE", exposure_type: "부동산노출 + 일반인노출" }) : await updateVacancyStatus(row.id, "ACTIVE");
    if (!res.success) {
      if (/공실뉴스부동산에서/.test(res.error || "")) {
        const f = (window as unknown as { __gsAskUpgrade?: () => void }).__gsAskUpgrade;
        if (f) { f(); return; }
      }
      alert(res.error || "바꾸지 못했어요. 잠시 뒤 다시 해 주세요.");
      return;
    }
    fetchAllVacancies();
  };
  // 앱에서는 표의 [AI물건보고서]·[온라인전단지]·[SNS뉴스발행]이 새 창 대신 앱 안의 그 메뉴로 — 그 공실을 고른 채로 (2026-10-29 사장님)
  // [SNS뉴스발행]은 웹도 뉴스·SNS자동화로 바로 (2026-11-04 사장님: 앱 받기 창 대신 그 페이지로)
  const [inApp, setInApp] = useState(false);
  useEffect(() => { setInApp(Boolean((window as unknown as { gongsilStudio?: unknown }).gongsilStudio)); }, []);
  const goMenu = (m: string) => router.push(`?menu=${m}`, { scroll: false });
  const openMarketingIn = (vacancyId: string, cat: "report" | "flyer") => {
    try { localStorage.setItem("studio_marketing_category", cat); localStorage.setItem("studio_marketing_vacancy", vacancyId); } catch {}
    goMenu("marketing");
  };
  const openSnsIn = (r: { id: string; vacancy_no?: number | null; building_name?: string | null }) => {
    try {
      const picked = { id: r.id, vacancy_no: Number(r.vacancy_no) || 0, building_name: r.building_name || null };
      localStorage.setItem("studio_news_category", "gongsil");
      localStorage.setItem("studio_last_vacancy", JSON.stringify({ vacancyId: r.id, picked, tab: "article", auto: true }));
    } catch {}
    goMenu("sns");
  };

  useEffect(() => {
    async function checkFlyers() {
      if (dbVacancies.length === 0) return;
      const ids = dbVacancies.map((v: any) => v.id);
      const res = await getVacancyFlyerStates(ids);
      if (res.success && res.data) {
        setFlyerMap(res.data);
      }
    }
    checkFlyers();
  }, [dbVacancies]);
  const showRegisterForm = action === "write";
  const [activeTab, setActiveTab] = useState("전체");

  const [searchVacancyNo, setSearchVacancyNo] = useState("");
  const [searchType, setSearchType] = useState("전체");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchPropertyType, setSearchPropertyType] = useState("전체");
  const [searchSubCategory, setSearchSubCategory] = useState("전체");
  // 상세검색 (2026-12-09 사장님: 공실닷컴처럼 열고 닫기 · 면적은 평 · 중개보수) — 금액 만원, 면적 평
  const [adv, setAdv] = useState<VacancyAdvSearch>(EMPTY_ADV);
  const [advOpen, setAdvOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState<{ vacancyNo: string; type: string; keyword: string; propertyType: string; subCategory: string; adv?: VacancyAdvSearch }>({ vacancyNo: "", type: "전체", keyword: "", propertyType: "전체", subCategory: "전체", adv: EMPTY_ADV });
  const advCount = (a?: VacancyAdvSearch) => a ? Object.entries(a).filter(([, v]) => v && v !== "전체").length : 0;
  const runSearch = () => {
    setActiveFilters({ vacancyNo: searchVacancyNo, type: searchType, keyword: searchKeyword, propertyType: searchPropertyType, subCategory: searchSubCategory, adv });
    if (searchVacancyNo || searchKeyword || searchType !== "전체" || searchPropertyType !== "전체" || advCount(adv) > 0) setActiveTab("전체");
    setCurrentPage(1);
  };
  const [excludeOnbid, setExcludeOnbid] = useState(role === "admin");

  const SUB_CATEGORY_MAP: Record<string, string[]> = {
    "아파트·오피스텔": ["아파트", "아파트분양권", "오피스텔", "오피스텔분양권"],
    "빌라·주택": ["빌라/연립", "다세대(통매매)", "단독/다가구", "전원주택", "상가주택"],
    "원룸·투룸(풀옵션)": ["원룸", "1.5룸", "투룸"],
    "상가·사무실·건물·공장·토지": ["상가", "사무실", "건물/빌딩", "공장/창고", "지식산업센터", "토지"],
    "분양": ["아파트", "오피스텔", "빌라", "도시형생활주택", "생활숙박시설", "상가/업무"],
  };

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  const [totalCount, setTotalCount] = useState(0);
  const [counts, setCounts] = useState({ 전체: 0, 광고중: 0, 광고종료: 0, 홈페이지만: 0, 임시저장: 0 });
  const [isStateRestored, setIsStateRestored] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem("vacancy_search_state");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.searchVacancyNo !== undefined) setSearchVacancyNo(parsed.searchVacancyNo);
        if (parsed.searchType !== undefined) setSearchType(parsed.searchType);
        if (parsed.searchKeyword !== undefined) setSearchKeyword(parsed.searchKeyword);
        if (parsed.searchPropertyType !== undefined) setSearchPropertyType(parsed.searchPropertyType);
        if (parsed.searchSubCategory !== undefined) setSearchSubCategory(parsed.searchSubCategory);
        if (parsed.activeFilters !== undefined) setActiveFilters(parsed.activeFilters);
        if (parsed.adv) setAdv({ ...EMPTY_ADV, ...parsed.adv });
        if (parsed.advOpen !== undefined) setAdvOpen(!!parsed.advOpen);
        if (parsed.activeTab !== undefined) setActiveTab(parsed.activeTab);
        if (parsed.currentPage !== undefined) setCurrentPage(parsed.currentPage);
        if (parsed.pageSize !== undefined) setPageSize(parsed.pageSize);
        if (parsed.excludeOnbid !== undefined) setExcludeOnbid(parsed.excludeOnbid);
      } catch (e) {}
    }
    setIsStateRestored(true);
  }, []);

  useEffect(() => {
    if (!isStateRestored) return;
    sessionStorage.setItem("vacancy_search_state", JSON.stringify({
      searchVacancyNo, searchType, searchKeyword, searchPropertyType, searchSubCategory,
      activeFilters, activeTab, currentPage, pageSize, excludeOnbid, adv, advOpen
    }));
  }, [searchVacancyNo, searchType, searchKeyword, searchPropertyType, searchSubCategory, activeFilters, activeTab, currentPage, pageSize, excludeOnbid, isStateRestored, adv, advOpen]);

  const fetchAllVacancies = async () => {
    const params: any = {
      page: currentPage,
      limit: pageSize,
      all: role === "admin",
      slim: true, // 목록 표가 쓰지 않는 metadata/사진/agencies 조인 제외
    };

    if (role !== "admin" && ownerId) {
      params.ownerId = ownerId;
    }

    if (role === "admin" && excludeOnbid) {
      params.excludeOnbid = true;
    }

    // Map status filter
    // 광고중 = 공실뉴스에 거는 공실 · 홈페이지만 = 내 홈페이지 전용 (2026-11-04 사장님)
    if (activeTab === "광고중") { params.status = "ACTIVE"; params.exposure = "public"; }
    else if (activeTab === "홈페이지만") { params.status = "ACTIVE"; params.exposure = "homepage"; }
    else if (activeTab === "광고종료") params.status = "STOPPED";
    else if (activeTab === "임시저장") params.status = "DRAFT";

    // Map search filters
    if (activeFilters.vacancyNo) params.vacancyNo = activeFilters.vacancyNo;
    if (activeFilters.type !== "전체") params.tradeType = activeFilters.type;
    if (activeFilters.keyword) params.searchKeyword = activeFilters.keyword;
    if (activeFilters.propertyType !== "전체") params.propertyType = activeFilters.propertyType;
    if (activeFilters.subCategory !== "전체") params.subCategory = activeFilters.subCategory;
    if (advCount(activeFilters.adv) > 0) params.adv = activeFilters.adv;

    // 목록과 탭 카운트는 서로 의존하지 않으므로 병렬로 조회한다 (직렬 실행 시 두 대기시간이 그대로 합산됨)
    const [res, countsRes] = await Promise.all([
      getVacancies(params),
      // Compute total and status counts via dedicated high-speed server action
      getVacancyTabCounts({
        role,
        ownerId,
        excludeOnbid: role === "admin" && excludeOnbid
      }),
    ]);

    if (res.success) {
      // stringify 옵션을 쓰지 않으므로 항상 배열이 오지만, 반환 타입이 문자열도 포함하므로 배열일 때만 넣는다
      setDbVacancies(Array.isArray(res.data) ? res.data : []);
      setTotalCount(res.count || 0);
    }
    if (countsRes.success && countsRes.data) {
      setCounts(countsRes.data);
    }
  };

  const handleRequestApproval = async () => {
    const checked = Array.from(document.querySelectorAll('.vacancy-checkbox:checked')).map((el: any) => el.value);
    if (checked.length === 0) { alert("승인신청할 공실광고를 선택하세요."); return; }
    
    const invalid = checked.some(id => {
      const v = dbVacancies.find(x => x.id === id);
      return v && v.status !== "REJECTED";
    });
    
    if (invalid) { alert("반려된 공실만 승인신청할 수 있습니다."); return; }
    
    if (confirm(`선택한 ${checked.length}건의 반려된 공실을 승인신청하시겠습니까?`)) {
      for (const id of checked) { await updateVacancyStatus(id, "PENDING"); }
      fetchAllVacancies();
      // 체크박스 해제
      document.querySelectorAll('.vacancy-checkbox').forEach((box: any) => box.checked = false);
    }
  };

  // 상세·글쓰기 화면에서 목록으로 돌아오면 다시 불러온다 (2026-11-26 사장님: 상세에서 [삭제]했는데 목록에 그대로 보였음)
  const prevAction = React.useRef(action);
  useEffect(() => {
    const was = prevAction.current;
    prevAction.current = action;
    if (was && !action && isStateRestored) fetchAllVacancies();
  }, [action]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isStateRestored) return;
    fetchAllVacancies();
  }, [currentPage, activeTab, activeFilters, showRegisterForm, excludeOnbid, pageSize, isStateRestored]);

  useEffect(() => {
    const fetchEditData = async () => {
      if (editId && action === "write") {
        const res = await getVacancyDetail(editId);
        if (res.success) setEditingVacancy(res.data);
      } else if (copyId && action === "write") {
        const res = await getVacancyDetail(copyId);
        // id·번호·상태·등록일을 빼면 등록 화면이 "새 공실"로 저장한다 (VacancyRegisterForm 은 editData.id 로 수정/등록을 가른다)
        if (res.success && res.data) {
          const { id: _id, vacancy_no: _no, status: _st, created_at: _at, ...rest } = res.data as any;
          setEditingVacancy(rest);
        }
      } else if (complexParam && action === "write") {
        const res = await fetch(`/api/apt-prices?id=${encodeURIComponent(complexParam)}`).then((r) => r.json()).catch(() => null);
        const c = res?.success ? res.complex : null;
        if (c) {
          const { LAWD_NAMES } = await import("@/utils/aptMapShared");
          const [sido = "", ...rest] = String(LAWD_NAMES[c.lawd_cd] || "").split(" ");
          setEditingVacancy({
            property_type: "아파트·오피스텔", sub_category: c.kind === "offi" ? "오피스텔" : "아파트",
            sido, sigungu: rest.join(" "), dong: c.dong, detail_addr: c.jibun, building_name: c.name,
            lat: c.lat, lng: c.lng, complex_id: c.id,
          });
        } else setEditingVacancy(null);
      } else {
        setEditingVacancy(null);
      }
    };
    fetchEditData();
  }, [editId, copyId, complexParam, action]);

  if (showRegisterForm) {
    // back=sns 처럼 온 곳이 있으면 등록·취소 뒤 그 메뉴로 (뉴스·SNS자동화 [새로 만들기], 2026-10-30 사장님)
    const back = searchParams.get("back") || "";
    const base = role === "realtor" ? "/realty_admin" : role === "user" ? "/user_admin" : "/admin";
    const returnUrl = `${base}?menu=${/^[a-z_]+$/.test(back) ? back : "gongsil"}`;
    return (
      <VacancyRegisterForm
        onBack={() => {
          // 광고등록·수정완료 뒤 목록으로 — router.push 가 무시되어 등록 화면 그대로인 때가 있었다 (2026-11-06 사장님: "바로 넘어가게")
          //  공실관리 목록이면 브라우저 주소를 바로 바꾼다 (Next 가 주소를 따라 화면을 바꾼다 — 기다림 없음). 다른 메뉴로 돌아갈 때는 router.push
          if (!back || back === "gongsil") window.history.pushState(null, "", returnUrl);
          else router.push(returnUrl);
          // 그래도 등록 화면이면 (아주 드묾) 주소로 다시 연다
          window.setTimeout(() => { if (new URLSearchParams(window.location.search).get("action") === "write") window.location.assign(returnUrl); }, 1500);
        }}
        darkMode={darkMode}
        userRole={role}
        ownerId={ownerId}
        editData={editingVacancy}
        {...(role === "user" && ownerName ? { initialClientName: ownerName } : {})}
        {...(role === "user" && ownerPhone ? { initialClientPhone: ownerPhone } : {})}
      />
    );
  }

  if (action === "detail" && editId) {
    return (
      <VacancyDetailPanel
        vacancyId={editId}
        onBack={() => {
          const path = role === "realtor" ? "/realty_admin" : role === "user" ? "/user_admin" : "/admin";
          router.push(`${path}?menu=gongsil`);
        }}
        onEdit={() => {
          const path = role === "realtor" ? "/realty_admin" : role === "user" ? "/user_admin" : "/admin";
          router.push(`${path}?menu=gongsil&action=write&id=${editId}`);
        }}
      />
    );
  }

  let filteredVacancies = dbVacancies;

  // [☰ 공실등록형] [▦ SNS홍보형] — 제목 바로 뒤 (2026-10-29 사장님: 무엇을 하는 화면인지 보이게)
  const viewSwitch = canCard && (
    <div style={{ display: "flex", padding: 3, gap: 2, borderRadius: 10, background: darkMode ? "#2c2d31" : "#f1f3f5", marginLeft: 6 }}>
      {([["list", "공실등록형", "M4 6h16M4 12h16M4 18h16"], ["card", "SNS홍보형", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"]] as const).map(([k, label, d]) => (
        <button key={k} onClick={() => pickView(k)} aria-pressed={view === k}
          style={{ display: "flex", alignItems: "center", gap: 6, height: 32, padding: "0 12px", border: 0, borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 700,
            background: view === k ? (darkMode ? "#45474d" : "#fff") : "transparent", color: view === k ? textPrimary : textSecondary, boxShadow: view === k ? "0 1px 3px rgba(0,0,0,0.12)" : "none" }}>
          <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
          {label}
        </button>
      ))}
    </div>
  );
  const titleRow = (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, color: textPrimary, margin: 0 }}>공실관리</h1>
      <span style={{ fontSize: 13, color: darkMode ? textSecondary : "#111", fontWeight: 600 }}>(네트워크광고 {counts.광고중}건 / 전체 {counts.전체}건)</span>
      {viewSwitch}
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
        {/* 카드형 찾기 — 주소·건물 이름·광고번호·가격 */}
        {canCard && view === "card" && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, width: 280, height: 38, padding: "0 12px", borderRadius: 10, border: `1px solid ${border}`, background: cardBg }}>
            <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke={textSecondary} strokeWidth={1.8} strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.5" y2="16.5" /></svg>
            <input value={cardQ} onChange={(e) => setCardQ(e.target.value)} placeholder="주소·건물 이름·광고번호 찾기"
              style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: "transparent", fontSize: 14, color: textPrimary }} />
            {cardQ && <button onClick={() => setCardQ("")} aria-label="지우기" style={{ border: 0, background: "transparent", color: textSecondary, cursor: "pointer", fontSize: 14, padding: 0 }}>✕</button>}
          </div>
        )}
      </div>
    </div>
  );

  // 카드형 — 홈과 같은 카드 (오른쪽 클릭 메뉴·☆ 즐겨찾기·홍보현황 그대로)
  if (canCard && view === "card") {
    return (
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 28px 48px", background: bg }}>
        {titleRow}
        <VacancyCardGrid theme={theme} memberId={ownerId} keyword={cardQ} showTypes onMenuChange={(m) => router.push(`?menu=${m}`, { scroll: false })}
          onAdd={() => router.push("?menu=gongsil&action=write", { scroll: false })} />
      </div>
    );
  }

  return (
    <div className={st ? "gs-al" : undefined} style={{ flex: 1, overflowY: "auto", padding: "20px 28px", background: bg }}>
      {st && <StudioListCss colors={{ 광고중: C_GREEN, 광고종료: C_RED, 홈페이지만: ["#1a3a6b", "#e0e7ff"], 임시저장: C_GRAY }} />}
      {/* 타이틀 */}
      {titleRow}

      {/* 필터 검색 바 (독립 컨테이너로 위로 분리) */}
      <div className="gs-al-card" style={{ padding: "16px 24px", background: cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", marginBottom: 20, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" }}>공실광고 번호</label>
          <input type="text" value={searchVacancyNo} onChange={e => setSearchVacancyNo(e.target.value)} onKeyDown={e => { if(e.key === 'Enter') { runSearch(); } }} placeholder="번호 검색" style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", width: 130 }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" }}>1차 카테고리</label>
          <select value={searchPropertyType} onChange={e => { setSearchPropertyType(e.target.value); setSearchSubCategory("전체"); }} style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", minWidth: 100 }}>
            <option value="전체">전체</option>
            {Object.keys(SUB_CATEGORY_MAP).map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" }}>2차 카테고리</label>
          <select value={searchSubCategory} onChange={e => setSearchSubCategory(e.target.value)} style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", minWidth: 100 }}>
            <option value="전체">전체</option>
            {searchPropertyType !== "전체" && SUB_CATEGORY_MAP[searchPropertyType]?.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" }}>거래구분</label>
          <select value={searchType} onChange={e => setSearchType(e.target.value)} style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", minWidth: 80 }}>
            <option value="전체">전체</option><option value="매매">매매</option><option value="전세">전세</option><option value="월세">월세</option>
          </select>
        </div>
        <input type="text" value={searchKeyword} onChange={e => setSearchKeyword(e.target.value)} onKeyDown={e => { if(e.key === 'Enter') { runSearch(); } }} placeholder="주소, 등록자 또는 연락처 검색" style={{ height: 36, padding: "0 12px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", flex: 1, minWidth: 180 }} />
        {role === "admin" && (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "#2563eb", cursor: "pointer", background: darkMode ? "#1e293b" : "#eff6ff", padding: "8px 12px", borderRadius: 8, border: `1px solid ${darkMode ? "#334155" : "#bfdbfe"}`, height: 36, boxSizing: "border-box", whiteSpace: "nowrap" }}>
              <input type="checkbox" checked={excludeOnbid} onChange={e => { setExcludeOnbid(e.target.checked); setCurrentPage(1); }} style={{ accentColor: "#2563eb", cursor: "pointer", margin: 0 }} />
              <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M5 9h14v11H5zM12 9V5M9 14h.01M15 14h.01M2 14h3M19 14h3" /></svg>온비드 매물 제외
            </label>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" }}>보기</label>
          <select value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setCurrentPage(1); }} style={{ height: 36, padding: "0 10px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", minWidth: 90 }}>
            <option value={10}>10개씩</option>
            <option value={20}>20개씩</option>
            <option value={30}>30개씩</option>
            <option value={50}>50개씩</option>
            <option value={100}>100개씩</option>
          </select>
        </div>
        <button type="button" onClick={() => setAdvOpen(o => !o)} aria-expanded={advOpen} className="gs-al-sec" style={{ height: 36, padding: "0 14px", background: advOpen ? (darkMode ? "#1e293b" : "#eef2ff") : (darkMode ? "#2c2d31" : "#fff"), color: advOpen ? (darkMode ? "#c7d2fe" : "#1a3a6b") : textSecondary, border: `1px solid ${advOpen ? (darkMode ? "#334155" : "#c7d2fe") : border}`, borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
          상세검색{advCount(activeFilters.adv) > 0 && <span style={{ minWidth: 18, height: 18, padding: "0 5px", borderRadius: 9, background: "#1a3a6b", color: "#fff", fontSize: 11, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{advCount(activeFilters.adv)}</span>}
          <span aria-hidden style={{ fontSize: 10 }}>{advOpen ? "▲" : "▼"}</span>
        </button>
        <button onClick={() => { runSearch(); }} className="gs-al-pri" style={{ height: 36, padding: "0 18px", background: darkMode ? "#2c2d31" : "#374151", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>검색</button>
        <button onClick={() => { setSearchVacancyNo(""); setSearchType("전체"); setSearchKeyword(""); setSearchPropertyType("전체"); setSearchSubCategory("전체"); setAdv(EMPTY_ADV); setActiveFilters({ vacancyNo: "", type: "전체", keyword: "", propertyType: "전체", subCategory: "전체", adv: EMPTY_ADV }); setActiveTab("전체"); setCurrentPage(1); sessionStorage.removeItem("vacancy_search_state"); }} className="gs-al-sec" style={{ height: 36, padding: "0 14px", background: darkMode ? "#2c2d31" : "#fff", color: textSecondary, border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>초기화</button>
        {/* 상세검색 칸 — [상세검색 ▼]로 열고 닫음 (2026-12-09 사장님). 금액은 만원, 면적은 평으로 입력 → 서버에서 ㎡로 바꿔 찾음 */}
        {advOpen && (() => {
          const fld = { height: 34, padding: "0 10px", border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, color: textPrimary, background: darkMode ? "#2c2d31" : "#fff", outline: "none", boxSizing: "border-box" as const };
          const lab = { fontSize: 13, fontWeight: 600, color: textSecondary, whiteSpace: "nowrap" as const, width: 92, flexShrink: 0 };
          const unit = { fontSize: 12, color: textSecondary, whiteSpace: "nowrap" as const };
          const set = (k: keyof VacancyAdvSearch, v: string) => setAdv(a => ({ ...a, [k]: v }));
          const onEnter = (e: React.KeyboardEvent) => { if (e.key === "Enter") runSearch(); };
          const rng = (label: string, lo: keyof VacancyAdvSearch, hi: keyof VacancyAdvSearch, u: string) => (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={lab}>{label}</span>
              <input inputMode="decimal" value={adv[lo] || ""} onChange={e => set(lo, e.target.value.replace(/[^0-9.]/g, ""))} onKeyDown={onEnter} style={{ ...fld, width: 84 }} />
              <span style={unit}>~</span>
              <input inputMode="decimal" value={adv[hi] || ""} onChange={e => set(hi, e.target.value.replace(/[^0-9.]/g, ""))} onKeyDown={onEnter} style={{ ...fld, width: 84 }} />
              <span style={unit}>{u}</span>
            </div>
          );
          const pick = (label: string, k: keyof VacancyAdvSearch, opts: [string, string][]) => (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={lab}>{label}</span>
              <select value={adv[k] || "전체"} onChange={e => set(k, e.target.value)} style={{ ...fld, width: 196 }}>
                {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </div>
          );
          return (
            <div style={{ flexBasis: "100%", marginTop: 4, paddingTop: 16, borderTop: `1px dashed ${border}`, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: "12px 24px" }}>
              {rng("보증금", "depositMin", "depositMax", "만원")}
              {rng("월세", "rentMin", "rentMax", "만원")}
              {rng("매매가", "priceMin", "priceMax", "만원")}
              {rng("전용면적", "exMin", "exMax", "평")}
              {rng("공급면적", "supMin", "supMax", "평")}
              {pick("층", "floor", [["전체", "전체"], ["지하", "지하"], ["1층", "1층"], ["2층이상", "2층 이상"]])}
              {pick("방 수", "rooms", [["전체", "전체"], ["1", "1개"], ["2", "2개"], ["3", "3개"], ["4", "4개 이상"]])}
              {pick("중개보수", "commission", [["전체", "전체"], ...ADV_COMMISSIONS.map(c => [c, c] as [string, string])])}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, gridColumn: "-2 / -1" }}>
                <span style={{ fontSize: 12, color: textSecondary }}>1평 = 3.3058㎡</span>
                <button type="button" onClick={() => setAdv(EMPTY_ADV)} className="gs-al-sec" style={{ height: 34, padding: "0 12px", background: darkMode ? "#2c2d31" : "#fff", color: textSecondary, border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>조건 지우기</button>
                <button type="button" onClick={runSearch} className="gs-al-pri" style={{ height: 34, padding: "0 18px", background: darkMode ? "#2c2d31" : "#374151", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>이 조건으로 검색</button>
              </div>
            </div>
          );
        })()}
      </div>

      <div className="gs-al-card" style={{ background: cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", overflow: "hidden" }}>
        {/* 필터 탭 */}
        <div className="gs-al-tabs" style={{ display: "flex", borderBottom: `1px solid ${border}`, background: darkMode ? "#2c2d31" : "#fafafa", padding: "0 16px" }}>
          {["전체", "광고중", "광고종료", "홈페이지만", "임시저장"].map(tab => {
            let count = counts[tab as keyof typeof counts] || 0;

            return (
              <button key={tab} className={activeTab === tab ? "gs-al-tab on" : "gs-al-tab"} onClick={() => {
                setActiveTab(tab);
                setActiveFilters({ vacancyNo: "", type: "전체", keyword: "", propertyType: "전체", subCategory: "전체" });
                setSearchVacancyNo(""); setSearchType("전체"); setSearchKeyword(""); setSearchPropertyType("전체"); setSearchSubCategory("전체");
                setCurrentPage(1);
              }}
                style={{ border: "none", background: "none", padding: "16px 20px", fontSize: 14, fontWeight: activeTab === tab ? 800 : 600, color: activeTab === tab ? "#3b82f6" : textSecondary, borderBottom: activeTab === tab ? "3px solid #3b82f6" : "3px solid transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                {tab === "광고중" ? "네트워크광고" : tab}
                <span className="gs-al-cnt" data-k={tab} style={{ 
                  background: tab === "전체" ? "#e5e7eb" : tab === "광고중" ? "#10b981" : tab === "광고종료" ? "#ef4444" : tab === "홈페이지만" ? "#1a3a6b" : tab === "임시저장" ? "#9ca3af" : "#ef4444",
                  color: tab === "전체" ? "#4b5563" : "#fff", padding: "2px 8px", borderRadius: 10, fontSize: 11, fontWeight: 700 
                }}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* 액션 버튼 영역 */}
        <div style={{ padding: "16px 24px", borderBottom: `1px solid ${border}`, display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => {
            const path = role === "realtor" ? "/realty_admin" : role === "user" ? "/user_admin" : "/admin";
            router.push(`${path}?menu=gongsil&action=write`);
          }} className="gs-al-pri" style={{ height: 36, padding: "0 16px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>{st ? <><Ico d={ICON.building} />공실광고 등록</> : "+ 공실광고 등록"}</button>

          <button onClick={async () => {
             const checked = Array.from(document.querySelectorAll('.vacancy-checkbox:checked')).map((el: any) => el.value);
             if (checked.length === 0) { alert("삭제할 공실광고를 선택하세요."); return; }
             if (confirm(`선택한 ${checked.length}건의 공실광고를 삭제하시겠습니까?`)) {
               for (const id of checked) { await deleteVacancy(id); }
               fetchAllVacancies();
             }
          }} className="gs-al-sec" style={{ height: 36, padding: "0 16px", background: darkMode ? "#2c2d31" : "#fff", color: textPrimary, border: `1px solid ${border}`, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
            선택삭제
          </button>
        </div>

        {/* 데이터 테이블 */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 1100 }}>
            <thead>
              <tr style={{ background: darkMode ? "#2c2d31" : "#f9fafb" }}>
                <th style={{ padding: "12px 4px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 30 }}>
                  <input type="checkbox" style={{ accentColor: "#3b82f6" }} onChange={e => {
                     const allBoxes = document.querySelectorAll('.vacancy-checkbox');
                     allBoxes.forEach((box: any) => box.checked = e.target.checked);
                  }} />
                </th>
                <th style={{ padding: "12px 4px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 50, whiteSpace: "nowrap" }}>번호</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 140, whiteSpace: "nowrap" }}>1차 매물카테고리</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 120, whiteSpace: "nowrap" }}>2차 매물카테고리</th>
                <th style={{ padding: "12px 4px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 90, whiteSpace: "nowrap" }}>광고설정</th>
                <th style={{ padding: "12px 10px", textAlign: "left", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: "auto" }}>주소 / 연락처</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 70, whiteSpace: "nowrap" }}>거래</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 140, whiteSpace: "nowrap" }}>금액</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 140, whiteSpace: "nowrap" }}>방수/면적(m²)/층</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 80, whiteSpace: "nowrap" }}>최초등록</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 130, whiteSpace: "nowrap" }}>등록자/연락처</th>
                <th style={{ padding: "12px 10px", textAlign: "center", fontWeight: 700, color: textSecondary, fontSize: 14, borderBottom: `2px solid ${darkMode ? "#555" : "#e5e7eb"}`, width: 160, whiteSpace: "nowrap" }}>관리</th>
              </tr>
            </thead>
            <tbody>
              {filteredVacancies.length === 0 ? (
                <tr><td colSpan={12} style={{ padding: 40, textAlign: "center", color: textSecondary, fontSize: 14 }}>조건에 맞는 공실이 없습니다.</td></tr>
              ) : filteredVacancies.map((row, idx) => {
                  const formatAmount = (amt: number) => {
                  if (!amt) return "0";
                  const m = Math.round(amt / 10000);
                  if (m === 0) return "0";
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
                    if (rest) result += result ? " " + rest : rest;
                    if (e === 0 && c === 0 && rem > 0) result += "만";
                  }
                  return result || "0";
                };
                
                const priceText = row.trade_type === "매매" || row.trade_type === "전세" 
                  ? formatAmount(row.deposit) 
                  : `${formatAmount(row.deposit)}/${formatAmount(row.monthly_rent)}`;
                const addrText = [
                  row.dong,
                  row.detail_addr,
                  row.building_name,
                  row.apt_dong ? (row.apt_dong.includes("동") ? row.apt_dong : `${row.apt_dong}동`) : "",
                  row.hosu ? (row.hosu.includes("호") ? row.hosu : `${row.hosu}호`) : ""
                ].filter(Boolean).join(" ") || [row.sido, row.sigungu, row.dong].filter(Boolean).join(" ");
                const dateStr = row.created_at ? new Date(row.created_at).toLocaleDateString('ko-KR', { timeZone: "Asia/Seoul", month: '2-digit', day: '2-digit' }) : "";
                const isActive = row.status === 'ACTIVE';
                const isPending = row.status === 'PENDING';
                const daysSinceCreated = row.created_at ? Math.floor((Date.now() - new Date(row.created_at).getTime()) / 86400000) : 0;
                const ownerInfo = row.members || {};
                const agencyData = Array.isArray(ownerInfo.agencies) ? ownerInfo.agencies[0] : ownerInfo.agencies;
                const agencyName = agencyData?.name || "";
                const ownerRole = ownerInfo.role || row.owner_role;
                const canToggleStatus = true; // 모든 역할에서 광고 ON/OFF 가능

                return (
                  <tr key={row.id} style={{ borderBottom: `1px solid ${darkMode ? "#333" : "#f3f4f6"}`, transition: "background 0.15s" }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = darkMode ? "#3a3b3f" : "#f1f3f5"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <td style={{ padding: "16px 4px", textAlign: "center", verticalAlign: "middle" }}>
                      <input type="checkbox" className="vacancy-checkbox" value={row.id} style={{ accentColor: "#3b82f6" }} />
                    </td>
                    <td style={{ padding: "16px 4px", textAlign: "center", verticalAlign: "middle", fontSize: 13, color: textSecondary }}>
                      {row.vacancy_no || '-'}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, fontWeight: 600, color: textPrimary, whiteSpace: "nowrap" }}>{row.property_type || "-"}</td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, fontWeight: 600, color: textPrimary, whiteSpace: "nowrap" }}>{row.sub_category || "-"}</td>
                    <td style={{ padding: "16px 4px", textAlign: "center", verticalAlign: "middle" }}>
                      {canToggleStatus ? (
                        row.status === 'DRAFT' ? (
                          <span className="gs-al-badge" data-k="임시저장" style={{ display: "inline-block", padding: "4px 8px", borderRadius: 4, background: "#9ca3af", color: "#fff", fontWeight: 700, fontSize: 12 }}>임시저장</span>
                        ) : (
                          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                            {/* 누르면 [광고중 · 홈페이지만 · 광고종료] 중에서 고른다 (2026-11-04 사장님: 등록은 예전 두 칸 그대로, 홈페이지만은 목록에서) */}
                            {statusMenu === row.id && typeof document !== "undefined" && createPortal(<>
                              <div onClick={() => setStatusMenu(null)} style={{ position: "fixed", inset: 0, zIndex: 9990 }} />
                              <div style={{ position: "fixed", top: menuAt.y, left: menuAt.x, transform: "translateX(-50%)", zIndex: 9991, minWidth: 150, padding: 6, borderRadius: 10, background: cardBg, border: `1px solid ${border}`, boxShadow: "0 8px 24px rgba(0,0,0,0.14)", display: "flex", flexDirection: "column", gap: 4 }}>
                                {([
                                  { k: "광고중", c: "#10b981", d: "공실뉴스 지도·목록 + 다른 부동산 홈페이지에 광고" },
                                  { k: "홈페이지만", c: "#1a3a6b", d: "내 공실홈페이지에만 (공실뉴스부동산)" },
                                  { k: "광고종료", c: "#ef4444", d: "광고를 내립니다" },
                                ] as const).map((o) => (
                                  <button key={o.k} type="button" onClick={() => void setAdState(row, o.k)}
                                    style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, padding: "8px 10px", borderRadius: 8, border: 0, cursor: "pointer", background: "transparent", textAlign: "left" }}>
                                    <span style={{ fontSize: 12.5, fontWeight: 800, color: "#fff", background: o.c, padding: "2px 8px", borderRadius: 4 }}>{o.k === "광고중" ? "네트워크광고" : o.k}</span>
                                    <span style={{ fontSize: 11.5, color: textSecondary }}>{o.d}</span>
                                  </button>
                                ))}
                              </div>
                            </>, document.body)}
                            <button onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenuAt({ x: r.left + r.width / 2, y: r.bottom + 6 }); setStatusMenu(statusMenu === row.id ? null : row.id); }} className="gs-al-badge" data-k={isActive ? (isHomepageOnly(row) ? "홈페이지만" : "광고중") : "광고종료"} title={isActive && isHomepageOnly(row) ? "내 공실홈페이지에만 보여요 (공실뉴스 지도·목록에는 안 보임)" : undefined} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 8px", borderRadius: 4, border: "none", cursor: "pointer", background: isActive ? (isHomepageOnly(row) ? "#1a3a6b" : "#10b981") : "#ef4444", color: "#fff", fontWeight: 700, fontSize: 12 }}>
                              {isActive && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>}
                              {isActive ? (isHomepageOnly(row) ? "홈페이지만" : "네트워크광고") : "광고종료"}
                            </button>
                            <span style={{ fontSize: 11, color: textSecondary }}>{daysSinceCreated}일</span>
                          </div>
                        )
                      ) : (
                        row.status === 'DRAFT' ? (
                          <span className="gs-al-badge" data-k="임시저장" style={{ display: "inline-block", padding: "4px 8px", borderRadius: 4, background: "#9ca3af", color: "#fff", fontWeight: 700, fontSize: 12 }}>임시저장</span>
                        ) : isActive ? (
                          <span className="gs-al-badge" data-k={isHomepageOnly(row) ? "홈페이지만" : "광고중"} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 8px", borderRadius: 4, background: isHomepageOnly(row) ? "#1a3a6b" : "#10b981", color: "#fff", fontWeight: 700, fontSize: 12 }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                            {isHomepageOnly(row) ? "홈페이지만" : "네트워크광고"}
                          </span>
                        ) : (
                          <span className="gs-al-badge" data-k="광고종료" style={{ display: "inline-block", padding: "4px 8px", borderRadius: 4, background: "#ef4444", color: "#fff", fontWeight: 700, fontSize: 12 }}>광고종료</span>
                        )
                      )}
                      <div style={{ fontSize: 13, color: textSecondary, marginTop: 4, fontWeight: 600 }}>{daysSinceCreated}일</div>
                    </td>
                    <td style={{ padding: "16px 10px", verticalAlign: "middle", cursor: "pointer", minWidth: 200 }} onClick={() => {
                      const path = role === "realtor" ? "/realty_admin" : role === "user" ? "/user_admin" : "/admin";
                      router.push(`${path}?menu=gongsil&action=detail&id=${row.id}`);
                    }}>
                      <div style={{ fontWeight: 700, color: textPrimary, fontSize: 15, marginBottom: 4 }}>{addrText}</div>
                      <div style={{ fontSize: 14, color: textSecondary }}>{row.client_phone || ""}</div>
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, fontWeight: 700, color: darkMode ? "#9ca3af" : "#4b5563", whiteSpace: "nowrap" }}>
                      {row.trade_type || "-"}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle" }}>
                      <span style={{ color: darkMode ? "#fca5a5" : "#ef4444", fontWeight: 800, fontSize: 15 }}>{priceText}</span>
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textSecondary }}>
                      {row.trade_type === "매매" && ((row.property_type === "빌라·주택" && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(row.sub_category)) || (row.property_type === "상가·사무실·건물·공장·토지" && ["건물/빌딩", "공장/창고"].includes(row.sub_category))) ? (
                        `연면적 ${row.supply_m2 ? `${row.supply_m2}m²` : "-"}`
                      ) : (
                        `${row.room_count || "-"} / ${row.exclusive_m2 ? `${row.exclusive_m2}m²` : "m²"} / ${row.current_floor || "-"}`
                      )}
                    </td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle", fontSize: 14, color: textSecondary }}>{dateStr}</td>
                    <td style={{ padding: "16px 10px", textAlign: "center", verticalAlign: "middle" }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: textPrimary, marginBottom: 2 }}>{ownerInfo.name || row.client_name || ownerName || "미상"}</div>
                      <div style={{ fontSize: 13, color: textSecondary, fontWeight: 600, marginTop: 2, marginBottom: role === "admin" ? 4 : 0 }}>
                        {ownerInfo.phone || ownerInfo.cellphone || row.client_phone || ownerPhone || "연락처 미상"}
                      </div>
                      {role === "admin" && (
                        <div style={{ fontSize: 12, padding: "2px 6px", borderRadius: 4, display: "inline-block", background: ownerRole === 'REALTOR' ? '#dbeafe' : ownerRole === 'ADMIN' ? '#fce7f3' : '#f3f4f6', color: ownerRole === 'REALTOR' ? '#1e40af' : ownerRole === 'ADMIN' ? '#be185d' : '#374151', fontWeight: 600 }}>
                          {ownerRole === 'REALTOR' ? (agencyName ? `부동산 (${agencyName})` : '부동산') : ownerRole === 'ADMIN' ? '관리자' : '일반'}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "12px 10px", textAlign: "center", verticalAlign: "middle" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
                        {role === "admin" && ownerRole === "REALTOR" ? (
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            <span style={{ height: 30, padding: "0 12px", background: "#f3f4f6", color: "#9ca3af", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 4, fontSize: 12, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}>
                              <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, verticalAlign: "-2px", marginRight: 4 }}><path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4" /></svg>열람불가
                            </span>
                            <button onClick={async () => {
                              if (!confirm("이 공실을 삭제하시겠습니까?")) return;
                              const res = await deleteVacancy(row.id);
                              if (res.success) fetchAllVacancies();
                            }} style={{ height: 30, padding: "0 12px", background: darkMode ? "#2c2d31" : "#fff", color: "#9ca3af", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 4, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", flexShrink: 0 }}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                              삭제
                            </button>
                          </div>
                        ) : (
                          <>
                            <div style={{ display: "flex", gap: 6, justifyContent: "center", width: "100%" }}>
                              {(() => {
                                const hasReport = (flyerMap[row.id] || { report: false }).report;
                                const hasFlyer = (flyerMap[row.id] || { flyer: false }).flyer;

                                return (
                                  <div style={{ display: 'flex', gap: '4px' }}>
                                      <button 
                                        onClick={() => openMarketingIn(row.id, "report")}
                                        style={{ 
                                          height: 30, 
                                          padding: "0 10px", 
                                          background: hasReport ? (darkMode ? "#1e3a8a" : "#eff6ff") : (darkMode ? "#2a2d35" : "#f3f4f6"), 
                                          color: hasReport ? (darkMode ? "#93c5fd" : "#1d4ed8") : (darkMode ? "#7c8ba1" : "#8a94a6"), 
                                          border: hasReport ? `1px solid ${darkMode ? "#1e40af" : "#bfdbfe"}` : `1px solid ${darkMode ? "#444" : "#e5e7eb"}`, 
                                          borderRadius: 4, 
                                          fontSize: 12, 
                                          fontWeight: 700, 
                                          cursor: "pointer", 
                                          display: "flex", 
                                          alignItems: "center", 
                                          gap: 4, 
                                          whiteSpace: "nowrap", 
                                          flexShrink: 0,
                                          transition: "all 0.15s"
                                        }}
                                        onMouseEnter={(e) => { 
                                          e.currentTarget.style.background = hasReport 
                                            ? (darkMode ? "#1e40af" : "#dbeafe") 
                                            : (darkMode ? "#343842" : "#e5e7eb"); 
                                        }}
                                        onMouseLeave={(e) => { 
                                          e.currentTarget.style.background = hasReport 
                                            ? (darkMode ? "#1e3a8a" : "#eff6ff") 
                                            : (darkMode ? "#2a2d35" : "#f3f4f6"); 
                                        }}
                                        title={hasReport ? "AI 물건보고서 완성됨 (클릭하여 편집/수정)" : "AI 물건보고서 미작성 (클릭하여 제작)"}
                                      >
                                        {st && <Ico size={13} d={ICON.report} />}AI물건보고서
                                      </button>

                                    {/* [온라인전단지] 다시 (2026-10-29 사장님: 웹·앱 모두, AI물건보고서와 SNS뉴스발행 사이) — 온라인전단지 도구 */}
                                    <button
                                      onClick={() => openMarketingIn(row.id, "flyer")}
                                      style={{ height: 30, padding: "0 10px", borderRadius: 4, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, display: "flex", alignItems: "center", gap: 4,
                                        background: hasFlyer ? (darkMode ? "#14532d" : "#f0fdf4") : (darkMode ? "#2a2d35" : "#f3f4f6"),
                                        color: hasFlyer ? (darkMode ? "#86efac" : "#15803d") : (darkMode ? "#7c8ba1" : "#8a94a6"),
                                        border: hasFlyer ? `1px solid ${darkMode ? "#166534" : "#bbf7d0"}` : `1px solid ${darkMode ? "#444" : "#e5e7eb"}` }}
                                      title={hasFlyer ? "온라인전단지 완성됨 (클릭하여 편집/수정)" : "온라인전단지 미작성 (클릭하여 제작)"}
                                    >
                                      {st && <Ico size={13} d={ICON.poster} />}온라인전단지
                                    </button>

                                    {/* [SNS뉴스발행] — 기사 초안 + SNS 글, 무료는 블로그 한 달 3건 (2026-11-04) */}
                                    {role !== "user" && (
                                      <button
                                        onClick={() => openSnsIn(row)}
                                        style={{ height: 30, padding: "0 10px", background: darkMode ? "#3b2412" : "#fff7ed", color: "#ea580c", border: `1px solid ${darkMode ? "#7c2d12" : "#fdba74"}`, borderRadius: 4, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, display: "flex", alignItems: "center", gap: 4 }}
                                        title="이 공실로 공실뉴스 기사 초안과 인스타그램·스레드·페이스북 글 만들기"
                                      >
                                        {st && <Ico size={13} d={ICON.send} />}SNS뉴스발행
                                      </button>
                                    )}


                                    {/* 공실 릴스: 1차는 관리자 시험판 (회원 공개는 REELS_REALTOR_ENABLED + 이 조건 확장) */}
                                    {role === "admin" && (
                                      <button
                                        onClick={() => window.open(`/reels?vacancy_id=${row.id}`, "_blank")}
                                        style={{
                                          height: 30,
                                          padding: "0 10px",
                                          background: darkMode ? "#3b2a12" : "#fff7e6",
                                          color: darkMode ? "#fbbf24" : "#b45309",
                                          border: `1px solid ${darkMode ? "#78350f" : "#fcd34d"}`,
                                          borderRadius: 4,
                                          fontSize: 12,
                                          fontWeight: 700,
                                          cursor: "pointer",
                                          whiteSpace: "nowrap",
                                          flexShrink: 0,
                                        }}
                                        title="이 공실로 세로 릴스 영상 만들기 (관리자 시험판)"
                                      >
                                        릴스 만들기
                                      </button>
                                    )}
                                  </div>
                                );
                              })()}
                              <button onClick={async () => {
                                const path = role === "realtor" ? "/realty_admin" : role === "user" ? "/user_admin" : "/admin";
                                router.push(`${path}?menu=gongsil&action=write&id=${row.id}`);
                              }} className="gs-al-pri" style={{ height: 30, padding: "0 10px", background: darkMode ? "#374151" : "#4b5563", color: "#fff", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", flexShrink: 0 }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                수정
                              </button>
                              <button onClick={async () => {
                                if (!confirm("이 공실을 삭제하시겠습니까?")) return;
                                const res = await deleteVacancy(row.id);
                                if (res.success) fetchAllVacancies();
                              }} className="gs-al-sec gs-al-del" style={{ height: 30, padding: "0 10px", background: darkMode ? "#2c2d31" : "#fff", color: "#9ca3af", border: `1px solid ${darkMode ? "#444" : "#d1d5db"}`, borderRadius: 4, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", flexShrink: 0 }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                삭제
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 페이징 */}
        {totalCount > pageSize && (
          <div style={{ padding: "16px 24px", display: "flex", justifyContent: "center", gap: 4, borderTop: `1px solid ${border}` }}>
            <button 
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              style={{ padding: "6px 12px", border: `1px solid ${border}`, borderRadius: 6, background: darkMode ? "#2c2d31" : "#fff", color: textPrimary, fontSize: 13, fontWeight: 600, cursor: currentPage === 1 ? "not-allowed" : "pointer", opacity: currentPage === 1 ? 0.5 : 1 }}
            >
              이전
            </button>
            {Array.from({ length: Math.ceil(totalCount / pageSize) }).map((_, i) => {
              const pageNum = i + 1;
              const isCurrent = pageNum === currentPage;
              return (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  style={{
                    width: 32,
                    height: 32,
                    border: isCurrent ? "none" : `1px solid ${border}`,
                    borderRadius: 6,
                    background: isCurrent ? "#3b82f6" : (darkMode ? "#2c2d31" : "#fff"),
                    color: isCurrent ? "#fff" : textPrimary,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.15s"
                  }}
                >
                  {pageNum}
                </button>
              );
            })}
            <button 
              disabled={currentPage === Math.ceil(totalCount / pageSize)}
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(totalCount / pageSize)))}
              style={{ padding: "6px 12px", border: `1px solid ${border}`, borderRadius: 6, background: darkMode ? "#2c2d31" : "#fff", color: textPrimary, fontSize: 13, fontWeight: 600, cursor: currentPage === Math.ceil(totalCount / pageSize) ? "not-allowed" : "pointer", opacity: currentPage === Math.ceil(totalCount / pageSize) ? 0.5 : 1 }}
            >
              다음
            </button>
          </div>
        )}
      </div>
      {snsNewsTarget && <WebSnsNewsModal vacancyId={snsNewsTarget.id} vacancyTitle={snsNewsTarget.title} darkMode={darkMode} onClose={() => setSnsNewsTarget(null)} />}
    </div>
  );
}
