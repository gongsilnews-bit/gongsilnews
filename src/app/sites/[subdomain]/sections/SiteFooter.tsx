"use client";

/**
 * 부동산 홈페이지 바닥줄 (2026-12-01 사장님: 참고 homepress — "정보와 SNS로 채워져야, 당연히 부동산 정보사항")
 *  위: 로고·상호 ……………… SNS 동그라미
 *  가운데 4칸: 소개 · 연락처(대표·전화·휴대폰·주소·운영시간) · 매물 종류(추천물건 페이지로) · 바로가기(메뉴)
 *  아래: 중개사무소 법정 표시(상호·대표·등록번호·사업자등록번호·소재지) · © · admin · powered by 공실뉴스
 *  값이 없는 줄은 그리지 않는다
 */

import React from "react";
import SnsLinks from "./SnsLinks";
import { PublicLinksBand } from "@/components/RealEstateInfoBanner";
import type { Theme } from "../theme";

export type FooterInfo = {
  officeName: string; legalName: string; logoUrl?: string | null;
  intro?: string; ceo?: string; phone?: string; mobile?: string; address?: string; regNum?: string; bizNum?: string; email?: string;
  snsLinks?: any; allowSns?: boolean; hideBadge?: boolean;
  /** 폰 아래 [카톡하기] 주소 — 바닥줄에는 안 쓰고 아래 메뉴로 넘긴다 */
  kakaoChat?: string;
  kinds?: string[]; // 매물 종류 (추천물건에 있는 것)
  menu: { label: string; href: string }[];
  listingsHref: string;
  onAdmin?: (ev: React.MouseEvent) => void;
};

const ACCENT = "#7cb6ff";

export default function SiteFooter({ theme, info }: { theme: Theme; info: FooterInfo }) {
  const i = info;
  const head: React.CSSProperties = { margin: "0 0 18px", fontSize: 16, fontWeight: 900, color: "#fff", letterSpacing: "-0.3px" };
  const txt: React.CSSProperties = { fontSize: 14, lineHeight: 1.9, color: "rgba(255,255,255,.72)", margin: 0, wordBreak: "keep-all" };
  const link: React.CSSProperties = { display: "block", fontSize: 14, lineHeight: 2.1, color: "rgba(255,255,255,.72)", textDecoration: "none" };
  const hasSns = i.allowSns && i.snsLinks && Object.keys(i.snsLinks).some((k) => k !== "api_info" && k !== "api_list" && i.snsLinks[k]?.url);
  const tel = (n?: string) => (n ? <a href={`tel:${n.replace(/[^\d]/g, "")}`} style={{ color: "#fff", textDecoration: "none", fontWeight: 700 }}>{n}</a> : null);

  return (
    <>
    {/* 공공기관 바로가기 — 공실뉴스와 같은 띠 (9곳, 왼쪽으로 한 칸씩 넘어감 · 2026-12-03) */}
    {/* 휴대폰에서는 뺀다 (2026-12-02 사장님) — PC(1024 이상)만 */}
    <style>{`.gs-pl-band{display:none}@media(min-width:1024px){.gs-pl-band{display:block}}`}</style>
    <div className="gs-pl-band"><PublicLinksBand /></div>
    {/* 바닥줄 색은 테마와 상관없이 늘 같은 진한 회색 (2026-12-01 사장님: 참고 homepress) — 링크 강조만 연한 하늘색 */}
    <footer style={{ background: "#2f3542", color: "#fff" }}>
      <style>{`
        .gs-ft-cols{display:grid;grid-template-columns:1fr;gap:30px}
        @media(min-width:640px){.gs-ft-cols{grid-template-columns:repeat(2,1fr)}}
        @media(min-width:1024px){.gs-ft-cols{grid-template-columns:1.3fr 1.3fr 1fr 1fr;gap:40px}}
        .gs-ft-link:hover{color:#fff !important}
        @media(min-width:1024px){.gs-mobile-only{display:none}}
        .gs-ft-sns{width:100%}@media(min-width:1024px){.gs-ft-sns{width:auto}}
        .gs-pc-only{display:none}@media(min-width:1024px){.gs-pc-only{display:block}} /* 매물·바로가기 칸은 PC 만 (2026-12-02 사장님) */
      `}</style>
      {/* 위 — 상호 · SNS */}
      <div style={{ borderBottom: "1px solid rgba(255,255,255,.1)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "26px 20px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          {/* 상호 옆에 대표전화 (2026-12-01 사장님) */}
          <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "8px 24px", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              {/* 로고는 넣지 않음 — 이름만 (2026-12-01 사장님: "풋터에서 로고 지워줘") */}
              <span style={{ fontSize: 21, fontWeight: 900, letterSpacing: "-0.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{i.officeName}</span>
            </div>
            {(i.phone || i.mobile) && (
              <a href={`tel:${String(i.phone || i.mobile).replace(/[^\d]/g, "")}`} style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 26, fontWeight: 900, color: "#fff", textDecoration: "none", letterSpacing: "-0.5px", whiteSpace: "nowrap" }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: "rgba(255,255,255,.6)" }}>대표전화</span>{i.phone || i.mobile}
              </a>
            )}
          </div>
          {/* 오시는 길 + SNS (2026-12-02 사장님: 휴대폰은 대표전화 아래 한 줄로 깔끔하게) */}
          {(hasSns || i.address) && (
            <div className="gs-ft-sns" style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
              {i.address && (
                <a href={`https://map.kakao.com/link/search/${encodeURIComponent(i.address)}`} target="_blank" rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 42, padding: "0 16px", borderRadius: 999, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.14)", color: "#fff", fontSize: 14, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                  오시는 길
                </a>
              )}
              {hasSns && <SnsLinks theme={theme} snsLinks={i.snsLinks} dark align="flex-start" />}
            </div>
          )}
        </div>
      </div>

      {/* 가운데 4칸 */}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 20px 36px" }}>
        <div className="gs-ft-cols">
          <div>
            {/* 중개대상물 표시·광고에 밝혀야 하는 중개사무소 정보 (공인중개사법 제18조의2 · 시행령 제17조의2):
                중개사무소 명칭 · 소재지 · 연락처 · 등록번호 · 개업공인중개사 성명 (2026-12-01 사장님: "표시광고법에 맞게") */}
            <h4 style={head}>중개사무소 정보</h4>
            <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 12, rowGap: 4, fontSize: 14, lineHeight: 1.75 }}>
              {([
                ["명칭", i.legalName],
                ["대표", i.ceo ? `${i.ceo} (개업공인중개사)` : ""],
                ["등록번호", i.regNum],
                ["소재지", i.address],
                ["연락처", i.phone || i.mobile],
                ["사업자번호", i.bizNum],
              ] as [string, string | undefined][]).filter(([, v]) => v).map(([k, v]) => (
                <React.Fragment key={k}>
                  <dt style={{ color: "rgba(255,255,255,.5)", whiteSpace: "nowrap" }}>{k}</dt>
                  <dd style={{ margin: 0, color: "rgba(255,255,255,.82)", wordBreak: "keep-all" }}>{v}</dd>
                </React.Fragment>
              ))}
            </dl>
            {/* 소개 멘트는 바닥줄에 넣지 않는다 (2026-12-02 사장님) — Contact Us 회사소개에서 보인다 */}
          </div>
          <div className="gs-pc-only">
            <h4 style={head}>연락처</h4>
            <p style={txt}>
              {i.ceo && <>대표 공인중개사 {i.ceo}<br /></>}
              {i.phone && <>사무실 {tel(i.phone)}<br /></>}
              {i.mobile && i.mobile !== i.phone && <>휴대폰 {tel(i.mobile)}<br /></>}
              {i.email && <>이메일 {i.email}<br /></>}
              {i.address && <>{i.address}<br /></>}
            </p>
            {i.address && (
              <a href={`https://map.kakao.com/link/search/${encodeURIComponent(i.address)}`} target="_blank" rel="noopener noreferrer" className="gs-ft-link"
                style={{ ...link, display: "inline-block", marginTop: 6, color: ACCENT, fontWeight: 700 }}>오시는 길 ›</a>
            )}
          </div>
          <div className="gs-pc-only">
            <h4 style={head}>추천물건</h4>
            {(i.kinds && i.kinds.length ? i.kinds.slice(0, 6) : ["추천물건"]).map((k) => (
              <a key={k} href={i.listingsHref} className="gs-ft-link" style={link}>{k}</a>
            ))}
            <a href={i.listingsHref} className="gs-ft-link" style={{ ...link, color: ACCENT, fontWeight: 700 }}>전체 보기 ›</a>
          </div>
          <div className="gs-pc-only">
            <h4 style={head}>바로가기</h4>
            {i.menu.map((m) => <a key={m.label} href={m.href} className="gs-ft-link" style={link}>{m.label}</a>)}
          </div>
        </div>
      </div>

      {/* 아래 — 법정 표시 */}
      <div style={{ borderTop: "1px solid rgba(255,255,255,.1)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 20px 28px", fontSize: 12.5, lineHeight: 1.9, color: "rgba(255,255,255,.55)", textAlign: "center", wordBreak: "keep-all" }}>
          {/* 휴대폰은 위 [중개사무소 정보]에 같은 내용이 있어 뺀다 (2026-12-02 사장님) */}
          <div className="gs-pc-only">{[`상호 ${i.legalName}`, i.ceo && `대표 ${i.ceo}`, i.regNum && `중개사무소 등록번호 ${i.regNum}`, i.bizNum && `사업자등록번호 ${i.bizNum}`, i.address && `소재지 ${i.address}`].filter(Boolean).join(" · ")}</div>
          <div style={{ marginTop: 6, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
            <span>© {new Date().getFullYear()} {i.officeName}</span>
            {i.onAdmin && (
              <a href="#" onClick={i.onAdmin} style={{ padding: "1px 9px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.25)", color: "rgba(255,255,255,0.7)", fontSize: 11.5, fontWeight: 700, textDecoration: "none" }}>admin</a>
            )}
            {!i.hideBadge && <span>· powered by <a href="https://gongsilnews.com" style={{ color: ACCENT, textDecoration: "none" }}>공실뉴스</a></span>}
          </div>
        </div>
      </div>
    </footer>
    </>
  );
}
