import React from "react";
import { getAreaUnit, type AreaUnit } from "@/utils/areaUnitStore";

// 카테고리 설정 데이터
export const CATEGORY_CONFIG: Record<string, { name: string; pills: string[]; basicFilters: string[]; detailFilters: string[]; showToggle: boolean; pillStyle?: string }> = {
  all: { name: "전체", pills: [], basicFilters: [], detailFilters: [], showToggle: false },
  apart: { name: "아파트·오피스텔", pills: ["아파트", "오피스텔", "기타"], basicFilters: ["거래유형"], detailFilters: [], showToggle: false },
  villa: { name: "빌라·주택", pills: ["빌라/연립", "단독/다가구", "전원주택"], basicFilters: ["거래유형"], detailFilters: [], showToggle: false },
  one: { name: "원룸·투룸(풀옵션)", pills: ["원룸", "1.5룸", "투룸", "오피스텔만 보기"], basicFilters: ["거래유형"], detailFilters: [], showToggle: false },
  biz: { name: "상가·사무실·공장·토지", pills: ["상가", "사무실", "지식산업센터", "건물/빌딩", "공장/창고", "토지"], basicFilters: ["거래유형"], detailFilters: [], showToggle: false },
  sale: { name: "신축/분양", pills: ["아파트", "오피스텔", "빌라", "도시형생활주택", "생활숙박시설", "상가/업무"], basicFilters: ["거래유형"], detailFilters: [], showToggle: false },
  auction: { name: "경매/공매", pills: ["아파트", "오피스텔", "단독/다가구", "빌라/주택", "상가/근생", "빌딩/사무실", "공장/창고", "토지"], basicFilters: ["거래유형"], detailFilters: [], showToggle: false },
  wish: { name: "MY관심공실", pills: [], basicFilters: [], detailFilters: [], showToggle: false },
};

// 분양권·재건축 알약 — [신축/분양/재건축] 칸 맨 앞 (2026-11-17 사장님).
//  자료는 그대로 아파트·오피스텔(property_type) 의 sub_category(아파트분양권·재건축·재개발 / 오피스텔분양권)
export const RESALE_PILLS = ["분양권·재건축", "오피스텔분양권"];

// 공실열람 칸 나눔 (2026-11-17 사장님 최종) — PC · 모바일 웹 같은 칸·같은 알약:
//  아파트 · 오피스텔 · 빌라/주택 · 원룸투룸(풀옵션) · 사무실·지식산업센터 · 상가 · 빌딩/건물 매매 · 공장/토지/기타 · 신축/분양/재건축
//  (+ 경매/공매 · MY관심공실은 예전 그대로)
//  DB 는 그대로 — property_type · sub_category · trade_type 으로 칸을 정한다 (matchGroupPill).
//  base = 예전 큰 칸(apart·villa·one·biz·sale). PC 상세 검색조건(거래유형·면적·방/욕실·층수·관리비·옵션·테마 등)은 base 것을 쓴다.
//  알약 값은 칸끼리 겹치지 않게 — 같은 글자가 두 칸에 있으면 값 앞에 "통매매:" · "분양:" 을 붙이고 화면에는 떼고 보인다(pillLabel).
export type GroupTabId = "apt" | "offi" | "villa" | "one" | "office" | "shop" | "bldg" | "factory" | "sale";
export const GROUP_TABS: { id: GroupTabId; name: string; base: string; pills: string[] }[] = [
  // [기타] — 아파트·오피스텔 중 아파트·오피스텔·분양권·재건축·도시형생활주택 말고 남은 것 (빠지는 물건이 없게)
  { id: "apt", name: "아파트", base: "apart", pills: ["아파트", "기타"] },
  { id: "offi", name: "오피스텔", base: "apart", pills: ["오피스텔"] },
  { id: "villa", name: "빌라/주택", base: "villa", pills: ["빌라/연립", "단독/다가구", "전원주택", "상가주택"] },
  // 원룸투룸은 전세·월세·단기만 (매매는 빌라/연립으로). "오피스텔만 보기" 는 PC 에만
  { id: "one", name: "원룸투룸(풀옵션)", base: "one", pills: ["원룸", "1.5룸", "투룸", "오피스텔만 보기"] },
  { id: "office", name: "사무실·지식산업센터", base: "biz", pills: ["사무실", "지식산업센터", "건물 통임대"] },
  { id: "shop", name: "상가", base: "biz", pills: ["상가"] },
  // 통으로 사고파는 건물 — 매매만
  { id: "bldg", name: "빌딩/건물 매매", base: "biz", pills: ["통매매:건물", "통매매:다세대", "통매매:단독/다가구", "통매매:상가주택"] },
  { id: "factory", name: "공장/토지/기타", base: "biz", pills: ["공장/창고", "토지"] },
  // 분양권 알약을 고르면 아파트·오피스텔 검색조건 (PC GongsilClient condCategory). 신축 알약은 property_type "분양" 만
  { id: "sale", name: "신축/분양/재건축", base: "sale", pills: [...RESALE_PILLS, "분양:아파트", "분양:오피스텔", "분양:빌라", "분양:도시형생활주택", "분양:생활숙박시설", "분양:상가/업무"] },
];
/** 사실상 한 종류뿐인 칸 — 2차 알약(✓전체선택 포함)을 숨기고 늘 그 칸 알약 전부로 고른다 (2026-11-17 사장님, PC) */
export const SINGLE_TYPE_GROUPS: GroupTabId[] = ["apt", "offi", "shop"];
export const groupTabsOf = (base: string) => GROUP_TABS.filter((t) => t.base === base);
export const getGroupTab = (id: string | null | undefined) => GROUP_TABS.find((t) => t.id === id);
/** 원룸투룸(풀옵션) 칸 알약 — 이 칸만 고르면 거래유형에서 매매를 뺀다 */
export const ONE_ROOM_PILLS = ["원룸", "1.5룸", "투룸", "오피스텔만 보기"];
/** 통건물(건물 통임대 · 빌딩/건물 매매) 알약인가 — 건물 쪽 테마·옵션용 */
export const isWholeBuildingPill = (p: string) => p === "건물 통임대" || p.startsWith("통매매:") || p === "건물/빌딩";

// ── 상세 검색조건 고르기 (2026-11-17) ──
//  알약마다 어느 검색조건 묶음을 쓰나: apart(아파트·오피스텔) · villa(빌라·주택) · one(원룸·투룸) · biz(상가·사무실·건물·공장·토지) · sale(분양)
//  분양권·재건축 · 오피스텔분양권은 신축/분양/재건축 칸에 있어도 apart 조건
export type ConditionSet = "apart" | "villa" | "one" | "biz" | "sale";
const BASE_TO_CONDITION: Record<string, ConditionSet> = { apart: "apart", villa: "villa", one: "one", biz: "biz", sale: "sale" };
export const PILL_CONDITION: Record<string, ConditionSet> = Object.fromEntries([
  ...GROUP_TABS.flatMap((g) => g.pills.map((p) => [p, RESALE_PILLS.includes(p) ? "apart" : BASE_TO_CONDITION[g.base]])),
  // 예전 저장값
  ["건물/빌딩", "biz"], ["빌딩/사무실", "biz"], ["빌라", "sale"], ["도시형생활주택", "sale"], ["생활숙박시설", "sale"], ["상가/업무", "sale"],
]);
/** 고른 알약들이 쓰는 검색조건 묶음 (모바일: 여러 묶음이면 합쳐서 보인다) */
export const conditionSetsOf = (pills: string[]) => new Set(pills.map((p) => PILL_CONDITION[p]).filter(Boolean) as ConditionSet[]);
/** PC 상세 검색조건을 가져올 큰 칸 — 신축/분양/재건축에서 분양권 알약이 하나라도 있으면 apart(분양 조건이 그 안에 다 들어 있음) */
export const pcConditionCategory = (activeCategory: string, pills: string[]) =>
  activeCategory === "sale" && pills.some((p) => RESALE_PILLS.includes(p)) ? "apart" : activeCategory;
/** PC 상세 검색조건 칸 목록 (예전 GongsilClient getWizardTabs 그대로 옮김) */
export function pcWizardTabs(cat: string): string[] {
  if (cat === "apart") return ["거래유형", "면적", "사용승인일", "세대수", "방/욕실수", "방향", "기타옵션", "등록자", "중개보수", "테마"];
  if (cat === "villa") return ["거래유형", "면적", "사용승인일", "방/욕실수", "방향", "기타옵션", "등록자", "중개보수", "테마"]; // 빌라·주택은 세대수로 찾지 않는다
  if (cat === "one") return ["거래유형", "면적", "방/욕실수", "방향", "관리비", "기타옵션", "등록자", "중개보수", "테마"];
  if (cat === "biz") return ["거래유형", "면적", "층수", "관리비", "주차", "기타옵션", "등록자", "중개보수", "테마"];
  if (cat === "sale") return ["거래유형", "면적", "세대수", "등록자", "중개보수", "테마"];
  if (cat === "auction") return ["감정가", "최저입찰가", "할인율", "유찰횟수", "입찰일"];
  return ["거래유형", "면적", "사용승인일", "세대수", "방/욕실수", "방향", "기타옵션", "등록자", "중개보수", "테마"];
}
/**
 * 거래유형 고르기에 보일 항목 — 원룸투룸(풀옵션) 알약만 골랐으면 매매 빼고, 빌딩/건물 매매 알약만 골랐으면 매매만.
 *  (아무것도 안 골랐거나 다른 칸이 섞이면 전부)
 */
export function tradeTypesFor(pills: string[], all: string[] = ["매매", "전세", "월세", "단기"]): string[] {
  if (pills.length === 0) return all;
  if (pills.every((p) => ONE_ROOM_PILLS.includes(p))) return all.filter((t) => t !== "매매");
  if (pills.every((p) => p.startsWith("통매매:"))) return all.filter((t) => t === "매매");
  return all;
}

/** PC 기타옵션 목록 — 상세검색 창과 3줄 칩 작은 창이 같이 쓴다 (예전 GongsilFilterPanel 안 목록 그대로 옮김) */
export function pcOptionList(cat: string, pills: string[]): string[] {
  if (cat === "apart") return ["시스템에어컨", "세탁기", "건조기", "빌트인냉장고", "식기세척기", "인덕션", "붙박이장", "침대", "TV", "비데", "도어락", "무인택배함"];
  if (cat === "one") return ["에어컨", "세탁기", "냉장고", "가스레인지/인덕션", "전자레인지", "침대", "옷장", "책상", "신발장", "도어락"];
  if (cat === "villa") return ["에어컨", "세탁기", "냉장고", "가스레인지/인덕션", "전자레인지", "침대", "옷장", "책상", "신발장", "도어락", "무인택배함", "CCTV", "엘리베이터"];
  if (cat === "biz") {
    const opts = new Set<string>();
    const isEmpty = pills.length === 0;
    if (isEmpty || pills.includes("상가")) ["천장형에어컨", "내부화장실", "탕비실", "엘리베이터", "개별난방", "테라스", "주차가능", "창고", "환풍시설"].forEach((o) => opts.add(o));
    if (isEmpty || pills.includes("사무실") || pills.some(isWholeBuildingPill)) ["시스템에어컨", "개별난방", "엘리베이터", "내부화장실", "탕비실", "휴게공간", "주차편리", "보안시스템", "회의실"].forEach((o) => opts.add(o));
    if (isEmpty || pills.includes("공장/창고") || pills.includes("지식산업센터") || pills.includes("토지")) ["호이스트", "화물엘리베이터", "동력넉넉", "높은층고(5m이상)", "마당넓음", "대형차량진입", "사무동있음", "기숙사", "크린룸"].forEach((o) => opts.add(o));
    return Array.from(opts);
  }
  return ["주차가능", "엘리베이터"];
}

// 알약 글자만 바꿔 보이는 것 (값은 그대로)
export const PILL_LABEL: Record<string, string> = { "빌라/연립": "빌라/연립(다세대)" };
export const pillLabel = (p: string) => PILL_LABEL[p] || p.replace(/^(통매매|분양):/, "");

export const DANDOK_SUBS = ["단독/다가구", "단독", "다가구"];
export const BUILDING_SUBS = ["건물/빌딩", "건물", "빌딩/건물", "빌딩"];
const VILLA_SUBS = ["빌라/연립", "빌라", "연립", "다세대", "다세대(통매매)"];
const APT_RESALE_SUBS = ["아파트분양권", "재건축", "재개발"];
// 예전 신축/분양 알약(모바일 저장값) — 앞에 "분양:" 없이 저장된 것
const LEGACY_SALE_PILLS = ["빌라", "도시형생활주택", "생활숙박시설", "상가/업무"];
type GroupVacancy = { property_type?: string | null; sub_category?: string | null; trade_type?: string | null; themes?: unknown };
/** 통건물 매매 — 단독/다가구 매매 · 상가주택 매매 · 다세대(통매매) · 건물/빌딩 매매 ([빌딩/건물 매매] 칸) */
export const isWholeHouseSale = (v: GroupVacancy) =>
  v.sub_category === "다세대(통매매)" ||
  (v.trade_type === "매매" && (DANDOK_SUBS.includes(String(v.sub_category || "")) || v.sub_category === "상가주택" || BUILDING_SUBS.includes(String(v.sub_category || ""))));

/**
 * 공실열람 알약 하나가 이 공실을 맞히나 — PC · 모바일 웹 같이 쓴다 (2026-11-17 사장님 최종 칸 나눔).
 *  분양(property_type "분양") 물건은 [신축/분양/재건축] 칸에만.
 *  offiTheme: 모바일 [오피스텔] 알약은 예전처럼 테마 "오피스텔" 붙은 물건도 (PC 는 "오피스텔만 보기" 알약이 따로)
 *  fallbackType: 칸에 없는 알약(바로가기로 들어온 sub_category 등)은 이 property_type 안에서 sub_category 로 맞힌다(PC)
 */
export function matchGroupPill(v: GroupVacancy, pill: string, opts: { offiTheme?: boolean; fallbackType?: string } = {}): boolean {
  const sub = String(v.sub_category || "");
  const type = String(v.property_type || "");
  const sale = v.trade_type === "매매";
  const themes = Array.isArray(v.themes) ? (v.themes as unknown[]) : [];
  if (pill.startsWith("분양:")) return type === "분양" && sub === pill.slice(3);
  if (LEGACY_SALE_PILLS.includes(pill)) return type === "분양" && sub === pill;
  if (type === "분양") return false; // 분양 물건은 신축/분양/재건축 칸에만
  switch (pill) {
    // ① 아파트 · 오피스텔
    case "아파트": return sub === "아파트" || (type === "아파트·오피스텔" && !sub);
    case "기타": return type === "아파트·오피스텔" && Boolean(sub) && !["아파트", "오피스텔", ...APT_RESALE_SUBS, "오피스텔분양권", "도시형생활주택"].includes(sub);
    case "오피스텔": return sub === "오피스텔" || (Boolean(opts.offiTheme) && themes.includes("오피스텔"));
    case "분양권·재건축": return APT_RESALE_SUBS.includes(sub);
    case "오피스텔분양권": return sub === "오피스텔분양권";
    // ② 빌라/주택 — 빌라/연립(다세대)에 다세대(통매매) · 도시형생활주택(아파트·오피스텔) · 예전 원룸·투룸 매매도
    case "빌라/연립": return VILLA_SUBS.includes(sub) || (type === "아파트·오피스텔" && sub === "도시형생활주택") || (type === "원룸·투룸(풀옵션)" && sale);
    case "단독/다가구": return DANDOK_SUBS.includes(sub);
    case "전원주택": return sub === "전원주택";
    case "상가주택": return sub === "상가주택";
    // ③ 원룸투룸(풀옵션) — 전세·월세·단기만
    case "원룸": return !sale && (["원룸", "원룸/투룸", "원룸·투룸"].includes(sub) || (type === "원룸·투룸(풀옵션)" && !sub));
    case "1.5룸": case "투룸": return !sale && sub === pill;
    case "오피스텔만 보기": return !sale && type === "원룸·투룸(풀옵션)" && themes.includes("오피스텔");
    // ④ 사무실·지식산업센터 · 상가 · 공장/토지/기타
    case "사무실": return sub === "사무실" || sub === "업무시설";
    case "지식산업센터": return sub === "지식산업센터" || sub === "아파트형공장";
    case "건물 통임대": return BUILDING_SUBS.includes(sub) && !sale;
    case "상가": return sub === "상가" || sub === "근린상가" || sub === "상가건물";
    case "공장/창고": return sub === "공장/창고" || sub === "공장" || sub === "창고";
    case "토지": return sub === "토지" || sub === "대지" || sub === "임야";
    // ⑤ 빌딩/건물 매매 — 매매만
    case "통매매:건물": return sale && BUILDING_SUBS.includes(sub);
    case "통매매:다세대": return sub === "다세대(통매매)";
    case "통매매:단독/다가구": return sale && DANDOK_SUBS.includes(sub);
    case "통매매:상가주택": return sale && sub === "상가주택";
    // 예전 저장값 — [건물/빌딩] 은 거래 무관 건물
    case "건물/빌딩": return BUILDING_SUBS.includes(sub);
    default:
      if (opts.fallbackType !== undefined) return type === opts.fallbackType && sub === pill;
      return sub === pill || type === pill;
  }
}

/**
 * 이 공실이 들어갈 칸과 알약 (물건 바로 열기 · 첫 화면용) — 칸 순서대로 처음 맞는 것.
 *  예: 다세대(통매매) → 빌라/주택, 건물 매매 → 빌딩/건물 매매, 건물 월세 → 사무실·지식산업센터(건물 통임대). 못 찾으면 null(예전 방식)
 */
export function groupOfVacancy(v: GroupVacancy): { group: (typeof GROUP_TABS)[number]; pill: string } | null {
  if (v.trade_type === "경매") return null;
  for (const group of GROUP_TABS) {
    for (const pill of group.pills) {
      if (pill === "오피스텔만 보기") continue;
      if (matchGroupPill(v, pill, { fallbackType: "" })) return { group, pill };
    }
  }
  return null;
}

// 카테고리 키 → DB property_type 매핑
export const CATEGORY_TO_PROPERTY_TYPE: Record<string, string> = {
  apart: "아파트·오피스텔",
  villa: "빌라·주택",
  one: "원룸·투룸(풀옵션)",
  biz: "상가·사무실·건물·공장·토지",
  sale: "분양",
};

// 가격 그리드 버튼 (네이버 부동산 스타일, 단위: 원)
export const PRICE_GRID = [
  { label: "1천", val: 10000000 }, { label: "3천", val: 30000000 }, { label: "5천", val: 50000000 },
  { label: "1억", val: 100000000 }, { label: "2억", val: 200000000 }, { label: "3억", val: 300000000 },
  { label: "4억", val: 400000000 }, { label: "5억", val: 500000000 }, { label: "6억", val: 600000000 },
  { label: "7억", val: 700000000 }, { label: "8억", val: 800000000 }, { label: "9억", val: 900000000 },
  { label: "10억", val: 1000000000 }, { label: "12억", val: 1200000000 }, { label: "15억", val: 1500000000 },
  { label: "20억", val: 2000000000 }, { label: "30억", val: 3000000000 }, { label: "30억~", val: -1 },
];

// 면적 그리드 버튼 (평 단위, 내부에서 ㎡로 환산)
export const AREA_GRID = [
  { label: "10평", m2: 33 }, { label: "20평", m2: 66 }, { label: "30평", m2: 99 }, { label: "40평", m2: 132 },
  { label: "50평", m2: 165 }, { label: "60평", m2: 198 }, { label: "70평", m2: 231 }, { label: "80평", m2: 264 },
  { label: "100평", m2: 330 }, { label: "150평", m2: 495 }, { label: "200평", m2: 660 },
  { label: "300평", m2: 990 }, { label: "500평", m2: 1650 }, { label: "500평~", m2: -1 },
];

// 사용승인일 그리드 (연도 단위, 1960~2026)
export const YEAR_GRID = (() => {
  const years: { label: string; val: number }[] = [];
  for (let y = 1960; y <= 2026; y += 5) {
    years.push({ label: `${y}년`, val: y });
  }
  if (years.length === 0 || years[years.length - 1].val !== 2026) years.push({ label: "2026년", val: 2026 });
  return years;
})();

// 세대수 그리드 (50~4000)
export const UNIT_GRID = [
  { label: "50세대", val: 50 }, { label: "100세대", val: 100 }, { label: "200세대", val: 200 },
  { label: "300세대", val: 300 }, { label: "500세대", val: 500 }, { label: "700세대", val: 700 },
  { label: "1000세대", val: 1000 }, { label: "1500세대", val: 1500 }, { label: "2000세대", val: 2000 },
  { label: "2500세대", val: 2500 }, { label: "3000세대", val: 3000 }, { label: "4000세대", val: 4000 },
];

// 관리비 프리셋 (원)
export const MAINT_PRESETS = [
  { label: "전체", min: 0, max: Infinity },
  { label: "5만 이하", min: 0, max: 50000 },
  { label: "5~10만", min: 50000, max: 100000 },
  { label: "10~20만", min: 100000, max: 200000 },
  { label: "20~30만", min: 200000, max: 300000 },
  { label: "30만 이상", min: 300000, max: Infinity },
];

// 온비드 경공매 물건과 일반 매물의 주소/건물명 중복을 방지하여 깔끔한 타이틀을 반환하는 헬퍼 함수
export const getCleanAddrText = (prop: any) => {
  if (!prop) return "";
  const bldName = prop.building_name || "";
  const dong = prop.dong || "";

  if (prop.trade_type === "경매") {
    return bldName;
  }

  const propType = prop.property_type || "";
  const subCategory = prop.sub_category || "";
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some(t => propType.includes(t) || subCategory.includes(t));

  if (isApt) {
    // 아파트/오피스텔: 동 + sub_category + 건물명 (예: 논현동 아파트 아크로힐스논현)
    return [dong, subCategory, bldName].filter(Boolean).join(" ");
  }

// 그 외: 동 + sub_category (예: 논현동 사무실)
  return [dong, subCategory].filter(Boolean).join(" ") || "공실 매물";
};

// ㎡ 단위 면적을 고른 단위 하나로만 — 기본 '00㎡', [평]을 고르면 '00평'
// 2026-12-10 사장님: 중개대상물 표시·광고 규정 때문에 "㎡ (평)" 같이 적기 없앰, 네이버처럼 바꿔 보기(utils/areaUnit)
// 화면(React)에서는 useAreaUnit() 값을 unit 으로 넘긴다 — 첫 그림이 서버와 같아야 해서
export const formatAreaWithPy = (val: number | string | undefined | null, unit: AreaUnit = getAreaUnit()): string => {
  if (!val) return "";
  const cleaned = typeof val === "string" ? val.replace(/,/g, "").replace(/㎡|m²|m2|평/gi, "").replace(/\s/g, "") /* 단위 글자만 — 예전 [..m2..] 는 숫자 2 까지 지웠음 */ : val;
  const num = typeof cleaned === "string" ? parseFloat(cleaned) : cleaned;
  if (isNaN(num) || num <= 0) return "";
  if (unit === "py") return `${Math.max(1, Math.round(num * 0.3025)).toLocaleString("ko-KR")}평`;
  return `${num.toLocaleString("ko-KR", { maximumFractionDigits: 4 })}㎡`;
};

// 온비드 경공매 물건의 세부 카테고리 정보 및 면적을 안전하게 분석하는 헬퍼 함수 (8대 표준 카테고리 체계)
export const getAuctionInfo = (prop: any) => {
  if (!prop) return { category: "상가/근생", badge: "상가/근생 공매", area: "" };

  let meta = prop.metadata || {};
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta);
    } catch {
      meta = {};
    }
  }

  const scls = meta.cltrUsgSclsCtgrNm || "";
  const mcls = meta.cltrUsgMclsCtgrNm || "";
  const bldName = prop.building_name || "";
  const propType = prop.property_type || "";

  let category = "";

  // 1. 오피스텔 (투자 최우선 자산)
  if (scls.includes("오피스텔") || bldName.includes("오피스텔")) {
    category = "오피스텔";
  }
  // 2. 아파트 (지식산업센터 아파트형공장 제외)
  else if ((scls.includes("아파트") || bldName.includes("아파트")) && !scls.includes("아파트형") && !bldName.includes("아파트형")) {
    category = "아파트";
  }
  // 3. 단독/다가구
  else if (scls.includes("단독") || scls.includes("다가구") || bldName.includes("단독") || bldName.includes("다가구")) {
    category = "단독/다가구";
  }
  // 4. 빌라/주택 (다세대, 연립, 도시형생활주택, 기타주거 등)
  else if (
    scls.includes("빌라") || scls.includes("다세대") || scls.includes("연립") || scls.includes("도시형") || scls.includes("기타주거") ||
    bldName.includes("빌라") || bldName.includes("다세대") || bldName.includes("연립") || bldName.includes("도시형") ||
    (mcls.includes("주거") && !scls.includes("아파트") && !scls.includes("단독") && !scls.includes("다가구"))
  ) {
    category = "빌라/주택";
  }
  // 5. 상가/근생 (근린생활시설, 판매시설, 상가, 점포, 소매점 등)
  else if (
    scls.includes("근린생활") || scls.includes("판매") || scls.includes("상가") || scls.includes("점포") || scls.includes("소매") || scls.includes("상가주택") ||
    bldName.includes("근생") || bldName.includes("상가") || bldName.includes("판매시설")
  ) {
    category = "상가/근생";
  }
  // 6. 공장/창고 (공장, 창고, 제조소, 자동차관련시설 등)
  else if (
    (scls.includes("공장") || scls.includes("창고") || scls.includes("제조") || scls.includes("자동차") || bldName.includes("공장") || bldName.includes("창고") || mcls.includes("산업")) &&
    !scls.includes("지식산업") && !scls.includes("아파트형")
  ) {
    category = "공장/창고";
  }
  // 7. 토지 (임야, 대지, 전, 답, 과수원, 도로, 잡종지 등)
  else if (
    mcls.includes("토지") || scls.includes("토지") || scls.includes("대지") || scls.includes("임야") || scls.includes("전") || scls.includes("답") ||
    scls.includes("잡종지") || scls.includes("과수원") || scls.includes("도로") || scls.includes("목장") || scls.includes("염전") || scls.includes("구거") ||
    scls.includes("하천") || scls.includes("부지") || scls.includes("용지") || bldName.includes("토지") || bldName.includes("임야") || bldName.includes("대지")
  ) {
    category = "토지";
  }
  // 8. 빌딩/사무실 (사무실, 업무시설, 상업용빌딩, 숙박시설, 콘도, 지식산업센터 등)
  else if (
    scls.includes("사무") || scls.includes("업무") || scls.includes("빌딩") || scls.includes("숙박") || scls.includes("콘도") || scls.includes("의료") ||
    scls.includes("지식산업") || scls.includes("아파트형") || bldName.includes("빌딩") || bldName.includes("사무실") || mcls.includes("상가용및업무")
  ) {
    category = "빌딩/사무실";
  }
  // 9. 미분류 폴백
  else {
    if (propType === "아파트·오피스텔") {
      category = bldName.includes("오피스텔") ? "오피스텔" : "아파트";
    } else if (propType === "빌라·주택") {
      category = (bldName.includes("단독") || bldName.includes("다가구")) ? "단독/다가구" : "빌라/주택";
    } else {
      category = "상가/근생";
    }
  }

  const areaVal = meta.bldSqms || meta.landSqms || meta.ldSqms || meta.cltrAr || prop.exclusive_m2;
  const areaText = areaVal ? formatAreaWithPy(areaVal, "m2") : ""; // 목록·말풍선에 쓰여 늘 ㎡ (2026-12-10)

  return {
    category,
    badge: `${category} 공매`,
    area: areaText
  };
};

export const formatAmount = (amt: number) => {
  if (!amt) return "";
  const m = Math.round(amt / 10000);
  if (m === 0) return "";

  const e = Math.floor(m / 10000);
  const r = m % 10000;

  let result = "";
  if (e > 0) {
    result += `${e}억`;
  }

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

export const getPriceText = (row: any) => {
  if (!row) return "";
  if (row.trade_type === "경매") {
    const meta = row.metadata || {};
    const appraisalPrice = meta.appraisal_price || parseInt(meta.apslEvlAmt || "0", 10) || (row.deposit && row.deposit > 100000 ? row.deposit : (row.deposit || 0) * 10000);
    const lowestBidPrice = meta.lowest_bid_price || parseInt(meta.lowstBidPrcIndctCont || "0", 10) || 0;
    const displayPrice = lowestBidPrice > 0 ? lowestBidPrice : appraisalPrice;
    return `경매 ${formatAmount(displayPrice)}`;
  }
  const monthlyManwon = row.monthly_rent ? Math.round(row.monthly_rent / 10000) : 0;
  return row.trade_type === "매매" ? `매매 ${formatAmount(row.deposit)}`
    : row.trade_type === "전세" ? `전세 ${formatAmount(row.deposit)}`
    : `${row.trade_type || '월세'} ${formatAmount(row.deposit)}/${monthlyManwon}만`;
};

// 집합건물 판별 헬퍼
export const isApartmentType = (type: string | undefined) =>
  ['아파트', '오피스텔', '아파트분양권', '오피스텔분양권'].some(t => type?.includes(t));

// 숫자 크기(매물 밀집도)에 따라 마커의 버블 크기와 폰트 크기를 다이내믹하게 결정하는 헬퍼 함수
export const getMarkerDimensions = (count: number) => {
  if (count === 1) {
    return { size: 38, radius: 17, fontSize: 13 };
  } else if (count < 10) {
    return { size: 44, radius: 20, fontSize: 14 };
  } else if (count < 100) {
    return { size: 50, radius: 23, fontSize: 15 };
  } else {
    return { size: 58, radius: 27, fontSize: 17 };
  }
};

// 가격 및 원형 마커 SVG를 줌 레벨과 밀집도에 따라 동적 생성하는 헬퍼 함수
export const getMarkerSvg = (prop: any, group: any[], isSelected: boolean, isZoomedIn: boolean, isAuctionMode: boolean, isHover: boolean = false) => {
  const overlappingCount = group.length;
  const color = isAuctionMode ? "%231a73e8" : "%234b89ff";
  const textVal = overlappingCount.toString();
  const { size, radius, fontSize } = getMarkerDimensions(overlappingCount);

  const svgSize = isHover ? size + 6 : size;
  const center = svgSize / 2;
  const finalRadius = isHover ? radius + 3 : radius;
  const finalFontSize = isHover ? fontSize + 1 : fontSize;

  if (isHover) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}"><circle cx="${center}" cy="${center}" r="${finalRadius}" fill="${color}" stroke="white" stroke-width="2"/><text x="50%25" y="50%25" dy="1px" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="${finalFontSize}" font-weight="bold" font-family="sans-serif">${textVal}</text></svg>`;
  } else {
    if (isSelected) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}"><circle cx="${center}" cy="${center}" r="${finalRadius}" fill="white" stroke="${color}" stroke-width="2"/><text x="50%25" y="50%25" dy="1px" text-anchor="middle" dominant-baseline="middle" fill="${color}" font-size="${finalFontSize}" font-weight="bold" font-family="sans-serif">${textVal}</text></svg>`;
    } else {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}"><circle cx="${center}" cy="${center}" r="${finalRadius}" fill="${color}" stroke="white" stroke-width="2"/><text x="50%25" y="50%25" dy="1px" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="${finalFontSize}" font-weight="bold" font-family="sans-serif">${textVal}</text></svg>`;
    }
  }
};

export const getOptionSvg = (name: string) => {
  if (name.includes("에어컨")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("path", { d: "M4 8h16v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8z" }),
    React.createElement("line", { x1: "8", y1: "16", x2: "8", y2: "20" }),
    React.createElement("line", { x1: "16", y1: "16", x2: "16", y2: "20" }),
    React.createElement("line", { x1: "12", y1: "16", x2: "12", y2: "21" }),
    React.createElement("path", { d: "M4 8V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2" })
  );
  if (name.includes("싱크대") || name.includes("주방")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("rect", { x: "3", y: "10", width: "18", height: "10", rx: "2" }),
    React.createElement("path", { d: "M8 10V6a2 2 0 0 1 4-2a2 2 0 0 1 4 2v4" }),
    React.createElement("line", { x1: "12", y1: "10", x2: "12", y2: "20" }),
    React.createElement("line", { x1: "6", y1: "10", x2: "6", y2: "20" }),
    React.createElement("line", { x1: "18", y1: "10", x2: "18", y2: "20" })
  );
  if (name.includes("옷장") || name.includes("붙박이장")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("rect", { x: "4", y: "4", width: "16", height: "16", rx: "2" }),
    React.createElement("line", { x1: "12", y1: "4", x2: "12", y2: "20" }),
    React.createElement("rect", { x: "8", y: "10", width: "1", height: "4" }),
    React.createElement("rect", { x: "15", y: "10", width: "1", height: "4" })
  );
  if (name.includes("TV") || name.includes("티비")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("rect", { x: "2", y: "7", width: "20", height: "15", rx: "2", ry: "2" }),
    React.createElement("polyline", { points: "17 2 12 7 7 2" })
  );
  if (name.includes("세탁기")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("rect", { x: "5", y: "3", width: "14", height: "18", rx: "2" }),
    React.createElement("circle", { cx: "12", cy: "13", r: "4" }),
    React.createElement("line", { x1: "8", y1: "6", x2: "10", y2: "6" })
  );
  if (name.includes("침대")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("path", { d: "M2 4v16" }),
    React.createElement("path", { d: "M2 8h18a2 2 0 0 1 2 2v10" }),
    React.createElement("path", { d: "M2 17h20" }),
    React.createElement("path", { d: "M6 8v9" })
  );
  if (name.includes("냉장고")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("rect", { x: "5", y: "2", width: "14", height: "20", rx: "2" }),
    React.createElement("line", { x1: "5", y1: "10", x2: "19", y2: "10" }),
    React.createElement("line", { x1: "9", y1: "5", x2: "9", y2: "8" }),
    React.createElement("line", { x1: "9", y1: "13", x2: "9", y2: "16" })
  );
  if (name.includes("보안") || name.includes("도어락")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("rect", { x: "3", y: "11", width: "18", height: "11", rx: "2", ry: "2" }),
    React.createElement("path", { d: "M7 11V7a5 5 0 0 1 10 0v4" })
  );
  if (name.includes("주차")) return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("rect", { x: "3", y: "3", width: "18", height: "18", rx: "2", ry: "2" }),
    React.createElement("path", { d: "M9 17V7h4a3 3 0 0 1 0 6H9" })
  );
  return React.createElement("svg", { width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#222", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" },
    React.createElement("path", { d: "M22 11.08V12a10 10 0 1 1-5.93-9.14" }),
    React.createElement("polyline", { points: "22 4 12 14.01 9 11.01" })
  );
};

/**
 * 상세 표 "동/호수" 칸 (2026-12-10 사장님)
 *  · 부동산 회원(본인 포함)에게: 지금 규칙 그대로 — 등록 때 고른 공개 범위(동/호수공개 등)를 따른다
 *  · 일반인(손님)에게: 아파트·오피스텔은 동을 늘 보여 주고(표시·광고 기준 — 공동주택은 동까지) 호수는 감춘다
 */
export const getDongHosuText = (v: any, forRealtor: boolean): string => {
  const propType = v?.property_type || "";
  const subCategory = v?.sub_category || "";
  const exp = v?.address_exposure;
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some((t) => propType.includes(t) || subCategory.includes(t));
  const isPrivateAddr = !isApt && exp && exp !== "번지공개" && exp !== "지번공개" && exp !== "동/호수공개";
  const showDongHosu = !isPrivateAddr && (exp === "동/호수공개" || exp === "번지공개" || exp === "지번공개" || !exp);
  const dongTxt = v?.apt_dong ? (String(v.apt_dong).includes("동") ? String(v.apt_dong) : `${v.apt_dong}동`) : "";
  if (forRealtor) {
    if (!showDongHosu) return "-";
    return [v?.apt_dong, v?.hosu].filter(Boolean).join(" ") || "-";
  }
  if (isApt) return dongTxt || "-";
  return showDongHosu ? dongTxt || "-" : "-";
};

export const getMaskedAddress = (prop: any) => {
  if (!prop) return "";
  const sido = prop.sido || "";
  const sigungu = prop.sigungu || "";
  const dong = prop.dong || "";
  const detailAddr = prop.detail_addr || "";

  if (prop.trade_type === "경매") {
    return [sido, sigungu, dong, detailAddr].filter(Boolean).join(" ");
  }

  const exp = prop.address_exposure;
  const propType = prop.property_type || "";
  const subCategory = prop.sub_category || "";
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some(t => propType.includes(t) || subCategory.includes(t));

  if (!exp || exp === "번지공개" || exp === "지번공개" || exp === "동/호수공개") {
    return [sido, sigungu, dong, detailAddr].filter(Boolean).join(" ");
  }

  if (exp === "비공개") {
    if (isApt) {
      const bldName = prop.building_name || "";
      return [sido, sigungu, dong, bldName].filter(Boolean).join(" ");
    } else {
      return `${[sido, sigungu, dong].filter(Boolean).join(" ")} (상세주소 비공개)`;
    }
  }

  if (exp === "기본주소만공개") {
    return [sido, sigungu, dong].filter(Boolean).join(" ");
  }

  if (exp === "본번지만공개") {
    let baseAddr = [sido, sigungu, dong].filter(Boolean).join(" ");
    if (detailAddr) {
      const match = detailAddr.match(/^([0-9\-\s가-힣]+)/);
      if (match) {
        const numPart = match[1].trim();
        const mainNum = numPart.split("-")[0].trim();
        if (mainNum) {
          return `${baseAddr} ${mainNum} 일대`;
        }
      }
    }
    return `${baseAddr} 일대`;
  }

  if (exp === "동수공개") {
    let baseAddr = [sido, sigungu, dong].filter(Boolean).join(" ");
    const bldName = prop.building_name || "";
    let aptPart = bldName;

    if (detailAddr) {
      const match = detailAddr.match(/(\d+동)/);
      if (match) {
        aptPart = [bldName, match[1]].filter(Boolean).join(" ");
      }
    }
    return [baseAddr, aptPart].filter(Boolean).join(" ");
  }

  return [sido, sigungu, dong, detailAddr].filter(Boolean).join(" ");
};

interface SubwayStation {
  name: string;
  lat: number;
  lng: number;
}

const SUBWAY_STATIONS: SubwayStation[] = [
  // 강남구
  { name: "강남역", lat: 37.497942, lng: 127.027621 },
  { name: "역삼역", lat: 37.500622, lng: 127.036461 },
  { name: "선릉역", lat: 37.504503, lng: 127.049008 },
  { name: "삼성역", lat: 37.508844, lng: 127.06316 },
  { name: "논현역", lat: 37.511093, lng: 127.021415 },
  { name: "신논현역", lat: 37.504598, lng: 127.02525 },
  { name: "학동역", lat: 37.514229, lng: 127.031656 },
  { name: "언주역", lat: 37.507278, lng: 127.033878 },
  { name: "선정릉역", lat: 37.510297, lng: 127.043958 },
  { name: "삼성중앙역", lat: 37.513011, lng: 127.053282 },
  { name: "봉은사역", lat: 37.514219, lng: 127.060232 },
  { name: "신사역", lat: 37.516334, lng: 127.020114 },
  { name: "압구정역", lat: 37.527072, lng: 127.028461 },
  { name: "압구정로데오역", lat: 37.527381, lng: 127.040546 },
  { name: "청담역", lat: 37.519097, lng: 127.051897 },
  { name: "강남구청역", lat: 37.517179, lng: 127.041243 },
  { name: "학여울역", lat: 37.496587, lng: 127.072899 },
  { name: "대청역", lat: 37.493968, lng: 127.079529 },
  { name: "일원역", lat: 37.483679, lng: 127.08439 },
  { name: "수서역", lat: 37.487258, lng: 127.101168 },
  { name: "매봉역", lat: 37.486899, lng: 127.046779 },
  { name: "도곡역", lat: 37.490847, lng: 127.055377 },
  { name: "대치역", lat: 37.494612, lng: 127.063642 },
  { name: "한티역", lat: 37.496237, lng: 127.052873 },
  { name: "구룡역", lat: 37.486835, lng: 127.059434 },
  { name: "개포동역", lat: 37.489116, lng: 127.06614 },
  { name: "대모산입구역", lat: 37.491373, lng: 127.072725 },

  // 서초구
  { name: "양재역", lat: 37.484147, lng: 127.034631 },
  { name: "양재시민의숲역", lat: 37.470023, lng: 127.038483 },
  { name: "방배역", lat: 37.481426, lng: 126.997596 },
  { name: "서초역", lat: 37.491897, lng: 127.007917 },
  { name: "교대역", lat: 37.493415, lng: 127.014227 },
  { name: "고속터미널역", lat: 37.50481, lng: 127.004944 },
  { name: "신반포역", lat: 37.503415, lng: 126.995924 },
  { name: "구반포역", lat: 37.501365, lng: 126.987332 },
  { name: "사평역", lat: 37.504245, lng: 127.015252 },
  { name: "잠원역", lat: 37.512759, lng: 127.01122 },
  { name: "반포역", lat: 37.508178, lng: 127.01173 },
  { name: "내방역", lat: 37.487618, lng: 126.993077 },
  { name: "이수역", lat: 37.486263, lng: 126.981977 },
  { name: "남태령역", lat: 37.463863, lng: 126.989182 },

  // 송파구
  { name: "잠실역", lat: 37.513262, lng: 127.100159 },
  { name: "잠실나루역", lat: 37.520684, lng: 127.103788 },
  { name: "신천역", lat: 37.511612, lng: 127.083434 },
  { name: "종합운동장역", lat: 37.510986, lng: 127.073617 },
  { name: "석촌역", lat: 37.505431, lng: 127.109873 },
  { name: "송파역", lat: 37.499709, lng: 127.112187 },
  { name: "가락시장역", lat: 37.492264, lng: 127.118335 },
  { name: "문정역", lat: 37.485854, lng: 127.122228 },
  { name: "장지역", lat: 37.478225, lng: 127.126394 },
  { name: "거여역", lat: 37.493105, lng: 127.143926 },
  { name: "마천역", lat: 37.49499, lng: 127.152781 },
  { name: "오금역", lat: 37.502162, lng: 127.128111 },
  { name: "방이역", lat: 37.508548, lng: 127.126435 },
  { name: "올림픽공원역", lat: 37.516078, lng: 127.130838 },
  { name: "한성백제역", lat: 37.516812, lng: 127.116772 },
  { name: "송파나루역", lat: 37.509831, lng: 127.112444 },
  { name: "석촌고분역", lat: 37.502444, lng: 127.096772 },
  { name: "삼전역", lat: 37.505312, lng: 127.087431 },

  // 성동구 / 광진구
  { name: "성수역", lat: 37.544581, lng: 127.055961 },
  { name: "뚝섬역", lat: 37.547184, lng: 127.047367 },
  { name: "한양대역", lat: 37.555273, lng: 127.043655 },
  { name: "왕십리역", lat: 37.561533, lng: 127.037554 },
  { name: "건대입구역", lat: 37.540693, lng: 127.07023 },
  { name: "구의역", lat: 37.537077, lng: 127.085916 },
  { name: "강변역", lat: 37.535095, lng: 127.094678 },

  // 마포구 / 용산구
  { name: "홍대입구역", lat: 37.557527, lng: 126.924466 },
  { name: "합정역", lat: 37.549463, lng: 126.913753 },
  { name: "망원역", lat: 37.555979, lng: 126.910129 },
  { name: "신촌역", lat: 37.555184, lng: 126.936893 },
  { name: "이대역", lat: 37.556733, lng: 126.946007 },
  { name: "아현역", lat: 37.557402, lng: 126.956115 },
  { name: "공덕역", lat: 37.54322, lng: 126.951564 },
  { name: "마포역", lat: 37.539316, lng: 126.945892 },
  { name: "삼각지역", lat: 37.534571, lng: 126.973121 },
  { name: "신용산역", lat: 37.529141, lng: 126.967888 },
  { name: "용산역", lat: 37.529849, lng: 126.964821 },
  { name: "이태원역", lat: 37.534446, lng: 126.994301 },
  { name: "녹사평역", lat: 37.534678, lng: 126.986681 },
  { name: "한강진역", lat: 37.539611, lng: 127.001712 },
  { name: "한남역", lat: 37.529444, lng: 127.009122 },

  // 영등포구 / 여의도
  { name: "여의도역", lat: 37.521742, lng: 126.924294 },
  { name: "여의나루역", lat: 37.527123, lng: 126.932901 },
  { name: "국회의사당역", lat: 37.528114, lng: 126.917882 },
  { name: "샛강역", lat: 37.517228, lng: 126.928424 },
  { name: "당산역", lat: 37.534957, lng: 126.902237 },
  { name: "영등포구청역", lat: 37.52497, lng: 126.89595 },
  { name: "영등포역", lat: 37.515779, lng: 126.9073 },
  { name: "신풍역", lat: 37.500057, lng: 126.909895 },
];

export const getNearestSubwayStation = (lat: number, lng: number) => {
  let minDistance = Infinity;
  let nearest = SUBWAY_STATIONS[0];

  for (const station of SUBWAY_STATIONS) {
    const dy = station.lat - lat;
    const dx = station.lng - lng;
    const dist = dy * dy + dx * dx;
    if (dist < minDistance) {
      minDistance = dist;
      nearest = station;
    }
  }

  if (minDistance > 0.001) {
    const seed = Math.sin(lat) * Math.cos(lng);
    const offsetLat = (seed * 1000 % 1) * 0.003;
    const offsetLng = (seed * 2000 % 1) * 0.003;
    return { lat: lat + offsetLat, lng: lng + offsetLng };
  }

  return { lat: nearest.lat, lng: nearest.lng };
};

export const getJitteredCoords = (prop: any, isZoomedIn: boolean = true) => {
  if (!prop || !prop.lat || !prop.lng) return { lat: 0, lng: 0 };

  const exp = prop.address_exposure;
  const propType = prop.property_type || "";
  const subCategory = prop.sub_category || "";
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some(t => propType.includes(t) || subCategory.includes(t));
  const isPrivateAddr = exp && exp !== "번지공개" && exp !== "지번공개" && exp !== "동/호수공개";

  if (isPrivateAddr && !isApt) {
    return getNearestSubwayStation(prop.lat, prop.lng);
  }

  return { lat: prop.lat, lng: prop.lng };
};

