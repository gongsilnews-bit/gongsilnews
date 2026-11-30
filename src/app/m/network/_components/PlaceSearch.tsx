"use client";

// 공실 지도 🔍 — 주소·지역·지하철역 검색 (2026-11-30)
//  앱은 따로 검색 화면(/search)이 있지만 웹은 MobileTopBarHeader 의 지역 검색과 같은 방식(searchMapPlaces)으로 지도만 옮긴다
//  카카오는 지도 iframe 안에 실려 있어, 검색하는 순간만 window.kakao 로 잠깐 빌려 쓰고 바로 되돌린다
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { IoArrowBack, IoSearchOutline } from "react-icons/io5";
import { searchMapPlaces, levelFor, type MapSearchItem } from "@/utils/mapAddressSearch";

export default function PlaceSearch({ getKakao, onPick, onClose }: { getKakao: () => unknown; onPick: (it: MapSearchItem, level: number) => void; onClose: () => void }) {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<MapSearchItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const run = () => {
    if (!keyword.trim()) return;
    const w = window as unknown as { kakao?: { maps?: { services?: unknown } } };
    const had = w.kakao;
    // 웹 다른 화면이 카카오를 이미 실었으면 그대로, 아니면 지도 안 카카오를 잠깐 빌림 (searchMapPlaces 는 처음에 한 번만 읽는다)
    if (!had?.maps?.services) w.kakao = getKakao() as typeof had;
    setBusy(true);
    const p = searchMapPlaces(keyword);
    if (!had?.maps?.services) w.kakao = had;
    p.then((list) => { setResults(list); setBusy(false); setDone(true); }).catch(() => { setResults([]); setBusy(false); setDone(true); });
  };

  return createPortal(
    <div style={{ fontFamily: "'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", letterSpacing: "-0.3px",  position: "fixed", top: 0, bottom: 0, left: 0, right: 0, margin: "0 auto", width: "100%", maxWidth: 448, zIndex: 300, background: "#fff", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", padding: "12px 16px", borderBottom: "1px solid #f3f4f6", gap: 10 }}>
        <button onClick={onClose} aria-label="검색 닫기" style={{ padding: 4, background: "none", border: "none", cursor: "pointer", display: "flex" }}><IoArrowBack size={24} color="#333" /></button>
        <input autoFocus value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder="주소(역삼동 685-19)·지역·지하철역"
          style={{ flex: 1, minWidth: 0, padding: "11px 14px", border: "none", borderRadius: 8, background: "#f8fafc", fontSize: 16, outline: "none", fontFamily: "inherit" }} />
        <button onClick={run} aria-label="지역 검색" style={{ padding: 4, background: "none", border: "none", cursor: "pointer", display: "flex" }}><IoSearchOutline size={24} color="#1a2e50" /></button>
      </div>
      <div style={{ padding: "18px 16px", overflowY: "auto" }}>
        <div style={{ color: "#64748b", fontSize: 13, marginBottom: 12 }}>주소·지역·지하철역 검색 결과</div>
        {busy && <div style={{ padding: "30px 0", textAlign: "center", color: "#94a3b8" }}>검색 중...</div>}
        {!busy && done && results.length === 0 && <div style={{ padding: "30px 0", textAlign: "center", color: "#94a3b8" }}>검색 결과가 없습니다.</div>}
        {results.map((r, i) => (
          <button key={`${r.lng}-${r.lat}-${i}`} onClick={() => onPick(r, levelFor(r))}
            style={{ width: "100%", padding: "13px 4px", textAlign: "left", background: "none", border: "none", borderBottom: "1px solid #f1f5f9", cursor: "pointer", fontFamily: "inherit" }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: r.isAddr ? "#1a2e5a" : "#111827" }}>{r.title}</div>
            <div style={{ marginTop: 4, fontSize: 12, color: "#64748b" }}>{r.sub}</div>
          </button>
        ))}
      </div>
    </div>
  , document.body);
}
