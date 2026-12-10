"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * 공실네트워크 [리스트검색] 화면 (2026-12-06 사장님: "공실닷컴과 같이 지도가 나오고 검색할 수 있게")
 *  ┌ 위: 낮은 지도 — 강남·서초·송파구는 길로 나눈 블럭(public/geo/blocks/*.json, 오픈스트리트맵 자료로 만든 시험판)
 *  │   블럭마다 공실 수, 블럭을 누르면 그 블럭 공실만 (다시 누르면 풀림)
 *  │   블럭이 없는 곳은 지도에 보이는 범위의 공실
 *  └ 아래: 검색된 매물 N개 · 정렬 · 카드보기/리스트보기
 *  위쪽 종류 칸·조건(거래·가격·면적…)은 지도검색과 같은 것을 그대로 쓴다 (filter 로 받음)
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { getVacanciesForMap } from "@/app/actions/vacancy";
import { getListOffices, type ListOffice } from "@/app/actions/listOffices";
import { listArea, roomBathParts } from "@/utils/restroom";
import { getCleanAddrText, getPriceText, formatAreaWithPy, GROUP_TABS, matchGroupPill, CATEGORY_TO_PROPERTY_TYPE } from "./gongsilHelpers";
import { themeIcon } from "@/app/sites/[subdomain]/listings/ListingsPage"; // 테마 단색 그림 — 공실홈페이지 추천물건과 같은 것

const NAVY = "#2845B3";
const STEP = 24;
// 블럭 모양 — 처음엔 선을 안 그린다 (2026-12-06 사장님: "처음에 라인 진한 거 없애줘", 공실닷컴처럼)
//  마우스를 올린 블럭만 테두리, 고른 블럭은 진하게. 채움은 아주 옅게 두어야 눌린다
const LOOK = {
  off: { strokeWeight: 0, strokeOpacity: 0, fillOpacity: 0.01 },
  hover: { strokeWeight: 1, strokeOpacity: 0.7, fillOpacity: 0.12 },
  on: { strokeWeight: 1, strokeOpacity: 0.8, fillOpacity: 0.35 }, // 고른 블럭도 선은 가늘게 (2026-12-06 사장님: 공실닷컴처럼)
};
const LIST_LEVEL = 7; // 리스트검색 지도 배율 (고정) — 6에서 한 단계 줌아웃 (2026-12-06 사장님)
type Block = { name: string; dong: string; rings: [number, number][][]; box: [number, number, number, number]; center: [number, number] };

// 점이 블럭(여러 고리) 안에 있나 — 바깥 고리 안이고 구멍 고리 밖이면 안
function inRing(x: number, y: number, ring: [number, number][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inBlock(b: Block, lng: number, lat: number) {
  const [w, s, e, n] = b.box;
  if (lng < w || lng > e || lat < s || lat > n) return false;
  let c = 0;
  b.rings.forEach((r) => { if (inRing(lng, lat, r)) c++; });
  return c % 2 === 1;
}
const BLOCK_FILES = ["gangnam", "seocho", "songpa"];
function toBlocks(gj: any): Block[] {
  return (gj?.features || []).map((f: any) => {
    const g = f.geometry || {};
    const polys: [number, number][][][] = g.type === "MultiPolygon" ? g.coordinates : g.type === "Polygon" ? [g.coordinates] : [];
    const rings = polys.flat();
    const pts = rings.flat();
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const outer = polys[0]?.[0] || [];
    // 이름표 자리 — 바깥 고리 꼭짓점 평균 (블럭은 대개 볼록에 가까워 안쪽에 떨어진다)
    const cx = outer.reduce((a, p) => a + p[0], 0) / (outer.length || 1);
    const cy = outer.reduce((a, p) => a + p[1], 0) / (outer.length || 1);
    return { name: f.properties?.name || "", dong: f.properties?.dong || "", rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], center: [cx, cy] };
  });
}

const photoOf = (v: any) => {
  const ph = Array.isArray(v?.vacancy_photos) ? [...v.vacancy_photos].sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
  return String(ph[0]?.url || (Array.isArray(v?.images) ? v.images[0] : "") || "");
};
const kindOf = (v: any) => String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim();
const m2Of = (v: any) => Number(v?.exclusive_m2 || v?.supply_m2 || 0);
const priceNum = (v: any) => Number(v?.deposit || 0) + Number(v?.monthly_rent || 0) * 100;
const themesOf = (v: any): string[] => (Array.isArray(v?.themes) ? v.themes : []);
const optsOf = (v: any): string[] => (Array.isArray(v?.options) ? v.options : []);
// 왼쪽 매물 종류 순서 — 공실홈페이지 추천물건과 같게
const KIND_ORDER = ["아파트", "주상복합", "오피스텔", "빌라/연립", "빌라", "다세대", "단독/다가구", "단독", "타운하우스", "원룸", "투룸", "쓰리룸", "사무실", "지식산업센터", "상가", "점포", "건물/빌딩", "빌딩", "공장/창고", "공장", "창고", "토지", "분양권", "재건축", "재개발"];
const rankKind = (k: string) => { const i = KIND_ORDER.indexOf(k); return i < 0 ? 999 : i; };
const countBy = (arr: any[], f: (v: any) => string | string[]) => {
  const m = new Map<string, number>();
  arr.forEach((v) => { const x = f(v); (Array.isArray(x) ? x : [x]).filter(Boolean).forEach((k) => m.set(k, (m.get(k) || 0) + 1)); });
  return [...m.entries()];
};
/** 상세검색 칸 값 — 금액은 만원, 면적은 평 (공실홈페이지 추천물건과 같은 칸) */
type Cond = { trade: string; name: string; saleMin: string; saleMax: string; depMin: string; depMax: string; rentMin: string; rentMax: string; areaMin: string; areaMax: string; rooms: string; opts: string[] };
const EMPTY: Cond = { trade: "", name: "", saleMin: "", saleMax: "", depMin: "", depMax: "", rentMin: "", rentMax: "", areaMin: "", areaMax: "", rooms: "", opts: [] };
const NO_PRICE = { saleMin: "", saleMax: "", depMin: "", depMax: "", rentMin: "", rentMax: "" };
const num = (x: string) => (x.trim() === "" ? null : Number(x.replace(/[^\d.]/g, "")));
const inRange = (val: number, min: string, max: string) => { const a = num(min), b = num(max); return (a == null || val >= a) && (b == null || val <= b); };
const man = (won: any) => Math.round(Number(won || 0) / 10000);
function match(v: any, c: Cond) {
  if (c.trade && v.trade_type !== c.trade) return false;
  const isSale = v.trade_type === "매매" || v.trade_type === "전세";
  if ((c.saleMin || c.saleMax) && !(isSale && inRange(man(v.deposit), c.saleMin, c.saleMax))) return false;
  if ((c.depMin || c.depMax) && !(!isSale && inRange(man(v.deposit), c.depMin, c.depMax))) return false;
  if ((c.rentMin || c.rentMax) && !inRange(man(v.monthly_rent), c.rentMin, c.rentMax)) return false;
  if ((c.areaMin || c.areaMax) && !inRange(m2Of(v) / 3.3058, c.areaMin, c.areaMax)) return false;
  if (c.opts.length && !c.opts.every((o) => optsOf(v).includes(o))) return false;
  if (c.rooms && (c.rooms === "4" ? Number(v.room_count || 0) < 4 : Number(v.room_count || 0) !== Number(c.rooms))) return false;
  if (c.name.trim() && ![v.building_name, v.sigungu, v.dong, kindOf(v), String(v.vacancy_no || "")].join(" ").toLowerCase().includes(c.name.trim().toLowerCase())) return false;
  return true;
}
const COMPLEX_KINDS = /아파트|오피스텔|주상복합/;
const SORTS = [
  { k: "new", label: "최신순" },
  { k: "low", label: "가격 낮은순" },
  { k: "high", label: "가격 높은순" },
  { k: "big", label: "면적 큰순" },
] as const;
type SortK = (typeof SORTS)[number]["k"];

export default function GongsilListView(p: {
  /** 지도검색과 같은 조건으로 거르기 (종류 칸·거래·가격·면적…) */
  filter: (arr: any[]) => any[];
  /** 위 큰 메뉴(종류 칸)를 빼고 거르기 — 왼쪽 매물 종류는 늘 이것으로 센다 */
  base?: (arr: any[]) => any[];
  /** 위 큰 메뉴 칸 그대로 — 왼쪽 매물 종류도 같은 칸 (2026-12-10 사장님: "상단 메뉴와 좌측 메뉴가 같아야지") */
  headTabs?: { id: string; name: string; on: boolean; go: () => void }[];
  /** 중개보수 조건(공동중개 등) 딱지 — 부동산회원 이상만 (지도보기 목록과 같게) */
  showCommission?: boolean;
  /** 위 머리줄 검색칸 값 — 건물명·단지명·매물번호 */
  search?: string;
  onSearch?: (q: string) => void;
  isAuctionMode: boolean;
  mapLoaded: boolean;
  /** 처음 지도 자리 — 지도검색에서 보던 곳 */
  start?: { lat: number; lng: number; level: number } | null;
  onMapSearch: () => void;
  /** 매물을 누르면 — 목록 위 가운데 상세 창 (공실홈페이지처럼) */
  onOpen: (v: any) => void;
}) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const shapes = useRef<{ poly: any; b: Block }[]>([]);
  const [store, setStore] = useState<Map<string, any>>(new Map());
  const [bounds, setBounds] = useState<{ s: number; w: number; n: number; e: number } | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [pick, setPick] = useState<string[]>([]); // 고른 블럭 이름들 — 여러 개 고를 수 있다 (2026-12-06 사장님: "중복선택")
  const [sort, setSort] = useState<SortK>("new");
  const [view, setView] = useState<"card" | "list">("card");
  const [limit, setLimit] = useState(STEP);
  const [loading, setLoading] = useState(false);
  // 지역 고르기 — 시/도 · 시/군/구 · 읍/면/동 (2026-12-06 사장님: 공실닷컴처럼, 지하철역 검색은 뺌)
  type Reg = { code: string; name: string };
  const [sidoList, setSidoList] = useState<Reg[]>([]);
  const [guList, setGuList] = useState<Reg[]>([]);
  const [dongList, setDongList] = useState<Reg[]>([]);
  const [reg, setReg] = useState({ sido: "", gu: "", dong: "" }); // 지도 가운데 지역 (이름)
  // 공실홈페이지 추천물건과 같은 거르기 (2026-12-06 사장님: "리스트보기 할 때 이런 식으로") — 왼쪽 종류·테마, 거래·건물 검색, 상세검색
  const [kind, setKind] = useState("");
  const [complexF, setComplexF] = useState(""); // 고른 단지 이름
  const [themeF, setThemeF] = useState<string[]>([]);
  const [form, setForm] = useState<Cond>(EMPTY); // 적는 중
  const [cond, setCond] = useState<Cond>(EMPTY); // 걸린 값 (0.4초 뒤)
  const [searchOpen, setSearchOpen] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => { setCond((c) => (JSON.stringify(c) === JSON.stringify(form) ? c : form)); setLimit(STEP); }, 400);
    return () => clearTimeout(t);
  }, [form]);

  // 강남·서초·송파 (2026-12-06 사장님: 서초구·송파구도)
  useEffect(() => {
    Promise.all(BLOCK_FILES.map((f) => fetch(`/geo/blocks/${f}.json`).then((r) => r.json()).then(toBlocks).catch(() => [] as Block[])))
      .then((all) => setBlocks(all.flat()));
  }, []);

  // 지도 — 움직일 때마다 보이는 범위의 공실을 불러와 모아 둔다
  useEffect(() => {
    const kakao = (window as any).kakao;
    if (!p.mapLoaded || !kakao?.maps || !mapEl.current || mapRef.current) return;
    const st = p.start || { lat: 37.4979, lng: 127.0276, level: 6 };
    // 배율은 고정 — 넓게 한 화면 (2026-12-06 사장님: "배율을 조절하지 못하게"), 끌어서 옮기기만
    const map = new kakao.maps.Map(mapEl.current, { center: new kakao.maps.LatLng(st.lat, st.lng), level: LIST_LEVEL });
    map.setZoomable(false);
    mapRef.current = map;
    let seq = 0;
    const load = () => {
      const b = map.getBounds();
      const sw = b.getSouthWest(), ne = b.getNorthEast();
      const box = { s: sw.getLat(), w: sw.getLng(), n: ne.getLat(), e: ne.getLng() };
      setBounds((cur) => (cur && cur.s === box.s && cur.w === box.w && cur.n === box.n && cur.e === box.e ? cur : box)); // 같은 범위면 다시 그리지 않는다
      setLimit(STEP);
      const my = ++seq;
      setLoading(true);
      getVacanciesForMap({ bbox: { swLat: box.s, swLng: box.w, neLat: box.n, neLng: box.e }, is_auction: p.isAuctionMode, limit: 2000 })
        .then((res) => {
          if (!res.success || !res.data) return;
          setStore((prev) => { const next = new Map(prev); (res.data as any[]).forEach((v) => next.set(String(v.id), v)); return next; });
        })
        .catch(() => {})
        .finally(() => { if (my === seq) setLoading(false); });
    };
    kakao.maps.event.addListener(map, "idle", load);
    kakao.maps.event.addListener(map, "idle", () => syncRef.current());
    // 어떤 길로든 배율이 바뀌면 되돌린다 (두 손가락 확대 등)
    kakao.maps.event.addListener(map, "zoom_changed", () => { if (map.getLevel() !== LIST_LEVEL) map.setLevel(LIST_LEVEL); });
    load();
    syncRef.current();
  }, [p.mapLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // 경매 칸으로 바꾸면 다시 불러온다
  const firstAuction = useRef(true);
  useEffect(() => {
    if (firstAuction.current) { firstAuction.current = false; return; }
    setStore(new Map());
    fetched.current.clear();
    const map = mapRef.current, kakao = (window as any).kakao;
    if (map && kakao) kakao.maps.event.trigger(map, "idle");
  }, [p.isAuctionMode]);

  const matched = useMemo(() => p.filter([...store.values()]).filter((v) => Number(v.lat) && Number(v.lng)), [store, p]);
  // 왼쪽 매물 종류는 위 큰 메뉴와 상관없이 늘 전체 목록 (2026-12-10 사장님: "늘 전체가 보이고 클릭하면 해당에 위치하게")
  const allMatched = useMemo(() => (p.base ? p.base([...store.values()]).filter((v) => Number(v.lat) && Number(v.lng)) : matched), [store, p, matched]);
  const asideRef = useRef<HTMLElement>(null);

  // 블럭 그리기 (한 번) · 고른 블럭·공실 수가 바뀌면 모양만 바꾼다
  useEffect(() => {
    const kakao = (window as any).kakao, map = mapRef.current;
    if (!kakao || !map || !blocks.length || shapes.current.length) return;
    shapes.current = blocks.map((b) => {
      const path = b.rings.map((r) => r.map(([x, y]) => new kakao.maps.LatLng(y, x)));
      const poly = new kakao.maps.Polygon({ map, path, strokeColor: NAVY, fillColor: NAVY, ...LOOK.off });
      // 지도 위 블럭 글씨(동 이름·공실 수)는 없앰 (2026-12-06 사장님: "텍스트 지워줘") — 고른 블럭은 위 [블럭 ✕]·아래 결과 줄에
      const toggle = () => { setPick((cur) => (cur.includes(b.name) ? cur.filter((x) => x !== b.name) : [...cur, b.name])); setLimit(STEP); };
      kakao.maps.event.addListener(poly, "click", toggle);
      kakao.maps.event.addListener(poly, "mouseover", () => { if (!pickRef.current.includes(b.name)) poly.setOptions(LOOK.hover); });
      kakao.maps.event.addListener(poly, "mouseout", () => { if (!pickRef.current.includes(b.name)) poly.setOptions(LOOK.off); });
      return { poly, b };
    });
  }, [blocks, p.mapLoaded, mapRef.current]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickRef = useRef(pick); pickRef.current = pick;
  useEffect(() => {
    shapes.current.forEach(({ poly, b }) => {
      const on = pick.includes(b.name);
      poly.setOptions(on ? LOOK.on : LOOK.off);
    });
  }, [pick]);

  const picked = blocks.filter((b) => pick.includes(b.name));
  // 고른 블럭(없으면 지도에 보이는 범위) 안의 공실 — 왼쪽 종류 수는 여기서 센다
  // 아파트·오피스텔은 동을 고르면 블럭과 상관없이 그 동 공실 (2026-12-06 사장님: 공실닷컴처럼 그 동 단지 목록)
  const kindNames = countBy(matched, kindOf).map(([k]) => k);
  const complexMode = !!reg.dong && (COMPLEX_KINDS.test(kind) || (!kind && kindNames.length > 0 && kindNames.every((k) => COMPLEX_KINDS.test(k))));
  const inArea = (v: any) => {
    const lat = Number(v.lat), lng = Number(v.lng);
    if (complexMode) return v.sigungu === reg.gu && v.dong === reg.dong;
    if (picked.length) return picked.some((b) => inBlock(b, lng, lat));
    return !bounds || (lat >= bounds.s && lat <= bounds.n && lng >= bounds.w && lng <= bounds.e);
  };
  const area = useMemo(() => matched.filter(inArea), [matched, picked, bounds, complexMode, reg.gu, reg.dong]); // eslint-disable-line react-hooks/exhaustive-deps
  const allArea = useMemo(() => allMatched.filter(inArea), [allMatched, picked, bounds, complexMode, reg.gu, reg.dong]); // eslint-disable-line react-hooks/exhaustive-deps
  // 위 큰 메뉴를 누르면 왼쪽에서 불 들어온 칸이 보이게 굴린다
  const onTab = p.headTabs?.find((t) => t.on)?.id;
  useEffect(() => { asideRef.current?.querySelector<HTMLElement>("[data-on]")?.scrollIntoView({ block: "nearest" }); }, [onTab]);
  //  칸마다 수 — 위 큰 메뉴를 누른 것과 같은 거르기(그 칸 알약 전부). 경매/공매는 그 칸일 때만
  const tabCount = (id: string): number | null => {
    if (p.isAuctionMode) return id === "auction" ? area.length : null;
    if (id === "all") return allArea.length;
    const g = GROUP_TABS.find((t) => t.id === id);
    if (!g) return null;
    const pills = g.pills.filter((x) => x !== "오피스텔만 보기");
    return allArea.filter((v) => pills.some((x) => matchGroupPill(v, x, { fallbackType: CATEGORY_TO_PROPERTY_TYPE[g.base] || "" }))).length;
  };
  // 메뉴(종류·테마·거래·옵션) 이름은 불러온 공실 전체에서 정한다 — 블럭을 고르거나 지도를 옮겨도 메뉴가 사라지지 않게 (2026-12-06 사장님)
  //  수는 고른 블럭(또는 지도 범위) 안의 것, 없으면 0
  const withCount = (names: string[], arr: any[], f: (v: any) => string | string[]) => {
    const m = new Map(countBy(arr, f));
    return names.map((k) => [k, m.get(k) || 0] as [string, number]);
  };
  //  위 큰 메뉴(원룸투룸 등)를 골라도 왼쪽 종류는 [전체] 때와 같은 목록·같은 수 — 그 큰 메뉴에 드는 종류에 불이 들어온다
  const kinds = withCount(countBy(allMatched, kindOf).map(([k]) => k), allArea, kindOf).sort((a, b) => rankKind(a[0]) - rankKind(b[0]) || b[1] - a[1]);
  const menuPool = kind ? matched.filter((v) => kindOf(v) === kind) : matched;
  const pool = kind ? area.filter((v) => kindOf(v) === kind) : area;
  //  테마 이름도 위 큰 메뉴에 공실이 없으면 전체 공실에서 (메뉴가 사라지지 않게)
  const top = (arr: any[]) => countBy(arr, themesOf).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k]) => k);
  const themeNames = top(menuPool).length ? top(menuPool) : top(kind ? allMatched.filter((v) => kindOf(v) === kind) : allMatched);
  const themes = withCount(themeNames, pool, themesOf).sort((a, b) => b[1] - a[1]);
  const trades = ["매매", "전세", "월세", "단기"].filter((t) => menuPool.some((v) => v.trade_type === t));
  const opts = withCount(countBy(menuPool, optsOf).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k]) => k), pool, optsOf);
  const hasRooms = menuPool.some((v) => Number(v.room_count) > 0);
  const toggleTheme = (k: string) => { setThemeF((t) => (t.includes(k) ? t.filter((x) => x !== k) : [...t, k])); setLimit(STEP); };
  const pickTrade = (t: string) => { const f = (c: Cond): Cond => (c.trade === t ? c : { ...c, ...NO_PRICE, trade: t }); setForm(f); setCond(f); setLimit(STEP); };
  const toggleOpt = (o: string) => { const f = (c: Cond): Cond => ({ ...c, opts: c.opts.includes(o) ? c.opts.filter((x) => x !== o) : [...c.opts, o] }); setForm(f); setCond(f); setLimit(STEP); };
  // 그 동의 단지 — 건물 이름으로 묶는다 (이름 없는 공실은 묶지 않음), 매물이 있는 단지만
  const complexes = complexMode ? countBy(pool, (v) => String(v.building_name || "").trim()).sort((a, b) => a[0].localeCompare(b[0], "ko")) : [];
  const resetAll = () => { setKind(""); setThemeF([]); setForm(EMPTY); setCond(EMPTY); setLimit(STEP); p.onSearch?.(""); };
  // 위 머리줄 검색칸 → 건물명·단지명·매물번호 거르기
  useEffect(() => { setForm((f) => (f.name === (p.search || "") ? f : { ...f, name: p.search || "" })); }, [p.search]);
  const shown = useMemo(() => {
    const arr = pool.filter((v) => (!complexMode || !complexF || String(v.building_name || "").trim() === complexF) && themeF.every((t) => themesOf(v).includes(t)) && match(v, cond));
    const by: Record<SortK, (a: any, b: any) => number> = {
      new: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      low: (a, b) => priceNum(a) - priceNum(b),
      high: (a, b) => priceNum(b) - priceNum(a),
      big: (a, b) => m2Of(b) - m2Of(a),
    };
    return arr.sort(by[sort]);
  }, [pool, themeF, cond, sort, complexF, complexMode]); // eslint-disable-line react-hooks/exhaustive-deps
  // 동·종류가 바뀌면 고른 단지는 푼다
  useEffect(() => { setComplexF(""); }, [reg.dong, reg.gu, kind]);
  // 그 동 공실을 따로 불러온다 — 지도 범위 밖에 있는 것까지
  useEffect(() => {
    if (!complexMode) return;
    void getVacanciesForMap({ sigungu: reg.gu, dong: reg.dong, is_auction: p.isAuctionMode, limit: 2000 }).then((res) => {
      if (!res.success || !res.data) return;
      setStore((prev) => { const next = new Map(prev); (res.data as any[]).forEach((v) => next.set(String(v.id), v)); return next; });
    }).catch(() => {});
  }, [complexMode, reg.gu, reg.dong, p.isAuctionMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // 새로 고른 블럭의 공실을 따로 한 번 더 불러온다 — 넓은 범위로 불러올 땐 개수 제한에 걸려 빠질 수 있다 (지도는 옮기지 않는다 — 여러 개 고르는 중)
  const fetched = useRef<Set<string>>(new Set());
  useEffect(() => {
    picked.filter((b) => !fetched.current.has(b.name)).forEach((b) => {
      fetched.current.add(b.name);
      const [w, s, e, n] = b.box;
      void getVacanciesForMap({ bbox: { swLat: s, swLng: w, neLat: n, neLng: e }, is_auction: p.isAuctionMode, limit: 2000 }).then((res) => {
        if (!res.success || !res.data) return;
        setStore((prev) => { const next = new Map(prev); (res.data as any[]).forEach((v) => next.set(String(v.id), v)); return next; });
      }).catch(() => {});
    });
  }, [pick]); // eslint-disable-line react-hooks/exhaustive-deps

  // 아래로 내리면 저절로 더
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = moreRef.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((n) => n + STEP); }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, shown.length]);

  // 지역 목록 (법정동 코드) — 공실열람 지도 위 지역 고르기와 같은 곳에서
  const regFetch = (pattern: string, ignoreZero = true) =>
    fetch(`/api/regcodes?regcode_pattern=${pattern}${ignoreZero ? "&is_ignore_zero=true" : ""}`).then((r) => r.json()).then((d) => (d.regcodes || []) as Reg[]).catch(() => [] as Reg[]);
  useEffect(() => { void regFetch("*00000000", false).then(setSidoList); }, []);
  const sidoCode = sidoList.find((x) => x.name === reg.sido)?.code || "";
  useEffect(() => {
    if (!sidoCode) { setGuList([]); return; }
    void regFetch(`${sidoCode.slice(0, 2)}*00000`).then((l) => setGuList(l.map((c) => ({ code: c.code, name: c.name.split(" ").slice(1).join(" ") })).sort((a, b) => a.name.localeCompare(b.name, "ko"))));
  }, [sidoCode]);
  const guCode = guList.find((x) => x.name === reg.gu)?.code || "";
  useEffect(() => {
    if (!guCode) { setDongList([]); return; }
    void regFetch(`${guCode.slice(0, 5)}*`).then((l) => setDongList(l.filter((c) => c.code !== guCode).map((c) => { const pp = c.name.split(" "); return { code: c.code, name: pp[pp.length - 1] }; }).sort((a, b) => a.name.localeCompare(b.name, "ko"))));
  }, [guCode]);
  // 지도를 옮기면 가운데 지역을 칸에 적는다
  const syncRegion = () => {
    const kakao = (window as any).kakao, map = mapRef.current;
    if (!kakao?.maps?.services || !map) return;
    const c = map.getCenter();
    new kakao.maps.services.Geocoder().coord2RegionCode(c.getLng(), c.getLat(), (res: any[], st: any) => {
      if (st !== kakao.maps.services.Status.OK) return;
      const b = res.find((r) => r.region_type === "B") || res[0];
      if (!b) return;
      setReg((cur) => (cur.sido === b.region_1depth_name && cur.gu === b.region_2depth_name && cur.dong === b.region_3depth_name ? cur : { sido: b.region_1depth_name, gu: b.region_2depth_name, dong: b.region_3depth_name }));
    });
  };
  const syncRef = useRef(syncRegion); syncRef.current = syncRegion;
  // 칸에서 고르면 그 지역으로 지도를 옮긴다 (배율은 그대로)
  const pickRegion = (next: { sido: string; gu: string; dong: string }) => {
    setReg(next);
    const kakao = (window as any).kakao, map = mapRef.current;
    const addr = [next.sido, next.gu, next.dong].filter(Boolean).join(" ");
    if (!kakao?.maps?.services || !map || !addr) return;
    new kakao.maps.services.Geocoder().addressSearch(addr, (res: any[], st: any) => {
      if (st !== kakao.maps.services.Status.OK || !res[0]) return;
      map.setCenter(new kakao.maps.LatLng(Number(res[0].y), Number(res[0].x)));
    });
  };

  const open = (v: any) => p.onOpen(v);
  const sel: React.CSSProperties = { height: 34, border: "1px solid #d1d5db", borderRadius: 6, padding: "0 8px", fontSize: 13.5, background: "#fff", fontFamily: "inherit" };
  const chip = (on: boolean): React.CSSProperties => ({ flexShrink: 0, padding: "6px 12px", borderRadius: 999, border: `1px solid ${on ? NAVY : "#e5e7eb"}`, background: on ? NAVY : "#fff", color: on ? "#fff" : "#4b5563", fontSize: 13, fontWeight: on ? 800 : 600, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" });
  const box: React.CSSProperties = { width: 76, height: 34, border: "1px solid #d1d5db", borderRadius: 6, padding: "0 8px", fontSize: 13.5, fontFamily: "inherit", textAlign: "right" };
  const range = (label: string, a: keyof Cond, b: keyof Cond, unit: string) => (
    <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 13, fontWeight: 800, color: "#374151", whiteSpace: "nowrap" }}>{label}</span>
      <input inputMode="numeric" value={form[a] as string} onChange={(e) => setForm((f) => ({ ...f, [a]: e.target.value }))} style={box} />
      <span style={{ color: "#9ca3af" }}>~</span>
      <input inputMode="numeric" value={form[b] as string} onChange={(e) => setForm((f) => ({ ...f, [b]: e.target.value }))} style={box} />
      <span style={{ fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap" }}>{unit}</span>
    </label>
  );

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 2000, overflowY: "auto", background: "#f1f3f5" }}>
      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "16px 20px 60px", display: "flex", gap: 20, alignItems: "flex-start" }}>
        {/* 왼쪽 — 매물 종류 · 테마 (공실홈페이지 추천물건과 같은 모양) */}
        {/* 아래로 내려도 왼쪽은 그 자리에 (2026-12-06 사장님: "메뉴와 같이 고정") — 길면 그 안에서 굴린다 */}
        {/* 2026-12-10 사장님: "메뉴는 항상 보이도록" — 목록을 내려도 왼쪽 매물 종류·테마는 화면에 붙어 있고, 길면 그 안에서만 굴린다 */}
        <aside ref={asideRef} className="no-scrollbar" style={{ width: 210, flexShrink: 0, alignSelf: "flex-start", position: "sticky", top: 16, maxHeight: "calc(100vh - 200px)", overflowY: "auto", overscrollBehavior: "contain" }}>
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", fontSize: 15, fontWeight: 900, color: "#fff", background: NAVY }}>매물 종류</div>
            {(p.headTabs || []).map(({ id, name: k, on, go }) => {
              const n = tabCount(id);
              return (
                <button key={id} type="button" data-on={on ? "1" : undefined} onClick={() => { go(); setKind(""); setThemeF([]); setLimit(STEP); }}
                  style={{ display: "flex", alignItems: "center", width: "100%", padding: "11px 16px", border: 0, borderTop: "1px solid #f1f3f5", background: on ? "#eef2ff" : "#fff", color: on ? NAVY : "#1f2937", fontSize: 14.5, fontWeight: on ? 900 : 600, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
                  <span style={{ flex: 1 }}>{k}</span>
                  {n !== null && <span style={{ fontSize: 12.5, color: on ? NAVY : "#9ca3af", fontWeight: 700 }}>{n}</span>}
                  <span style={{ marginLeft: 6, color: "#cbd5e1" }}>›</span>
                </button>
              );
            })}
          </div>
          {themes.length > 0 && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden", marginTop: 12 }}>
              <div style={{ padding: "12px 16px", fontSize: 15, fontWeight: 900, color: "#fff", background: NAVY }}>테마</div>
              {themes.map(([k, n]) => {
                const on = themeF.includes(k);
                return (
                  <button key={k} type="button" onClick={() => toggleTheme(k)}
                    style={{ display: "flex", alignItems: "center", width: "100%", padding: "10px 16px", border: 0, borderTop: "1px solid #f1f3f5", background: on ? "#eef2ff" : "#fff", color: on ? NAVY : "#1f2937", fontSize: 14, fontWeight: on ? 900 : 600, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={on ? NAVY : "#9ca3af"} strokeWidth={on ? 2.1 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginRight: 8 }}><path d={themeIcon(k)} /></svg>
                    <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{k}</span>
                    <span style={{ fontSize: 12.5, color: on ? NAVY : "#9ca3af", fontWeight: 700 }}>{n}</span>
                    <span style={{ marginLeft: 6, color: "#cbd5e1" }}>›</span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
        <div style={{ flex: 1, minWidth: 0 }}>
        {/* 지도 상자 */}
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderBottom: "1px solid #f1f3f5", flexWrap: "wrap" }}>
            {/* 공실닷컴처럼 — 매물 종류 · 시/도 · 시/군/구 · 읍/면/동 */}
            {/* 매물 종류 — 위 큰 메뉴 · 왼쪽 메뉴와 같은 칸 (2026-12-10 사장님: "매물종류를 맞춰줘야지") */}
            <select value={onTab || "all"} aria-label="매물 종류" onChange={(e) => { p.headTabs?.find((t) => t.id === e.target.value)?.go(); setKind(""); setThemeF([]); setLimit(STEP); }} style={{ ...sel, width: 170 }}>
              {(p.headTabs || []).map((t) => { const n = tabCount(t.id); return <option key={t.id} value={t.id}>{t.id === "all" ? "매물종류 전체" : t.name}{n !== null ? ` (${n})` : ""}</option>; })}
            </select>
            <span style={{ color: "#d1d5db", fontSize: 18 }}>›</span>
            <select value={reg.sido} aria-label="시/도" onChange={(e) => pickRegion({ sido: e.target.value, gu: "", dong: "" })} style={{ ...sel, width: 130 }}>
              {!reg.sido && <option value="">시/도</option>}
              {sidoList.map((x) => <option key={x.code} value={x.name}>{x.name}</option>)}
            </select>
            <select value={reg.gu} aria-label="시/군/구" onChange={(e) => pickRegion({ ...reg, gu: e.target.value, dong: "" })} style={{ ...sel, width: 120 }}>
              <option value="">시/군/구</option>
              {guList.map((x) => <option key={x.code} value={x.name}>{x.name}</option>)}
            </select>
            <select value={reg.dong} aria-label="읍/면/동" onChange={(e) => pickRegion({ ...reg, dong: e.target.value })} style={{ ...sel, width: 120 }}>
              <option value="">읍/면/동</option>
              {dongList.map((x) => <option key={x.code} value={x.name}>{x.name}</option>)}
            </select>
            {/* [선택한 블럭 N개 ✕]·안내 글은 뺌 (2026-12-06 사장님: "필요 없어") — 블럭은 다시 누르면 풀린다 */}
            <span style={{ flex: 1 }} />
            {loading && <span style={{ fontSize: 12, color: "#9ca3af" }}>불러오는 중…</span>}
            <span style={{ display: "inline-flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>블럭지도검색</span>
              <span style={{ color: "#d1d5db" }}>|</span>
              <button type="button" onClick={p.onMapSearch} style={{ border: 0, background: "none", padding: 0, fontSize: 13, fontWeight: 600, color: "#6b7280", cursor: "pointer", fontFamily: "inherit" }}>지도검색</button>
            </span>
          </div>
          <div ref={mapEl} style={{ width: "100%", height: 380, background: "#eee" }} />
          {/* 아파트·오피스텔 — 그 동 단지 목록 (공실닷컴처럼 5칸), 누르면 그 단지 공실만 */}
          {complexMode && (
            <div style={{ borderTop: "1px solid #e5e7eb" }}>
              {complexes.length ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0,1fr))" }}>
                  {complexes.map(([name, n], i) => {
                    const on = complexF === name;
                    return (
                      <button key={name} type="button" onClick={() => { setComplexF(on ? "" : name); setLimit(STEP); }} title={`${name} · 매물 ${n}개`}
                        style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, padding: "8px 12px", border: 0, borderTop: i >= 5 ? "1px solid #f1f3f5" : 0, borderLeft: i % 5 ? "1px solid #f1f3f5" : 0, background: on ? NAVY : "#fff", color: on ? "#fff" : "#1f2937", fontSize: 13.5, fontWeight: on ? 800 : 500, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
                        <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{on ? "✓ " : ""}{name}</span>
                        <span style={{ flexShrink: 0, fontSize: 12, color: on ? "rgba(255,255,255,.85)" : "#9ca3af" }}>{n}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ padding: "18px 0", textAlign: "center", fontSize: 13.5, color: "#6b7280" }}>{reg.dong}에 등록된 단지 매물이 없어요.</div>
              )}
              <div style={{ padding: "6px 12px", fontSize: 12, color: "#9ca3af", borderTop: "1px solid #f1f3f5" }}>※ {reg.dong} 단지 중 매물이 있는 단지만 나옵니다. 단지를 누르면 그 단지 매물만 봅니다.</div>
            </div>
          )}
          {blocks.length > 0 && <div style={{ padding: "4px 12px", fontSize: 11, color: "#9ca3af", textAlign: "right" }}>블럭 경계 © OpenStreetMap contributors (시험판)</div>}
        </div>

        {/* 거래·건물 검색 + 상세검색을 한 상자로 (2026-12-10 사장님: "합쳐줘") — 표 모양(왼쪽 이름칸 · 오른쪽 입력칸), 모양은 우리 것 그대로 */}
        {(() => {
          const L: React.CSSProperties = { display: "flex", alignItems: "center", padding: "0 14px", minHeight: 48, background: "#f8fafc", borderTop: "1px solid #eef0f3", fontSize: 13, fontWeight: 800, color: "#374151", whiteSpace: "nowrap" };
          const C: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", padding: "8px 14px", minHeight: 48, borderTop: "1px solid #eef0f3", minWidth: 0 };
          const wide: React.CSSProperties = { ...C, gridColumn: "span 3" };
          const rng = (x: keyof Cond, y: keyof Cond, unit: string) => (<>
            <input inputMode="numeric" value={form[x] as string} onChange={(e) => setForm((f) => ({ ...f, [x]: e.target.value }))} style={box} />
            <span style={{ color: "#9ca3af" }}>~</span>
            <input inputMode="numeric" value={form[y] as string} onChange={(e) => setForm((f) => ({ ...f, [y]: e.target.value }))} style={box} />
            <span style={{ fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap" }}>{unit}</span>
          </>);
          const monthly = !form.trade || form.trade === "월세" || form.trade === "단기";
          const fields: [string, React.ReactNode][] = [
            ...(form.trade !== "월세" && form.trade !== "단기" ? [[!form.trade ? "매매·전세가" : form.trade === "매매" ? "매매가" : "전세금", rng("saleMin", "saleMax", "만원")] as [string, React.ReactNode]] : []),
            ...(monthly ? [["보증금", rng("depMin", "depMax", "만원")], ["월세", rng("rentMin", "rentMax", "만원")]] as [string, React.ReactNode][] : []),
            ["면적", rng("areaMin", "areaMax", "평")],
            ...(hasRooms ? [["방 수", (
              <select value={form.rooms} onChange={(e) => setForm((f) => ({ ...f, rooms: e.target.value }))} style={{ ...sel, width: 110 }}>
                <option value="">전체</option><option value="1">1개</option><option value="2">2개</option><option value="3">3개</option><option value="4">4개 이상</option>
              </select>
            )]] as [string, React.ReactNode][] : []),
          ];
          return (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, marginTop: 12, overflow: "hidden", display: "grid", gridTemplateColumns: "100px minmax(0,1fr) 100px minmax(0,1fr)" }}>
              {/* 거래 — 누르는 즉시 걸린다 · 오른쪽 건물 검색 */}
              <div style={{ ...L, borderTop: 0 }}>거래</div>
              <div style={{ ...wide, borderTop: 0 }}>
                {["", ...trades].map((t) => (
                  <button key={t || "all"} type="button" onClick={() => pickTrade(t)} style={chip(cond.trade === t)}>{t || "전체"}</button>
                ))}
                <span style={{ flex: 1, minWidth: 12 }} />
                {/* 건물 검색칸은 위 머리줄 오른쪽으로 옮김 (2026-12-10 사장님: "검색으로 넣어줘") */}
                <button type="button" onClick={resetAll} style={{ height: 34, padding: "0 12px", border: "1px solid #d1d5db", background: "#fff", borderRadius: 6, fontSize: 12.5, fontWeight: 700, cursor: "pointer", color: "#4b5563", fontFamily: "inherit" }}>↺ 초기화</button>
              </div>
              {/* 금액 · 면적 · 방 수 — 두 쌍씩 한 줄 */}
              {fields.map(([k, node], i) => (
                <React.Fragment key={k}>
                  <div style={L}>{k}</div>
                  <div style={i === fields.length - 1 && fields.length % 2 === 1 ? wide : C}>{node}</div>
                </React.Fragment>
              ))}
              {/* 테마·옵션 줄은 뺌 (2026-12-10 사장님) — 테마는 왼쪽 메뉴에서 */}
            </div>
          );
        })()}

        {/* 결과 머리 */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", margin: "22px 0 12px" }}>
          <span style={{ fontSize: 15, color: "#374151" }}>
            매물 <b style={{ color: "#111827" }}>{shown.length.toLocaleString()}</b>개
          </span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortK)} style={sel}>
            {SORTS.map((s) => <option key={s.k} value={s.k}>{s.label}</option>)}
          </select>
          <span style={{ flex: 1 }} />
          <span style={{ display: "inline-flex", border: "1px solid #e5e7eb", borderRadius: 6, overflow: "hidden" }}>
            {(["card", "list"] as const).map((k) => (
              <button key={k} type="button" onClick={() => setView(k)} style={{ height: 32, padding: "0 12px", border: 0, background: view === k ? NAVY : "#fff", color: view === k ? "#fff" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>{k === "card" ? "카드보기" : "리스트보기"}</button>
            ))}
          </span>
        </div>

        {shown.length === 0 ? (
          <div style={{ padding: "56px 0", textAlign: "center", color: "#6b7280", fontSize: 15 }}>{loading ? "불러오는 중…" : "조건에 맞는 매물이 없어요. 지도를 옮기거나 조건을 풀어 보세요."}</div>
        ) : view === "card" ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 16 }}>
            {shown.slice(0, limit).map((v) => {
              const ph = photoOf(v);
              return (
                <button key={v.id} type="button" onClick={() => open(v)} style={{ display: "block", textAlign: "left", padding: 0, border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden", background: "#fff", cursor: "pointer", fontFamily: "inherit" }}>
                  <div style={{ position: "relative", height: 160, background: ph ? `#e5e7eb center/cover no-repeat url(${ph})` : "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", fontSize: 13 }}>
                    {!ph && "사진 준비중"}
                    <span style={{ position: "absolute", left: 0, bottom: 0, padding: "5px 10px", background: NAVY, color: "#fff", fontSize: 12, fontWeight: 800 }}>{[kindOf(v), v.trade_type].filter(Boolean).join(" ")}</span>
                  </div>
                  <div style={{ padding: "12px 14px 14px" }}>
                    <div style={{ fontSize: 12, color: "#9ca3af", fontWeight: 700 }}>{v.vacancy_no}</div>
                    <div style={{ fontSize: 15.5, fontWeight: 800, color: "#111827", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{getCleanAddrText(v)}</div>
                    <div style={{ fontSize: 12.5, color: "#6b7280", marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{[v.sigungu, v.dong].filter(Boolean).join(" ")}{m2Of(v) ? ` · ${formatAreaWithPy(m2Of(v), "m2")}` : ""}</div>
                    <div style={{ fontSize: 17, fontWeight: 900, color: NAVY, marginTop: 8 }}>{getPriceText(v)}</div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <ListRows rows={shown.slice(0, limit)} showCommission={!!p.showCommission} onOpen={open} />
        )}
        {limit < shown.length && (
          <div ref={moreRef} style={{ textAlign: "center", marginTop: 22 }}>
            <button type="button" onClick={() => setLimit((n) => n + STEP)} style={{ padding: "12px 32px", borderRadius: 999, border: `1px solid ${NAVY}`, background: "#fff", color: NAVY, fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
              더 보기 ({shown.length - limit}건 남음)
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

// ── 리스트보기 (2026-12-10 사장님: "우리 지도보기에서 나오는 리스트 모양대로 · 쭉 일자로 · 부동산 연락처 보이게") ──
//  지도보기 왼쪽 목록 한 칸과 같은 모양(딱지·매물번호·날짜 / 주소 / 가격 / 종류|면적|방향 / 방·옵션 / 오른쪽 사진)을
//  한 줄로 길게 잇고, 사진 앞에 올린 부동산 상호·연락처. 값이 없으면 빈칸
function ListRows({ rows, showCommission, onOpen }: { rows: any[]; showCommission: boolean; onOpen: (v: any) => void }) {
  const [offices, setOffices] = useState<Record<string, ListOffice>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    const need = [...new Set(rows.map((v) => String(v.owner_id || "")).filter((id) => id && !asked.current.has(id)))];
    if (!need.length) return;
    need.forEach((id) => asked.current.add(id));
    void getListOffices(need).then((m) => setOffices((o) => ({ ...o, ...m }))).catch(() => {});
  }, [rows]);
  const sep = <span style={{ color: "#ddd", margin: "0 6px" }}>|</span>;
  const line: React.CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
      {rows.map((v) => {
        const o = offices[String(v.owner_id || "")];
        const ph = photoOf(v);
        const a = listArea(v);
        const d = new Date(v.created_at || "");
        const extra = [...roomBathParts(v), ...(Array.isArray(v.options) ? v.options : [])].filter(Boolean).join(", ");
        return (
          <button key={v.id} type="button" onClick={() => onOpen(v)}
            style={{ display: "flex", alignItems: "center", gap: 20, width: "100%", textAlign: "left", padding: "16px 20px", border: 0, borderBottom: "1px solid #eef0f3", background: "#fff", cursor: "pointer", fontFamily: "inherit" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#f8faff")} onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}>
            {/* 사진은 왼쪽 (2026-12-10 사장님) */}
            <div style={{ width: 110, height: 110, borderRadius: 6, flexShrink: 0, background: ph ? `#e5e7eb center/cover no-repeat url(${ph})` : "#f3f4f6" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                {showCommission && (v.realtor_commission || v.commission_type) && (
                  <span style={{ fontSize: 11, color: "#d9363e", border: "1px solid #d9363e", padding: "1px 5px", borderRadius: 4, fontWeight: 700 }}>{v.realtor_commission || v.commission_type}</span>
                )}
                <span style={{ fontSize: 12, color: "#d9363e", fontWeight: 700 }}>{v.vacancy_no}</span>
                {!isNaN(d.getTime()) && <span style={{ fontSize: 12, color: "#aaa" }}>{d.toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/\s/g, "")}</span>}
              </div>
              <div style={{ ...line, fontSize: 15, fontWeight: 700, color: "#111", marginBottom: 4 }}>{getCleanAddrText(v)}</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#1a73e8", marginBottom: 4 }}>{getPriceText(v)}</div>
              <div style={{ ...line, fontSize: 13, color: "#555" }}>
                {v.property_type}{sep}{a.m2 ? `${a.label}${formatAreaWithPy(a.m2, "m2")}` : "면적미상"}{sep}{v.direction || "방향없음"}
                {extra && <>{sep}<span style={{ color: "#666" }}>{extra}</span></>}
              </div>
            </div>
            {/* 올린 부동산 — 상호 · 연락처 */}
            <div style={{ width: 230, flexShrink: 0, borderLeft: "1px solid #eef0f3", paddingLeft: 18, minHeight: 60, display: "flex", flexDirection: "column", justifyContent: "center", gap: 4 }}>
              <div style={{ ...line, fontSize: 14, fontWeight: 800, color: "#1f2937" }}>{o?.name || ""}</div>
              {o?.phone && (
                <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 14, fontWeight: 700, color: "#c2410c" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
                  {o.phone}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
