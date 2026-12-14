"use client";

/* ── 모바일 ‹ 뒤로 단추가 "우리 사이트 안에서 왔는지" 아는 장치 (2026-12-13 사장님: "기사 보고 뒤로가기 하면 무조건 공실뉴스 첫 화면으로 가네")
 *  예전엔 document.referrer 로 봤는데, 이 값은 사이트에 처음 들어올 때 한 번만 정해져서
 *  주소를 쳐서·앱으로·즐겨찾기로 들어오면 늘 비어 있음 → 늘 "밖에서 바로 들어온 사람"으로 보고 첫 화면으로 보냈음
 *  이제는 이 탭에서 지나온 화면을 직접 적어 두고(MobileNavTracker), 앞에 우리 화면이 있을 때만 진짜 뒤로 간다 */

let stack: string[] = [];
let idx = -1;
let lastPop = 0;
if (typeof window !== "undefined") window.addEventListener("popstate", () => { lastPop = Date.now(); });

/** 화면 주소가 바뀔 때마다 (MobileNavTracker 가 부름) */
export function trackPath(p: string) {
  if (idx < 0) { stack = [p]; idx = 0; return; }
  if (stack[idx] === p) return;
  if (Date.now() - lastPop < 1500) {
    // 뒤로·앞으로 가기
    if (idx > 0 && stack[idx - 1] === p) idx--;
    else if (stack[idx + 1] === p) idx++;
    else { idx = Math.max(0, idx - 1); stack[idx] = p; }
    return;
  }
  stack = stack.slice(0, idx + 1);
  stack.push(p);
  idx++;
}

/** 주소만 바꾸고 새 화면을 쌓지 않을 때 (뉴스 탭 바꾸기 — history.replaceState 전에 부름) */
export function replacePath(p: string) {
  if (idx < 0) { stack = [p]; idx = 0; return; }
  stack[idx] = p;
}

/** 방금 뒤로·앞으로 가기로 왔나 — 이 파일은 모든 모바일 화면에 처음부터 붙어 있어서, 화면 코드가 늦게 읽혀도 놓치지 않는다
 *  (2026-12-14: 뉴스 화면이 자기 코드를 읽을 때 장치를 켜서, 새로 고친 기사에서 뒤로 오면 이미 지나간 뒤라 자리를 안 되살렸음) */
export function cameByBack(ms = 3000) {
  if (Date.now() - lastPop < ms) return true;
  try { return (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "back_forward"; } catch { return false; }
}

/** 앞에 우리 사이트 화면이 있나 */
export const canGoBackInSite = () => idx > 0;

/** ‹ 단추 — 앞이 우리 화면이면 뒤로, 아니면 fallback 으로 */
export function goBack(router: { back: () => void; push: (h: string) => void }, fallback: string) {
  if (canGoBackInSite()) router.back();
  else router.push(fallback);
}
