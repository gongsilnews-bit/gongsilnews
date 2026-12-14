import { groupOfVacancy } from "@/app/(map)/gongsil/gongsilHelpers";

/**
 * 홈페이지 공실네트워크 — 중개사가 고른 종류만 보여 주기 (2026-12-02 사장님: "아파트만 · 사무실만 보여준다거나")
 *  설정: design_settings.intake.network_kinds_off = 숨긴 종류 id 목록 (GROUP_TABS id: apt · offi · villa …)
 *  홈페이지 주인 매물은 늘 보인다. 다른 부동산·일반인 매물에만 적용한다.
 *  종류를 하나라도 껐으면 칸을 못 찾는 매물도 뺀다 ("아파트만"이라 했는데 엉뚱한 것이 끼지 않게)
 */
export function networkKindShown(v: any, off?: string[] | null): boolean {
  if (!off || !off.length) return true;
  const g = groupOfVacancy(v)?.group.id;
  return !!g && !off.includes(g);
}

/** 홈페이지 공실네트워크를 [가져오기]로 고른 물건만 보일지 (2026-12-10 회의로 켬 → 2026-12-14 사장님 "일단 다 다시 보이게" 끔).
 *  false: 예전처럼 네트워크 광고 중인 다른 부동산·임대인 물건이 모두 보인다 · true: 가져온 물건만 */
export const NETWORK_PICKS_ONLY = false;
