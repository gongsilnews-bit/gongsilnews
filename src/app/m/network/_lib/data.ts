// 웹 공실네트워크 — 앱 src/lib/supabase.ts · news.ts 에서 지도·목록에 쓰는 것만 옮김 (2026-11-30)
import { createClient } from "@/utils/supabase/client";

export const supabase = createClient();

/** 공실 목록 칸 — 임대인·의뢰인 연락처 같은 비공개 칸은 절대 넣지 않는다 (앱과 같은 칸) */
export const VACANCY_LIST_FIELDS =
  "id, vacancy_no, owner_id, status, trade_type, address_exposure, property_type, sub_category, deposit, monthly_rent, maintenance_fee, sido, sigungu, dong, building_name, lat, lng, created_at, exposure_type, realtor_commission, commission_type, room_count, bath_count, exclusive_m2, supply_m2, direction, themes, options, metadata, parking, move_in_date, current_floor, total_floor, owner_role, complex_id, vacancy_photos(url, sort_order)";

/** 대표 사진 — 순서가 가장 앞인 것 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const firstPhoto = (v: any): string | null => {
  const ps = Array.isArray(v?.vacancy_photos) ? [...v.vacancy_photos].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)) : [];
  return ps[0]?.url || null;
};

// 공실뉴스 2차섹션 10칸 — 새 칸을 고르면 예전 이름으로 저장된 기사도 함께 (앱 news.ts 와 같은 묶음)
const SECTION2_GROUP: Record<string, string[]> = {
  "아파트": ["아파트", "아파트/오피스텔"],
  "오피스텔": ["오피스텔", "아파트/오피스텔"],
  "빌라/주택": ["빌라/주택", "빌라/주택/다가구/다세대"],
  "원룸투룸(풀옵션)": ["원룸투룸(풀옵션)", "원룸/투룸(풀옵션)"],
  "사무실·지식산업센터": ["사무실·지식산업센터", "상가/사무실/빌딩/공장/토지", "상가/사무실/공장/토지"],
  "상가": ["상가", "상가/사무실/빌딩/공장/토지", "상가/사무실/공장/토지"],
  "빌딩/건물 매매": ["빌딩/건물 매매", "상가/사무실/빌딩/공장/토지", "상가/사무실/공장/토지"],
  "공장/토지/기타": ["공장/토지/기타", "상가/사무실/빌딩/공장/토지", "상가/사무실/공장/토지"],
  "신축/분양/재건축": ["신축/분양/재건축", "신축/분양"],
};
/** 2차 분류 하나 → 기사에 저장된 이름들 (예전 이름 포함) */
export const section2Names = (s: string) => SECTION2_GROUP[s] || [s];
