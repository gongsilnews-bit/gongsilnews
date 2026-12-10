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

/**
 * 목록 카드의 방·욕실 글 (2026-12-10 사장님: 건물·사무실·상가는 "화장실"로 표기)
 * 상가·사무실·건물·공장 → ["화장실 N개"] (룸은 안 씀) · 토지 → [] · 주거 → ["룸 N개", "욕실 N개"]
 * 넣은 값이 없으면 0개로 지어내지 않고 뺀다
 */
export function roomBathParts(v: { property_type?: string | null; sub_category?: string | null; room_count?: any; bath_count?: any; bathroom_count?: any }): string[] {
  const has = (x: any) => x != null && x !== "" && !isNaN(Number(x));
  const bath = has(v.bath_count) ? Number(v.bath_count) : has(v.bathroom_count) ? Number(v.bathroom_count) : null;
  if (v.sub_category === "토지") return [];
  if (v.property_type === COMMERCIAL_TYPE) return bath == null ? [] : [bath === 0 ? "화장실 없음" : `화장실 ${bath >= 3 ? "3개 이상" : `${bath}개`}`];
  return [has(v.room_count) ? `룸 ${Number(v.room_count)}개` : "", bath != null ? `욕실 ${bath}개` : ""].filter(Boolean);
}

/**
 * 목록 카드에 쓸 면적 (2026-12-10 사장님: 건물 통매매는 연면적이 목록에 안 나오던 것)
 * 건물·공장·단독/다가구 등 통매매 → 연면적(supply_m2) · 그 밖 → 전용, 전용이 없으면 공급 — 글 앞에 붙일 이름과 ㎡ 값
 */
const WHOLE_VILLA = ["단독/다가구", "전원주택", "상가주택", "다세대(통매매)"];
const WHOLE_COMM = ["건물/빌딩", "공장/창고"];
export function listArea(v: { property_type?: string | null; sub_category?: string | null; trade_type?: string | null; supply_m2?: any; exclusive_m2?: any }): { label: string; m2: any } {
  const sub = v.sub_category || "";
  const whole = v.trade_type === "매매" && ((v.property_type === "빌라·주택" && WHOLE_VILLA.includes(sub)) || (v.property_type === COMMERCIAL_TYPE && WHOLE_COMM.includes(sub)));
  if (whole) return { label: "연면적 ", m2: v.supply_m2 || v.exclusive_m2 || null };
  if (v.exclusive_m2) return { label: "", m2: v.exclusive_m2 };
  if (v.supply_m2) return { label: "공급 ", m2: v.supply_m2 };
  return { label: "", m2: null };
}
