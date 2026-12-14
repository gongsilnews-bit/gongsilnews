/* eslint-disable @typescript-eslint/no-explicit-any */
// 공실 상세 표 — 앱(gongsilnews-app/src/lib/detailRows.ts)을 그대로 옮김 (2026-12-14 모바일 웹 [SNS 올리기])
//  앱 SNS 올리기와 같은 매물 정보를 서버(/api/app/sns)에 보내야 같은 글이 나온다 — 한쪽을 고치면 다른 쪽도
//  사이트 getDynamicFields(GongsilMobileDetailPanel) 와 같은 줄·같은 조건 (값 없는 줄은 만들지 않음)
import { comma } from "@/app/m/network/_lib/num";
import { areaWithPy, formatAmount, Vacancy, vacancyMeta } from "@/app/m/network/_lib/gongsil";
import { getMaskedAddress } from "@/app/m/network/_lib/location";
import { formatMoveIn } from "@/utils/moveIn";
import { restroomText } from "@/utils/restroom";

export type Row = { label: string; value: string };

// "고층"·"저층" 같은 글자는 그대로, 숫자면 "층"을 붙인다
const floorText = (f: any) => { const t = String(f ?? "").trim(); return !t ? "-" : /^-?\d+$/.test(t) ? `${t}층` : t; };

const manwon = (val: any): string => {
  const n = typeof val === "string" ? parseInt(val, 10) : Number(val);
  if (!n || isNaN(n) || n <= 0) return "";
  const e = Math.floor(n / 10000), m = n % 10000;
  return `${e > 0 ? `${e}억` : ""}${m > 0 ? `${e > 0 ? " " : ""}${comma(m)}만` : ""}원`;
};

export function complexRows(meta: Record<string, any>): Row[] {
  const ci = meta?.complex_info || {};
  const rows: Row[] = [];
  const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[^0-9.]/g, "")); return Number.isFinite(n) && n > 0 ? n : null; };
  const t = (v: unknown) => String(v ?? "").trim();
  const hh = num(meta?.total_units) ?? num(ci.households);
  const dongs = num(ci.dongs);
  if (hh || dongs) rows.push({ label: "세대수", value: [hh && `${comma(hh)}세대`, dongs && `${dongs}개 동`].filter(Boolean).join(" · ") });
  const top = num(ci.topFloor);
  if (top) rows.push({ label: "최고층", value: `${top}층` });
  if (t(ci.builder)) rows.push({ label: "시공사", value: t(ci.builder) });
  if (t(ci.heating)) rows.push({ label: "난방 방식", value: t(ci.heating) });
  if (t(ci.hall)) rows.push({ label: "복도 유형", value: t(ci.hall) });
  const pk = num(ci.parking);
  if (pk) rows.push({ label: "단지 주차", value: `${comma(pk)}대${hh ? ` (세대당 ${(pk / hh).toFixed(2)}대)` : ""}` });
  if (t(ci.subway)) rows.push({ label: "가까운 역", value: `${t(ci.subway)}${t(ci.subwayTime) ? ` · 도보 ${t(ci.subwayTime)}` : ""}` });
  const sc = t(ci.school);
  if (sc) { const names = [...sc.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim()).filter(Boolean); rows.push({ label: "학교", value: names.length ? names.join(" · ") : sc }); }
  return rows;
}

export function kindOf(v: Vacancy) {
  const pt = v.property_type || "", sc = v.sub_category || "";
  const isApt = ["아파트", "오피스텔", "도시형생활주택"].some((t) => pt.includes(t) || sc.includes(t));
  const isVilla = pt.includes("빌라") || pt.includes("주택");
  const isCommercial = pt.includes("상가") || pt.includes("사무실") || pt.includes("공장") || pt.includes("토지");
  return { isApt, isVilla: isVilla && !isApt, isCommercial, sc };
}

export function detailRows(v: Vacancy, masked: boolean): Row[] {
  const m = vacancyMeta(v);
  const { isApt, isVilla, isCommercial, sc } = kindOf(v);
  const isLand = sc === "토지";
  const rows: Row[] = [];
  const push = (label: string, value: any) => { const s = String(value ?? "").trim(); if (s && s !== "-" && s !== "없음" && s !== "undefined") rows.push({ label, value: s }); };
  // 표시·광고 필수 항목: 값이 없어도 "-" 로 늘 보인다 (2026-12-10)
  const req = (label: string, value: any) => { const s = String(value ?? "").trim(); rows.push({ label, value: s && s !== "undefined" ? s : "-" }); };

  rows.push({ label: "공실번호", /* 2026-11-17 사장님: 공실광고번호 → 공실번호 */ value: String(v.vacancy_no || "-") });
  rows.push({ label: "소재지", value: masked ? "중개업소 회원 전용" : getMaskedAddress(v) });
  if (v.building_name && !masked) rows.push({ label: isApt ? "단지명" : "건물명", value: v.building_name });
  // 아파트·오피스텔은 동까지 (표시·광고 기준, 2026-12-10 사장님) — 호수는 앱에 보이지 않는다
  const aptDong = (v as any).apt_dong ? String((v as any).apt_dong) : "";
  if (isApt && !masked && aptDong) rows.push({ label: "동", value: aptDong.includes("동") ? aptDong : `${aptDong}동` });
  rows.push({ label: "거래구분", value: v.trade_type || "-" });
  const monthly = v.monthly_rent ? Math.round(v.monthly_rent / 10000) : 0;
  rows.push({ label: "금액", value: v.trade_type === "매매" || v.trade_type === "전세" ? formatAmount(v.deposit) || "-" : `${formatAmount(v.deposit) || "0"}/${monthly > 0 ? `${monthly}만` : "0"}` });
  if (!isLand) rows.push({ label: "관리비", value: v.maintenance_fee ? `${v.maintenance_fee / 10000}만원` : "없음" });
  const sup = areaWithPy(v.supply_m2), exc = areaWithPy(v.exclusive_m2);
  if (!isLand || sup || exc) rows.push({ label: "공급/전용면적", value: sup || exc ? [sup, exc].filter(Boolean).join(" / ") : "-" });
  if (m.land_share_m2) push("대지면적", areaWithPy(m.land_share_m2));
  if (m.ground_floors || m.underground_floors) push("건물규모", [m.ground_floors && `지상 ${m.ground_floors}층`, m.underground_floors && `지하 ${m.underground_floors}층`].filter(Boolean).join(" / "));
  else if (!isLand) req("해당층/총층", !v.current_floor && !v.total_floor ? "" : `${floorText(v.current_floor)} / ${floorText(v.total_floor)}`);
  if (v.trade_type === "매매" && (isVilla || isCommercial) && (m.building_coverage || m.floor_area_ratio)) push("건폐율/용적률", `${m.building_coverage || "-"}% / ${m.floor_area_ratio || "-"}%`);
  if (!isLand) req(isCommercial ? "주차대수" : "주차가능 여부", v.parking);
  if (isCommercial && !isLand) req("화장실", restroomText(v as any)); // 상가 화장실 (2026-12-10)
  if (!isCommercial) {
    req("방/욕실수", v.room_count != null || v.bath_count != null ? `${v.room_count ?? "-"}개 / ${v.bath_count ?? "-"}개` : "");
    req("방향", v.direction);
  }
  if (isCommercial && !isLand && sc !== "지식산업센터") {
    push("주용도", m.main_usage); push("건물구조", m.building_structure); push("엘리베이터 갯수", m.elevator_cnt && `${m.elevator_cnt}대`);
    rows.push({ label: "위반건축물", value: m.is_illegal ? "적발(위반)" : "해당없음" });
  }
  if (isCommercial && (sc === "상가" || sc === "사무실")) push("현용도", m.current_usage);
  if (isVilla || isCommercial) push("용도지역", m.zoning);
  if (isLand) { push("지목", m.land_purpose); push("지형/형상", m.terrain); push("개발가능", m.development_potential); }
  if (m.road_width) push("도로 폭", `${m.road_width}m`);
  if (isCommercial) push("도로방향", m.road_direction);
  if (!isLand) req("준공연도", !m.approval_year ? "" : m.approval_year <= 1979 ? "1980년 이전" : `${m.approval_year}년`);
  if (isApt) rows.push(...complexRows(m));
  if (sc === "지식산업센터") { push("호실 용도", m.jisan_usage); push("층고", m.ceiling_height && `${m.ceiling_height}m`); push("사용 전력", m.power_capacity && `${m.power_capacity}kW`); push("무료 주차", m.free_parking_cnt && `${m.free_parking_cnt}대`); }
  req(isLand ? "사용 가능일" : "입주가능일", formatMoveIn(v.move_in_date, isLand ? "즉시사용" : "즉시입주(공실)")); // 지난 날짜는 즉시, 빈 값은 지어내지 않고 "-" (2026-12-10)
  if (isCommercial && sc === "상가" && m.premium_fee && v.trade_type !== "매매") push("권리금", manwon(m.premium_fee));
  if (isCommercial && v.trade_type === "매매" && (m.current_rental_deposit || m.current_rental_monthly)) push("현재임대 보증금/월세", `${manwon(m.current_rental_deposit) || "0"} / ${manwon(m.current_rental_monthly) || "0"}`);
  if (v.trade_type === "매매" && m.loan_amount) push("융자금", `${manwon(m.loan_amount)}${m.loan_rate ? ` (연 ${m.loan_rate}%)` : ""}`);
  if (v.commission_type) push("중개보수", v.commission_type);
  return rows;
}
