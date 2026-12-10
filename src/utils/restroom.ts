/**
 * 상가·사무실 화장실 — 수는 bath_count, 위치는 metadata.restroom_location ("내부" | "외부(공용)")
 * 2026-12-10 사장님: 표시·광고 세부기준은 비주거용도 방 수만 빼 주고 욕실(화장실) 수는 예외가 없다 → 상가에도 넣음, 필수는 아님
 * 화면 없는 파일 — 서버·앱 어디서 불러도 된다. 앱 gongsilnews-app/src/lib/restroom.ts 와 같은 규칙.
 */
export const COMMERCIAL_TYPE = "상가·사무실·건물·공장·토지";
export const RESTROOM_COUNTS = ["0", "1", "2", "3개 이상"];
export const RESTROOM_LOCS = ["내부", "외부(공용)"];

/** 상가면 "1개 (내부)" · "외부(공용)" · "없음" · "" — 넣은 게 없으면 빈칸 */
export function restroomText(v: { property_type?: string | null; sub_category?: string | null; bath_count?: number | string | null; metadata?: { restroom_location?: string | null } | null }): string {
  if (v.property_type !== COMMERCIAL_TYPE || v.sub_category === "토지") return "";
  const n = v.bath_count == null || v.bath_count === "" ? null : Number(v.bath_count);
  const loc = String(v.metadata?.restroom_location || "").trim();
  if (n === 0) return "없음";
  const cnt = n != null && !isNaN(n) ? `${n >= 3 ? "3개 이상" : `${n}개`}` : "";
  if (cnt && loc) return `${cnt} (${loc})`;
  return cnt || loc;
}
