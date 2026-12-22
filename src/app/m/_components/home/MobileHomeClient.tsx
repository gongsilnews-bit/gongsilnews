"use client";

import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";

const MiniVacancyMap = dynamic(() => import("./MiniVacancyMap"), { ssr: false });
import { useRouter } from "next/navigation";
import AuthModal from "@/components/AuthModal";
import BannerSlot from "@/components/BannerSlot";
import { createClient } from "@/utils/supabase/client";

import { SHOW_STUDY, SHOW_STUDY_MOBILE_TAB, SHOW_STUDY_HOME } from "@/utils/siteFlags";
import VideoPlatformBadge, { videoKindOf, VideoCoverFallback } from "@/components/VideoPlatformBadge";
import MainBrandedBanners from "@/components/home/MainBrandedBanners";
import VideoPreviewFrame, { videoOfArticle, pvRef, usePreviewPlaying, useDragScroll } from "@/components/home/HomeVideoCard";
import { cameByBack } from "../navTrack";
function formatDate(d: string) {
  if (!d) return "";
  const dt = new Date(d);
  const now = new Date();
  const h = Math.floor((now.getTime() - dt.getTime()) / 3600000);
  if (h < 1) return "방금 전";
  if (h < 24) return `${h}시간 전`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}일 전`;
  return `${dt.getMonth() + 1}.${dt.getDate()}`;
}

function formatPrice(v: any): string {
  const dep = v.deposit || 0;
  const rent = v.monthly_rent || 0;
  const trade = v.trade_type || "";
  const fmt = (n: number) => n >= 100000000 ? `${(n/100000000).toFixed(n%100000000===0?0:1)}억` : n >= 10000 ? `${Math.round(n/10000)}만` : `${n}`;
  if (trade === "경매") return fmt(dep);
  if (trade === "월세" && rent > 0) return `${fmt(dep)}/${fmt(rent)}`;
  if (trade === "전세") return `전세 ${fmt(dep)}`;
  if (dep > 0) return fmt(dep);
  return "-";
}

const extractYoutubeId = (url?: string, html?: string): string | null => {
  const rx = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{11})/;
  if (url) {
    const m = url.match(rx);
    if (m) return m[1];
  }
  if (html) {
    const m = html.match(rx);
    if (m) return m[1];
  }
  return null;
};

interface Props {
  vacancies: any[];
  headlineArticles: any[];
  gongsilArticles: any[];
  realestateArticles: any[];
  marketingArticles: any[];
  lifeArticles: any[];
  lectures: any[];
  dronePosts: any[];
  auctionCount?: number;
  videoArticles?: any[];
  /** 메인 최하단 롤링 중 [모바일 첫 화면에도 보이기] 체크한 배너 */
  bottomBanners?: any[];
}

const CATEGORIES = [
  { key: "home", label: "홈", path: "/m" },
  { key: "news", label: "뉴스", path: "/m/news_gongsil" },
  { key: "gongsil", label: "공실네트워크", path: "/m/network" },
  ...(SHOW_STUDY || SHOW_STUDY_MOBILE_TAB ? [{ key: "study", label: "부동산특강", path: "/m/study" }] : []),
  // 커뮤니티 탭은 모바일에서 숨김 (2026-11-11 사장님) — { key: "community", label: "커뮤니티", path: "/m/board?id=free" },
];

export default function MobileHomeClient(props: Props) {
  const { headlineArticles, gongsilArticles, realestateArticles, marketingArticles, lifeArticles, lectures, dronePosts, auctionCount, videoArticles, bottomBanners } = props;
  const router = useRouter();
  const [vacancies, setVacancies] = useState<any[]>([]);
  const [isMapLoading, setIsMapLoading] = useState(true);
  const [heroIdx, setHeroIdx] = useState(0);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isSwipingHero, setIsSwipingHero] = useState(false);

  const heroScrollRef = useRef<HTMLDivElement>(null);
  const mobileVideoScrollRef = useRef<HTMLDivElement>(null);
  const [isVideoHovered, setIsVideoHovered] = useState(false);

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // ── 공실스터디 카드 클릭 시: 클릭 이미지는 그대로 유지되고 배경이 줌아웃되며 다음 화면으로 매끄럽게 전환 ──
  const [transitioningLecId, setTransitioningLecId] = useState<string | null>(null);

  const handleStudyCardClick = (e: React.MouseEvent<HTMLAnchorElement>, lec: any) => {
    e.preventDefault();
    if (transitioningLecId) return;

    setTransitioningLecId(lec.id);
    saveHomeScroll();

    // 프리페치로 즉각 이동 준비
    router.prefetch(`/m/study_read?id=${lec.id}`);

    setTimeout(() => {
      router.push(`/m/study_read?id=${lec.id}`);
    }, 200);
  };

  useEffect(() => {
    const handlePageShow = () => {
      setTransitioningLecId(null);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  // 동영상뉴스 영상 기사와 텍스트 기사 완벽 분리
  const ytRx = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{11})/;
  const gongsilVideoArticles = gongsilArticles.filter((a: any) => {
    if (a.youtube_url && ytRx.test(a.youtube_url)) return true;
    if (a.content && ytRx.test(a.content)) return true;
    return false;
  });
  const videoArts = videoArticles && videoArticles.length > 0 ? videoArticles : gongsilVideoArticles;

  // 공실뉴스 칸도 동영상 기사 포함 (2026-12-22, 옛: 영상 뺀 글 기사 5개)

  // 모바일 동영상뉴스 영상 캐러셀 3.8초 간격 자동 롤링
  useEffect(() => {
    if (videoArts.length <= 1 || isVideoHovered) return;
    const interval = setInterval(() => {
      if (!mobileVideoScrollRef.current) return;
      const { scrollLeft, scrollWidth, clientWidth } = mobileVideoScrollRef.current;
      const scrollStep = clientWidth * 0.65;
      if (scrollLeft + clientWidth >= scrollWidth - 15) {
        mobileVideoScrollRef.current.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        mobileVideoScrollRef.current.scrollBy({ left: scrollStep, behavior: "smooth" });
      }
    }, 3800);
    return () => clearInterval(interval);
  }, [videoArts.length, isVideoHovered]);

  const [mapBounds, setMapBounds] = useState<any>(null);

  useEffect(() => {
    async function loadVacancies() {
      if (!mapBounds) return; // bounds가 준비될 때까지 대기
      setIsMapLoading(true);
      const { getVacanciesForMap } = await import("@/app/actions/vacancy");
      // 🚀 뷰포트 기준 로딩: 현재 지도 bounds 영역의 경공매 매물 조회
      const res = await getVacanciesForMap({ bbox: mapBounds, limit: 1200, is_auction: true });
      if (res.success && res.data) {
        setVacancies(res.data);
      }
      setIsMapLoading(false);
    }
    loadVacancies();
  }, [mapBounds]);

  useEffect(() => {
    async function getSession() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: memberData } = await supabase
          .from("members")
          .select("role")
          .eq("id", user.id)
          .single();
        setCurrentUser({ ...user, role: memberData?.role });
      } else {
        setCurrentUser(null);
      }
    }
    getSession();
  }, []);

  // 홈 화면 자리 되살리기 (2026-12-14): 누른 링크와 그 화면 속 높이를 기억했다가, 뒤로 오면 그 링크가 같은 높이에 올 때까지 맞춘다.
  // 예전엔 숫자 한 번만 맞춰서, 지도·배너·사진이 늦게 뜨며 키가 바뀌면 자리가 어긋났음(됐다 안 됐다).
  const homeRootRef = useRef<HTMLDivElement>(null);
  const HOME_BACK_KEY = 'mobile_home_back';
  const saveHomeBack = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement)?.closest?.('a[href]') as HTMLAnchorElement | null;
    const root = homeRootRef.current;
    if (!a || !root || !root.contains(a)) return;
    const href = a.getAttribute('href') || '';
    if (!href.startsWith('/')) return;
    const same = Array.from(root.querySelectorAll('a[href]')).filter((x) => x.getAttribute('href') === href);
    const save = { href, idx: Math.max(0, same.indexOf(a)), top: a.getBoundingClientRect().top, y: window.scrollY, t: Date.now() };
    try { sessionStorage.setItem(HOME_BACK_KEY, JSON.stringify(save)); } catch { /* 무시 */ }
  };
  const saveHomeScroll = () => { /* 맨 바깥 틀의 onClickCapture 가 저장함 */ };

  useLayoutEffect(() => {
    let b: { href: string; idx: number; top: number; y: number; t: number } | null = null;
    try { b = JSON.parse(sessionStorage.getItem(HOME_BACK_KEY) || 'null'); } catch { b = null; }
    // 뒤로 가기로 왔을 때만 (아래 [홈] 단추로 새로 오면 맨 위부터)
    if (!b || Date.now() - b.t > 30 * 60 * 1000 || !cameByBack()) return;
    const done = () => { try { sessionStorage.removeItem(HOME_BACK_KEY); } catch { /* 무시 */ } };
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, b.y);
    let stop = false;
    const QUIT = ['touchstart', 'wheel', 'mousedown', 'keydown'] as const;
    const off = () => QUIT.forEach((ev) => window.removeEventListener(ev, quit));
    const quit = () => { stop = true; done(); off(); };
    QUIT.forEach((ev) => window.addEventListener(ev, quit, { passive: true }));
    // 10초 동안 계속 맞춘다 (자리가 맞았다고 일찍 끝내면, 늦게 뜬 지도·배너에 밀려 어긋남) — 손대면 바로 멈춤
    const started = Date.now();
    const tick = () => {
      if (stop || !b) return;
      const finish = () => { done(); off(); };
      if (Date.now() - started > 10000) { finish(); return; }
      const root = homeRootRef.current;
      const el = root ? (Array.from(root.querySelectorAll('a[href]')).filter((x) => x.getAttribute('href') === b!.href)[b.idx] as HTMLElement | undefined) : undefined;
      if (el) {
        const d = el.getBoundingClientRect().top - b.top;
        if (Math.abs(d) > 2) window.scrollBy(0, d);
      } else if (Math.abs(window.scrollY - b.y) > 2) window.scrollTo(0, b.y);
      setTimeout(tick, 120);
    };
    tick();
    return () => { stop = true; off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 헤드라인 자동 슬라이드 (3초마다) ──
  useEffect(() => {
    if (headlineArticles.length <= 1 || isSwipingHero) return;
    const timer = setInterval(() => {
      if (heroScrollRef.current) {
        const width = heroScrollRef.current.clientWidth;
        const maxScroll = heroScrollRef.current.scrollWidth - width;
        let nextScroll = heroScrollRef.current.scrollLeft + width;
        if (nextScroll > maxScroll + 10) nextScroll = 0;
        heroScrollRef.current.scrollTo({ left: nextScroll, behavior: "smooth" });
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [headlineArticles.length, isSwipingHero]);

  return (
    <div
      ref={homeRootRef}
      onClickCapture={saveHomeBack}
      style={{ display: "flex", flexDirection: "column", width: "100%", background: "#F4F6F8", minHeight: "100vh", paddingBottom: "80px", letterSpacing: "-0.3px", overflow: "hidden" }}
    >
      {/* 네비게이션 메뉴 (네이버 모바일 스타일 가로 스와이프) */}
      <div
        className="hide-scrollbar"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        style={{
          display: "flex",
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
          touchAction: "pan-x",
          backgroundColor: "#ffffff",
          borderBottom: "1px solid #f0f0f0", // Subtle border under nav instead of thick background
          position: "fixed",
          top: "50px", // Match new header height
          left: "50%",
          transform: "translateX(-50%)",
          width: "100%",
          maxWidth: "448px",
          zIndex: 40,
          scrollBehavior: "smooth",
        }}
      >
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            onClick={() => {
              if (cat.key === "home") return;
              router.push(cat.path);
            }}
            style={{
              flexShrink: 0,
              padding: "11px 16px 0",
              fontSize: "17px",
              fontWeight: cat.key === "home" ? 700 : 500,
              color: cat.key === "home" ? "#1a2e50" : "#222222",
              background: "none",
              border: "none",
              cursor: "pointer",
              transition: "all 0.2s",
              whiteSpace: "nowrap",
              letterSpacing: "-0.3px",
            }}
          >
            <span style={{
              display: "inline-block",
              paddingBottom: "5px",
              borderBottom: cat.key === "home" ? "3px solid #1a2e50" : "3px solid transparent",
            }}>
              {cat.label}
            </span>
          </button>
        ))}
      </div>
      {/* 카테고리 바 높이만큼 공간 확보 */}
      <div style={{ height: "46px" }} />

      {/* ① Hero 배너 (헤드라인 기사) — CSS Scroll Snap 으로 변경하여 버벅임 제거 */}
      {headlineArticles.length > 0 && (
        <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", maxHeight: 280 }}>
          <div
            ref={heroScrollRef}
            className="no-scrollbar"
            style={{ 
              display: "flex", width: "100%", height: "100%", 
              overflowX: "auto", scrollSnapType: "x mandatory", scrollBehavior: "smooth", WebkitOverflowScrolling: "touch",
              overscrollBehaviorX: "contain"
            }}
            onTouchStart={(e) => { e.stopPropagation(); setIsSwipingHero(true); }}
            onTouchEnd={() => setIsSwipingHero(false)}
            onScroll={(e) => {
               const scrollLeft = e.currentTarget.scrollLeft;
               const width = e.currentTarget.clientWidth;
               if (width > 0) {
                 const newIdx = Math.round(scrollLeft / width);
                 if (newIdx !== heroIdx) setHeroIdx(newIdx);
               }
            }}
          >
            {headlineArticles.slice(0, 5).map((hero, i) => (
              <Link key={i} href={`/m/news/${hero.article_no || hero.id}`} onClick={saveHomeScroll} style={{ width: "100%", height: "100%", flexShrink: 0, scrollSnapAlign: "start", scrollSnapStop: "always", position: "relative", display: "block", textDecoration: "none" }}>
                {hero.thumbnail_url ? (
                  <Image
                    src={hero.thumbnail_url}
                    alt={hero.title}
                    fill
                    priority={i === 0}
                    loading={i === 0 ? "eager" : "lazy"}
                    sizes="(max-width: 448px) 100vw, 448px"
                    style={{ objectFit: "cover" }}
                  />
                ) : (
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg,#1a2e50,#2d4a7a)" }} />
                )}
                {/* 2026-12-13 사장님: 가운데 공실뉴스 재생 로고 대신 오른쪽 위에 영상 종류 로고 (유튜브·쇼츠·릴스·틱톡) */}
                <VideoPlatformBadge kind={videoKindOf(hero) || (extractYoutubeId(hero.youtube_url, hero.content) ? "youtube" : null)} size={36} inset={12} />
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top,rgba(0,0,0,0.85) 0%,rgba(0,0,0,0.2) 55%,transparent 100%)", pointerEvents: "none" }} />
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "16px", zIndex: 2, pointerEvents: "none" }}>
                  <span style={{ background: "#dc2626", color: "#fff", fontSize: 12, fontWeight: 700, padding: "3px 8px", borderRadius: 3, display: "inline-block", marginBottom: 8, letterSpacing: "0.5px" }}>HEADLINE</span>
                  <h2 style={{ color: "#fff", fontSize: 19, fontWeight: 800, lineHeight: 1.45, wordBreak: "keep-all", margin: 0, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", letterSpacing: "-0.5px" }}>{hero.title}</h2>
                  <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, marginTop: 6, marginBottom: 0, letterSpacing: "-0.2px" }}>{hero.author_name} · {formatDate(hero.published_at || hero.created_at)}</p>
                </div>
              </Link>
            ))}
          </div>
          
          {/* 하단 점(인디케이터) */}
          {headlineArticles.length > 1 && (
            <div style={{ position: "absolute", bottom: 12, right: 12, display: "flex", gap: 6, alignItems: "center", zIndex: 10, pointerEvents: "none" }}>
              {headlineArticles.slice(0, 5).map((_, i) => (
                <div key={i} style={{ width: i === heroIdx ? 20 : 6, height: 6, borderRadius: 3, background: i === heroIdx ? "#fff" : "rgba(255,255,255,0.4)", transition: "all 0.3s" }} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ② 실시간 경공매 - 카카오 지도 미리보기 */}
      <div style={{ background: "#fff", marginBottom: 12, borderBottom: "1px solid #f0f0f0", position: "relative" }}>
        <div className="sec-hd">
          <h2>
            실시간 경공매 <span style={{ color: "#ea580c" }}>{(auctionCount || 10820).toLocaleString()}</span>건
          </h2>
          {/* 더보기 → 공실네트워크 첫 화면 (2026-11-30 사장님) */}
          <Link href="/m/network" style={{ fontSize: 15, color: "#999999", textDecoration: "none", letterSpacing: "-0.2px" }}>더보기 ›</Link>
        </div>
        <div style={{ padding: "0 16px 16px", position: "relative" }}>
          <MiniVacancyMap vacancies={vacancies} isLoading={isMapLoading} onBoundsChange={setMapBounds} />
        </div>
      </div>

      {/* ② 공실뉴스 (텍스트 기사 5건) */}
      <NewsSection title="공실뉴스" href="/m/news_gongsil" articles={gongsilArticles} onArticleClick={saveHomeScroll} />

      {/* ③ 부동산·경제 */}
      <NewsSection title="부동산·경제" href="/m/news_politics" articles={realestateArticles} onArticleClick={saveHomeScroll} />

      {/* ④ 동영상뉴스 칸 없앰 → PC 와 같은 BRANDED CONTENTS 배너, 모바일은 한 장씩 롤링 (2026-12-13 사장님) */}
      <MainBrandedBanners mobile />

      {/* ⑤ AI마케팅 */}
      <NewsSection title="AI마케팅" href="/m/news_marketing" articles={marketingArticles} onArticleClick={saveHomeScroll} />

      {/* ⑥ 라이프·오피니언 */}
      <NewsSection title="라이프·오피니언" href="/m/news_etc" articles={lifeArticles} onArticleClick={saveHomeScroll} />

      {/* ⑨ 공실스터디 (PC SpecialLectureBanner 대응) */}
      {(SHOW_STUDY || SHOW_STUDY_HOME) && lectures.length > 0 && (
        // 바탕 곤색 — 맨 위 머리줄과 같은 #102142 (2026-11-30 사장님: "색상 곤색으로", 예전 짙은 녹색)
        <div style={{ background: "#102142", marginBottom: 12 }}>
          <div className="sec-hd">
            <h2 style={{ color: "#fff" }}>부동산특강</h2>
            <Link href="/m/study" style={{ fontSize: 15, color: "rgba(255,255,255,0.7)", textDecoration: "none" }}>더보기 ›</Link>
          </div>
          <div className="no-scrollbar" style={{ display: "flex", gap: 12, padding: "0 16px 20px", overflowX: "auto" }} onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
            {lectures.map((lec: any) => {
              const isSelected = transitioningLecId === lec.id;
              return (
                <Link key={lec.id} href={`/m/study_read?id=${lec.id}`}
                  onClick={(e) => handleStudyCardClick(e, lec)}
                  className="study-card-tap"
                  style={{
                    flexShrink: 0,
                    width: 180,
                    borderRadius: 12,
                    overflow: "hidden",
                    boxShadow: isSelected ? "0 12px 28px rgba(5, 150, 105, 0.25)" : "0 2px 8px rgba(0,0,0,0.08)",
                    border: isSelected ? "2px solid #059669" : "1px solid #f3f4f6",
                    background: "#fff",
                    textDecoration: "none",
                    display: "block",
                    cursor: "pointer",
                    position: "relative",
                    zIndex: isSelected ? 9999 : 1,
                    transform: isSelected ? "scale(1.02)" : "scale(1)",
                  }}>
                  <div style={{ width: "100%", height: 112, overflow: "hidden", background: "#e5e7eb", position: "relative" }}>
                    {lec.thumbnail_url
                      ? <Image src={lec.thumbnail_url} alt={lec.title} fill style={{ objectFit: "cover" }} sizes="50vw" />
                      : <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg,#667eea,#764ba2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, fontWeight: 700, padding: "0 8px", textAlign: "center" }}>{lec.category || "특강"}</div>}
                  </div>
                  <div style={{ padding: "10px" }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#8a3ffc", display: "block", marginBottom: 4, letterSpacing: "-0.2px" }}>{lec.category}</span>
                    <p style={{ fontSize: 15, fontWeight: 700, color: "#333333", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", margin: "0 0 6px", wordBreak: "keep-all", letterSpacing: "-0.3px" }}>{lec.title}</p>
                    <p style={{ fontSize: 14, color: "#666666", margin: 0 }}>{lec.instructor_name || "공실마스터"}</p>
                    <p style={{ fontSize: 15, fontWeight: 800, color: "#333333", marginTop: 6 }}>{lec.discount_price || lec.price ? `${(lec.discount_price || lec.price).toLocaleString()}P` : "무료"}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* 홈 맨 아래 — 앱 설치 상자 대신 PC와 같은 하단 롤링 배너 (체크한 것만, 2026-12-03 사장님) */}
      {bottomBanners && bottomBanners.length > 0 && (
        <div style={{ margin: "8px 0 12px" }}>
          <BannerSlot placement="MAIN_BOTTOM_FULL" slideBg="#fafafa" slideCompact initialBanners={bottomBanners} />
        </div>
      )}

      <style>{`
        .no-scrollbar::-webkit-scrollbar{display:none;}
        .no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}
        .tap{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;transition:transform 0.12s cubic-bezier(0.2,0.8,0.2,1),background-color 0.12s ease;will-change:transform;}
        .tap:active{background-color:#F4F6F8 !important;transform:scale(0.985);}
        .sec-hd{display:flex;align-items:center;justify-content:space-between;padding:20px 16px 14px;}
        .sec-hd h2{font-size:18px;font-weight:800;color:#333333;margin:0;letter-spacing:-0.5px;}
        .sec-hd a{font-size:15px;color:#999999;text-decoration:none;display:flex;align-items:center;gap:2px;letter-spacing:-0.2px;}
        .art-row{display:flex;gap:12px;padding:12px 14px;margin:0 4px;cursor:pointer;border-bottom:1px solid #f0f0f0;border-radius:8px;transition:transform 0.12s cubic-bezier(0.2,0.8,0.2,1),background-color 0.12s ease;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;text-decoration:none;will-change:transform;}
        .art-row:last-child{border-bottom:none;}
        .art-row:active{background-color:#F4F6F8 !important;transform:scale(0.985);}
        .skeleton{background:linear-gradient(90deg,#f3f4f6 25%,#e5e7eb 50%,#f3f4f6 75%);background-size:200% 100%;animation:shimmer 1.5s infinite;border-radius:6px;}
        @keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
      `}</style>

      {/* 떠 있는 [공실등록] 단추는 뺌 — 아래 메뉴 가운데 ＋공실등록이 같은 일 (2026-11-30 사장님: "홈에서 공실등록 필요 없음") */}

      {/* 로그인 모달 (공실등록 등 로그인이 필요한 동작에서 연다) */}
      {isAuthModalOpen && (
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          initialTab="login"
        />
      )}

      {/* ── 공실스터디 카드 클릭 전환: 클릭 카드는 유지된 채 배경이 줌아웃/어두워지며 현재 창에서 상세 페이지로 즉시 이동 ── */}
      {transitioningLecId && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9998,
            backgroundColor: "rgba(0, 0, 0, 0.45)",
            animation: "studyBgZoomOut 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            pointerEvents: "none",
          }}
        />
      )}

      <style>{`
        @keyframes studyBgZoomOut {
          from {
            opacity: 0;
            backdrop-filter: blur(0px);
          }
          to {
            opacity: 1;
            backdrop-filter: blur(4px);
          }
        }
        .study-card-tap {
          -webkit-tap-highlight-color: transparent;
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, border-color 0.2s ease;
        }
        .study-card-tap:active {
          transform: scale(0.98) !important;
          border-color: #059669 !important;
        }
      `}</style>
    </div>
  );
}

function NewsSection({ title, href, articles, onArticleClick }: { title: string; href: string; articles: any[]; onArticleClick?: () => void; }) {
  const playing = usePreviewPlaying();
  const dragScroll = useDragScroll();
  if (articles.length === 0) return null;
  // 2026-12-22 사장님 "모바일 메인도 PC처럼": 위 회색 칸에 세로로 긴 카드(동영상 기사 먼저, 옆으로 밀어 보기) + 아래 목록 3줄
  const vids = articles.filter((a: any) => !!videoOfArticle(a)).slice(0, 6);
  const cards = [...vids, ...articles.filter((a: any) => !vids.includes(a)).slice(0, Math.max(0, 3 - vids.length))];
  const rows = articles.filter((a: any) => !cards.includes(a)).slice(0, 3);
  const kindOf = (a: any) => videoKindOf(a) || (extractYoutubeId(a.youtube_url, a.content) ? "youtube" : null);

  return (
    <div style={{ background: "#fff", marginBottom: 12, borderBottom: "1px solid #f0f0f0" }}>
      <div className="sec-hd">
        <h2>{title}</h2>
        <Link href={href} style={{ fontSize: 15, color: "#999999", textDecoration: "none", letterSpacing: "-0.2px" }}>더보기 ›</Link>
      </div>
      {/* 위 — 세로로 긴 카드, 옆으로 밀어 보기 · 화면에 보이는 첫 영상 카드만 소리 없이 재생 */}
      <div className="mv-row" {...dragScroll}
        onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()} style={{ touchAction: "pan-x pan-y", WebkitOverflowScrolling: "touch",  display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x mandatory", padding: 12, margin: "4px 12px 6px", background: "#f1f3f5", borderRadius: 12, scrollbarWidth: "none" }}>
        {cards.map((a: any) => {
          const kind = kindOf(a);
          const id = String(a.id);
          const isVid = !!videoOfArticle(a);
          return (
            <Link key={a.id} href={`/m/news/${a.article_no || a.id}`} className="tap" onClick={onArticleClick} ref={isVid ? pvRef(id) : undefined}
              style={{ position: "relative", display: "block", flex: "0 0 42%", aspectRatio: "3 / 4", borderRadius: 10, overflow: "hidden", background: "#111", textDecoration: "none", scrollSnapAlign: "start" }}>
              {a.thumbnail_url ? <Image src={a.thumbnail_url} alt="" fill style={{ objectFit: "cover" }} sizes="45vw" />
                : (kind === "instagram" || kind === "tiktok") ? <VideoCoverFallback kind={kind} size={40} /> : null}
              {isVid && playing === id && <VideoPreviewFrame article={a} vertical={kind !== "youtube" && kind !== null} />}
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0) 40%, rgba(0,0,0,.82) 100%)", pointerEvents: "none" }} />
              {!(!a.thumbnail_url && (kind === "instagram" || kind === "tiktok")) && <VideoPlatformBadge kind={kind} size={24} inset={6} />}
              <div style={{ position: "absolute", left: 10, right: 10, bottom: 10 }}>
                <h3 style={{ fontSize: 14.5, fontWeight: 800, color: "#fff", lineHeight: 1.4, margin: "0 0 4px", wordBreak: "keep-all", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", letterSpacing: "-0.4px", textShadow: "0 1px 3px rgba(0,0,0,.5)" }}>{a.title}</h3>
                <p style={{ fontSize: 11.5, color: "rgba(255,255,255,.8)", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{formatDate(a.published_at || a.created_at)}</p>
              </div>
            </Link>
          );
        })}
      </div>
      <style>{`.mv-row::-webkit-scrollbar { display: none; }`}</style>
      {/* 아래 목록 3줄 */}
      {rows.map((a: any) => (
        <Link key={a.id} href={`/m/news/${a.article_no || a.id}`} className="tap art-row" onClick={onArticleClick} style={{ display: "flex" }}>
          {/* 사진은 왼쪽 (2026-12-22 사장님) */}
          {a.thumbnail_url && (
            <div style={{ width: 104, height: 80, borderRadius: 8, overflow: "hidden", flexShrink: 0, background: "#e5e7eb", position: "relative" }}>
              <Image src={a.thumbnail_url} alt="" fill style={{ objectFit: "cover" }} sizes="104px" />
              <VideoPlatformBadge kind={kindOf(a)} size={22} inset={5} />
            </div>
          )}
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 18, fontWeight: 600, color: "#333333", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", wordBreak: "keep-all", margin: "0 0 6px", letterSpacing: "-0.3px" }}>{a.title}</p>
            <p style={{ fontSize: 14, color: "#222222", fontWeight: 500, margin: 0, letterSpacing: "-0.2px" }}>{a.author_name} · {formatDate(a.published_at || a.created_at)}</p>
          </div>
        </Link>
      ))}
      {/* 칸 끝 [더보기 ∨] (2026-12-13 사장님, 모바일 뉴스와 같이) */}
      <div style={{ padding: "0 12px 14px" }}>
        <Link href={href} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 46, border: "1px solid #d1d5db", background: "#fff", fontSize: 14.5, fontWeight: 700, color: "#111", textDecoration: "none" }}>
          더보기
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
        </Link>
      </div>
    </div>
  );
}

