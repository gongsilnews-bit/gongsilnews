"use server";

import { getVacancyDetail, getVacanciesForMap } from "@/app/actions/vacancy";
import { getCleanAddrText, getMaskedAddress, getJitteredCoords, getPriceText } from "./gongsilHelpers";
import type { WideVacancy, WideOffice, WideRelated } from "@/app/sites/[subdomain]/gongsil/view/[id]/WideDetail";
import { formatMoveIn } from "@/utils/moveIn";
import { restroomText } from "@/utils/restroom";
import { complexRows } from "@/utils/complexRows";
import { getInfrastructureEntries } from "@/utils/infrastructure";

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
    // 공실뉴스 지도보기 상세와 같은 항목을 더 (2026-12-10 사장님: "내용이 다 나오게 · 수수료부터 다양하게")
    extra: newsExtraRows(v),
    infra: getInfrastructureEntries(v.infrastructure).filter(([, list]) => list.length > 0),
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

/** 지도보기 상세(GongsilDetailPanel)에 있고 넓은 팝업 기본 칸엔 없는 것 — 값이 있는 것만 (지어내지 않는다) */
function newsExtraRows(v: any): { k: string; v?: string; m2?: number }[] {
  const meta = v.metadata || {};
  const pt = String(v.property_type || ""), sub = String(v.sub_category || ""), trade = String(v.trade_type || "");
  const villa = pt === "빌라·주택", biz = pt === "상가·사무실·건물·공장·토지";
  const has = (x: unknown) => x !== undefined && x !== null && String(x).trim() !== "";
  const man = (x: unknown) => {
    const n = Number(x); if (!Number.isFinite(n) || n <= 0) return "";
    const eok = Math.floor(n / 10000), m = n % 10000;
    return `${eok ? `${eok}억` : ""}${m ? `${eok ? " " : ""}${m.toLocaleString("ko-KR")}만` : ""}원`;
  };
  const out: { k: string; v?: string; m2?: number }[] = [];
  const add = (k: string, val: unknown) => { if (has(val)) out.push({ k, v: String(val) }); };
  // 중개보수 — 공실뉴스 안(부동산·회원)에서만 쓰는 팝업이라 지도보기 상세처럼 보인다. 홈페이지 팝업엔 이 칸을 넣지 않는다
  const comm = [v.realtor_commission || v.commission_type, v.commission_amount ? `${v.commission_amount}만원` : "", v.commission_etc ? `(${v.commission_etc})` : ""].filter(Boolean).join(" ");
  add("중개보수", comm);
  if (Number(meta.land_share_m2) > 0) out.push({ k: "대지면적", m2: Number(meta.land_share_m2) });
  const standalone = (villa && ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"].includes(sub)) || (biz && ["건물/빌딩", "공장/창고"].includes(sub));
  if (trade === "매매" && standalone && Number(v.supply_m2) > 0) out.push({ k: "연면적", m2: Number(v.supply_m2) });
  const scale = [has(meta.ground_floors) ? `지상 ${meta.ground_floors}층` : "", has(meta.underground_floors) ? `지하 ${meta.underground_floors}층` : ""].filter(Boolean).join(" / ");
  add("건물규모", scale);
  if (trade === "매매" && (villa || biz) && (has(meta.building_coverage) || has(meta.floor_area_ratio)))
    add("건폐율/용적률", `${has(meta.building_coverage) ? `${meta.building_coverage}%` : "-"} / ${has(meta.floor_area_ratio) ? `${meta.floor_area_ratio}%` : "-"}`);
  add("주용도", meta.main_usage);
  add("현용도", meta.current_usage);
  add("용도지역", meta.zoning);
  if (sub === "토지") add("지목", meta.land_purpose);
  if (has(meta.road_width)) add("도로 폭", `${meta.road_width}m`);
  add("도로방향", meta.road_direction);
  add("건물구조", meta.building_structure);
  add("엘리베이터", meta.elevator_cnt);
  if (sub === "지식산업센터") {
    add("호실 용도", meta.jisan_usage);
    if (has(meta.ceiling_height)) add("층고", `${meta.ceiling_height}m`);
    if (has(meta.power_capacity)) add("사용 전력", `${meta.power_capacity}kW`);
    if (has(meta.free_parking_cnt)) add("무료 주차", `${meta.free_parking_cnt}대`);
    add("특화구조", [meta.has_drive_in && "드라이브인", meta.has_door_to_door && "도어투도어", meta.has_freight_elevator && "화물승강기"].filter(Boolean).join(", "));
  }
  if (sub === "상가") add("권리금", man(meta.premium_fee));
  if (trade === "매매" && biz && (has(meta.current_rental_deposit) || has(meta.current_rental_monthly)))
    add("현재임대 보증금/월세", `${man(meta.current_rental_deposit) || "-"} / ${man(meta.current_rental_monthly) || "-"}`);
  if (trade === "매매" && Number(meta.loan_amount) > 0) add("융자금", `${man(meta.loan_amount)}${has(meta.loan_rate) ? ` (연 ${meta.loan_rate}%)` : ""}`);
  if (trade === "매매" && Number(meta.current_rental_monthly) > 0 && Number(v.deposit) > 0)
    add("단순 수익률", `연 ${((Number(meta.current_rental_monthly) * 12) / (Number(v.deposit) / 10000) * 100).toFixed(2)}%`);
  if (sub === "토지") { add("지형/형상", meta.terrain); add("개발가능", meta.development_potential); }
  if (["아파트", "오피스텔"].some((t) => pt.includes(t) || sub.includes(t))) complexRows(meta).forEach((r) => add(r.label, r.value));
  return out;
}
