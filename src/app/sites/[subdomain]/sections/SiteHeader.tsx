"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Theme } from "../theme";
import { useSiteOwner } from "./siteOwner";
import OwnerAdminLink from "./OwnerAdminLink";

export interface NavItem {
  id: string;
  label: string;
}

interface Props {
  /** PC 머리줄에 크게 보일 전화번호 */
  phone?: string;
  /** 공실번호 검색 — 주소(서브도메인)와 링크 앞자리. 없으면 검색 단추를 안 그린다 */
  search?: { subdomain: string; base: string };
  officeName: string;
  logoUrl?: string | null;
  brandMode?: "text" | "logo" | "both";
  logoSize?: "small" | "medium" | "large";
  theme: Theme;
  items: NavItem[];
  activeId: string;
  /** 섹션으로 보내는 진짜 링크. 스크립트가 막혀도 브라우저가 이동시킨다 */
  anchor: (id: string) => { href: string; onClick: (ev: React.MouseEvent) => void };
  /** 편집기 미리보기 안에서는 화면에 붙이지 않는다 */
  preview?: boolean;
  /** 넓은 페이지(추천물건)와 끝선을 맞춘다 — 폭 1320, 상호·첫 메뉴 글자가 내용 왼쪽 끝(20px)에 (2026-12-01 사장님: "메뉴의 라인을 맞춰줘") */
  wide?: boolean;
  /** 홈: 히어로가 머리줄·메뉴 뒤까지 덮는다 — 맨 위에서는 투명·흰 글씨, 내리면 지금처럼 흰 바탕 (2026-12-01 사장님: 테마포레스트처럼) */
  overlay?: boolean;
}

/**
 * 상단 바 — 로고 줄 + 카테고리 칩 줄, 두 줄 고정.
 *
 * 폰에서 원페이지는 "지금 어디쯤인지"를 잃기 쉽다. 칩을 항상 띄워 두고 보고 있는
 * 섹션에 밑줄을 넣으면, 열어보지 않아도 페이지에 뭐가 있는지까지 같이 알려준다.
 * 햄버거로 감추면 탭이 한 번 더 들고 대부분은 열어보지 않는다.
 */
export default function SiteHeader({ phone, search, officeName, logoUrl, brandMode = "both", logoSize = "medium", theme, items, activeId, anchor, preview, wide, overlay }: Props) {
  // [섹션]에서 물건 접수를 끄면 머리줄 접수 단추도 뺀다
  const hasIntake = items.some((it) => it.id === "intake");
  // 홈페이지 주인이 공실뉴스에 로그인해 있으면 오른쪽 끝 [관리자페이지] (2026-12-09 사장님) — 손님에게는 안 보임
  const isOwner = useSiteOwner(search?.subdomain, preview);
  const barRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const [solid, setSolid] = useState(false); // 조금이라도 내리면 흰 바탕
  const clear = Boolean(overlay) && !preview && !solid; // 히어로 위에 투명하게
  const logoHeight = logoSize === "small" ? 36 : logoSize === "large" ? 60 : 48;
  /*
   * 상호 글씨도 같이 간다.
   *
   * 이 값은 "로고 크기"가 아니라 머리글 전체의 크기다. [텍스트만]으로 두면 로고가
   * 아예 없고, [로고만]이어도 로고를 아직 안 올렸으면 상호가 대신 나온다.
   * 로고만 키우면 큰 그림 옆에 작은 글씨가 남아 한쪽만 큰 머리가 된다.
   */
  const titleSize = logoSize === "small" ? 17 : logoSize === "large" ? 25 : 20;
  const showLogo = Boolean(logoUrl) && brandMode !== "text";
  const showText = brandMode !== "logo" || !logoUrl;

  // 공개 페이지는 전역 body overflow 설정과 무관하게 window를 기준으로 삼는다.
  // 관리자 미리보기에서만 가장 가까운 세로 스크롤 패널을 찾는다.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    let scrollTarget: Window | HTMLElement = window;
    if (preview) {
      let parent = header.parentElement;
      while (parent && parent !== document.body) {
        const { overflowY } = window.getComputedStyle(parent);
        if (/auto|scroll|overlay/.test(overflowY)) {
          scrollTarget = parent;
          break;
        }
        parent = parent.parentElement;
      }
    }

    const update = () => {
      const top = scrollTarget === window ? window.scrollY : (scrollTarget as HTMLElement).scrollTop;
      setSolid(top > 40);
      // 접힐 때와 펼칠 때의 기준을 달리해 헤더 높이 변화 구간에서 왕복하지 않게 한다.
      setCompact((current) => (current ? top > 16 : top > 72));
    };

    update();
    scrollTarget.addEventListener("scroll", update, { passive: true });
    return () => scrollTarget.removeEventListener("scroll", update);
  }, [preview]);

  // 보고 있는 섹션의 칩이 화면 밖에 있으면 칩 줄만 옆으로 민다.
  // scrollIntoView는 가로 메뉴의 스크롤 조상뿐 아니라 문서의 세로 스크롤도
  // 함께 움직일 수 있으므로 메뉴 바의 scrollLeft만 직접 조정한다.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const chip = bar.querySelector<HTMLElement>(`[data-chip="${activeId}"]`);
    if (!chip) return;

    const barRect = bar.getBoundingClientRect();
    const chipRect = chip.getBoundingClientRect();
    const nextLeft =
      bar.scrollLeft +
      chipRect.left -
      barRect.left -
      (bar.clientWidth - chipRect.width) / 2;

    bar.scrollTo({ left: Math.max(0, nextLeft), behavior: "smooth" });
  }, [activeId]);

  return (
    <>
      {/* PC(1024 이상)는 한 줄 머리줄 — 상호 · 메뉴 · 물건 접수 (2026-12-01 사장님: "그냥 깔끔하게 이렇게", 참고 homepress) */}
      <style>{`
        .gs-hd-one{display:none}
        @media (min-width:1024px){
          .gs-hd-one{display:flex}
          .gs-hd-two{display:none !important}
          .gs-hd-spacer{height:76px !important}
        }
      `}</style>
      {!preview && !overlay && <div aria-hidden className="gs-hd-spacer" style={{ height: 118 }} />}
      <header
      ref={headerRef}
      style={{
        position: preview ? "sticky" : "fixed",
        top: 0,
        left: preview ? undefined : 0,
        right: preview ? undefined : 0,
        zIndex: 40,
        background: clear ? "linear-gradient(180deg, rgba(0,0,0,.45), rgba(0,0,0,0))" : "rgba(255,255,255,0.96)",
        backdropFilter: clear ? "none" : "saturate(180%) blur(8px)",
        WebkitBackdropFilter: clear ? "none" : "saturate(180%) blur(8px)",
        borderBottom: clear ? "1px solid transparent" : "1px solid #eef1f4",
        transition: "background 200ms ease, border-color 200ms ease",
      }}
    >
      {/* PC 한 줄 */}
      <div className="gs-hd-one" style={{ alignItems: "center", gap: 28, height: 76, padding: "0 20px", maxWidth: wide ? 1320 : 1200, margin: "0 auto" }}>
        <a {...anchor("top")} style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, textDecoration: "none", cursor: "pointer", maxWidth: 360 }}>
          {showLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl!} alt={officeName} style={{ height: logoHeight, width: "auto", maxWidth: brandMode === "logo" ? 260 : 180, objectFit: "contain" }} />
          ) : null}
          {showText && <span style={{ fontSize: titleSize, fontWeight: 900, color: theme.dark, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", letterSpacing: "-0.4px" }}>{officeName}</span>}
        </a>
        <nav style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "stretch", gap: 2, height: "100%" }}>
          {items.map((it) => {
            const on = activeId === it.id;
            return (
              <a key={it.id} {...anchor(it.id)} data-gs-page-link=""
                style={{ display: "inline-flex", alignItems: "center", padding: "0 16px", margin: "16px 0", borderRadius: 4, textDecoration: "none", fontSize: 16, fontWeight: 800, whiteSpace: "nowrap", letterSpacing: "-0.3px", color: on ? "#fff" : "#111827", background: on ? theme.primary : "transparent", cursor: "pointer" }}>
                {it.label}
              </a>
            );
          })}
        </nav>
        {/* 큰 전화번호(검은 바탕) · [물건 접수](대표색 바탕 흰 글씨) — 2026-12-02 사장님 */}
        {phone && (
          <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} aria-label="전화하기"
            style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 4px", marginRight: -18, color: theme.primary, fontSize: 21, fontWeight: 900, letterSpacing: "-0.3px", textDecoration: "none", whiteSpace: "nowrap" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
            {phone}
          </a>
        )}
        {hasIntake && <a {...anchor("intake")}
          style={{ flexShrink: 0, padding: "11px 20px", borderRadius: 999, border: "none", color: "#fff", background: theme.primary, fontSize: 15, fontWeight: 900, textDecoration: "none", cursor: "pointer", whiteSpace: "nowrap" }}>
          ＋ 물건 접수
        </a>}
        {/* 검색 — 물건 접수 오른쪽, 동그라미 없이 돋보기만 (2026-12-06 사장님) */}
        {search && <SearchByNo theme={theme} search={search} preview={preview} pc light={clear} />}
        {isOwner && <OwnerAdminLink light={clear} />}
      </div>

      {/* 로고 줄 (휴대폰·좁은 화면) */}
      <div
        className="gs-hd-two"
        style={{
          height: compact ? 0 : 72,
          padding: wide ? "0 20px" : "0 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          maxWidth: wide ? 1320 : 1100,
          margin: "0 auto",
          opacity: compact ? 0 : 1,
          overflow: "hidden",
          pointerEvents: compact ? "none" : "auto",
          transition: "height 180ms ease, opacity 140ms ease",
        }}
      >
        <a
          {...anchor("top")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flex: 1,
            minWidth: 0,
            textDecoration: "none",
            cursor: "pointer",
          }}
        >
          {showLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl!} alt={officeName} style={{ height: logoHeight, width: "auto", maxWidth: brandMode === "logo" ? 260 : 180, objectFit: "contain", flexShrink: 1 }} />
          ) : null}
          {showText && <span
            style={{
              fontSize: titleSize,
              fontWeight: 900,
              color: clear ? "#fff" : theme.dark,
              textShadow: clear ? "0 1px 6px rgba(0,0,0,.35)" : "none",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              letterSpacing: "-0.4px",
            }}
          >
            {officeName}
          </span>}
        </a>

        {hasIntake && <a
          {...anchor("intake")}
          style={{
            flexShrink: 0,
            display: "inline-block",
            textAlign: "center",
            textDecoration: "none",
            padding: "9px 16px",
            background: theme.primary,
            color: "#fff",
            border: "none",
            borderRadius: 999,
            fontSize: 14,
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          물건 접수
        </a>}
        {search && <SearchByNo theme={theme} search={search} preview={preview} light={clear} />}
      </div>

      {/* 카테고리 칩 줄 (휴대폰·좁은 화면) */}
      <div
        ref={barRef}
        className="gs-scroll-x gs-hd-two"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: wide ? "0 6px" : "0 12px",
          height: 46,
          maxWidth: wide ? 1320 : 1100,
          margin: "0 auto",
          borderTop: clear ? "1px solid transparent" : "1px solid #f4f6f8", // 히어로 위에서는 선 없음 (12-01 사장님)
          // 옆으로 밀기 — 홈 화면(SiteClient)에만 있던 .gs-scroll-x 규칙이 메뉴별 페이지에는 없어 안 밀렸다 (2026-12-02)
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
        }}
      >
        {items.map((it) => {
          const on = activeId === it.id;
          return (
            <a
              key={it.id}
              className="gs-nav-link"
              data-chip={it.id}
              {...anchor(it.id)}
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                textDecoration: "none",
                flexShrink: 0,
                padding: "0 14px",
                height: 45,
                background: "none",
                border: "none",
                // 메뉴는 손님이 길을 찾는 곳이다. 흐린 회색이면 눌러도 되는 줄 모른다.
                // 글자 크기는 .gs-nav-link 에서 잡는다 (17px).
                fontWeight: on ? 900 : 800,
                color: clear ? "#fff" : on ? theme.primary : "#111827",
                textShadow: clear ? "0 1px 6px rgba(0,0,0,.35)" : "none",
                cursor: "pointer",
                whiteSpace: "nowrap",
                letterSpacing: "-0.3px",
              }}
            >
              {it.label}
              <span
                style={{
                  position: "absolute",
                  left: 10,
                  right: 10,
                  bottom: 0,
                  height: 3,
                  borderRadius: "3px 3px 0 0",
                  background: on ? (clear ? "#fff" : theme.primary) : "transparent",
                }}
              />
            </a>
          );
        })}
      </div>
      </header>
    </>
  );
}


/**
 * 홈페이지 통합 검색 (2026-12-06 사장님: 공실뉴스 "찾고 싶은 뉴스를 검색해 보세요"처럼 전체 화면 — 기사·공실·지역 다, 최근 검색어도)
 *  돋보기 → 흰 전체 화면 → 큰 검색 칸 · 최근 검색어(이 브라우저에만, 홈페이지마다 따로) · 추천 검색어(공실 많은 동네·종류)
 *  적는 대로 0.3초 뒤 찾는다 → 공실 N건 · 기사 N건. 숫자만 넣으면 공실번호로도 (공실네트워크 공실 포함 — 전과 같음)
 *  공실: PC 는 넓은 상세 팝업, 휴대폰은 상세 페이지 · 기사: 기사 페이지
 *  (이름 SearchByNo 는 머리줄이 부르는 이름이라 그대로 둔다)
 */
type SR = import("@/app/actions/siteSearch").SiteSearchResult;
const RECENT_MAX = 10;
export function SearchByNo({ theme, search, preview, pc, light }: { theme: Theme; search: { subdomain: string; base: string }; preview?: boolean; pc?: boolean; /** 히어로 위 투명 머리줄 — 흰 돋보기 */ light?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [res, setRes] = React.useState<SR | null>(null);
  const [hints, setHints] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [recent, setRecent] = React.useState<string[]>([]);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const seq = React.useRef(0);
  const KEY = `gs-site-recent:${search.subdomain}`;
  const accent = theme.primary;

  const saveRecent = (list: string[]) => { setRecent(list); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} };
  const remember = (word: string) => {
    const w = word.trim();
    if (!w) return;
    saveRecent([w, ...recent.filter((x) => x !== w)].slice(0, RECENT_MAX));
  };

  // 열 때: 최근 검색어 읽기 · 추천 검색어 받기 · 뒤 화면 스크롤 막기 · Esc/뒤로가기로 닫기
  React.useEffect(() => {
    if (!open) return;
    try { const r = JSON.parse(localStorage.getItem(KEY) || "[]"); if (Array.isArray(r)) setRecent(r.filter((x) => typeof x === "string").slice(0, RECENT_MAX)); } catch {}
    if (!preview && !hints.length) {
      void import("@/app/actions/siteSearch").then((m) => m.searchSite(search.subdomain, "")).then((r) => setHints(r.hints)).catch(() => {});
    }
    setTimeout(() => inputRef.current?.focus(), 30);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.history.pushState({ gsSearch: 1 }, "");
    const onPop = () => setOpen(false);
    window.addEventListener("popstate", onPop);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      if (window.history.state?.gsSearch) window.history.back();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 적는 대로 찾기 (0.3초 쉬면)
  React.useEffect(() => {
    if (!open) return;
    const word = q.trim();
    if (!word) { setRes(null); setBusy(false); return; }
    if (preview) { setRes({ vacancies: [], vacancyTotal: 0, articles: [], articleTotal: 0, hints: [] }); return; }
    setBusy(true);
    const my = ++seq.current;
    const t = setTimeout(() => {
      void import("@/app/actions/siteSearch").then((m) => m.searchSite(search.subdomain, word))
        .then((r) => { if (my === seq.current) { setRes(r); setBusy(false); } })
        .catch(() => { if (my === seq.current) { setRes(null); setBusy(false); } });
    }, 300);
    return () => clearTimeout(t);
  }, [q, open, preview, search.subdomain]);

  const close = () => setOpen(false);
  const isPhoneNow = () => window.innerWidth < 821;
  const openVacancy = (v: { id: string; network?: boolean }) => {
    remember(q);
    if (preview) return;
    if (v.network) { window.location.assign(`${search.base}/gongsil/detail/${v.id}`); return; }
    if (isPhoneNow()) { window.location.assign(`${search.base}/m/gongsil/detail/${v.id}`); return; }
    close();
    void import("./WideDetailModal").then((m) => m.openWideDetail(search.subdomain, v.id));
  };
  const openArticle = (key: string) => {
    remember(q);
    if (preview) return;
    window.location.assign(`${search.base}${isPhoneNow() ? "/m/news/" : "/news/"}${key}`);
  };
  const pick = (word: string) => { setQ(word); inputRef.current?.focus(); };

  const ICON = (d: string, size = 16, color = "currentColor") => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0 }}><path d={d} /></svg>
  );
  const CLOCK = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2";
  const SPARK = "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6";
  const sec: React.CSSProperties = { fontSize: 15, fontWeight: 900, color: "#111827", margin: "28px 0 10px", display: "flex", alignItems: "center", gap: 6 };
  const tag: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999, border: "1px solid #e5e7eb", background: "#fff", color: "#374151", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
  const word = q.trim();
  const nothing = res && !res.vacancies.length && !res.articles.length;

  return (
    <>
      <button ref={btnRef} type="button" aria-label="검색" onClick={() => { setOpen(true); }}
        style={{ flexShrink: 0, width: pc ? 40 : 36, height: pc ? 40 : 36, border: 0, background: "transparent", color: light ? "#fff" : "#111827", filter: light ? "drop-shadow(0 1px 4px rgba(0,0,0,.35))" : "none", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, marginLeft: pc ? 10 : 4 }}>
        <svg width={pc ? 24 : 22} height={pc ? 24 : 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </button>
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label="검색"
          style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(255,255,255,.98)", overflowY: "auto", overscrollBehavior: "contain", fontFamily: "inherit" }}>
          <button type="button" aria-label="닫기" onClick={close}
            style={{ position: "fixed", top: 18, right: 22, width: 48, height: 48, border: 0, background: "transparent", color: "#111827", cursor: "pointer", padding: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1 }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M5 5l14 14M19 5 5 19" /></svg>
          </button>
          <div style={{ maxWidth: 800, margin: "0 auto", padding: "clamp(70px, 14vh, 150px) 20px 60px" }}>
            <h2 style={{ margin: 0, textAlign: "center", fontSize: "clamp(22px, 4vw, 34px)", fontWeight: 900, color: "#111827", letterSpacing: "-0.02em" }}>찾고 싶은 물건·기사를 검색해 보세요.</h2>
            <form onSubmit={(e) => { e.preventDefault(); remember(q); inputRef.current?.blur(); }}
              style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 36, borderBottom: `3px solid ${accent}`, padding: "0 4px 10px" }}>
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search"
                placeholder="동네·건물 이름·종류·공실번호·기사 제목"
                style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", fontSize: "clamp(18px, 3vw, 26px)", color: "#111827", fontFamily: "inherit", padding: "6px 0" }} />
              {q && (
                <button type="button" aria-label="지우기" onClick={() => { setQ(""); inputRef.current?.focus(); }}
                  style={{ width: 30, height: 30, borderRadius: "50%", border: 0, background: "#e5e7eb", color: "#6b7280", cursor: "pointer", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              )}
              <button type="submit" aria-label="검색" style={{ border: 0, background: "transparent", color: accent, cursor: "pointer", padding: 0, display: "flex" }}>
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              </button>
            </form>

            {!word ? (
              <>
                {hints.length > 0 && (
                  <>
                    <div style={{ ...sec, color: accent }}>{ICON(SPARK, 16, accent)}추천 검색어</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {hints.map((h) => <button key={h} type="button" onClick={() => pick(h)} style={tag}>{h}</button>)}
                    </div>
                  </>
                )}
                <div style={{ ...sec, justifyContent: "space-between" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>{ICON(CLOCK, 16, "#6b7280")}최근 검색어</span>
                  {recent.length > 0 && <button type="button" onClick={() => saveRecent([])} style={{ border: 0, background: "none", color: "#9ca3af", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>전체 삭제</button>}
                </div>
                {recent.length ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {recent.map((r) => (
                      <span key={r} style={{ ...tag, cursor: "default", paddingRight: 8 }}>
                        <button type="button" onClick={() => pick(r)} style={{ border: 0, background: "none", padding: 0, color: "inherit", font: "inherit", cursor: "pointer" }}>{r}</button>
                        <button type="button" aria-label={`${r} 지우기`} onClick={() => saveRecent(recent.filter((x) => x !== r))}
                          style={{ border: 0, background: "none", padding: 2, color: "#9ca3af", cursor: "pointer", display: "flex" }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
                        </button>
                      </span>
                    ))}
                  </div>
                ) : <p style={{ margin: "4px 0 0", color: "#9ca3af", fontSize: 14 }}>최근 검색어가 없습니다.</p>}
              </>
            ) : preview ? (
              <p style={{ marginTop: 30, textAlign: "center", color: "#6b7280", fontSize: 15 }}>미리보기에서는 찾지 않습니다. 실제 홈페이지에서 찾아 보세요.</p>
            ) : !res ? (
              <p style={{ marginTop: 30, textAlign: "center", color: "#9ca3af", fontSize: 15 }}>{busy ? "찾는 중…" : ""}</p>
            ) : nothing ? (
              <p style={{ marginTop: 30, textAlign: "center", color: "#6b7280", fontSize: 15, lineHeight: 1.7 }}>&lsquo;{word}&rsquo;에 맞는 물건·기사가 없습니다.<br />동네 이름이나 건물 이름으로 찾아 보세요.</p>
            ) : (
              <div style={{ opacity: busy ? 0.55 : 1, transition: "opacity .15s" }}>
                {res.vacancies.length > 0 && (
                  <>
                    <div style={sec}>공실 <span style={{ color: accent }}>{res.vacancyTotal}</span>건</div>
                    <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid #eef0f3" }}>
                      {res.vacancies.map((v) => (
                        <button key={v.id} type="button" onClick={() => openVacancy(v)}
                          style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 4px", border: 0, borderBottom: "1px solid #eef0f3", background: "none", textAlign: "left", cursor: "pointer", fontFamily: "inherit", width: "100%" }}>
                          <span style={{ width: 84, height: 60, borderRadius: 6, flexShrink: 0, background: v.photo ? `#e5e7eb center/cover no-repeat url(${JSON.stringify(v.photo)})` : "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", color: "#cbd5e1" }}>
                            {!v.photo && ICON("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z", 22)}
                          </span>
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: "block", fontSize: 15.5, fontWeight: 800, color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v.title}</span>
                            <span style={{ display: "block", fontSize: 13, color: "#6b7280", marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {[v.place, v.kind, v.no ? `공실번호 ${v.no}` : "", v.network ? "공실네트워크" : ""].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <span style={{ flexShrink: 0, fontSize: 15, fontWeight: 900, color: accent, whiteSpace: "nowrap" }}>{v.price}</span>
                        </button>
                      ))}
                    </div>
                    {res.vacancyTotal > res.vacancies.length && <p style={{ margin: "8px 0 0", fontSize: 13, color: "#9ca3af" }}>앞의 {res.vacancies.length}건만 보입니다. 말을 더 넣어 좁혀 보세요.</p>}
                  </>
                )}
                {res.articles.length > 0 && (
                  <>
                    <div style={sec}>기사·칼럼 <span style={{ color: accent }}>{res.articleTotal}</span>건</div>
                    <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid #eef0f3" }}>
                      {res.articles.map((a) => (
                        <button key={a.key} type="button" onClick={() => openArticle(a.key)}
                          style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 4px", border: 0, borderBottom: "1px solid #eef0f3", background: "none", textAlign: "left", cursor: "pointer", fontFamily: "inherit", width: "100%" }}>
                          {a.photo && <span style={{ width: 84, height: 60, borderRadius: 6, flexShrink: 0, background: `#e5e7eb center/cover no-repeat url(${JSON.stringify(a.photo)})` }} />}
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: 15.5, fontWeight: 800, color: "#111827", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" } as React.CSSProperties}>{a.title}</span>
                            <span style={{ display: "block", fontSize: 13, color: "#9ca3af", marginTop: 4 }}>{a.date}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>,
        (btnRef.current?.ownerDocument || document).body,
      )}
    </>
  );
}
