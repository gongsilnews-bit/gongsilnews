// 웹 공실네트워크용 — 앱 gongsilnews-app/src/lib/apt.ts 에서 지도에 쓰는 것만 옮김 (2026-11-30)
// 단지 실거래가 — 사이트 /api/apt-prices 를 그대로 쓴다 (같은 사이트라 주소 앞부분 없이)
//  단지 상세 화면용(fetchComplex · groupsOf · monthAvg)은 웹에 단지 화면이 없어 옮기지 않음

export type AptKind = "apt" | "offi" | "villa";
export type Complex = { id: string; kind?: AptKind; name: string; lat: number; lng: number; rep_area: number | null; rep_price: number | null; rep_date: string | null; trade_count: number; news?: number; vac?: number; t0?: { d: string } | null; rent0?: { a: number; dep: number; m: number; d: string } | null };

export const BRAND = "#1a56db";
export const OFFI = "#0f766e";
export const VILLA_ROSE = "#be185d";
export const NEWS_ORANGE = "#ff8e15";
export const colorOf = (k?: AptKind) => (k === "offi" ? OFFI : k === "villa" ? VILLA_ROSE : BRAND);

export async function fetchComplexes(sw: [number, number], ne: [number, number], kinds: AptKind[]): Promise<Complex[]> {
  if (!kinds.length) return [];
  try {
    const r = await fetch(`/api/apt-prices?sw=${sw[0]},${sw[1]}&ne=${ne[0]},${ne[1]}&kinds=${kinds.join(",")}`).then((x) => x.json());
    return r?.success ? (r.complexes as Complex[]) : [];
  } catch { return []; }
}

// 넓게 볼 때 지역 평균 (사이트 /api/apt-prices?agg=) — 전국 것을 한 번 받아 기억
// 브라우저에도 저장해 두고 다음부터는 바로 쓴다 (앱과 같음) — 6시간 지났으면 뒤에서 새로 받는다
export type RegionAgg = { key: string; name: string; lat: number; lng: number; price: number; n: number };
const aggCache = new Map<string, Promise<RegionAgg[]>>();
const AGG_KEY = (k: string) => `gsn_agg:${k}`;
const AGG_FRESH = 6 * 3600 * 1000;
function aggNet(level: string, kind: string, k: string): Promise<RegionAgg[]> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 45000); // 서버가 계산 중이면 25초쯤 걸린다 — 넉넉히
  return fetch(`/api/apt-prices?agg=${level}&kind=${kind}`, { signal: ctl.signal }).then((x) => x.json()).finally(() => clearTimeout(t))
    .then((r) => {
      if (!r?.success) throw new Error("no");
      const list = r.regions as RegionAgg[];
      try { localStorage.setItem(AGG_KEY(k), JSON.stringify({ at: Date.now(), list })); } catch { /* 저장 못 해도 이번엔 쓴다 */ }
      return list;
    });
}
export function fetchRegions(level: "sido" | "gu" | "dong", kind: AptKind): Promise<RegionAgg[]> {
  const k = `${level}:${kind}`;
  if (!aggCache.has(k)) {
    let saved: { at: number; list: RegionAgg[] } | null = null;
    try { saved = JSON.parse(localStorage.getItem(AGG_KEY(k)) || "null"); } catch { saved = null; }
    if (saved?.list?.length) {
      aggCache.set(k, Promise.resolve(saved.list));
      if (Date.now() - saved.at > AGG_FRESH) aggNet(level, kind, k).then((list) => aggCache.set(k, Promise.resolve(list))).catch(() => {});
    } else {
      aggCache.set(k, aggNet(level, kind, k).catch(() => { aggCache.delete(k); return [] as RegionAgg[]; }));
    }
  }
  return aggCache.get(k)!;
}
