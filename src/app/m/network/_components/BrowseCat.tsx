"use client";

// 공실네트워크 지도 (모바일 웹) — 앱 gongsilnews-app/app/(tabs)/browse.tsx 를 웹으로 옮김 (2026-11-30 사장님: "앱 디자인 포맷 그대로")
// 위: ‹ [동네 ▾] 🔍 ……… ⚙ 상세검색 / 둘째 줄: [종류 ▾] 네모 + 종류별 필터 칸(누르면 그 항목만 고르는 작은 창)
// 오른쪽: [내 위치] · [지도 표시](실거래 · 우리동네뉴스 · 부동산 · 분양)
// 아래: "부동산이세요? 공실 무료 등록!" 말풍선 · [○○ 공실등록] · [↻ 초기화] · [지도 위 공실 N ›] → 목록
//  앱에 있고 웹에 아직 없는 것: 단지 화면 · 동네 분석 · 분양 화면 · 부동산 화면 · 지도 아래 큰 배너(MapBottomAd) — 아래 각 자리에 적어 둠
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  IoAdd, IoCaretDown, IoCheckbox, IoCheckmark, IoChevronBack, IoChevronDown, IoClose, IoLayersOutline, IoLocate, IoOptionsOutline, IoRefresh, IoSearchOutline, IoSquareOutline,
} from "react-icons/io5";
import FilterSheet, { SEC_TITLE, type SecKey } from "./FilterSheet";
import VacancyMap, { type AgencyPin, type MapHandle, type NewsPin, type Place, type RegionPin } from "./VacancyMap";
import RegionPicker from "./RegionPicker";
import PlaceSearch from "./PlaceSearch";
import { fitRegion, inRegion, SEOUL, type Cluster, type Region } from "../_lib/clusters";
import { APPRAISALS, applyFilters, AREA_MAX, BATHS, BID_COUNTS, BIDS, DISCOUNTS, EMPTY_FILTERS, filterCount, ROOMS, UNITS, type Filters } from "../_lib/filters";
import { comma } from "../_lib/num";
import { CATS, condOf, matchPill, pillLabel, type CatKey, type CondKey, type RowQuery, type Vacancy } from "../_lib/gongsil";
import { setListData, setNewsListData } from "../_lib/store";
import { colorOf, fetchComplexes, fetchRegions, NEWS_ORANGE, type AptKind, type Complex, type RegionAgg } from "../_lib/apt";
import { fetchPresalePins, PRESALE, PRESALE_DIM, presaleStage, type PresalePin } from "../_lib/presale";
import PresaleDetailPanel, { type PresaleItem } from "@/app/(map)/gongsil/PresaleDetailPanel";
import { shortPrice } from "../_lib/aptShared";
import { section2Names, supabase, VACANCY_LIST_FIELDS } from "../_lib/data";
import { safeLoc } from "../_lib/location";
import { C } from "../_lib/theme";
import AptDetailPanel, { AptSiteContactCtx, type AptDetail } from "@/app/(map)/gongsil/AptDetailPanel";
import RegionPanel from "@/app/(map)/gongsil/RegionPanel";
import { siteNetworkOr, useNetworkSite, useSiteBase } from "../_lib/site";
import { networkKindShown } from "@/utils/networkKinds";

// 일반 공실: 그 종류 전체를 한 번에 / 경공매: 수가 많아 지금 지도 범위만
async function fetchRows(cat: CatKey, r: Region, siteOwnerId?: string, pickedIds?: string[]): Promise<{ data: Vacancy[]; error: boolean }> {
  if (cat === "auction") {
    const { data, error } = await supabase.from("vacancies").select(VACANCY_LIST_FIELDS).eq("status", "ACTIVE").eq("trade_type", "경매")
      .gte("lat", r.latitude - r.latitudeDelta / 2).lte("lat", r.latitude + r.latitudeDelta / 2)
      .gte("lng", r.longitude - r.longitudeDelta / 2).lte("lng", r.longitude + r.longitudeDelta / 2)
      .order("created_at", { ascending: false }).limit(1000);
    return { data: ((data as Vacancy[]) || []).map(safeLoc), error: !!error };
  }
  // 칸이 여러 property_type 에 걸치면 묶음마다 불러 합친다
  // [전체]는 종류를 거르지 않은 한 묶음 (2026-12-22)
  const qs: RowQuery[] = CATS[cat].queries.length ? CATS[cat].queries : [{ pt: "" }];
  const res = await Promise.all(qs.map((qq) => {
    let x = supabase.from("vacancies").select(VACANCY_LIST_FIELDS).eq("status", "ACTIVE").neq("trade_type", "경매");
    if (qq.pt) x = x.eq("property_type", qq.pt);
    if (qq.trade) x = x.eq("trade_type", qq.trade);
    if (qq.subs) x = x.in("sub_category", qq.subs);
    // 중개사 홈페이지: 그 부동산 매물(홈페이지만 포함) + 공실네트워크 매물만 (2026-12-01)
    return x.or(siteOwnerId ? siteNetworkOr(siteOwnerId, pickedIds) : "exposure_type.is.null,exposure_type.neq.홈페이지전용").order("created_at", { ascending: false }).limit(1000);
  }));
  const seen = new Set<string>();
  const rows: Vacancy[] = [];
  for (const r of res) for (const v of ((r.data as Vacancy[]) || [])) if (!seen.has(String(v.id))) { seen.add(String(v.id)); rows.push(v); }
  return { data: rows.map(safeLoc), error: res.some((r) => !!r.error) };
}

// 경공매를 넓게 볼 때 — 전국 경매를 약 1km 칸마다 센 것 (사이트가 10분마다 센다)
type AucRegion = { key: string; name: string; lat: number; lng: number; n: number; c: Record<string, number> };
const AUC_NEAR = 0.04; // [가까이 보기] 크기 (동네)
const aucAggCache = new Map<string, { at: number; list: AucRegion[] }>();
async function fetchAucAgg(level: "grid"): Promise<AucRegion[]> {
  const hit = aucAggCache.get(level);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.list;
  const j = await fetch(`/api/auction-agg?level=${level}`).then((r) => r.json());
  const list: AucRegion[] = j?.regions || [];
  aucAggCache.set(level, { at: Date.now(), list });
  return list;
}

/** 넓게 볼 때 원을 누르면 — 그 원에 든 1km 칸들의 실제 경매 물건 (원 숫자와 같은 건수가 되게 칸·종류로 거름) */
async function fetchAucCells(keys: string[], cat: CatKey, pills: string[]): Promise<Vacancy[]> {
  const cells = new Set(keys);
  const xy = keys.map((k) => k.split(":").map(Number));
  const s = Math.min(...xy.map((v) => v[0])) / 100 - 0.006, n = Math.max(...xy.map((v) => v[0])) / 100 + 0.006;
  const w = Math.min(...xy.map((v) => v[1])) / 100 - 0.006, e = Math.max(...xy.map((v) => v[1])) / 100 + 0.006;
  const out: Vacancy[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase.from("vacancies").select(VACANCY_LIST_FIELDS).eq("status", "ACTIVE").eq("trade_type", "경매")
      .gte("lat", s).lte("lat", n).gte("lng", w).lte("lng", e).order("id").range(from, from + 999);
    if (error) throw error;
    const got = (data as Vacancy[]) || [];
    for (const v of got) if (cells.has(`${Math.round(Number(v.lat) * 100)}:${Math.round(Number(v.lng) * 100)}`) && matchPill(cat, pills, v)) out.push(v);
    if (got.length < 1000) break;
  }
  return out;
}

// 종류별 위쪽 칸 — 알약을 숨기는 칸(아파트·오피스텔·상가)은 "pills" 를 뺀다
const CHIPS_BY_COND: Record<CondKey, SecKey[]> = {
  all: ["trade", "price", "area"], // 전체 — 종류마다 다른 칸(준공년도·세대수 등)은 뺀다
  apart: ["pills", "trade", "price", "area", "year", "units"],
  offi: ["pills", "trade", "price", "area", "year", "units"],
  villa: ["pills", "trade", "price", "area", "year"],
  one: ["pills", "trade", "price", "roomBath", "options"],
  biz: ["pills", "trade", "price", "area", "floor"],
  sale: ["pills", "price", "area"],
  auction: ["pills", "appraisal", "bid", "discount", "bidCount"],
};
const chipsOf = (cat: CatKey): SecKey[] => CHIPS_BY_COND[condOf(cat)].filter((k) => !(k === "pills" && CATS[cat].hidePills) && !(k === "trade" && cat === "bldg"));
// 고른 종류에 맞는 실거래 단지 (나머지 종류는 공실만)
const COMPLEX_KIND: Partial<Record<CatKey, "apt" | "offi" | "villa">> = { apart: "apt", offi: "offi", villa: "villa" };

// 줌에 따라 실거래 단지를 다르게 — 화면 세로 폭(위도, 도) 기준
type Zoom = "sido" | "gu" | "dong" | "block" | "complex";
const zoomOf = (latDelta: number): Zoom => (latDelta >= 1.2 ? "sido" : latDelta >= 0.25 ? "gu" : latDelta >= 0.04 ? "dong" : "complex");
// 지역 말풍선을 누르면 옮겨 갈 크기 (한 단계 가까이)
const NEXT_DELTA: Record<Exclude<Zoom, "complex">, number> = { sido: 0.6, gu: 0.15, dong: 0.03, block: 0.03 };

/** 블럭 — 화면을 4×4 칸쯤으로 나눠 칸마다 단지 평균 */
function blocksOf(list: Complex[], r: Region): RegionAgg[] {
  const step = r.latitudeDelta / 4;
  const m = new Map<string, { lat: number; lng: number; price: number; n: number }>();
  for (const c of list) {
    if (!c.rep_price || !c.lat || !c.lng) continue;
    const key = `${Math.floor(c.lat / step)}:${Math.floor(c.lng / (step * 1.25))}`;
    const a = m.get(key) || { lat: 0, lng: 0, price: 0, n: 0 };
    a.lat += c.lat; a.lng += c.lng; a.price += c.rep_price; a.n += 1;
    m.set(key, a);
  }
  return [...m.entries()].map(([key, a]) => ({ key, name: `단지 ${a.n}`, lat: a.lat / a.n, lng: a.lng / a.n, price: Math.round(a.price / a.n), n: a.n }));
}

/** 단지마다 지금 광고 중인 공실 수 (경매·홈페이지 전용 빼고) — 한 번 센 단지는 기억 */
const vacCount = new Map<string, number>();
const withKnownCounts = (list: Complex[]) => list.map((c) => (vacCount.get(c.id) ? { ...c, vac: vacCount.get(c.id) } : c));
async function withVacancyCounts(list: Complex[]): Promise<Complex[]> {
  const ids = list.map((c) => c.id).filter((id) => !vacCount.has(id));
  for (let i = 0; i < ids.length; i += 150) {
    const part = ids.slice(i, i + 150);
    const { data, error } = await supabase.from("vacancies").select("complex_id").in("complex_id", part)
      .eq("status", "ACTIVE").neq("trade_type", "경매").or("exposure_type.is.null,exposure_type.neq.홈페이지전용").limit(2000);
    if (error) continue;
    part.forEach((id) => vacCount.set(id, 0));
    for (const r of (data as { complex_id: string }[]) || []) vacCount.set(r.complex_id, (vacCount.get(r.complex_id) || 0) + 1);
  }
  return withKnownCounts(list);
}

/** 화면 안 단지 — 화면보다 사방 25% 넓게 받아 기억해 두고, 조금 옮기거나 다시 확대하면 서버를 거치지 않는다
 *  서버는 한 번에 400곳까지라, 꽉 차게 온 넓은 묶음은 믿지 않고 화면 크기로 다시 받는다 */
type CxBox = { s: number; n: number; w: number; e: number; kinds: string; p: Promise<{ list: Complex[]; full: boolean }> };
const cxBoxes: CxBox[] = [];
const LIMIT = 400;
function loadBox(s: number, n: number, w: number, e: number, kinds: AptKind[]): CxBox {
  const box: CxBox = {
    s, n, w, e, kinds: kinds.join(","),
    p: fetchComplexes([s, w], [n, e], kinds).then((list) => {
      if (!list.length) { const i = cxBoxes.indexOf(box); if (i >= 0) cxBoxes.splice(i, 1); } // 실패·빈 결과는 기억하지 않음
      const villa = list.filter((c) => c.kind === "villa").length;
      return { list, full: list.length - villa >= LIMIT || villa >= LIMIT };
    }),
  };
  cxBoxes.unshift(box);
  if (cxBoxes.length > 12) cxBoxes.pop();
  return box;
}
function complexesIn(r: Region, kinds: AptKind[]): Promise<Complex[]> {
  const s0 = r.latitude - r.latitudeDelta / 2, n0 = r.latitude + r.latitudeDelta / 2, w0 = r.longitude - r.longitudeDelta / 2, e0 = r.longitude + r.longitudeDelta / 2;
  const inView = (l: Complex[]) => l.filter((c) => c.lat >= s0 && c.lat <= n0 && c.lng >= w0 && c.lng <= e0);
  const key = kinds.join(",");
  const hit = cxBoxes.find((b) => b.kinds === key && b.s <= s0 && b.n >= n0 && b.w <= w0 && b.e >= e0);
  const exact = () => fetchComplexes([s0, w0], [n0, e0], kinds);
  if (hit) return hit.p.then((x) => (x.full && (hit.n - hit.s) > r.latitudeDelta * 1.05 ? exact() : inView(x.list)));
  const pl = r.latitudeDelta * 0.25, pg = r.longitudeDelta * 0.25;
  return loadBox(s0 - pl, n0 + pl, w0 - pg, e0 + pg, kinds).p.then((x) => (x.full ? exact() : inView(x.list)));
}
/** 동 크기로 보고 있을 때 화면 가운데 단지를 미리 받아 둔다 */
function prefetchCenter(r: Region, kinds: AptKind[]) {
  const d = 0.05, s = r.latitude - d / 2, w = r.longitude - d * 0.6;
  const key = kinds.join(",");
  if (cxBoxes.some((b) => b.kinds === key && b.s <= s && b.n >= s + d && b.w <= w && b.e >= w + d * 1.2)) return;
  loadBox(s, s + d, w, w + d * 1.2, kinds);
}

// 지도 아래 [○○ 공실등록] 글자 — 앱 REG_PRESET 의 label (웹 공실등록 화면은 종류를 주소로 받지 않아 pt·sub 는 넘기지 않는다, 2026-11-30)
const REG_LABEL: Record<CatKey, string> = {
  all: "", apart: "아파트", offi: "오피스텔", villa: "빌라·주택", one: "원룸·투룸", office: "사무실", shop: "상가", bldg: "건물 매매", factory: "공장·토지", sale: "분양", auction: "",
};
const REGISTER_URL = "/m/admin/vacancy/write";

const won = (m: number) => (m >= 10000 ? `${Math.round(m / 1000) / 10}억` : `${comma(m)}만`);
const range = (lo: number | null, hi: number | null, fmt: (n: number) => string) => (lo === null && hi === null ? "" : `${lo === null ? "" : fmt(lo)}~${hi === null ? "" : fmt(hi)}`);
/** 칸에 보일 글자 — 고른 값이 있으면 값, 없으면 칸 이름 */
function chipText(k: SecKey, cat: CatKey, f: Filters, pills: string[]): string {
  const all = CATS[cat].pills;
  switch (k) {
    case "pills": return pills.length === all.length ? (cat === "auction" ? "자산유형" : "분류") : pills.length === 1 ? pillLabel(pills[0]) : `${pillLabel(pills[0])} 외 ${pills.length - 1}`;
    case "trade": return f.trades.length ? f.trades.join("·") : "";
    case "price": return range(f.saleMin, f.saleMax, won) || range(f.depositMin, f.depositMax, won) || range(f.rentMin, f.rentMax, won);
    case "area": return f.areaMin === null && f.areaMax === null ? "" : `${f.areaMin ?? 0}~${f.areaMax === null || f.areaMax >= AREA_MAX ? "" : f.areaMax}평`;
    case "year": return f.yearMin !== null && f.yearMax !== null ? `${f.yearMin}~${f.yearMax}년` : f.yearMin !== null ? `${f.yearMin}년 이후` : f.yearMax !== null ? `${f.yearMax}년 이전` : "";
    case "units": return UNITS.find((x) => x.min === f.unitsMin && x.max === f.unitsMax && (f.unitsMin !== null || f.unitsMax !== null))?.label || "";
    case "roomBath": return [f.room !== null && `방 ${ROOMS.find((x) => x.val === f.room)?.label}`, f.bath !== null && `욕실 ${BATHS.find((x) => x.val === f.bath)?.label}`].filter(Boolean).join(" · ");
    case "options": return f.options.length ? `옵션 ${f.options.length}` : "";
    case "floor": return f.floor || "";
    case "appraisal": return APPRAISALS.find((x) => x.min === f.appraisalMin && x.max === f.appraisalMax)?.label || "";
    case "bid": return BIDS.find((x) => x.min === f.bidMin && x.max === f.bidMax)?.label || "";
    case "discount": return DISCOUNTS.find((x) => x.val === f.discount)?.label || "";
    case "bidCount": return BID_COUNTS.find((x) => x.val === f.bidCount)?.label || "";
  }
}

/** 등록 단추 위 말풍선 — 살짝씩 위아래로 둥실 */
function Hint({ onPress }: { onPress: () => void }) {
  return (
    <div className="nw-bob" style={{ alignSelf: "flex-start", marginBottom: -6 }}>
      <button onClick={onPress} style={{ background: C.navy, borderRadius: 18, padding: "8px 14px", border: 0, boxShadow: "0 2px 6px rgba(0,0,0,.2)", color: "#fff", fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", pointerEvents: "auto" }}>부동산이세요? 공실 무료 등록!</button>
      <div style={{ marginLeft: 26, marginTop: -1, width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: `8px solid ${C.navy}` }} />
    </div>
  );
}

export type Goto = { lat: number; lng: number; at: string; sel?: string; spot?: string } | null;

export default function BrowseCat({ cat, goto, aptId }: { cat: CatKey; goto: Goto; /** 주소 ?apt= — 그 단지 창을 바로 연다 (SNS 단지시세정보 링크, 2026-12-10) */ aptId?: string }) {
  const router = useRouter();
  const site = useNetworkSite(); // 중개사 홈페이지에서 열었을 때만 (2026-12-01)
  // 단지 창 로드뷰·지도는 바깥 화면의 카카오 도구를 쓴다 — 지도는 틀(iframe) 안이라 바깥엔 없으니 화면이 열릴 때 미리 받아 둔다 (2026-12-02)
  useEffect(() => {
    const t = setTimeout(() => { void import("@/app/sites/[subdomain]/sections/NetworkMapSection").then(({ loadKakao }) => loadKakao(site?.kakaoKey)).catch(() => {}); }, 300);
    return () => clearTimeout(t);
  }, [site?.kakaoKey]);
  const base = useSiteBase();
  const auction = cat === "auction";
  // [전체] — 일반 공실(rows, 한 번에) + 경공매(aucRows, 지도 범위마다)를 같은 파란 동그라미로 (2026-12-22 사장님)
  const mixed = cat === "all";
  const hasAuc = auction || mixed;
  const [aucRows, setAucRows] = useState<Vacancy[]>([]);
  const [pills, setPills] = useState<string[]>(CATS[cat].pills);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sheet, setSheet] = useState(false);
  const [only, setOnly] = useState<SecKey | null>(null); // 칸 하나만 연 창
  const [placeInfo, setPlaceInfo] = useState<Place | null>(null);
  // 위 지역 이름 — 줌에 맞춰: 넓게 보면 시·도, 구 단계면 "시·도 구", 동·단지 단계면 "구 동"
  const [zoomLv, setZoomLv] = useState<Zoom>("dong");
  const shortSido = (x: string) => x.replace(/(특별자치시|특별자치도|특별시|광역시|도)$/, "") || x;
  const place = !placeInfo ? "" : zoomLv === "sido" ? placeInfo.sido
    : zoomLv === "gu" ? [shortSido(placeInfo.sido), placeInfo.gu].filter(Boolean).join(" ")
    : [placeInfo.gu, placeInfo.dong].filter(Boolean).join(" ") || placeInfo.sido;
  const [regionOpen, setRegionOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [rows, setRows] = useState<Vacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [region, setRegion] = useState<Region>(SEOUL);
  const mapRef = useRef<MapHandle>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gotoRef = useRef(goto);

  // 지도 칸이 있는 동안은 바깥 화면이 밀려 움직이지 않게
  useEffect(() => {
    const h = document.documentElement, b = document.body;
    const prev = [h.style.overflow, b.style.overflow];
    h.style.overflow = "hidden"; b.style.overflow = "hidden";
    return () => { h.style.overflow = prev[0]; b.style.overflow = prev[1]; };
  }, []);

  const apply = useCallback((res: Awaited<ReturnType<typeof fetchRows>>) => {
    setLoading(false);
    if (res.error) { setErr("공실을 불러오지 못했어요."); return; }
    setErr("");
    // 홈페이지: 주인이 숨긴 종류의 다른 사람 매물은 뺀다
    setRows(site ? res.data.filter((v) => (v as { owner_id?: string }).owner_id === site.ownerId || networkKindShown(v, site.kindsOff)) : res.data);
    // [전체]는 전국 공실에 맞추면 너무 넓어져 처음 자리(서울) 그대로
    if (!auction && !mixed && !gotoRef.current) { const f = fitRegion(res.data); if (f) mapRef.current?.moveTo(f); }
  }, [auction, mixed, site]);

  // 다른 종류에서 넘어왔으면 보던 자리로 (동네 크기로) — 단지를 골랐으면 단지가 보이는 크기로 가까이
  useEffect(() => {
    gotoRef.current = goto;
    if (goto && Number.isFinite(goto.lat)) {
      const d = goto.sel ? 0.007 : 0.025;
      mapRef.current?.moveTo({ latitude: goto.lat, longitude: goto.lng, latitudeDelta: d, longitudeDelta: d }, goto.sel || undefined, goto.spot || undefined);
    }
  }, [goto?.lat, goto?.lng, goto?.at, goto?.sel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let alive = true;
    fetchRows(cat, SEOUL, site?.ownerId, site?.pickedIds).then((res) => { if (alive) apply(res); });
    return () => { alive = false; };
  }, [cat, apply, site?.ownerId]);

  // 지도 위 겹쳐 보기 — 실거래 단지는 고른 종류만(늘 켜짐) · 뉴스 · 부동산 · 분양은 [지도 표시]에서
  //  [전체]는 실거래 셋·우리동네뉴스·부동산 모두 켠 채로 시작 (2026-12-22 사장님: "전체하면 이렇게 보이게")
  const all = cat === "all";
  const [layers, setLayers] = useState(() => ({ apt: all || COMPLEX_KIND[cat] === "apt", offi: all || COMPLEX_KIND[cat] === "offi", villa: all || COMPLEX_KIND[cat] === "villa", news: all, agency: all, psLive: cat === "sale", psDone: cat === "sale" }));
  // 보던 그대로 — 목록·기사·검색에 갔다 돌아오면 조건·체크·지도 자리를 다시 꺼낸다 (2026-12-06 사장님: "검색하고 오면 조건이 풀려 있다")
  //  이 탭에만(sessionStorage) · 종류마다 따로 · 탭을 닫으면 지워짐 · [초기화]는 조건을 처음 값으로 (적어 둔 것도 그 값으로 바뀐다)
  const saveKey = () => `gsn_map_state:${window.location.pathname.startsWith("/sites/") ? window.location.pathname.split("/")[2] : window.location.host}:${cat}`;
  const savedOnce = useRef(false);
  useEffect(() => {
    try {
      const j = JSON.parse(sessionStorage.getItem(saveKey()) || "null");
      if (!j) return;
      if (Array.isArray(j.pills)) setPills(j.pills);
      if (j.filters && typeof j.filters === "object") setFilters({ ...EMPTY_FILTERS, ...j.filters });
      if (j.layers && typeof j.layers === "object") setLayers((L) => ({ ...L, ...j.layers }));
      const r = j.region;
      // 다른 종류에서 넘어온 자리(goto)가 먼저
      if (!gotoRef.current && r && [r.latitude, r.longitude, r.latitudeDelta, r.longitudeDelta].every((x: unknown) => Number.isFinite(x))) {
        gotoRef.current = { lat: r.latitude, lng: r.longitude, at: "saved" }; // 공실을 받은 뒤 지도를 공실 전체로 맞추지 않게
        mapRef.current?.moveTo(r);
      }
    } catch { /* 못 읽으면 처음 화면 */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!savedOnce.current) { savedOnce.current = true; return; } // 처음(꺼내기 전 기본값)은 적지 않는다
    try { sessionStorage.setItem(saveKey(), JSON.stringify({ pills, filters, layers, region })); } catch { /* 못 적으면 그만 */ }
  }, [pills, filters, layers, region]); // eslint-disable-line react-hooks/exhaustive-deps
  const [complexes, setComplexes] = useState<Complex[]>([]);
  // 단지 경계선 — 화면 안 단지 경계를 사이트에서 받아 기억해 두고 단지 하나하나 보일 때만 그린다 (아파트·오피스텔만)
  const boundCache = useRef(new Map<string, [number, number][][] | null>());
  const [boundTick, setBoundTick] = useState(0);
  useEffect(() => {
    const need = complexes.filter((c) => c.kind !== "villa").map((c) => c.id).filter((id) => !boundCache.current.has(id)).slice(0, 80);
    if (!need.length) return;
    need.forEach((id) => boundCache.current.set(id, null));
    fetch(`/api/apt-boundary?ids=${encodeURIComponent(need.join(","))}`).then((r) => r.json())
      .then((j: Record<string, [number, number][][]>) => { for (const id of Object.keys(j || {})) boundCache.current.set(id, j[id]); setBoundTick((t) => t + 1); })
      .catch(() => need.forEach((id) => boundCache.current.delete(id)));
  }, [complexes]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bounds = useMemo(() => complexes.flatMap((c) => { const r = c.kind !== "villa" && boundCache.current.get(c.id); return r ? [{ id: c.id, rings: r, color: colorOf(c.kind) }] : []; }), [complexes, boundTick]);
  const [regionPins, setRegionPins] = useState<RegionPin[]>([]);
  const seq = useRef(0); // 줌을 빨리 바꿀 때 늦게 온 옛 결과는 버린다
  const [newsPins, setNewsPins] = useState<NewsPin[]>([]);
  const [agencyPins, setAgencyPins] = useState<AgencyPin[]>([]);
  const [presalePins, setPresalePins] = useState<PresalePin[]>([]);
  // 분양 상세 창 — 로드뷰 · 이름·주소 · 세대수·입주 · 시공·시행 · 청약 D-N · 평형 · 분양가 · 청약 일정 · [분양자료 신청하기]
  const [presale, setPresale] = useState<PresaleItem | null>(null);
  // 지도 표시 목록 — 처음엔 펼쳐 두고, 검정 ✕ 로 접으면 레이어 그림 단추로 (2026-12-06 사장님)
  const [layerOpen, setLayerOpen] = useState(true);
  // 목록에 넣을 줄이 있을 때만 — 공실홈페이지는 우리동네뉴스·부동산이 없어 아파트·오피스텔·빌라(실거래)와 신축/분양(분양) 칸에서만 (2026-12-06 사장님)
  const hasLayerRows = !site || !!COMPLEX_KIND[cat] || cat === "sale" || cat === "all";
  const presaleSeq = useRef(0);
  const openPresale = (id: string) => {
    const my = ++presaleSeq.current;
    fetch(`/api/presale?id=${encodeURIComponent(id)}`).then((r) => r.json())
      .then((j) => { if (my === presaleSeq.current && j?.success && j.item) setPresale(j.item as PresaleItem); })
      .catch(() => {});
  };
  const layerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const regionAggOf = useRef(new Map<string, { agg: RegionAgg; kind: AptKind }>());
  // 우리동네뉴스는 지금 보는 종류의 기사만 — 아파트 칸이면 공실뉴스›아파트 기사만
  const loadLayers = useCallback((r: Region, L: typeof layers) => {
    const s0 = r.latitude - r.latitudeDelta / 2, n0 = r.latitude + r.latitudeDelta / 2, w0 = r.longitude - r.longitudeDelta / 2, e0 = r.longitude + r.longitudeDelta / 2;
    const kinds = (["apt", "offi", "villa"] as const).filter((k) => L[k]);
    const z = zoomOf(r.latitudeDelta);
    setZoomLv(z);
    const my = ++seq.current;
    const fresh = () => my === seq.current;
    const k0 = kinds[0];
    const color = k0 ? colorOf(k0) : "#1a56db";
    const pin = (x: RegionAgg, zoom: Zoom): RegionPin => {
      const id = `${zoom}:${x.key}`;
      regionAggOf.current.set(id, { agg: x, kind: k0 || "apt" }); // 말풍선을 누르면 지역 창에 넘길 원래 자료
      return { id, name: x.name, label: shortPrice(x.price), lat: x.lat, lng: x.lng, color, zoom: NEXT_DELTA[zoom as Exclude<Zoom, "complex">] };
    };
    if (!k0) { setComplexes([]); setRegionPins([]); }
    else if (z === "sido" || z === "gu" || z === "dong") {
      setComplexes([]);
      const padLat = r.latitudeDelta * 0.1, padLng = r.longitudeDelta * 0.1;
      if (z === "dong" && r.latitudeDelta < 0.1) prefetchCenter(r, [...kinds]);
      fetchRegions(z, k0).then((list) => fresh() && setRegionPins(list.filter((x) => x.lat >= s0 - padLat && x.lat <= n0 + padLat && x.lng >= w0 - padLng && x.lng <= e0 + padLng).map((x) => pin(x, z))));
    } else if (z === "block") {
      complexesIn(r, [...kinds]).then((list) => { if (!fresh()) return; setComplexes([]); setRegionPins(blocksOf(list, r).map((x) => pin(x, "block"))); });
    } else {
      // 단지부터 바로 그리고, 공실 수는 따로 받아 붙인다
      complexesIn(r, [...kinds]).then((list) => {
        if (!fresh()) return;
        setRegionPins([]); setComplexes(withKnownCounts(list));
        if (list.some((c) => !vacCount.has(c.id))) withVacancyCounts(list).then((l) => fresh() && setComplexes(l));
      });
    }
    // 뉴스는 지도를 넓혀도 공실처럼 늘 보이게 (2026-12-23 사장님) — 위치 있는 기사가 아직 수백 건이라 넓게 봐도 가벼움
    if (!L.news) setNewsPins([]);
    // 공실뉴스 칸 · 발행된 것 · 화면 안 1000개
    else {
      let nq = supabase.from("articles").select("id, article_no, title, subtitle, section2, lat, lng, thumbnail_url, published_at, author_name").eq("status", "APPROVED").eq("is_deleted", false)
        .eq("section1", "공실뉴스");
      if (cat !== "all") nq = nq.in("section2", section2Names(CATS[cat].name)); // [전체]는 공실뉴스 기사 모두
      void nq.lte("published_at", new Date().toISOString())
      .gte("lat", s0).lte("lat", n0).gte("lng", w0).lte("lng", e0).order("published_at", { ascending: false }).limit(1000)
      .then(({ data }) => setNewsPins(((data as NewsPin[]) || []).filter((x) => x.lat && x.lng)));
    }
    // 분양은 [신축/분양/재건축] 칸에서만 (2026-12-06 사장님)
    if (cat !== "sale" || !(L.psLive || L.psDone) || r.latitudeDelta > 4) setPresalePins([]);
    else fetchPresalePins(s0, w0, n0, e0).then((l) => fresh() && setPresalePins(l.filter((x) => (presaleStage(x).done ? L.psDone : L.psLive))));
    // 부동산은 확대했을 때만 (구 단위보다 가까이) — 넓게 볼 땐 공실·뉴스만, 가까이 모이면 지도에서 숫자로 묶임 (2026-12-23 사장님)
    if (!L.agency || r.latitudeDelta > 0.3) setAgencyPins([]);
    else supabase.from("agencies").select("owner_id, name, lat, lng").gte("lat", s0).lte("lat", n0).gte("lng", w0).lte("lng", e0).limit(150)
      .then(({ data }) => setAgencyPins(((data as AgencyPin[]) || []).filter((x) => x.lat && x.lng && x.owner_id)));
  }, [cat]);
  // 내 위치 — 브라우저 위치를 물어 지도에 파란 점
  const [locating, setLocating] = useState(false);
  const goMe = () => {
    if (!navigator.geolocation) { alert("이 브라우저는 위치 찾기를 지원하지 않습니다."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLocating(false); mapRef.current?.showMe(pos.coords.latitude, pos.coords.longitude); },
      (e) => {
        setLocating(false);
        if (e.code === e.PERMISSION_DENIED) alert("위치 권한이 필요합니다.\n브라우저 설정에서 공실뉴스의 위치 권한을 켜 주세요.");
        else alert("위치를 찾지 못했습니다.\n휴대폰의 위치(GPS)가 켜져 있는지 확인해 주세요.");
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 15_000 },
    );
  };
  const toggleLayer = (k: keyof typeof layers) => { const next = { ...layers, [k]: !layers[k] }; setLayers(next); loadLayers(region, next); };
  // 앱의 "다시 들어올 때 새로 받기"(useFocusEffect)는 웹에선 화면을 새로 열 때마다 새로 받으므로 따로 두지 않음

  // [지도 표시] 실거래 — 칸에 맞는 것 하나만
  const dealKind = COMPLEX_KIND[cat];
  // [전체]는 실거래 세 가지를 모두 고를 수 있게
  const dealKinds: ("apt" | "offi" | "villa")[] = cat === "all" ? ["apt", "offi", "villa"] : dealKind ? [dealKind] : [];
  const DEAL_LABEL = { apt: "아파트실거래", offi: "오피스텔실거래", villa: "빌라/주택실거래" } as const;

  // 경공매 넓게 보기 — 약 1km 칸 건수를 원 숫자로 (가까이 가면 하나하나)
  const [aucRaw, setAucRaw] = useState<{ z: "grid"; list: AucRegion[] } | null>(null);
  const aucSeq = useRef(0);
  const layersRef = useRef(layers);
  useEffect(() => { layersRef.current = layers; });
  const onRegion = (r: Region) => {
    setRegion(r);
    if (hasAuc) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const z = r.latitudeDelta >= 0.06 ? "grid" : "near";
        const my = ++aucSeq.current;
        setLoading(true);
        if (z === "grid") {
          fetchAucAgg(z).then((list) => { if (my !== aucSeq.current) return; setLoading(false); setErr(""); if (mixed) setAucRows([]); else setRows([]); setAucRaw({ z, list }); })
            .catch(() => { if (my === aucSeq.current) { setLoading(false); setErr("경공매를 불러오지 못했어요."); } });
        } else fetchRows("auction", r, site?.ownerId, site?.pickedIds).then((res) => {
          if (my !== aucSeq.current) return;
          setAucRaw(null);
          if (mixed) { setLoading(false); setAucRows(res.error ? [] : res.data); } else apply(res);
        });
      }, 500);
    }
    if (layerTimer.current) clearTimeout(layerTimer.current);
    layerTimer.current = setTimeout(() => loadLayers(r, layersRef.current), 150);
  };

  const shown = useMemo(() => applyFilters(cat, filters, rows.filter((v) => matchPill(cat, pills, v))), [rows, pills, filters, cat]);
  const visible = useMemo(() => shown.filter((v) => inRegion(region, v)), [shown, region]);
  // 넓게 볼 때 — 칸마다 고른 종류만 더한 건수를 점 하나로 (w = 건수)
  const aucDots = useMemo<Vacancy[]>(() => {
    if (!hasAuc || !aucRaw) return [];
    const ps = mixed ? CATS.auction.pills : pills;
    return aucRaw.list.map((x) => ({ id: `g${x.key}`, lat: x.lat, lng: x.lng, __w: ps.reduce((t, p) => t + (x.c[p] || 0), 0) })).filter((y) => y.__w > 0);
  }, [hasAuc, mixed, aucRaw, pills]);
  const aucWideN = useMemo(() => aucDots.filter((v) => inRegion(region, v)).reduce((t, v) => t + v.__w, 0), [aucDots, region]);

  // 지도 위 뉴스 — [뉴스 N] 단추 · 목록 (2026-12-06 사장님: 앱처럼)
  const visibleNews = useMemo(() => newsPins.filter((n) => inRegion(region, n as unknown as Vacancy)), [newsPins, region]);
  const openNews = (l: NewsPin[]) => {
    setNewsListData([...l].sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")))
      .map((n) => ({ id: n.id, article_no: n.article_no, title: n.title, subtitle: n.subtitle, section2: n.section2, thumbnail_url: n.thumbnail_url, published_at: n.published_at })));
    router.push("/m/network/news");
  };
  const openList = (title: string, items: Vacancy[]) => { setListData(cat, title, items); router.push(`${base}/m/network/list`); };
  const onCluster = (c: Cluster) => {
    // 경공매 넓게 보기 원 — 칸 묶음이라 실제 물건을 받아서 목록으로
    //  [전체]는 한 원에 공실·경공매가 섞일 수 있어 — 칸 묶음만 받아 오고 나머지는 그대로 합친다
    const agg = c.items.filter((v) => v.__w), plain = c.items.filter((v) => !v.__w);
    const onlyAuc = plain.every((v) => v.trade_type === "경매");
    if (agg.length) {
      const keys = agg.map((v) => String(v.id).slice(1));
      setLoading(true);
      fetchAucCells(keys, mixed ? "auction" : cat, mixed ? CATS.auction.pills : pills).then((list) => { setLoading(false); openList(onlyAuc ? "경공매" : "공실·경공매", [...plain, ...list]); })
        .catch(() => { setLoading(false); alert("경공매 목록을 불러오지 못했어요."); });
      return;
    }
    openList(auction || (mixed && onlyAuc) ? "경공매" : c.label, c.items);
  };
  const fc = filterCount(cat, filters);
  const tint = auction ? C.auction : C.navy;
  // 단지에 속한 공실은 따로 핀을 그리지 않는다 — 단지 말풍선의 파란 숫자로 보인다
  const pinPoints = useMemo(() => {
    if (!complexes.length) return shown;
    const cx = new Set(complexes.map((c) => c.id));
    return shown.filter((v) => !(v.complex_id && cx.has(v.complex_id)));
  }, [shown, complexes]);
  // [전체] 경공매 — 거래유형·가격 같은 조건을 걸면 공실 조건이라 경공매는 숨긴다
  const aucShown = mixed && fc === 0;
  const aucVisible = useMemo(() => (aucShown ? aucRows.filter((v) => inRegion(region, v)) : []), [aucShown, aucRows, region]);
  const mapPoints = auction ? (aucRaw ? aucDots : shown) : mixed ? [...pinPoints, ...(aucShown ? (aucRaw ? aucDots : aucRows) : [])] : pinPoints;

  // 단지를 누르면 단지 정보 창 — 모바일 공실열람과 같은 창(AptDetailPanel, 아래에서 올라옴). 앱 단지 화면도 이 창을 본뜬 것 (2026-11-30 사장님: "단지를 클릭하면 단지 정보가 안나와")
  const [apt, setApt] = useState<AptDetail | null>(null);
  const [aptLoading, setAptLoading] = useState(false);
  const aptSeq = useRef(0);
  const onComplex = (c: Complex) => openApt(c.id);
  // SNS 단지시세정보 글의 링크(홈페이지 /network?apt=)로 왔으면 — 그 단지 창을 열고 지도도 그 단지로 (2026-12-10 사장님)
  const aptOnce = useRef(false);
  useEffect(() => {
    // 목록에서 뒤로 돌아온 경우 화면이 예전 주소로 그려질 수 있어 — 지금 주소의 ?apt= 도 본다 (2026-12-15)
    const want = aptId || new URLSearchParams(window.location.search).get("apt") || "";
    if (!want || aptOnce.current) return;
    aptOnce.current = true;
    setAptLoading(true);
    fetch(`/api/apt-prices?id=${encodeURIComponent(want)}`).then((r) => r.json()).catch(() => null).then((res) => {
      setAptLoading(false);
      const c = res?.success ? (res.complex as AptDetail) : null;
      if (!c) return;
      setApt(c);
      if (Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
        gotoRef.current = { lat: c.lat, lng: c.lng, at: "apt" };
        mapRef.current?.moveTo({ latitude: c.lat, longitude: c.lng, latitudeDelta: 0.007, longitudeDelta: 0.007 });
      }
    });
  }, [aptId]); // eslint-disable-line react-hooks/exhaustive-deps
  const openApt = (id: string) => {
    const my = ++aptSeq.current;
    setAptLoading(true);
    fetch(`/api/apt-prices?id=${encodeURIComponent(id)}`).then((r) => r.json()).catch(() => null).then((res) => {
      if (my !== aptSeq.current) return;
      setAptLoading(false);
      if (res?.success && res.complex) setApt(res.complex as AptDetail);
      else alert(res?.error || "단지 정보를 불러오지 못했어요.");
    });
  };
  /** 단지 창의 [공실 N]·[경매 N] — 그 물건들을 받아 목록 화면으로 (앱 단지 화면과 같음) */
  const openIds = async (ids: string[], title: string, keepAptId?: string) => {
    const uniq = [...new Set(ids)].slice(0, 300);
    if (!uniq.length) return;
    // 목록 화면으로 넘어가면 이 지도 화면이 닫혀 단지 창도 잊힌다 — 지금 주소에 단지 번호(?apt=)를 적어 두어
    //  뒤로가기로 돌아오면 같은 단지 창이 다시 열리게 (2026-12-15 사장님: "뒤로가기 하면 지도로 가네")
    if (keepAptId) {
      const u = new URL(window.location.href);
      u.searchParams.set("apt", keepAptId);
      window.history.replaceState({ ...(window.history.state || {}) }, "", u.pathname + u.search + u.hash);
    }
    setLoading(true);
    const { data } = await supabase.from("vacancies").select(VACANCY_LIST_FIELDS).in("id", uniq).eq("status", "ACTIVE");
    setLoading(false);
    openList(title, ((data as Vacancy[]) || []).map(safeLoc));
  };
  // 구·동 말풍선을 누르면 그 지역 분석 창 — 모바일 공실열람과 같은 창(RegionPanel). 앱은 동네 분석 화면(/area) (2026-11-30 사장님: "동별 정보도 안나와")
  //  시·도·블럭은 앱처럼 한 단계 가까이
  const [area, setArea] = useState<{ level: "gu" | "dong"; r: RegionAgg; kind: AptKind } | null>(null);
  const [subAreas, setSubAreas] = useState<RegionAgg[] | null>(null);
  const backArea = useRef<typeof area>(null); // 지역 창에서 연 단지 — 단지 창을 닫으면 그 지역 창으로
  useEffect(() => {
    if (!area || area.level === "dong") { setSubAreas(null); return; }
    let alive = true;
    setSubAreas(null);
    fetchRegions("dong", area.kind).then((l) => { if (alive) setSubAreas(l || []); });
    return () => { alive = false; };
  }, [area?.level, area?.r.key, area?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // 휴대폰 뒤로가기 = 동네 분석만 닫기 (2026-11-30 사장님) — 열 때 기록 한 칸, 닫을 때 그 칸을 되돌린다 (단지 창 AptDetailPanel 과 같은 방식)
  //  분석에서 단지를 열면 단지 창이 그 위에 한 칸 더 쌓고, 단지 창을 닫으면 이 칸으로 돌아와 분석이 다시 보인다
  const areaOpen = !!area;
  useEffect(() => {
    if (!areaOpen) return;
    if (!window.history.state?.areaPanel) window.history.pushState({ ...(window.history.state || {}), areaPanel: 1 }, "");
    const onPop = (e: PopStateEvent) => { if ((e.state as { areaPanel?: number } | null)?.areaPanel) return; e.stopImmediatePropagation(); setArea(null); };
    window.addEventListener("popstate", onPop, true);
    return () => window.removeEventListener("popstate", onPop, true);
  }, [areaOpen]);
  const closeArea = () => { if (window.history.state?.areaPanel) window.history.back(); else setArea(null); };
  const onRegionTap = (x: RegionPin) => {
    const lv = x.id.split(":")[0];
    const got = regionAggOf.current.get(x.id);
    if ((lv === "gu" || lv === "dong") && got) { setArea({ level: lv, r: got.agg, kind: got.kind }); return; }
    mapRef.current?.moveTo({ latitude: x.lat, longitude: x.lng, latitudeDelta: x.zoom, longitudeDelta: x.zoom });
  };
  // 홈페이지: 단지 공실은 지도에 불러온 매물(내 매물 + 공실네트워크)만 — 서버의 단지 공실 번호에는 비공개 매물도 있다
  const aptVacIds = (d: AptDetail) => [...shown.filter((v) => v.complex_id === d.id).map((v) => String(v.id)), ...(site ? [] : d.vacancy_ids || [])];
  const goRegister = () => router.push(REGISTER_URL);
  // 공실뉴스 /m/network 는 이 지도로 바로 오므로 바로 들어왔으면 홈으로 (2026-12-22)
  const goBack = () => { if (window.history.length > 1) router.back(); else router.push(site ? `${base}/m/network` : "/m"); };

  const iconBtn: React.CSSProperties = { background: "none", border: 0, cursor: "pointer", display: "flex", alignItems: "center", fontFamily: "inherit" };

  return (
    <div style={{ position: "fixed", top: 0, bottom: site ? "env(safe-area-inset-bottom)" : "calc(60px + env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 448, overflow: "hidden", background: "#eef0f3" }}>
      <style>{`
        @keyframes nwSlideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
        @keyframes nwBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
        @keyframes nwSpin{to{transform:rotate(360deg)}}
        .nw-bob{animation:nwBob 1.8s ease-in-out infinite}
        .nw-spin{display:inline-block;width:20px;height:20px;border-radius:50%;border:2.5px solid #d1d5db;border-top-color:${C.navy};animation:nwSpin .8s linear infinite}
        .nw-chips{scrollbar-width:none}.nw-chips::-webkit-scrollbar{display:none}
        .nw-press:active{opacity:.6}
        .nw-cat-item:active,.nw-cell:active{background:#f3f4f6 !important}
      `}</style>
      <VacancyMap ref={mapRef} initial={SEOUL} points={mapPoints} auction={auction} onRegion={onRegion} onCluster={onCluster}
        complexes={complexes} bounds={bounds} onComplex={onComplex}
        news={site ? [] : newsPins} onNews={(n) => router.push(`/m/network/news/${n.article_no || n.id}`)}
        // 뉴스 숫자 동그라미 — 앱처럼 "뉴스 N개" 목록으로 (2026-12-06 사장님)
        onNewsGroup={(l) => openNews(l)}
        // 부동산 — 누르면 부동산 화면(사무소 카드 · 공실 · 기사) (2026-12-06 사장님, 앱 /agency/[id] 와 같음)
        agencies={site ? [] : agencyPins} onAgency={(a) => router.push(`/m/network/agency/${a.owner_id}`)}
        // 분양 — 누르면 분양 상세 창(앱 /presale/[id] · PC 분양 창과 같은 것) (2026-12-06 사장님)
        presales={auction ? [] : presalePins} onPresale={(x) => openPresale(x.id)}
        onPlace={setPlaceInfo}
        // 지역 말풍선 — 앱은 동·구를 누르면 동네 분석(/area)이지만 웹엔 아직 없어 시·도·구·동·블럭 모두 한 단계 확대 (2026-11-30)
        regions={auction ? [] : regionPins} onRegionTap={onRegionTap} />

      {/* 위 — 첫 줄: ‹ · 지도 가운데 동네 ▾ · 🔍 ……… ⚙ 상세검색 / 둘째 줄: 종류 네모 + 필터 칸 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, background: "#fff", paddingBottom: 8, borderBottom: `1px solid ${C.line}`, zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", height: 56, padding: "0 8px", background: "#fff", borderBottom: `1px solid ${C.line}`, paddingTop: "env(safe-area-inset-top)" }}>
          <button style={{ ...iconBtn, padding: "10px 14px 10px 4px" }} onClick={goBack} aria-label="뒤로가기"><IoChevronBack size={28} color={C.text} /></button>
          <button style={{ ...iconBtn, gap: 4, maxWidth: "55%", marginLeft: 8, padding: 0, minWidth: 0 }} onClick={() => setRegionOpen(true)} aria-label="지역 고르기">
            <span style={{ fontSize: 20, fontWeight: 800, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{place || CATS[cat].name}</span>
            <IoCaretDown size={13} color="#9ca3af" style={{ flexShrink: 0 }} />
          </button>
          <button style={{ ...iconBtn, marginLeft: 6, padding: 6 }} onClick={() => setSearchOpen(true)} aria-label="지역, 지하철역 검색"><IoSearchOutline size={24} color={C.text} /></button>
          {/* 내 위치 — 지도 오른쪽에서 검색 돋보기 옆으로 (2026-12-06 사장님) */}
          <button style={{ ...iconBtn, marginLeft: 2, padding: 6 }} onClick={goMe} disabled={locating} aria-label="내 위치">
            {locating ? <span className="nw-spin" /> : <IoLocate size={23} color={C.text} />}
          </button>
          <div style={{ flex: 1 }} />
          <button onClick={() => setSheet(true)} aria-label="상세검색"
            style={{ position: "relative", width: 44, height: 40, borderRadius: 10, border: `1px solid ${fc ? tint : "#e5e7eb"}`, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <IoOptionsOutline size={22} color={fc ? tint : "#374151"} />
            {!!fc && <span style={{ position: "absolute", top: -6, right: -6, minWidth: 18, height: 18, borderRadius: 9, color: "#fff", fontSize: 11, fontWeight: 800, textAlign: "center", lineHeight: "18px", padding: "0 4px", boxSizing: "border-box", background: tint }}>{fc}</span>}
          </button>
        </div>
        <div className="nw-chips" style={{ display: "flex", gap: 6, padding: "8px 12px 0", overflowX: "auto" }}>
          {/* 맨 앞 지금 종류 네모 — 누르면 다른 종류 목록, 고르면 지금 보던 자리 그대로 그 종류 지도로 */}
          <button onClick={() => setCatOpen(true)} aria-label="물건 종류 바꾸기"
            style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 4, height: 36, padding: "0 12px", borderRadius: 8, background: C.navy, border: 0, cursor: "pointer", fontFamily: "inherit" }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: "#fff", whiteSpace: "nowrap" }}>{CATS[cat].name}</span>
            <IoCaretDown size={11} color="#fff" />
          </button>
          {chipsOf(cat).map((k) => {
            const val = chipText(k, cat, filters, pills);
            const on = k === "pills" ? pills.length !== CATS[cat].pills.length : !!val;
            const label = k === "pills" ? val : on ? val : SEC_TITLE[k];
            return (
              <button key={k} onClick={() => setOnly(k)}
                style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 4, height: 36, padding: "0 12px", borderRadius: 8, background: "#fff", border: `1px solid ${on ? tint : "#e5e7eb"}`, cursor: "pointer", fontFamily: "inherit" }}>
                <span style={{ fontSize: 14, fontWeight: on ? 800 : 600, color: on ? tint : "#374151", maxWidth: 130, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
                <IoChevronDown size={13} color={on ? tint : "#6b7280"} />
              </button>
            );
          })}
        </div>
      </div>

      {/* 오른쪽 — [지도 표시] 목록(처음엔 펼침, ✕ 로 접기) — 공실뉴스·공실홈페이지 같은 모양 (공실홈페이지는 우리동네뉴스·부동산 없음) · [내 위치]는 위 검색 옆 */}
      <div style={{ position: "absolute", right: 12, top: 118, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, zIndex: 9 }}>
        {/* 지도 표시 — 처음엔 펼쳐 둔다 (2026-12-06 사장님: "내용을 풀어서 보여 달라") · 오른쪽 위 검정 ✕ 로 접으면 레이어 그림 단추, 누르면 다시 펼침 */}
        {!auction && hasLayerRows && !layerOpen && (
          <button style={{ ...layerBtn, borderColor: (layers.news || layers.agency || (cat === "sale" && (layers.psLive || layers.psDone)) || (cat === "all" && (layers.apt || layers.offi || layers.villa))) ? C.navy : "#e5e7eb" }} onClick={() => setLayerOpen(true)} aria-label="지도 표시 펼치기">
            <IoLayersOutline size={22} color={C.navy} />
          </button>
        )}
        {!auction && hasLayerRows && layerOpen && (
          <div style={{ position: "relative", background: "#fff", borderRadius: 10, padding: "6px 30px 6px 10px", boxShadow: "0 2px 6px rgba(0,0,0,.15)" }}>
            <button onClick={() => setLayerOpen(false)} aria-label="지도 표시 접기"
              style={{ position: "absolute", top: 4, right: 4, width: 24, height: 24, border: 0, background: "none", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <IoClose size={18} color="#111827" />
            </button>
            {dealKinds.map((dk) => (
              <button key={dk} style={layerRow} onClick={() => toggleLayer(dk)}>
                {layers[dk] ? <IoCheckbox size={20} color={colorOf(dk)} /> : <IoSquareOutline size={20} color="#9ca3af" />}
                <span style={{ fontSize: 14, fontWeight: layers[dk] ? 800 : 600, color: layers[dk] ? colorOf(dk) : "#374151" }}>{DEAL_LABEL[dk]}</span>
              </button>
            ))}
            {([["news", "우리동네뉴스", NEWS_ORANGE], ["agency", "부동산", "#1a2e5a"], ["psLive", "분양 (진행중)", PRESALE], ["psDone", "분양 (완료)", PRESALE_DIM]] as const).filter(([k]) => (!site || (k !== "news" && k !== "agency")) && (cat === "sale" || (k !== "psLive" && k !== "psDone"))).map(([k, label, color]) => (
              <button key={k} style={layerRow} onClick={() => toggleLayer(k)}>
                {layers[k] ? <IoCheckbox size={20} color={color} /> : <IoSquareOutline size={20} color="#9ca3af" />}
                <span style={{ fontSize: 14, fontWeight: layers[k] ? 800 : 600, color: layers[k] ? color : "#374151" }}>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {(loading || aptLoading) && <div style={loadingBox}><span className="nw-spin" /></div>}
      {presale && createPortal(<PresaleDetailPanel item={presale} mobile onClose={() => setPresale(null)} />, document.body)}
      {/* 동네 분석은 한 페이지 — body 에 띄워 아래 메뉴까지 덮는다 (지도 칸 안에 두면 아래 메뉴가 위로 올라옴) */}
      {area && !apt && createPortal(
        <RegionPanel
          siteMode={!!site}
          mobile
          fullPage
          level={area.level}
          region={area.r}
          kind={area.kind}
          color={colorOf(area.kind)}
          subRegions={subAreas}
          onClose={closeArea}
          // 동별 줄 — 그 동 분석으로, 지도도 그 동으로
          onRegion={(lv, r) => {
            if (lv === "sido") return;
            setArea({ level: lv, r, kind: area.kind });
            const d = lv === "gu" ? 0.15 : 0.03;
            mapRef.current?.moveTo({ latitude: r.lat, longitude: r.lng, latitudeDelta: d, longitudeDelta: d });
          }}
          // 단지 줄 — 지도를 그 단지로 + 단지 창. 단지 창을 닫으면 보던 지역 창으로
          //  2026-12-01 사장님: 단지 정보가 오기 전 잠깐 지도가 보이던 것 → 분석 창은 그대로 두고(위에 도는 표시), 단지 정보가 오면 단지 창으로 바뀐다
          //  (단지 창이 떠 있는 동안은 위 조건 !apt 로 분석 창이 숨는다. 불러오기에 실패하면 분석 창이 그대로 남는다)
          onComplex={(id, lat, lng) => {
            backArea.current = area;
            if (Number.isFinite(lat) && Number.isFinite(lng)) mapRef.current?.moveTo({ latitude: lat, longitude: lng, latitudeDelta: 0.007, longitudeDelta: 0.007 }, id);
            openApt(id);
          }}
        />,
        document.body,
      )}
      {/* 분석 창 위에서 단지 정보를 불러오는 동안 — 분석 창보다 위에 도는 표시 */}
      {area && !apt && aptLoading && createPortal(
        <div style={{ ...loadingBox, position: "fixed", top: "45%", zIndex: 9001 }}><span className="nw-spin" /></div>,
        document.body,
      )}
      {apt && (
        // 홈페이지 단지 창 [전화하기]·[문자 문의] 연락처 (2026-12-15)
        <AptSiteContactCtx.Provider value={site ? { name: site.officeName, phone: site.phone, sms: site.header?.smsNumber || site.phone } : null}>
        <AptDetailPanel
          siteMode={!!site}
          mobile
          detail={apt}
          onClose={() => { setApt(null); if (backArea.current) { setArea(backArea.current); backArea.current = null; } }}
          vacancyCount={new Set(aptVacIds(apt)).size}
          onShowVacancies={() => openIds(aptVacIds(apt), apt.name, apt.id)}
          onShowAuctions={() => openIds(apt.auction_ids || [], `${apt.name} 경공매`, apt.id)}
          // [뉴스 N] — 여러 기사 목록 화면이 웹에 없어 가장 최근 기사 하나를 연다
          onShowNews={site ? undefined : () => { const n = [...(apt.news || [])].sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")))[0]; if (n) router.push(`/m/network/news/${n.id}`); }}
        />
        </AptSiteContactCtx.Provider>
      )}
      {!!err && <div style={loadingBox}><span style={{ color: C.red, fontWeight: 700, fontSize: 14 }}>{err}</span></div>}

      {/* 아래 — 말풍선 · [○○ 공실등록] · [↻ 초기화] · [지도 위 공실 N ›] */}
      <div style={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", flexDirection: "column", gap: 10, zIndex: 9, pointerEvents: "none" }}>
        {/* 홈페이지: 공실뉴스 공실등록 말풍선·단추 대신 그 부동산 [물건 접수] (2026-12-01) */}
        {site && (
          <div style={{ display: "flex", gap: 8, alignItems: "center", pointerEvents: "none" }}>
            <a href={`${base}/intake`} className="nw-press"
              style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 4, background: "#fff", border: `2px solid ${site.accent}`, borderRadius: 12, padding: "8px 12px", boxShadow: "0 2px 5px rgba(0,0,0,.15)", fontFamily: "inherit", pointerEvents: "auto", textDecoration: "none" }}>
              <IoAdd size={16} color={site.accent} style={{ flexShrink: 0 }} />
              <span style={{ fontWeight: 800, color: site.accent, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>내 물건 내놓기 · {site.officeName}</span>
            </a>
            {/* 전화 — 지도를 덜 가리게 작은 단추 하나 (2026-12-02 사장님) */}
            {site.phone && (
              <a href={`tel:${site.phone}`} className="nw-press" aria-label="전화하기"
                style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 4, background: site.accent, borderRadius: 12, padding: "9px 12px", boxShadow: "0 2px 5px rgba(0,0,0,.15)", pointerEvents: "auto", textDecoration: "none", color: "#fff", fontWeight: 800, fontSize: 14 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                전화
              </a>
            )}
          </div>
        )}
        {!auction && !site && <Hint onPress={goRegister} />}
        {!auction && !site && (
          <button className="nw-press" onClick={goRegister}
            style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 4, background: "#fff", border: `2px solid ${C.navy}`, borderRadius: 12, padding: "8px 12px", boxShadow: "0 2px 5px rgba(0,0,0,.15)", cursor: "pointer", fontFamily: "inherit", pointerEvents: "auto" }}>
            <IoAdd size={16} color={C.navy} />
            <span style={{ fontWeight: 800, color: C.navy, fontSize: 14 }}>{cat === "bldg" ? "건물/빌딩 매매등록" : cat === "sale" ? "분양등록" : `${REG_LABEL[cat] ? `${REG_LABEL[cat]} ` : ""}공실등록`}</span>
          </button>
        )}
        <div style={{ display: "flex", gap: 8, pointerEvents: "auto" }}>
          {/* 조건이 걸려 있으면 왼쪽에 흰 [↻ 초기화] — 위쪽 칸·상세검색 조건을 한 번에 풀기 (지도 위치는 그대로) */}
          {(fc > 0 || pills.length !== CATS[cat].pills.length) && (
            <button className="nw-press" onClick={() => { setFilters(EMPTY_FILTERS); setPills(CATS[cat].pills); }} aria-label="조건 초기화"
              style={{ height: 50, display: "flex", alignItems: "center", gap: 4, padding: "0 16px", borderRadius: 12, background: "#fff", border: `1.5px solid ${C.navy}`, boxShadow: "0 1px 4px rgba(0,0,0,.12)", cursor: "pointer", fontFamily: "inherit" }}>
              <IoRefresh size={17} color={C.navy} /><span style={{ color: C.navy, fontWeight: 800, fontSize: 15 }}>초기화</span>
            </button>
          )}
          {mixed ? (
            // [전체] — 공실 N · 경공매 N 두 단추 (경공매를 넓게 볼 때는 한 단계 가까이)
            <>
              <button className="nw-press" style={{ ...listBtn, background: C.navy }} onClick={() => openList("공실광고", visible)}>공실 {comma(visible.length)} ›</button>
              {aucShown && (aucRaw ? (
                <button className="nw-press" style={{ ...listBtn, background: C.navy }} onClick={() => mapRef.current?.moveTo({ ...region, latitudeDelta: AUC_NEAR, longitudeDelta: AUC_NEAR })}>

                  {/* "확대해서 보기" 글은 뺌 — 누르면 그대로 한 단계 가까이 (2026-12-23 사장님) */}
                  경공매 {comma(aucWideN)} ›
                </button>
              ) : (
                <button className="nw-press" style={{ ...listBtn, background: C.navy }} onClick={() => openList("경공매", aucVisible)}>경공매 {comma(aucVisible.length)} ›</button>
              ))}
            </>
          ) : auction && aucRaw ? (
            // 넓게 볼 때는 목록 대신 한 단계 가까이 (건수가 수천이라)
            <button className="nw-press" style={{ ...listBtn, background: C.auction }} onClick={() => mapRef.current?.moveTo({ ...region, latitudeDelta: AUC_NEAR, longitudeDelta: AUC_NEAR })}>
              지도 위 경공매 {comma(aucWideN)}건 ›
            </button>
          ) : (
            <button className="nw-press" style={{ ...listBtn, background: auction ? C.auction : C.navy }} onClick={() => openList(auction ? "경공매" : "공실광고", visible)}>
              지도 위 {auction ? "경공매" : cat === "bldg" ? "매매" : cat === "sale" ? "신축/분양" : "공실"} {visible.length} ›
            </button>
          )}
          {/* 우리동네뉴스를 켜면 옆에 주황 [뉴스 N] (폭 1/3) → 뉴스 목록 → 기사 (2026-12-06 사장님: 앱처럼) */}
          {!auction && !site && layers.news && (
            <button className="nw-press" style={{ ...listBtn, flex: 0.5, background: NEWS_ORANGE, whiteSpace: "nowrap" }} onClick={() => openNews(visibleNews)} disabled={!visibleNews.length}>
              뉴스 {visibleNews.length} ›
            </button>
          )}
        </div>
      </div>

      {/* 종류 목록 — 네모 바로 아래. 빈 곳을 누르면 닫힘. 고르면 지금 보던 자리 그대로 그 종류 지도로 */}
      {catOpen && (
        <div style={{ position: "absolute", inset: 0, zIndex: 50 }}>
          <div style={{ position: "absolute", inset: 0 }} onClick={() => setCatOpen(false)} />
          <div style={{ position: "absolute", left: 12, top: 106, minWidth: 190, padding: "4px 0", borderRadius: 10, background: "#fff", border: "1px solid #e5e7eb", boxShadow: "0 3px 10px rgba(0,0,0,.16)" }}>
            {/* 홈페이지: [공실네트워크]에서 숨긴 종류는 목록에서도 뺀다 (모바일 칸 이름 apart = 홈페이지 apt, 2026-12-02) */}
            {(Object.keys(CATS) as CatKey[]).filter((k) => !site || (k === "all" ? false : k === "auction" ? site.auctionOn !== false : !(site.kindsOff || []).includes(k === "apart" ? "apt" : k))).map((k) => (
              <button key={k} className="nw-cat-item"
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "11px 14px", background: "#fff", border: 0, cursor: "pointer", fontFamily: "inherit" }}
                onClick={() => {
                  setCatOpen(false);
                  if (k === cat) return;
                  router.replace(`${base}/m/network/map?cat=${k}&lat=${region.latitude}&lng=${region.longitude}&at=cat${Date.now()}`);
                }}>
                <span style={{ fontSize: 15, fontWeight: k === cat ? 800 : 600, color: k === cat ? C.navy : "#374151" }}>{CATS[k].name}</span>
                {k === cat ? <IoCheckmark size={16} color={C.navy} /> : null}
              </button>
            ))}
          </div>
        </div>
      )}
      <RegionPicker open={regionOpen} onClose={() => setRegionOpen(false)} currentSido={placeInfo?.sido} currentGu={placeInfo?.gu}
        onPick={(r) => { const d = r.level === "sido" ? 0.6 : r.level === "gu" ? 0.12 : 0.03; mapRef.current?.moveTo({ latitude: r.lat, longitude: r.lng, latitudeDelta: d, longitudeDelta: d }); }} />
      <FilterSheet open={sheet || !!only} only={sheet ? null : only} cat={cat} value={filters} pills={pills}
        countFor={(f, pl) => applyFilters(cat, f, rows.filter((v) => matchPill(cat, pl, v))).length}
        onApply={(f, pl) => {
          setFilters(f); setPills(pl);
          const next = applyFilters(cat, f, rows.filter((v) => matchPill(cat, pl, v)));
          // 맞는 공실이 지금 화면 밖에만 있으면 그 공실들이 보이게 지도를 옮긴다 — ‹ 뒤로 오면 그 공실들이 보이게
          if (next.length && !next.some((v) => inRegion(region, v))) { const fit = fitRegion(next); if (fit) mapRef.current?.moveTo(fit); }
          setSheet(false); setOnly(null);
          if (!next.length) { alert("조건에 맞는 공실이 없어요\n조건을 바꾸거나 [초기화]를 눌러 보세요."); return; }
          openList(`${CATS[cat].name} 조건 검색 ${next.length}`, next);
        }}
        onClose={() => { setSheet(false); setOnly(null); }} />
      {searchOpen && (
        <PlaceSearch getKakao={() => mapRef.current?.kakao()} onClose={() => setSearchOpen(false)}
          onPick={(it, level) => {
            setSearchOpen(false);
            // 카카오 단계 ↔ 위도 폭 (levelOf 의 반대) — 주소는 건물 하나, 장소는 조금 넓게. 고른 자리에 주황 이름 표시
            const d = 0.0015 * 2 ** (level - 1);
            mapRef.current?.moveTo({ latitude: it.lat, longitude: it.lng, latitudeDelta: d, longitudeDelta: d }, undefined, it.label);
          }} />
      )}
    </div>
  );
}

const layerBtn: React.CSSProperties = { width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 10, background: "#fff", border: "1px solid #e5e7eb", boxShadow: "0 1px 4px rgba(0,0,0,.12)", cursor: "pointer", padding: 0 };
const layerRow: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, padding: "8px 0", background: "none", border: 0, cursor: "pointer", fontFamily: "inherit", width: "100%", textAlign: "left" };
const loadingBox: React.CSSProperties = { position: "absolute", top: 120, left: "50%", transform: "translateX(-50%)", background: "#fff", borderRadius: 99, padding: 10, boxShadow: "0 1px 4px rgba(0,0,0,.15)", display: "flex", zIndex: 8 };
const listBtn: React.CSSProperties = { flex: 1, height: 50, borderRadius: 12, border: 0, color: "#fff", fontWeight: 800, fontSize: 15.5, boxShadow: "0 2px 6px rgba(0,0,0,.2)", cursor: "pointer", fontFamily: "inherit" };
