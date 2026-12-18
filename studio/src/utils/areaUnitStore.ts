/**
 * 공실 면적 단위 기억 — 기본 ㎡, [㎡ | 평] 단추로 바꿔 본다 (2026-12-10 사장님, 중개대상물 표시·광고 규정).
 * 화면 없는 파일이라 서버에서도 불러도 된다. 서버에서는 늘 ㎡.
 */
export type AreaUnit = "m2" | "py";
const KEY = "gs_area_unit";
export const AREA_UNIT_EVENT = "gs-area-unit";

let current: AreaUnit = "m2";
let loaded = false;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { if (localStorage.getItem(KEY) === "py") current = "py"; } catch {}
}

export function getAreaUnit(): AreaUnit {
  if (typeof window === "undefined") return "m2";
  load();
  return current;
}

export function setAreaUnit(u: AreaUnit) {
  load();
  if (current === u) return;
  current = u;
  try { localStorage.setItem(KEY, u); } catch {}
  window.dispatchEvent(new Event(AREA_UNIT_EVENT));
}
