"use client";

// 모바일 웹 공실네트워크 첫 화면 — 공실뉴스 앱 홈(gongsilnews-app/app/(tabs)/index.tsx)과 같은 모양 (2026-11-30 사장님: "앱이 디자인 포멧이 잘 잡혀서")
//  위: 🔍 · 🔔 / "공동중개 실매물 Network / 공실뉴스부동산" / 종류 10칸 / 부동산특강 · 공실등록 카드
//  칸을 누르면 그 종류의 공실 지도 (/m/network/map?cat=…)
//  앱 홈 아래 기사 목록은 웹 [홈]에 이미 있어 넣지 않는다

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  TbBuildingSkyscraper, TbBuilding, TbHome, TbDoor, TbBriefcase,
  TbBuildingStore, TbBuildingCommunity, TbBuildingFactory2, TbCrane, TbGavel,
} from "react-icons/tb";
import { createClient } from "@/utils/supabase/client";
import { CATS, type CatKey } from "./_lib/gongsil";
import { C } from "./_lib/theme";

const SearchOverlay = dynamic(() => import("../_components/header/SearchOverlay"), { ssr: false });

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
  { key: "auction", Icon: TbGavel },
];

/** 안 읽은 알림 수 — MY 화면과 같은 방식 */
function useUnread() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await createClient().auth.getUser();
        if (!data.user) return;
        const { getNotifications } = await import("@/app/actions/notification");
        const r = await getNotifications({ userId: data.user.id, isAdmin: false, limit: 1 });
        if (alive && r.success) setN(r.unread || 0);
      } catch { /* 알림 수는 없어도 화면은 그대로 */ }
    })();
    return () => { alive = false; };
  }, []);
  return n;
}

export default function MobileNetworkHome() {
  const unread = useUnread();
  const [searchOpen, setSearchOpen] = useState(false);
  const iconBtn: React.CSSProperties = { position: "relative", background: "none", border: "none", padding: 4, cursor: "pointer", color: "#222", display: "flex" };
  const router = useRouter();
  // 뒤로 — 앞 화면이 우리 사이트면 뒤로, 바로 들어왔으면 홈으로 (모바일 공실뉴스 화면과 같은 규칙)
  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1 && document.referrer.includes(window.location.host)) router.back();
    else router.push("/m");
  };

  return (
    <div style={{ background: "#fff", minHeight: "100vh", paddingBottom: 24 }}>
      <style>{`
        .nw-tile:active,.nw-card:active{opacity:.6}
      `}</style>

      {/* 위 — ‹ 공실네트워크 · 검색 · 알림 (2026-11-30 사장님: 공실뉴스 화면처럼 뒤로 가기) */}
      <div style={{ position: "sticky", top: 0, zIndex: 40, background: "#fff", display: "flex", alignItems: "center", gap: 8, height: 52, padding: "0 12px 0 6px" }}>
        <button onClick={back} aria-label="뒤로가기" style={{ width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", padding: 0, color: "#111827" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <span style={{ flex: 1, fontSize: 18, fontWeight: 800, color: "#111827" }}>공실네트워크</span>
        <button style={iconBtn} onClick={() => setSearchOpen(true)} aria-label="검색">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="11" cy="11" r="7.5" /><line x1="21" y1="21" x2="16.4" y2="16.4" /></svg>
        </button>
        <Link href="/m/notifications" style={iconBtn} aria-label={unread > 0 ? `알림 ${unread}건` : "알림"}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8.5a6 6 0 0 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5" /><path d="M13.7 20.5a2 2 0 0 1-3.4 0" /></svg>
          {unread > 0 && (
            <span style={{ position: "absolute", top: -1, right: -3, minWidth: 18, height: 18, borderRadius: 9, padding: "0 4px", background: C.red, border: "1.5px solid #fff", color: "#fff", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", lineHeight: 1 }}>
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>
      </div>

      {/* 2026-11-16 사장님 문구 (앱과 같음) · 2026-11-30 앱과 같이: 둘째 줄 공실네트워크(검정), 첫 줄 "공 · 실 · Network" 오렌지 */}
      <h1 style={{ margin: "6px 16px 0", fontSize: 22, fontWeight: 800, lineHeight: "30px", color: C.text, letterSpacing: "-0.5px" }}>
        <span style={{ color: C.orange }}>공</span>동중개 <span style={{ color: C.orange }}>실</span>매물 <span style={{ color: C.orange }}>Network</span><br />
        <span style={{ color: "#111" }}>공실네트워크</span>
      </h1>

      {/* 종류 10칸 — 2줄씩 */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, margin: "16px 16px 0" }}>
        {TILES.map(({ key, Icon }) => (
          <Link key={key} href={`/m/network/map?cat=${key}`} className="nw-tile"
            style={{ height: 56, borderRadius: 12, border: `0.7px solid ${C.line}`, background: "#fff", display: "flex", alignItems: "center", gap: 8, padding: "0 12px", textDecoration: "none", boxSizing: "border-box", minWidth: 0 }}>
            <Icon size={22} color={C.orange} />
            <span style={{ fontSize: 15, fontWeight: 800, color: C.text, letterSpacing: "-0.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{CATS[key].name}</span>
          </Link>
        ))}
      </div>

      {/* 부동산특강 */}
      <Link href="/m/study" className="nw-card" style={{ ...card, background: "#ecfdf5" }}>
        <span style={{ ...cardIcon, background: "#fff" }}>
          <svg width="22" height="22" viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill={C.green} /></svg>
        </span>
        <span style={{ flex: 1 }}>
          <span style={{ ...cardTitle, color: C.greenDark }}>부동산특강</span>
          <span style={{ ...cardSub, color: C.greenDark }}>휴대폰으로 바로 듣기</span>
        </span>
        <Chevron color={C.greenDark} />
      </Link>

      {/* 공실등록 — 로그인 안 했으면 등록 화면이 로그인으로 보낸다 */}
      <Link href="/m/admin/vacancy/write" className="nw-card" style={{ ...card, background: C.navy }}>
        <span style={{ ...cardIcon, background: "rgba(255,255,255,0.15)" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        </span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ ...cardTitle, color: "#fff" }}>공실등록</span>
            <span style={{ fontSize: 10.5, fontWeight: 800, color: "#fff", background: C.orange, borderRadius: 99, padding: "2px 8px" }}>공실 내놓기</span>
          </span>
          <span style={{ ...cardSub, color: "#fff" }}>사진 찍어 바로 올리기 · 부동산·임대인</span>
        </span>
        <Chevron color="#fff" />
      </Link>

      {/* 하단 고지문 — 작은 회색 글씨 (2026-12-10 사장님) */}
      <p style={{ margin: "28px 4px 8px", fontSize: 10.5, lineHeight: 1.6, color: "#9ca3af", textAlign: "center", wordBreak: "keep-all" }}>
        홈페이지내 내용에 대한 저작권 및 법적 책임은 자료제공자 또는 글쓴이에게 있습니다. 공실뉴스는 정보제공만을 목적으로 하며, 본 서비스를 이용함으로써 발생할 수 있는 이익이나 손해에 대하여 공실뉴스는 어떠한 책임도 지지 않습니다. 홈페이지내 모든 컨텐츠 및 자료에 대한 무단 복제나 전재, 도용을 금지합니다.
      </p>

      {searchOpen && <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

function Chevron({ color }: { color: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 5 16 12 9 19" /></svg>;
}

const card: React.CSSProperties = { display: "flex", alignItems: "center", gap: 12, margin: "10px 16px 0", borderRadius: 14, padding: 14, textDecoration: "none" };
const cardIcon: React.CSSProperties = { width: 42, height: 42, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 };
const cardTitle: React.CSSProperties = { display: "block", fontSize: 17, fontWeight: 800, lineHeight: 1.3 };
const cardSub: React.CSSProperties = { display: "block", fontSize: 12.5, marginTop: 2, opacity: 0.85, lineHeight: 1.3 };
