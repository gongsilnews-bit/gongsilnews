// 웹 공실네트워크용 — 앱 gongsilnews-app/src/lib/filters.ts 를 그대로 옮김 (2026-11-30)
// 공실열람 상세필터 — 사이트 모바일 상세필터(MobileFilterBar · SubFilterPanels · useVacancyFilters)와 같은 칸·선택지·규칙
// 가격은 만원 단위(사이트 막대와 같음). DB 금액은 원이라 비교할 때 만원으로 바꾼다
import { auctionPrices, CatKey, condOf, CondKey, Vacancy, vacancyMeta } from "./gongsil";

export type Filters = {
  trades: string[];
  saleMin: number | null; saleMax: number | null;
  depositMin: number | null; depositMax: number | null;
  rentMin: number | null; rentMax: number | null;
  areaMin: number | null; areaMax: number | null; // 평
  yearMin: number | null; yearMax: number | null;
  unitsMin: number | null; unitsMax: number | null;
  room: number | null; bath: number | null;
  directions: string[];
  floor: string | null;
  maintMax: number | null; // 원
  parkings: string[];
  moveIn: string | null;
  options: string[];
  ownerRole: "USER" | "REALTOR" | null;
  commission: string | null;
  themes: string[];
  // 경공매
  appraisalMin: number | null; appraisalMax: number | null; // 원
  bidMin: number | null; bidMax: number | null; // 원
  discount: number;
  bidCount: string; // all · 0 · 1 · 2 · 3 · 4+
  startDate: string; // all · 1w · 2w · 1m · 1_3m · over_3m
};

export const EMPTY_FILTERS: Filters = {
  trades: [], saleMin: null, saleMax: null, depositMin: null, depositMax: null, rentMin: null, rentMax: null,
  areaMin: null, areaMax: null, yearMin: null, yearMax: null, unitsMin: null, unitsMax: null, room: null, bath: null,
  directions: [], floor: null, maintMax: null, parkings: [], moveIn: null, options: [], ownerRole: null, commission: null, themes: [],
  appraisalMin: null, appraisalMax: null, bidMin: null, bidMax: null, discount: 0, bidCount: "all", startDate: "all",
};

export const TRADES = ["매매", "전세", "월세", "단기"];
export const PRICE_MAX = 100000; // 만원 (막대 끝 = 최대)
export const RENT_MAX = 10000;
export const AREA_MAX = 100; // 평
export const YEAR_MIN = 1990, YEAR_MAX = 2026;

export const UNITS = [
  { label: "50세대 이하", min: null, max: 50 }, { label: "100세대 이하", min: null, max: 100 }, { label: "300세대 이하", min: null, max: 300 },
  { label: "500세대 이하", min: null, max: 500 }, { label: "1,000세대 이상", min: 1000, max: null },
];
export const ROOMS = [{ label: "1개", val: 1 }, { label: "2개", val: 2 }, { label: "3개", val: 3 }, { label: "4개 이상", val: 4 }];
export const BATHS = [{ label: "1개", val: 1 }, { label: "2개", val: 2 }, { label: "3개 이상", val: 3 }];
export const DIRS = ["동향", "서향", "남향", "북향", "남동향", "남서향", "북동향", "북서향"];
export const FLOORS = ["1층", "2층이상", "반지하/지하", "옥탑"];
export const MAINTS = [{ label: "5만 이하", val: 50000 }, { label: "10만 이하", val: 100000 }, { label: "20만 이하", val: 200000 }, { label: "30만 이하", val: 300000 }];
export const PARKINGS = ["주차가능", "1대 이상", "2대 이상", "자주식", "기계식", "무료주차"];
export const MOVE_INS = [{ label: "즉시입주 / 즉시사용", val: "즉시사용" }, { label: "1개월 이내", val: "1개월 이내" }, { label: "2개월 이내", val: "2개월 이내" }, { label: "3개월 이내", val: "3개월 이내" }, { label: "날짜 협의", val: "날짜 협의" }];
export const COMMISSIONS = [{ label: "공동중개", val: "공동중개" }, { label: "수수료25%~", val: "25" }, { label: "50%~", val: "50" }, { label: "75%~", val: "75" }, { label: "100% (법정수수료)", val: "100" }];
export const THEMES = ["급매", "추천공실광고", "신축급", "올수리", "한강뷰", "역세권", "풀옵션", "가성비", "단기임대", "주차편리", "대로변안전", "여성안심", "애완견가능", "복층", "마당있음", "투자용"];
// 칸 묶음(CondKey)별 — 사무실·상가·빌딩·공장은 biz 목록 (2026-11-17)
export const OPTIONS: Record<Exclude<CondKey, "auction">, string[]> = {
  offi: ["시스템에어컨", "세탁기", "건조기", "빌트인냉장고", "식기세척기", "인덕션", "붙박이장", "침대", "TV", "비데", "도어락", "무인택배함"],
  apart: ["시스템에어컨", "세탁기", "건조기", "빌트인냉장고", "식기세척기", "인덕션", "붙박이장", "침대", "TV", "비데", "도어락", "무인택배함"],
  one: ["에어컨", "세탁기", "냉장고", "가스레인지/인덕션", "전자레인지", "침대", "옷장", "책상", "신발장", "도어락"],
  villa: ["에어컨", "세탁기", "냉장고", "가스레인지/인덕션", "전자레인지", "침대", "옷장", "책상", "신발장", "도어락", "무인택배함", "CCTV", "엘리베이터"],
  biz: ["천장형에어컨", "내부화장실", "탕비실", "엘리베이터", "개별난방", "테라스", "주차가능", "창고", "환풍시설", "시스템에어컨", "호이스트", "화물엘리베이터", "동력넉넉", "높은층고(5m이상)", "마당넓음", "대형차량진입", "사무동있음", "기숙사", "크린룸"],
  sale: ["시스템에어컨", "빌트인냉장고", "발코니확장", "중문", "도어락", "엘리베이터", "CCTV", "주차가능"],
};
// 경공매
export const APPRAISALS = [{ label: "1억 이하", min: null, max: 1e8 }, { label: "3억 이하", min: null, max: 3e8 }, { label: "5억 이하", min: null, max: 5e8 }, { label: "10억 이하", min: null, max: 1e9 }, { label: "15억 이하", min: null, max: 1.5e9 }, { label: "15억 이상", min: 1.5e9, max: null }];
export const BIDS = [{ label: "5천 이하", min: null, max: 5e7 }, { label: "1억 이하", min: null, max: 1e8 }, { label: "3억 이하", min: null, max: 3e8 }, { label: "5억 이하", min: null, max: 5e8 }, { label: "10억 이하", min: null, max: 1e9 }, { label: "15억 이하", min: null, max: 1.5e9 }];
export const DISCOUNTS = [{ label: "▼10%↑", val: 10 }, { label: "▼20%↑", val: 20 }, { label: "▼30%↑", val: 30 }, { label: "▼50%↑", val: 50 }];
export const BID_COUNTS = [{ label: "0회 (신건)", val: "0" }, { label: "1회", val: "1" }, { label: "2회", val: "2" }, { label: "3회", val: "3" }, { label: "4회 이상", val: "4+" }];
export const START_DATES = [{ label: "1주 이내", val: "1w" }, { label: "2주 이내", val: "2w" }, { label: "1달 이내", val: "1m" }, { label: "1~3개월", val: "1_3m" }, { label: "3개월 이후", val: "over_3m" }];

/** 이 종류에서 보이는 칸 — 사이트 showTemp* 와 같음 */
export function sectionsOf(cat: CatKey) {
  const c = condOf(cat);
  const apt = c === "apart" || c === "offi", villa = c === "villa", one = c === "one", biz = c === "biz", sale = c === "sale";
  return { year: apt || villa, units: apt, roomBath: apt || villa || one, direction: apt || villa || one, floor: biz, maint: one || biz, options: apt || villa || one || biz || sale };
}

const toManwon = (n: unknown) => { const x = Number(n || 0); return x > 100000 ? Math.round(x / 10000) : x; };
const inRange = (v: number, a: number | null, b: number | null) => (a === null || v >= a) && (b === null || v <= b);

export function applyFilters(cat: CatKey, f: Filters, list: Vacancy[]): Vacancy[] {
  return list.filter((v) => {
    if (cat === "auction") {
      const a = auctionPrices(v);
      if (!inRange(a.appraisal, f.appraisalMin, f.appraisalMax)) return false;
      if ((f.bidMin !== null || f.bidMax !== null) && !inRange(a.lowest, f.bidMin, f.bidMax)) return false;
      if (f.discount > 0) { if (!a.appraisal || !a.lowest) return false; if (((a.appraisal - a.lowest) / a.appraisal) * 100 < f.discount) return false; }
      if (f.bidCount !== "all") { const n = a.fail; if (f.bidCount === "4+" ? n < 4 : n !== Number(f.bidCount)) return false; }
      if (f.startDate !== "all") {
        if (!a.bidStart) return false;
        const d = (new Date(a.bidStart).getTime() - Date.now()) / 86400000;
        const ok = f.startDate === "1w" ? d >= -7 && d <= 7 : f.startDate === "2w" ? d >= -14 && d <= 14 : f.startDate === "1m" ? d >= -30 && d <= 30 : f.startDate === "1_3m" ? d >= 30 && d <= 90 : d > 90;
        if (!ok) return false;
      }
      return true;
    }
    const m = vacancyMeta(v);
    if (f.trades.length && !f.trades.includes(v.trade_type)) return false;
    const hasPrice = [f.saleMin, f.saleMax, f.depositMin, f.depositMax, f.rentMin, f.rentMax].some((x) => x !== null);
    if (hasPrice) {
      const dep = toManwon(v.deposit), rent = toManwon(v.monthly_rent);
      const t = v.trade_type;
      const ok = (t === "매매" && inRange(dep, f.saleMin, f.saleMax)) || (t === "전세" && inRange(dep, f.depositMin, f.depositMax)) ||
        ((t === "월세" || t === "단기") && inRange(dep, f.depositMin, f.depositMax) && inRange(rent, f.rentMin, f.rentMax));
      if (!ok) return false;
    }
    if (f.areaMin !== null || f.areaMax !== null) {
      const a = Number(v.exclusive_m2); if (!a) return false;
      const py = a / 3.3058;
      if (f.areaMin !== null && py < f.areaMin) return false;
      if (f.areaMax !== null && py >= f.areaMax) return false;
    }
    if (f.yearMin !== null || f.yearMax !== null) { const y = Number(m.approval_year); if (!y) return false; if (!inRange(y, f.yearMin, f.yearMax)) return false; }
    if (f.unitsMin !== null || f.unitsMax !== null) { const u = parseInt(String(m.total_units || 0), 10); if (!u || !inRange(u, f.unitsMin, f.unitsMax)) return false; }
    if (f.room !== null) { const r = v.room_count || 0; if (f.room >= 4 ? r < 4 : r !== f.room) return false; }
    if (f.bath !== null) { const b = v.bath_count || 0; if (f.bath >= 3 ? b < 3 : b !== f.bath) return false; }
    if (f.directions.length && !f.directions.some((d) => String(v.direction || "").includes(d))) return false;
    if (f.floor) {
      const fl = String(v.current_floor || ""); if (!fl) return false;
      if (f.floor === "1층" && fl !== "1") return false;
      if (f.floor === "2층이상" && (parseInt(fl, 10) < 2 || fl.includes("B") || isNaN(parseInt(fl, 10)))) return false;
      if (f.floor === "반지하/지하" && !fl.includes("B") && !fl.includes("지하")) return false;
      if (f.floor === "옥탑" && fl !== "옥탑") return false;
    }
    if (f.maintMax !== null && (v.maintenance_fee || 0) > f.maintMax) return false;
    if (f.parkings.length) {
      const p = String(v.parking || "").trim();
      const no = p.includes("없음") || p.includes("불가");
      const ok = f.parkings.some((x) => {
        if (x === "주차가능") return (p.includes("가능") || p.includes("대") || p.includes("자주") || p.includes("기계") || p.includes("무료")) && !no;
        if (x === "1대 이상") return (/\d+대/.test(p) || p.includes("가능") || p.includes("자주") || p.includes("기계") || p.includes("무료")) && !no;
        if (x === "2대 이상") { const mm = p.match(/(\d+)대/); return mm ? parseInt(mm[1], 10) >= 2 : false; }
        return p.includes(x);
      });
      if (!ok) return false;
    }
    if (f.moveIn) {
      const mid = String(v.move_in_date || "").trim();
      const now = (s: string) => s.includes("즉시") || s.includes("공실");
      if (f.moveIn.includes("즉시")) { if (mid && !now(mid)) return false; }
      else if (f.moveIn === "1개월 이내") { if (mid && !mid.includes("1개월") && !now(mid)) return false; }
      else if (f.moveIn === "2개월 이내") { if (mid && !/[12]개월/.test(mid) && !now(mid)) return false; }
      else if (f.moveIn === "3개월 이내") { if (mid && !/[123]개월/.test(mid) && !now(mid)) return false; }
      else if (f.moveIn.includes("협의")) { if (!mid.includes("협의")) return false; }
    }
    if (f.options.length) { const o: string[] = Array.isArray(v.options) ? v.options.map(String) : []; if (!f.options.every((x) => o.some((y) => y.includes(x)))) return false; }
    if (f.ownerRole && v.owner_role !== f.ownerRole) return false;
    if (f.commission) {
      const vc = String(v.realtor_commission || v.commission_type || "");
      if (f.commission === "공동중개") { if (!vc.includes("공동")) return false; }
      else { const pm = vc.match(/(\d+)%/); const pct = pm ? parseInt(pm[1], 10) : vc === "" || vc === "법정수수료" ? 100 : 0; if (pct < Number(f.commission)) return false; }
    }
    if (f.themes.length && !(Array.isArray(v.themes) && f.themes.some((t) => v.themes.includes(t)))) return false;
    return true;
  });
}

/** 바뀐 칸 수 — [상세검색 N] */
export function filterCount(cat: CatKey, f: Filters) {
  if (cat === "auction") return [f.appraisalMin !== null || f.appraisalMax !== null, f.bidMin !== null || f.bidMax !== null, f.discount > 0, f.bidCount !== "all", f.startDate !== "all"].filter(Boolean).length;
  return [f.trades.length > 0, [f.saleMin, f.saleMax, f.depositMin, f.depositMax, f.rentMin, f.rentMax].some((x) => x !== null), f.areaMin !== null || f.areaMax !== null,
    f.yearMin !== null || f.yearMax !== null, f.unitsMin !== null || f.unitsMax !== null, f.room !== null || f.bath !== null, f.directions.length > 0, !!f.floor,
    f.maintMax !== null, f.parkings.length > 0, !!f.moveIn, f.options.length > 0, !!f.ownerRole, !!f.commission, f.themes.length > 0].filter(Boolean).length;
}
