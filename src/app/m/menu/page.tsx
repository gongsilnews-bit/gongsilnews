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

// 선 아이콘 (2026-12-11 사장님: 피클처럼 — 회색 바탕 · 흰 카드 · 큰 글씨 · 회색 선 아이콘)
const ICONS: Record<string, string> = {
  dashboard: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>',
  article: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  point: '<circle cx="12" cy="12" r="9"/><path d="M10 16.5v-9h3a2.6 2.6 0 0 1 0 5.2h-3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  home: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  board: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V5M9 13h.01M15 13h.01M9 17h6"/><circle cx="12" cy="4" r="1"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>',
  userCheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M16 11l2 2 4-4"/>',
  lecture: '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  presale: '<path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-5h6v5M9 11h.01M15 11h.01"/>',
  news: '<path d="M4 4h13v16H6a2 2 0 0 1-2-2z"/><path d="M17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.6 1.6 1.6.6-1.6.6L19 20.4l-.6-1.6-1.6-.6 1.6-.6z"/>',
  coffee: '<path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M6 2v2M10 2v2M14 2v2"/>',
  network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M10.8 7.2L6.2 16.8M13.2 7.2l4.6 9.6M7.5 19h9"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  notice: '<path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  agency: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-6h6v6"/>',
};
function Ico({ name, size = 22, color = '#4e5968', width = 1.8 }: { name: string; size?: number; color?: string; width?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, display: 'block' }} dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />;
}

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
    const dashboard = { icon: 'dashboard', label: '대시보드', href: '/m/admin/dashboard' };
    const vacancy = { icon: 'building', label: '공실관리', href: '/m/admin/vacancy', badgeCount: isAdmin ? pendingCounts.vacancies : 0 };
    const article = { icon: 'article', label: '기사관리', href: '/m/admin/article', badgeCount: isAdmin ? pendingCounts.articles : 0 };
    const point = { icon: 'point', label: '포인트', href: '/m/admin/point' };
    const member = { icon: 'users', label: '회원관리', href: '/m/admin/member', badgeCount: isAdmin ? pendingCounts.members : 0 };
    const realtor: any[] = [
      { icon: 'home', label: '공실홈페이지', href: '/m/admin/homepage' },
      { icon: 'chat', label: '고객/문의', href: '/m/admin/customer' },
      { icon: 'settings', label: '정보설정', href: '/m/admin/settings' },
    ];
    const admin: any[] = [
      { icon: 'image', label: '배너관리', href: '/m/admin/banner' },
      { icon: 'board', label: '게시판관리', href: '/m/admin/board' },
      { icon: 'mail', label: '문의관리', href: '/m/admin/inquiry' },
      { icon: 'settings', label: '설정', href: '/m/admin/settings' },
    ];
    const user: any[] = [{ icon: 'settings', label: '정보설정', href: '/m/admin/settings' }];
    // AI 비서실은 본사 최고관리자만 (서버 함수와 같은 기준 — 부동산관리자 등은 제외)
    const agent = isAdminRole(role) ? [{ icon: 'bot', label: 'AI 비서실', href: '/m/admin/agent' }, { icon: 'book', label: 'MD 지침서', href: '/m/admin/md-guide' }] : [];
    if (isAdmin) return [...agent, dashboard, member, vacancy, article, point, ...admin];
    if (isRealtor) return [dashboard, vacancy, article, point, ...realtor];
    return [dashboard, vacancy, article, point, ...user];
  };

  const menus = getAdminMenus(memberData?.role, memberData?.agencyStatus);

  const activityItems = [
    { icon: 'bell', label: '알림', href: '/m/notifications', count: unreadNoti },
    { icon: 'article', label: '내가 등록한 기사', href: '/m/admin/article', count: userActivityCounts.myArticles },
    { icon: 'building', label: '내가 등록한 공실', href: '/m/admin/vacancy', count: userActivityCounts.myVacancies },
    { icon: 'bookmark', label: '내가 찜한 기사', href: '/m/news_bookmarks', count: userActivityCounts.bookmarkedArticles },
    { icon: 'heart', label: '내가 찜한 공실', href: '/m/gongsil_bookmarks', count: userActivityCounts.bookmarkedVacancies },
    { icon: 'userCheck', label: '내가 구독한 기자', href: '/m/subscribed_reporters', count: userActivityCounts.subscribedReporters },
    { icon: 'lecture', label: '내 수강특강', href: '/m/my_lectures', count: userActivityCounts.myLectures },
    { icon: 'presale', label: '내 분양 신청', href: '/m/my_presale', count: myPresale }, // 분양자료 신청 (2026-11-26)
  ];

  const newsMenus = [
    { icon: "news", name: "공실뉴스", path: "/m/news_gongsil" },
    { icon: "trend", name: "부동산·경제", path: "/m/news_politics" },
    { icon: "sparkle", name: "AI마케팅", path: "/m/news_marketing" },
    { icon: "coffee", name: "라이프·오피니언", path: "/m/news_etc" }
  ];

  // 서비스 — 공실네트워크 · 부동산특강 · 1:1 문의 (2026-11-30 사장님: 앱 MY 와 같게, 드론영상·APP·AI 프롬프트·음원·계약서 같은 게시판(커뮤니티)은 뺌)
  //  1:1 문의 = 고객센터(/m/help — 자주 묻는 질문 · 실시간 상담 · 1:1 문의)
  const serviceMenus = [
    { icon: "network", name: "공실네트워크", path: "/m/network" },
    { icon: "play", name: "부동산특강", path: "/m/study" },
    { icon: "help", name: "1:1 문의", path: "/m/help" },
  ];

  const communityMenus: { icon: string; name: string; path?: string; action?: () => void }[] = [
    { icon: "board", name: "자유게시판", path: "/m/board?id=free" },
    { icon: "help", name: "고객센터", path: "/m/help" },
    { icon: "notice", name: "공지사항", path: "/m/board?id=notice" },
    { icon: "chat", name: "카카오톡 상담", action: openKakaoChat }
  ];

  // ── 피클식 모양 (2026-12-11 사장님: "너무 올드해" — 회색 바탕 · 흰 둥근 카드 · 큰 글씨 · 회색 선 아이콘) ──
  const BG = '#f2f3f5';
  const chevron = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b0b8c1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><polyline points="9 18 15 12 9 6"></polyline></svg>;
  const card: React.CSSProperties = { background: '#fff', borderRadius: 20, margin: '0 16px', overflow: 'hidden' };
  const sectionTitle = (t: string) => <h3 style={{ fontSize: 14, fontWeight: 600, color: '#8b95a1', margin: 0, padding: '26px 28px 10px' }}>{t}</h3>;
  const rowInner = (icon: string, label: React.ReactNode, first: boolean, right?: React.ReactNode, color = '#191f28') => (
    <>
      <span style={{ padding: '0 14px 0 20px', display: 'flex' }}><Ico name={icon} color={color === '#191f28' ? '#4e5968' : color} /></span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, minHeight: 60, paddingRight: 16, borderTop: first ? 'none' : '1px solid #f2f4f6' }}>
        <span style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: 600, color, letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', gap: 8 }}>{label}</span>
        {right}
        {chevron}
      </span>
    </>
  );
  const rowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', width: '100%', textDecoration: 'none', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: BG }}>
      {/* 헤더 — ‹ 메뉴 (2026-11-30: 앞 화면이 우리 사이트면 뒤로, 아니면 홈) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 56, padding: '0 8px', backgroundColor: BG, position: 'sticky', top: 0, zIndex: 10 }}>
        <button onClick={() => { if (window.history.length > 1 && document.referrer.includes(window.location.host)) router.back(); else router.push('/m'); }} aria-label="뒤로가기" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#191f28' }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0, color: '#191f28', letterSpacing: '-0.5px' }}>메뉴</h2>
      </div>

      {loading ? (
        <div style={{ padding: '40px 20px', textAlign: 'center' }}>
          <div style={{ width: '48px', height: '48px', border: '3px solid #e5e7eb', borderTopColor: '#1e56a0', borderRadius: '50%', margin: '0 auto 16px', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <p style={{ color: '#8b95a1', fontSize: '15px' }}>로딩 중...</p>
        </div>
      ) : (
        <>
          {/* 1. 프로필 / 로그인 */}
          {!currentUser ? (
            <div style={{ ...card, padding: '30px 20px 22px', marginTop: 8 }}>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{ width: 64, height: 64, borderRadius: '50%', border: '1px solid #eee', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', overflow: 'hidden', margin: '0 auto 16px' }}>
                  <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="24" fill="#222"/><circle cx="24" cy="24" r="16" fill="#FFF"/><path d="M19 15.34L34 24L19 32.66Z" fill="#fbbf24" stroke="#222" strokeWidth="3" strokeLinejoin="round"/></svg>
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 800, color: '#191f28', margin: '0 0 8px 0' }}>
                  <span style={{ color: '#1e56a0' }}>11만</span> 부동산 무료 정보채널
                </h3>
                <p style={{ fontSize: 14, color: '#8b95a1', lineHeight: 1.55, margin: 0 }}>
                  단 한 번의 가입으로 중개 실무에 꼭 필요한<br/>특별한 혜택들을 모두 무료로 누려보세요.
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button onClick={() => handleOAuthLogin('google')} disabled={!!oauthLoading} style={{ width: '100%', padding: '15px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontSize: '16px', fontWeight: 700, color: '#191f28', background: '#fff', border: '1.5px solid #4285F4', borderRadius: '14px', cursor: oauthLoading ? 'not-allowed' : 'pointer', opacity: oauthLoading && oauthLoading !== 'google' ? 0.5 : 1, fontFamily: 'inherit', position: 'relative' }}>
                  {!oauthLoading && <span style={{ position: 'absolute', top: -9, right: 14, background: '#4285F4', color: '#fff', fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 10 }}>추천</span>}
                  {oauthLoading === 'google' ? <><span>로그인 중</span><span className="menu-oauth-dots">...</span></> : 'Google 계정으로 시작'}
                </button>
                <button onClick={() => handleOAuthLogin('kakao')} disabled={!!oauthLoading} style={{ width: '100%', padding: '15px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontSize: '16px', fontWeight: 700, color: '#000', background: '#FEE500', border: 'none', borderRadius: '14px', cursor: oauthLoading ? 'not-allowed' : 'pointer', opacity: oauthLoading && oauthLoading !== 'kakao' ? 0.5 : 1, fontFamily: 'inherit' }}>
                  {oauthLoading === 'kakao' ? <><span>로그인 중</span><span className="menu-oauth-dots">...</span></> : '카카오 계정으로 3초만에 시작'}
                </button>
                <style>{`.menu-oauth-dots { display: inline-block; width: 18px; overflow: hidden; animation: menu-dots 1.2s steps(4, end) infinite; } @keyframes menu-dots { 0% { width: 0; } 75% { width: 18px; } 100% { width: 0; } }`}</style>
              </div>
            </div>
          ) : (
            <div style={{ padding: '8px 16px 0' }}>
              {/* 2026-11-14 사장님: "예전처럼" 등급 색 카드 (공실뉴스부동산 남색) — 12-11 피클식에서도 남색 카드는 그대로 */}
              <div style={{ background: getRoleLabel(memberData?.role || 'USER', memberData?.agencyStatus, memberData?.plan_type) === '공실뉴스부동산' ? '#102c57' : 'linear-gradient(135deg, #1a3a6b 0%, #1e56a0 100%)', padding: '22px 20px', borderRadius: '20px', color: '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '58px', height: '58px', borderRadius: '50%', overflow: 'hidden', flexShrink: 0, border: '2px solid rgba(255,255,255,0.3)' }}>
                    {memberData?.profile_image_url || currentUser?.user_metadata?.avatar_url ? (
                      <img src={memberData?.profile_image_url || currentUser?.user_metadata?.avatar_url} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.2)', fontSize: '22px', fontWeight: 700 }}>
                        {(memberData?.name || currentUser?.user_metadata?.full_name || '회')[0]}
                      </div>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.4px' }}>{memberData?.name || currentUser?.user_metadata?.full_name || '회원'}님</span>
                      <span style={{ ...getRoleBadgeStyle(memberData?.role || 'USER', memberData?.agencyStatus, memberData?.plan_type), fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '10px' }}>
                        {getRoleLabel(memberData?.role || 'USER', memberData?.agencyStatus, memberData?.plan_type)}
                      </span>
                      {memberData?.agencyStatus === 'PENDING' && (
                        <span style={{ background: '#fbbf24', color: '#78350f', fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '10px' }}>서류 검토중</span>
                      )}
                      {memberData?.agencyStatus === 'REJECTED' && (
                        <span style={{ background: '#ef4444', color: '#fff', fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '10px' }}>서류 보완</span>
                      )}
                    </div>
                    <p style={{ fontSize: '13px', opacity: 0.8, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{memberData?.email || currentUser?.email}</p>
                  </div>

                  {/* 알림 종 (목록은 /m/notifications 에서 본다) */}
                  <button
                    onClick={() => router.push('/m/notifications')}
                    aria-label={unreadNoti > 0 ? `알림 ${unreadNoti}건` : '알림'}
                    style={{ position: 'relative', flexShrink: 0, width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: 'none', padding: 0, cursor: 'pointer' }}
                  >
                    <Ico name="bell" size={20} color="#fff" width={2} />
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

          {/* 공실뉴스부동산이란? — 이미 회원·최고관리자에게만 (2026-10-26 가입 버튼은 없앰, 11-11 오렌지·모바일 소개 페이지) */}
          {(() => { const joined = isAdminRole(memberData?.role) || getPlanLabel(memberData ? { role: memberData.role, plan_type: memberData.plan_type } : null) === '공실뉴스부동산'; if (!joined) return null; return (
            <div style={{ padding: '10px 16px 0' }}>
              <Link href="/m/newsrealty" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '15px 0', background: '#fff', borderRadius: 16, color: '#c2410c', fontSize: 16, fontWeight: 700, textDecoration: 'none' }}>
                공실뉴스부동산이란? ›
              </Link>
            </div>
          ); })()}

          {/* 부동산회원 전환 유도 */}
          {currentUser && memberData && (memberData.role === 'USER' || (!memberData.role)) && (() => {
            const dismissed = typeof window !== 'undefined' && localStorage.getItem(`realtor_banner_dismissed_${currentUser.id}`);
            if (dismissed) return null;
            return (
              <div style={{ padding: '10px 16px 0', position: 'relative' }}>
                <Link href="/m/admin/settings?tab=agency" style={{ display: 'flex', alignItems: 'center', gap: 14, textDecoration: 'none', background: '#fff', borderRadius: 20, padding: '18px 20px' }}>
                  <span style={{ width: 44, height: 44, borderRadius: 14, background: '#fff4e6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Ico name="agency" color="#ea580c" /></span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 17, fontWeight: 700, color: '#191f28', marginBottom: 3 }}>부동산 중개사이신가요?</div>
                    <div style={{ fontSize: 14, color: '#8b95a1', lineHeight: 1.4 }}>부동산회원 전환 시 공실광고 무료 등록!</div>
                  </div>
                  {chevron}
                </Link>
                <button aria-label="닫기" onClick={(e) => { e.stopPropagation(); localStorage.setItem(`realtor_banner_dismissed_${currentUser.id}`, 'true'); (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }}
                  style={{ position: 'absolute', top: 16, right: 22, width: 22, height: 22, borderRadius: '50%', background: '#f2f4f6', border: 'none', color: '#8b95a1', fontSize: 14, fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>×</button>
              </div>
            );
          })()}

          {/* 2. 관리 메뉴 */}
          {currentUser && (
            <>
              {sectionTitle('관리 메뉴')}
              <div style={{ ...card, padding: '14px 8px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', rowGap: 6 }}>
                  {menus.map((item: any) => (
                    <Link key={item.label} href={item.href} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 2px', textDecoration: 'none' }}>
                      <span style={{ position: 'relative', width: 48, height: 48, borderRadius: 16, background: '#f2f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Ico name={item.icon} size={24} color="#4e5968" />
                        {item.badgeCount ? (<span style={{ position: 'absolute', top: -5, right: -8, background: '#f97316', color: '#fff', fontSize: 10, fontWeight: 800, padding: '2px 5px', borderRadius: 10, lineHeight: 1 }}>{item.badgeCount > 99 ? '99+' : item.badgeCount}</span>) : null}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#333d4b', textAlign: 'center', lineHeight: 1.3, letterSpacing: '-0.3px' }}>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 3. 나의 활동 (로그인 시에만 표시) */}
          {currentUser && <>
            {sectionTitle('나의 활동')}
            <div style={card}>
              {activityItems.map((item, i) => (
                <Link key={item.label} href={item.href} style={rowStyle}>
                  {rowInner(item.icon, <>{item.label}<span style={{ color: '#1e56a0', fontWeight: 700, fontSize: 16 }}>{item.count}</span></>, i === 0)}
                </Link>
              ))}
            </div>
          </>}

          {/* 4. 뉴스 */}
          {sectionTitle('뉴스')}
          <div style={card}>
            {newsMenus.map((menu, i) => (
              <Link key={menu.name} href={menu.path} style={rowStyle}>{rowInner(menu.icon, menu.name, i === 0)}</Link>
            ))}
          </div>

          {/* 5. 서비스 */}
          {sectionTitle('서비스')}
          <div style={card}>
            {serviceMenus.map((menu, i) => (
              <Link key={menu.name} href={menu.path} style={rowStyle}>{rowInner(menu.icon, menu.name, i === 0)}</Link>
            ))}
          </div>

          {/* 6. 커뮤니티 — 모바일에서 숨김 (2026-11-11 사장님: "모바일에서 커뮤니티 안 보이게") */}
          <div style={{ display: 'none' }}>
            {sectionTitle('커뮤니티')}
            <div style={card}>
              {communityMenus.map((menu, i) => menu.path ? (
                <Link key={menu.name} href={menu.path} style={rowStyle}>{rowInner(menu.icon, menu.name, i === 0)}</Link>
              ) : (
                <button key={menu.name} type="button" onClick={menu.action} style={rowStyle}>{rowInner(menu.icon, menu.name, i === 0)}</button>
              ))}
            </div>
          </div>

          {/* 7. 내 계정 — 피클처럼 맨 아래 계정 카드 (정보설정 · 로그아웃) */}
          {currentUser && (
            <>
              {sectionTitle('계정')}
              <div style={card}>
                <Link href="/m/admin/settings" style={rowStyle}>
                  {rowInner('user', <span style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '10px 0' }}><span>{memberData?.name || currentUser?.user_metadata?.full_name || '회원'}</span><span style={{ fontSize: 13, fontWeight: 500, color: '#8b95a1' }}>내 계정</span></span>, true)}
                </Link>
                <button type="button" onClick={handleLogout} style={rowStyle}>{rowInner('logout', '로그아웃', false, null, '#e5484d')}</button>
              </div>
            </>
          )}

          {/* 풋터 */}
          <div style={{ padding: '32px 28px 90px' }}>
            <div style={{ marginBottom: '14px', display: 'flex', gap: '14px' }}>
              <Link href="/m/terms" style={{ fontSize: '13px', fontWeight: 700, color: '#4e5968', textDecoration: 'none' }}>이용약관</Link>
              <span style={{ color: '#d1d6db' }}>|</span>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#4e5968' }}>개인정보처리방침</span>
            </div>
            <div style={{ fontSize: '12px', color: '#8b95a1', lineHeight: 1.7 }}>
              (주)공실마케팅<br/>
              대표자·발행인 : 김윤경 | 편집인 : 김동현<br/>
              사업자등록번호 : 337-81-03010<br/>
              인터넷신문 등록번호 : 서울 아55037<br/>
              주소 : 서울특별시 강남구 논현로115길 31, 105호<br/>
              이메일 : master@gongsilnews.com
            </div>
            {/* 고객센터 = 카카오톡 「공실뉴스」 · 전화는 작게 (2026-11-30) */}
            <div style={{ marginTop: '10px' }}><KakaoCenterLine tone="light" helpHref="/m/help" /></div>
            <div style={{ fontSize: '11px', color: '#b0b8c1', marginTop: '16px' }}>
              © GONGSIL NEWS Co., Ltd. All Rights Reserved.
            </div>
          </div>
        </>
      )}
    </div>
  );
}
