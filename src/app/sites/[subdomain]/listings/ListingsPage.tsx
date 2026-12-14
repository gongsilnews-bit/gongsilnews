"use client";

/**
 * 추천물건 페이지 (2026-12-01 사장님) — 내 매물 전부를 물건 구분별로 보고 찾기 (지금 홈 디자인 틀 SitePageShell 안에, 디자인은 우리 홈 모양)
 *  ┌ 왼쪽: 매물 종류 목록 (아파트 · 오피스텔 … , 건수) · 그 밑에 테마 목록 (12-01 사장님 샘플)
 *  ├ (지도 · 지역 고르기 · 조건 검색 칸은 12-01 뺌)
 *  ├ 지도 밑: 조건 검색 칸 — 거래 · 사진/즉시입주/급매 · 매매가 · 보증금 · 월세 · 면적 · 층 · 방 · 건물명 · [매물 검색] [초기화] (지도와 같은 폭)
 *  └ 아래: 검색된 매물 N개 · 정렬 · 카드형/목록형 · 홈과 같은 카드
 *  지도와 아래 목록은 연결 — 지도를 움직이면 지도에 보이는 물건만 (공실열람과 같음)
 *  휴대폰: 종류는 가로 알약, 지도는 낮게(접기), 조건 칸은 접어 두고 펼치기
 */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";
import { vacancyPrice, type Theme } from "../theme";
import type { PortalVariant } from "../portal/PortalHeader";
import VacancySection from "../sections/VacancySection";
import { loadKakao } from "../sections/NetworkMapSection";

const noop = () => () => {};
const kindOf = (v: any) => String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "기타";
const photoOf = (v: any) => (Array.isArray(v?.images) ? v.images[0] : null) || null;
const titleOf = (v: any) => v?.building_name || `${[v?.sigungu, v?.dong].filter(Boolean).join(" ")} ${kindOf(v)}`.trim();
const m2Of = (v: any) => Number(v?.exclusive_m2 || v?.supply_m2 || 0);
const priceNum = (v: any) => Number(v?.deposit || 0) + Number(v?.monthly_rent || 0) * 100;
const hasXY = (v: any) => Number(v?.lat) && Number(v?.lng);
const themesOf = (v: any): string[] => (Array.isArray(v?.themes) ? v.themes : []);
// 단지 — 단지 번호(complex_id, 공실 등록 때 지번으로 붙음)가 있으면 그것으로, 없으면 같은 이름끼리. 이름도 없으면 묶지 않는다 (추측 금지)
const complexKeyOf = (v: any) => (v?.complex_id ? `c:${v.complex_id}` : String(v?.building_name || "").trim() ? `n:${String(v.building_name).trim()}` : "");
const COMPLEX_KINDS = /아파트|오피스텔|주상복합|분양권/; // 단지 목록을 보여 줄 종류 (2026-12-06 사장님: 공실닷컴처럼)
// 테마 앞 단색 그림 (2026-12-06 사장님) — 테마는 회원이 적는 말이라 낱말로 고르고, 없으면 기본(꼬리표)
const THEME_ICONS: [RegExp, string][] = [
  [/역세권|역$|지하철|역근처|역사/, "M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 10h14M9 14h.01M15 14h.01M8 21l2-4M16 21l-2-4"],
  [/주차/, "M5 3h14v18H5zM10 17V7h3a3 3 0 0 1 0 6h-3"],
  [/채광|햇|남향|해/, "M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10"],
  [/뷰|전망|가시성|조망/, "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6"],
  [/로열층|로얄|층/, "M12 3 2 8l10 5 10-5-10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5"],
  [/즉시입주|입주/, "M14 3h5v18h-5M10 17l5-5-5-5M15 12H3"],
  [/신축|새/, "M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"],
  [/풀옵션|옵션|가구/, "M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2zM5 18v2M19 18v2"],
  [/가성비|저렴|급매|무권리|무피|마이너스/, "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01"],
  [/반려|애완|펫/, "M12 14c-3 0-5 2.5-5 4.5 0 1.5 1.5 2.5 3 2l2-.5 2 .5c1.5.5 3-.5 3-2 0-2-2-4.5-5-4.5zM6 9.5a1.8 2.2 0 1 0 0 .01M18 9.5a1.8 2.2 0 1 0 0 .01M9.5 5a1.8 2.2 0 1 0 0 .01M14.5 5a1.8 2.2 0 1 0 0 .01"],
  [/학군|초품아|학교|학원/, "M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5M22 9v6"],
  [/대출|전세대출|안심/, "M3 10h18M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18M12 3l9 5H3z"],
  [/리모델링|수리|인테리어|올수리/, "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"],
  [/수익|투자|수익률|갭/, "M3 20h18M6 16l4-5 3 3 6-7M15 7h4v4"],
  [/사옥|빌딩|건물|통임대|메디컬|오피스|사무실/, "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M3 21h18M8 7h4M8 11h4M8 15h4"],
  [/루프탑|옥상|테라스|마당|정원/, "M12 3c-3 4-6 6-6 10a6 6 0 0 0 12 0c0-4-3-6-6-10zM12 21v-6"],
  [/하이엔드|고급|럭셔리/, "M6 3h12l4 6-10 12L2 9zM2 9h20M9 3l3 6 3-6M12 9v12"],
  [/엘리베이터|승강기/, "M5 3h14v18H5zM12 3v18M8.5 9l1.5-2 1.5 2M15.5 15 14 17l-1.5-2"],
  [/코너|대로|유동/, "M4 21V9l8-6 8 6v12M9 21v-6h6v6"],
];
const THEME_DEFAULT = "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01";
export const themeIcon = (t: string) => (THEME_ICONS.find(([re]) => re.test(t))?.[1] || THEME_DEFAULT);
const optsOf = (v: any): string[] => (Array.isArray(v?.options) ? v.options : []); // 공실 등록의 선택사항(옵션)

// 왼쪽 목록 순서 — 공실열람 종류 순서를 따른다 (없는 이름은 뒤에)
const KIND_ORDER = ["아파트", "주상복합", "오피스텔", "빌라/연립", "빌라", "다세대", "단독/다가구", "단독", "타운하우스", "원룸", "투룸", "쓰리룸", "사무실", "지식산업센터", "상가", "점포", "건물/빌딩", "빌딩", "공장/창고", "공장", "창고", "토지", "분양권", "재건축", "재개발"];
const rankKind = (k: string) => { const i = KIND_ORDER.indexOf(k); return i < 0 ? 999 : i; };

const SORTS = [
  { k: "new", label: "최신순" },
  { k: "low", label: "가격 낮은순" },
  { k: "high", label: "가격 높은순" },
  { k: "big", label: "면적 큰순" },
] as const;
type SortK = (typeof SORTS)[number]["k"];
const STEP = 24;
const BACK_KEY = "gs-lp-back"; // 휴대폰 상세에서 [뒤로] 올 때 되살릴 목록 상태

/** 조건 검색 칸 값 — 금액은 만원, 면적은 평 */
type Cond = {
  trade: string; photo: boolean; now: boolean; urgent: boolean;
  saleMin: string; saleMax: string; depMin: string; depMax: string; rentMin: string; rentMax: string;
  areaMin: string; areaMax: string; floorMin: string; floorMax: string; rooms: string; name: string;
  opts: string[]; // 고른 옵션 — 모두 갖춘 물건만
};
const EMPTY: Cond = { trade: "", photo: false, now: false, urgent: false, saleMin: "", saleMax: "", depMin: "", depMax: "", rentMin: "", rentMax: "", areaMin: "", areaMax: "", floorMin: "", floorMax: "", rooms: "", name: "", opts: [] };
const NO_PRICE = { saleMin: "", saleMax: "", depMin: "", depMax: "", rentMin: "", rentMax: "" };
const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(/[^\d.]/g, "")));
const inRange = (val: number, min: string, max: string) => { const a = num(min), b = num(max); return (a == null || val >= a) && (b == null || val <= b); };
const man = (won: any) => Math.round(Number(won || 0) / 10000); // 원 → 만원

function match(v: any, c: Cond) {
  if (c.trade && v.trade_type !== c.trade) return false;
  if (c.photo && !photoOf(v)) return false;
  if (c.now && !themesOf(v).some((t) => /즉시입주/.test(t))) return false;
  if (c.urgent && !themesOf(v).some((t) => /급매/.test(t))) return false;
  const isSale = v.trade_type === "매매" || v.trade_type === "전세";
  if ((c.saleMin || c.saleMax) && !(isSale && inRange(man(v.deposit), c.saleMin, c.saleMax))) return false;
  if ((c.depMin || c.depMax) && !(!isSale && inRange(man(v.deposit), c.depMin, c.depMax))) return false;
  if ((c.rentMin || c.rentMax) && !inRange(man(v.monthly_rent), c.rentMin, c.rentMax)) return false;
  if ((c.areaMin || c.areaMax) && !inRange(m2Of(v) / 3.3058, c.areaMin, c.areaMax)) return false;
  if ((c.floorMin || c.floorMax) && !inRange(Number(v.current_floor || 0), c.floorMin, c.floorMax)) return false;
  if (c.opts.length && !c.opts.every((o) => optsOf(v).includes(o))) return false;
  if (c.rooms && (c.rooms === "4" ? Number(v.room_count || 0) < 4 : Number(v.room_count || 0) !== Number(c.rooms))) return false;
  if (c.name.trim() && ![v.building_name, v.sigungu, v.dong, kindOf(v), String(v.vacancy_no || "")].join(" ").toLowerCase().includes(c.name.trim().toLowerCase())) return false;
  return true;
}

export default function ListingsPage(p: { subdomain: string; variant?: PortalVariant; officeName: string; logoUrl?: string | null; theme: Theme; listings: any[]; phone?: string; phoneFirst?: boolean }) {
  const { theme, listings } = p;
  const accent = theme.primary;
  const base = useSyncExternalStore(noop, () => (window.location.pathname.startsWith("/sites/") ? `/sites/${p.subdomain}` : ""), () => "");
  const isPhone = useSyncExternalStore(
    (cb) => { window.addEventListener("resize", cb); return () => window.removeEventListener("resize", cb); },
    () => window.innerWidth < 821, () => !!p.phoneFirst // 서버가 미리 본 값 — 처음부터 휴대폰 모양으로 (깜빡임 없게)
  );

  const [kind, setKind] = useState("");
  const [sido, setSido] = useState("");
  const [gu, setGu] = useState("");
  const [dong, setDong] = useState("");
  const [complexF, setComplexF] = useState(""); // 고른 단지 (complexKeyOf 값) — 누르면 바로 걸린다
  const [themeF, setThemeF] = useState<string[]>([]); // 고른 테마 — 여럿 고르면 모두 붙은 물건만 (2026-12-06 사장님: 중복 선택)
  const toggleTheme = (k: string) => { setThemeF((t) => (t.includes(k) ? t.filter((x) => x !== k) : [...t, k])); setLimit(STEP); };
  const [form, setForm] = useState<Cond>(EMPTY); // 칸에 적는 중인 값
  const [cond, setCond] = useState<Cond>(EMPTY); // [매물 검색]으로 적용된 값
  const [sort, setSort] = useState<SortK>("new");
  const [view, setView] = useState<"card" | "list">("card");
  const [limit, setLimit] = useState(STEP);
  const [mapOpen, setMapOpen] = useState(true);
  const [condOpen, setCondOpen] = useState(false); // 휴대폰에서 조건 칸 펼침
  // 오른쪽 [검색]으로 조건 검색 칸을 열고 닫는다 (2026-12-01 사장님) · 처음엔 PC 는 열린 채로, 휴대폰은 접힌 채로 (2026-12-06 사장님)
  //  처음 값은 서버가 미리 본 휴대폰 여부(phoneFirst) — 태블릿 등 서버가 못 알아본 휴대폰 폭은 켜진 뒤 한 번 접는다
  const [searchOpen, setSearchOpen] = useState(!p.phoneFirst);
  useEffect(() => { if (window.innerWidth < 821 && backScroll.current == null) setSearchOpen(false); }, []); // 처음 한 번만 — 그 뒤엔 회원이 연 대로
  const [bounds, setBounds] = useState<{ s: number; w: number; n: number; e: number } | null>(null); // 지도에 보이는 범위 — null 이면 전체

  // 휴대폰: 상세는 다른 페이지로 넘어가므로, 뒤로 오면 목록이 처음(전체)으로 돌아갔다 (2026-12-07 사장님)
  //  넘어가기 직전에 고른 조건 · 펼친 개수 · 스크롤 자리를 잠깐 적어 두고, [뒤로]로 돌아왔을 때만 되살린다 (메뉴로 새로 들어오면 전체)
  const backScroll = useRef<number | null>(null);
  const saveForBack = () => {
    try {
      sessionStorage.setItem(BACK_KEY, JSON.stringify({ path: window.location.pathname, at: Date.now(), y: window.scrollY,
        kind, sido, gu, dong, complexF, themeF, form, cond, sort, view, limit, searchOpen, condOpen }));
    } catch {}
  };
  useLayoutEffect(() => {
    let st: any = null;
    try { st = JSON.parse(sessionStorage.getItem(BACK_KEY) || "null"); sessionStorage.removeItem(BACK_KEY); } catch {}
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    // 테마 2 첫 화면 빠른 검색·종류·테마 목록에서 넘어온 조건 (?q=&trade=&kind=&theme=, 2026-12-14 사장님)
    if (!st || nav?.type !== "back_forward") {
      const u = new URLSearchParams(window.location.search);
      const q = u.get("q") || "", tr = u.get("trade") || "", kd = u.get("kind") || "", th = u.get("theme") || "";
      if (q || tr || kd || th) {
        if (kd) setKind(kd);
        if (th) setThemeF([th]);
        const c = { ...EMPTY, trade: tr, name: q };
        setForm(c); setCond(c);
        if (q || tr) setSearchOpen(true);
        return;
      }
    }
    if (!st || nav?.type !== "back_forward" || st.path !== window.location.pathname || Date.now() - st.at > 6 * 3600e3) return;
    setKind(st.kind || ""); setSido(st.sido || ""); setGu(st.gu || ""); setDong(st.dong || ""); setComplexF(st.complexF || "");
    setThemeF(Array.isArray(st.themeF) ? st.themeF : []); setForm({ ...EMPTY, ...st.form }); setCond({ ...EMPTY, ...st.cond });
    if (st.sort) setSort(st.sort); if (st.view) setView(st.view); if (st.limit) setLimit(st.limit);
    setSearchOpen(!!st.searchOpen); setCondOpen(!!st.condOpen);
    backScroll.current = Number(st.y) || 0;
  }, []);
  // 되살린 목록이 그려진 뒤 보던 자리로 (사진 칸이 늦게 잡혀도 맞게 한 번 더)
  useEffect(() => {
    const y = backScroll.current;
    if (y == null) return;
    backScroll.current = null;
    const go = () => window.scrollTo(0, y);
    requestAnimationFrame(go);
    const t = setTimeout(go, 250);
    return () => clearTimeout(t);
  });
  // 브라우저가 페이지를 통째로 살려 둔 경우(조건이 그대로 남음) — 적어 둔 것은 버린다
  useEffect(() => {
    const h = (e: PageTransitionEvent) => { if (e.persisted) try { sessionStorage.removeItem(BACK_KEY); } catch {} };
    window.addEventListener("pageshow", h);
    return () => window.removeEventListener("pageshow", h);
  }, []);

  const countBy = (arr: any[], f: (v: any) => string | string[]) => {
    const m = new Map<string, number>();
    arr.forEach((v) => { const x = f(v); (Array.isArray(x) ? x : [x]).filter(Boolean).forEach((k) => m.set(k, (m.get(k) || 0) + 1)); });
    return [...m.entries()];
  };
  const kinds = countBy(listings, kindOf).sort((a, b) => rankKind(a[0]) - rankKind(b[0]) || b[1] - a[1]);
  // 검색 칸은 고른 매물 종류의 물건이 실제로 가진 값만 보여 준다 (2026-12-06 사장님: 등록할 때 넣은 조건대로)
  const pool = kind ? listings.filter((v) => kindOf(v) === kind) : listings;
  const trades = ["매매", "전세", "월세", "단기"].filter((t) => pool.some((v) => v.trade_type === t));
  const opts = countBy(pool, optsOf).sort((a, b) => b[1] - a[1]).slice(0, 16);
  // 아파트·오피스텔을 고르면 단지 목록 — [이름, 건수, 열쇠], 물건 많은 순
  const complexes = useMemo(() => {
    if (!kind || !COMPLEX_KINDS.test(kind)) return [] as { key: string; name: string; n: number }[];
    const m = new Map<string, { key: string; name: string; n: number }>();
    pool.forEach((v) => {
      const key = complexKeyOf(v);
      if (!key) return;
      const name = String(v.building_name || "").trim() || titleOf(v);
      const cur = m.get(key);
      if (cur) cur.n++; else m.set(key, { key, name, n: 1 });
    });
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ko"));
  }, [pool, kind]);
  // 테마는 고른 매물 종류의 물건에 붙은 것만 (2026-12-01 사장님: "카테고리 선택하면 그것에 대한 테마가 나와야")
  const themes = countBy(kind ? listings.filter((v) => kindOf(v) === kind) : listings, themesOf).sort((a, b) => b[1] - a[1]).slice(0, 14);
  const sidos = countBy(listings, (v) => v.sido || "").sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const gus = countBy(listings.filter((v) => !sido || v.sido === sido), (v) => v.sigungu || "").sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const dongs = countBy(listings.filter((v) => (!sido || v.sido === sido) && (!gu || v.sigungu === gu)), (v) => v.dong || "").sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const hasRooms = pool.some((v) => Number(v.room_count) > 0); // 상가·사무실·토지는 방 수를 받지 않는다
  const hasFloor = pool.some((v) => Number(v.current_floor) !== 0 && v.current_floor != null && v.current_floor !== ""); // 토지는 층이 없다
  const hasNow = pool.some((v) => themesOf(v).some((t) => /즉시입주/.test(t)));
  const hasUrgent = pool.some((v) => themesOf(v).some((t) => /급매/.test(t)));

  // 조건(종류 · 지역 · 테마 · 검색 칸)에 맞는 물건 — 지도 말풍선
  const matched = useMemo(() => listings.filter((v) =>
    (!kind || kindOf(v) === kind) && (!sido || v.sido === sido) && (!gu || v.sigungu === gu) && (!dong || v.dong === dong) &&
    themeF.every((t) => themesOf(v).includes(t)) && (!complexF || complexKeyOf(v) === complexF) && match(v, cond)), [listings, kind, sido, gu, dong, themeF, complexF, cond]);
  // 아래 목록 = 그중 지도에 보이는 것 (좌표 없는 물건은 지역 조건만으로)
  const shown = useMemo(() => {
    const arr = matched.filter((v) => !bounds || !hasXY(v) || (Number(v.lat) >= bounds.s && Number(v.lat) <= bounds.n && Number(v.lng) >= bounds.w && Number(v.lng) <= bounds.e));
    const by: Record<SortK, (a: any, b: any) => number> = {
      new: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      low: (a, b) => priceNum(a) - priceNum(b),
      high: (a, b) => priceNum(b) - priceNum(a),
      big: (a, b) => m2Of(b) - m2Of(a),
    };
    return arr.sort(by[sort]);
  }, [matched, bounds, sort]);
  // 아래로 내려 [더 보기] 자리에 닿으면 저절로 다음 매물 (기사·칼럼과 같게, 2026-12-02 사장님) — 단추는 그대로 두어 눌러도 된다
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = moreRef.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((n) => n + STEP); }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, shown.length]);

  // ── 지도 ──
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const kakaoRef = useRef<any>(null);
  const overlays = useRef<any[]>([]);
  const fitting = useRef(false); // 우리가 지도를 맞추는 중에는 범위로 거르지 않는다
  const [ready, setReady] = useState(false);
  const openRef = useRef<(v: any) => void>(() => {});
  const drawRef = useRef<() => void>(() => {}); // 지도 묶음 그리기 — 아래 draw 를 매번 넣어 둔다

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    let alive = true;
    loadKakao().then((kakao) => {
      if (!alive || !mapEl.current) return;
      kakaoRef.current = kakao;
      const first = listings.find(hasXY);
      const map = new kakao.maps.Map(mapEl.current, { center: new kakao.maps.LatLng(first ? Number(first.lat) : 37.4979, first ? Number(first.lng) : 127.0276), level: 6 });
      mapRef.current = map;
      kakao.maps.event.addListener(map, "idle", () => {
        drawRef.current(); // 확대·이동하면 다시 묶기
        if (fitting.current) { fitting.current = false; setBounds(null); return; } // 우리가 맞춘 것이면 목록은 전체
        const b = map.getBounds();
        const sw = b.getSouthWest(), ne = b.getNorthEast();
        setBounds({ s: sw.getLat(), w: sw.getLng(), n: ne.getLat(), e: ne.getLng() });
        setLimit(STEP);
      });
      setReady(true);
    }).catch(() => {});
    return () => { alive = false; };
  }, [listings]);

  const fitTo = (pts: any[]) => {
    const kakao = kakaoRef.current, map = mapRef.current;
    if (!kakao || !map || !pts.length) return;
    const b = new kakao.maps.LatLngBounds();
    pts.forEach((v) => b.extend(new kakao.maps.LatLng(Number(v.lat), Number(v.lng))));
    fitting.current = true;
    map.setBounds(b, 40, 40, 40, 40);
  };
  // 지도 표시 — 가까운 물건은 동그라미 숫자로 묶고, 하나만 있으면 가격 말풍선 (2026-12-01 사장님: "매물 동그라미에 숫자로")
  //  동그라미를 누르면 그 자리로 한 단계 확대. 지도를 움직이거나 확대할 때마다 다시 묶는다
  //  2026-12-09 사장님: 공실열람 지도·어플과 같이 — 확대하면 큰 묶음 자리에서 흩어지고, 축소하면 모이며 사라진다. 색은 한 가지(반투명 테두리 뺌)
  const ptsRef = useRef<any[]>([]);
  const anchorRef = useRef<any>(null);
  const draw = () => {
    const kakao = kakaoRef.current, map = mapRef.current;
    if (!kakao || !map) return;
    if (!document.getElementById("gs-lg-style")) {
      const st = document.createElement("style");
      st.id = "gs-lg-style";
      st.textContent = ".gs-lg{transition:transform .22s ease-out,opacity .22s}";
      document.head.appendChild(st);
    }
    const proj = map.getProjection();
    if (!anchorRef.current) anchorRef.current = new kakao.maps.LatLng(37.5665, 126.978);
    const a0 = proj.containerPointFromCoords(anchorRef.current);
    const px = (lat: number, lng: number) => { const p = proj.containerPointFromCoords(new kakao.maps.LatLng(lat, lng)); return { x: p.x - a0.x, y: p.y - a0.y }; };
    const CELL = 64; // 화면에서 이 칸(px) 안의 물건은 하나로 묶는다 (고정점 기준 — 지도를 옮겨도 묶음이 그대로)
    const cells = new Map<string, any[]>();
    ptsRef.current.forEach((v) => {
      const pt = px(Number(v.lat), Number(v.lng));
      const key = `${Math.floor(pt.x / CELL)}:${Math.floor(pt.y / CELL)}`;
      (cells.get(key) || cells.set(key, []).get(key)!).push(v);
    });
    type G = { key: string; ids: string[]; n: number; lat: number; lng: number; o?: any; el?: HTMLElement };
    const old: G[] = overlays.current as any;
    const where: Record<string, number> = {}, same: Record<string, number> = {};
    old.forEach((g, i) => { g.ids.forEach((id) => { where[id] = i; }); same[g.key] = i; });
    const kept = new Set<number>(), ghost: Record<number, G> = {};
    const play = (el: HTMLElement, t: string, o: string) => {
      el.style.transition = "none"; el.style.transform = t; el.style.opacity = o;
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ""; el.style.transform = ""; el.style.opacity = ""; }));
    };
    const next: G[] = [...cells.values()].map((g) => {
      const lat = g.reduce((a, v) => a + Number(v.lat), 0) / g.length;
      const lng = g.reduce((a, v) => a + Number(v.lng), 0) / g.length;
      const ids = g.map((v) => String(v.id));
      const ng: G = { key: ids.join(",") + "|" + accent, ids, n: g.length, lat, lng };
      const si = same[ng.key];
      if (si != null && old[si].o && Math.abs(old[si].lat - lat) < 1e-9 && Math.abs(old[si].lng - lng) < 1e-9) {
        ng.o = old[si].o; ng.el = old[si].el; kept.add(si); return ng; // 그대로인 것은 두기 (깜빡임 없음)
      }
      const el = document.createElement("div");
      el.className = "gs-lg";
      if (g.length === 1) {
        const v = g[0];
        el.style.cssText = `padding:4px 8px;border-radius:6px;background:${accent};color:#fff;font-size:12px;font-weight:800;white-space:nowrap;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.25)`;
        el.textContent = `${v.trade_type || ""} ${vacancyPrice(v)}`.trim();
        el.onclick = () => openRef.current(v);
        ng.o = new kakao.maps.CustomOverlay({ map, position: new kakao.maps.LatLng(lat, lng), content: el, yAnchor: 1.1, clickable: true, zIndex: 2 });
      } else {
        const size = g.length >= 100 ? 58 : g.length >= 20 ? 50 : 42;
        el.style.cssText = `width:${size}px;height:${size}px;border-radius:999px;background:${accent};color:#fff;display:flex;align-items:center;justify-content:center;font-size:${size >= 50 ? 16 : 14}px;font-weight:900;cursor:pointer;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25)`;
        el.textContent = String(g.length);
        el.title = `물건 ${g.length}건 — 눌러서 확대`;
        el.onclick = () => {
          const b = new kakao.maps.LatLngBounds();
          g.forEach((v) => b.extend(new kakao.maps.LatLng(Number(v.lat), Number(v.lng))));
          const lv = map.getLevel();
          map.setBounds(b, 60, 60, 60, 60);
          if (map.getLevel() >= lv) map.setLevel(Math.max(1, lv - 1), { anchor: new kakao.maps.LatLng(lat, lng), animate: { duration: 300 } });
        };
        ng.o = new kakao.maps.CustomOverlay({ map, position: new kakao.maps.LatLng(lat, lng), content: el, yAnchor: 0.5, xAnchor: 0.5, clickable: true, zIndex: 3 });
      }
      ng.el = el;
      const pi = where[ids[0]], pg = pi == null ? null : old[pi];
      if (pg && pg.n > ng.n) { const a = px(pg.lat, pg.lng), b = px(lat, lng); play(el, `translate(${(a.x - b.x) * 0.5}px,${(a.y - b.y) * 0.5}px)`, ".5"); }
      else if (pg && pg.n < ng.n) { play(el, "scale(.85)", "0"); ids.forEach((id) => { const j = where[id]; if (j != null && ghost[j] == null && old[j].n < ng.n) ghost[j] = ng; }); }
      else play(el, "scale(.85)", "0");
      return ng;
    });
    old.forEach((pg, i) => {
      if (kept.has(i) || !pg.o) return;
      const to = ghost[i];
      if (!to || !pg.el) { pg.o.setMap(null); return; }
      const a = px(pg.lat, pg.lng), b = px(to.lat, to.lng);
      pg.el.style.transform = `translate(${(b.x - a.x) * 0.5}px,${(b.y - a.y) * 0.5}px)`;
      pg.el.style.opacity = "0"; pg.el.style.pointerEvents = "none";
      setTimeout(() => pg.o.setMap(null), 240);
    });
    overlays.current = next as any;
  };
  useEffect(() => { drawRef.current = draw; });
  // 조건이 바뀌면 다시 찍고, 지도를 그 물건들에 맞춘다 (목록은 전체로)
  useEffect(() => {
    if (!kakaoRef.current || !mapRef.current) return;
    ptsRef.current = matched.filter(hasXY);
    fitTo(ptsRef.current);
    drawRef.current();
  }, [matched, ready, accent]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (mapOpen && mapRef.current) setTimeout(() => mapRef.current?.relayout(), 50); }, [mapOpen]);

  // 종류를 바꾸면 그 종류에 없는 거래·테마·옵션은 풀어 준다
  const pickKind = (nk: string) => {
    const np = nk ? listings.filter((v) => kindOf(v) === nk) : listings;
    setKind(nk);
    setComplexF("");
    setThemeF((t) => t.filter((x) => np.some((v) => themesOf(v).includes(x))));
    const fix = (c: Cond): Cond => ({
      ...c,
      trade: c.trade && !np.some((v) => v.trade_type === c.trade) ? "" : c.trade,
      opts: c.opts.filter((o) => np.some((v) => optsOf(v).includes(o))),
      rooms: np.some((v) => Number(v.room_count) > 0) ? c.rooms : "",
    });
    setForm(fix); setCond(fix);
    setLimit(STEP);
  };
  // 거래를 바꾸면 금액 칸이 바뀌므로 적어 둔 금액은 비운다
  // 거래는 누르는 즉시 걸린다 (2026-12-06 사장님: 종류·단지와 같은 줄) — 금액 칸이 바뀌므로 적어 둔 금액은 비운다
  const pickTrade = (t: string) => {
    const f = (c: Cond): Cond => (c.trade === t ? c : { ...c, ...NO_PRICE, trade: t });
    setForm(f); setCond(f); setLimit(STEP);
  };
  // 옵션도 테마처럼 누르는 즉시 걸린다 (여러 개 → 모두 갖춘 물건만)
  const toggleOpt = (o: string) => {
    const flip = (c: Cond): Cond => ({ ...c, opts: c.opts.includes(o) ? c.opts.filter((x) => x !== o) : [...c.opts, o] });
    setForm(flip); setCond(flip); setLimit(STEP);
  };

  const showAll = () => { setBounds(null); fitTo(matched.filter(hasXY)); };
  const condRef = useRef(cond); condRef.current = cond;
  const search = () => { setCond(form); setLimit(STEP); };
  // [매물 검색] 단추 없이 — 금액·면적·층수·건물명도 적는 대로 0.4초 뒤 걸린다 (2026-12-06 사장님)
  useEffect(() => {
    const t = setTimeout(() => { setCond((c) => (JSON.stringify(c) === JSON.stringify(form) ? c : form)); if (JSON.stringify(condRef.current) !== JSON.stringify(form)) setLimit(STEP); }, 400); // 바뀐 게 없으면 펼친 개수는 그대로 ([뒤로] 되살림)
    return () => clearTimeout(t);
  }, [form]);
  // 걸린 조건 — 결과 줄에 [이름 ✕] 로 보여 주고 하나씩 푼다
  const fmtMan = (v: string) => { const n = num(v); return n == null ? "" : n >= 10000 ? `${+(n / 10000).toFixed(2)}억` : `${n.toLocaleString()}만`; };
  const rangeTxt = (a: string, b: string, f: (v: string) => string) => (a && b ? `${f(a)}~${f(b)}` : a ? `${f(a)} 이상` : `${f(b)} 이하`);
  const clearFields = (...ks: (keyof Cond)[]) => {
    const f = (c: Cond): Cond => { const n = { ...c } as any; ks.forEach((k) => { n[k] = ""; }); return n; };
    setForm(f); setCond(f); setLimit(STEP);
  };
  const clearAll = () => { setComplexF(""); setThemeF([]); setForm(EMPTY); setCond(EMPTY); setLimit(STEP); }; // 매물 종류는 남긴다
  const activeChips: { label: string; clear: () => void }[] = [];
  if (cond.trade) activeChips.push({ label: cond.trade, clear: () => pickTrade("") });
  if (complexF) activeChips.push({ label: complexes.find((c) => c.key === complexF)?.name || "단지", clear: () => { setComplexF(""); setLimit(STEP); } });
  if (cond.saleMin || cond.saleMax) activeChips.push({ label: `${cond.trade === "매매" ? "매매가" : cond.trade === "전세" ? "전세금" : "매매·전세가"} ${rangeTxt(cond.saleMin, cond.saleMax, fmtMan)}`, clear: () => clearFields("saleMin", "saleMax") });
  if (cond.depMin || cond.depMax) activeChips.push({ label: `보증금 ${rangeTxt(cond.depMin, cond.depMax, fmtMan)}`, clear: () => clearFields("depMin", "depMax") });
  if (cond.rentMin || cond.rentMax) activeChips.push({ label: `월세 ${rangeTxt(cond.rentMin, cond.rentMax, fmtMan)}`, clear: () => clearFields("rentMin", "rentMax") });
  if (cond.areaMin || cond.areaMax) activeChips.push({ label: `면적 ${rangeTxt(cond.areaMin, cond.areaMax, (v) => `${v}평`)}`, clear: () => clearFields("areaMin", "areaMax") });
  if (cond.floorMin || cond.floorMax) activeChips.push({ label: `층수 ${rangeTxt(cond.floorMin, cond.floorMax, (v) => `${v}층`)}`, clear: () => clearFields("floorMin", "floorMax") });
  if (cond.rooms) activeChips.push({ label: `방 ${cond.rooms === "4" ? "4개 이상" : `${cond.rooms}개`}`, clear: () => clearFields("rooms") });
  themeF.forEach((t) => activeChips.push({ label: t, clear: () => toggleTheme(t) }));
  cond.opts.forEach((o) => activeChips.push({ label: o, clear: () => toggleOpt(o) }));
  if (cond.name.trim()) activeChips.push({ label: `"${cond.name.trim()}"`, clear: () => clearFields("name") });
  const reset = () => { setKind(""); setSido(""); setGu(""); setDong(""); setThemeF([]); setComplexF(""); setForm(EMPTY); setCond(EMPTY); setLimit(STEP); };
  const set = (k: keyof Cond) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggle = (k: "photo" | "now" | "urgent") => setForm((f) => ({ ...f, [k]: !f[k] }));

  const openDetail = (v: any) => {
    if (window.innerWidth < 821) { saveForBack(); window.location.assign(`${base}/m/gongsil/detail/${v.id}`); return; }
    void import("../sections/WideDetailModal").then((m) => m.openWideDetail(p.subdomain, String(v.id))); // PC: 넓은 상세 팝업 (2026-12-01 사장님: 부기사처럼), 비교는 팝업 안 ↗ 새 창
  };
  useEffect(() => { openRef.current = openDetail; });

  const sel: React.CSSProperties = { height: 34, border: "1px solid #d1d5db", borderRadius: 6, padding: "0 8px", fontSize: 13.5, background: "#fff", fontFamily: "inherit", maxWidth: 150 };
  const box: React.CSSProperties = { width: isPhone ? "100%" : 76, minWidth: 0, height: 34, border: "1px solid #d1d5db", borderRadius: 6, padding: "0 8px", fontSize: 13.5, fontFamily: "inherit", textAlign: "right" };
  const chip = (on: boolean): React.CSSProperties => ({ flexShrink: 0, padding: "6px 12px", borderRadius: 999, border: `1px solid ${on ? accent : "#e5e7eb"}`, background: on ? accent : "#fff", color: on ? "#fff" : "#4b5563", fontSize: 13, fontWeight: on ? 800 : 600, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" });
  const lab: React.CSSProperties = { fontSize: 13, fontWeight: 800, color: "#374151", whiteSpace: "nowrap" };
  const range = (label: string, a: keyof Cond, b: keyof Cond, unit: string) => (
    <label style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
      <span style={{ ...lab, width: isPhone ? 54 : "auto" }}>{label}</span>
      <input inputMode="numeric" value={form[a] as string} onChange={set(a)} onKeyDown={(e) => e.key === "Enter" && search()} style={box} />
      <span style={{ color: "#9ca3af" }}>~</span>
      <input inputMode="numeric" value={form[b] as string} onChange={set(b)} onKeyDown={(e) => e.key === "Enter" && search()} style={box} />
      <span style={{ fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap" }}>{unit}</span>
    </label>
  );

  const kindList = (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
      <div style={{ padding: "12px 16px", fontSize: 15, fontWeight: 900, color: "#fff", background: accent }}>매물 종류</div>
      {[["전체", listings.length] as [string, number], ...kinds].map(([k, n]) => {
        const on = (k === "전체" && !kind) || k === kind;
        return (
          <button key={k} type="button" onClick={() => pickKind(k === "전체" ? "" : k)}
            style={{ display: "flex", alignItems: "center", width: "100%", padding: "11px 16px", border: 0, borderTop: "1px solid #f1f3f5", background: on ? "#fff7ed" : "#fff", color: on ? accent : "#1f2937", fontSize: 14.5, fontWeight: on ? 900 : 600, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
            <span style={{ flex: 1 }}>{k}</span>
            <span style={{ fontSize: 12.5, color: on ? accent : "#9ca3af", fontWeight: 700 }}>{n}</span>
            <span style={{ marginLeft: 6, color: "#cbd5e1" }}>›</span>
          </button>
        );
      })}
    </div>
  );

  // 왼쪽 아래 — 테마 목록 (2026-12-01 사장님 샘플: 매물 종류 밑에 테마)
  const themeList = themes.length > 0 && (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden", marginTop: 12 }}>
      <div style={{ padding: "12px 16px", fontSize: 15, fontWeight: 900, color: "#fff", background: accent }}>테마</div>
      {themes.map(([k, n]) => {
        const on = themeF.includes(k);
        return (
          <button key={k} type="button" onClick={() => toggleTheme(k)}
            style={{ display: "flex", alignItems: "center", width: "100%", padding: "10px 16px", border: 0, borderTop: "1px solid #f1f3f5", background: on ? "#fff7ed" : "#fff", color: on ? accent : "#1f2937", fontSize: 14, fontWeight: on ? 900 : 600, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={on ? accent : "#9ca3af"} strokeWidth={on ? 2.1 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginRight: 8 }}><path d={themeIcon(k)} /></svg>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{k}</span>
            <span style={{ fontSize: 12.5, color: on ? accent : "#9ca3af", fontWeight: 700 }}>{n}</span>
            <span style={{ marginLeft: 6, color: "#cbd5e1" }}>›</span>
          </button>
        );
      })}
    </div>
  );

  const condActive = JSON.stringify(cond) !== JSON.stringify(EMPTY);

  return (
    <div className="gs-lp" style={{ background: "#f1f3f5", color: "#111827", padding: `${isPhone ? 12 : 20}px 0 60px` }}>
      <style>{`.gs-lp .pt-scroll{scrollbar-width:none}.gs-lp .pt-scroll::-webkit-scrollbar{display:none}@media(min-width:1100px){.gs-lp .gs-list-grid{grid-template-columns:repeat(3,1fr)}}@media(min-width:1400px){.gs-lp .gs-list-grid{grid-template-columns:repeat(4,1fr)}}`}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: isPhone ? "0 12px" : "0 20px", display: "flex", gap: 20, alignItems: "flex-start" }}>
        {/* ① 왼쪽 — 매물 종류 */}
        {!isPhone && <aside style={{ width: 210, flexShrink: 0 }}>{kindList}{themeList}</aside>}

        <div style={{ flex: 1, minWidth: 0 }}>
          {isPhone && (
            <div className="pt-scroll" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10 }}>
              {[["전체", listings.length] as [string, number], ...kinds].map(([k, n]) => {
                const on = (k === "전체" && !kind) || k === kind;
                return <button key={k} type="button" onClick={() => pickKind(k === "전체" ? "" : k)} style={chip(on)}>{k} {n}</button>;
              })}
            </div>
          )}

          {/* 위쪽 지도·지역 고르기·조건 검색은 뺌 (2026-12-01 사장님) — 왼쪽 매물 종류·테마로만 거른다 */}

          {/* ③ 가운데 — 조건 검색 칸 (참고: 공동중개망 상세 검색) */}
          {/* 조건 검색 칸은 뺌 (2026-12-01 사장님: "검색도 없애줘") — 종류·테마·시/도·구·동으로만 거른다 */}

          {/* ④ 아래 — 물건 */}
          {/* ① 물건 고르기 — 매물종류 · 거래 · (아파트·오피스텔이면) 단지. 누르면 바로 걸린다, 늘 보인다 (2026-12-06 사장님: 단을 나눠서) */}
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: isPhone ? "12px 14px" : "14px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {/* 매물 종류 — 왼쪽 [매물 종류] 목록과 같은 값 (휴대폰은 위 가로 단추가 대신) */}
              {!isPhone && (
                <select value={kind} aria-label="매물 종류" onChange={(e) => pickKind(e.target.value)} style={{ ...sel, width: 130, marginRight: 4 }}>
                  <option value="">매물종류 전체</option>
                  {kinds.map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}
                </select>
              )}
              <span style={{ ...lab, width: isPhone ? 54 : 34 }}>거래</span>
              {["", ...trades].map((t) => (
                <button key={t || "all"} type="button" onClick={() => pickTrade(t)} style={chip(cond.trade === t)}>{t || "전체"}</button>
              ))}
              {/* 건물 검색 — 물건 고르기 상자 오른쪽, 적는 대로 걸린다 (2026-12-06 사장님) */}
              <span style={{ flex: 1, minWidth: isPhone ? "100%" : 12 }} />
              <label style={{ position: "relative", display: "flex", alignItems: "center", width: isPhone ? "100%" : 260 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" style={{ position: "absolute", left: 11 }}><circle cx="11" cy="11" r="7" /><line x1="16.5" y1="16.5" x2="21" y2="21" /></svg>
                <input value={form.name} onChange={set("name")} onKeyDown={(e) => e.key === "Enter" && search()} placeholder="건물명 · 단지명 · 매물번호" aria-label="건물 검색"
                  style={{ width: "100%", height: 36, border: "1px solid #d1d5db", borderRadius: 8, padding: "0 12px 0 32px", fontSize: 13.5, fontFamily: "inherit" }} />
              </label>
            </div>
            {/* 단지 — 아파트·오피스텔을 골랐을 때 (2026-12-06 사장님: 공실닷컴처럼 단지를 누르면 그 단지 물건) */}
            {complexes.length > 0 && (
              <div style={{ borderTop: "1px solid #f1f3f5", paddingTop: 12 }}>
                <div style={{ display: "grid", gridTemplateColumns: isPhone ? "repeat(2, minmax(0,1fr))" : "repeat(5, minmax(0,1fr))", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
                  {[{ key: "", name: "전체", n: pool.length }, ...complexes].map((c, i) => {
                    const on = complexF === c.key;
                    return (
                      <button key={c.key || "all"} type="button" onClick={() => { setComplexF(on && c.key ? "" : c.key); setLimit(STEP); }}
                        style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, padding: "9px 12px", border: 0, borderTop: i >= (isPhone ? 2 : 5) ? "1px solid #f1f3f5" : 0, borderLeft: i % (isPhone ? 2 : 5) ? "1px solid #f1f3f5" : 0, background: on ? accent : "#fff", color: on ? "#fff" : "#1f2937", fontSize: 13.5, fontWeight: on ? 900 : 600, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
                        {/* 고른 단지는 거래·테마 단추처럼 진한 바탕 + 흰 글씨 + ✓ (2026-12-06 사장님: 연한 초록은 고른 줄 모름) */}
                        <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{on ? "✓ " : ""}{c.name}</span>
                        <span style={{ flexShrink: 0, fontSize: 12, color: on ? "rgba(255,255,255,.85)" : "#9ca3af", fontWeight: 700 }}>{c.n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ② 상세검색 — 따로 떨어진 상자. PC 는 열린 채로, 휴대폰은 접힌 채로 (머리줄을 눌러 열고 닫기) */}
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, marginTop: 12, overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: isPhone ? "4px 8px 4px 14px" : "4px 10px 4px 18px", borderBottom: searchOpen ? "1px solid #f1f3f5" : 0 }}>
              <button type="button" onClick={() => setSearchOpen((o) => !o)} aria-expanded={searchOpen}
                style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, padding: "8px 0", border: 0, background: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
                <span style={{ fontSize: 14.5, fontWeight: 900, color: "#111827" }}>상세검색</span>
                {JSON.stringify({ ...cond, trade: "", name: "" }) !== JSON.stringify(EMPTY) && <span style={{ fontSize: 12, fontWeight: 800, color: accent }}>조건 적용 중</span>}
              </button>
              {/* 초기화 — 머리줄 [접기] 옆 (2026-12-06 사장님) */}
              <button type="button" onClick={() => { setKind(""); setThemeF([]); setComplexF(""); setForm(EMPTY); setCond(EMPTY); setLimit(STEP); }}
                style={{ height: 30, padding: "0 10px", border: "1px solid #e5e7eb", background: "#fff", borderRadius: 6, fontSize: 12.5, fontWeight: 700, cursor: "pointer", color: "#4b5563", fontFamily: "inherit" }}>↺ 초기화</button>
              <button type="button" onClick={() => setSearchOpen((o) => !o)} aria-expanded={searchOpen}
                style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 30, padding: "0 8px", border: 0, background: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#6b7280", fontFamily: "inherit" }}>
                {searchOpen ? "접기" : "펼치기"}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: searchOpen ? "rotate(180deg)" : undefined }}><path d="m6 9 6 6 6-6" /></svg>
              </button>
            </div>
            {searchOpen && (
            <div style={{ padding: isPhone ? "12px 14px" : "14px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
              {/* 사진 있는 물건 · 즉시입주 · 급매 단추는 뺌 (2026-12-06 사장님) — 즉시입주·급매는 테마 줄에 있다 */}
              <div style={{ display: "grid", gridTemplateColumns: isPhone ? "1fr" : "repeat(3, max-content)", columnGap: 28, rowGap: 10 }}>
                {/* 금액 칸은 거래마다 다르게 — 공실 등록 금액 칸과 같게 (매매가 · 전세 보증금 · 월세/단기 보증금+월세) */}
                {!form.trade && range("매매·전세가", "saleMin", "saleMax", "만원")}
                {form.trade === "매매" && range("매매가", "saleMin", "saleMax", "만원")}
                {form.trade === "전세" && range("전세금", "saleMin", "saleMax", "만원")}
                {(!form.trade || form.trade === "월세" || form.trade === "단기") && range("보증금", "depMin", "depMax", "만원")}
                {(!form.trade || form.trade === "월세" || form.trade === "단기") && range("월세", "rentMin", "rentMax", "만원")}
                {range("면적", "areaMin", "areaMax", "평")}
                {hasFloor && range("층수", "floorMin", "floorMax", "층")}
                {hasRooms && (
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ ...lab, width: isPhone ? 54 : "auto" }}>방 수</span>
                    <select value={form.rooms} onChange={set("rooms")} style={{ ...sel, width: 110 }}>
                      <option value="">전체</option><option value="1">1개</option><option value="2">2개</option><option value="3">3개</option><option value="4">4개 이상</option>
                    </select>
                  </label>
                )}
              </div>
              {/* 테마 · 옵션 — 고른 종류의 물건에 실제로 붙은 것만 (공실 등록 때 넣은 값) */}
              {themes.length > 0 && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8, borderTop: "1px solid #f1f3f5", paddingTop: 12 }}>
                  <span style={{ ...lab, width: isPhone ? 54 : 34, lineHeight: "30px", flexShrink: 0 }}>테마</span>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {themes.map(([k]) => { const on = themeF.includes(k); return (
                      // 테마 단추에도 단색 그림 — 고르면 흰색, 아니면 회색 (2026-12-06 사장님)
                      <button key={k} type="button" onClick={() => toggleTheme(k)} style={{ ...chip(on), display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={on ? "#fff" : "#9ca3af"} strokeWidth={on ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d={themeIcon(k)} /></svg>
                        {k}
                      </button>
                    ); })}
                  </div>
                </div>
              )}
              {opts.length > 0 && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8, borderTop: "1px solid #f1f3f5", paddingTop: 12 }}>
                  <span style={{ ...lab, width: isPhone ? 54 : 34, lineHeight: "30px", flexShrink: 0 }}>옵션</span>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {opts.map(([k]) => <button key={k} type="button" onClick={() => toggleOpt(k)} style={chip(form.opts.includes(k))}>{form.opts.includes(k) ? "✓ " : ""}{k}</button>)}
                  </div>
                </div>
              )}
              {/* 건물 검색은 ① 상자로, [매물 검색] 단추는 없앰 — 적는 대로 걸린다 (2026-12-06 사장님) */}
            </div>
            )}
          </div>

          {/* ③ 결과 머리 — 카드 바로 위 */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", margin: "26px 0 12px" }}>
            <span style={{ fontSize: 15, color: "#374151" }}>검색된 매물 <b style={{ color: "#111827" }}>{shown.length.toLocaleString()}</b>개</span>
            {/* 걸린 조건 — ✕ 로 하나씩 풀기 (2026-12-06 사장님: 0개여도 무엇을 풀면 되는지 보이게) */}
            {activeChips.map((c) => (
              <button key={c.label} type="button" onClick={c.clear} title={`${c.label} 풀기`}
                style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 28, padding: "0 8px 0 10px", border: `1px solid ${accent}55`, borderRadius: 999, background: `${accent}0d`, color: accent, fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
                {c.label}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            ))}
            <select value={sort} onChange={(e) => setSort(e.target.value as SortK)} style={sel}>
              {SORTS.map((s) => <option key={s.k} value={s.k}>{s.label}</option>)}
            </select>
            <span style={{ flex: 1 }} />
            {/* 카드보기 · 리스트보기 — 물건 목록 줄 오른쪽 (2026-12-01 사장님) */}
            {!isPhone && (
              <span style={{ display: "inline-flex", border: "1px solid #e5e7eb", borderRadius: 6, overflow: "hidden" }}>
                {(["card", "list"] as const).map((k) => (
                  <button key={k} type="button" onClick={() => setView(k)} style={{ height: 32, padding: "0 12px", border: 0, background: view === k ? accent : "#fff", color: view === k ? "#fff" : "#4b5563", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>{k === "card" ? "카드보기" : "리스트보기"}</button>
                ))}
              </span>
            )}
          </div>

          {shown.length === 0 ? (
            <div style={{ padding: "56px 0", textAlign: "center", color: "#6b7280", fontSize: 15, lineHeight: 1.8 }}>
              조건에 맞는 물건이 없어요.
              {activeChips.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <button type="button" onClick={clearAll} style={{ height: 38, padding: "0 18px", border: 0, borderRadius: 8, background: accent, color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>조건 모두 풀기</button>
                </div>
              )}
              <div style={{ marginTop: 10, fontSize: 14, color: "#9ca3af" }}>또는 <a href={`${base}/intake`} style={{ color: accent, fontWeight: 800 }}>찾는 집을 요청</a>해 주세요.</div>
            </div>
          ) : view === "card" || isPhone ? (
            // 카드는 홈 추천물건 칸과 같은 모양 (2026-12-01 사장님: "우리 홈에 있는 그 박스 디자인으로")
            <VacancySection listGrid subdomain={p.subdomain} officeName={p.officeName} logoUrl={p.logoUrl} theme={theme} vacancies={shown.slice(0, limit)} phone={p.phone} onPhoneOpen={saveForBack}
              hrefFor={(path) => `${base}${path}`} anchor={(id) => ({ href: `${base}${id === "intake" ? "/intake" : "/"}`, onClick: () => {} })} />
          ) : (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
              {shown.slice(0, limit).map((v) => (
                <button key={v.id} type="button" onClick={() => openDetail(v)} onMouseEnter={() => { if (window.innerWidth >= 821) void import("../sections/WideDetailModal").then((m) => m.prefetchWideDetail(p.subdomain, String(v.id))); }}
                  style={{ display: "flex", alignItems: "center", gap: 16, width: "100%", textAlign: "left", padding: "12px 18px", border: 0, borderBottom: "1px solid #f1f3f5", background: "#fff", cursor: "pointer", fontFamily: "inherit" }}>
                  <div style={{ width: 120, height: 80, borderRadius: 6, flexShrink: 0, background: `#e5e7eb center/cover no-repeat ${photoOf(v) ? `url(${photoOf(v)})` : ""}` }} />
                  <span style={{ width: 70, fontSize: 13, fontWeight: 800, color: "#9ca3af" }}>{v.vacancy_no}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 16, fontWeight: 800, color: "#111", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(v)}</span>
                    <span style={{ display: "block", fontSize: 13, color: "#6b7280", marginTop: 3 }}>{[v.sigungu, v.dong].filter(Boolean).join(" ")} · {kindOf(v)} · {v.current_floor ? `${v.current_floor}층 · ` : ""}{m2Of(v) ? formatAreaWithPy(m2Of(v), "m2") : ""}</span>
                  </span>
                  <span style={{ fontSize: 17, fontWeight: 900, color: accent, whiteSpace: "nowrap" }}>{v.trade_type} {vacancyPrice(v)}</span>
                </button>
              ))}
            </div>
          )}
          {limit < shown.length && <style>{`html{overflow-anchor:none}`}</style>}
          {limit < shown.length && (
            <div ref={moreRef} style={{ textAlign: "center", marginTop: 22 }}>
              <button type="button" onClick={() => setLimit((n) => n + STEP)} style={{ padding: "12px 32px", borderRadius: 999, border: `1px solid ${accent}`, background: "#fff", color: accent, fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                더 보기 ({shown.length - limit}건 남음)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
