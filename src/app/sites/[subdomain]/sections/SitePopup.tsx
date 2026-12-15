"use client";

/**
 * 홈페이지 첫 화면 팝업 (2026-12-15 사장님 회의)
 *  · 공실뉴스부동산(유료)만 — SiteClient 가 pro 일 때만 그린다
 *  · 하나만 · PC·모바일 같은 모양(가운데 창, 휴대폰은 폭에 맞춰 줄어듦)
 *  · [오늘 하루 보지 않기] — 그 이미지 기준으로 기억 (이미지를 바꾸면 다시 뜬다)
 *  · 기간은 한국 날짜로 본다
 */

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { SitePopupCfg } from "@/components/admin/homepage/PopupEditor";

const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

export function popupLive(p: SitePopupCfg | null | undefined): boolean {
  if (!p || !p.on || !p.image) return false;
  const t = kstToday();
  if (p.start && p.start > t) return false;
  if (p.end && p.end < t) return false;
  return true;
}

export default function SitePopup({ cfg, subdomain, hrefFor, phone, accent }: {
  cfg: SitePopupCfg;
  subdomain: string;
  hrefFor: (path: string) => string;
  phone?: string;
  accent: string;
}) {
  const key = `gs-site-popup:${subdomain}:${cfg.image}`;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!popupLive(cfg)) return;
    let hidden = false;
    try { hidden = localStorage.getItem(key) === kstToday(); } catch { /* 사생활 보호 모드 */ }
    if (!hidden) setOpen(true);
  }, [cfg, key]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const hideToday = () => {
    try { localStorage.setItem(key, kstToday()); } catch { /* 사생활 보호 모드 */ }
    setOpen(false);
  };

  // 누르면 갈 곳
  const tel = String(phone || "").replace(/[^0-9+]/g, "");
  let href = "";
  let external = false;
  if (cfg.link === "intake") href = hrefFor("/intake");
  else if (cfg.link === "call" && tel) href = `tel:${tel}`;
  else if (cfg.link === "vacancy" && cfg.vacancy_id) href = hrefFor(`/gongsil/detail/${cfg.vacancy_id}`);
  else if (cfg.link === "notice") href = hrefFor("/notice");
  else if (cfg.link === "url" && cfg.url) { href = /^https?:\/\//i.test(cfg.url) ? cfg.url : `https://${cfg.url}`; external = true; }

  const onImgClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (cfg.link === "vacancy" && cfg.vacancy_id && window.innerWidth < 821) {
      e.preventDefault();
      window.location.assign(hrefFor(`/m/gongsil/detail/${cfg.vacancy_id}`));
    }
    // 물건 접수는 PC 에서 IntakeModalHost 가 창으로 가로챈다 — 팝업은 닫아 둔다
    setOpen(false);
  };

  /* eslint-disable @next/next/no-img-element */
  const img = <img src={cfg.image} alt="" style={{ display: "block", width: "100%", height: "auto", maxHeight: "calc(100dvh - 140px)", objectFit: "contain", background: "#f3f4f6" }} />;

  return createPortal(
    <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: 420, maxWidth: "100%", background: "#fff", borderRadius: 12, overflow: "hidden", boxShadow: "0 20px 50px rgba(0,0,0,.35)" }}>
        {href
          ? <a href={href} onClick={onImgClick} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} style={{ display: "block" }}>{img}</a>
          : img}
        <div style={{ display: "flex", borderTop: "1px solid #eef0f3" }}>
          <button type="button" onClick={hideToday}
            style={{ flex: 1, height: 48, border: "none", background: "#fff", color: "#6b7280", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
            오늘 하루 보지 않기
          </button>
          <span style={{ width: 1, background: "#eef0f3" }} />
          <button type="button" onClick={() => setOpen(false)}
            style={{ flex: 1, height: 48, border: "none", background: "#fff", color: accent, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
            닫기
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
