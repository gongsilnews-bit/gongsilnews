"use client";

import React from "react";

/**
 * 공실홈페이지 [테마 1 | 테마 2] 고르기 (2026-12-14 사장님)
 *  값은 intake.layout — 없으면 테마 1. 홈페이지를 쓰는 회원 누구나 고를 수 있다 (잠금 없음)
 *  PC 관리자(IntakeStudio)·모바일 관리자(/m/admin/homepage) 같은 칸
 */
export default function HomepageLayoutPicker({ intake, setIntake, border, sub, text, label, dark }: {
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  border: string;
  sub: string;
  text: string;
  label: React.CSSProperties;
  dark?: boolean;
}) {
  const cur = intake.layout === "t2" ? "t2" : "t1";
  const bar = (w: string, h = 4, c = "#cbd2da") => <span style={{ display: "block", width: w, height: h, borderRadius: 2, background: c }} />;
  // 작은 그림 — 생김새가 한눈에 보이게
  const thumb = (id: "t1" | "t2") => (
    <span style={{ display: "block", width: "100%", aspectRatio: "4/3", borderRadius: 6, overflow: "hidden", background: "#fff", border: "1px solid #e5e8ec" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 4, height: "12%", padding: "0 6px", borderBottom: "1px solid #eef0f3" }}>{bar("22%", 4, "#94a3b8")}</span>
      {id === "t1" ? (
        <>
          <span style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, height: "38%", background: "#334155" }}>{bar("50%", 5, "#fff")}{bar("30%", 3, "#cbd5e1")}</span>
          <span style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 4, padding: 6 }}>
            {[0, 1, 2, 3].map((i) => <span key={i} style={{ height: 22, borderRadius: 2, background: "#e2e8f0" }} />)}
          </span>
        </>
      ) : (
        <>
          <span style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, height: "38%", background: "#334155" }}>{bar("44%", 5, "#fff")}<span style={{ display: "block", width: "64%", height: 9, borderRadius: 2, background: "#0f172a", border: "1px solid #64748b" }} /></span>
          <span style={{ display: "grid", gridTemplateColumns: "14% 1fr 14%", gap: 4, padding: 6 }}>
            <span style={{ height: 34, borderRadius: 2, background: "#e2e8f0" }} />
            <span style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 3 }}>
              {[0, 1, 2].map((i) => <span key={i} style={{ height: 15, borderRadius: 2, background: "#94a3b8" }} />)}
              {[0, 1, 2].map((i) => <span key={`b${i}`} style={{ height: 15, borderRadius: 2, background: "#1e293b" }} />)}
            </span>
            <span style={{ height: 34, borderRadius: 2, background: "#e2e8f0" }} />
          </span>
        </>
      )}
    </span>
  );
  const items: { id: "t1" | "t2"; name: string; desc: string }[] = [
    { id: "t1", name: "테마 1", desc: "큰 사진 슬라이드 · 추천물건 카드" },
    { id: "t2", name: "테마 2", desc: "빠른 매물 검색 · 3단 배치" },
  ];
  return (
    <div>
      <label style={label}>테마</label>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {items.map((it) => {
          const on = cur === it.id;
          return (
            <button key={it.id} type="button" onClick={() => setIntake({ ...intake, layout: it.id })}
              style={{ padding: 8, borderRadius: 9, border: on ? "2px solid #059669" : `1px solid ${border}`, background: on ? (dark ? "#063d31" : "#ecfdf5") : "transparent", cursor: "pointer", textAlign: "left" }}>
              {thumb(it.id)}
              <span style={{ display: "block", marginTop: 7, fontSize: 13, fontWeight: 800, color: on ? "#059669" : text }}>{it.name}{on ? " ✓" : ""}</span>
              <span style={{ display: "block", marginTop: 2, fontSize: 11.5, color: sub, lineHeight: 1.4 }}>{it.desc}</span>
            </button>
          );
        })}
      </div>
      <p style={{ margin: "7px 0 0", fontSize: 11.5, color: sub, lineHeight: 1.5 }}>첫 화면 배치만 바뀝니다. 매물·기사·접수·연락처는 그대로입니다.</p>
    </div>
  );
}
