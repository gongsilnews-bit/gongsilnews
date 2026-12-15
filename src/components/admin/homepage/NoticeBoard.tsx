"use client";

import React, { useCallback, useEffect, useState } from "react";
import { myNotices, saveNotice, deleteNotice, type SiteNotice } from "@/app/actions/siteNotices";
import { getHomepageSettings, uploadHomepageFile } from "@/app/actions/homepage";
import { shrinkToWebp } from "@/app/sites/[subdomain]/theme";

/**
 * 공실홈페이지 공지사항 게시판 — 넓은 전용 화면 (2026-12-15 사장님: 편집기 옆 좁은 칸은 불편)
 *  · PC 관리(/realty_admin?menu=notice) · 휴대폰 관리(/m/admin/notice) 가 같이 쓴다
 *  · 목록: 번호 · 제목 · 날짜 · 조회 (폰은 카드) · [글쓰기]
 *  · 글쓰기: 화면 넓게 — 제목 · 큰 본문 · 사진 1장(webp) · 맨 위 고정
 *  · ?write=1 로 열면 곧장 글쓰기 (내 홈페이지 공지사항의 [글쓰기] 단추)
 */
type Form = { id?: string; title: string; content: string; image_url: string; is_pinned: boolean };
const EMPTY: Form = { title: "", content: "", image_url: "", is_pinned: false };
const GREEN = "#059669";

const ymd = (s: string) => new Date(new Date(s).getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ".");

const CSS = `
.nb-wrap{max-width:1000px;margin:0 auto;padding:28px 28px 60px;box-sizing:border-box}
.nb-table{width:100%;border-collapse:collapse;border-top:2px solid var(--nb-text)}
.nb-table th{font-size:13px;font-weight:700;color:var(--nb-sub);padding:12px 8px;border-bottom:1px solid var(--nb-border);text-align:center}
.nb-table td{padding:14px 8px;border-bottom:1px solid var(--nb-border);font-size:14px;color:var(--nb-text);text-align:center;vertical-align:middle}
.nb-table td.nb-title{text-align:left;font-weight:700;cursor:pointer}
.nb-table tr:hover td{background:var(--nb-hover)}
.nb-cards{display:none}
.nb-btn{padding:7px 12px;border-radius:6px;border:1px solid var(--nb-border);background:transparent;color:var(--nb-text);font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;text-decoration:none;display:inline-block;font-family:inherit}
.nb-del{color:#ef4444}
.nb-green{border:none;background:${GREEN};color:#fff;padding:11px 20px;font-size:15px;font-weight:800;border-radius:8px}
.nb-input{width:100%;box-sizing:border-box;padding:13px 14px;border:1px solid var(--nb-border);border-radius:8px;font-size:16px;background:var(--nb-field);color:var(--nb-text);font-family:inherit;outline:none}
.nb-input:focus{border-color:${GREEN}}
@media(max-width:760px){
  .nb-wrap{padding:16px 14px 90px}
  .nb-table{display:none}
  .nb-cards{display:block;border-top:2px solid var(--nb-text)}
  .nb-card{display:flex;gap:10px;align-items:flex-start;padding:14px 2px;border-bottom:1px solid var(--nb-border)}
}
`;

export default function NoticeBoard({ ownerId, dark = false, startWrite = false, backHref, editId, deleteId }: { ownerId: string; dark?: boolean; startWrite?: boolean; /** 홈페이지 [수정]·[삭제] 단추로 왔을 때 그 글 */ editId?: string | null; deleteId?: string | null; /** PC — [← 공실홈페이지로] (왼쪽 메뉴에 공지사항이 없어서) */ backHref?: string }) {
  const [list, setList] = useState<SiteNotice[] | null>(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState<Form | null>(startWrite ? { ...EMPTY } : null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [liveUrl, setLiveUrl] = useState("");
  // 맨 위로 — PC 관리 화면은 바깥이 아니라 게시판을 감싼 칸이 스크롤된다
  const topRef = React.useRef<HTMLDivElement>(null);
  const toTop = () => { requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" })); };

  const vars = {
    ["--nb-text" as string]: dark ? "#f3f4f6" : "#111827",
    ["--nb-sub" as string]: dark ? "#9ca3af" : "#6b7280",
    ["--nb-border" as string]: dark ? "#374151" : "#e5e7eb",
    ["--nb-field" as string]: dark ? "#111827" : "#fff",
    ["--nb-hover" as string]: dark ? "#1f2937" : "#f9fafb",
  } as React.CSSProperties;

  const load = useCallback(async () => {
    const r = await myNotices(ownerId);
    if (r.success) { setList(r.data || []); setErr(""); } else { setList([]); setErr(r.error || "불러오지 못했습니다."); }
  }, [ownerId]);
  useEffect(() => { void load(); }, [load]);

  // ── 뒤로가기 = 글쓰기·수정 칸만 닫고 공지 목록으로 (2026-12-15 사장님: "글 쓰고 뒤로가기 하면 공지사항이 나와야지")
  //  칸을 열 때 기록 한 칸(nbForm)을 남기고, 닫을 때 그 칸을 되돌린다
  //  ?write=1·?edit=·?del= 로 들어왔으면 그 표시를 지운 주소(=목록)를 밑에 깔고 그 위에 칸을 연다
  const listUrl = () => {
    const u = new URL(window.location.href);
    ["write", "edit", "del"].forEach((k) => u.searchParams.delete(k));
    return u.pathname + u.search + u.hash;
  };
  const pushForm = () => {
    if (!window.history.state?.nbForm) window.history.pushState({ ...(window.history.state || {}), nbForm: 1 }, "", listUrl());
  };
  const openForm = (f: Form) => { setErr(""); setForm(f); pushForm(); toTop(); };
  const closeForm = () => { if (window.history.state?.nbForm) window.history.back(); else setForm(null); };
  const goBack = () => {
    if (form) { setErr(""); closeForm(); return; }
    if (window.history.length > 1) window.history.back();
    else if (backHref) window.location.href = backHref;
  };
  useEffect(() => {
    const clean = listUrl();
    if (clean !== window.location.pathname + window.location.search + window.location.hash) window.history.replaceState({ ...(window.history.state || {}), nbForm: undefined }, "", clean);
    if (startWrite) pushForm();
    const onPop = (e: PopStateEvent) => { if (!(e.state as { nbForm?: number } | null)?.nbForm) { setForm(null); setErr(""); } };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 홈페이지 공지의 [수정]·[삭제]로 왔으면 그 글을 곧장 고치기 / 지우기 확인 (번호 또는 id)
  const jumped = React.useRef(false);
  // 처음 들어올 때 값 — 주소의 ?edit=·?del= 은 곧 지우므로 (뒤로가기 정리) 먼저 붙잡아 둔다
  const firstJump = React.useRef({ editId, deleteId });
  useEffect(() => {
    const { editId, deleteId } = firstJump.current;
    if (jumped.current || !list || (!editId && !deleteId)) return;
    jumped.current = true;
    const pick = (v: string) => list.find((n) => n.id === v || String(n.notice_no) === v);
    if (editId) { const n = pick(editId); if (n) edit(n); }
    else if (deleteId) { const n = pick(deleteId); if (n) void remove(n); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);
  useEffect(() => {
    void getHomepageSettings(ownerId).then((r: any) => {
      const sub = r?.data?.subdomain;
      if (sub) setLiveUrl(`https://${sub}.gongsilnews.com`);
    });
  }, [ownerId]);

  const save = async () => {
    if (!form) return;
    if (!form.title.trim()) { setErr("제목을 넣어 주세요."); return; }
    setBusy(true);
    const r = await saveNotice(ownerId, form);
    setBusy(false);
    if (!r.success) { setErr(r.error || "저장하지 못했습니다."); return; }
    setErr("");
    closeForm();
    await load();
    toTop();
  };
  const remove = async (n: SiteNotice) => {
    if (!window.confirm(`"${n.title}" 공지를 지울까요?`)) return;
    const r = await deleteNotice(ownerId, n.id);
    if (!r.success) { setErr(r.error || "지우지 못했습니다."); return; }
    await load();
  };
  const putFile = async (f: File) => {
    if (!form) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", await shrinkToWebp(f));
      fd.append("path", `notice/${ownerId}_${Date.now()}.webp`);
      const up: any = await uploadHomepageFile(fd);
      if (up.success) setForm((v) => (v ? { ...v, image_url: up.url } : v));
      else setErr(up.error || "사진을 올리지 못했습니다.");
    } finally { setUploading(false); }
  };
  const edit = (n: SiteNotice) => openForm({ id: n.id, title: n.title, content: n.content || "", image_url: n.image_url || "", is_pinned: n.is_pinned });

  const heading = (title: string, desc: string, right?: React.ReactNode) => (
    <>
    {/* [← 뒤로] — 브라우저 뒤로가기와 같게 (2026-12-15 사장님: "홈페이지가 아니라 뒤로 가기가 되어야지")
         글쓰기·수정 칸이면 목록으로, 목록이면 들어오기 전 화면으로 (기록이 없으면 공실홈페이지) */}
    {(backHref || form) && <button type="button" onClick={goBack} style={{ display: "inline-block", marginBottom: 14, padding: 0, border: "none", background: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 700, color: "var(--nb-sub)" }}>← 뒤로</button>}
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginBottom: 18, flexWrap: "wrap" }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "var(--nb-text)", letterSpacing: "-0.4px" }}>{title}</h2>
        <p style={{ margin: "6px 0 0", fontSize: 13.5, color: "var(--nb-sub)", lineHeight: 1.6 }}>{desc}</p>
      </div>
      {right}
    </div>
    </>
  );

  // ── 글쓰기·고치기 ──
  if (form) return (
    <div className="nb-wrap" style={vars} ref={topRef}>
      <style>{CSS}</style>
      {heading(form.id ? "홈페이지 공지 고치기" : "홈페이지 공지 쓰기", "올리면 내 홈페이지 메뉴 [공지사항]에 바로 보입니다. 손님은 읽기만 합니다.")}
      <label style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: "var(--nb-text)", marginBottom: 6 }}>제목</label>
      <input className="nb-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="예) 12월 31일은 쉽니다" maxLength={120} style={{ fontSize: 17, fontWeight: 700 }} />
      <label style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: "var(--nb-text)", margin: "18px 0 6px" }}>내용</label>
      <textarea className="nb-input" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="내용을 쓰세요. 줄바꿈은 그대로 보입니다." rows={16}
        style={{ resize: "vertical", lineHeight: 1.75, minHeight: 280 }} />
      <label style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: "var(--nb-text)", margin: "18px 0 8px" }}>사진 <span style={{ fontWeight: 500, color: "var(--nb-sub)", fontSize: 12.5 }}>(한 장, 글 위에 크게 보입니다)</span></label>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ width: 120, height: 90, borderRadius: 8, overflow: "hidden", border: "1px solid var(--nb-border)", background: dark ? "#1f2937" : "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {form.image_url ? <img src={form.image_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 12, color: "var(--nb-sub)" }}>사진 없음</span>}
        </div>
        {uploading ? <span style={{ fontSize: 13, color: "var(--nb-sub)", fontWeight: 700 }}>올리는 중…</span> : (
          <span style={{ display: "flex", gap: 6 }}>
            <label className="nb-btn">{form.image_url ? "사진 바꾸기" : "사진 넣기"}<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void putFile(f); }} /></label>
            {form.image_url && <button type="button" className="nb-btn nb-del" onClick={() => setForm({ ...form, image_url: "" })}>빼기</button>}
          </span>
        )}
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 20, fontSize: 14.5, color: "var(--nb-text)", fontWeight: 700, cursor: "pointer" }}>
        <input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })} style={{ width: 18, height: 18, accentColor: GREEN }} />
        맨 위에 고정 <span style={{ fontWeight: 500, color: "var(--nb-sub)", fontSize: 12.5 }}>(목록 맨 위에 [공지] 표시)</span>
      </label>
      {err && <p style={{ margin: "14px 0 0", fontSize: 13.5, color: "#dc2626", fontWeight: 700 }}>{err}</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 24, paddingTop: 20, borderTop: "1px solid var(--nb-border)" }}>
        <button type="button" className="nb-btn nb-green" style={{ opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={save}>{busy ? "저장 중…" : form.id ? "고친 내용 저장" : "올리기"}</button>
        <button type="button" className="nb-btn" style={{ padding: "11px 18px", fontSize: 15 }} onClick={() => { setErr(""); closeForm(); }}>취소</button>
      </div>
    </div>
  );

  // ── 목록 ──
  const pin = <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 999, background: GREEN, color: "#fff", fontSize: 11.5, fontWeight: 800 }}>공지</span>;
  return (
    <div className="nb-wrap" style={vars} ref={topRef}>
      <style>{CSS}</style>
      {heading("홈페이지 공지사항", "공실뉴스 공지가 아니라, 내 공실홈페이지 메뉴 [공지사항]에 보이는 글입니다. 글이 하나라도 있으면 메뉴가 저절로 생깁니다.", (
        <div style={{ display: "flex", gap: 8 }}>
          {liveUrl && !!list?.length && <a className="nb-btn" style={{ padding: "11px 14px" }} href={`${liveUrl}/notice`} target="_blank" rel="noopener noreferrer">홈페이지에서 보기 ↗</a>}
          <button type="button" className="nb-btn nb-green" onClick={() => openForm({ ...EMPTY })}>✎ 글쓰기</button>
        </div>
      ))}
      {err && <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "#dc2626", fontWeight: 700 }}>{err}</p>}
      {list === null ? <p style={{ fontSize: 14, color: "var(--nb-sub)", padding: "40px 0", textAlign: "center" }}>불러오는 중…</p> : !list.length ? (
        <div style={{ padding: "50px 0", textAlign: "center", border: "1px dashed var(--nb-border)", borderRadius: 10 }}>
          <p style={{ margin: "0 0 14px", fontSize: 15, color: "var(--nb-sub)" }}>아직 공지가 없습니다.</p>
          <button type="button" className="nb-btn nb-green" onClick={() => openForm({ ...EMPTY })}>첫 공지 쓰기</button>
        </div>
      ) : (
        <>
          <table className="nb-table">
            <colgroup><col style={{ width: 70 }} /><col /><col style={{ width: 110 }} /><col style={{ width: 70 }} /><col style={{ width: 140 }} /></colgroup>
            <thead><tr><th>번호</th><th>제목</th><th>날짜</th><th>조회</th><th></th></tr></thead>
            <tbody>
              {list.map((n) => (
                <tr key={n.id}>
                  <td>{n.is_pinned ? pin : n.notice_no}</td>
                  <td className="nb-title" onClick={() => edit(n)}>{n.title}{n.image_url && <span style={{ marginLeft: 6, fontSize: 12, color: "var(--nb-sub)" }}>📷</span>}</td>
                  <td style={{ color: "var(--nb-sub)", fontSize: 13 }}>{ymd(n.created_at)}</td>
                  <td style={{ color: "var(--nb-sub)", fontSize: 13 }}>{n.view_count}</td>
                  <td><span style={{ display: "inline-flex", gap: 6 }}><button type="button" className="nb-btn" onClick={() => edit(n)}>수정</button><button type="button" className="nb-btn nb-del" onClick={() => void remove(n)}>삭제</button></span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="nb-cards">
            {list.map((n) => (
              <div key={n.id} className="nb-card">
                <div style={{ flex: 1, minWidth: 0 }} onClick={() => edit(n)}>
                  <div style={{ fontSize: 15.5, fontWeight: 700, color: "var(--nb-text)", lineHeight: 1.45 }}>{n.is_pinned && <span style={{ marginRight: 6 }}>{pin}</span>}{n.title}</div>
                  <div style={{ fontSize: 12.5, color: "var(--nb-sub)", marginTop: 5 }}>{ymd(n.created_at)} · 조회 {n.view_count}</div>
                </div>
                <span style={{ display: "flex", flexDirection: "column", gap: 6 }}><button type="button" className="nb-btn" onClick={() => edit(n)}>수정</button><button type="button" className="nb-btn nb-del" onClick={() => void remove(n)}>삭제</button></span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
