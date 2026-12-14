"use client";

import React, { useMemo, useState } from "react";
import { formatAmount } from "@/app/(map)/gongsil/gongsilHelpers";
import { fillOffice, heroImageOf, heroSlides, type Theme } from "../theme";
import ViewRequestGate from "./ViewRequestGate";
import OpenVeil from "./OpenVeil";
import { openDetailWindow } from "./detailModal";
import { usePreviewPhone, isPhoneNow } from "../previewDevice";
import { getThemeTileDefaults, type ThemeTileDefault } from "@/app/actions/themeTileDefaults";

/**
 * 공실홈페이지 테마 2 — 첫 화면 (2026-12-14 사장님: "우리의 기본틀은 가지면서 디자인 레이아웃을 바꾸는 거야")
 *
 *  테마 1의 [큰 사진 + 추천물건] 자리에만 들어간다. 머리줄·공실네트워크·기사·접수·바닥글은 테마 1 것을 그대로 쓴다.
 *  · 큰 사진 위 빠른 매물 검색 → 추천물건 페이지(/listings?q=&trade=&kind=)
 *  · 본문 3단(넓을 때): 왼쪽 상담 · 가운데 NEW 매물(사진 카드)·테마·최근 등록 매물(가로 카드) · 오른쪽 매물 종류·테마
 *  · 좁으면 한 줄로. 폭 판단은 화면이 아니라 이 칸의 폭(컨테이너 쿼리) — 편집기 미리보기에서도 같게 보인다
 *  · 면적은 ㎡만 (평 쓰지 않음)
 */

interface Props {
  officeName: string;
  address?: string;
  theme: Theme;
  cfg: any;
  vacancies: any[];
  total?: number;
  maxSlides: number;
  allowVideo: boolean;
  logoUrl?: string | null;
  /** 대표 상담 번호 */
  phone?: string;
  kakaoUrl?: string;
  /** 홈페이지 주소 — 없으면(편집기 미리보기) 상세를 새 창으로 */
  subdomain?: string;
  hrefFor: (path: string) => string;
  /** 추천물건 페이지 주소 — 없으면(미리보기) 검색이 움직이지 않는다 */
  listingsHref?: string;
  /** 편집기 미리보기 — 목록 링크를 새 탭으로 열 주소 (저장된 홈페이지의 추천물건 페이지) */
  previewListingsHref?: string;
  /** 편집기 미리보기에서도 넓은 상세 팝업으로 열 때 쓰는 홈페이지 주소 */
  wideSubdomain?: string;
  /** [물건 접수] 단추 (홈 칸 이동·창 열기는 테마 1과 같은 길) */
  intakeLink?: { href: string; onClick: (ev: React.MouseEvent) => void } | null;
  /** 최고관리자 기본 그림 (테마 이름별). 없으면(편집기 미리보기) 여기서 불러온다 */
  themeDefaults?: ThemeTileDefault[];
}

const kindOf = (v: any) => String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "기타";
const themesOf = (v: any): string[] => (Array.isArray(v?.themes) ? v.themes.filter(Boolean) : []);
const photoOf = (v: any) => (Array.isArray(v?.images) ? v.images[0] : null) || null;
const titleOf = (v: any) => v?.building_name || `${[v?.sigungu, v?.dong].filter(Boolean).join(" ")} ${kindOf(v)}`.trim();
const m2Of = (v: any) => Number(v?.exclusive_m2 || v?.supply_m2 || 0);
const man = (won: any) => Math.round(Number(won || 0) / 10000);
const TRADE_ORDER = ["매매", "전세", "월세", "단기"];

/** 가격 딱지 — [보증금 1억][월세 50만][관리비 10만] 처럼 색 다른 작은 칸 */
function priceChips(v: any): { k: string; val: string; bg: string }[] {
  const t = v?.trade_type || "";
  const out: { k: string; val: string; bg: string }[] = [];
  if (t === "매매") out.push({ k: "매매", val: formatAmount(Number(v.deposit || 0)) || "가격 문의", bg: "#e03131" });
  else if (t === "전세") out.push({ k: "전세", val: formatAmount(Number(v.deposit || 0)) || "가격 문의", bg: "#e03131" });
  else {
    out.push({ k: "보증금", val: formatAmount(Number(v.deposit || 0)) || "0", bg: "#e03131" });
    if (Number(v.monthly_rent || 0)) out.push({ k: "월세", val: `${man(v.monthly_rent).toLocaleString()}만`, bg: "#1971c2" });
  }
  const fee = v?.maintenance_fee;
  if (fee != null && Number(fee) > 0) out.push({ k: "관리비", val: `${man(fee).toLocaleString()}만`, bg: "#f08c00" });
  return out;
}

/** 매매·전세는 가격 딱지에 이미 "매매 58억"처럼 나온다 — 거래 딱지를 또 달지 않는다 */
const dupTrade = (v: any) => v?.trade_type === "매매" || v?.trade_type === "전세";
const tradeColor = (t: string) => (t === "매매" ? "#e8590c" : t === "전세" ? "#7048e8" : "#2f9e44");

export default function Theme2Home(p: Props) {
  const { theme, vacancies, officeName } = p;
  const forcedPhone = usePreviewPhone();

  // ── 큰 사진: 첫 화면 편집기의 1번 장 (글·사진). 영상은 드론 영상만 (유튜브는 사진 자리로) ──
  const slide = useMemo(() => {
    const s = heroSlides(p.cfg, p.maxSlides)[0] || {};
    return {
      image: heroImageOf(s.image, vacancies) || photoOf(vacancies[0]) || "/images/homepage-kinds/apt.jpg",
      video: p.allowVideo ? s.video || "" : "",
      title: fillOffice(s.title, officeName, p.address),
      highlight: fillOffice(s.highlight, officeName, p.address),
      desc: fillOffice(s.desc, officeName, p.address),
    };
  }, [p.cfg, p.maxSlides, p.allowVideo, vacancies, officeName, p.address]);

  // ── 빠른 검색 ──
  const trades = useMemo(() => TRADE_ORDER.filter((t) => vacancies.some((v) => v.trade_type === t)), [vacancies]);
  const kinds = useMemo(() => {
    const m = new Map<string, number>();
    vacancies.forEach((v) => { if (v.trade_type !== "경매") m.set(kindOf(v), (m.get(kindOf(v)) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [vacancies]);
  const themes = useMemo(() => {
    const m = new Map<string, { n: number; photo: string | null }>();
    vacancies.forEach((v) => themesOf(v).forEach((t) => {
      const cur = m.get(t) || { n: 0, photo: null };
      m.set(t, { n: cur.n + 1, photo: cur.photo || photoOf(v) });
    }));
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n);
  }, [vacancies]);
  /*
   * [THEME] 그림 칸 — 회원이 정한 칸(intake.theme_tiles: 테마·설명·이미지)이 먼저 (2026-12-14 사장님)
   *  매물이 0개인 테마는 뺀다(눌러서 빈 목록이 나오지 않게). 정한 것이 없으면 공실 테마로 저절로
   */
  const [fetchedDefaults, setFetchedDefaults] = useState<ThemeTileDefault[] | null>(null);
  React.useEffect(() => {
    if (p.themeDefaults) return;
    let alive = true;
    getThemeTileDefaults().then((d) => { if (alive) setFetchedDefaults(d); }).catch(() => {});
    return () => { alive = false; };
  }, [p.themeDefaults]);
  const defaultImg = useMemo(() => new Map((p.themeDefaults || fetchedDefaults || []).map((d) => [d.theme, d.image])), [p.themeDefaults, fetchedDefaults]);

  // 그림 순서: 회원이 올린 그림 → 최고관리자 기본 그림 → 그 테마 매물 사진
  const tiles = useMemo(() => {
    const own: any[] = Array.isArray(p.cfg?.theme_tiles) ? p.cfg.theme_tiles : [];
    const byName = new Map(themes);
    if (own.length) {
      return own
        .map((t) => ({ theme: String(t?.theme || "").trim(), desc: String(t?.desc || "").trim(), image: t?.image || "" }))
        .filter((t) => t.theme && (byName.get(t.theme)?.n || 0) > 0)
        .map((t) => ({ ...t, image: t.image || defaultImg.get(t.theme) || "", n: byName.get(t.theme)!.n, photo: t.image || defaultImg.get(t.theme) || byName.get(t.theme)!.photo }))
        .slice(0, 6);
    }
    return themes.slice(0, 6).map(([t, x]) => ({ theme: t, desc: "", image: defaultImg.get(t) || "", n: x.n, photo: defaultImg.get(t) || x.photo }));
  }, [p.cfg?.theme_tiles, themes, defaultImg]);

  const [trade, setTrade] = useState("");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  // 편집기 미리보기에서는 목록을 새 탭으로 연다 (2026-12-14 사장님: 테마 누르면 상세가 뜨면 안 된다)
  const listBase = p.listingsHref || p.previewListingsHref || "";
  const newTab = !p.listingsHref && !!p.previewListingsHref;
  const tabAttrs = newTab ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const listHref = (params: Record<string, string>) => {
    if (!listBase) return "#";
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return `${listBase}${qs ? `?${qs}` : ""}`;
  };
  const goList = (params: Record<string, string>) => {
    if (!listBase) return;
    if (newTab) window.open(listHref(params), "_blank", "noopener,noreferrer");
    else window.location.assign(listHref(params));
  };

  // ── 상세 열기 (테마 1 추천물건과 같은 길) ──
  const [locked, setLocked] = useState<any>(null);
  const [opening, setOpening] = useState(false);
  React.useEffect(() => {
    const clear = () => setOpening(false);
    window.addEventListener("pageshow", clear);
    return () => window.removeEventListener("pageshow", clear);
  }, []);
  const isLocked = (v: any) => {
    const exp = String(v?.exposure_type || "").replace(/\s/g, "");
    return !exp.includes("일반인노출") && exp !== "홈페이지전용";
  };
  const openDetail = (v: any) => {
    if (isLocked(v)) { setLocked(v); return; }
    if (isPhoneNow(forcedPhone)) {
      setOpening(true);
      window.location.assign(p.hrefFor(`/m/gongsil/detail/${v.id}`));
      return;
    }
    const wide = p.subdomain || p.wideSubdomain;
    if (wide) void import("./WideDetailModal").then((m) => m.openWideDetail(wide, String(v.id), theme));
    else openDetailWindow(p.hrefFor(`/gongsil/detail/${v.id}`), v.id);
  };
  const prefetch = (v: any) => {
    if (p.subdomain && window.innerWidth >= 821) void import("./WideDetailModal").then((m) => m.prefetchWideDetail(p.subdomain!, String(v.id)));
  };

  const sale = vacancies.filter((v) => v.trade_type !== "경매");
  const newList = sale.slice(0, 6);
  const recentList = sale.slice(6, 14);
  const accent = theme.primary;

  const sectionHead = (title: string, desc: string, more?: string) => (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginBottom: 16, paddingLeft: 14, borderLeft: `4px solid ${accent}` }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 26, fontWeight: 900, letterSpacing: "-0.6px", color: "#16202b" }}>{title}</h2>
        <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#6b7684" }}>{desc}</p>
      </div>
      {more && <a href={more} {...tabAttrs} style={{ flexShrink: 0, fontSize: 13.5, fontWeight: 700, color: "#4b5563", textDecoration: "none" }}>더보기 →</a>}
    </div>
  );

  const lockVeil = (v: any) => isLocked(v) && (
    <span style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,.88)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, color: "#374151", fontSize: 13, fontWeight: 800 }}>
      <span style={{ padding: "3px 8px", borderRadius: 3, background: accent, color: "#fff", fontSize: 11.5 }}>공동중개</span>
      열람 신청 후 볼 수 있어요
    </span>
  );

  const noPhoto = (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", padding: "0 20px", boxSizing: "border-box" }}>
      {p.logoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={p.logoUrl} alt={officeName} style={{ maxWidth: "70%", maxHeight: "40%", objectFit: "contain" }} />
        : <span style={{ color: accent, fontSize: 18, fontWeight: 900, textAlign: "center", wordBreak: "keep-all" }}>{officeName}</span>}
    </div>
  );

  const chipRow = (v: any, big?: boolean) => (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px" }}>
      {priceChips(v).map((c) => (
        <span key={c.k} style={{ display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}>
          <span style={{ padding: "2px 5px", borderRadius: 3, background: c.bg, color: "#fff", fontSize: 11, fontWeight: 800 }}>{c.k}</span>
          <b style={{ fontSize: big ? 18 : 16, fontWeight: 900, letterSpacing: "-0.3px" }}>{c.val}</b>
        </span>
      ))}
    </div>
  );

  // 사진 카드 — 사진 위에 거래·가격·제목을 겹친다
  const photoCard = (v: any) => {
    const ph = photoOf(v);
    return (
      <article key={v.id} className="gs2-card" onClick={() => openDetail(v)} onMouseEnter={() => prefetch(v)}
        style={{ position: "relative", aspectRatio: "4/3", overflow: "hidden", borderRadius: 4, background: "#e8ecf0", cursor: "pointer", boxShadow: "0 1px 3px rgba(16,24,40,.12)" }}>
        {ph
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={ph} alt="" loading="lazy" decoding="async" className="gs2-zoom" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          : noPhoto}
        <span style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(0,0,0,.78) 100%)" }} />
        <div style={{ position: "absolute", left: 12, right: 12, bottom: 11, color: "#fff" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            {dupTrade(v) ? <span /> : <span style={{ padding: "2px 7px", borderRadius: 3, background: tradeColor(v.trade_type), fontSize: 11.5, fontWeight: 800 }}>{v.trade_type || "매물"}</span>}
            {v.vacancy_no && <span style={{ fontSize: 12, opacity: 0.85 }}>매물 {v.vacancy_no}</span>}
          </div>
          {chipRow(v, true)}
          <div style={{ marginTop: 5, fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {titleOf(v)}
          </div>
        </div>
        {lockVeil(v)}
      </article>
    );
  };

  // 가로 카드 — 왼쪽 사진, 오른쪽 진한 바탕에 글
  const wideCard = (v: any) => {
    const ph = photoOf(v);
    const where = [v.sido, v.sigungu, v.dong].filter(Boolean).join(" ");
    const m2 = m2Of(v);
    const floor = v.current_floor ? `${v.current_floor}층${v.total_floor ? ` / 총 ${v.total_floor}층` : ""}` : "";
    return (
      <article key={v.id} className="gs2-card" onClick={() => openDetail(v)} onMouseEnter={() => prefetch(v)}
        style={{ display: "flex", minHeight: 150, borderRadius: 4, overflow: "hidden", background: theme.dark, color: "#fff", cursor: "pointer", boxShadow: "0 1px 3px rgba(16,24,40,.15)" }}>
        <div style={{ position: "relative", width: "36%", flexShrink: 0, background: "#e8ecf0", overflow: "hidden" }}>
          {ph
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={ph} alt="" loading="lazy" decoding="async" className="gs2-zoom" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            : noPhoto}
          {lockVeil(v)}
        </div>
        <div style={{ flex: 1, minWidth: 0, padding: "14px 16px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, color: "rgba(255,255,255,.75)" }}>
            {!dupTrade(v) && <span style={{ padding: "2px 7px", borderRadius: 3, background: tradeColor(v.trade_type), color: "#fff", fontSize: 11.5, fontWeight: 800 }}>{v.trade_type || "매물"}</span>}
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{where}</span>
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {titleOf(v)}
          </div>
          <div style={{ color: theme.secondary }}>{chipRow(v)}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", paddingTop: 7, marginTop: 2, borderTop: "1px solid rgba(255,255,255,.14)", fontSize: 12.5, color: "rgba(255,255,255,.8)" }}>
            {v.vacancy_no && <b style={{ color: "#fff" }}>매물 {v.vacancy_no}</b>}
            {m2 > 0 && <span>전용 {Number(m2.toFixed(2))}㎡</span>}
            {floor && <span>{floor}</span>}
          </div>
        </div>
      </article>
    );
  };

  const sideBox = (title: string, children: React.ReactNode) => (
    <div style={{ background: "#fff", border: "1px solid #e5e8ec", borderTop: `3px solid ${accent}`, borderRadius: 4, marginBottom: 14 }}>
      <div style={{ padding: "12px 14px", background: theme.dark, color: "#fff", fontSize: 14, fontWeight: 800 }}>{title}</div>
      {children}
    </div>
  );
  const sideLink = (label: string, n: number, href: string) => (
    <a key={label} href={href} {...tabAttrs} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 14px", borderTop: "1px solid #f0f2f4", color: "#374151", fontSize: 13.5, textDecoration: "none" }}>
      <span>{label}</span>
      <span style={{ color: accent, fontWeight: 800, fontSize: 12.5 }}>{n} ›</span>
    </a>
  );

  return (
    <div id="vacancy" style={{ scrollMarginTop: 54 }}>
      <OpenVeil show={opening} variant="vacancy" theme={theme} />
      <style>{`
        .gs2-wrap { container-type: inline-size; container-name: gs2; }
        .gs2-body { max-width: 1440px; margin: 0 auto; padding: 44px 16px 56px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }
        .gs2-side { display: none; }
        .gs2-grid3 { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
        .gs2-grid2 { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
        .gs2-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .gs2-search { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
        .gs2-zoom { transition: transform .35s ease; }
        @media (hover: hover) { .gs2-card:hover .gs2-zoom { transform: scale(1.05); } }
        @container gs2 (min-width: 560px) {
          .gs2-grid3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .gs2-search { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) auto; }
        }
        @container gs2 (min-width: 820px) {
          .gs2-grid3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .gs2-grid2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .gs2-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
          .gs2-body { padding: 56px 24px 64px; }
        }
        @container gs2 (min-width: 1180px) {
          .gs2-body { grid-template-columns: 200px minmax(0, 1fr) 200px; gap: 22px; }
          .gs2-side { display: block; position: sticky; top: 120px; align-self: start; }
        }
      `}</style>

      <div className="gs2-wrap">
        {/* ── 큰 사진 + 빠른 매물 검색 ── */}
        <section id="top" style={{ position: "relative", minHeight: 520, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: theme.dark }}>
          {slide.video
            ? <video src={slide.video} autoPlay muted loop playsInline poster={slide.image} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={slide.image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
          <span style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(10,16,28,.55), rgba(10,16,28,.7))" }} />
          <div style={{ position: "relative", width: "100%", maxWidth: 760, padding: "70px 16px 56px", textAlign: "center", color: "#fff" }}>
            <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: "3px", color: theme.secondary, marginBottom: 14 }}>{officeName}</div>
            {slide.title && <h1 style={{ margin: 0, fontSize: "clamp(28px, 5vw, 44px)", fontWeight: 900, lineHeight: 1.25, letterSpacing: "-1px", wordBreak: "keep-all" }}>{slide.title}</h1>}
            {slide.highlight && <div style={{ marginTop: 6, fontSize: "clamp(26px, 4.6vw, 42px)", fontWeight: 900, lineHeight: 1.25, letterSpacing: "-1px", wordBreak: "keep-all" }}>{slide.highlight}</div>}
            {slide.desc && <p style={{ margin: "16px 0 0", fontSize: 15.5, color: "rgba(255,255,255,.88)", wordBreak: "keep-all" }}>{slide.desc}</p>}

            <form onSubmit={(e) => { e.preventDefault(); goList({ q: q.trim(), trade, kind }); }}
              style={{ marginTop: 34, padding: "16px 18px 18px", background: "rgba(16,22,34,.86)", borderRadius: 6, textAlign: "left" }}>
              <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                <b style={{ fontSize: 14.5, marginRight: 6 }}>빠른 매물 검색</b>
                {["", ...trades].map((t) => {
                  const on = trade === t;
                  return (
                    <button key={t || "all"} type="button" onClick={() => setTrade(t)}
                      style={{ padding: "5px 11px", borderRadius: 3, border: on ? `1px solid ${accent}` : "1px solid rgba(255,255,255,.35)", background: on ? accent : "transparent", color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                      {t || "전체"}
                    </button>
                  );
                })}
              </div>
              <div className="gs2-search">
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="지역·건물 이름·매물번호" enterKeyHint="search"
                  style={{ height: 46, padding: "0 14px", border: "1px solid rgba(255,255,255,.22)", borderRadius: 4, background: "rgba(255,255,255,.08)", color: "#fff", fontSize: 14.5, outline: "none", minWidth: 0 }} />
                <select value={kind} onChange={(e) => setKind(e.target.value)}
                  style={{ height: 46, padding: "0 12px", border: "1px solid rgba(255,255,255,.22)", borderRadius: 4, background: "rgba(255,255,255,.08)", color: "#fff", fontSize: 14.5, minWidth: 0 }}>
                  <option value="" style={{ color: "#111" }}>매물 종류 전체</option>
                  {kinds.map(([k]) => <option key={k} value={k} style={{ color: "#111" }}>{k}</option>)}
                </select>
                <button type="submit" style={{ height: 46, padding: "0 28px", border: 0, borderRadius: 4, background: accent, color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>검색하기</button>
              </div>
            </form>
          </div>
        </section>

        {/* ── 본문 3단 ── */}
        {sale.length > 0 && (
          <div style={{ background: "#f6f7f9" }}>
            <div className="gs2-body">
              {/* 왼쪽 — 상담 */}
              <aside className="gs2-side">
                <div style={{ background: "#fff", border: "1px solid #e5e8ec", borderTop: `3px solid ${accent}`, borderRadius: 4, padding: "16px 14px", marginBottom: 14 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: "#374151" }}>대표번호</div>
                  <div style={{ fontSize: 11, color: "#9aa3ad", letterSpacing: "1px", marginTop: 2 }}>CALL CENTER</div>
                  {p.phone
                    ? <a href={`tel:${p.phone}`} style={{ display: "block", marginTop: 10, fontSize: 21, fontWeight: 900, color: "#16202b", textDecoration: "none", letterSpacing: "-0.5px" }}>{p.phone}</a>
                    : <div style={{ marginTop: 10, fontSize: 14, color: "#9aa3ad" }}>번호 준비 중</div>}
                  <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #f0f2f4", fontSize: 12, color: "#6b7684" }}>친절하게 상담해 드립니다</div>
                </div>
                {p.kakaoUrl && (
                  <a href={p.kakaoUrl} target="_blank" rel="noopener noreferrer"
                    style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 46, marginBottom: 10, borderRadius: 4, background: "#fee500", color: "#191919", fontSize: 14, fontWeight: 800, textDecoration: "none" }}>
                    카카오톡 상담
                  </a>
                )}
                {p.intakeLink && (
                  <a href={p.intakeLink.href} onClick={p.intakeLink.onClick}
                    style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 46, borderRadius: 4, background: theme.dark, color: "#fff", fontSize: 14, fontWeight: 800, textDecoration: "none" }}>
                    내 물건 내놓기
                  </a>
                )}
              </aside>

              {/* 가운데 */}
              <main style={{ minWidth: 0 }}>
                {sectionHead("NEW 매물", `${officeName}에 새로 등록된 매물입니다.`, listBase || undefined)}
                <div className="gs2-grid3">{newList.map(photoCard)}</div>

                {tiles.length > 0 && (
                  <div style={{ marginTop: 52 }}>
                    {sectionHead("THEME", "테마별로 매물을 확인하세요.")}
                    <div className="gs2-tiles">
                      {tiles.map(({ theme: t, ...x }) => (
                        <a key={t} href={listHref({ theme: t })} {...tabAttrs} className="gs2-card"
                          style={{ position: "relative", display: "block", aspectRatio: "16/10", borderRadius: 4, overflow: "hidden", background: theme.dark, textDecoration: "none", color: "#fff" }}>
                          {x.photo && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={x.photo} alt="" loading="lazy" className="gs2-zoom" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: x.image ? undefined : "grayscale(.35)" }} />
                          )}
                          <span style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.05), rgba(0,0,0,.7))" }} />
                          <span style={{ position: "absolute", left: 14, bottom: 12 }}>
                            <b style={{ display: "block", fontSize: 17, fontWeight: 900 }}>{t}</b>
                            <span style={{ fontSize: 12.5, opacity: 0.85 }}>{x.desc || `매물 ${x.n}개`}</span>
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {recentList.length > 0 && (
                  <div style={{ marginTop: 52 }}>
                    {sectionHead("최근 등록 매물", `전체 ${p.total ?? vacancies.length}건`, listBase || undefined)}
                    <div className="gs2-grid2">{recentList.map(wideCard)}</div>
                  </div>
                )}
              </main>

              {/* 오른쪽 — 매물 종류 · 테마 */}
              <aside className="gs2-side">
                {kinds.length > 0 && sideBox("매물 종류", kinds.slice(0, 8).map(([k, n]) => sideLink(k, n, listHref({ kind: k }))))}
                {themes.length > 0 && sideBox("테마", themes.slice(0, 8).map(([t, x]) => sideLink(t, x.n, listHref({ theme: t }))))}
              </aside>
            </div>
          </div>
        )}
      </div>

      {locked && (
        <div onClick={() => setLocked(null)} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(15,23,42,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "min(420px, 100%)", background: "#fff", borderRadius: 12, overflow: "hidden" }}>
            {p.subdomain
              ? <ViewRequestGate subdomain={p.subdomain} vacancyNo={locked.vacancy_no} accent={accent} phone={p.phone} onClose={() => setLocked(null)} />
              : <div style={{ padding: 30, textAlign: "center", fontSize: 14.5, color: "#4b5563" }}>미리보기에서는 열람신청을 받지 않습니다.<br /><button type="button" onClick={() => setLocked(null)} style={{ marginTop: 12, border: 0, background: "none", color: "#6b7280", fontWeight: 700, cursor: "pointer" }}>닫기</button></div>}
          </div>
        </div>
      )}
    </div>
  );
}
