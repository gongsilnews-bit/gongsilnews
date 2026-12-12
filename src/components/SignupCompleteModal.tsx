'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { createClient } from '@/utils/supabase/client';
import { useRouter } from 'next/navigation';
import { completeMemberSignup, discardIncompleteSignup } from '@/app/actions/member';
import { KAKAO_CHAT_URL } from '@/utils/kakaoChat';

interface SignupCompleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  email?: string;
  name?: string;
}

export default function SignupCompleteModal({ isOpen, onClose, email = '', name = '' }: SignupCompleteModalProps) {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  
  const [step, setStep] = useState<1 | 2>(1);
  const [formData, setFormData] = useState({
    email: email,
    name: name,
    phone: '',
  });

  const [agreements, setAgreements] = useState({
    terms: false,
    privacy: false,
  });
  // 선택 — 광고성 정보 수신 동의 (기본 꺼짐, 2026-11-09)
  const [mkt, setMkt] = useState({ sms: false, kakao: false });
  // [모두 동의합니다] = 필수 2개 + 선택 2개(문자·카카오톡)까지 (2026-12-12 사장님)
  const agreeAll = agreements.terms && agreements.privacy && mkt.sms && mkt.kakao;

  const [expandedTerms, setExpandedTerms] = useState<string | null>(null);

  const [memberType, setMemberType] = useState<'broker' | null>(null);
  // 같은 휴대폰 번호로 가입한 계정이 이미 있을 때 (2026-12-12 한 사람 한 계정)
  const [phoneTaken, setPhoneTaken] = useState<{ email: string; provider: string } | null>(null);
  const [leaving, setLeaving] = useState(false);
  // 단추는 맨 아래라 안내가 안 보일 수 있다 — 안내 칸으로 올려 준다
  React.useEffect(() => {
    if (phoneTaken) document.getElementById('phone-taken-box')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [phoneTaken]);

  React.useEffect(() => {
    setMounted(true);
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setFormData(prev => ({ ...prev, email: email || '', name: name || '' }));
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('signup_member_type') as any;
        if (saved === 'broker') {
          setMemberType(saved);
        } else {
          setMemberType(null);
        }
      }
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen, email, name]);

  const handleAgreeAll = () => {
    const next = !agreeAll;
    setAgreements({ terms: next, privacy: next });
    setMkt({ sms: next, kakao: next });
  };

  const handleAgreement = (key: 'terms' | 'privacy') => {
    setAgreements(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleExpand = (key: string) => {
    setExpandedTerms(expandedTerms === key ? null : key);
  };

  // 전화번호 자동 하이픈 (-) 포맷터
  const handlePhoneInput = (val: string) => {
    let num = val.replace(/[^0-9]/g, '');
    if (num.length > 3 && num.length <= 7) {
      num = `${num.slice(0, 3)}-${num.slice(3)}`;
    } else if (num.length > 7 && num.length <= 11) {
      num = `${num.slice(0, 3)}-${num.slice(3, 7)}-${num.slice(7, 11)}`;
    } else if (num.length > 11) {
      num = `${num.slice(0, 3)}-${num.slice(3, 7)}-${num.slice(7, 11)}`;
    }
    setFormData(prev => ({ ...prev, phone: num }));
  };

  // 폼 제출 (회원가입 최종 처리)
  const handleSubmit = async () => {
    if (!agreements.terms || !agreements.privacy) return alert("필수 약관에 모두 동의해 주세요.");
    if (!formData.name.trim() || !formData.phone.trim()) return alert("이름과 연락처를 필수로 입력해 주세요.");

    setLoading(true);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("현재 로그인된 세션이 없습니다. 페이지를 새로고침한 후 다시 시도해 주세요.");

      // 서버 액션으로 안전하게 members 테이블 업데이트 (RLS 권한 제약 우회)
      const res = await completeMemberSignup({
        userId: user.id,
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email: formData.email || user.email || '',
        marketingSms: mkt.sms,
        marketingKakao: mkt.kakao,
      });

      if (!res.success) {
        if ('phoneTaken' in res && res.phoneTaken) { setPhoneTaken(res.phoneTaken); return; }
        throw new Error(res.error || "가입 완료 처리에 실패했습니다.");
      }

      // 2. 가입 완료 후 Step 2 화면으로 이동 (부동산 회원 전환 유도)
      setStep(2);

    } catch (err: any) {
      alert("❌ 처리 중 에러가 발생했습니다: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  /** [가입된 계정으로 로그인] — 방금 만든 빈 계정은 지우고 로그아웃한 뒤 로그인 화면으로 */
  const goExistingAccount = async () => {
    setLeaving(true);
    try { await discardIncompleteSignup(); } catch {}
    try { await createClient().auth.signOut(); } catch {}
    const m = window.location.pathname.startsWith('/m') || window.innerWidth <= 768;
    window.location.href = m ? '/m/login' : '/login';
  };

  if (!isOpen || !mounted) return null;
  const mobileView = typeof window !== 'undefined' && (window.location.pathname.startsWith('/m') || window.innerWidth <= 768);

  if (step === 2) {
    // 모바일 화면(/m…)에서 가입했으면 PC 창 너비여도 모바일 정보설정으로 (2026-12-12 사장님: /m 에서 가입 → PC 화면이 나오던 것)
    const isMobile = typeof window !== 'undefined' && (window.location.pathname.startsWith('/m') || window.innerWidth <= 768);
    
    return createPortal(
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh', zIndex: 99999999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, boxSizing: 'border-box' }}>
        <div onClick={() => { onClose(); window.location.reload(); }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} />
        <div style={{ position: 'relative', background: '#fff', width: 520, maxWidth: '100%', borderRadius: 14, boxShadow: '0 25px 60px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflow: 'hidden' }}>
          <div style={{ overflowY: 'auto', padding: '40px 36px 36px', flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
            <h2 style={{ fontSize: 24, fontWeight: 900, color: '#111', margin: '0 0 16px 0' }}>
              {memberType === 'broker' ? '부동산 회원 승인 신청' : '가입이 완료되었습니다!'}
            </h2>
            <p style={{ fontSize: 15, color: '#444', lineHeight: 1.6, marginBottom: 28, wordBreak: 'keep-all' }}>
              {memberType === 'broker' ? (
                '가입을 환영합니다! 공동중개망 이용 및 100% 무료 공실 광고를 등록하기 위해 부동산 회원 승인이 필요합니다.'
              ) : (
                '환영합니다! 이제 공실뉴스의 일반회원 서비스를 이용하실 수 있습니다.'
              )}
            </p>

            {memberType === 'broker' ? (
              <div style={{ background: '#f4f6fa', borderRadius: 12, padding: '24px 20px', marginBottom: 28 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#1e56a0', marginTop: 0, marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  필수 서류 제출 안내 🏡
                </h3>
                <p style={{ fontSize: 14, color: '#555', lineHeight: 1.6, margin: 0, wordBreak: 'keep-all' }}>
                  정상적인 공동중개 권한 부여를 위해<br/>
                  <strong style={{color: '#111'}}>사업자등록증</strong> 또는 <strong style={{color: '#111'}}>개설등록증</strong> 서류가 필요합니다.<br/>
                  제출하시면 신속히 확인하여 승인해 드립니다!
                </p>
              </div>
            ) : (
              <div style={{ background: '#f4f6fa', borderRadius: 12, padding: '24px 20px', marginBottom: 28 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#1e56a0', marginTop: 0, marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  혹시 부동산(중개사)이신가요? 🏡
                </h3>
                <p style={{ fontSize: 14, color: '#555', lineHeight: 1.6, margin: 0, wordBreak: 'keep-all' }}>
                  부동산회원으로 전환하시고 승인 신청을 하시면<br/>
                  <strong style={{color: '#111'}}>100% 무료 공동중개 공실광고 등록</strong> 등<br/>
                  중개사를 위한 특별한 혜택을 누리실 수 있습니다!
                </p>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button 
                onClick={() => {
                  // 부동산회원 전환 → 정보설정의 [부동산정보] 입력 탭으로 바로 (PC·모바일 같게, 2026-12-12 사장님)
                  //  PC 정보설정은 이 표시(broker) + tab=agency 일 때 전환 신청 단추 없이 바로 부동산정보 탭을 연다
                  try { localStorage.setItem('signup_member_type', 'broker'); } catch {}
                  onClose(); router.push(isMobile ? '/m/admin/settings?tab=agency' : '/user_admin?menu=settings&tab=agency');
                }} 
                style={{ width: '100%', padding: '16px 0', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 800, cursor: 'pointer', transition: 'background 0.2s', boxShadow: '0 4px 6px rgba(245,158,11,0.2)' }} 
                onMouseEnter={(e) => e.currentTarget.style.background = "#d97706"} 
                onMouseLeave={(e) => e.currentTarget.style.background = "#f59e0b"}
              >
                {memberType === 'broker' ? '지금 사업자등록증 제출하러 가기 ✨' : '부동산회원 전환 신청하기 ✨'}
              </button>
              <button 
                onClick={() => { onClose(); window.location.reload(); }} 
                style={{ width: '100%', padding: '16px 0', background: '#f5f5f5', color: '#666', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: 'pointer', transition: 'background 0.2s' }} 
                onMouseEnter={(e) => e.currentTarget.style.background = "#ebebeb"} 
                onMouseLeave={(e) => e.currentTarget.style.background = "#f5f5f5"}
              >
                {memberType === 'broker' ? '다음에 제출할게요 (홈으로 가기)' : '다음에 할게요 (홈으로 가기)'}
              </button>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 14px',
    border: '1px solid #ddd',
    borderRadius: 6,
    fontSize: 14,
    color: '#333',
    outline: 'none',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
    background: '#fff',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 700,
    color: '#333',
    marginBottom: 6,
    display: 'block',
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
      <div
        onClick={onClose}
        style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
        }}
      />

      {/* 모달 박스 */}
      <div
        style={{
          position: 'relative', background: '#fff', width: 520, maxWidth: '100%',
          borderRadius: 14, boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
          display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflow: 'hidden',
        }}
      >
        <div style={{ overflowY: 'auto', padding: '36px 36px 24px', flex: 1 }}>
          <h2 style={{ fontSize: 22, fontWeight: 900, color: '#111', textAlign: 'center', margin: '0 0 6px 0' }}>
            공실뉴스 무료가입
          </h2>
          <p style={{ fontSize: 13, color: '#888', textAlign: 'center', margin: '0 0 28px 0', lineHeight: 1.5 }}>
            원활한 서비스 이용을 위해 필수 정보를 입력해 주세요.
          </p>

          <label style={labelStyle}>이메일 <span style={{ color: '#888', fontWeight: 400 }}>(확인완료)</span></label>
          <input type="email" value={formData.email} readOnly style={{ ...inputStyle, background: '#f5f5f5', color: '#999', marginBottom: 16 }} />

          <label style={labelStyle}>이름 <span style={{ color: '#e53e3e' }}>*</span><span style={{ color: '#9ca3af', fontSize: 12, fontWeight: 400, marginLeft: 6 }}>(ID/PW 찾을 때 꼭 필요해요. 실명으로 해 주세요)</span></label>
          <input type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder="이름을 입력해 주세요" style={{ ...inputStyle, marginBottom: 16 }} />

          <label style={labelStyle}>연락처 <span style={{ color: '#e53e3e' }}>*</span><span style={{ color: '#9ca3af', fontSize: 12, fontWeight: 400, marginLeft: 6 }}>(ID/PW 찾을 때 꼭 필요해요. 실제 휴대폰 번호로 등록하세요)</span></label>
          <input type="tel" value={formData.phone} onChange={e => { handlePhoneInput(e.target.value); setPhoneTaken(null); }} placeholder="010-0000-0000" style={{ ...inputStyle, marginBottom: 20 }} />

          {/* 같은 번호로 이미 가입한 계정 — 한 사람당 계정 하나 (2026-12-12 사장님) */}
          {phoneTaken && (
            <div id="phone-taken-box" style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: '16px 16px 14px', marginBottom: 20, textAlign: 'left' }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#9a3412', marginBottom: 6 }}>이 번호로 이미 가입된 계정이 있어요</div>
              <div style={{ fontSize: 14, color: '#111', fontWeight: 700, marginBottom: 4 }}>
                {phoneTaken.email}
                <span style={{ marginLeft: 6, fontSize: 12, fontWeight: 700, color: '#1e56a0', background: '#eff6ff', borderRadius: 10, padding: '2px 8px' }}>
                  {phoneTaken.provider === 'kakao' ? '카카오톡 가입' : phoneTaken.provider === 'google' ? '구글 가입' : phoneTaken.provider === 'naver' ? '네이버 가입' : '이메일 가입'}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: '#555', lineHeight: 1.6, marginBottom: 12, wordBreak: 'keep-all' }}>
                한 사람당 계정 하나만 쓸 수 있어요. 위 계정으로 로그인해 주세요. 지금 만들던 계정은 지워져요.
              </div>
              <button type="button" onClick={goExistingAccount} disabled={leaving}
                style={{ width: '100%', padding: '12px 0', borderRadius: 8, border: 'none', background: '#1e56a0', color: '#fff', fontSize: 14, fontWeight: 800, cursor: 'pointer', opacity: leaving ? 0.6 : 1 }}>
                {leaving ? '옮기는 중...' : '가입된 계정으로 로그인하기'}
              </button>
              <div style={{ fontSize: 12, color: '#777', marginTop: 10, lineHeight: 1.6, wordBreak: 'keep-all' }}>
                본인 번호인데 모르는 계정이라면{' '}
                <a href={KAKAO_CHAT_URL} target="_blank" rel="noopener noreferrer" style={{ color: '#1e56a0', fontWeight: 700 }}>카카오톡 상담</a>
                으로 말씀해 주세요.
              </div>
            </div>
          )}

          {/* ━━━ 약관 동의 ━━━ */}
          <div style={{ borderTop: '1px solid #eee', paddingTop: 20 }}>
            <div onClick={handleAgreeAll} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', marginBottom: 12, paddingBottom: 14, borderBottom: '2px solid #f1f5f9', userSelect: 'none' }}>
              <input type="checkbox" checked={agreeAll} onChange={() => {}} style={{ width: 18, height: 18, accentColor: '#1e56a0', cursor: 'pointer', marginTop: 2, flexShrink: 0, pointerEvents: 'none' }} />
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111' }}>모두 동의합니다.</div>
                <div style={{ fontSize: 11, color: '#999', marginTop: 4, lineHeight: 1.5 }}>
                  필수 약관과 선택(문자·카카오톡 받기)까지 모두 동의
                </div>
              </div>
            </div>

            {[
              {
                key: 'terms' as const,
                label: '[필수] 이용약관 동의',
                content: `제1조 (목적)
본 약관은 (주)공실뉴스(이하 "회사")가 운영하는 인터넷 사이트 "공실뉴스"(https://gongsil.net)에서 제공하는 부동산 정보 서비스, 공실 열람, 공동중개망 서비스, 뉴스 콘텐츠 및 관련 제반 서비스(이하 "서비스")의 이용 조건 및 절차에 관한 사항을 규정함을 목적으로 합니다.

제2조 (정의)
1. "서비스"란 회사가 제공하는 부동산 뉴스, 공실 열람, 공실광고 등록, 공동중개, 포인트 거래, 자료실, 특강 등 일체의 서비스를 말합니다.
2. "회원"이란 사이트에 회원가입을 한 자로서, 회사가 제공하는 서비스를 이용할 수 있는 자를 말합니다.
3. "부동산 회원"이란 공인중개사 자격을 보유하고 별도 인증을 거쳐 공동중개망을 이용하는 회원을 말합니다.

제3조 (이용 계약의 체결)
이용 계약은 이용자가 회원가입 시 본 약관에 동의하고, 회사가 이를 승낙함으로써 체결됩니다. 소셜 로그인 방식으로 진행되며 회사는 이름, 연락처 등의 필수 정보를 요청합니다.

제4조 (이용자의 의무)
회원은 타인의 정보를 도용하거나 허위 공실·매물 정보를 등록해서는 안 되며, 공인중개사법 및 관계 법령을 준수해야 합니다.`,
              },
              {
                key: 'privacy' as const,
                label: '[필수] 개인정보 수집 및 이용 동의',
                content: `1. 개인정보 수집 항목
- 필수항목: 이름, 이메일(소셜 계정 식별자), 휴대폰 번호, (부동산회원의 경우) 중개업소 상호명, 사업자/개설등록 정보

2. 개인정보의 수집 및 이용 목적
- 회원 가입 의사 확인, 회원 식별 및 본인 확인
- 공실 및 공동중개 매칭 알림 서비스 제공
- 고객 상담 및 민원 처리, 부정 이용 방지

3. 개인정보의 보유 및 이용 기간
- 회원 탈퇴 시까지 (단, 전자상거래 등 관계 법령에 따라 보존할 필요가 있는 경우 해당 법령이 정한 기간 동안 보관)

※ 귀하는 개인정보 수집 및 이용에 대한 동의를 거부할 권리가 있으나, 미동의 시 회원가입 및 서비스 이용이 제한됩니다.`,
              },
            ].map(item => (
              <div key={item.key} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input type="checkbox" checked={agreements[item.key]} onChange={() => handleAgreement(item.key)} style={{ width: 16, height: 16, accentColor: '#1e56a0', cursor: 'pointer', flexShrink: 0 }} />
                  <span onClick={() => handleAgreement(item.key)} style={{ fontSize: 13, color: '#444', flex: 1, cursor: 'pointer', userSelect: 'none' }}>{item.label}</span>
                  <button onClick={() => toggleExpand(item.key)} type="button" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#1e56a0', fontSize: 13, fontWeight: 700, padding: '0 4px', fontFamily: 'inherit' }}>
                    {expandedTerms === item.key ? '닫기 ▲' : '내용보기 ▼'}
                  </button>
                </div>
                {expandedTerms === item.key && (
                  <div style={{ marginTop: 8, marginLeft: 26, padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 11.5, color: '#475569', lineHeight: 1.65, maxHeight: 140, overflowY: 'auto', whiteSpace: 'pre-line' }}>
                    {item.content}
                    <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid #e2e8f0', textAlign: 'right' }}>
                      <a href={item.key === 'terms' ? '/terms' : '/com/privacy.html'} target="_blank" rel="noreferrer" style={{ color: '#1e56a0', textDecoration: 'underline', fontWeight: 700, fontSize: 11.5 }}>
                        전문 전체보기 ↗
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* 선택 — 광고성 정보 수신 동의 (2026-11-09) */}
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed #e5e7eb' }}>
              {([['sms', '[선택] 공실뉴스 소식·혜택 문자 받기'], ['kakao', '[선택] 카카오톡 받기']] as const).map(([k, label]) => (
                <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, cursor: 'pointer', userSelect: 'none' }}>
                  <input type="checkbox" checked={mkt[k]} onChange={() => setMkt(prev => ({ ...prev, [k]: !prev[k] }))} style={{ width: 16, height: 16, accentColor: '#1e56a0', cursor: 'pointer', flexShrink: 0 }} />
                  <span style={{ fontSize: 13, color: '#444' }}>{label}</span>
                </label>
              ))}
              <div style={{ marginLeft: 26, fontSize: 11, color: '#999' }}>광고성 정보 수신 동의 · 언제든 끌 수 있어요</div>
            </div>
          </div>
        </div>

        {/* 하단 버튼 */}
        {/* 모바일(/m 또는 좁은 화면)은 단추가 위, 서류 안내가 아래 (2026-12-12 사장님) */}
        <div style={{ padding: '16px 36px 24px', borderTop: '1px solid #f0f0f0', background: '#fff', display: 'flex', flexDirection: mobileView ? 'column-reverse' : 'column', gap: 12 }}>
          {/* 부동산회원 서류 안내 — PC는 버튼 바로 위, 모바일은 아래 (2026-12-12 사장님) */}
          <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, padding: '10px 12px', fontSize: 12.5, lineHeight: 1.65, color: '#7c2d12' }}>
            <b style={{ color: '#c2410c' }}>부동산회원은</b> 가입 뒤 <b>사업자등록증</b>과 <b>중개사무소 등록증</b>을 올려 주셔야 승인돼요.
            <div style={{ fontSize: 11.5, color: '#9a3412', marginTop: 2 }}>회원가입 → 관리자페이지 → 정보설정 → 중개소 가입·서류 제출 → 승인 완료</div>
          </div>
          <button
            onClick={handleSubmit}
            disabled={loading}
            style={{
              width: '100%', padding: '14px 0', background: loading ? '#999' : '#1e56a0', color: '#fff',
              border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 800, cursor: loading ? 'not-allowed' : 'pointer', transition: 'background 0.2s'
            }}
          >
            {loading ? '처리 중...' : '공실뉴스 무료로 시작하기 ✨'}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
