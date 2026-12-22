import { comma } from "./num";
import { getAreaUnit, type AreaUnit } from "@/utils/areaUnitStore";
// 공실열람 종류·2차 분류·가격 글자 — 사이트 src/app/(map)/gongsil/gongsilHelpers.ts · filterVacancies.ts 와 같은 규칙
// 공실열람 칸 (2026-11-17 사장님 — PC 웹과 같은 칸·같은 규칙. 사이트 gongsilHelpers.ts GROUP_TABS · matchGroupPill)
//  아파트 · 오피스텔 · 빌라/주택 · 원룸투룸(풀옵션) · 사무실·지식산업센터 · 상가 · 빌딩/건물 매매 · 공장/토지/기타 · 신축/분양/재건축 · 경매/공매
// all = [전체] — 모든 공실 + 경공매를 한 지도에 (2026-12-22 사장님: 공실네트워크는 [전체] 지도로 바로)
export type CatKey = "all" | "apart" | "offi" | "villa" | "one" | "office" | "shop" | "bldg" | "factory" | "sale" | "auction";
/** 상세검색 칸 묶음 — 사무실·상가·빌딩·공장은 예전 "상가·사무실"(biz) 설정을 그대로 쓴다 */
export type CondKey = "all" | "apart" | "offi" | "villa" | "one" | "biz" | "sale" | "auction";
export const condOf = (cat: CatKey): CondKey => (cat === "office" || cat === "shop" || cat === "bldg" || cat === "factory" ? "biz" : cat);
/** 예전 칸 이름(biz)으로 들어오면 — 사무실·지식산업센터로 */
export const toCatKey = (k?: string): CatKey | null => (k === "biz" ? "office" : k && k in CATS ? (k as CatKey) : null);

const BIZ_PT = "상가·사무실·건물·공장·토지";
const DANDOK_SUBS = ["단독/다가구", "단독", "다가구"];
const BUILDING_SUBS = ["건물/빌딩", "건물", "빌딩/건물", "빌딩"];
const VILLA_SUBS = ["빌라/연립", "빌라", "연립", "다세대", "다세대(통매매)"];
const APT_RESALE_SUBS = ["아파트분양권", "재건축", "재개발"];

/** DB 에서 불러올 묶음 — 칸이 여러 property_type 에 걸치면 묶음마다 따로 불러 합친다 */
export type RowQuery = { pt: string; trade?: string; subs?: string[] };

export const CATS: Record<CatKey, { name: string; queries: RowQuery[]; pills: string[]; hidePills?: boolean }> = {
  // 전체 — 일반 공실은 종류 가리지 않고 모두(queries 빈 칸 = property_type 거르지 않음), 경공매는 지도 범위만 따로 불러 함께 보인다
  all: { name: "전체", queries: [], pills: [], hidePills: true },
  // 아파트 [기타] — 아파트·오피스텔 중 아파트·오피스텔·분양권·재건축·도시형생활주택 말고 남은 것 (빠지는 물건 없게)
  apart: { name: "아파트", queries: [{ pt: "아파트·오피스텔" }], pills: ["아파트", "기타"], hidePills: true },
  offi: { name: "오피스텔", queries: [{ pt: "아파트·오피스텔" }], pills: ["오피스텔"], hidePills: true },
  // 빌라/연립(다세대) — 다세대(통매매) · 도시형생활주택(아파트·오피스텔) · 예전 원룸·투룸 매매도
  villa: { name: "빌라/주택", queries: [{ pt: "빌라·주택" }, { pt: "아파트·오피스텔", subs: ["도시형생활주택"] }, { pt: "원룸·투룸(풀옵션)", trade: "매매" }], pills: ["빌라/연립", "단독/다가구", "전원주택", "상가주택"] },
  // 원룸투룸은 전세·월세·단기만
  one: { name: "원룸투룸(풀옵션)", queries: [{ pt: "원룸·투룸(풀옵션)" }], pills: ["원룸", "1.5룸", "투룸", "오피스텔만 보기"] },
  office: { name: "사무실·지식산업센터", queries: [{ pt: BIZ_PT }], pills: ["사무실", "지식산업센터", "건물 통임대"] },
  shop: { name: "상가", queries: [{ pt: BIZ_PT }], pills: ["상가"], hidePills: true },
  // 통으로 사고파는 건물 — 매매만
  bldg: { name: "빌딩/건물 매매", queries: [{ pt: BIZ_PT, trade: "매매" }, { pt: "빌라·주택", trade: "매매" }, { pt: "빌라·주택", subs: ["다세대(통매매)"] }], pills: ["통매매:건물", "통매매:다세대", "통매매:단독/다가구", "통매매:상가주택"] },
  factory: { name: "공장/토지/기타", queries: [{ pt: BIZ_PT }], pills: ["공장/창고", "토지"] },
  // 분양 물건은 이 칸에만. 분양권·재건축은 아파트·오피스텔 자료
  sale: { name: "신축/분양/재건축", queries: [{ pt: "분양" }, { pt: "아파트·오피스텔", subs: [...APT_RESALE_SUBS, "오피스텔분양권"] }], pills: ["분양권·재건축", "오피스텔분양권", "분양:아파트", "분양:오피스텔", "분양:빌라", "분양:도시형생활주택", "분양:생활숙박시설", "분양:상가/업무"] },
  auction: { name: "경매/공매", queries: [], pills: ["아파트", "오피스텔", "단독/다가구", "빌라/주택", "상가/근생", "빌딩/사무실", "공장/창고", "토지"] },
};

/** 알약 글자 — 값은 그대로, 보이는 글자만 (사이트 pillLabel 과 같음) */
export const pillLabel = (p: string) => (p === "빌라/연립" ? "빌라/연립(다세대)" : p.replace(/^(통매매|분양):/, ""));

/** 거래유형에 보일 항목 — 원룸투룸은 매매 빼고, 빌딩/건물 매매는 매매만 (사이트 tradeTypesFor) */
export const tradesOf = (cat: CatKey, all: string[]): string[] => (cat === "one" ? all.filter((t) => t !== "매매") : cat === "bldg" ? all.filter((t) => t === "매매") : all);

export type Vacancy = Record<string, any>;

const meta = (v: Vacancy) => {
  let m = v?.metadata || {};
  if (typeof m === "string") { try { m = JSON.parse(m); } catch { m = {}; } }
  return m as Record<string, any>;
};

/** 알약 하나가 이 공실을 맞히나 — 사이트 gongsilHelpers.ts matchGroupPill 과 같은 규칙 (offiTheme: 모바일웹처럼 [오피스텔]에 테마 "오피스텔" 물건도 — 앱은 PC 처럼 끔) */
export function matchGroupPill(v: Vacancy, pill: string): boolean {
  const sub = String(v.sub_category || "");
  const type = String(v.property_type || "");
  const sale = v.trade_type === "매매";
  const themes: unknown[] = Array.isArray(v.themes) ? v.themes : [];
  if (pill.startsWith("분양:")) return type === "분양" && sub === pill.slice(3);
  if (type === "분양") return false; // 분양 물건은 신축/분양/재건축 칸에만
  switch (pill) {
    case "아파트": return sub === "아파트" || (type === "아파트·오피스텔" && !sub);
    case "기타": return type === "아파트·오피스텔" && Boolean(sub) && !["아파트", "오피스텔", ...APT_RESALE_SUBS, "오피스텔분양권", "도시형생활주택"].includes(sub);
    case "오피스텔": return sub === "오피스텔";
    case "분양권·재건축": return APT_RESALE_SUBS.includes(sub);
    case "오피스텔분양권": return sub === "오피스텔분양권";
    case "빌라/연립": return VILLA_SUBS.includes(sub) || (type === "아파트·오피스텔" && sub === "도시형생활주택") || (type === "원룸·투룸(풀옵션)" && sale);
    case "단독/다가구": return DANDOK_SUBS.includes(sub);
    case "전원주택": return sub === "전원주택";
    case "상가주택": return sub === "상가주택";
    case "원룸": return !sale && (["원룸", "원룸/투룸", "원룸·투룸"].includes(sub) || (type === "원룸·투룸(풀옵션)" && !sub));
    case "1.5룸": case "투룸": return !sale && sub === pill;
    case "오피스텔만 보기": return !sale && type === "원룸·투룸(풀옵션)" && themes.includes("오피스텔");
    case "사무실": return sub === "사무실" || sub === "업무시설";
    case "지식산업센터": return sub === "지식산업센터" || sub === "아파트형공장";
    case "건물 통임대": return BUILDING_SUBS.includes(sub) && !sale;
    case "상가": return sub === "상가" || sub === "근린상가" || sub === "상가건물";
    case "공장/창고": return sub === "공장/창고" || sub === "공장" || sub === "창고";
    case "토지": return sub === "토지" || sub === "대지" || sub === "임야";
    case "통매매:건물": return sale && BUILDING_SUBS.includes(sub);
    case "통매매:다세대": return sub === "다세대(통매매)";
    case "통매매:단독/다가구": return sale && DANDOK_SUBS.includes(sub);
    case "통매매:상가주택": return sale && sub === "상가주택";
    default: return sub === pill;
  }
}

/** 2차 분류 거르기 — 고른 알약 중 하나라도 맞으면 (여러 알약에 걸려도 한 번) */
export function matchPill(cat: CatKey, pills: string[], v: Vacancy): boolean {
  if (cat === "all") return true;
  if (pills.length === 0) return false;
  if (cat === "auction") return pills.includes(auctionInfo(v).category);
  if (v.trade_type === "경매") return false;
  return pills.some((p) => matchGroupPill(v, p));
}

export function formatAmount(amt: number): string {
  if (!amt) return "";
  const m = Math.round(amt / 10000);
  if (m === 0) return "";
  const e = Math.floor(m / 10000);
  const r = m % 10000;
  let out = e > 0 ? `${e}억` : "";
  if (r > 0) {
    const c = Math.floor(r / 1000);
    const rem = r % 1000;
    out += (out ? " " : "") + (c > 0 ? `${c}천` : "") + (rem > 0 ? `${rem}` : "") + "만";
  }
  return out;
}

export function priceText(v: Vacancy): string {
  if (!v) return "";
  if (v.trade_type === "경매") {
    const a = auctionPrices(v);
    return `경매 ${formatAmount(a.lowest > 0 ? a.lowest : a.appraisal) || "비공개"}`; // 금액 비공개 물건은 0원 대신 '비공개' (2026-12-22)
  }
  const monthly = v.monthly_rent ? Math.round(v.monthly_rent / 10000) : 0;
  if (v.trade_type === "매매") return `매매 ${formatAmount(v.deposit)}`;
  if (v.trade_type === "전세") return `전세 ${formatAmount(v.deposit)}`;
  return `${v.trade_type || "월세"} ${formatAmount(v.deposit)}/${monthly}만`;
}

export function cleanAddr(v: Vacancy): string {
  if (!v) return "";
  if (v.trade_type === "경매") return v.building_name || "";
  const pt = v.property_type || "";
  const sc = v.sub_category || "";
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some((t) => pt.includes(t) || sc.includes(t));
  if (isApt) return [v.dong, sc, v.building_name].filter(Boolean).join(" ");
  return [v.dong, sc].filter(Boolean).join(" ") || "공실 매물";
}

// 면적은 고른 단위 하나만 — 기본 '00㎡', [평]을 고르면 '00평' (2026-12-10 사장님, 표시·광고 규정 · utils/areaUnit)
export function areaWithPy(val: any, unit: AreaUnit = getAreaUnit()): string {
  if (!val) return "";
  const n = typeof val === "string" ? parseFloat(val.replace(/,/g, "").replace(/㎡|m²|m2|평/gi, "").replace(/\s/g, "")) : Number(val);
  if (!n || isNaN(n) || n <= 0) return "";
  if (unit === "py") return `${comma(Math.max(1, Math.round(n * 0.3025)))}평`;
  return `${comma(n, 2)}㎡`;
}

export function auctionPrices(v: Vacancy) {
  const m = meta(v);
  const appraisal = m.appraisal_price || parseInt(m.apslEvlAmt || "0", 10) || (v.deposit && v.deposit > 100000 ? v.deposit : (v.deposit || 0) * 10000);
  const lowest = m.lowest_bid_price || parseInt(m.lowstBidPrcIndctCont || "0", 10) || 0;
  const fail = Number(m.fail_count ?? m.usbdNft ?? 0) || 0;
  const bidStart: string = m.bid_start_date || m.pblctBgnDtm || "";
  const no: string = m.cltrMngNo || "";
  const discount = appraisal > 0 && lowest > 0 ? Math.round((1 - lowest / appraisal) * 100) : 0;
  return { appraisal, lowest, fail, bidStart, no, discount };
}

/** 경공매 8가지 세부 종류 — 사이트 getAuctionInfo 와 같은 판별 */
export function auctionInfo(v: Vacancy) {
  const m = meta(v);
  const s = m.cltrUsgSclsCtgrNm || "";
  const mc = m.cltrUsgMclsCtgrNm || "";
  const b = v.building_name || "";
  const pt = v.property_type || "";
  const has = (x: string) => s.includes(x) || b.includes(x);
  let category = "";
  if (has("오피스텔")) category = "오피스텔";
  else if ((s.includes("아파트") || b.includes("아파트")) && !s.includes("아파트형") && !b.includes("아파트형")) category = "아파트";
  else if (has("단독") || has("다가구")) category = "단독/다가구";
  else if (["빌라", "다세대", "연립", "도시형"].some(has) || s.includes("기타주거") || (mc.includes("주거") && !s.includes("아파트") && !s.includes("단독") && !s.includes("다가구"))) category = "빌라/주택";
  else if (["근린생활", "판매", "상가", "점포", "소매"].some((x) => s.includes(x)) || b.includes("근생") || b.includes("상가") || b.includes("판매시설")) category = "상가/근생";
  else if ((["공장", "창고", "제조", "자동차"].some((x) => s.includes(x)) || b.includes("공장") || b.includes("창고") || mc.includes("산업")) && !s.includes("지식산업") && !s.includes("아파트형")) category = "공장/창고";
  else if (mc.includes("토지") || ["토지", "대지", "임야", "전", "답", "잡종지", "과수원", "도로", "목장", "염전", "구거", "하천", "부지", "용지"].some((x) => s.includes(x)) || ["토지", "임야", "대지"].some((x) => b.includes(x))) category = "토지";
  else if (["사무", "업무", "빌딩", "숙박", "콘도", "의료", "지식산업", "아파트형"].some((x) => s.includes(x)) || b.includes("빌딩") || b.includes("사무실") || mc.includes("상가용및업무")) category = "빌딩/사무실";
  else if (pt === "아파트·오피스텔") category = b.includes("오피스텔") ? "오피스텔" : "아파트";
  else if (pt === "빌라·주택") category = b.includes("단독") || b.includes("다가구") ? "단독/다가구" : "빌라/주택";
  else category = "상가/근생";
  const areaVal = m.bldSqms || m.landSqms || m.ldSqms || m.cltrAr || v.exclusive_m2;
  return { category, badge: `${category} 공매`, area: areaVal ? areaWithPy(areaVal) : "" };
}

/** 로그인 전 가림 — 사이트처럼 "부동산노출" 매물은 주소를 X 로 (경공매는 회원가입 시 무료열람) */
export const isMasked = (v: Vacancy) => v?.exposure_type === "부동산노출";
export const maskText = (t: string) => (t || "주소 없음").replace(/[^\s]/g, "X");

export const dateText = (s?: string) => {
  if (!s) return "";
  const d = new Date(s);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

export { meta as vacancyMeta };
