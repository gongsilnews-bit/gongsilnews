"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { getBannersByPlacement, trackBannerClick, trackBannerView } from "@/app/actions/banner";
import { matchCategory } from "@/constants/categories";

interface BannerSlotProps {
  placement: string;
  category?: string;
  tab?: string;
  className?: string;
  style?: React.CSSProperties;
  initialBanners?: any[];
  /** 옆으로 미끄러지는 슬라이드 + 선 화살표 (메인 하단 배너, 2026-12-03 사장님). 값은 띠 바탕색 */
  slideBg?: string;
  /** 휴대폰처럼 좁은 칸: 화살표를 작게 */
  slideCompact?: boolean;
}

/** 배너 자리별 안내 크기 (관리자 배너 등록 화면과 같게) — 그림이 오기 전 빈칸을 이 비율로 잡아
 *  화면이 크게 벌어졌다 줄어드는 출렁임을 막음 (2026-12-08 사장님). 그림이 오면 실제 비율로 그려짐 */
const SLOT_SIZE: Record<string, [number, number]> = {
  TOP_FULL: [1920, 80],
  MOBILE_TOP_STRIP: [750, 100],
  MAIN_TOP: [1200, 200],
  MAIN_MIDDLE: [1200, 150],
  SIDEBAR: [320, 500],
  LIST_INLINE: [800, 120],
  LIST_SIDEBAR: [320, 500],
  NEWS_DETAIL: [800, 150],
  MOBILE_NEWS_TOP: [600, 260],
};

function filterSlotBanners(list: any[], placement: string, category?: string, tab?: string) {
  let fetched = list;
  if ((placement === "LIST_INLINE" || placement === "LIST_SIDEBAR") && category) {
    fetched = fetched.filter(b => {
      const parts = (b.link_target || "_blank").split("|");
      if (parts.length > 1) {
        const targets = parts[1].split(",");
        return matchCategory(targets, category);
      }
      return true;
    });
  }
  if (placement === "MOBILE_NEWS_TOP" && tab) {
    fetched = fetched.filter(b => {
      const parts = (b.link_target || "_blank").split("|");
      if (parts.length > 1) {
        const targets = parts[1].split(",").map((t: string) => t.trim());
        const currentTabAliases = [
          tab,
          tab === "all" ? "all" : "",
          tab === "news_gongsil" ? "gongsil" : "",
          tab === "news_politics" ? "realty" : "",
          tab === "news_marketing" ? "ai" : "",
          tab === "news_etc" ? "life" : "",
        ].filter(Boolean);
        return targets.some((t: string) => currentTabAliases.includes(t));
      }
      return true;
    });
  }
  return fetched;
}

export default function BannerSlot({ placement, category, tab, className, style, initialBanners, slideBg, slideCompact }: BannerSlotProps) {
  const [banners, setBanners] = useState<any[]>(() => {
    if (!initialBanners) return [];
    const filtered = filterSlotBanners(initialBanners, placement, category, tab);
    return filtered.map(b => ({ ...b, parsed_target: (b.link_target || "_blank").split("|")[0] }));
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  // 슬라이드: 나가는 배너와 방향 (1 = 왼쪽에서 오른쪽으로, -1 = 반대)
  const [leaving, setLeaving] = useState<{ index: number; dir: 1 | -1; key: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const viewedRef = useRef<Set<string>>(new Set());

  /* ── 배너 데이터 로드 ── */
  useEffect(() => {
    if (initialBanners !== undefined) return;
    
    async function load() {
      const res = await getBannersByPlacement(placement);
      if (res.success && res.data.length > 0) {
        const filtered = filterSlotBanners(res.data, placement, category, tab);
        setBanners(filtered.map(b => ({ ...b, parsed_target: (b.link_target || "_blank").split("|")[0] })));
      } else {
        setBanners([]);
      }
    }
    load();
  }, [placement, category, tab, initialBanners]);

  /* ── 슬라이드로 넘기기 ── */
  const goTo = (next: number, dir: 1 | -1) => {
    if (next === currentIndex) return;
    setLeaving({ index: currentIndex, dir, key: Date.now() });
    setCurrentIndex(next);
  };

  /* ── 자동 롤링 ── */
  useEffect(() => {
    if (banners.length <= 1) return;

    const rotatingBanners = banners.filter(b => b.auto_rotate);
    if (rotatingBanners.length === 0 && banners.length <= 1) return;

    if (slideBg && paused) return;

    const interval = banners[currentIndex]?.rotate_interval || 3;
    timerRef.current = setInterval(() => {
      if (slideBg) goTo((currentIndex + 1) % banners.length, 1);
      else setCurrentIndex(prev => (prev + 1) % banners.length);
    }, interval * 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banners, currentIndex, paused]);

  /* ── Intersection Observer: 노출 추적 ── */
  useEffect(() => {
    if (!containerRef.current || banners.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const banner = banners[currentIndex];
            if (banner && !viewedRef.current.has(banner.id)) {
              viewedRef.current.add(banner.id);
              trackBannerView(banner.id);
            }
          }
        });
      },
      { threshold: 0.5 }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [banners, currentIndex]);

  /* ── 클릭 핸들러 ── */
  const handleClick = useCallback((banner: any) => {
    // 먼저 링크 열기 (동기 — 팝업 차단 방지)
    if (banner.link_url) {
      const url = banner.link_url.startsWith("http") ? banner.link_url : `https://${banner.link_url}`;
      window.open(url, banner.parsed_target || "_blank");
    }
    // 클릭 추적은 백그라운드로
    trackBannerClick(banner.id, window.location.href, navigator.userAgent);
  }, []);

  if (banners.length === 0) return null;

  const banner = banners[currentIndex];
  if (!banner) return null;

  if (slideBg) {
    const n = banners.length;
    const dir = leaving?.dir ?? 1;
    const imgStyle: React.CSSProperties = {
      objectFit: "contain",
      // 그림의 흰 바탕이 띠 색으로 보이게 (그림마다 흰색·회색이 달라도 한 색으로)
      mixBlendMode: "multiply",
    };
    const arrowBtn = (side: "left" | "right"): React.CSSProperties => ({
      position: "absolute", top: "50%", [side]: slideCompact ? 4 : 24, transform: "translateY(-50%)",
      width: slideCompact ? 28 : 44, height: slideCompact ? 56 : 88, display: "flex", alignItems: "center", justifyContent: "center",
      background: "transparent", border: "none", padding: 0, cursor: "pointer", zIndex: 3,
    });
    return (
      <div className={className} style={{ ...style, background: slideBg }}>
        <style>{`
          @keyframes bsInFromL { from { transform: translateX(-100%); } to { transform: translateX(0); } }
          @keyframes bsOutToR { from { transform: translateX(0); } to { transform: translateX(100%); } }
          @keyframes bsInFromR { from { transform: translateX(100%); } to { transform: translateX(0); } }
          @keyframes bsOutToL { from { transform: translateX(0); } to { transform: translateX(-100%); } }
          .bs-arrow svg { stroke: #9ca3af; transition: stroke .2s; }
          .bs-arrow:hover svg { stroke: #374151; }
        `}</style>
        <div
          ref={containerRef}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          style={{ position: "relative", overflow: "hidden", aspectRatio: "1920 / 800", background: slideBg }}
        >
          {leaving && leaving.index !== currentIndex && banners[leaving.index] && (
            <div key={`out-${leaving.key}`} style={{ position: "absolute", inset: 0, animation: `${dir === 1 ? "bsOutToR" : "bsOutToL"} .7s ease forwards` }}>
              <Image src={banners[leaving.index].image_url} alt={banners[leaving.index].title} fill sizes="1200px" style={imgStyle} unoptimized={banners[leaving.index].image_url?.includes("supabase")} />
            </div>
          )}
          <div
            key={`in-${currentIndex}-${leaving?.key ?? 0}`}
            onClick={() => handleClick(banner)}
            style={{ position: "absolute", inset: 0, cursor: banner.link_url ? "pointer" : "default", animation: leaving ? `${dir === 1 ? "bsInFromL" : "bsInFromR"} .7s ease` : undefined }}
          >
            <Image src={banner.image_url} alt={banner.title} fill sizes="1200px" style={imgStyle} priority={currentIndex === 0} unoptimized={banner.image_url?.includes("supabase")} />
          </div>

          {n > 1 && (
            <>
              <button className="bs-arrow" aria-label="이전 배너" style={arrowBtn("left")} onClick={(e) => { e.stopPropagation(); goTo((currentIndex - 1 + n) % n, -1); }}>
                <svg width={slideCompact ? 11 : 22} height={slideCompact ? 32 : 64} viewBox="0 0 22 64" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20,2 2,32 20,62" vectorEffect="non-scaling-stroke" /></svg>
              </button>
              <button className="bs-arrow" aria-label="다음 배너" style={arrowBtn("right")} onClick={(e) => { e.stopPropagation(); goTo((currentIndex + 1) % n, 1); }}>
                <svg width={slideCompact ? 11 : 22} height={slideCompact ? 32 : 64} viewBox="0 0 22 64" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="2,2 20,32 2,62" vectorEffect="non-scaling-stroke" /></svg>
              </button>
            </>
          )}
        </div>

        {/* 위치 점 — 그림 글씨를 가리지 않게 그림 아래에 */}
        {n > 1 && (
          <div style={{ display: "flex", justifyContent: "center", gap: 6, padding: "10px 0 14px" }}>
            {banners.map((_, i) => (
              <button
                key={i}
                aria-label={`${i + 1}번째 배너`}
                onClick={() => goTo(i, i > currentIndex ? 1 : -1)}
                style={{
                  width: i === currentIndex ? 18 : 6, height: 6, borderRadius: 3, border: "none", padding: 0, cursor: "pointer",
                  background: i === currentIndex ? "#6b7280" : "#d1d5db", transition: "all .3s ease",
                }}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        marginTop: banner.margin_top || 0,
        marginBottom: banner.margin_bottom || 0,
        borderRadius: 8,
        cursor: banner.link_url ? "pointer" : "default",
        ...style,
      }}
      onClick={() => handleClick(banner)}
    >
      {/* 배너 이미지 (Next.js Image → 자동 WebP 압축 + Lazy Loading) */}
      <Image
        src={banner.image_url}
        alt={banner.title}
        width={(SLOT_SIZE[placement] || [1200, 400])[0]}
        height={(SLOT_SIZE[placement] || [1200, 400])[1]}
        sizes="100vw"
        style={{
          width: "100%",
          height: "auto",
          display: "block",
        }}
        priority={currentIndex === 0}
        unoptimized={banner.image_url?.includes('supabase')}
      />

      {/* 인디케이터 (2개 이상일 때) */}
      {banners.length > 1 && (
        <div style={{
          position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)",
          display: "flex", gap: 6, padding: "4px 8px", background: "rgba(0,0,0,0.4)",
          borderRadius: 20,
        }}>
          {banners.map((_, i) => (
            <button
              key={i}
              onClick={(e) => { e.stopPropagation(); setCurrentIndex(i); }}
              style={{
                width: i === currentIndex ? 16 : 6,
                height: 6,
                borderRadius: 3,
                border: "none",
                background: i === currentIndex ? "#fff" : "rgba(255,255,255,0.5)",
                cursor: "pointer",
                padding: 0,
                transition: "all 0.3s ease",
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
