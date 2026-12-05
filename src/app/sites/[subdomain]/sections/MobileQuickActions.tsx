"use client";

import React from "react";
import type { Theme } from "../theme";
import { InstallGuide, useInstall } from "./installPrompt";

interface Props {
  theme: Theme;
  phone?: string;
  /** 섹션으로 보내는 진짜 링크. 스크립트가 막혀도 브라우저가 이동시킨다 */
  anchor: (id: string) => { href: string; onClick: (ev: React.MouseEvent) => void };
  /** 편집기 미리보기에서는 화면이 아니라 미리보기 틀 안에 붙인다 */
  preview?: boolean;
  /** 아래 메뉴가 여는 곳 — 추천매물·네트워크·물건접수·홈 (메뉴와 같은 페이지) */
  nav?: (id: string) => { href: string; onClick: (ev: React.MouseEvent) => void };
  /** 문자 받을 번호 (휴대폰 먼저) */
  smsNumber?: string;
  officeName?: string;
  /** 카카오톡 채널·오픈채팅 주소. 있으면 [카톡하기], 없으면 그 자리는 [문자하기] */
  kakaoUrl?: string;
}

/**
 * 폰 오른쪽 아래에 따라다니는 버튼 묶음.
 *
 * 원페이지는 길다. 매물을 보다 마음이 생긴 사람이 다시 위로 올라가 버튼을
 * 찾게 두면 대부분 거기서 끝난다. 그래서 늘 떠 있어야 한다.
 *
 * 전에는 가로 전체를 쓰는 띠였다. 눈에는 잘 띄지만 화면 아래 74px 을 끝까지
 * 물고 있어, 매물 카드나 기사를 읽는 내내 거슬렸다. 세로로 세우면 오른쪽
 * 여백만 쓴다.
 *
 * 대신 작아진 만큼 무게를 나눈다 — 전화와 접수는 테마색으로 눈에 띄게 두고,
 * 맨위로는 흐리게, 그것도 조금 내려갔을 때만 나타난다. 넷을 늘 띄워두면
 * 화면이 무겁다.
 *
 * 아래에서 위로: 전화 → 물건접수 → (즐겨찾기) → 맨위로
 */
export default function MobileQuickActions({ theme, phone, anchor, preview, showIntake = true, nav, smsNumber, officeName, kakaoUrl }: Props & { showIntake?: boolean }) {
  // 글자 입력 중(키보드가 올라온 동안)에는 아래 메뉴를 숨긴다 — 입력 칸을 가리지 않게 (2026-12-02 사장님)
  const [typing, setTyping] = React.useState(false);
  React.useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !["checkbox", "radio", "button", "submit", "file"].includes((t as HTMLInputElement).type);
    const on = (e: FocusEvent) => { if (isField(e.target)) setTyping(true); };
    const off = () => setTimeout(() => setTyping(isField(document.activeElement)), 50);
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, []);
  const go = nav || anchor;
  const [showTop, setShowTop] = React.useState(false);

  // 바탕화면에 깔기 — 휴대폰·PC 같이 쓰는 installPrompt (2026-12-02: 신호가 없어도 단추는 늘, 누르면 직접 하는 법)
  const inst = useInstall(preview);

  React.useEffect(() => {
    if (preview) return;
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [preview]);

  const round: React.CSSProperties = {
    width: 52,
    height: 52,
    borderRadius: "50%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    textDecoration: "none",
    border: "none",
    cursor: "pointer",
    fontSize: 10.5,
    fontWeight: 800,
    lineHeight: 1,
    boxShadow: "0 4px 14px rgba(16,24,40,.22)",
  };

  const sms = String(smsNumber || phone || "").replace(/[^0-9+]/g, "");
  const smsBody = `[${officeName || "홈페이지"} 홈페이지 보고 연락드립니다]\n`;
  const ic = (d: string) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
  );
  const tab: React.CSSProperties = { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, height: 62, textDecoration: "none", color: "#4b5563", fontSize: 11.5, fontWeight: 700, background: "none", border: 0, cursor: "pointer", fontFamily: "inherit" };
  const PHONE = "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z";
  const BUBBLE = "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z";
  const kakao = String(kakaoUrl || "").trim();
  const kakaoHref = kakao ? (/^https?:\/\//i.test(kakao) ? kakao : `https://${kakao}`) : "";

  return (
    <>
    {/*
      아래 메뉴 — 휴대폰만 (2026-12-02 사장님: 공실뉴스 앱처럼 늘 떠 있게)
      추천매물 · 네트워크 · [● 전화하기] · 카톡하기(없으면 문자하기) · 물건접수
      (2026-12-06 사장님: 가운데 큰 단추는 전화, 카톡은 등록했을 때만, 물건접수는 맨 오른쪽)
    */}
    <style>{`@media(min-width:821px){.gs-quickstack{display:none!important}}.gs-bnav{display:flex}.gs-bnav-space{height:calc(64px + env(safe-area-inset-bottom))}@media(min-width:821px){.gs-bnav,.gs-bnav-space{display:none}}`}</style>
    <div className="gs-bnav-space" aria-hidden />
    {!typing && (
      <nav className="gs-bnav" aria-label="빠른 메뉴"
        style={{ position: preview ? "sticky" : "fixed", left: 0, right: 0, bottom: 0, zIndex: 55, alignItems: "stretch", background: "#fff", borderTop: "1px solid #e5e7eb", boxShadow: "0 -2px 10px rgba(16,24,40,.06)", paddingBottom: preview ? 0 : "env(safe-area-inset-bottom)" }}>
        <a {...go("vacancy")} style={tab}>{ic("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z")}추천매물</a>
        <a {...go("network")} style={tab}>{ic("M9.5 5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M2.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M16.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M10.8 7.2 6.2 15.8M13.2 7.2l4.6 8.6M7.5 18h9")}네트워크</a>
        {/* 가운데 큰 단추 — 전화하기 */}
        {(() => {
          const inner = (
            <>
              <span style={{ width: 52, height: 52, marginTop: -22, borderRadius: "50%", background: theme.primary, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(16,24,40,.25)", border: "3px solid #fff" }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PHONE} /></svg>
              </span>
              전화하기
            </>
          );
          const st: React.CSSProperties = { ...tab, justifyContent: "flex-end", paddingBottom: 7, color: theme.primary, fontWeight: 800 };
          return phone ? <a href={`tel:${phone}`} style={st}>{inner}</a> : <span style={{ ...st, opacity: 0.35 }}>{inner}</span>;
        })()}
        {/* 카톡하기 — 관리자가 카카오톡 주소를 넣었을 때만. 없으면 문자하기 */}
        {kakaoHref
          ? <a href={kakaoHref} target="_blank" rel="noopener noreferrer" style={tab}>{ic(BUBBLE)}카톡하기</a>
          : sms
            ? <a href={`sms:${sms}?body=${encodeURIComponent(smsBody)}`} style={tab}>{ic(BUBBLE)}문자하기</a>
            : <span style={{ ...tab, opacity: 0.35 }}>{ic(BUBBLE)}문자하기</span>}
        {/* 맨 오른쪽 — 물건접수 (접수 칸을 껐으면 홈) */}
        {showIntake
          ? <a {...go("intake")} style={tab}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>물건접수</a>
          : <a {...go("top")} style={tab}>{ic("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z")}홈</a>}
      </nav>
    )}
    <div
      className={preview ? undefined : "gs-quickstack"}
      style={{
        position: preview ? "sticky" : "fixed",
        right: 14,
        // 아래 메뉴(64px) 위로
        bottom: preview ? 76 : "calc(76px + env(safe-area-inset-bottom))",
        zIndex: 50,
        display: "flex",
        flexDirection: "column-reverse",
        alignItems: "flex-end",
        gap: 10,
      }}
    >
      {/* 깔 수 있을 때만 보인다. 이미 깔았거나 지원하지 않으면 자리도 안 잡는다 */}
      {/* 휴대폰은 누르면 바로 깔리는 때(안드로이드 크롬 등)만 보인다 — 아이폰·카톡 안은 안내뿐이라 숨김 (2026-12-02 사장님) */}
      {inst.ready && (
        <button
          type="button"
          onClick={inst.install}
          aria-label="바탕화면에 추가"
          style={{ ...round, background: "rgba(255,255,255,0.96)", color: theme.primary, border: `1px solid ${theme.primary}55` }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 3v12" />
            <path d="M7 10l5 5 5-5" />
            <path d="M5 21h14" />
          </svg>
          바탕
        </button>
      )}

      {/* 조금 내려갔을 때만. 첫 화면에서는 올라갈 곳이 없다 */}
      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="맨 위로"
          style={{ ...round, background: "rgba(255,255,255,0.96)", color: "#64748b", border: "1px solid #e2e8f0" }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M18 15l-6-6-6 6" />
          </svg>
          위로
        </button>
      )}

      {inst.guide && <InstallGuide kind={inst.guide} theme={theme} onClose={inst.closeGuide} />}
    </div>
    </>
  );
}
