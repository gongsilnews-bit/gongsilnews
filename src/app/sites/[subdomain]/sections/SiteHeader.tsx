"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Theme } from "../theme";
import { InstallGuide, InstallIcon, useInstall } from "./installPrompt";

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
              <a key={it.id} {...anchor(it.id)}
                style={{ display: "inline-flex", alignItems: "center", padding: "0 16px", margin: "16px 0", borderRadius: 4, textDecoration: "none", fontSize: 16, fontWeight: 800, whiteSpace: "nowrap", letterSpacing: "-0.3px", color: on ? "#fff" : "#111827", background: on ? theme.primary : "transparent", cursor: "pointer" }}>
                {it.label}
              </a>
            );
          })}
        </nav>
        {search && <SearchByNo theme={theme} search={search} preview={preview} pc />}
        <PcInstallButton theme={theme} preview={preview} />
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

        {search && <SearchByNo theme={theme} search={search} preview={preview} />}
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
 * 공실번호 검색 (2026-12-02 사장님: "물건 접수 옆에 검색하기 · 공실번호 넣으면 그 물건")
 *  돋보기 → 번호 칸 → 이 홈페이지에서 열 수 있는 공실이면 그 상세 화면으로, 아니면 "찾는 공실이 없습니다"
 */
export function SearchByNo({ theme, search, preview, pc }: { theme: Theme; search: { subdomain: string; base: string }; preview?: boolean; pc?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [no, setNo] = React.useState("");
  const [msg, setMsg] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  // 휴대폰 뒤로가기·Esc 로도 닫는다
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.history.pushState({ gsSearch: 1 }, "");
    const onPop = () => setOpen(false);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      if (window.history.state?.gsSearch) window.history.back();
    };
  }, [open]);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(no.replace(/[^0-9]/g, ""));
    if (!n) { setMsg("공실번호를 숫자로 넣어 주세요."); return; }
    if (preview) { setMsg("미리보기에서는 찾지 않습니다. 실제 홈페이지에서 찾아 보세요."); return; }
    setBusy(true); setMsg("");
    try {
      const { findSiteVacancyByNo } = await import("@/app/actions/vacancy");
      const hit = await findSiteVacancyByNo(search.subdomain, n);
      if (hit) window.location.assign(`${search.base}/gongsil/detail/${hit.id}`);
      else setMsg("찾는 공실이 없습니다. 번호를 다시 확인해 주세요.");
    } catch { setMsg("잠시 뒤 다시 찾아 주세요."); }
    setBusy(false);
  };
  return (
    <>
      <button ref={btnRef} type="button" aria-label="공실번호로 찾기" onClick={() => { setOpen(true); setMsg(""); }}
        style={{ flexShrink: 0, width: pc ? 42 : 38, height: pc ? 42 : 38, borderRadius: "50%", border: `1.5px solid ${theme.primary}`, background: "#fff", color: theme.primary, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, marginRight: pc ? 8 : 6 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </button>
      {/* 화면 전체 위에 띄운다 — 머리줄 안에 두면 어두운 막이 머리줄만 덮어 바깥을 눌러도 안 닫혔다 (2026-12-02) */}
      {open && createPortal(
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(15,23,42,.45)", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "90px 16px 0" }}>
          <form onSubmit={go} onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 420, background: "#fff", borderRadius: 14, padding: "20px 18px 18px", boxShadow: "0 12px 40px rgba(0,0,0,.25)" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
              <span style={{ flex: 1, fontSize: 17, fontWeight: 900, color: "#111827" }}>공실번호로 찾기</span>
              <button type="button" aria-label="닫기" onClick={() => setOpen(false)}
                style={{ width: 32, height: 32, border: 0, background: "transparent", color: "#6b7280", fontSize: 24, lineHeight: 1, cursor: "pointer", padding: 0 }}>×</button>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input autoFocus inputMode="numeric" value={no} onChange={(e) => setNo(e.target.value)} placeholder="예: 87890"
                style={{ flex: 1, minWidth: 0, height: 46, padding: "0 14px", borderRadius: 10, border: "1px solid #d1d5db", fontSize: 16, outline: "none" }} />
              <button type="submit" disabled={busy}
                style={{ flexShrink: 0, height: 46, padding: "0 18px", borderRadius: 10, border: "none", background: theme.primary, color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
                {busy ? "찾는 중" : "찾기"}
              </button>
            </div>
            {msg && <p style={{ margin: "10px 0 0", fontSize: 13.5, color: "#ef4444", fontWeight: 700 }}>{msg}</p>}
          </form>
        </div>,
        (btnRef.current?.ownerDocument || document).body,
      )}
    </>
  );
}

/**
 * PC 머리줄 [바탕화면] 단추 — 검색 옆 동그라미 (2026-12-02 사장님: "화면 맨위에 안보이는데")
 *  빠른메뉴 안에만 있으면 잘 안 보여 맨 위 머리줄에도 둔다. 이미 깔아 창으로 연 화면·미리보기에서는 안 보인다
 */
function PcInstallButton({ theme, preview }: { theme: Theme; preview?: boolean }) {
  const inst = useInstall(preview);
  if (!inst.show) return null;
  return (
    <>
      <button type="button" aria-label="바탕화면에 추가" title="바탕화면에 추가" onClick={inst.install}
        style={{ flexShrink: 0, height: 42, borderRadius: 999, border: `1.5px solid ${theme.primary}`, background: "#fff", color: theme.primary, display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", padding: "0 14px", marginLeft: -20, marginRight: 8, fontSize: 14, fontWeight: 800, whiteSpace: "nowrap", fontFamily: "inherit" }}>
        <InstallIcon size={17} />바탕화면
      </button>
      {inst.guide && <InstallGuide kind={inst.guide} theme={theme} onClose={inst.closeGuide} />}
    </>
  );
}
