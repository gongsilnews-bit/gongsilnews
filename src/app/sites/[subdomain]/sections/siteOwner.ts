"use client";

import { useEffect, useState } from "react";

/**
 * 홈페이지 주인 보기 (2026-12-09 사장님) — PC 먼저
 *  주인이 공실뉴스에 로그인한 채 자기 홈페이지에 오면
 *   · 머리 줄 오른쪽 끝 [관리자페이지] → 공실뉴스 관리자
 *   · 매물을 누르면 공실뉴스 상세(공실열람 상세 그대로 — 등급 규칙대로 중개보수·등록자 연락처 등)
 *  손님 화면은 그대로. 상세 정보는 홈페이지가 받지 않고 공실뉴스 화면을 띄우기만 한다 — 손님 쪽으로 샐 데이터가 없다
 *  자기 도메인을 붙인 홈페이지는 로그인이 안 넘어와 늘 손님 화면
 */

let owner = false;
/** 주인 확인이 된 공실뉴스 주소 — www 로 로그인한 회원은 www (로그인 쿠키가 주소마다 따로라서) */
let confirmedOrigin = "";
let asked: Promise<boolean> | null = null;
const listeners = new Set<(v: boolean) => void>();

/** 공실뉴스 주소 — 로컬에서는 같은 서버 */
export function portalOrigin(): string {
  if (typeof window === "undefined") return "https://gongsilnews.com";
  if (confirmedOrigin) return confirmedOrigin;
  const h = window.location.hostname;
  if (h === "localhost") return window.location.origin;
  if (h.endsWith(".localhost")) return `${window.location.protocol}//localhost${window.location.port ? `:${window.location.port}` : ""}`;
  return "https://gongsilnews.com";
}

export function isSiteOwner(): boolean {
  return owner;
}

/** 공실뉴스 매물 상세 주소 */
export function portalDetailUrl(id: string | number): string {
  return `${portalOrigin()}/gongsil/detail/${id}`;
}

function ask(subdomain: string): Promise<boolean> {
  if (asked) return asked;
  const base = portalOrigin();
  // gongsilnews.com 과 www.gongsilnews.com 은 로그인이 따로 — 차례로 묻는다
  const origins = base === "https://gongsilnews.com" ? [base, "https://www.gongsilnews.com"] : [base];
  const one = (o: string) =>
    fetch(`${o}/api/site-owner?sub=${encodeURIComponent(subdomain)}`, { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => !!j?.owner)
      .catch(() => false);
  asked = (async () => {
    for (const o of origins) {
      if (await one(o)) { confirmedOrigin = o; owner = true; break; }
    }
    listeners.forEach((f) => f(owner));
    return owner;
  })();
  return asked;
}

/** 주인인지 — 한 페이지에서 한 번만 묻는다. 편집기 미리보기(preview)에서는 묻지 않는다 */
export function useSiteOwner(subdomain?: string, preview?: boolean): boolean {
  const [v, setV] = useState(owner);
  useEffect(() => {
    if (!subdomain || preview) return;
    listeners.add(setV);
    void ask(subdomain);
    return () => { listeners.delete(setV); };
  }, [subdomain, preview]);
  return v;
}
