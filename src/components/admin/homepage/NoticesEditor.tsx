"use client";

import React, { useCallback, useEffect, useState } from "react";
import { myNotices, saveNotice, deleteNotice, type SiteNotice } from "@/app/actions/siteNotices";
import type { EditorSkin } from "./HeroSlidesEditor";

/**
 * 홈페이지 편집기 [공지사항] (2026-12-15 사장님 회의)
 *  · 공실뉴스부동산(유료)만 — 편집기가 pro 일 때만 이 칸을 그린다 (서버도 다시 확인)
 *  · 글 목록 · [새 글] · 고치기 · 지우기 · 맨 위 고정 · 사진 1장(webp)
 *  · 글은 바로 저장된다 (홈페이지 [저장] 단추와 따로)
 *  PC 편집기·폰 편집기가 같이 쓴다
 */
type Form = { id?: string; title: string; content: string; image_url: string; is_pinned: boolean };
const EMPTY: Form = { title: "", content: "", image_url: "", is_pinned: false };

export default function NoticesEditor({ skin, ownerId, uploadImage, liveUrl }: {
  skin: EditorSkin;
  ownerId: string;
  uploadImage: (file: File, folder: string) => Promise<string | null>;
  /** 홈페이지 주소 — [홈페이지에서 보기] */
  liveUrl?: string;
}) {
  const { field, border, text, sub, dark } = skin;
  const [list, setList] = useState<SiteNotice[] | null>(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const r = await myNotices(ownerId);
    if (r.success) { setList(r.data || []); setErr(""); } else { setList([]); setErr(r.error || "불러오지 못했습니다."); }
  }, [ownerId]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!form) return;
    if (!form.title.trim()) { setErr("제목을 넣어 주세요."); return; }
    setBusy(true);
    const r = await saveNotice(ownerId, form);
    setBusy(false);
    if (!r.success) { setErr(r.error || "저장하지 못했습니다."); return; }
    setForm(null);
    await load();
  };
  const remove = async (n: SiteNotice) => {
    if (!window.confirm(`"${n.title}" 공지를 지울까요?`)) return;
    const r = await deleteNotice(ownerId, n.id);
    if (!r.success) { setErr(r.error || "지우지 못했습니다."); return; }
    await load();
  };
  const putFile = async (f: File) => {
    setUploading(true);
    try { const url = await uploadImage(f, "notice"); if (url && form) setForm({ ...form, image_url: url }); } finally { setUploading(false); }
  };

  const btn: React.CSSProperties = { padding: "7px 11px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };
  const green: React.CSSProperties = { ...btn, border: "none", background: "#059669", color: "#fff", padding: "9px 16px", fontSize: 13.5, fontWeight: 800 };
  const date = (s: string) => new Date(new Date(s).getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ".");

  // 글쓰기·고치기
  if (form) return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 800, color: text, marginBottom: 10 }}>{form.id ? "공지 고치기" : "새 공지"}</div>
      <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="제목" maxLength={120} style={field} />
      <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="내용 (줄바꿈 그대로 보입니다)" rows={9}
        style={{ ...field, marginTop: 8, resize: "vertical", lineHeight: 1.6, fontFamily: "inherit" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
        <div style={{ width: 72, height: 72, flexShrink: 0, borderRadius: 8, overflow: "hidden", background: dark ? "#1f2937" : "#f3f4f6", border: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {form.image_url ? <img src={form.image_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 11, color: sub }}>사진</span>}
        </div>
        {uploading ? <span style={{ fontSize: 12.5, color: sub, fontWeight: 700 }}>올리는 중…</span> : (
          <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <label style={btn}>{form.image_url ? "사진 바꾸기" : "사진 넣기"}<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putFile(f); }} /></label>
            {form.image_url && <button type="button" style={{ ...btn, color: "#ef4444" }} onClick={() => setForm({ ...form, image_url: "" })}>빼기</button>}
          </span>
        )}
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, fontSize: 13.5, color: text, fontWeight: 700, cursor: "pointer" }}>
        <input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })} />
        맨 위에 고정 <span style={{ fontWeight: 500, color: sub, fontSize: 12 }}>(목록 맨 위에 [공지] 표시)</span>
      </label>
      {err && <p style={{ margin: "10px 0 0", fontSize: 12.5, color: "#dc2626", fontWeight: 700 }}>{err}</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <button type="button" style={{ ...green, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={save}>{busy ? "저장 중…" : form.id ? "고친 내용 저장" : "올리기"}</button>
        <button type="button" style={btn} onClick={() => { setForm(null); setErr(""); }}>취소</button>
      </div>
    </div>
  );

  // 목록
  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        홈페이지 메뉴 [공지사항]에 보이는 글입니다. 손님은 읽기만 합니다. 글이 하나라도 있으면 메뉴가 저절로 생기고, 올리기를 누르면 바로 반영됩니다.
      </p>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
        <button type="button" style={green} onClick={() => { setErr(""); setForm({ ...EMPTY }); }}>+ 새 공지</button>
        {liveUrl && !!list?.length && <a href={`${liveUrl}/notice`} target="_blank" rel="noopener noreferrer" style={{ ...btn, textDecoration: "none" }}>홈페이지에서 보기</a>}
      </div>
      {err && <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#dc2626", fontWeight: 700 }}>{err}</p>}
      {list === null ? <p style={{ fontSize: 13, color: sub }}>불러오는 중…</p> : !list.length ? (
        <p style={{ fontSize: 13, color: sub, padding: "16px 0", textAlign: "center", border: `1px dashed ${border}`, borderRadius: 8 }}>아직 공지가 없습니다.</p>
      ) : list.map((n) => (
        <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 0", borderBottom: `1px solid ${border}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {n.is_pinned && <span style={{ color: "#059669", fontWeight: 800, marginRight: 4 }}>[공지]</span>}{n.title}
            </div>
            <div style={{ fontSize: 11.5, color: sub, marginTop: 2 }}>{date(n.created_at)} · 조회 {n.view_count}</div>
          </div>
          <button type="button" style={btn} onClick={() => { setErr(""); setForm({ id: n.id, title: n.title, content: n.content || "", image_url: n.image_url || "", is_pinned: n.is_pinned }); }}>고치기</button>
          <button type="button" style={{ ...btn, color: "#ef4444" }} onClick={() => void remove(n)}>지우기</button>
        </div>
      ))}
    </div>
  );
}
