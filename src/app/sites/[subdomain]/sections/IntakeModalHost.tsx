"use client";

/**
 * PC 물건 접수 창 (2026-12-06 사장님: "페이지 이동이 아니라 상단에 팝업같이")
 *
 *  - PC(폭 821 이상)에서 물건 접수로 가는 링크(…/intake, #intake)를 누르면 페이지를 옮기지 않고 이 창을 띄운다.
 *    머리줄 [+ 물건 접수] · 위 메뉴 [물건 접수] · 오른쪽 빠른메뉴 · 바닥줄 바로가기 모두 같은 링크라 한곳에서 가로챈다.
 *  - 매물 상세의 [상담 신청하기]는 "gs-intake-open" 으로 부른다 — 문의 내용에 "매물번호 N 문의" 를 미리 넣는다.
 *  - 휴대폰은 지금처럼 접수 페이지로 간다 (키보드가 칸을 가리고 닫기 불편).
 *  - 접수 칸은 접수 페이지와 같은 IntakeFormSection (modal 모양) — 새로 만든 칸 없음.
 */

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Theme } from "../theme";
import IntakeFormSection from "./IntakeFormSection";

export const INTAKE_OPEN_EVENT = "gs-intake-open";

/** 매물 상세 등에서 부른다. 창이 없으면(휴대폰·창 없는 페이지) false — 그때는 페이지로 보내면 된다 */
export function openIntakeModal(notes?: string): boolean {
  if (typeof window === "undefined" || window.innerWidth < 821) return false;
  if (!(window as unknown as { __gsIntakeHost?: boolean }).__gsIntakeHost) return false;
  window.dispatchEvent(new CustomEvent(INTAKE_OPEN_EVENT, { detail: { notes: notes || "" } }));
  return true;
}

const isIntakeLink = (a: HTMLAnchorElement) => {
  const href = a.getAttribute("href") || "";
  if (!href || a.target === "_blank" || a.hasAttribute("download")) return false;
  // 머리줄 메뉴 [물건 접수]는 접수 페이지로 간다 — 창은 [+ 물건 접수] 단추·빠른메뉴·매물 상담에서만 (2026-12-06 사장님)
  if (a.hasAttribute("data-gs-page-link")) return false;
  if (href === "#intake") return true;
  try {
    const u = new URL(href, window.location.href);
    return u.origin === window.location.origin && /\/intake\/?$/.test(u.pathname) && !u.search;
  } catch {
    return false;
  }
};

export default function IntakeModalHost(p: { subdomain: string; theme: Theme; cfg: any; phone?: string; allowPhoto?: boolean }) {
  const [open, setOpen] = useState<{ notes: string; n: number } | null>(null);

  useEffect(() => {
    const w = window as unknown as { __gsIntakeHost?: boolean };
    w.__gsIntakeHost = true;
    const onOpen = (e: Event) => setOpen({ notes: String((e as CustomEvent).detail?.notes || ""), n: Date.now() });
    // 접수로 가는 링크는 PC 에서 창으로 — React 가 받기 전에(문서 capture 단계) 가로챈다
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (window.innerWidth < 821) return;
      const a = (e.target as Element | null)?.closest?.("a") as HTMLAnchorElement | null;
      if (!a || !isIntakeLink(a)) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen({ notes: "", n: Date.now() });
    };
    window.addEventListener(INTAKE_OPEN_EVENT, onOpen);
    document.addEventListener("click", onClick, true);
    return () => {
      w.__gsIntakeHost = false;
      window.removeEventListener(INTAKE_OPEN_EVENT, onOpen);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  // 열려 있는 동안 뒤 화면은 스크롤하지 않고, Esc 로 닫는다
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="물건 접수"
      onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(null); }}
      style={{ position: "fixed", inset: 0, zIndex: 10050, background: "rgba(15,23,42,.6)", overflowY: "auto", overscrollBehavior: "contain", padding: "48px 16px" }}>
      <div style={{ position: "relative", maxWidth: 620, margin: "0 auto", background: "#fff", borderRadius: 10, boxShadow: "0 24px 60px rgba(15,23,42,.3)", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", padding: "16px 20px", borderBottom: "1px solid #eef0f3" }}>
          <span style={{ fontSize: 18, fontWeight: 900, color: "#111827" }}>{String(p.cfg?.intake_title || "").trim() || "물건 접수"}</span>
          <span style={{ flex: 1 }} />
          <button type="button" onClick={() => setOpen(null)} aria-label="닫기"
            style={{ width: 36, height: 36, borderRadius: "50%", border: 0, background: p.theme.primary, color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div style={{ padding: "8px 0 20px" }}>
          {/* 열 때마다 새 칸 (key) — 지난 접수의 "접수되었습니다"가 남지 않게 */}
          <IntakeFormSection key={open.n} modal subdomain={p.subdomain} theme={p.theme} cfg={p.cfg} phone={p.phone} allowPhoto={p.allowPhoto} initialNotes={open.notes} />
        </div>
      </div>
    </div>,
    document.body
  );
}
