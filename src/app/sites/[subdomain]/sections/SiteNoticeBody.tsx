"use client";

/**
 * 공실홈페이지 공지사항 — 목록·글 보기 (2026-12-15 사장님 회의)
 *  PC·모바일 같은 주소(/notice, /notice/번호), 화면 폭에 맞춰 모양만 바뀐다
 *  · PC: 번호 · 제목 · 날짜 줄 목록
 *  · 모바일: 제목 · 날짜 카드 (사진 있으면 작게)
 *  · 고정 글은 맨 위 [공지] 표시
 */

import React from "react";
import type { Theme } from "../theme";
import type { SiteNotice } from "@/app/actions/siteNotices";
import { useSitesBase } from "./SitePageShell";
import { useSiteOwner, portalOrigin } from "./siteOwner";

/** 공실뉴스 게시판 화면 주소 — 주인 단추가 여기로 보낸다 (홈페이지 주소에서는 바로 저장할 수 없어서) */
function manageUrl(q = ""): string {
  const mobile = typeof window !== "undefined" && window.innerWidth <= 820;
  const base = `${portalOrigin()}${mobile ? "/m/admin/notice" : "/realty_admin?menu=notice"}`;
  return q ? `${base}${base.includes("?") ? "&" : "?"}${q}` : base;
}
const ownerBtn = (primary: string, filled: boolean, danger = false): React.CSSProperties => ({
  display: "inline-block", padding: "8px 14px", borderRadius: 8, fontSize: 13.5, fontWeight: 800, textDecoration: "none", whiteSpace: "nowrap",
  ...(filled ? { background: primary, color: "#fff", border: `1px solid ${primary}` } : { border: `1px solid ${danger ? "#fecaca" : "#d1d5db"}`, color: danger ? "#dc2626" : "#374151", background: "#fff" }),
});

/** 홈페이지 주인에게만 — [글쓰기] (2026-12-15 사장님). 손님에게는 안 보인다 */
function OwnerWriteBar({ subdomain, theme }: { subdomain: string; theme: Theme }) {
  const isOwner = useSiteOwner(subdomain);
  if (!isOwner) return null;
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, marginBottom: 12 }}>
      <span style={{ fontSize: 12.5, color: "#9ca3af", marginRight: "auto" }}>글쓰기·수정·삭제는 주인에게만 보여요</span>
      <a href={manageUrl("write=1")} style={{ ...ownerBtn(theme.primary, true), padding: "10px 18px", fontSize: 14.5 }}>✎ 글쓰기</a>
    </div>
  );
}

/** 글 한 건의 [수정]·[삭제] — 주인에게만 */
function OwnerRowButtons({ subdomain, theme, no }: { subdomain: string; theme: Theme; no: number }) {
  const isOwner = useSiteOwner(subdomain);
  if (!isOwner) return null;
  return (
    <span style={{ display: "inline-flex", gap: 6, flexShrink: 0 }}>
      <a href={manageUrl(`edit=${no}`)} style={ownerBtn(theme.primary, false)}>수정</a>
      <a href={manageUrl(`del=${no}`)} style={ownerBtn(theme.primary, false, true)}>삭제</a>
    </span>
  );
}

const ymd = (s: string) => {
  const d = new Date(new Date(s).getTime() + 9 * 3600e3);
  return d.toISOString().slice(0, 10).replace(/-/g, ".");
};

const CSS = `
.gsn-list{list-style:none;margin:0;padding:0;border-top:2px solid var(--gsn-c)}
.gsn-row{display:flex;align-items:center;gap:14px;padding:16px 8px;border-bottom:1px solid #eef0f3;text-decoration:none;color:#111827}
.gsn-row:hover .gsn-t{text-decoration:underline}
.gsn-no{width:56px;flex-shrink:0;text-align:center;font-size:13.5px;color:#9ca3af}
.gsn-pin{display:inline-block;padding:3px 8px;border-radius:999px;background:var(--gsn-c);color:#fff;font-size:11.5px;font-weight:800}
.gsn-t{flex:1;min-width:0;font-size:16px;font-weight:700;line-height:1.45;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gsn-d{flex-shrink:0;font-size:13.5px;color:#9ca3af;width:96px;text-align:right}
.gsn-img{display:none}
@media(max-width:820px){
  .gsn-row{align-items:flex-start;gap:12px;padding:14px 4px}
  .gsn-no{display:none}
  .gsn-main{flex:1;min-width:0}
  .gsn-t{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:15.5px}
  .gsn-d{width:auto;text-align:left;margin-top:6px;font-size:12.5px}
  .gsn-img{display:block;width:72px;height:72px;border-radius:8px;object-fit:cover;flex-shrink:0;background:#f3f4f6}
  .gsn-pc{display:none}
}
@media(min-width:821px){.gsn-mo{display:none}.gsn-main{display:contents}}
`;

export function SiteNoticeList({ subdomain, theme, notices }: { subdomain: string; theme: Theme; notices: SiteNotice[] }) {
  const base = useSitesBase(subdomain);
  if (!notices.length) return <><OwnerWriteBar subdomain={subdomain} theme={theme} /><p style={{ textAlign: "center", color: "#9ca3af", padding: "60px 0", fontSize: 15 }}>아직 올라온 공지가 없습니다.</p></>;
  return (
    <div style={{ ["--gsn-c" as string]: theme.primary }}>
      <OwnerWriteBar subdomain={subdomain} theme={theme} />
      <style>{CSS}</style>
      <ul className="gsn-list">
        {notices.map((n) => (
          <li key={n.id} style={{ display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid #eef0f3" }}>
            <a className="gsn-row" style={{ flex: 1, minWidth: 0, borderBottom: "none" }} href={`${base}/notice/${n.notice_no}`}>
              <span className="gsn-no gsn-pc">{n.is_pinned ? <span className="gsn-pin">공지</span> : n.notice_no}</span>
              <span className="gsn-main">
                <span className="gsn-t">{n.is_pinned && <span className="gsn-pin gsn-mo" style={{ marginRight: 6, verticalAlign: 2 }}>공지</span>}{n.title}</span>
                <span className="gsn-d" style={{ display: "block" }}>{ymd(n.created_at)}</span>
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {n.image_url && <img className="gsn-img" src={n.image_url} alt="" />}
            </a>
            <OwnerRowButtons subdomain={subdomain} theme={theme} no={n.notice_no} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteNoticeView({ subdomain, theme, notice }: { subdomain: string; theme: Theme; notice: SiteNotice }) {
  const base = useSitesBase(subdomain);
  return (
    <article style={{ maxWidth: 820, margin: "0 auto" }}>
      <header style={{ borderTop: `2px solid ${theme.primary}`, borderBottom: "1px solid #eef0f3", padding: "20px 4px 16px" }}>
        {notice.is_pinned && <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: 999, background: theme.primary, color: "#fff", fontSize: 11.5, fontWeight: 800, marginBottom: 8 }}>공지</span>}
        <h1 style={{ margin: 0, fontSize: "clamp(19px, 4.6vw, 24px)", fontWeight: 800, color: "#111827", lineHeight: 1.4, wordBreak: "keep-all" }}>{notice.title}</h1>
        <div style={{ marginTop: 8, fontSize: 13, color: "#9ca3af" }}>{ymd(notice.created_at)} · 조회 {notice.view_count.toLocaleString("ko-KR")}</div>
      </header>
      <div style={{ padding: "24px 4px 32px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {notice.image_url && <img src={notice.image_url} alt="" style={{ display: "block", maxWidth: "100%", height: "auto", borderRadius: 10, margin: "0 auto 22px" }} />}
        {notice.content && <div style={{ fontSize: 16, lineHeight: 1.85, color: "#374151", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{notice.content}</div>}
      </div>
      <div style={{ borderTop: "1px solid #eef0f3", paddingTop: 18, textAlign: "center", display: "flex", justifyContent: "center", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <OwnerRowButtons subdomain={subdomain} theme={theme} no={notice.notice_no} />
        <a href={`${base}/notice`} style={{ display: "inline-block", padding: "12px 28px", border: `1px solid ${theme.primary}`, borderRadius: 10, color: theme.primary, fontWeight: 800, fontSize: 15, textDecoration: "none" }}>목록으로</a>
      </div>
    </article>
  );
}
