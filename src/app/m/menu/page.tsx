"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { getUserActivityCounts } from '@/app/actions/userActivity';
import { listMyPresaleRequests } from '@/app/actions/presale';
import { openKakaoChat } from '@/utils/kakaoChat';
import { KakaoCenterLine } from '@/components/KakaoChannel';
import { isAdminRole, getPlanLabel } from '@/utils/permissionCheck';

export default function MenuPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [memberData, setMemberData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pendingCounts, setPendingCounts] = useState({ vacancies: 0, articles: 0, members: 0 });
  const [oauthLoading, setOauthLoading] = useState<'google' | 'kakao' | null>(null);
  const [unreadNoti, setUnreadNoti] = useState(0);
  const [userActivityCounts, setUserActivityCounts] = useState({
    myArticles: 0, myVacancies: 0, bookmarkedArticles: 0,
    bookmarkedVacancies: 0, subscribedReporters: 0, myLectures: 0
  });
  const router = useRouter();
  // 내 분양 신청 수 (2026-11-26) — 로그인 안 했으면 서버가 실패를 돌려주고 0 그대로
  const [myPresale, setMyPresale] = useState(0);
  useEffect(() => { listMyPresaleRequests().then((r) => { if (r.success) setMyPresale(r.rows.length); }).catch(() => {}); }, []);

  useEffect(() => {
    const checkAuth = async () => {
      setLoading(true);
      try {
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        let user: any = session?.user;
        if (!user) {
          const { data } = await supabase.auth.getUser();
          user = data?.user;
        }
        if (user) {
          setCurrentUser(user);
          // 프로필 + 중개사 상태만 빠르게 로드 → 즉시 화면 표시
          const [{ data }, { data: agencyData }] = await Promise.all([
            supabase.from('members').select('name, email, role, profile_image_url, plan_type, signup_completed').eq('id', user.id).maybeSingle(),
            supabase.from('agencies').select('status').eq('owner_id', user.id).maybeSingle(),
          ]);
          if (data) {
            setMemberData({ ...data, agencyStatus: agencyData?.status || null });
          }
          // 로딩 즉시 해제 → 화면 먼저 표시
          setLoading(false);
          // 카운트는 백그라운드에서 조용히 로드
          const r = data?.role?.trim().toUpperCase() || '';
          const isAdmin = r === 'ADMIN' || r === '최고관리자' || r.includes('관리자');
          const [activityRes, ...adminResults] = await Promise.all([
            getUserActivityCounts(user.id),
            ...(isAdmin ? [
              supabase.from('vacancies').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
              supabase.from('articles').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
              supabase.from('agencies').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
            ] : []),
          ]);
          if (activityRes.success) setUserActivityCounts(activityRes.counts);

          // 안 읽은 알림 수 (목록은 /m/notifications 에서 본다)
          try {
            const { getNotifications } = await import('@/app/actions/notification');
            const noti = await getNotifications({ userId: user.id, isAdmin, limit: 1 });
            if (noti.success) setUnreadNoti(noti.unread);
          } catch (e) {
            console.error('Failed to fetch notifications', e);
          }
          if (isAdmin && adminResults.length === 3) {
            setPendingCounts({ vacancies: adminResults[0].count || 0, articles: adminResults[1].count || 0, members: adminResults[2].count || 0 });
          }
        } else {
          setCurrentUser(null);
          setMemberData(null);
        }
      } catch (err) { console.error(err); }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const handleOAuthLogin = async (providerName: 'google' | 'kakao') => {
    if (oauthLoading) return;
    setOauthLoading(providerName);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: providerName as any,
        options: { redirectTo: `${window.location.origin}/auth/callback?returnTo=${encodeURIComponent('/m/menu')}` },
      });
      if (error) throw error;
    } catch (err: any) {
      console.error(err);
      alert('로그인 오류: ' + (err?.message || String(err)));
      setOauthLoading(null);
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut({ scope: "local" });
    window.location.href = '/m';
  };

  // 공실스터디 멤버십(유료) 부동산은 "공실스터디부동산" 녹색 배지로 (2026-10-12)
  const isStudyMember = (role?: string, planType?: string) =>
    getPlanLabel({ role: role?.trim().toUpperCase() === 'REALTOR' ? 'REALTOR' : role, plan_type: planType }) === '공실뉴스부동산';

  // 공실뉴스부동산(유료) — 주황 배지 (2026-10-23)
  const isNewsMember = (role?: string, planType?: string) =>
    getPlanLabel({ role: role?.trim().toUpperCase() === 'REALTOR' ? 'REALTOR' : role, plan_type: planType }) === '공실뉴스부동산';

  const getRoleLabel = (role?: string, agencyStatus?: string, planType?: string) => {
    const r = role?.trim().toUpperCase() || '';
    if (r === 'ADMIN' || r === '최고관리자' || r.includes('관리자')) return '최고관리자';
    if ((r === 'REALTOR' || r === '부동산회원' || r === '부동산' || r.includes('REALTOR')) && agencyStatus === 'APPROVED') return isStudyMember(role, planType) ? '공실뉴스부동산' : isNewsMember(role, planType) ? '공실뉴스부동산' : '부동산회원';
    return '일반회원';
  };

  const getRoleBadgeStyle = (role?: string, agencyStatus?: string, planType?: string): React.CSSProperties => {
    const r = role?.trim().toUpperCase() || '';
    if (r === 'ADMIN' || r === '최고관리자' || r.includes('관리자')) return { background: '#111827', color: '#fff' };
    if ((r === 'REALTOR' || r === '부동산회원' || r === '부동산' || r.includes('REALTOR')) && agencyStatus === 'APPROVED') return isStudyMember(role, planType) ? { background: '#ea8a0c', color: '#fff' } : isNewsMember(role, planType) ? { background: '#ea580c', color: '#fff' } : { background: '#2563eb', color: '#fff' };
    return { background: '#e5e7eb', color: '#374151' };
  };

  const getAdminMenus = (role?: string, agencyStatus?: string) => {
    const r = role?.trim().toUpperCase() || '';
    const isAdmin = r === 'ADMIN' || r === '최고관리자' || r.includes('관리자');
    const isRealtor = (r === 'REALTOR' || r === '부동산회원' || r === '부동산' || r.includes('REALTOR')) && agencyStatus === 'APPROVED';
    const dashboard = { icon: '📊', label: '대시보드', href: '/m/admin/dashboard' };
    const vacancy = { icon: '🏢', label: '공실관리', href: '/m/admin/vacancy', badgeCount: isAdmin ? pendingCounts.vacancies : 0 };
    const article = { icon: '📝', label: '기사관리', href: '/m/admin/article', badgeCount: isAdmin ? pendingCounts.articles : 0 };
    const point = {
      icon: (<div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%', background: 'linear-gradient(135deg, #F59E0B, #D97706)', color: '#fff', fontSize: '16px', fontWeight: 900, boxShadow: '0 2px 6px rgba(245, 158, 11, 0.4)', fontFamily: 'system-ui, sans-serif' }}>G</div>),
      label: '포인트', href: '/m/admin/point'
    };
    const member = { icon: '👥', label: '회원관리', href: '/m/admin/member', badgeCount: isAdmin ? pendingCounts.members : 0 };
    const realtor: any[] = [
      { icon: '📥', label: '물건접수홈페이지', href: '/m/admin/homepage' },
      { icon: '👥', label: '고객/문의', href: '/m/admin/customer' },
      { icon: '⚙️', label: '정보설정', href: '/m/admin/settings' },
    ];
    const admin: any[] = [
      { icon: '🖼️', label: '배너관리', href: '/m/admin/banner' },
      { icon: '📋', label: '게시판관리', href: '/m/admin/board' },
      { icon: '✉️', label: '문의관리', href: '/m/admin/inquiry' },
      { icon: '⚙️', label: '설정', href: '/m/admin/settings' },
    ];
    const user: any[] = [{ icon: '⚙️', label: '정보설정', href: '/m/admin/settings' }];
    // AI 비서실은 본사 최고관리자만 (서버 함수와 같은 기준 — 부동산관리자 등은 제외)
    const agent = isAdminRole(role) ? [{ icon: '🤖', label: 'AI 비서실', href: '/m/admin/agent' }, { icon: '📘', label: 'MD 지침서', href: '/m/admin/md-guide' }] : [];
    if (isAdmin) return [...agent, dashboard, member, vacancy, article, point, ...admin];
    if (isRealtor) return [dashboard, vacancy, article, point, ...realtor];
    return [dashboard, vacancy, article, point, ...user];
  };

  const menus = getAdminMenus(memberData?.role, memberData?.agencyStatus);

  const activityItems = [
    { icon: '🔔', label: '알림', href: '/m/notifications', count: unreadNoti },
    { icon: '📄', label: '내가 등록한 기사', href: '/m/admin/article', count: userActivityCounts.myArticles },
    { icon: '🏢', label: '내가 등록한 공실', href: '/m/admin/vacancy', count: userActivityCounts.myVacancies },
    { icon: '🔖', label: '내가 찜한 기사', href: '/m/news_bookmarks', count: userActivityCounts.bookmarkedArticles },
    { icon: '❤️', label: '내가 찜한 공실', href: '/m/gongsil_bookmarks', count: userActivityCounts.bookmarkedVacancies },
    { icon: '👥', label: '내가 구독한 기자', href: '/m/subscribed_reporters', count: userActivityCounts.subscribedReporters },
    { icon: '📚', label: '내 수강특강', href: '/m/my_lectures', count: userActivityCounts.myLectures },
    { icon: '🏗️', label: '내 분양 신청', href: '/m/my_presale', count: myPresale }, // 분양자료 신청 (2026-11-26)
  ];

  const newsMenus = [
    { name: "공실뉴스", path: "/m/news_gongsil" },
    { name: "부동산·경제", path: "/m/news_politics" },
    { name: "AI마케팅", path: "/m/news_marketing" },
    { name: "라이프·오피니언", path: "/m/news_etc" }
  ];

  // 서비스 — 공실네트워크 · 부동산특강 · 1:1 문의 (2026-11-30 사장님: 앱 MY 와 같게, 드론영상·APP·AI 프롬프트·음원·계약서 같은 게시판(커뮤니티)은 뺌)
  //  1:1 문의 = 고객센터(/m/help — 자주 묻는 질문 · 실시간 상담 · 1:1 문의)
  const serviceMenus = [
    { name: "공실네트워크", path: "/m/network" },
    { name: "부동산특강", path: "/m/study" },
    { name: "1:1 문의", path: "/m/help" },
  ];

  const communityMenus: { name: string; path?: string; action?: () => void }[] = [
    { name: "자유게시판", path: "/m/board?id=free" },
    { name: "고객센터", path: "/m/help" },
    { name: "공지사항", path: "/m/board?id=notice" },
    { name: "카카오톡 상담", action: openKakaoChat }
  ];

  const chevron = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ccc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f4f5f7' }}>
      {/* 헤더 */}
      {/* ‹ 메뉴 — 2026-11-30 사장님: 공실뉴스·공실네트워크처럼 뒤로 가기 (앞 화면이 우리 사이트면 뒤로, 아니면 홈) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 52, padding: '0 6px', backgroundColor: '#fff', borderBottom: '1px solid #f0f0f0', position: 'sticky', top: 0, zIndex: 10 }}>
        <button onClick={() => { if (window.history.length > 1 && document.referrer.includes(window.location.host)) router.back(); else router.push('/m'); }} aria-label="뒤로가기" style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#111827' }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0, color: '#111' }}>메뉴</h2>
      </div>

      {loading ? (
        <div style={{ padding: '40px 20px', textAlign: 'center' }}>
          <div style={{ width: '48px', height: '48px', border: '3px solid #e5e7eb', borderTopColor: '#1e56a0', borderRadius: '50%', margin: '0 auto 16px', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <p style={{ color: '#9ca3af', fontSize: '14px' }}>로딩 중...</p>
        </div>
      ) : (
        <>
          {/* 1. 프로필 / 로그인 */}
          {!currentUser ? (
            <div style={{ padding: '30px 20px 20px', backgroundColor: '#fff', borderBottom: '8px solid #f4f5f7' }}>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{ width: 64, height: 64, borderRadius: '50%', border: '1px solid #eee', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16, boxShadow: '0 2px 6px rgba(0,0,0,0.06)', overflow: 'hidden', margin: '0 auto 16px' }}>
                  <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="24" fill="#222"/><circle cx="24" cy="24" r="16" fill="#FFF"/><path d="M19 15.34L34 24L19 32.66Z" fill="#fbbf24" stroke="#222" strokeWidth="3" strokeLinejoin="round"/></svg>
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 900, color: '#111', margin: '0 0 6px 0' }}>
                  <span style={{ color: '#1e56a0' }}>11만</span> 부동산 무료 정보채널
                </h3>
                <p style={{ fontSize: 13, color: '#888', lineHeight: 1.5, margin: '0 0 20px 0' }}>
                  단 한 번의 가입으로 중개 실무에 꼭 필요한<br/>특별한 혜택들을 모두 무료로 누려보세요.
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button onClick={() => handleOAuthLogin('google')} disabled={!!oauthLoading} style={{ width: '100%', padding: '12px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontSize: '14px', fontWeight: 700, color: '#222', background: '#fff', border: '2px solid #4285F4', borderRadius: '8px', cursor: oauthLoading ? 'not-allowed' : 'pointer', opacity: oauthLoading && oauthLoading !== 'google' ? 0.5 : 1, fontFamily: 'inherit', position: 'relative' }}>
                  {!oauthLoading && <span style={{ position: 'absolute', top: -9, right: 14, background: '#4285F4', color: '#fff', fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 10 }}>추천</span>}
                  {oauthLoading === 'google' ? <><span>로그인 중</span><span className="menu-oauth-dots">...</span></> : 'Google 계정으로 시작'}
                </button>
                <button onClick={() => handleOAuthLogin('kakao')} disabled={!!oauthLoading} style={{ width: '100%', padding: '12px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontSize: '14px', fontWeight: 700, color: '#000', background: '#FEE500', border: 'none', borderRadius: '8px', cursor: oauthLoading ? 'not-allowed' : 'pointer', opacity: oauthLoading && oauthLoading !== 'kakao' ? 0.5 : 1, fontFamily: 'inherit' }}>
                  {oauthLoading === 'kakao' ? <><span>로그인 중</span><span className="menu-oauth-dots">...</span></> : '카카오 계정으로 3초만에 시작'}
                </button>
                <style>{`.menu-oauth-dots { display: inline-block; width: 18px; overflow: hidden; animation: menu-dots 1.2s steps(4, end) infinite; } @keyframes menu-dots { 0% { width: 0; } 75% { width: 18px; } 100% { width: 0; } }`}</style>
              </div>
            </div>
          ) : (
            <div style={{ padding: '20px 20px 10px', backgroundColor: '#fff' }}>
              {/* 2026-11-14 사장님: "예전처럼" — 11-11 흰 카드에서 다시 등급 색 카드로 (공실뉴스부동산 녹색, 그 외 공실뉴스 남색) */}
              <div style={{ background: getRoleLabel(memberData?.role || 'USER', memberData?.agencyStatus, memberData?.plan_type) === '공실뉴스부동산' ? '#102c57' : 'linear-gradient(135deg, #1a3a6b 0%, #1e56a0 100%)', padding: '20px', borderRadius: '12px', color: '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '56px', height: '56px', borderRadius: '50%', overflow: 'hidden', flexShrink: 0, border: '2px solid rgba(255,255,255,0.3)' }}>
                    {memberData?.profile_image_url || currentUser?.user_metadata?.avatar_url ? (
                      <img src={memberData?.profile_image_url || currentUser?.user_metadata?.avatar_url} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.2)', fontSize: '22px', fontWeight: 700 }}>
                        {(memberData?.name || currentUser?.user_metadata?.full_name || '회')[0]}
                      </div>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '18px', fontWeight: 800 }}>{memberData?.name || currentUser?.user_metadata?.full_name || '회원'}님</span>
                      <span style={{ ...getRoleBadgeStyle(memberData?.role || 'USER', memberData?.agencyStatus, memberData?.plan_type), fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '10px' }}>
                        {getRoleLabel(memberData?.role || 'USER', memberData?.agencyStatus, memberData?.plan_type)}
                      </span>
                      {memberData?.agencyStatus === 'PENDING' && (
                        <span style={{ background: '#fbbf24', color: '#78350f', fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '10px' }}>서류 검토중</span>
                      )}
                      {memberData?.agencyStatus === 'REJECTED' && (
                        <span style={{ background: '#ef4444', color: '#fff', fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '10px' }}>서류 보완</span>
                      )}
                    </div>
                    <p style={{ fontSize: '12px', opacity: 0.8, margin: 0 }}>{memberData?.email || currentUser?.email}</p>
                  </div>

                  {/* 알림 종 (목록은 /m/notifications 에서 본다) */}
                  <button
                    onClick={() => router.push('/m/notifications')}
                    aria-label={unreadNoti > 0 ? `알림 ${unreadNoti}건` : '알림'}
                    style={{ position: 'relative', flexShrink: 0, width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: 'none', padding: 0, cursor: 'pointer' }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                    {unreadNoti > 0 && (
                      <span style={{
                        position: 'absolute', top: 0, right: 0, minWidth: '18px', height: '18px', padding: '0 5px',
                        borderRadius: '9px', background: '#ef4444', color: '#fff', fontSize: '10px', fontWeight: 800,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1,
                      }}>
                        {unreadNoti > 99 ? '99+' : unreadNoti}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 공실뉴스부동산 — PC 헤더 오른쪽 위 버튼과 같은 자리 (2026-10-26). 누구에게나, 이미 회원·최고관리자면 "가입" 없이 */}
          {(() => { const joined = isAdminRole(memberData?.role) || getPlanLabel(memberData ? { role: memberData.role, plan_type: memberData.plan_type } : null) === '공실뉴스부동산'; if (!joined) return null; /* 2026-10-26 가입 버튼은 없앰 */ return (
            <div style={{ padding: '0 20px 10px', background: '#fff' }}>
              {/* 2026-11-11 사장님: [공실마케팅] → [공실뉴스부동산이란?] 오렌지, 모바일 소개 페이지로 */}
              <Link href="/m/newsrealty" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '11px 0', border: '1px solid #ea8a0c', borderRadius: 8, color: '#c2410c', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
                공실뉴스부동산이란? ›
              </Link>
            </div>
          ); })()}

          {/* 부동산회원 전환 유도 */}
          {currentUser && memberData && (memberData.role === 'USER' || (!memberData.role)) && (() => {
            const dismissed = typeof window !== 'undefined' && localStorage.getItem(`realtor_banner_dismissed_${currentUser.id}`);
            if (dismissed) return null;
            return (
              <div style={{ padding: '0 20px 10px', background: '#fff', position: 'relative' }}>
                <Link href="/m/admin/settings?tab=agency" style={{ display: 'block', textDecoration: 'none', background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', borderRadius: '12px', padding: '16px 20px', border: '1px solid #fbbf24' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '28px' }}>🏡</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', fontWeight: 800, color: '#92400e', marginBottom: '2px' }}>부동산 중개사이신가요?</div>
                      <div style={{ fontSize: '12px', color: '#a16207', lineHeight: 1.4 }}>부동산회원 전환 시 공실광고 무료 등록!</div>
                    </div>
                    {chevron}
                  </div>
                </Link>
                <button onClick={(e) => { e.stopPropagation(); localStorage.setItem(`realtor_banner_dismissed_${currentUser.id}`, 'true'); (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }}
                  style={{ position: 'absolute', top: 2, right: 24, width: 22, height: 22, borderRadius: '50%', background: 'rgba(146,64,14,0.15)', border: 'none', color: '#92400e', fontSize: 14, fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>×</button>
              </div>
            );
          })()}

          {/* 2. 관리 메뉴 그리드 */}
          {currentUser && (
            <div style={{ padding: '16px', background: '#fff', marginBottom: '8px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#6b7280', marginBottom: '12px', padding: '0 4px' }}>관리 메뉴</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {menus.map((item: any) => (
                  <Link key={item.label} href={item.href} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '14px 4px 10px', background: '#f8f9fb', borderRadius: '12px', textDecoration: 'none' }}>
                    <span style={{ fontSize: '24px', marginBottom: '6px', position: 'relative' }}>
                      {item.icon}
                      {item.badgeCount ? (<span style={{ position: 'absolute', top: -6, right: -12, background: '#f97316', color: '#fff', fontSize: 10, fontWeight: 800, padding: '2px 5px', borderRadius: 10, lineHeight: 1 }}>{item.badgeCount > 99 ? '99+' : item.badgeCount}</span>) : null}
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: '#374151', textAlign: 'center', lineHeight: 1.3 }}>{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* 3. 나의 활동 (로그인 시에만 표시) */}
          {currentUser && <div style={{ background: '#fff', marginBottom: '8px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#6b7280', padding: '16px 20px 8px' }}>나의 활동</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {activityItems.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #f3f4f6', textDecoration: 'none', color: '#1f2937' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span>{item.icon}</span>
                      <span style={{ fontSize: '15px', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {item.label}
                        <span style={{ color: '#1e56a0', fontWeight: 700, fontSize: '14px' }}>{item.count}</span>
                      </span>
                    </div>
                    {chevron}
                  </Link>
                </li>
              ))}
            </ul>
          </div>}

          {/* 4. 뉴스 */}
          <div style={{ background: '#fff', marginBottom: '8px' }}>
            <h3 style={{ padding: '16px 20px 8px', fontSize: '14px', fontWeight: 700, color: '#6b7280', margin: 0 }}>뉴스</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {newsMenus.map(menu => (
                <li key={menu.name}><Link href={menu.path} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #f9fafb', color: '#1f2937', textDecoration: 'none' }}><span style={{ fontSize: '15px', fontWeight: 500 }}>{menu.name}</span>{chevron}</Link></li>
              ))}
            </ul>
          </div>

          {/* 5. 서비스 */}
          <div style={{ background: '#fff', marginBottom: '8px' }}>
            <h3 style={{ padding: '16px 20px 8px', fontSize: '14px', fontWeight: 700, color: '#6b7280', margin: 0 }}>서비스</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {serviceMenus.map(menu => (
                <li key={menu.name}><Link href={menu.path} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #f9fafb', color: '#1f2937', textDecoration: 'none' }}><span style={{ fontSize: '15px', fontWeight: 500 }}>{menu.name}</span>{chevron}</Link></li>
              ))}
            </ul>
          </div>

          {/* 6. 커뮤니티 — 모바일에서 숨김 (2026-11-11 사장님: "모바일에서 커뮤니티 안 보이게") */}
          <div style={{ background: '#fff', marginBottom: '8px', display: 'none' }}>
            <h3 style={{ padding: '16px 20px 8px', fontSize: '14px', fontWeight: 700, color: '#6b7280', margin: 0 }}>커뮤니티</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {communityMenus.map(menu => (
                <li key={menu.name}>
                  {menu.path ? (
                    <Link href={menu.path} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #f9fafb', color: '#1f2937', textDecoration: 'none' }}><span style={{ fontSize: '15px', fontWeight: 500 }}>{menu.name}</span>{chevron}</Link>
                  ) : (
                    <button type="button" onClick={menu.action} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #f9fafb', color: '#1f2937', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}><span style={{ fontSize: '15px', fontWeight: 500 }}>{menu.name}</span>{chevron}</button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* 7. 로그아웃 */}
          {currentUser && (
            <div style={{ background: '#fff', marginBottom: '16px' }}>
              <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', color: '#ef4444', fontWeight: 600, fontSize: '15px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                <span>로그아웃</span>
                {chevron}
              </button>
            </div>
          )}

          {/* 풋터 */}
          <div style={{ backgroundColor: '#f3f4f6', padding: '24px 20px 80px', marginTop: '16px' }}>
            <div style={{ marginBottom: '16px', display: 'flex', gap: '16px' }}>
              <Link href="/m/terms" style={{ fontSize: '13px', fontWeight: 700, color: '#4b5563', textDecoration: 'none' }}>이용약관</Link>
              <span style={{ color: '#d1d5db' }}>|</span>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#4b5563' }}>개인정보처리방침</span>
            </div>
            <div style={{ fontSize: '12px', color: '#9ca3af', lineHeight: 1.6 }}>
              (주)공실마케팅<br/>
              대표자·발행인 : 김윤경 | 편집인 : 김동현<br/>
              사업자등록번호 : 337-81-03010<br/>
              인터넷신문 등록번호 : 서울 아55037<br/>
              주소 : 서울특별시 강남구 논현로115길 31, 105호<br/>
              이메일 : master@gongsilnews.com
            </div>
            {/* 고객센터 = 카카오톡 「공실뉴스」 · 전화는 작게 (2026-11-30) */}
            <div style={{ marginTop: '10px' }}><KakaoCenterLine tone="light" helpHref="/m/help" /></div>
            <div style={{ fontSize: '11px', color: '#d1d5db', marginTop: '16px' }}>
              © GONGSIL NEWS Co., Ltd. All Rights Reserved.
            </div>
          </div>
        </>
      )}
    </div>
  );
}
