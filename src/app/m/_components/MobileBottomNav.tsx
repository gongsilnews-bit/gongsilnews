"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";

function MobileBottomNavContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab');

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profileImg, setProfileImg] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [adminPendingCount, setAdminPendingCount] = useState(0);

  // 스크롤 반응형 하단바 상태
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = React.useRef(0);

  // 지도 페이지 또는 우리동네뉴스 탭에서는 항상 하단바가 보이도록 리셋
  useEffect(() => {
    const isMapPage = pathname.startsWith('/m/news_map') || (pathname === '/m' && tab === 'local') || pathname.startsWith('/m/gongsil') || pathname.startsWith('/m/auction');
    if (isMapPage) {
      setIsVisible(true);
    }
  }, [pathname, tab]);

  useEffect(() => {
    const handleScroll = () => {
      const isMapPage = pathname.startsWith('/m/news_map') || (pathname === '/m' && tab === 'local') || pathname.startsWith('/m/gongsil') || pathname.startsWith('/m/auction');
      if (isMapPage) {
        setIsVisible(true);
        return;
      }

      const currentScrollY = window.scrollY;

      // 스크롤을 내릴 때 (현재 스크롤이 이전보다 크고, 상단에서 50px 이상 내려왔을 때)
      if (currentScrollY > lastScrollY.current && currentScrollY > 50) {
        setIsVisible(false);
      }
      // 스크롤을 올릴 때
      else if (currentScrollY < lastScrollY.current) {
        setIsVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pathname, tab]);

  useEffect(() => {
    const supabase = createClient();

    const fetchUserData = async (userId: string, userMetaImg: string | undefined) => {
      // Get profile image and role
      const { data } = await supabase.from('members').select('avatar_url, role').eq('id', userId).single();
      setProfileImg(data?.avatar_url || userMetaImg || null);

      // Fetch admin pending count if role is ADMIN
      if (data?.role) {
        const r = data.role.trim().toUpperCase();
        if (r === 'ADMIN' || r === '최고관리자' || r.includes('관리자')) {
          try {
            const [
              { count: vCount },
              { count: aCount },
              { count: mCount }
            ] = await Promise.all([
              supabase.from('vacancies').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
              supabase.from('articles').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
              supabase.from('agencies').select('*', { count: 'exact', head: true }).eq('status', 'PENDING')
            ]);
            setAdminPendingCount((vCount || 0) + (aCount || 0) + (mCount || 0));
          } catch (e) {
            console.error("Failed to fetch pending counts", e);
          }
        }
      }

      // Get unread messages + notifications
      // 하단 탭은 아이콘이 작아 숫자를 둘로 나누면 오히려 알아보기 어렵다.
      // "확인할 게 몇 개"를 한 숫자로 합쳐 보여주고, 구분은 들어간 화면에서 한다.
      try {
        const [{ getMyRooms }, { getNotifications }] = await Promise.all([
          import('@/app/actions/talkActions'),
          import('@/app/actions/notification'),
        ]);

        const role = (data?.role || '').trim().toUpperCase();
        const isAdmin = role === 'ADMIN' || role.includes('관리자');

        const [rooms, noti] = await Promise.all([
          getMyRooms(userId),
          getNotifications({ userId, isAdmin, limit: 1 }),
        ]);

        const msgCount = rooms.success && rooms.data
          ? rooms.data.reduce((sum: number, r: any) => sum + (r.unread_count || 0), 0)
          : 0;
        setUnreadCount(msgCount + (noti.success ? noti.unread : 0));
      } catch (e) {
        console.error("Failed to fetch unread counts", e);
      }
    };

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setCurrentUser(user);
        fetchUserData(user.id, user.user_metadata?.avatar_url);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setCurrentUser(session.user);
        fetchUserData(session.user.id, session.user.user_metadata?.avatar_url);
      } else {
        setCurrentUser(null);
        setProfileImg(null);
        setUnreadCount(0);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // 공실등록/수정 페이지에서는 전역 탭바 숨김 (폼 전용 BottomNav 사용)
  if (pathname.startsWith('/m/admin/vacancy/write')) return null;

  // 아래 메뉴 5칸 — 홈 · 공실뉴스 · [＋공실등록](가운데) · 공실네트워크 · MY (2026-11-30 사장님: 홈 추가, 부동산특강 뺌)
  //  앱 gongsilnews-app/src/components/AppBottomBar.tsx 와 같은 모양·색. 우리동네·공실열람은 홈 위쪽 탭에서 연다
  const NAVY = '#102c57';
  const GREEN = '#065f46';
  const OFF = '#9ca3af';
  const isNews = pathname.startsWith('/m/news') && !pathname.startsWith('/m/news_map');
  const active: 'home' | 'news' | 'net' | 'study' | 'my' | null =
    pathname === '/m' ? 'home'
      : isNews ? 'news'
        : (pathname.startsWith('/m/network') || pathname.startsWith('/m/gongsil')) ? 'net'
        : pathname.startsWith('/m/study') ? 'study'
          : pathname.startsWith('/m/menu') ? 'my'
            : null;
  const color = (k: string) => (k === active ? (k === 'study' ? GREEN : NAVY) : OFF);

  const icons = {
    home: (on: boolean, c: string) => on
      ? <svg width="23" height="23" viewBox="0 0 24 24"><path d="M12 2.6L2.5 10.4V21.5h7v-6.5h5v6.5h7V10.4z" fill={c} /></svg>
      : <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.9" strokeLinejoin="round"><path d="M12 3.2L3.2 10.6V21h6v-6.2h5.6V21h6V10.6z" /></svg>,
    news: (on: boolean, c: string) => on
      ? <svg width="23" height="23" viewBox="0 0 24 24"><path d="M4 3h13v16a2 2 0 0 0 2 2H5a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2z" fill={c} /><path d="M18 8h3v10.5a2.5 2.5 0 0 1-5 0V8z" fill={c} opacity=".75" /><rect x="5.5" y="6.5" width="8" height="4" rx=".6" fill="#fff" /><rect x="5.5" y="13" width="8" height="1.6" rx=".8" fill="#fff" /><rect x="5.5" y="16" width="5.5" height="1.6" rx=".8" fill="#fff" /></svg>
      : <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M16.5 20.5H5a2.5 2.5 0 0 1-2.5-2.5V4.5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v13.5a2.5 2.5 0 0 0 5 0V8.5h-3" /><rect x="6" y="7" width="7" height="3.5" rx=".5" /><line x1="6" y1="14" x2="13" y2="14" /><line x1="6" y1="17" x2="11" y2="17" /></svg>,
    // 공실네트워크 — 동그라미 셋을 이은 연결 그림 (2026-12-06 사장님: 지도 핀 대신)
    net: (on: boolean, c: string) => on
      ? <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round"><path d="M10.6 7.6 6.6 14.6M13.4 7.6l4 7M8 18h8" /><circle cx="12" cy="5" r="3" fill={c} /><circle cx="5" cy="18" r="3" fill={c} /><circle cx="19" cy="18" r="3" fill={c} /></svg>
      : <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round"><path d="M10.6 7.6 6.6 14.6M13.4 7.6l4 7M8 18h8" /><circle cx="12" cy="5" r="2.6" /><circle cx="5" cy="18" r="2.6" /><circle cx="19" cy="18" r="2.6" /></svg>,
    study: (on: boolean, c: string) => on
      ? <svg width="23" height="23" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill={c} /><path d="M10 8.2v7.6l6-3.8z" fill="#fff" /></svg>
      : <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinejoin="round"><circle cx="12" cy="12" r="9.5" /><path d="M10 8.4v7.2l5.6-3.6z" /></svg>,
    my: (on: boolean, c: string) => on
      ? <svg width="23" height="23" viewBox="0 0 24 24"><circle cx="12" cy="7.5" r="4.5" fill={c} /><path d="M3.5 21c.6-4.4 4-7 8.5-7s7.9 2.6 8.5 7z" fill={c} /></svg>
      : <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="7.5" r="4.2" /><path d="M4 20.5c.7-4 4-6.3 8-6.3s7.3 2.3 8 6.3z" /></svg>,
  };

  const itemStyle: React.CSSProperties = { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', height: '52px', position: 'relative', textDecoration: 'none' };
  const labelStyle = (k: string): React.CSSProperties => ({ fontSize: '10.5px', fontWeight: 700, letterSpacing: '-0.3px', color: color(k), lineHeight: 1.2, whiteSpace: 'nowrap' });
  const badge: React.CSSProperties = { position: 'absolute', top: -4, minWidth: 17, height: 17, borderRadius: 9, padding: '0 4px', color: '#fff', fontSize: '9.5px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #fff', lineHeight: 1, boxSizing: 'border-box' };

  const myIcon = (
    <span style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {profileImg ? (
        <span style={{ width: 26, height: 26, borderRadius: '50%', overflow: 'hidden', border: `1.5px solid ${active === 'my' ? NAVY : '#d1d5db'}`, display: 'block' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={profileImg} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </span>
      ) : icons.my(active === 'my', color('my'))}
      {unreadCount > 0 && <span style={{ ...badge, right: -9, backgroundColor: '#ef4444' }}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
      {adminPendingCount > 0 && <span style={{ ...badge, left: -9, backgroundColor: '#f97316' }}>{adminPendingCount > 99 ? '99+' : adminPendingCount}</span>}
    </span>
  );

  return (
    <nav
      style={{
        position: 'fixed', bottom: 0, left: 0, width: '100%', zIndex: 50,
        backgroundColor: '#ffffff', borderTop: '1px solid #d1d5db',
        paddingBottom: 'env(safe-area-inset-bottom)',
        transform: isVisible ? 'translateY(0)' : 'translateY(calc(100% + 30px))',
        transition: 'transform 0.2s ease'
      }}
    >
      <div style={{ maxWidth: '448px', margin: '0 auto', display: 'flex', alignItems: 'flex-start', height: '60px', paddingTop: '4px', boxSizing: 'border-box' }}>
        {/* 2026-11-30 사장님: 홈 · 공실뉴스 · ＋ · 공실네트워크(=공실 지도, 위쪽 탭과 같은 곳) · MY — 부동산특강은 뺌 */}
        <Link href="/m" style={itemStyle} aria-label="홈">
          {icons.home(active === 'home', color('home'))}
          <span style={labelStyle('home')}>홈</span>
        </Link>
        <Link href="/m/news_gongsil" style={itemStyle} aria-label="공실뉴스">
          {icons.news(active === 'news', color('news'))}
          <span style={labelStyle('news')}>공실뉴스</span>
        </Link>
        {/* 가운데 ＋공실등록 — 앱처럼 둥근 남색 단추가 위로 솟음. 로그인 안 했으면 등록 화면이 로그인으로 보낸다 */}
        <Link href="/m/admin/vacancy/write" aria-label="공실등록" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '-22px', textDecoration: 'none' }}>
          <span style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: NAVY, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '4px solid #fff', boxShadow: '0 4px 8px rgba(16,44,87,0.35)', boxSizing: 'border-box' }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          </span>
          <span style={{ fontSize: '11px', fontWeight: 800, color: NAVY, marginTop: '2px', lineHeight: 1.2 }}>공실등록</span>
        </Link>
        <Link href="/m/network/map" style={itemStyle} aria-label="공실네트워크">
          {icons.net(active === 'net', color('net'))}
          <span style={labelStyle('net')}>공실네트워크</span>
        </Link>
        <Link href="/m/menu" style={itemStyle} aria-label="MY">
          {myIcon}
          <span style={labelStyle('my')}>MY</span>
        </Link>
      </div>
    </nav>
  );
}

export default function MobileBottomNav() {
  return (
    <Suspense fallback={
      <nav
        className="fixed bottom-0 left-0 w-full z-50 bg-white border-t border-gray-200 pb-safe"
        style={{ position: 'fixed', bottom: 0, left: 0, width: '100%', zIndex: 50, backgroundColor: '#ffffff', borderTop: '1px solid #e5e7eb', height: '60px' }}
      />
    }>
      <MobileBottomNavContent />
    </Suspense>
  );
}
