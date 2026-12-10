"use client";

/**
 * 블럭지도검색 매물 넓은 상세 팝업 (2026-12-06 사장님: "공실홈페이지 추천매물 보여지는 스타일로")
 *  홈페이지 팝업(WideDetailModal)과 같은 모양 — 색은 공실뉴스 남색, 부동산 칸은 그 매물을 올린 부동산
 *  바깥 누르기 · Esc · ✕ 로 닫힘. 같은 동 다른 매물을 누르면 팝업 안에서 바뀐다
 */

import React, { useEffect, useRef, useState } from "react";
import WideDetail from "@/app/sites/[subdomain]/gongsil/view/[id]/WideDetail";
import type { Theme } from "@/app/sites/[subdomain]/theme";
import { loadNewsWideDetail, type NewsWideProps } from "./loadNewsWideDetail";

const NAVY_THEME = { primary: "#2845B3" } as unknown as Theme;

const cache = new Map<string, { at: number; p: Promise<NewsWideProps | null> }>();
function fetchWide(id: string) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 60_000) return hit.p;
  const p = loadNewsWideDetail(id).catch(() => { cache.delete(id); return null; });
  cache.set(id, { at: Date.now(), p });
  return p;
}

export default function NewsWideModal({ id: firstId, onClose }: { id: string; onClose: () => void }) {
  const [id, setId] = useState(firstId);
  useEffect(() => setId(firstId), [firstId]);
  const [data, setData] = useState<{ id: string; d: NewsWideProps | null } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetchWide(id).then((d) => { if (alive) setData({ id, d }); });
    wrapRef.current?.scrollTo({ top: 0 });
    return () => { alive = false; };
  }, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const ready = data && data.id === id;
  return (
    <div ref={wrapRef} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(15,23,42,.6)", overflowY: "auto", overscrollBehavior: "contain" }}>
      <style>{`@keyframes gsNwIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}`}</style>
      <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ padding: "32px 24px 48px" }}>
        <div style={{ width: "min(1240px, 100%)", margin: "0 auto", borderRadius: 10, background: "#fff", boxShadow: "0 24px 60px rgba(0,0,0,.35)", animation: "gsNwIn .18s ease", minHeight: 400, overflow: "hidden" }}>
          {!ready ? (
            <div style={{ height: 520, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 15 }}>매물 정보를 불러오는 중…</div>
          ) : data.d ? (
            <WideDetail theme={NAVY_THEME} {...data.d} onClose={onClose} onOpen={setId} onPrint={() => window.print()} />
          ) : (
            <div style={{ height: 360, display: "flex", flexDirection: "column", gap: 16, alignItems: "center", justifyContent: "center", color: "#475569", fontSize: 16 }}>
              이미 거래가 끝났거나 볼 수 없는 매물입니다.
              <button type="button" onClick={onClose} style={{ padding: "10px 24px", borderRadius: 999, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 700 }}>닫기</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
