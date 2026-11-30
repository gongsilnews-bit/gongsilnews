/**
 * 사이트에서 잠시 숨기는 메뉴 스위치 — 한 곳에서 켜고 끈다.
 *
 * SHOW_STUDY: 부동산특강 (2026-10-26 사장님: "아직 안 쓸 거야" — 메뉴·홈 칸만 숨기고 페이지(/study 등)는 그대로)
 *   다시 보이려면 true 로.
 */
export const SHOW_STUDY = false;

/** PC 위쪽 메뉴의 [부동산특강] 하나만 — 우리동네부동산과 고객센터 사이 (2026-11-13 사장님). 홈 칸·모바일·관리자 메뉴는 SHOW_STUDY 그대로 */
export const SHOW_STUDY_NAV = true;

/** 홈 화면 부동산특강 칸 — 드론영상(자료실) 칸 대신 (2026-11-13 사장님). PC·모바일 홈 공통 */
export const SHOW_STUDY_HOME = true;

/** 모바일 웹 위쪽 메뉴(홈 · 뉴스 · 공실네트워크 · 부동산특강)의 [부동산특강] — 2026-11-30 사장님: "부동산특강도 메뉴에 넣고". 하단·관리자 메뉴는 SHOW_STUDY 그대로 */
export const SHOW_STUDY_MOBILE_TAB = true;
