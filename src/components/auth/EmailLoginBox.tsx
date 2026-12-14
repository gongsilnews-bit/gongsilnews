'use client';

/**
 * 이메일·비밀번호 로그인 상자 — PC 로그인 · 모바일 로그인 · 로그인 팝업이 같이 쓴다 (2026-12-12 사장님)
 *
 *  네이버 로그인처럼 깔끔하게: 이름표 + 밑줄 칸 → [로그인] → 아이디 찾기 | 비밀번호 찾기 | 회원가입
 *  → 간편 로그인(카카오·구글, 추천) → 아래에 가입 안내 (개인 비서 앱이 읽고 따라 할 수 있게 글로 또박또박)
 *
 *  · 아이디 = 이메일. 가입할 때 인증번호 없음 (흔한 오타만 잡고, 주소 한 번 더 확인)
 *  · 가입·로그인 뒤 이름·휴대폰·약관은 기존 가입 마무리 창(SignupCompleteModal)
 *  · 비밀번호 찾기 = 임시 비밀번호 메일 (actions/emailAuth.ts)
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createClient } from '@/utils/supabase/client';
import { isAdminRole } from '@/utils/permissionCheck';
import SignupCompleteModal from '@/components/SignupCompleteModal';
import { signUpWithEmail, sendTempPassword } from '@/app/actions/emailAuth';
import { openKakaoChat } from '@/utils/kakaoChat';

type Mode = 'login' | 'signup' | 'reset';
type Props = {
  /** 로그인 뒤 갈 곳 */
  returnTo: string;
  /** 구글·카카오 간편 로그인 */
  onOAuth: (p: 'google' | 'kakao') => void;
  oauthLoading?: string | null;
  /** [아이디 찾기] — 화면마다 있는 이름+휴대폰 찾기를 연다 */
  onFindId: () => void;
  /** 1:1 문의 주소 (PC·모바일이 다름) */
  inquiryHref?: string;
  /** 이미 흰 카드 안에 넣을 때 — 안쪽 테두리 없이 (모바일 메뉴) */
  bare?: boolean;
};

const BLUE = '#2563eb';
const SAVED_KEY = 'gs_saved_email';

/** 흔한 메일 주소 오타 → 바른 주소 */
const DOMAIN_FIX: Record<string, string> = {
  'naver.co': 'naver.com', 'naver.con': 'naver.com', 'naver.cm': 'naver.com', 'naver.om': 'naver.com', 'nave.com': 'naver.com', 'naverr.com': 'naver.com', 'navr.com': 'naver.com', 'neaver.com': 'naver.com',
  'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmial.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmali.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmil.com': 'gmail.com',
  'hanmail.ne': 'hanmail.net', 'hanmail.com': 'hanmail.net', 'hanmial.net': 'hanmail.net', 'hanmail.nte': 'hanmail.net',
  'daum.ne': 'daum.net', 'daum.com': 'daum.net', 'daum.nte': 'daum.net',
  'nate.co': 'nate.com', 'nate.con': 'nate.com', 'nate.net': 'nate.com',
  'kakao.co': 'kakao.com', 'kakao.con': 'kakao.com',
};
function suggestEmail(email: string): string | null {
  const [local, domain] = email.trim().toLowerCase().split('@');
  if (!local || !domain) return null;
  const fixed = DOMAIN_FIX[domain];
  return fixed ? `${local}@${fixed}` : null;
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function EmailLoginBox({ returnTo, onOAuth, oauthLoading, onFindId, inquiryHref = '/newsrealty/guide/inquiry', bare = false }: Props) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [saveId, setSaveId] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [confirmSignup, setConfirmSignup] = useState(false);
  const [complete, setComplete] = useState<{ email: string } | null>(null);
  // "로그인 중입니다…" 화면 — 로그인을 누른 뒤 다음 화면이 뜰 때까지 (2026-12-14 사장님). 틀리거나 가입 마무리 창이 뜨면 닫힘
  const [loggingIn, setLoggingIn] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_KEY);
      if (saved) { setEmail(saved); setSaveId(true); }
    } catch {}
  }, []);

  const go = (m: Mode) => { setMode(m); setErr(''); setInfo(''); setConfirmSignup(false); setPw(''); setPw2(''); };
  // 로그인이 너무 빨라 "로그인 중입니다…" 가 안 보이고 넘어가서 — 누른 뒤 최소 1.2초는 보이고 이동 (2026-12-14 사장님)
  const coverSince = React.useRef(0);
  const leave = (url: string) => {
    const wait = Math.max(0, 1200 - (Date.now() - coverSince.current));
    setTimeout(() => { window.location.href = url; }, wait);
  };
  const finish = () => { leave(returnTo || '/'); };
  /** 내 정보설정 주소 — 모바일은 /m, PC는 등급별 관리 화면 */
  const settingsPath = (role?: string | null) => {
    const mobile = window.location.pathname.startsWith('/m') || window.innerWidth <= 768;
    if (mobile) return '/m/admin/settings';
    const r = String(role || '').trim().toUpperCase();
    if (isAdminRole(role)) return '/admin?menu=settings';
    if (['REALTOR', '부동산회원'].includes(r)) return '/realty_admin?menu=settings';
    return '/user_admin?menu=settings';
  };

  /** 로그인 성공 뒤 — 가입 마무리(이름·휴대폰·약관)가 안 됐으면 마무리 창, 됐으면 가던 곳으로 */
  const afterLogin = async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { finish(); return; }
    const { data: m } = await supabase.from('members').select('signup_completed, role').eq('id', user.id).maybeSingle();
    if (!m || m.signup_completed === false) { setLoggingIn(false); setComplete({ email: user.email || email.trim() }); return; }
    // 임시 비밀번호로 들어왔으면 곧장 정보설정(회원수정)으로 — 비밀번호를 보거나 바꿀 수 있게 (2026-12-12 사장님)
    //  같은 임시 비밀번호로는 처음 한 번만 (안 바꾸고 계속 쓰면 다음부터는 가던 곳으로)
    if ((() => {
      const md: any = user.app_metadata || {};
      if (!md.pw_temp) return false;
      const r = Array.isArray(md.pw_reset_at) ? md.pw_reset_at[md.pw_reset_at.length - 1] : '';
      const mark = String(md.pw_reset_by_admin_at && (!r || Date.parse(md.pw_reset_by_admin_at) > Number(r)) ? md.pw_reset_by_admin_at : r);
      try { if (localStorage.getItem('gs_temp_pw_seen') === mark) return false; localStorage.setItem('gs_temp_pw_seen', mark); } catch {}
      return true;
    })()) { leave(settingsPath(m.role)); return; }
    finish();
  };

  const doLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(''); setInfo('');
    const em = email.trim().toLowerCase();
    if (!em) return setErr('이메일(아이디)을 넣어 주세요.');
    if (!pw) return setErr('비밀번호를 넣어 주세요.');
    setBusy(true);
    setLoggingIn(true);
    coverSince.current = Date.now();
    try {
      const { error } = await createClient().auth.signInWithPassword({ email: em, password: pw });
      if (error) {
        setLoggingIn(false);
        setErr('이메일 또는 비밀번호가 맞지 않아요. 구글·카카오로 가입하셨다면 아래 간편 로그인을 누르시거나, [비밀번호 찾기]로 임시 비밀번호를 받으세요.');
        return;
      }
      try { if (saveId) localStorage.setItem(SAVED_KEY, em); else localStorage.removeItem(SAVED_KEY); } catch {}
      await afterLogin();
    } catch {
      setLoggingIn(false);
      setErr('로그인하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const checkSignup = (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(''); setInfo('');
    const em = email.trim().toLowerCase();
    if (!EMAIL_RE.test(em)) return setErr('이메일 주소를 다시 확인해 주세요. 예) hong123@naver.com');
    const sug = suggestEmail(em);
    if (sug) return setErr(`혹시 ${sug} 아닌가요? 주소를 고쳐 주세요.`);
    if (pw.length < 6) return setErr('비밀번호는 6자 이상으로 정해 주세요.');
    if (pw !== pw2) return setErr('비밀번호 두 칸이 서로 달라요. 같게 넣어 주세요.');
    setConfirmSignup(true);
  };

  const doSignup = async () => {
    const em = email.trim().toLowerCase();
    setBusy(true); setErr('');
    try {
      const r = await signUpWithEmail(em, pw);
      if (!r.ok) { setConfirmSignup(false); setErr(r.error); return; }
      const { error } = await createClient().auth.signInWithPassword({ email: em, password: pw });
      if (error) { setConfirmSignup(false); go('login'); setEmail(em); setInfo('가입됐어요. 이메일과 비밀번호로 로그인해 주세요.'); return; }
      setComplete({ email: em });
    } finally {
      setBusy(false);
    }
  };

  const doReset = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(''); setInfo('');
    const em = email.trim().toLowerCase();
    if (!EMAIL_RE.test(em)) return setErr('가입한 이메일 주소를 넣어 주세요.');
    setBusy(true);
    try {
      const r = await sendTempPassword(em);
      if (r.ok) { setInfo(r.message || '임시 비밀번호를 메일로 보냈어요.'); setPw(''); }
      else setErr(r.error);
    } finally {
      setBusy(false);
    }
  };

  // ─── 모양 ───
  const label: React.CSSProperties = { display: 'block', fontSize: 13, color: '#64748b', marginBottom: 4, fontWeight: 600 };
  const input: React.CSSProperties = { width: '100%', border: 'none', borderBottom: '1px solid #cbd5e1', padding: '8px 0 10px', fontSize: 16, color: '#0f172a', outline: 'none', background: 'transparent', fontFamily: 'inherit', boxSizing: 'border-box', borderRadius: 0 };
  const field: React.CSSProperties = { marginBottom: 20 };
  const mainBtn: React.CSSProperties = { width: '100%', padding: '14px 0', background: BLUE, color: '#fff', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 800, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1, fontFamily: 'inherit' };
  const linkBtn: React.CSSProperties = { background: 'none', border: 'none', padding: 0, fontSize: 13, color: '#64748b', cursor: 'pointer', fontFamily: 'inherit' };
  const sep = <span style={{ color: '#e2e8f0', margin: '0 10px' }}>|</span>;
  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.currentTarget.style.borderBottomColor = BLUE);
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.currentTarget.style.borderBottomColor = '#cbd5e1');

  const pwToggle = (
    <button type="button" onClick={() => setShowPw(v => !v)} style={{ ...linkBtn, position: 'absolute', right: 0, bottom: 12, fontSize: 12, textDecoration: 'underline' }}>
      {showPw ? '비밀번호 숨기기' : '비밀번호 표시'}
    </button>
  );

  const msg = (
    <>
      {err && <div role="alert" style={{ fontSize: 13, color: '#dc2626', lineHeight: 1.6, margin: '-6px 0 14px' }}>{err}</div>}
      {info && <div role="status" style={{ fontSize: 13, color: '#15803d', lineHeight: 1.6, margin: '-6px 0 14px', fontWeight: 600 }}>{info}</div>}
    </>
  );

  // 이메일 로그인 · 카카오·구글 간편 로그인 모두 — 화면 전체를 덮고 "로그인 중입니다…" (점 세 개가 차례로 깜빡임)
  const loginCover = (loggingIn || !!oauthLoading) && typeof document !== 'undefined' ? createPortal(
    <div role="status" aria-live="polite" style={{ position: 'fixed', inset: 0, zIndex: 2147483000, background: 'rgba(255,255,255,0.92)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <style>{`@keyframes gs-login-spin{to{transform:rotate(360deg)}}@keyframes gs-login-dot{0%,60%,100%{opacity:.2}30%{opacity:1}}.gs-login-dots span{animation:gs-login-dot 1.2s infinite}.gs-login-dots span:nth-child(2){animation-delay:.2s}.gs-login-dots span:nth-child(3){animation-delay:.4s}`}</style>
      <div style={{ width: 40, height: 40, borderRadius: '50%', border: '4px solid #dbeafe', borderTopColor: BLUE, animation: 'gs-login-spin 0.9s linear infinite' }} />
      <div style={{ fontSize: 18, fontWeight: 800, color: '#111827', letterSpacing: '-0.3px' }}>
        로그인 중입니다<span className="gs-login-dots"><span>.</span><span>.</span><span>.</span></span>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <div>
      {loginCover}
      <div style={bare ? {} : { border: '1px solid #e2e8f0', borderRadius: 16, padding: '28px 24px 24px', background: '#fff' }}>
        {mode === 'login' && (
          <form onSubmit={doLogin} aria-label="공실뉴스 이메일 로그인" noValidate>
            <div style={field}>
              <label htmlFor="gs-login-email" style={label}>이메일 (아이디)</label>
              <input id="gs-login-email" name="email" type="email" autoComplete="username" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} onFocus={focus} onBlur={blur} placeholder="예) hong123@naver.com" style={input} />
            </div>
            <div style={{ ...field, position: 'relative' }}>
              <label htmlFor="gs-login-pw" style={label}>비밀번호</label>
              <input id="gs-login-pw" name="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} onFocus={focus} onBlur={blur} style={{ ...input, paddingRight: 90 }} />
              {pwToggle}
            </div>
            {msg}
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#475569', marginBottom: 14, cursor: 'pointer' }}>
              <input type="checkbox" checked={saveId} onChange={e => setSaveId(e.target.checked)} style={{ width: 16, height: 16, accentColor: BLUE }} />
              아이디 저장
            </label>
            <button type="submit" disabled={busy} style={mainBtn}>{busy ? '확인 중…' : '로그인'}</button>
          </form>
        )}

        {mode === 'signup' && (
          confirmSignup ? (
            <div>
              <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginBottom: 14 }}>이 주소가 맞나요?</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: BLUE, wordBreak: 'break-all', background: '#eff6ff', borderRadius: 10, padding: '14px 16px', marginBottom: 12 }}>{email.trim().toLowerCase()}</div>
              <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.7, marginBottom: 18 }}>이 주소가 아이디예요. 비밀번호를 잊으면 이 주소로 임시 비밀번호를 보내 드려요.</div>
              {msg}
              <button type="button" onClick={doSignup} disabled={busy} style={mainBtn}>{busy ? '가입하는 중…' : '맞아요, 가입하기'}</button>
              <button type="button" onClick={() => setConfirmSignup(false)} disabled={busy} style={{ ...mainBtn, background: '#fff', color: '#475569', border: '1px solid #cbd5e1', marginTop: 8 }}>주소 고칠게요</button>
            </div>
          ) : (
            <form onSubmit={checkSignup} aria-label="공실뉴스 이메일 회원가입" noValidate autoComplete="off">
              {/* 크롬 "강력한 비밀번호 제안"(자동으로 비밀번호 만들어 주는 창)이 안 뜨게 — autoComplete off (2026-12-12 사장님) */}
              <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginBottom: 20 }}>이메일로 회원가입</div>
              <div style={field}>
                <label htmlFor="gs-signup-email" style={label}>이메일 (아이디가 돼요)</label>
                <input id="gs-signup-email" name="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} onFocus={focus} onBlur={blur} placeholder="예) hong123@naver.com" style={input} />
              </div>
              <div style={{ ...field, position: 'relative' }}>
                <label htmlFor="gs-signup-pw" style={label}>비밀번호 (6자 이상)</label>
                <input id="gs-signup-pw" name="gs-signup-pw" type={showPw ? 'text' : 'password'} autoComplete="off" data-lpignore="true" value={pw} onChange={e => setPw(e.target.value)} onFocus={focus} onBlur={blur} style={{ ...input, paddingRight: 90 }} />
                {pwToggle}
              </div>
              <div style={field}>
                <label htmlFor="gs-signup-pw2" style={label}>비밀번호 한 번 더</label>
                <input id="gs-signup-pw2" name="gs-signup-pw2" type={showPw ? 'text' : 'password'} autoComplete="off" data-lpignore="true" value={pw2} onChange={e => setPw2(e.target.value)} onFocus={focus} onBlur={blur} style={input} />
              </div>
              {msg}
              <button type="submit" disabled={busy} style={mainBtn}>다음</button>
              <div style={{ textAlign: 'center', marginTop: 14 }}>
                <button type="button" onClick={() => go('login')} style={linkBtn}>← 로그인으로 돌아가기</button>
              </div>
            </form>
          )
        )}

        {mode === 'reset' && (
          <form onSubmit={doReset} aria-label="공실뉴스 비밀번호 찾기" noValidate>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginBottom: 8 }}>비밀번호 찾기</div>
            <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.7, marginBottom: 20 }}>가입한 이메일을 넣으면 그 메일로 임시 비밀번호를 보내 드려요.</div>
            <div style={field}>
              <label htmlFor="gs-reset-email" style={label}>가입한 이메일</label>
              <input id="gs-reset-email" name="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} onFocus={focus} onBlur={blur} placeholder="예) hong123@naver.com" style={input} />
            </div>
            {msg}
            <button type="submit" disabled={busy} style={mainBtn}>{busy ? '보내는 중…' : '임시 비밀번호 받기'}</button>
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button type="button" onClick={() => go('login')} style={linkBtn}>← 로그인으로 돌아가기</button>
            </div>
          </form>
        )}
      </div>

      {/* 아이디 찾기 | 비밀번호 찾기 | 회원가입 */}
      <div style={{ textAlign: 'center', marginTop: 18 }}>
        <button type="button" onClick={onFindId} style={linkBtn}>아이디 찾기</button>
        {sep}
        <button type="button" onClick={() => go('reset')} style={{ ...linkBtn, ...(mode === 'reset' ? { color: BLUE, fontWeight: 700 } : {}) }}>비밀번호 찾기</button>
        {sep}
        <button type="button" onClick={() => go('signup')} style={{ ...linkBtn, color: BLUE, fontWeight: 700 }}>회원가입</button>
      </div>

      {/* 간편 로그인 — 카카오·구글 (추천) */}
      <div style={{ marginTop: 26, paddingTop: 20, borderTop: '1px solid #f1f5f9', textAlign: 'center' }}>
        <div style={{ fontSize: 13, color: '#475569', fontWeight: 700, marginBottom: 14 }}>
          간편 로그인 <span style={{ background: BLUE, color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 7px', borderRadius: 10, marginLeft: 4, verticalAlign: 'middle' }}>추천</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 28 }}>
          <button type="button" onClick={() => onOAuth('kakao')} disabled={!!oauthLoading} aria-label="카카오 계정으로 로그인" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', opacity: oauthLoading && oauthLoading !== 'kakao' ? 0.5 : 1 }}>
            <span style={{ width: 50, height: 50, borderRadius: '50%', background: '#FEE500', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px' }}>
              <svg width="24" height="24" viewBox="0 0 24 24"><path fill="#3C1E1E" d="M12 3C6.48 3 2 6.36 2 10.44c0 2.62 1.75 4.93 4.38 6.24l-1.12 4.16c-.1.36.3.65.6.44l4.94-3.26c.39.04.79.06 1.2.06 5.52 0 10-3.36 10-7.64C22 6.36 17.52 3 12 3z"/></svg>
            </span>
            <span style={{ fontSize: 12, color: '#475569' }}>{oauthLoading === 'kakao' ? '연결 중…' : '카카오'}</span>
          </button>
          <button type="button" onClick={() => onOAuth('google')} disabled={!!oauthLoading} aria-label="구글 계정으로 로그인" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', opacity: oauthLoading && oauthLoading !== 'google' ? 0.5 : 1 }}>
            <span style={{ width: 50, height: 50, borderRadius: '50%', background: '#fff', border: '1px solid #d4d4d8', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px', boxSizing: 'border-box' }}>
              <svg width="22" height="22" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              </svg>
            </span>
            <span style={{ fontSize: 12, color: '#475569' }}>{oauthLoading === 'google' ? '연결 중…' : '구글'}</span>
          </button>
        </div>
      </div>

      {/* 로그인이 안 될 때 — 한 줄만 작게 */}
      <div style={{ textAlign: 'center', marginTop: 18, fontSize: 12, color: '#94a3b8' }}>
        로그인이 안 되세요?{' '}
        <button type="button" onClick={openKakaoChat} style={{ ...linkBtn, fontSize: 12, textDecoration: 'underline' }}>카카오톡 상담</button>
        {' · '}
        <a href={inquiryHref} style={{ color: '#64748b', textDecoration: 'underline' }}>1:1 문의 남기기</a>
      </div>

      {/* 가입 안내 — 화면엔 안 보이고 글로만 (개인 비서 앱·화면 읽기 프로그램이 읽고 따라 하게, 2026-12-12 사장님: 화면은 짧게) */}
      <section aria-label="공실뉴스 회원가입 안내" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>
        회원가입 안내: 1) [회원가입]을 누릅니다. 2) 이메일 주소(아이디), 비밀번호 6자 이상, 비밀번호 한 번 더를 넣고 [다음] → [맞아요, 가입하기]를 누릅니다. 인증번호는 없습니다.
        3) 이어서 나오는 창에 이름, 휴대폰 번호를 넣고 필수 약관 2개에 동의하면 가입이 끝납니다.
        비밀번호를 잊으면 [비밀번호 찾기] → 가입한 이메일로 임시 비밀번호가 옵니다. 이메일을 잊으면 [아이디 찾기] → 이름과 휴대폰 번호로 찾습니다.
        구글·카카오 계정이 있으면 간편 로그인으로도 가입·로그인됩니다.
      </section>

      {/* 닫힐 때 이동은 창이 직접 한다 — 축하 화면 → [부동산회원 전환 신청하기]는 정보설정, [다음에]는 새로고침(→ 가던 곳). 여기서 또 옮기면 서로 엉킨다 */}
      <SignupCompleteModal isOpen={!!complete} onClose={() => setComplete(null)} email={complete?.email} name="" />
    </div>
  );
}
