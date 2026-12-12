'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createClient } from '@/utils/supabase/client';
import EmailLoginBox from '@/components/auth/EmailLoginBox';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'signup' | 'login';
  onGoogleClick?: () => void;
}

export default function AuthModal({ isOpen, onClose, initialTab = 'signup', onGoogleClick }: AuthModalProps) {
  const [activeTab, setActiveTab] = useState<'signup' | 'login'>(initialTab);
  const [mounted, setMounted] = useState(false);
  const [showFindAccount, setShowFindAccount] = useState(false);
  const [findName, setFindName] = useState('');
  const [findPhone, setFindPhone] = useState('');
  const [findResult, setFindResult] = useState<{ found: boolean; email?: string; provider?: string; others?: { email: string; provider: string }[] } | null>(null);
  const [findLoading, setFindLoading] = useState(false);
  const [memberType, setMemberType] = useState<'broker' | null>(null);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'kakao' | 'naver' | null>(null);

  useEffect(() => {
    if (isOpen && typeof window !== 'undefined') {
      const saved = localStorage.getItem('signup_member_type') as any;
      if (saved === 'broker') {
        setMemberType(saved);
      } else {
        setMemberType(null);
      }
    }
  }, [isOpen]);

  const handleOAuthLogin = async (providerName: 'google' | 'kakao' | 'naver') => {
    if (oauthLoading) return;
    setOauthLoading(providerName);
    try {
      const supabase = createClient();
      const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: providerName as any,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?returnTo=${returnTo}`,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      console.error(err);
      alert('로그인 오류: ' + (err?.message || String(err)));
      setOauthLoading(null);
    }
  };

  useEffect(() => {
    setMounted(true);
    if (isOpen) {
      setActiveTab(initialTab);
      setShowFindAccount(false);
      setFindResult(null);
      setFindName('');
      setFindPhone('');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen, initialTab]);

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

  if (!isOpen || !mounted) return null;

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

  const modalContent = (
    <div
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        width: '100vw', height: '100vh', zIndex: 99999999,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, boxSizing: 'border-box',
      }}
    >
      <style>{`.oauth-loading-dots span { opacity: 0.25; animation: auth-dot 1.2s infinite; } .oauth-loading-dots span:nth-child(2) { animation-delay: 0.2s; } .oauth-loading-dots span:nth-child(3) { animation-delay: 0.4s; } @keyframes auth-dot { 0%, 60%, 100% { opacity: 0.25; } 30% { opacity: 1; } }`}</style>
      <div onClick={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} />

      <div style={{ position: 'relative', background: '#fff', width: 440, maxWidth: '100%', borderRadius: 8, boxShadow: '0 25px 60px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', overflow: 'hidden', maxHeight: '90vh' }}>
        {/* 닫기 */}
        <button onClick={onClose} style={{ position: 'absolute', top: 16, right: 20, background: 'none', border: 'none', fontSize: 24, color: '#aaa', cursor: 'pointer', zIndex: 10, lineHeight: 1, padding: 0 }}>✕</button>

        <div style={{ overflowY: 'auto', flex: 1 }}>

          {/* ━━━ 계정 찾기 모드 ━━━ */}
          {showFindAccount ? (
            <div style={{ padding: '28px 32px 24px' }}>
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#f0f4ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1e56a0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 900, color: '#111', margin: '0 0 6px' }}>계정 찾기</h3>
                <p style={{ fontSize: 13, color: '#888', margin: 0 }}>가입 시 입력한 이름과 연락처를 입력해 주세요.</p>
              </div>

              <label style={{ fontSize: 13, fontWeight: 700, color: '#333', marginBottom: 6, display: 'block' }}>이름</label>
              <input type="text" value={findName} onChange={e => setFindName(e.target.value)} placeholder="이름 입력"
                style={{ width: '100%', padding: '10px 14px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, marginBottom: 14, boxSizing: 'border-box', outline: 'none', fontFamily: 'inherit' }} />

              <label style={{ fontSize: 13, fontWeight: 700, color: '#333', marginBottom: 6, display: 'block' }}>연락처</label>
              <input type="tel" value={findPhone} onChange={e => {
                let val = e.target.value.replace(/[^0-9]/g, '');
                if (val.length > 3 && val.length <= 7) val = val.slice(0, 3) + '-' + val.slice(3);
                else if (val.length > 7) val = val.slice(0, 3) + '-' + val.slice(3, 7) + '-' + val.slice(7, 11);
                setFindPhone(val);
              }} placeholder="010-0000-0000" maxLength={13}
                style={{ width: '100%', padding: '10px 14px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, marginBottom: 20, boxSizing: 'border-box', outline: 'none', fontFamily: 'inherit' }} />

              <button onClick={handleFindAccount} disabled={findLoading}
                style={{ width: '100%', padding: '12px 0', background: '#1e56a0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', marginBottom: 16 }}>
                {findLoading ? '조회 중...' : '계정 찾기'}
              </button>

              {/* 결과 표시 */}
              {findResult && (
                <div style={{ padding: '16px', borderRadius: 8, background: findResult.found ? '#f0fdf4' : '#fef2f2', border: `1px solid ${findResult.found ? '#bbf7d0' : '#fecaca'}`, marginBottom: 16 }}>
                  {findResult.found ? (
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 14, color: '#166534', fontWeight: 700, marginBottom: 8 }}>✅ 회원 정보를 찾았습니다!</div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 20, background: providerColor(findResult.provider), border: '1px solid #ddd', marginBottom: 8 }}>
                        <span style={{ fontSize: 14, fontWeight: 800, color: findResult.provider === 'naver' ? '#fff' : '#333' }}>
                          {providerLabel(findResult.provider)}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>{findResult.email}</div>
                      {(findResult.others || []).map((o, i) => (
                        <div key={i} style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>{o.email} <span style={{ color: '#94a3b8' }}>({providerLabel(o.provider)})</span></div>
                      ))}
                      {(findResult.others || []).length > 0 && <div style={{ fontSize: 11, color: '#b45309', marginTop: 6 }}>이 번호로 가입된 계정이 여러 개예요. 쓰시던 계정 하나로 로그인해 주세요.</div>}
                      <div style={{ fontSize: 12, color: '#999', marginTop: 8 }}>{findResult.provider === 'email' ? '이 이메일과 비밀번호로 로그인해 주세요. 비밀번호를 잊으셨다면 [비밀번호 찾기]를 누르세요.' : '위 소셜 계정으로 로그인해 주세요.'}</div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', fontSize: 14, color: '#991b1b', fontWeight: 600 }}>
                      ❌ 일치하는 회원 정보가 없습니다.
                    </div>
                  )}
                </div>
              )}

              <button onClick={() => { setShowFindAccount(false); setFindResult(null); }}
                style={{ width: '100%', padding: '10px 0', background: 'none', border: '1px solid #ddd', borderRadius: 8, fontSize: 13, color: '#666', cursor: 'pointer', fontFamily: 'inherit' }}>
                ← 뒤로 돌아가기
              </button>
            </div>
          ) : (
            /* ━━━ 일반 모드 (회원가입/로그인) ━━━ */
            <div style={{ padding: '32px 28px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <h3 style={{ fontSize: 20, fontWeight: 900, color: '#111', textAlign: 'center', margin: '0 0 20px 0', letterSpacing: '-0.3px' }}>공실뉴스 로그인</h3>
              {/* 이메일·비밀번호 먼저, 간편 로그인(카카오·구글)은 아래 — 네이버식 (2026-12-12 사장님) */}
              <div style={{ width: '100%' }}>
                <EmailLoginBox
                  returnTo={typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/'}
                  onOAuth={(p) => handleOAuthLogin(p)}
                  oauthLoading={oauthLoading}
                  onFindId={() => { setShowFindAccount(true); setFindResult(null); }}
                  inquiryHref="/newsrealty/guide/inquiry"
                />
              </div>
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div style={{ borderTop: '1px solid #eee', padding: '14px 0', textAlign: 'center', fontSize: 12, color: '#888', cursor: 'pointer', background: '#fff' }}>
          고객센터
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
