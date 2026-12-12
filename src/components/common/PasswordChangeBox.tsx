"use client";

import React, { useEffect, useState } from "react";
import { getMyPasswordState, setMyPassword } from "@/app/actions/emailAuth";

/**
 * 로그인 비밀번호 바꾸기 (2026-12-12 사장님)
 *  내 정보(기본정보) 화면에 붙여 쓴다. 평소엔 한 줄로 접혀 있고 [바꾸기]를 누르면 칸이 열린다.
 *  - 이메일로 가입했거나 임시 비밀번호를 받은 회원: 지금 비밀번호 + 새 비밀번호 두 번
 *  - 카카오·구글로만 들어오는 회원: 새 비밀번호만 정하면 이메일로도 로그인할 수 있다
 *  로그인한 본인 것만 바꾼다(서버에서 로그인 정보로 확인). 이메일이 없는 계정이면 아무것도 그리지 않는다.
 */
export default function PasswordChangeBox({ dark = false }: { dark?: boolean }) {
  const [st, setSt] = useState<{ email: string; hasPassword: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let off = false;
    void getMyPasswordState().then((r) => { if (!off && r.ok) setSt({ email: r.email, hasPassword: r.hasPassword }); });
    return () => { off = true; };
  }, []);

  if (!st) return null;

  const text = dark ? "#e5e7eb" : "#374151";
  const dim = dark ? "#9ca3af" : "#6b7280";
  const line = dark ? "#374151" : "#e5e7eb";
  const navy = "#1a3a6b";

  const reset = () => { setCur(""); setPw(""); setPw2(""); setShow(false); };

  const save = async () => {
    if (busy) return;
    setMsg(null);
    if (st.hasPassword && !cur) return setMsg({ ok: false, text: "지금 쓰는 비밀번호를 넣어 주세요." });
    if (pw.length < 6) return setMsg({ ok: false, text: "새 비밀번호는 6자 이상으로 정해 주세요." });
    if (pw !== pw2) return setMsg({ ok: false, text: "새 비밀번호 두 칸이 서로 달라요." });
    setBusy(true);
    const r = await setMyPassword(pw, cur);
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: r.message || "비밀번호를 바꿨어요." });
      setSt({ ...st, hasPassword: true });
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
    <div style={{ margin: "16px 0", padding: "14px 16px", border: `1px solid ${line}`, borderRadius: 8, background: dark ? "#1f2937" : "#fff" }}>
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

      {open && (
        <form autoComplete="off" onSubmit={(e) => { e.preventDefault(); void save(); }} style={{ marginTop: 14 }}>
          {/* 비밀번호 관리자가 알아보도록 아이디(이메일)를 숨겨 둔다 */}
          <input type="email" name="username" autoComplete="username" value={st.email} readOnly hidden />
          {st.hasPassword && (
            <input type={show ? "text" : "password"} value={cur} onChange={(e) => setCur(e.target.value)} placeholder="지금 비밀번호 (임시 비밀번호도 돼요)"
              autoComplete="current-password" style={input} />
          )}
          <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="새 비밀번호 (6자 이상)"
            autoComplete="new-password" style={input} />
          <input type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="새 비밀번호 한 번 더"
            autoComplete="new-password" style={input} />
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
