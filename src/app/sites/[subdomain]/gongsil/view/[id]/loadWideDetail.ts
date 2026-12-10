"use server";

import { getVacancyDetail, isNetworkVacancy } from "@/app/actions/vacancy";
import { getCleanAddrText, getMaskedAddress, getJitteredCoords, getPriceText } from "@/app/(map)/gongsil/gongsilHelpers";
import { loadSiteInfo } from "../../../siteInfo";
import { siteVacancyIntro } from "@/utils/vacancyIntro";
import { isEndedVacancy } from "../../EndedVacancy";
import type { Theme } from "../../../theme";
import type { WideVacancy, WideOffice, WideRelated } from "./WideDetail";
import { formatMoveIn } from "@/utils/moveIn";
import { restroomText } from "@/utils/restroom";

/**
 * 넓은 상세에 보낼 값 — 페이지(page.tsx)와 홈·추천물건의 팝업(openWideDetail)이 같이 쓴다 (2026-12-01)
 *  내 매물이거나 공실네트워크 매물만. 주소·좌표는 공개 설정대로, 의뢰인·임대인·상세주소는 담지 않는다
 */
export type WideProps = { theme: Theme; vacancy: WideVacancy; office: WideOffice; related: WideRelated[]; areaName: string; /** 부동산에게만 보이는 매물 — 내용 없이 [물건열람신청] */ gated?: boolean };

const photoUrls = (res: any, v: any): string[] => {
  const a = (res?.photos || []).map((p: any) => p.url).filter(Boolean);
  if (a.length) return a;
  return [...(v?.vacancy_photos || [])].sort((x: any, y: any) => x.sort_order - y.sort_order).map((p: any) => p.url).filter(Boolean);
};

export async function loadWideDetail(subdomain: string, id: string): Promise<WideProps | null> {
  const [s, res] = await Promise.all([loadSiteInfo(subdomain, { withListings: true, light: true }), getVacancyDetail(id).catch(() => null)]);
  const v: any = res && res.success ? res.data : null;

  // 남의 매물을 자기 주소로 띄우지 못하게 — 내 매물이거나 공실네트워크 매물만 (기존 상세와 같은 규칙)
  const mine = !!v && v.owner_id === s.ownerId;
  if (!v || (!mine && !(await isNetworkVacancy(v, s.ownerId)))) return null;
  // 거래가 끝난 물건은 내용을 보내지 않는다 — 페이지가 "거래가 끝난 물건입니다"로 (2026-12-03)
  if (isEndedVacancy(v)) return null;

  // 부동산에게만 보이는 매물(중개업소 공개) — 손님용이라 내용은 보내지 않는다 (2026-12-02 사장님)
  const gated = String(v.exposure_type || "").replace(/\s/g, "") === "부동산노출" && v.trade_type !== "경매" && v.trade_type !== "공매";

  const xy = getJitteredCoords(v);
  const exp = v.address_exposure;
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some((t) => String(v.property_type || "").includes(t) || String(v.sub_category || "").includes(t));
  const exactSpot = !exp || exp === "번지공개" || exp === "지번공개" || exp === "동/호수공개" || isApt;

  // 화면으로 보내는 칸만 골라 담는다 (의뢰인·임대인·상세주소는 빼고)
  const vacancy: WideVacancy = {
    id: v.id,
    no: v.vacancy_no ?? null,
    title: getCleanAddrText(v),
    price: getPriceText(v),
    trade: v.trade_type || "",
    deposit: Number(v.deposit || 0),
    rent: Number(v.monthly_rent || 0),
    fee: v.maintenance_fee != null ? Number(v.maintenance_fee) : null,
    kind: String(v.sub_category || "").trim() || String(v.property_type || "").split("·")[0].trim(),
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
    // 상세설명 자리 — 주인이 쓴 소개글 · 내 매물은 원래 설명 · 다른 부동산 매물은 기본 소개글 (2026-12-02)
    description: siteVacancyIntro(s.cfg?.common_intro, v, mine, s.officeName),
    photos: photoUrls(res, v),
    lat: Number(xy.lat) || null,
    lng: Number(xy.lng) || null,
    exactSpot,
    network: !mine,
    createdAt: v.created_at || "",
  };

  const office: WideOffice = {
    name: s.officeName,
    ceo: s.ceo,
    regNum: s.regNum,
    address: s.address,
    phone: s.phone || s.callNumber,
    mobile: s.agentMobile && s.agentMobile !== (s.phone || s.callNumber) ? s.agentMobile : "",
  };

  // 같은 동네 다른 매물 — 이 홈페이지 매물 중 같은 동(없으면 같은 구)
  const others = s.listings.filter((x: any) => x.id !== v.id);
  const sameDong = others.filter((x: any) => x.dong && x.dong === v.dong);
  const pool = (sameDong.length >= 4 ? sameDong : [...sameDong, ...others.filter((x: any) => x.sigungu === v.sigungu && x.dong !== v.dong)]).slice(0, 12);
  const related: WideRelated[] = pool.map((x: any) => ({
    id: x.id,
    photo: (Array.isArray(x.images) ? x.images[0] : null) || null,
    area: [x.sido, x.sigungu, x.dong].filter(Boolean).join(" "),
    price: getPriceText(x),
    kind: String(x.sub_category || "").trim() || String(x.property_type || "").split("·")[0].trim(),
    m2: Number(x.exclusive_m2 || x.supply_m2 || 0) || null,
  }));
  const areaName = sameDong.length ? v.dong : v.sigungu;

  if (gated) {
    const empty: WideVacancy = { ...vacancy, title: "", address: "", building: "", description: "", photos: [], themes: [], options: [], lat: null, lng: null, exactSpot: false };
    return { theme: s.theme, vacancy: empty, office, related: [], areaName: "", gated: true };
  }
  return { theme: s.theme, vacancy, office, related, areaName: areaName || "" };
}
