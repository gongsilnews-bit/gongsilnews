// 웹 공실네트워크용 — 앱 gongsilnews-app/src/lib/presale.ts 에서 지도 표시에 쓰는 것만 옮김 (2026-11-30)
// 분양 단지 — 자료는 사이트 /api/presale. 색: 진행 보라 · 마감 짙은 회색

export const PRESALE = "#6d28d9";
export const PRESALE_DIM = "#4b5563";

export type PresaleType = { type: string; area: number | null; supply_area: number | null; units: number | null; price: number | null };
export type PresalePin = { id: string; kind: string; name: string; lat: number; lng: number; house_type: string | null; total_units: number | null;
  notice_date: string | null; receipt_start: string | null; receipt_end: string | null; winner_date: string | null; rep: PresaleType | null };

export const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // 한국 날짜
export const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** 청약 단계 — 지도 표시 아래 줄 */
export function presaleStage(x: { receipt_start: string | null; receipt_end: string | null; winner_date: string | null }) {
  const t = today();
  if (x.receipt_start && t < x.receipt_start) return { short: `청약 D-${days(t, x.receipt_start)}`, done: false };
  if (x.receipt_end && t <= x.receipt_end) return { short: "청약 중", done: false };
  if (x.winner_date && t < x.winner_date) return { short: `발표 D-${days(t, x.winner_date)}`, done: false };
  return { short: "청약 마감", done: true };
}

export async function fetchPresalePins(s: number, w: number, n: number, e: number): Promise<PresalePin[]> {
  try {
    const j = await fetch(`/api/presale?sw=${s},${w}&ne=${n},${e}`).then((r) => r.json());
    return j?.success ? (j.items as PresalePin[]).filter((x) => x.lat && x.lng) : [];
  } catch { return []; }
}
