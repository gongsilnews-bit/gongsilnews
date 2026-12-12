"use client";

import React, { useEffect, useState } from "react";
import { getMyPasswordState, setMyPassword } from "@/app/actions/emailAuth";

/**
 * 로그인 비밀번호 바꾸기 (2026-12-12 사장님)
 *  내 정보(기본정보) 화면에 붙여 쓴다. 평소엔 한 줄로 접혀 있고 [바꾸기]를 누르면 칸이 열린다.
 *  - 이미 로그인한 본인이라 지금 비밀번호는 묻지 않는다(새 비밀번호 두 번). 바꾸면 가입 메일로 변경 알림이 간다
 *  - 카카오·구글로만 들어오는 회원: 새 비밀번호만 정하면 이메일로도 로그인할 수 있다
 *  로그인한 본인 것만 바꾼다(서버에서 로그인 정보로 확인). 이메일이 없는 계정이면 아무것도 그리지 않는다.
 */
export default function PasswordChangeBox({ dark = false, inline = false }: { dark?: boolean; inline?: boolean }) {
  const [st, setSt] = useState<{ email: string; hasPassword: boolean; temp: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [fail, setFail] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let off = false;
    void getMyPasswordState()
      .then((r) => { if (!off) { if (r.ok) setSt({ email: r.email, hasPassword: r.hasPassword, temp: r.tempPassword || "" }); else setFail(true); } })
      .catch(() => { if (!off) setFail(true); });
    return () => { off = true; };
  }, []);

  if (!st) {
    // 칸만 비어 보이지 않게 — 불러오는 중이거나 못 불러왔을 때 한 줄 안내
    if (!inline) return null;
    return <span style={{ fontSize: 13, color: dark ? "#9ca3af" : "#6b7280" }}>{fail ? "비밀번호 정보를 불러오지 못했어요. 화면을 새로고침(F5)해 주세요." : "불러오는 중…"}</span>;
  }

  const text = dark ? "#e5e7eb" : "#374151";
  const dim = dark ? "#9ca3af" : "#6b7280";
  const line = dark ? "#374151" : "#e5e7eb";
  const navy = "#1a3a6b";

  const reset = () => { setPw(""); setPw2(""); setShow(false); };

  const save = async () => {
    if (busy) return;
    setMsg(null);
    if (pw.length < 6) return setMsg({ ok: false, text: "새 비밀번호는 6자 이상으로 정해 주세요." });
    if (pw !== pw2) return setMsg({ ok: false, text: "새 비밀번호 두 칸이 서로 달라요." });
    setBusy(true);
    const r = await setMyPassword(pw);
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: r.message || "비밀번호를 바꿨어요." });
      setSt({ ...st, hasPassword: true, temp: "" });
      setReveal(false);
      reset();
      setOpen(false);
    } else setMsg({ ok: false, text: r.error });
  };

  const input: React.CSSProperties = {
    width: "100%", boxSizing: "border-box", height: 44, padding: "0 12px", fontSize: 15,
    border: `1px solid ${dark ? "#4b5563" : "#d1d5db"}`, borderRadius: 8, outline: "none",
    background: dark ? "#111827" : "#fff", color: text, marginBottom: 8,
  };

  return (
    <div style={inline ? { width: "100%" } : { margin: "16px 0", padding: "14px 16px", border: `1px solid ${line}`, borderRadius: 8, background: dark ? "#1f2937" : "#fff" }}>
      {inline ? (
        !open && <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: st.temp && reveal ? 17 : 15, fontWeight: st.temp && reveal ? 800 : 400, color: st.hasPassword ? text : dim, letterSpacing: st.hasPassword ? (st.temp && reveal ? 2 : 3) : 0, fontFamily: st.temp && reveal ? "Consolas, 'Courier New', monospace" : undefined }}>
            {!st.hasPassword ? "필요 없어요 · 카카오톡·구글 간편 로그인은 비밀번호 없이 들어와요" : st.temp && reveal ? st.temp : "••••••••"}
          </span>
          {st.temp && (
            <button type="button" onClick={() => setReveal(!reveal)}
              style={{ height: 30, padding: "0 10px", borderRadius: 6, border: `1px solid ${line}`, background: dark ? "transparent" : "#f9fafb", color: text, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
              {reveal ? "가리기" : "보이기"}
            </button>
          )}
          {!open && st.hasPassword && (
            <button type="button" onClick={() => { setOpen(true); setMsg(null); }}
              style={{ height: 34, padding: "0 14px", borderRadius: 6, border: `1px solid ${navy}`, background: dark ? "transparent" : "#fff", color: dark ? "#93c5fd" : navy, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              {st.hasPassword ? "비밀번호 바꾸기" : "비밀번호 정하기"}
            </button>
          )}
          {st.temp && <div style={{ width: "100%", fontSize: 12, color: "#b45309" }}>메일로 받은 임시 비밀번호예요. 이대로 써도 되고, 기억하기 쉬운 것으로 바꿔도 돼요.</div>}
        </div>
      ) : (
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={dim} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: text }}>로그인 비밀번호</div>
          <div style={{ fontSize: 12, color: dim, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {st.hasPassword ? `${st.email} 로 로그인할 때 쓰는 비밀번호예요` : "비밀번호를 정하면 이메일로도 로그인할 수 있어요"}
          </div>
        </div>
        {!open && (
          <button type="button" onClick={() => { setOpen(true); setMsg(null); }}
            style={{ flexShrink: 0, height: 34, padding: "0 14px", borderRadius: 8, border: `1px solid ${navy}`, background: dark ? "transparent" : "#fff", color: dark ? "#93c5fd" : navy, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            {st.hasPassword ? "바꾸기" : "정하기"}
          </button>
        )}
      </div>

      )}

      {open && (
        <form autoComplete="off" onSubmit={(e) => { e.preventDefault(); void save(); }} style={{ marginTop: inline ? 0 : 14, maxWidth: inline ? 420 : undefined }}>
          <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="새 비밀번호 (6자 이상)"
            autoComplete="new-password" data-lpignore="true" style={input} />
          <input type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="새 비밀번호 한 번 더"
            autoComplete="new-password" data-lpignore="true" style={input} />
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: dim, margin: "2px 0 12px", cursor: "pointer", userSelect: "none" }}>
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} style={{ width: 15, height: 15, accentColor: navy }} />
            비밀번호 보이기
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => { reset(); setOpen(false); setMsg(null); }} disabled={busy}
              style={{ flex: 1, height: 44, borderRadius: 8, border: `1px solid ${line}`, background: dark ? "transparent" : "#f9fafb", color: text, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
              취소
            </button>
            <button type="submit" disabled={busy}
              style={{ flex: 2, height: 44, borderRadius: 8, border: "none", background: navy, color: "#fff", fontSize: 14, fontWeight: 700, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }}>
              {busy ? "바꾸는 중..." : st.hasPassword ? "비밀번호 바꾸기" : "비밀번호 정하기"}
            </button>
          </div>
        </form>
      )}

      {msg && (
        <div style={{ marginTop: 10, fontSize: 13, fontWeight: 600, lineHeight: 1.5, color: msg.ok ? "#16a34a" : "#dc2626" }}>{msg.text}</div>
      )}
    </div>
  );
}
