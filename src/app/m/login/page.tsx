'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import SignupCompleteModal from '@/components/SignupCompleteModal';
import EmailLoginBox from '@/components/auth/EmailLoginBox';

function MobileLoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnToParam = searchParams.get('returnTo') || '/m';

  // 🔒 이미 로그인된 상태면 로그인 폼을 보여주지 않고 즉시 returnTo로 이동
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [orphan, setOrphan] = useState<{ email: string; name: string } | null>(null);

  useEffect(() => {
    const checkExistingSession = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (data?.user) {
          // 회원 줄까지 있어야 "이미 로그인됨"으로 돌려보낸다 (2026-11-20, PC /login 과 같게)
          const { data: member, error: memberErr } = await supabase
            .from('members').select('id').eq('id', data.user.id).maybeSingle();
          if (member) {
            router.replace(returnToParam);
            return;
          }
          if (!memberErr) {
            // 회원 줄 없음 → 이 자리에서 가입 마무리 (completeMemberSignup 이 줄을 새로 만든다)
            setOrphan({ email: data.user.email || '', name: data.user.user_metadata?.full_name || data.user.user_metadata?.name || '' });
          }
          // 조회 실패(통신 등)면 되돌리지 않고 로그인 화면을 보여 준다
        }
      } catch (e) {
        // 세션 확인 실패 시 로그인 폼 표시
      }
      setIsCheckingAuth(false);
    };
    checkExistingSession();
  }, [router, returnToParam]);

  // ?find=1 — 모바일 메뉴의 [아이디 찾기]로 왔을 때 바로 찾기 화면 (2026-12-12)
  const [showFindAccount, setShowFindAccount] = useState(searchParams.get('find') === '1');
  const [findName, setFindName] = useState('');
  const [findPhone, setFindPhone] = useState('');
  const [findResult, setFindResult] = useState<{ found: boolean; email?: string; provider?: string; others?: { email: string; provider: string }[] } | null>(null);
  const [findLoading, setFindLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'kakao' | 'naver' | null>(null);

  const handleOAuthLogin = async (providerName: 'google' | 'kakao' | 'naver') => {
    if (oauthLoading) return;
    setOauthLoading(providerName);
    try {
      const supabase = createClient();
      const returnTo = encodeURIComponent(returnToParam);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: providerName as any,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?from=mobile&returnTo=${returnTo}`,
        },
      });
      if (error) throw error;
      // 성공 시 외부 리다이렉트로 페이지가 전환되므로 로딩 상태를 유지한다
    } catch (err: any) {
      console.error(err);
      alert('로그인 오류: ' + (err?.message || String(err)));
      setOauthLoading(null);
    }
  };

  const handleFindAccount = async () => {
    if (!findName.trim() || !findPhone.trim()) return;
    setFindLoading(true);
    setFindResult(null);
    try {
      const res = await fetch(`/api/find-account?name=${encodeURIComponent(findName)}&phone=${encodeURIComponent(findPhone)}`);
      const data = await res.json();
      setFindResult(data);
    } catch {
      setFindResult({ found: false });
    }
    setFindLoading(false);
  };

  const providerLabel = (p?: string) => {
    if (p === 'kakao') return '카카오';
    if (p === 'naver') return '네이버';
    if (p === 'email') return '이메일 로그인';
    return 'Google';
  };

  const providerColor = (p?: string) => {
    if (p === 'kakao') return '#FEE500';
    if (p === 'naver') return '#03C75A';
    return '#fff';
  };

  // 인증 확인 중이면 아무것도 표시하지 않음 (깜빡임 방지)
  if (isCheckingAuth) {
    return (
      <div style={{ minHeight: '85vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Pretendard', -apple-system, sans-serif" }}>
        <div style={{ color: '#94a3b8', fontSize: 14 }}>로딩 중...</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '85vh', padding: '24px 20px', fontFamily: "'Pretendard', -apple-system, sans-serif", background: '#ffffff', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      
      {showFindAccount ? (
        /* Account Search Mode */
        <div>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1e293b', margin: '0 0 6px' }}>계정 찾기</h2>
            <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>가입 시 입력한 이름과 연락처를 입력해 주세요.</p>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 6, display: 'block' }}>이름</label>
            <input 
              type="text" 
              value={findName} 
              onChange={e => setFindName(e.target.value)} 
              placeholder="이름 입력"
              style={{ width: '100%', padding: '12px 14px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, boxSizing: 'border-box', outline: 'none', fontFamily: 'inherit' }} 
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 6, display: 'block' }}>연락처</label>
            <input 
              type="tel" 
              value={findPhone} 
              onChange={e => {
                let val = e.target.value.replace(/[^0-9]/g, '');
                if (val.length > 3 && val.length <= 7) val = val.slice(0, 3) + '-' + val.slice(3);
                else if (val.length > 7) val = val.slice(0, 3) + '-' + val.slice(3, 7) + '-' + val.slice(7, 11);
                setFindPhone(val);
              }} 
              placeholder="010-0000-0000" 
              maxLength={13}
              style={{ width: '100%', padding: '12px 14px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, boxSizing: 'border-box', outline: 'none', fontFamily: 'inherit' }} 
            />
          </div>

          <button 
            onClick={handleFindAccount} 
            disabled={findLoading}
            style={{ width: '100%', padding: '13px 0', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', marginBottom: 12 }}
          >
            {findLoading ? '조회 중...' : '계정 찾기'}
          </button>

          {findResult && (
            <div style={{ padding: '14px', borderRadius: 8, background: findResult.found ? '#f0fdf4' : '#fef2f2', border: `1px solid ${findResult.found ? '#bbf7d0' : '#fecaca'}`, marginBottom: 14 }}>
              {findResult.found ? (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 13, color: '#166534', fontWeight: 700, marginBottom: 8 }}>✅ 회원 정보를 찾았습니다!</div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 20, background: providerColor(findResult.provider), border: '1px solid #ddd', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: findResult.provider === 'naver' ? '#fff' : '#333' }}>
                      {providerLabel(findResult.provider)}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>{findResult.email}</div>
                  {(findResult.others || []).map((o, i) => (
                    <div key={i} style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>{o.email} <span style={{ color: '#94a3b8' }}>({providerLabel(o.provider)})</span></div>
                  ))}
                  {(findResult.others || []).length > 0 && <div style={{ fontSize: 11, color: '#b45309', marginTop: 6 }}>이 번호로 가입된 계정이 여러 개예요. 쓰시던 계정 하나로 로그인해 주세요.</div>}
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>{findResult.provider === 'email' ? '이 이메일과 비밀번호로 로그인해 주세요. 비밀번호를 잊으셨다면 [비밀번호 찾기]를 누르세요.' : '위 소셜 계정으로 로그인해 주세요.'}</div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', fontSize: 13, color: '#991b1b', fontWeight: 600 }}>
                  ❌ 일치하는 회원 정보가 없습니다.
                </div>
              )}
            </div>
          )}

          <button 
            onClick={() => { setShowFindAccount(false); setFindResult(null); }}
            style={{ width: '100%', padding: '11px 0', background: 'none', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13.5, color: '#475569', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}
          >
            ← 뒤로 돌아가기
          </button>
        </div>
      ) : (
        /* Main Login Mode */
        <div>
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            {/* Logo */}
            <div style={{ width: 64, height: 64, borderRadius: '50%', border: '1px solid #eee', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="24" cy="24" r="24" fill="#222222" />
                <circle cx="24" cy="24" r="16" fill="#FFFFFF" />
                <path d="M19 15.34L34 24L19 32.66Z" fill="#fbbf24" stroke="#222222" strokeWidth="3" />
              </svg>
            </div>

            <h3 style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', margin: 0, letterSpacing: '-0.5px' }}>공실뉴스 로그인</h3>
          </div>

          {/* 이메일·비밀번호 먼저, 간편 로그인(카카오·구글)은 아래 — 네이버식 (2026-12-12 사장님) */}
          <EmailLoginBox
            returnTo={returnToParam}
            onOAuth={(p) => handleOAuthLogin(p)}
            oauthLoading={oauthLoading}
            onFindId={() => { setShowFindAccount(true); setFindResult(null); }}
            inquiryHref="/m/newsrealty/guide/inquiry"
          />
        </div>
      )}

      <div style={{ marginTop: 32, paddingTop: 14, borderTop: '1px solid #f1f5f9', textAlign: 'center', fontSize: 12, color: '#cbd5e1' }}>
        공실뉴스 고객센터
      </div>

      {/* ===== Membership Guide & Workflow (Clean & Premium Theme) ===== */}
      <div style={{ marginTop: 20 }}>
        <div style={{ 
          background: '#f8fafc', 
          border: '1px solid #e2e8f0', 
          borderRadius: 12, 
          padding: '14px 16px', 
          fontSize: '12px', 
          lineHeight: '1.6', 
          color: '#475569' 
        }}>
          <div style={{ marginBottom: 6, display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#1e293b', flexShrink: 0 }}>· 일반회원 :</span>
            <span>공실등록 3건 무료, 경공매 열람 가능, <span style={{ fontWeight: 600, color: '#64748b' }}>공동중개 열람 불가</span></span>
          </div>
          <div style={{ marginBottom: 10, display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#1e293b', flexShrink: 0 }}>· 부동산회원 :</span>
            <span>공동중개 3건 등록 무료, 경공매 열람 가능, <span style={{ fontWeight: 600, color: '#1e293b' }}>공동중개 열람 가능</span></span>
          </div>
          
          <div style={{ borderTop: '1px dashed #e2e8f0', paddingTop: 8, fontSize: '10.5px', color: '#64748b', wordBreak: 'keep-all' }}>
            <strong style={{ color: '#1e293b', marginRight: 4 }}>부동산 회원가입 절차:</strong><br />
            회원가입 ➔ 관리자페이지 ➔ 정보설정 ➔ 중개소 가입 및 서류 제출 ➔ 승인완료
          </div>
        </div>
      </div>
      <SignupCompleteModal isOpen={!!orphan} onClose={() => setOrphan(null)} email={orphan?.email} name={orphan?.name} />
    </div>
  );
}

export default function MobileLoginPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center', fontFamily: 'sans-serif', color: '#888' }}>로딩 중...</div>}>
      <MobileLoginClient />
    </Suspense>
  );
}
