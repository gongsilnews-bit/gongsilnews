"use client";

// 지도 위 뉴스 목록 (모바일 웹) — 앱 "뉴스 N개" 화면과 같은 모양 (2026-12-06 사장님)
//  공실네트워크 지도에서 [뉴스 N] 이나 뉴스 숫자 동그라미를 누르면 온다 · 줄을 누르면 기사
//  새로고침해도 남게 sessionStorage 에서 다시 읽는다
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IoChevronBack } from "react-icons/io5";
import { getNewsListData, type NewsListItem } from "../_lib/store";
import { C } from "../_lib/theme";
import { NEWS_ORANGE } from "../_lib/apt";

const ORANGE = NEWS_ORANGE;
const dateOf = (s?: string | null) => String(s || "").slice(0, 10).replace(/-/g, ".");

export default function NetworkNewsListPage() {
  const router = useRouter();
  const [items, setItems] = useState<NewsListItem[] | null | undefined>(undefined);
  useEffect(() => { setItems(getNewsListData()); }, []);
  const goBack = () => { if (window.history.length > 1) router.back(); else router.push("/m/network"); };

  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
      <style>{`.nw-news:active{background:#f9fafb !important}`}</style>
      <div style={{ position: "sticky", top: 0, zIndex: 20, display: "flex", alignItems: "center", gap: 4, height: 56, padding: "0 12px 0 4px", background: "#fff", borderBottom: `1px solid ${C.line}` }}>
        <button onClick={goBack} aria-label="뒤로가기" style={{ background: "none", border: 0, padding: "10px 6px", cursor: "pointer", display: "flex" }}><IoChevronBack size={26} color={C.text} /></button>
        <span style={{ flex: 1, fontSize: 18, fontWeight: 700, color: C.text }}>{items ? <>뉴스 <span style={{ color: ORANGE }}>{items.length}</span>개</> : ""}</span>
      </div>
      {items === null || (items && !items.length) ? (
        <div style={{ textAlign: "center", color: C.sub, padding: "60px 16px", lineHeight: 1.7 }}>
          보여 드릴 뉴스가 없어요.<br />지도에서 다시 골라 주세요.
          <div style={{ marginTop: 16 }}>
            <Link href="/m/network" style={{ display: "inline-block", padding: "10px 20px", borderRadius: 10, background: C.navy, color: "#fff", fontWeight: 800, textDecoration: "none" }}>공실 지도로 가기</Link>
          </div>
        </div>
      ) : (
        (items || []).map((n) => (
          <Link key={n.id} href={`/m/network/news/${n.article_no || n.id}`} className="nw-news"
            style={{ display: "flex", gap: 12, padding: "18px 16px", borderBottom: `1px solid ${C.line}`, textDecoration: "none", background: "#fff" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                {n.section2 && <span style={{ fontSize: 12, fontWeight: 800, color: ORANGE, border: `1px solid ${ORANGE}`, borderRadius: 4, padding: "2px 6px" }}>{n.section2}</span>}
                <span style={{ fontSize: 13, color: "#9ca3af" }}>{dateOf(n.published_at)}</span>
              </div>
              <div style={{ fontSize: 16.5, fontWeight: 800, color: "#111827", lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{n.title}</div>
              {n.subtitle && <div style={{ marginTop: 6, fontSize: 14, color: "#6b7280", lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{n.subtitle}</div>}
            </div>
            {n.thumbnail_url && <div style={{ width: 96, height: 72, flexShrink: 0, borderRadius: 8, background: `#e5e7eb center/cover no-repeat url(${JSON.stringify(n.thumbnail_url)})`, alignSelf: "center" }} />}
          </Link>
        ))
      )}
    </div>
  );
}
