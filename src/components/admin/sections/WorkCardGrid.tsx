"use client";

import React from "react";
import { BG, G, CardHoverStyle, CardTools, RefreshGlyph } from "./VacancyCardGrid";

/**
 * 뉴스·SNS발행 목록 카드 (2026-10-29 사장님: "디자인 다르게 하지 말고 복사해서 똑같이")
 * 공실관리 SNS홍보형 카드(VacancyCardGrid)와 같은 크기·여백·글자·채널 줄 — 뉴스칼럼·내 영상 홍보가 쓴다.
 * 맨 앞 주황 [+ 새로 만들기] · 카드 = 위쪽(머리 글자·제목·두 줄·오른쪽 사진) + 아래 채널 줄(써 둔 글은 반투명, 없으면 흐리게)
 */
type Theme = { cardBg: string; textPrimary: string; textSecondary: string; border: string; darkMode?: boolean };
export type WorkCard = {
  id: string;
  /** 머리 줄 — 빨간 딱지 · 날짜 */
  badge?: string;
  date?: string;
  title: string;
  /** 파란 굵은 줄 (가격 자리) */
  headline?: string;
  /** 회색 두 줄 */
  line1?: string;
  line2?: string;
  thumb?: string | null;
  /** 채널마다 써 둔 글 { article, blog, instagram, threads, facebook, youtube } — 없으면 채널 줄을 그리지 않는다 */
  done?: Record<string, boolean>;
  /** 채널마다 올린 게시물 주소 — 있으면 ✓, 글만 써 뒀으면 반투명 + ! (공실관리 카드와 같이, 내 영상 홍보 2026-10-29) */
  links?: Record<string, string>;
  current?: boolean;
};

/** 링크 안내 — 올린 주소를 못 잡을 때가 있으니 [링크체크]에서 직접 연결하라고 (2026-10-29 사장님: 뉴스·SNS발행 목록 네 메뉴 같이) */
export function LinkNotice({ darkMode }: { darkMode?: boolean }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 16, padding: "10px 14px", borderRadius: 10, fontSize: 13, lineHeight: 1.6,
      background: darkMode ? "#3b2f1a" : "#fff8e6", border: `1px solid ${darkMode ? "#7a5c1f" : "#f5d68a"}`, color: darkMode ? "#f5d68a" : "#7a5200" }}>
      <span style={{ flexShrink: 0, width: 16, height: 16, marginTop: 2, borderRadius: "50%", background: "#f59f00", color: "#fff", fontSize: 10, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>!</span>
      <span>
        올린 게시물 주소는 도우미가 자동으로 연결하지만, <b>채널에 따라 못 잡을 때가 있어요.</b> 올렸는데 아이콘에 <b>✓</b>가 없고 <b style={{ color: "#e8590c" }}>!</b>가 보이면,
        카드의 <b>[링크체크]</b>를 눌러 올린 글 주소를 <b>[붙여넣기]</b>로 직접 연결해 주세요.
      </span>
    </div>
  );
}

const CH_ALL: [string, string][] = [["article", "공실뉴스 기사"], ["blog", "네이버 블로그"], ["instagram", "인스타그램"], ["threads", "스레드"], ["facebook", "페이스북"], ["youtube", "유튜브"]];

export default function WorkCardGrid({ theme, cards, addLabel = "새로 만들기", onAdd, onOpen, empty, placeholder, variant = "vacancy", channels, onLinks, onMenu, favIds, onFav }: {
  /** 카드 위 [☆ ···] — 있으면 마우스를 올렸을 때 (공실·기사 카드와 같이, 2026-12-10 사장님: "공실뉴스 기사에도 이 표시가 있어야지") · ··· 는 onMenu */
  favIds?: string[];
  onFav?: (id: string) => void;
  theme: Theme;
  cards: WorkCard[] | null;
  /** 카드 오른쪽 클릭 메뉴 (2026-11-10 사장님: "자유 글쓰기 우측 클릭 메뉴가 안나와") */
  onMenu?: (id: string, x: number, y: number) => void;
  addLabel?: string;
  onAdd: () => void;
  /** tab — 채널 칸을 누르면 그 채널 (카드 위쪽은 "article") */
  onOpen: (id: string, tab: string) => void;
  empty?: string;
  /** 사진이 없을 때 */
  placeholder?: React.ReactNode;
  /** vacancy = 공실관리 카드 · article = 기사관리 SNS홍보형 카드 (사진 위 채널 아이콘, 아래 제목·날짜 — 2026-10-29 사장님: 뉴스칼럼) */
  variant?: "vacancy" | "article";
  /** 채널 줄 — 없으면 기사·블로그·인스타·스레드·페북·유튜브 */
  channels?: [string, string][];
  /** 있으면 채널 줄 끝에 [링크체크] (공실관리 카드와 같은 단추) */
  onLinks?: (id: string, x: number, y: number) => void;
}) {
  const CH = channels || CH_ALL;
  const { cardBg, textPrimary, textSecondary, border } = theme;
  const darkMode = Boolean(theme.darkMode);
  if (variant === "article") return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 18 }}>
        <button onClick={onAdd} title={addLabel} style={{ border: 0, background: "transparent", cursor: "pointer", padding: 0, textAlign: "left" }}>
          <div style={{ aspectRatio: "16 / 10", borderRadius: 12, border: `2px dashed ${darkMode ? "#2f5d62" : "#a5d8dd"}`, background: darkMode ? "#1f2b2d" : "#f0fafb",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <span style={{ width: 46, height: 46, borderRadius: "50%", background: "#0b7285", color: "#fff", fontSize: 28, lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(11,114,133,0.3)" }}>+</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: darkMode ? "#99e9f2" : "#0b7285" }}>{addLabel}</span>
          </div>
        </button>
        {cards === null && <div style={{ padding: 20, fontSize: 13, color: textSecondary }}>불러오는 중…</div>}
        {cards && !cards.length && empty && <div style={{ padding: 20, fontSize: 13.5, color: textSecondary }}>{empty}</div>}
        {(cards || []).map((c) => (
          <div key={c.id} className="gs-work-card" style={{ position: "relative", minWidth: 0 }} onContextMenu={onMenu ? (e) => { e.preventDefault(); onMenu(c.id, e.clientX, e.clientY); } : undefined}>
            <button onClick={() => onOpen(c.id, "article")} style={{ width: "100%", textAlign: "left", border: 0, background: "transparent", cursor: "pointer", padding: 0 }}>
              <div style={{ position: "relative", aspectRatio: "16 / 10", borderRadius: 12, background: darkMode ? "#2c2d31" : "#f1f3f5", border: `${c.current ? 2 : 1}px solid ${c.current ? (darkMode ? "#5b8def" : "#1a3a6b") : border}`, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {c.thumb ? <img src={c.thumb} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : placeholder}
                {c.done && (
                  <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "18px 6px 6px", display: "flex", gap: 3, alignItems: "center", background: "linear-gradient(transparent, rgba(0,0,0,0.55))" }}>
                    {CH.map(([k, label]) => {
                      const wrote = Boolean(c.done![k]);
                      // links 가 있으면 올린 주소가 연결된 채널만 ✓, 글만 써 뒀으면 반투명 + ! (공실관리 카드와 같이, 2026-11-06) — 공실뉴스 기사 칸은 써 둔 글 = ✓
                      const useLinks = Boolean(c.links) && k !== "article";
                      const linked = useLinks ? Boolean(c.links![k]) : wrote;
                      const draft = useLinks && wrote && !linked;
                      return (
                        <span key={k} role="button" title={`${label} · ${useLinks ? (linked ? "올린 게시물 보기" : draft ? "써 뒀어요 — 올렸다면 [링크체크]에서 주소를 넣어 주세요" : "이 글로 쓰기") : wrote ? "써 둔 글 열기" : "이 칼럼으로 글 쓰기"}`} onClick={(e) => { e.stopPropagation(); onOpen(c.id, k); }}
                          style={{ position: "relative", width: 24, height: 24, borderRadius: 7, background: BG[k], display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.3)", filter: linked || draft ? "none" : "grayscale(1)", opacity: linked ? 1 : draft ? 0.55 : 0.6 }}>
                          {G[k]}
                          {linked && <span style={{ position: "absolute", right: -4, bottom: -4, width: 14, height: 14, borderRadius: "50%", background: "#2f9e44", border: "2px solid #fff", color: "#fff", fontSize: 8, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>✓</span>}
                          {draft && <span style={{ position: "absolute", right: -4, top: -4, width: 13, height: 13, borderRadius: "50%", background: "#f59f00", border: "2px solid #fff", color: "#fff", fontSize: 8, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>!</span>}
                        </span>
                      );
                    })}
                  </span>
                )}
                {c.badge && <span style={{ position: "absolute", left: 8, top: 8, fontSize: 11, fontWeight: 800, padding: "2px 7px", borderRadius: 6, background: "#1971c2", color: "#fff" }}>{c.badge}</span>}
                {c.current && <span style={{ position: "absolute", right: 8, top: 8, fontSize: 11, fontWeight: 800, padding: "2px 7px", borderRadius: 6, background: "#1a3a6b", color: "#fff" }}>지금 작업</span>}
              </div>
              <div style={{ marginTop: 8, fontSize: 14, fontWeight: 700, color: textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title}</div>
            </button>
            <div style={{ marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: textSecondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{[c.line1, c.date].filter(Boolean).join(" · ")}</span>
              {onLinks && c.done && (
                <button onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onLinks(c.id, r.left, r.bottom + 6); }} title="채널별 링크 보기·복사·수정"
                  style={{ flexShrink: 0, height: 24, padding: "0 8px", borderRadius: 8, border: 0, background: darkMode ? "#3a3b40" : "#e9ecef", color: textSecondary, fontSize: 11.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 4 }}>
                  <RefreshGlyph size={11} />링크체크
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <CardHoverStyle darkMode={darkMode} />
    </div>
  );
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, 320px)", gap: 18 }}>
        <button onClick={onAdd} title={addLabel}
          style={{ minHeight: 230, borderRadius: 14, border: `2px dashed ${darkMode ? "#5c4033" : "#f3c9a8"}`, background: darkMode ? "#2b2320" : "#fff8f1", cursor: "pointer",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <span style={{ width: 60, height: 60, borderRadius: "50%", background: "#e8590c", color: "#fff", fontSize: 34, fontWeight: 400, lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(232,89,12,0.3)" }}>+</span>
          <span style={{ fontSize: 16, fontWeight: 800, color: darkMode ? "#ffd8a8" : "#5c3b2e" }}>{addLabel}</span>
        </button>
        {cards === null && <div style={{ padding: 20, fontSize: 13, color: textSecondary }}>불러오는 중…</div>}
        {cards && !cards.length && empty && <div style={{ padding: 20, fontSize: 13.5, color: textSecondary }}>{empty}</div>}
        {(cards || []).map((c) => {
          const n = c.done ? CH.filter(([k]) => c.done![k]).length : 0;
          return (
            <div key={c.id} className="gs-vac-card" onContextMenu={onMenu ? (e) => { e.preventDefault(); onMenu(c.id, e.clientX, e.clientY); } : undefined}
              style={{ position: "relative", background: cardBg, border: `${c.current ? 2 : 1}px solid ${c.current ? (darkMode ? "#5b8def" : "#1a3a6b") : border}`, borderRadius: 14, overflow: "hidden", padding: "16px 16px 14px" }}>
              {(onFav || onMenu) && (
                <CardTools style={{ top: 22, right: 22 }} fav={Boolean(favIds?.includes(c.id))} onFav={() => onFav?.(c.id)}
                  onMore={onMenu ? (e) => { const r = e.currentTarget.getBoundingClientRect(); onMenu(c.id, r.left, r.bottom + 6); } : undefined} />
              )}
              <div role="button" onClick={() => onOpen(c.id, "article")} style={{ display: "flex", gap: 10, cursor: "pointer" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                    {c.badge && <span style={{ fontSize: 11, color: "#fa5252", border: "1px solid #fa5252", padding: "1px 5px", borderRadius: 4, fontWeight: 700, whiteSpace: "nowrap" }}>{c.badge}</span>}
                    {c.date && <span style={{ fontSize: 12, color: "#aaa" }}>{c.date}</span>}
                    {c.current && <span style={{ fontSize: 11, fontWeight: 800, padding: "1px 6px", borderRadius: 4, background: "#1a3a6b", color: "#fff", whiteSpace: "nowrap" }}>지금 작업</span>}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: textPrimary, marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", lineHeight: 1.4 }}>{c.title}</div>
                  {c.headline && <div style={{ fontSize: 16, fontWeight: 800, color: "#1a73e8", marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.headline}</div>}
                  {c.line1 && <div style={{ fontSize: 13, color: darkMode ? "#adb5bd" : "#555", marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.line1}</div>}
                  {c.line2 && <div style={{ fontSize: 12, color: darkMode ? "#868e96" : "#666", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.line2}</div>}
                </div>
                <div style={{ flexShrink: 0, width: 110, height: 110, borderRadius: 6, overflow: "hidden", background: darkMode ? "#2c2d31" : "#f1f3f5", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {c.thumb ? <img src={c.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : placeholder}
                </div>
              </div>
              {c.done && (
                <div style={{ marginTop: 12, borderTop: `1px solid ${border}` }}>
                  <div style={{ marginTop: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: textSecondary, whiteSpace: "nowrap" }}>
                        작성 <b style={{ color: n ? "#2f9e44" : textSecondary, fontSize: 13 }}>{n}</b> / {CH.length}
                      </span>
                      <span style={{ flex: 1, height: 4, borderRadius: 4, background: darkMode ? "#333" : "#eef0f2", overflow: "hidden" }}>
                        <span style={{ display: "block", height: "100%", width: `${(n / CH.length) * 100}%`, background: "#2f9e44", borderRadius: 4 }} />
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 4 }}>
                      {CH.map(([k, label]) => {
                        const wrote = Boolean(c.done![k]);
                        const linked = c.links ? Boolean(c.links[k]) : wrote; // links 가 없으면 예전처럼 써 둔 글 = ✓
                        const draft = Boolean(c.links) && wrote && !linked;
                        return (
                          <button key={k} onClick={() => onOpen(c.id, k)}
                            title={`${label} · ${c.links ? (linked ? "올린 게시물 보기" : draft ? "채워 뒀어요 — 올렸다면 [링크체크]에서 주소를 넣어 주세요" : "올리기") : wrote ? "써 둔 글 열기" : "만들기"}`}
                            style={{ position: "relative", width: 32, height: 32, padding: 0, border: 0, borderRadius: 10, cursor: "pointer", background: BG[k],
                              display: "flex", alignItems: "center", justifyContent: "center", filter: linked || draft ? "none" : "grayscale(1)", opacity: linked ? 1 : draft ? 0.5 : 0.25, transition: "opacity .15s" }}>
                            {G[k]}
                            {linked && <span style={{ position: "absolute", right: -4, bottom: -4, width: 15, height: 15, borderRadius: "50%", background: "#2f9e44", border: `2px solid ${darkMode ? "#25262b" : "#fff"}`, color: "#fff", fontSize: 9, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>✓</span>}
                            {draft && <span style={{ position: "absolute", right: -4, top: -4, width: 14, height: 14, borderRadius: "50%", background: "#f59f00", border: `2px solid ${darkMode ? "#25262b" : "#fff"}`, color: "#fff", fontSize: 9, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>!</span>}
                          </button>
                        );
                      })}
                      {onLinks && (
                        <button onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onLinks(c.id, r.left, r.bottom + 6); }} title="채널별 링크 보기·복사·수정 · 지운 글 확인"
                          style={{ marginLeft: "auto", height: 32, padding: "0 10px", borderRadius: 10, border: 0, background: darkMode ? "#3a3b40" : "#e9ecef", color: textSecondary, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 4 }}>
                          <RefreshGlyph />링크체크
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <CardHoverStyle darkMode={darkMode} />
    </div>
  );
}
