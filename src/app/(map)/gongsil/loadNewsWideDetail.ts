"use server";

import { getVacancyDetail, getVacanciesForMap } from "@/app/actions/vacancy";
import { getCleanAddrText, getMaskedAddress, getJitteredCoords, getPriceText } from "./gongsilHelpers";
import type { WideVacancy, WideOffice, WideRelated } from "@/app/sites/[subdomain]/gongsil/view/[id]/WideDetail";
import { formatMoveIn } from "@/utils/moveIn";
import { restroomText } from "@/utils/restroom";

/**
 * 공실뉴스 블럭지도검색에서 매물을 누르면 뜨는 넓은 상세 (2026-12-06 사장님: "공실홈페이지 추천매물 보여지는 스타일로")
 *  홈페이지 것(loadWideDetail)과 같은 칸 — 다만 부동산 칸은 그 매물을 올린 부동산, 다른 매물은 같은 동 공실뉴스 매물
 *  주소·좌표는 공개 설정대로, 의뢰인·임대인·상세주소는 담지 않는다
 */
export type NewsWideProps = { vacancy: WideVacancy; office: WideOffice; related: WideRelated[]; areaName: string };

const photoUrls = (res: any, v: any): string[] => {
  const a = (res?.photos || []).map((p: any) => p.url).filter(Boolean);
  if (a.length) return a;
  return [...(v?.vacancy_photos || [])].sort((x: any, y: any) => x.sort_order - y.sort_order).map((p: any) => p.url).filter(Boolean);
};
const kindOf = (x: any) => String(x.sub_category || "").trim() || String(x.property_type || "").split("·")[0].trim();

export async function loadNewsWideDetail(id: string): Promise<NewsWideProps | null> {
  const res: any = await getVacancyDetail(id).catch(() => null);
  const v: any = res && res.success ? res.data : null;
  if (!v || v.trade_type === "경매" || v.trade_type === "공매") return null;

  const xy = getJitteredCoords(v);
  const exp = v.address_exposure;
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some((t) => String(v.property_type || "").includes(t) || String(v.sub_category || "").includes(t));
  const exactSpot = !exp || exp === "번지공개" || exp === "지번공개" || exp === "동/호수공개" || isApt;

  const vacancy: WideVacancy = {
    id: v.id,
    no: v.vacancy_no ?? null,
    title: getCleanAddrText(v),
    price: getPriceText(v),
    trade: v.trade_type || "",
    deposit: Number(v.deposit || 0),
    rent: Number(v.monthly_rent || 0),
    fee: v.maintenance_fee != null ? Number(v.maintenance_fee) : null,
    kind: kindOf(v),
    address: getMaskedAddress(v),
    building: isApt ? v.building_name || "" : "",
    supply: v.supply_m2 ? Number(v.supply_m2) : null,
    exclusive: v.exclusive_m2 ? Number(v.exclusive_m2) : null,
    floor: v.current_floor || "",
    totalFloor: v.total_floor || "",
    rooms: v.room_count ?? null,
    baths: v.bath_count ?? null,
    restroom: restroomText(v), // 상가 화장실 (2026-12-10)
    // 표시·광고 기준 항목 (2026-12-10 사장님): 사용승인(준공연도) · 위반건축물 · 상가 여부
    commercial: v.property_type === "상가·사무실·건물·공장·토지" && v.sub_category !== "토지",
    approval: v.metadata?.use_approval_date ? String(v.metadata.use_approval_date) : v.metadata?.approval_year ? `${v.metadata.approval_year}년` : "",
    illegal: v.sub_category === "토지" || v.metadata?.is_illegal == null ? "" : v.metadata.is_illegal ? "위반건축물" : "해당없음",
    direction: v.direction || "",
    parking: v.parking || "",
    moveIn: formatMoveIn(v.move_in_date),
    commission: v.commission_type || "",
    themes: Array.isArray(v.themes) ? v.themes : [],
    options: Array.isArray(v.options) ? v.options : [],
    description: v.description || "",
    photos: photoUrls(res, v),
    lat: Number(xy.lat) || null,
    lng: Number(xy.lng) || null,
    exactSpot,
    network: false,
    createdAt: v.created_at || "",
  };

  // 올린 부동산 — 공실뉴스 상세의 [등록자정보]와 같은 값
  const m = v.members || {};
  const a: any = (Array.isArray(m.agencies) ? m.agencies[0] : m.agencies) || null;
  const phone = a?.phone || m.phone || "";
  const office: WideOffice = {
    name: a?.agency_name || a?.name || m.name || "",
    ceo: a?.ceo_name || "",
    regNum: a?.registration_no || a?.reg_num || "",
    address: a ? [a.address, a.address_detail].filter(Boolean).join(" ") : "",
    phone,
    mobile: a?.cell && a.cell !== phone ? a.cell : "",
  };

  // 같은 동 다른 매물 (없으면 비움)
  let related: WideRelated[] = [];
  if (v.sigungu && v.dong) {
    const r: any = await getVacanciesForMap({ sigungu: v.sigungu, dong: v.dong, is_auction: false, limit: 60 }).catch(() => null);
    const list: any[] = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : [];
    related = list
      .filter((x) => x.id !== v.id && x.trade_type !== "경매" && x.trade_type !== "공매")
      .slice(0, 12)
      .map((x) => ({
        id: x.id,
        photo: [...(x.vacancy_photos || [])].sort((p: any, q: any) => p.sort_order - q.sort_order)[0]?.url || null,
        area: [x.sido, x.sigungu, x.dong].filter(Boolean).join(" "),
        price: getPriceText(x),
        kind: kindOf(x),
        m2: Number(x.exclusive_m2 || x.supply_m2 || 0) || null,
      }));
  }
  return { vacancy, office, related, areaName: v.dong || "" };
}
