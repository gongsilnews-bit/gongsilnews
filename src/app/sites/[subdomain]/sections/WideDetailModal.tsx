"use client";

/**
 * 매물 넓은 상세 팝업 — PC (2026-12-01 사장님: villa.bugisa.com 처럼 "넓게, 스크롤은 우측에서")
 *  뒤는 어둡게, 가운데 넓은 상자. 스크롤은 바깥 막이 해서 화면 오른쪽 끝 하나 — 상자 안 오른쪽 칸은 따라 내려온다
 *  바깥 누르기 · Esc · ✕ 로 닫힘. 같은 동네 다른 매물을 누르면 팝업 안에서 바뀐다
 *  값은 서버 loadWideDetail (내 매물·공실네트워크 매물만, 주소 공개 설정 지킴)
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import WideDetail from "../gongsil/view/[id]/WideDetail";
import { loadWideDetail, type WideProps } from "../gongsil/view/[id]/loadWideDetail";
import { isSiteOwner, portalDetailUrl } from "./siteOwner";
import { openDetailModal } from "./detailModal";
import type { Theme } from "../theme";

/**
 * 미리 받아 두기 (2026-12-02 사장님: "뜨는 속도가 너무 늦어")
 *  카드에 마우스를 올리면 받기 시작하고, 누를 때는 받아 둔 것을 바로 쓴다. 한 번 받은 매물은 1분 동안 다시 묻지 않는다
 */
const cache = new Map<string, { at: number; p: Promise<WideProps | null> }>();
function fetchWide(subdomain: string, id: string): Promise<WideProps | null> {
  const key = `${subdomain}/${id}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.p;
  const p = loadWideDetail(subdomain, id).catch(() => { cache.delete(key); return null; });
  cache.set(key, { at: Date.now(), p });
  return p;
}
export function prefetchWideDetail(subdomain: string, id: string) {
  if (typeof window === "undefined") return;
  void fetchWide(subdomain, id).then((d) => {
    // 큰 사진 첫 장도 미리
    const u = d?.vacancy?.photos?.[0];
    if (u) { const im = new Image(); im.src = u; }
  });
}

function WideModal({ subdomain, id: firstId, onDone, theme }: { subdomain: string; id: string; onDone: () => void; theme?: Theme }) {
  const [id, setId] = useState(firstId);
  const [data, setData] = useState<{ id: string; d: WideProps | null } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetchWide(subdomain, id).then((d) => { if (alive) setData({ id, d }); });
    wrapRef.current?.scrollTo({ top: 0 });
    return () => { alive = false; };
  }, [subdomain, id]);

  const close = useCallback(() => onDone(), [onDone]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [close]);

  const ready = data && data.id === id;
  return (
    <div ref={wrapRef} onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(15,23,42,.6)", overflowY: "auto", overscrollBehavior: "contain" }}>
      <style>{`@keyframes gsWdIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}`}</style>
      <div onClick={(e) => { if (e.target === e.currentTarget) close(); }} style={{ padding: "32px 24px 48px" }}>
        <div style={{ width: "min(1240px, 100%)", margin: "0 auto", borderRadius: 10, background: "#fff", boxShadow: "0 24px 60px rgba(0,0,0,.35)", animation: "gsWdIn .18s ease", minHeight: 400 }}>
          {!ready ? (
            <div style={{ height: 520, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 15 }}>매물 정보를 불러오는 중…</div>
          ) : data.d ? (
            <WideDetail subdomain={subdomain} {...data.d} theme={theme || data.d.theme} onClose={close} onOpen={setId} />
          ) : (
            <div style={{ height: 360, display: "flex", flexDirection: "column", gap: 16, alignItems: "center", justifyContent: "center", color: "#475569", fontSize: 16 }}>
              이미 거래가 끝났거나 볼 수 없는 매물입니다.
              <button type="button" onClick={close} style={{ padding: "10px 24px", borderRadius: 999, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 700 }}>닫기</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

let current: { root: Root; el: HTMLDivElement } | null = null;

/** PC 에서 매물을 넓은 팝업으로 연다 */
/** theme — 지금 화면의 테마색 (편집기 미리보기에서 저장 전에 고른 색까지 상세 창에 맞춘다, 2026-12-14) */
export function openWideDetail(subdomain: string, id: string, theme?: Theme) {
  if (typeof document === "undefined") return;
  // 홈페이지 주인(공실뉴스 로그인)이면 공실뉴스 상세를 — 등급 규칙대로 중개보수·등록자 연락처까지 (2026-12-09 사장님)
  if (isSiteOwner()) { openDetailModal(portalDetailUrl(id)); return; }
  if (current) { current.root.unmount(); current.el.remove(); current = null; }
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  const done = () => { root.unmount(); el.remove(); if (current?.el === el) current = null; };
  current = { root, el };
  root.render(<WideModal subdomain={subdomain} id={id} onDone={done} theme={theme} />);
}
