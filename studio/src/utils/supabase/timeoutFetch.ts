/**
 * 데이터베이스(Supabase) 요청에 시간 제한을 건다 (2026-12-02 장애 뒤 사장님: "장애가 생기면 안 되니")
 *  조회 하나가 막혀도 서버 함수가 끝없이 기다리지 않고 10초에 끊는다 — 한 화면이 막혀 사이트 전체가 504 로 멈추는 것을 막는다
 *  이미 다른 끊기 신호가 있으면 둘 중 먼저 오는 것으로 끊는다
 */
const LIMIT_MS = 10_000;

export const timeoutFetch: typeof fetch = (input, init) => {
  const own = AbortSignal.timeout(LIMIT_MS);
  const signal = init?.signal ? (AbortSignal as any).any?.([init.signal, own]) ?? init.signal : own;
  return fetch(input, { ...init, signal });
};
