"use client";

/**
 * 중개사 홈페이지 모바일 공실네트워크 첫 화면 — 공실뉴스 /m/network 과 같은 모양 (2026-12-01 사장님: "우리 모바일 같이")
 *  위: ‹ 상호 / "공동중개 실매물 Network" / 종류 칸(경매/공매 없음) / [내 물건 내놓기] 카드
 *  공실뉴스 쪽의 검색·알림, 부동산특강·공실등록 카드는 없다. 칸을 누르면 그 종류 지도
 */

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  TbBuildingSkyscraper, TbBuilding, TbHome, TbDoor, TbBriefcase,
  TbBuildingStore, TbBuildingCommunity, TbBuildingFactory2, TbCrane,
} from "react-icons/tb";
import { CATS, type CatKey } from "@/app/m/network/_lib/gongsil";
import { C } from "@/app/m/network/_lib/theme";
import { useNetworkSite, useSiteBase } from "@/app/m/network/_lib/site";
import SiteHeader from "../../sections/SiteHeader";
import MobileQuickActions from "../../sections/MobileQuickActions";

const TILES: { key: CatKey; Icon: React.ComponentType<{ size?: number; color?: string }> }[] = [
  { key: "apart", Icon: TbBuildingSkyscraper },
  { key: "offi", Icon: TbBuilding },
  { key: "villa", Icon: TbHome },
  { key: "one", Icon: TbDoor },
  { key: "office", Icon: TbBriefcase },
  { key: "shop", Icon: TbBuildingStore },
  { key: "bldg", Icon: TbBuildingCommunity },
  { key: "factory", Icon: TbBuildingFactory2 },
  { key: "sale", Icon: TbCrane },
];

export default function SiteNetworkHome() {
  const site = useNetworkSite()!;
  const base = useSiteBase();
  const router = useRouter();
  const accent = site?.accent || C.orange;
  const back = () => {
    if (window.history.length > 1 && document.referrer.includes(window.location.host)) router.back();
    else router.push(`${base}/`);
  };

  // 홈페이지 머리줄·아래 메뉴가 여는 곳 — 메뉴마다 그 페이지, 공실네트워크는 지금 화면
  const hd = site?.header;
  const PAGE: Record<string, string> = { top: "/", vacancy: "/listings", network: "/m/network", article: "/news", intake: "/intake", contact: "/contact" };
  const nav = (id: string) => ({ href: `${base}${PAGE[id] || "/"}`, onClick: () => {} });

  // 주인이 [공실네트워크]에서 숨긴 종류는 칸도 뺀다 (모바일 칸 이름 apart = 홈페이지 apt)
  const off = new Set(site?.kindsOff || []);
  const tiles = TILES.filter(({ key }) => !off.has(key === "apart" ? "apt" : key));

  // 종류 고르는 화면 없이 바로 지도로 (2026-12-02 사장님) — 매물이 가장 많은 종류를 사무소 자리에서. 뒤로가기는 이 화면을 건너뛴다
  const startCat = site?.startCat && tiles.some((t) => t.key === site.startCat) ? site.startCat : tiles[0]?.key;
  React.useEffect(() => {
    if (!startCat) return;
    // 앞자리는 여기서 직접 읽는다 — 화면이 막 뜰 때 base 가 잠깐 "" 라 로컬(/sites/…)에서 엉뚱한 곳으로 갔다
    const b = window.location.pathname.startsWith(`/sites/${site.subdomain}`) ? `/sites/${site.subdomain}` : "";
    window.location.replace(`${b}/m/network/map?cat=${startCat}${site?.start ? `&lat=${site.start.lat}&lng=${site.start.lng}&at=office` : ""}`);
  }, [startCat]); // eslint-disable-line react-hooks/exhaustive-deps
  if (startCat) return <div style={{ minHeight: "100vh", background: "#fff" }} />;

  return (
    <div style={{ background: "#fff", minHeight: "100vh", paddingBottom: 24, maxWidth: 600, margin: "0 auto" }}>
      <style>{`.nw-tile:active,.nw-card:active{opacity:.6}`}</style>

      {/* 위 — 홈페이지와 같은 머리줄·메뉴 (2026-12-02 사장님: 공실네트워크에도 상단 메뉴가 있어야) */}
      {hd ? (
        <SiteHeader officeName={site.officeName} logoUrl={hd.logoUrl} brandMode={hd.brandMode} logoSize={hd.logoSize} theme={hd.theme}
          items={hd.items} activeId="network" anchor={nav} search={{ subdomain: site.subdomain, base }} />
      ) : (
      <div style={{ position: "sticky", top: 0, zIndex: 40, background: "#fff", display: "flex", alignItems: "center", gap: 8, height: 52, padding: "0 12px 0 6px", borderBottom: "1px solid #f1f3f5" }}>
        <button onClick={back} aria-label="뒤로가기" style={{ width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", padding: 0, color: "#111827" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <Link href={`${base}/`} style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: 900, color: "#111827", textDecoration: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{site?.officeName}</Link>
      </div>
      )}

      {/* 제목 — 다른 메뉴 페이지(기사·칼럼 등)와 같은 모양: 회색 띠 · 큰 제목 · 색 막대 · 설명 (2026-12-02 사장님: 통일성 있게) */}
      <div style={{ background: "#f1f3f5", padding: "36px 16px 30px", textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 900, color: "#16202b", letterSpacing: "-0.8px" }}>공실네트워크</h1>
        <div style={{ width: 44, height: 3, background: accent, margin: "14px auto 0", borderRadius: 2 }} />
        <p style={{ margin: "14px auto 0", maxWidth: 560, fontSize: 15, color: "#6b7684", lineHeight: 1.6, wordBreak: "keep-all" }}>
          제휴 부동산과 함께하는 공동중개 실매물 네트워크 물건입니다.
        </p>
      </div>

      {/* 종류 칸 — 2줄씩 */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, margin: "16px 16px 0" }}>
        {tiles.map(({ key, Icon }, i) => (
          <Link key={key} href={`${base}/m/network/map?cat=${key}${site?.start ? `&lat=${site.start.lat}&lng=${site.start.lng}&at=office` : ""}`} className="nw-tile"
            style={{ gridColumn: i === tiles.length - 1 && tiles.length % 2 === 1 ? "1 / -1" : undefined, height: 56, borderRadius: 12, border: `0.7px solid ${C.line}`, background: "#fff", display: "flex", alignItems: "center", gap: 8, padding: "0 12px", textDecoration: "none", boxSizing: "border-box", minWidth: 0, boxShadow: "0 1px 3px rgba(0,0,0,.05)" }}>
            <Icon size={22} color={accent} />
            <span style={{ fontSize: 15, fontWeight: 800, color: C.text, letterSpacing: "-0.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{CATS[key].name}</span>
          </Link>
        ))}
      </div>

      {/* 내 물건 내놓기 — 그 부동산 물건 접수 */}
      <Link href={`${base}/intake`} className="nw-card"
        style={{ display: "flex", alignItems: "center", gap: 12, margin: "12px 16px 0", borderRadius: 14, padding: 14, textDecoration: "none", background: accent }}>
        <span style={{ width: 42, height: 42, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: "rgba(255,255,255,0.2)" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        </span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontSize: 17, fontWeight: 800, lineHeight: 1.3, color: "#fff" }}>내 물건 내놓기</span>
          <span style={{ display: "block", fontSize: 12.5, marginTop: 2, opacity: 0.9, lineHeight: 1.3, color: "#fff" }}>매매·임대 물건을 {site?.officeName}에 접수</span>
        </span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 5 16 12 9 19" /></svg>
      </Link>

      {/* 아래 메뉴 — 추천매물 · 네트워크 · 물건접수 · 전화 · 문자 (홈페이지와 같게) */}
      {hd && <MobileQuickActions theme={hd.theme} phone={site.phone} anchor={nav} nav={nav} smsNumber={hd.smsNumber} officeName={site.officeName} showIntake={hd.items.some((n) => n.id === "intake")} />}
    </div>
  );
}
