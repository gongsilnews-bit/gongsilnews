"use client";

import React, { useEffect, useState } from "react";
import { myNotices, type SiteNotice } from "@/app/actions/siteNotices";
import type { EditorSkin } from "./HeroSlidesEditor";

/**
 * 홈페이지 편집기 [공지사항] 칸 — 짧게 (2026-12-15 사장님: 여기서 쓰기는 불편)
 *  최근 공지 3개 + [글쓰기] · [공지사항 관리 열기] → 넓은 게시판 화면(NoticeBoard)
 *  PC: /realty_admin?menu=notice · 폰: /m/admin/notice
 */
export default function NoticesEditor({ skin, ownerId, manageHref }: {
  skin: EditorSkin;
  ownerId: string;
  /** 넓은 게시판 화면 주소 */
  manageHref: string;
}) {
  const { border, text, sub } = skin;
  const [list, setList] = useState<SiteNotice[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    void myNotices(ownerId).then((r) => {
      if (r.success) setList(r.data || []); else { setList([]); setErr(r.error || ""); }
    });
  }, [ownerId]);

  const btn: React.CSSProperties = { padding: "9px 14px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 13, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap", display: "inline-block" };
  const green: React.CSSProperties = { ...btn, border: "none", background: "#059669", color: "#fff", fontWeight: 800 };
  const date = (s: string) => new Date(new Date(s).getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ".");
  const sep = manageHref.includes("?") ? "&" : "?";

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        공지는 넓은 게시판 화면에서 쓰고 고칩니다. 글이 하나라도 있으면 홈페이지 메뉴에 [공지사항]이 저절로 생깁니다.
      </p>
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <a href={`${manageHref}${sep}write=1`} style={green}>✎ 글쓰기</a>
        <a href={manageHref} style={btn}>공지사항 관리 열기 →</a>
      </div>
      {err && <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#dc2626", fontWeight: 700 }}>{err}</p>}
      {list === null ? <p style={{ fontSize: 13, color: sub }}>불러오는 중…</p> : !list.length ? (
        <p style={{ fontSize: 13, color: sub, padding: "14px 0", textAlign: "center", border: `1px dashed ${border}`, borderRadius: 8, margin: 0 }}>아직 공지가 없습니다.</p>
      ) : (
        <div>
          <div style={{ fontSize: 12, color: sub, fontWeight: 700, marginBottom: 4 }}>최근 공지 (전체 {list.length}건)</div>
          {list.slice(0, 3).map((n) => (
            <div key={n.id} style={{ padding: "9px 0", borderBottom: `1px solid ${border}` }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {n.is_pinned && <span style={{ color: "#059669", fontWeight: 800, marginRight: 4 }}>[공지]</span>}{n.title}
              </div>
              <div style={{ fontSize: 11.5, color: sub, marginTop: 2 }}>{date(n.created_at)} · 조회 {n.view_count}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
