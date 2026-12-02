"use client";

import React, { useState } from "react";

/**
 * [기본설정] 파비콘 — 브라우저 탭 아이콘과 휴대폰·PC 바탕화면 아이콘 (2026-12-02 사장님)
 *  안 넣으면 지금처럼(로고 또는 대표색 바탕에 상호 첫 글자). 저장: intake.favicon_url
 *  PC·휴대폰 편집기가 같이 쓴다
 */
export default function FaviconField({ intake, setIntake, uploadImage, officeName, accent, border, sub, label, dark }: {
  intake: Record<string, any>;
  setIntake: (v: Record<string, any>) => void;
  uploadImage: (file: File, folder: string) => Promise<string | null>;
  officeName: string;
  /** 안 넣었을 때 보이는 기본 아이콘 색 (대표색) */
  accent: string;
  border: string;
  sub: string;
  label: React.CSSProperties;
  dark?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const url: string = intake.favicon_url || "";

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    const u = await uploadImage(f, "favicon");
    setBusy(false);
    if (u) setIntake({ ...intake, favicon_url: u });
  };

  const box = (size: number, r: number): React.CSSProperties => ({ width: size, height: size, borderRadius: r, flexShrink: 0, overflow: "hidden", border: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" });
  const icon = (size: number, r: number) => url
    // eslint-disable-next-line @next/next/no-img-element
    ? <span style={box(size, r)}><img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /></span>
    : <span style={{ ...box(size, r), background: accent, color: "#fff", fontWeight: 800, fontSize: Math.round(size * 0.45), border: 0 }}>{(officeName || "공").trim().charAt(0)}</span>;

  return (
    <div>
      <label style={label}>파비콘 (사이트 아이콘)</label>
      <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 12px", border: `1px solid ${border}`, borderRadius: 9, background: dark ? "#111827" : "#f8fafc" }}>
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, fontSize: 10.5, color: sub }}>{icon(18, 3)}탭</span>
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, fontSize: 10.5, color: sub }}>{icon(44, 11)}바탕화면</span>
        <span style={{ flex: 1, fontSize: 12, color: sub, lineHeight: 1.5 }}>{url ? "내 파비콘이 쓰입니다" : "안 넣으면 지금처럼 나옵니다"}</span>
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <label style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", height: 42, border: `1px dashed ${border}`, borderRadius: 8, fontSize: 13.5, fontWeight: 700, color: sub, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }}>
          {busy ? "올리는 중…" : url ? "파비콘 바꾸기" : "+ 파비콘 올리기"}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/x-icon,image/vnd.microsoft.icon" hidden disabled={busy} onChange={pick} />
        </label>
        {url && (
          <button type="button" onClick={() => setIntake({ ...intake, favicon_url: "" })}
            style={{ padding: "0 14px", height: 42, borderRadius: 8, border: `1px solid ${border}`, background: "transparent", color: sub, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            빼기
          </button>
        )}
      </div>
      <p style={{ margin: "7px 0 0", fontSize: 11.5, color: sub, lineHeight: 1.5 }}>
        브라우저 탭과 휴대폰·PC 바탕화면 아이콘에 쓰입니다. <b>정사각형</b> 그림(512×512 이상)이 가장 깔끔합니다. 저장한 뒤 반영됩니다.
      </p>
    </div>
  );
}
