"use client";

import React, { useState } from "react";
import type { Theme } from "../theme";
import { InstallGuide, InstallIcon, useInstall } from "./installPrompt";

/**
 * 부동산 홈페이지 오른쪽 빠른메뉴 — 공실뉴스 빠른메뉴(QuickFloatingMenu)와 같은 모양 (2026-12-02 사장님)
 *  PC 넓은 화면(1480 이상)에서만, 본문(1200) 바로 오른쪽에 떠 있다. 휴대폰은 아래 메뉴가 있어 넣지 않는다
 *  추천물건 · 공실네트워크 · 물건 접수 · 전화 상담 · 오시는 길 · TOP — 색은 그 부동산 대표색
 */
export default function SiteQuickMenu({ theme, nav, items, phone }: {
  theme: Theme;
  nav: (id: string) => { href: string; onClick: (ev: React.MouseEvent) => void };
  /** 머리줄 메뉴 — [섹션]에서 끈 칸은 빠른메뉴에서도 뺀다 */
  items: { id: string }[];
  phone?: string;
}) {
  const [open, setOpen] = useState(true);
  const inst = useInstall(); // 바탕화면에 추가 (2026-12-02 사장님)
  const has = (id: string) => items.some((n) => n.id === id);
  const ic = (d: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={theme.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden><path d={d} /></svg>
  );
  const rows: { id: string; label: string; d: string }[] = [
    { id: "vacancy", label: "추천물건", d: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
    { id: "network", label: "공실네트워크", d: "M9.5 5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M2.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M16.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M10.8 7.2 6.2 15.8M13.2 7.2l4.6 8.6M7.5 18h9" },
    { id: "intake", label: "물건 접수", d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 18v-6M9 15h6" },
    { id: "contact", label: "오시는 길", d: "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
  ].filter((r) => has(r.id));
  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", fontSize: 13, fontWeight: 600, color: "#333", textDecoration: "none", borderBottom: "1px solid #f0f0f0", cursor: "pointer", background: "#fff" };
  const hover = { onMouseEnter: (e: React.MouseEvent<HTMLElement>) => { e.currentTarget.style.background = "#f4f6fa"; }, onMouseLeave: (e: React.MouseEvent<HTMLElement>) => { e.currentTarget.style.background = "#fff"; } };

  return (
    <>
    {/* 빠른메뉴가 안 보이는 PC 화면(821~1479)에서는 오른쪽 아래 작은 단추로 */}
    {inst.show && (
      <button type="button" className="gs-inst-pill" onClick={inst.install}
        style={{ position: "fixed", right: 20, bottom: 24, zIndex: 60, alignItems: "center", gap: 7, padding: "10px 16px", borderRadius: 999, border: `1px solid ${theme.primary}55`, background: "#fff", color: theme.primary, fontSize: 13.5, fontWeight: 800, cursor: "pointer", boxShadow: "0 6px 18px rgba(16,24,40,.16)", fontFamily: "inherit" }}>
        <InstallIcon size={17} />바탕화면에 추가
      </button>
    )}
    <style>{`.gs-inst-pill{display:none}@media(min-width:821px) and (max-width:1479px){.gs-inst-pill{display:inline-flex}}`}</style>
    {inst.guide && <InstallGuide kind={inst.guide} theme={theme} onClose={inst.closeGuide} />}
    <div className="gs-sqm" style={{ position: "fixed", top: 250, left: "50%", marginLeft: 610, width: 130, zIndex: 60, flexDirection: "column" }}>
      <style>{`.gs-sqm{display:none}@media(min-width:1480px){.gs-sqm{display:flex}}`}</style>
      <button type="button" onClick={() => setOpen(!open)}
        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: theme.primary, color: "#fff", border: "none", borderRadius: open ? "8px 8px 0 0" : 8, cursor: "pointer", fontSize: 13, fontWeight: 800, letterSpacing: "-0.3px", fontFamily: "inherit" }}>
        빠른메뉴
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .25s" }} aria-hidden><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      <div style={{ maxHeight: open ? 400 : 0, overflow: "hidden", transition: "max-height .3s ease", background: "#fff", border: open ? "1px solid #e0e0e0" : "1px solid transparent", borderTop: "none", borderRadius: "0 0 8px 8px", boxShadow: open ? "0 4px 15px rgba(0,0,0,.1)" : "none" }}>
        {rows.map((r) => (
          <a key={r.id} {...nav(r.id)} style={row} {...hover}>{ic(r.d)}{r.label}</a>
        ))}
        {phone && (
          <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} style={{ ...row, borderBottom: "none", flexDirection: "column", alignItems: "flex-start", gap: 4 }} {...hover}>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>{ic("M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z")}전화 상담</span>
            <span style={{ fontSize: 12.5, fontWeight: 800, color: theme.primary, letterSpacing: "-0.2px" }}>{phone}</span>
          </a>
        )}
      </div>
      <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} {...hover}
        style={{ marginTop: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "10px 0", cursor: "pointer", background: "#fff", border: "1px solid #e0e0e0", borderRadius: 8, boxShadow: "0 2px 8px rgba(0,0,0,.06)", fontSize: 12, fontWeight: 700, color: "#555", fontFamily: "inherit" }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="18 15 12 9 6 15" /></svg>
        TOP
      </button>
      {/* TOP 아래 동그라미 [바탕화면에 추가] (2026-12-02 사장님: "Top 아래 동그라미로") */}
      {inst.show && (
        <button type="button" onClick={inst.install} title="바탕화면에 추가" aria-label="바탕화면에 추가"
          style={{ alignSelf: "center", marginTop: 12, width: 64, height: 64, borderRadius: "50%", border: "none", background: theme.primary, color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, cursor: "pointer", boxShadow: "0 6px 16px rgba(16,24,40,.22)", fontSize: 11, fontWeight: 800, lineHeight: 1.15, fontFamily: "inherit", padding: 0 }}>
          <InstallIcon size={18} color="#fff" />
          바탕화면
        </button>
      )}
    </div>
    </>
  );
}
