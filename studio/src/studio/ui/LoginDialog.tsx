"use client";

import React, { useEffect, useState } from "react";
import { listenConnect, onConnectResult, onLoginOpen, signIn, signInSocial } from "../member";
import { T, btn, field } from "./theme";

/**
 * 공실뉴스 회원 로그인 창 (2026-12-19 사장님 "회원로그인을 만들고")
 *  맨 위 [카카오로 시작하기] [구글로 시작하기] — 평소 크롬에서 계정만 고르면 앱으로 돌아와 로그인 (2026-12-21 사장님 "연결 말고 그냥 로그인되게")
 *  아래 작게 이메일·비밀번호 (공실뉴스 이메일 로그인과 같은 계정)
 */
const SITE = "https://www.gongsilnews.com";

export function LoginDialog() {
  const [open, setOpen] = useState(false);
  useEffect(() => onLoginOpen(() => setOpen(true)), []);
  // 앱이 넘겨주는 연결 신호 — 창이 닫혀 있어도 받는다 (크롬에서 [연결]을 누르면 앱이 앞으로 나오며 로그인)
  useEffect(() => {
    listenConnect();
    return onConnectResult((e) => { if (!e) setOpen(false); else setOpen(true); });
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  if (!open) return null;
  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
      style={{ position: "fixed", inset: 0, background: "rgba(20,20,20,.35)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: T.sans }}>
      <div style={{ width: 400, background: T.card, borderRadius: 16, padding: "28px 28px 22px", boxShadow: "0 20px 50px rgba(0,0,0,.18)", color: T.text }}>
        <LoginForm onDone={() => setOpen(false)} />
      </div>
    </div>
  );
}

/** 로그인 칸 — 로그인 창과 설정 › 계정이 같이 쓴다 (2026-12-21 사장님 "그냥 여기서 로그인하게") */
export function LoginForm({ onDone, inline }: { onDone?: () => void; inline?: boolean }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [waiting, setWaiting] = useState(false); // 크롬에서 연결을 기다리는 중
  const [showEmail, setShowEmail] = useState(!!inline);
  useEffect(() => onConnectResult((e) => { setWaiting(false); setErr(e); if (!e) onDone?.(); }), [onDone]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !pw) { setErr("이메일과 비밀번호를 넣어 주세요."); return; }
    setBusy(true); setErr("");
    try { await signIn(email, pw); onDone?.(); }
    catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
    setBusy(false);
  };
  // 구글·카카오 — 크롬에서 계정만 고르면 저절로 로그인 (2026-12-21 사장님 "연결 말고 그냥 로그인되게")
  const social = async (p: "google" | "kakao") => {
    setErr(""); setWaiting(true);
    try { await signInSocial(p); onDone?.(); }
    catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
    setWaiting(false);
  };
  const link = (path: string) => window.open(`${SITE}${path}`, "_blank");
  const [view, setView] = useState<"login" | "signup" | "find" | "reset">("login");
  const go = (v: typeof view) => { setErr(""); setView(v); };
  if (view !== "login") return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, color: T.text, maxWidth: inline ? 420 : undefined }}>
      {view === "signup" && <SignupForm onBack={() => go("login")} onDone={(em, p) => { setEmail(em); setPw(p); setShowEmail(true); go("login"); }} link={link} />}
      {view === "find" && <FindForm onBack={() => go("login")} onReset={() => go("reset")} />}
      {view === "reset" && <ResetForm onBack={() => go("login")} email0={email} onSent={(em) => { setEmail(em); setPw(""); setShowEmail(true); go("login"); setErr(""); }} />}
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, color: T.text, maxWidth: inline ? 420 : undefined }}>
          {!inline && <div style={{ fontFamily: T.serif, fontSize: 22, marginBottom: 2 }}>공실뉴스 통합회원 로그인</div>}
          <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.6, marginBottom: 4 }}>공실뉴스 통합회원 계정 하나로 들어와요. 구글·카카오로 가입하셨어도 그대로 돼요.</div>
  
          <button type="button" disabled={waiting} onClick={() => void social("kakao")} style={{ ...btn(), padding: "12px 16px", fontSize: 15.5, fontWeight: 700, background: "#FEE500", borderColor: "#FEE500", color: "#191919" }}>카카오로 시작하기</button>
          <button type="button" disabled={waiting} onClick={() => void social("google")} style={{ ...btn(), padding: "12px 16px", fontSize: 15.5, fontWeight: 700, background: "#fff", color: T.text }}>구글로 시작하기</button>
          {waiting
            ? <div style={{ fontSize: 13.5, color: T.text, lineHeight: 1.7, background: T.bg, borderRadius: 10, padding: "10px 12px" }}>크롬에서 계정을 고르면 저절로 로그인돼요.</div>
            : <div style={{ fontSize: 12.5, color: T.dim, lineHeight: 1.6 }}>평소 쓰는 크롬에서 계정만 고르면 돼요. 한 번 로그인하면 다음부터는 앱을 켜면 바로 들어와요.</div>}
          {err && <div style={{ fontSize: 13.5, color: T.danger }}>{err}</div>}
  
          <div style={{ borderTop: `1px solid ${T.line}`, marginTop: 4, paddingTop: 10 }}>
            {!showEmail
              ? <div style={{ textAlign: "center" }}><span style={{ fontSize: 13, color: T.sub, cursor: "pointer", textDecoration: "underline" }} onClick={() => setShowEmail(true)}>이메일·비밀번호로 로그인</span></div>
              : <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <input autoFocus type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="이메일" autoComplete="username" style={field} />
                  <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="비밀번호" autoComplete="current-password" style={field} />
                  <button type="submit" disabled={busy} style={{ ...btn(), padding: "10px 16px", fontSize: 14.5 }}>{busy ? "들어가는 중…" : "이메일로 로그인"}</button>
                  <div style={{ display: "flex", justifyContent: "center", gap: 14, fontSize: 13, color: T.sub }}>
                    <span style={{ cursor: "pointer" }} onClick={() => go("find")}>이메일 찾기</span>
                    <span style={{ color: T.line }}>|</span>
                    <span style={{ cursor: "pointer" }} onClick={() => go("reset")}>비밀번호 찾기</span>
                    <span style={{ color: T.line }}>|</span>
                    <span style={{ cursor: "pointer", color: T.text, fontWeight: 700 }} onClick={() => go("signup")}>회원가입</span>
                  </div>
                </form>}
          </div>
      </div>
  );
}

/* ─── 회원가입 · 이메일 찾기 · 비밀번호 찾기 (2026-12-21 사장님) — 공실뉴스 사이트와 같은 계정·같은 규칙 ─── */

async function account(body: Record<string, unknown>) {
  const r = await fetch("/api/studio/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await r.json()) as Record<string, unknown>;
}

function Head({ title, desc, onBack }: { title: string; desc: string; onBack: () => void }) {
  return (
    <>
      <span onClick={onBack} style={{ fontSize: 13, color: T.sub, cursor: "pointer", alignSelf: "flex-start" }}>← 로그인으로</span>
      <div style={{ fontFamily: T.serif, fontSize: 22 }}>{title}</div>
      <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.6, marginBottom: 2 }}>{desc}</div>
    </>
  );
}

const phoneFmt = (v: string) => {
  const d = v.replace(/[^0-9]/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
};

function Check({ on, set, children, href, link }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode; href?: string; link?: (p: string) => void }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, cursor: "pointer" }}>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} style={{ width: 16, height: 16, accentColor: T.text }} />
      <span style={{ flex: 1 }}>{children}</span>
      {href && link && <span onClick={(e) => { e.preventDefault(); link(href); }} style={{ fontSize: 12, color: T.sub, textDecoration: "underline" }}>보기</span>}
    </label>
  );
}

function SignupForm({ onBack, onDone, link }: { onBack: () => void; onDone: (email: string, pw: string) => void; link: (p: string) => void }) {
  const [f, setF] = useState({ email: "", pw: "", pw2: "", name: "", phone: "" });
  const [ag, setAg] = useState({ terms: false, privacy: false, sms: false, kakao: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const all = ag.terms && ag.privacy && ag.sms && ag.kakao;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: k === "phone" ? phoneFmt(e.target.value) : e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (!f.email.trim() || !f.pw) return setErr("이메일과 비밀번호를 넣어 주세요.");
    if (f.pw.length < 6) return setErr("비밀번호는 6자 이상으로 정해 주세요.");
    if (f.pw !== f.pw2) return setErr("비밀번호 두 칸이 서로 달라요.");
    if (!f.name.trim()) return setErr("이름(실명)을 넣어 주세요.");
    if (f.phone.replace(/[^0-9]/g, "").length < 10) return setErr("휴대폰 번호를 다시 확인해 주세요.");
    if (!ag.terms || !ag.privacy) return setErr("필수 약관 2개에 동의해 주세요.");
    setBusy(true);
    try {
      const r = await account({ action: "signup", email: f.email, password: f.pw, name: f.name, phone: f.phone,
        agreeTerms: ag.terms, agreePrivacy: ag.privacy, marketingSms: ag.sms, marketingKakao: ag.kakao });
      if (!r.ok) { setErr(String(r.error || "가입하지 못했어요. 잠시 뒤 다시 해 주세요.")); setBusy(false); return; }
      // 가입 끝 — 바로 로그인까지
      try { await signIn(f.email, f.pw); setMsg(r.partial ? String(r.message || "") : ""); onDone(f.email, f.pw); }
      catch { setMsg("가입됐어요. 이메일과 비밀번호로 로그인해 주세요."); onDone(f.email, ""); }
    } catch { setErr("공실뉴스에 연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요."); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Head title="공실뉴스 통합회원 가입" desc="가입한 계정은 공실뉴스 사이트·휴대폰 앱에서도 그대로 써요. 구글·카카오 단추로 들어오면 따로 가입하지 않아도 돼요." onBack={onBack} />
      <input autoFocus type="email" value={f.email} onChange={set("email")} placeholder="이메일" autoComplete="username" style={field} />
      <input type="password" value={f.pw} onChange={set("pw")} placeholder="비밀번호 (6자 이상)" autoComplete="new-password" style={field} />
      <input type="password" value={f.pw2} onChange={set("pw2")} placeholder="비밀번호 한 번 더" autoComplete="new-password" style={field} />
      <input value={f.name} onChange={set("name")} placeholder="이름 (실명)" autoComplete="name" style={field} />
      <input value={f.phone} onChange={set("phone")} placeholder="휴대폰 번호" inputMode="numeric" autoComplete="tel" style={field} />
      <div style={{ display: "flex", flexDirection: "column", gap: 7, background: T.bg, borderRadius: 10, padding: "10px 12px" }}>
        <Check on={all} set={(v) => setAg({ terms: v, privacy: v, sms: v, kakao: v })}><b>모두 동의</b></Check>
        <div style={{ borderTop: `1px solid ${T.line}` }} />
        <Check on={ag.terms} set={(v) => setAg({ ...ag, terms: v })} href="/terms" link={link}>[필수] 이용약관</Check>
        <Check on={ag.privacy} set={(v) => setAg({ ...ag, privacy: v })} href="/com/privacy.html" link={link}>[필수] 개인정보 수집·이용</Check>
        <Check on={ag.sms} set={(v) => setAg({ ...ag, sms: v })}>[선택] 문자로 소식 받기</Check>
        <Check on={ag.kakao} set={(v) => setAg({ ...ag, kakao: v })}>[선택] 카카오톡으로 소식 받기</Check>
      </div>
      {err && <div style={{ fontSize: 13.5, color: T.danger }}>{err}</div>}
      {msg && <div style={{ fontSize: 13.5, color: T.text }}>{msg}</div>}
      <button type="submit" disabled={busy} style={{ ...btn(), padding: "11px 16px", fontSize: 15, fontWeight: 700 }}>{busy ? "가입하는 중…" : "가입하기"}</button>
    </form>
  );
}

function FindForm({ onBack, onReset }: { onBack: () => void; onReset: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [list, setList] = useState<{ email: string; provider: string }[] | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setList(null);
    if (!name.trim() || phone.replace(/[^0-9]/g, "").length < 10) return setErr("가입할 때 넣은 이름과 휴대폰 번호를 넣어 주세요.");
    setBusy(true);
    try {
      const r = await account({ action: "find", name, phone });
      if (r.error) setErr(String(r.error));
      else if (!r.found) setErr("이 이름·번호로 가입한 계정을 찾지 못했어요.");
      else setList(r.list as { email: string; provider: string }[]);
    } catch { setErr("공실뉴스에 연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요."); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Head title="이메일 찾기" desc="가입할 때 넣은 이름과 휴대폰 번호로 찾아요. 이메일은 앞 세 글자만 보여 드려요." onBack={onBack} />
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="이름 (실명)" style={field} />
      <input value={phone} onChange={(e) => setPhone(phoneFmt(e.target.value))} placeholder="휴대폰 번호" inputMode="numeric" style={field} />
      {err && <div style={{ fontSize: 13.5, color: T.danger }}>{err}</div>}
      {list && (
        <div style={{ background: T.bg, borderRadius: 10, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
          {list.map((a, i) => <div key={i}><b>{a.email}</b> <span style={{ color: T.sub, fontSize: 13 }}>· {a.provider}로 가입</span></div>)}
          <div style={{ fontSize: 12.5, color: T.sub, lineHeight: 1.6 }}>구글·카카오로 가입하셨다면 위 단추로 들어오세요. 이메일로 가입하셨는데 비밀번호를 잊으셨다면 <span onClick={onReset} style={{ textDecoration: "underline", cursor: "pointer", color: T.text }}>비밀번호 찾기</span></div>
        </div>
      )}
      <button type="submit" disabled={busy} style={{ ...btn(), padding: "11px 16px", fontSize: 15, fontWeight: 700 }}>{busy ? "찾는 중…" : "이메일 찾기"}</button>
    </form>
  );
}

function ResetForm({ onBack, email0, onSent }: { onBack: () => void; email0: string; onSent: (email: string) => void }) {
  const [email, setEmail] = useState(email0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setDone("");
    if (!email.trim()) return setErr("가입한 이메일을 넣어 주세요.");
    setBusy(true);
    try {
      const r = await account({ action: "reset", email });
      if (r.ok) setDone(String(r.message || "임시 비밀번호를 메일로 보냈어요. 메일함(스팸함도)을 확인해 주세요."));
      else setErr(String(r.error || "보내지 못했어요. 잠시 뒤 다시 해 주세요."));
    } catch { setErr("공실뉴스에 연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요."); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Head title="비밀번호 찾기" desc="가입한 이메일로 임시 비밀번호를 보내 드려요. 받은 비밀번호로 로그인한 뒤 공실뉴스 사이트에서 바꿀 수 있어요." onBack={onBack} />
      <input autoFocus type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="가입한 이메일" style={field} />
      {err && <div style={{ fontSize: 13.5, color: T.danger }}>{err}</div>}
      {done
        ? <>
            <div style={{ fontSize: 13.5, color: T.text, background: T.bg, borderRadius: 10, padding: "10px 12px", lineHeight: 1.6 }}>{done}</div>
            <button type="button" onClick={() => onSent(email)} style={{ ...btn(), padding: "11px 16px", fontSize: 15, fontWeight: 700 }}>받은 비밀번호로 로그인</button>
          </>
        : <button type="submit" disabled={busy} style={{ ...btn(), padding: "11px 16px", fontSize: 15, fontWeight: 700 }}>{busy ? "보내는 중…" : "임시 비밀번호 받기"}</button>}
    </form>
  );
}
