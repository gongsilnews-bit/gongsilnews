"use client";

import { section2Matches } from "@/utils/formatCategory";
import React, { useMemo } from "react";
import Link from "next/link";
import { usePopularByPeriod, commonSection1 } from "@/components/usePopularByPeriod";
import VideoPlatformBadge, { videoKindOf } from "@/components/VideoPlatformBadge";

/** 사진이 없으면 유튜브 표지 */
function popThumb(a: any): string | null {
  if (a?.thumbnail_url) return a.thumbnail_url;
  const m = String(a?.youtube_url || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/mqdefault.jpg` : null;
}

interface PopularNewsSidebarWidgetProps {
  title?: string;
  selectedSubCategory?: string | null;
  allArticles?: any[];
  category?: string;
  initialPopular?: any[];
}

type PeriodType = "1week" | "1month" | "3months" | "6months" | "1year";

function PopularNewsSidebarWidgetImpl({
  title,
  selectedSubCategory,
  allArticles = [],
  category = "gongsil",
}: PopularNewsSidebarWidgetProps) {
  const [period, setPeriod] = React.useState<PeriodType>("1week");

  // 브라우저 로컬스토리지에 저장된 사용자 선호 기간 불러오기
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("popular_news_period") as PeriodType;
      if (saved && ["1week", "1month", "3months", "6months", "1year"].includes(saved)) {
        setPeriod(saved);
      }
    } catch (e) {}
  }, []);

  const handlePeriodChange = (val: PeriodType) => {
    setPeriod(val);
    try {
      localStorage.setItem("popular_news_period", val);
    } catch (e) {}
  };

  // 1. 해당 2차 카테고리 필터링 + 기간별(주간/월간 실제클릭수 또는 기간별 조회수) 상위 5개 추출
  const localPopular = useMemo(() => {
    let pool = allArticles;

    // 세부 카테고리가 선택되었으면 해당 카테고리로 필터링
    if (selectedSubCategory && selectedSubCategory !== "전체") {
      const subList = pool.filter((a) => section2Matches(a.section2, selectedSubCategory));
      if (subList.length > 0) {
        pool = subList;
      }
    }

    // 2. 기간별 정렬 및 필터링
    if (period === "1week") {
      // 주간 실제 클릭수(views_week) 우선 정렬
      pool = [...pool].sort((a, b) => {
        const aVal = a.views_week ?? a.view_count ?? 0;
        const bVal = b.views_week ?? b.view_count ?? 0;
        if (bVal !== aVal) return bVal - aVal;
        return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
      });
    } else if (period === "1month") {
      // 월간 실제 클릭수(views_month) 우선 정렬
      pool = [...pool].sort((a, b) => {
        const aVal = a.views_month ?? a.view_count ?? 0;
        const bVal = b.views_month ?? b.view_count ?? 0;
        if (bVal !== aVal) return bVal - aVal;
        return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
      });
    } else {
      // 지난 3개월, 6개월, 1년: 발행일 기준 필터 후 누적 조회수 정렬
      const now = new Date();
      const cutoff = new Date();
      if (period === "3months") cutoff.setMonth(now.getMonth() - 3);
      else if (period === "6months") cutoff.setMonth(now.getMonth() - 6);
      else if (period === "1year") cutoff.setFullYear(now.getFullYear() - 1);

      const filtered = pool.filter((a) => a.published_at && new Date(a.published_at) >= cutoff);
      const targetPool = filtered.length > 0 ? filtered : pool;

      pool = [...targetPool].sort((a, b) => {
        const diff = (b.view_count || 0) - (a.view_count || 0);
        if (diff !== 0) return diff;
        return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
      });
    }

    const top5 = pool.slice(0, 6); // 사진 카드 2개씩 → 6개 (2026-12-13)

    // 6개 미만일 경우 안전망 보충
    if (top5.length < 6) {
      const existingIds = new Set(top5.map((a) => a.id));
      const remaining = allArticles
        .filter((a) => !existingIds.has(a.id))
        .sort((a, b) => (b.views_week ?? b.view_count ?? 0) - (a.views_week ?? a.view_count ?? 0));
      return [...top5, ...remaining.slice(0, 6 - top5.length)];
    }

    return top5;
  }, [allArticles, selectedSubCategory, period]);
  // 기간을 고르면 서버가 이 카테고리 전체에서 상위 5개를 뽑아 온다 (2026-11-24) — 받기 전엔 위 목록
  const section1 = useMemo(() => commonSection1(allArticles), [allArticles]);
  const serverPopular = usePopularByPeriod({ section1, section2: selectedSubCategory, period, count: 6 });
  const popularArticles = serverPopular ?? localPopular;

  // 동적 타이틀: 세부 카테고리명 1:1 반영
  const displayTitle = selectedSubCategory && selectedSubCategory !== "전체"
    ? `${selectedSubCategory} 많이 본 뉴스`
    : `${title || "공실뉴스"} 많이 본 뉴스`;

  return (
    <div className="sb-widget" style={{ position: "relative" }}>
      {/* 헤더: 타이틀 + 기간 셀렉트박스 (전체 1줄 깔끔한 구분선) */}
      <div 
        style={{ 
          display: "flex", 
          justifyContent: "space-between",
          alignItems: "center", 
          marginBottom: "15px", 
          paddingBottom: "10px", 
          borderBottom: "1px solid #111",
          gap: "8px",
        }}
      >
        <div 
          style={{ 
            fontSize: "15px", 
            fontWeight: 800, 
            color: "#111", 
            margin: 0,
            padding: 0,
            border: "none",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            flex: 1,
          }}
          title={displayTitle}
        >
          {displayTitle}
        </div>

        {/* 기간 선택 드롭다운 (간결한 프리셋, 상태 로컬 기억) */}
        <select
          value={period}
          onChange={(e) => handlePeriodChange(e.target.value as PeriodType)}
          style={{
            padding: "3px 6px",
            fontSize: "12px",
            fontWeight: 600,
            color: "#374151",
            backgroundColor: "#f9fafb",
            border: "1px solid #d1d5db",
            borderRadius: "4px",
            cursor: "pointer",
            outline: "none",
            flexShrink: 0,
          }}
        >
          <option value="1week">지난 1주일</option>
          <option value="1month">지난 1달</option>
          <option value="3months">지난 3개월</option>
          <option value="6months">지난 6개월</option>
          <option value="1year">지난 1년</option>
        </select>
      </div>

      {/* 랭킹 1~6위 — 사진 카드 2개씩, 사진 위 큰 순위 숫자 (2026-12-13) */}
      {popularArticles.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", rowGap: 16, columnGap: 10 }}>
          {popularArticles.slice(0, 6).map((item, i) => {
            const t = popThumb(item);
            return (
              <Link
                key={item.id}
                href={`/news/${item.article_no || item.id}`}
                className="pop-card"
                style={{ display: "block", textDecoration: "none", color: "inherit", minWidth: 0 }}
                onClick={() => {
                  if (typeof window !== "undefined") {
                    sessionStorage.setItem(`pc_news_scroll_${category}`, window.scrollY.toString());
                  }
                }}
              >
                <div style={{ position: "relative", width: "100%", aspectRatio: "1 / 0.92", borderRadius: 10, overflow: "hidden", background: "#e5e7eb" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {t && <img src={t} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "45%", background: "linear-gradient(to top, rgba(0,0,0,.45), rgba(0,0,0,0))" }} />
                  <span style={{ position: "absolute", left: 10, bottom: 0, fontSize: 50, lineHeight: 1, fontWeight: 900, fontStyle: "italic", color: "#fff", letterSpacing: "-2px", WebkitTextStroke: "1.5px #111", textShadow: "2px 2px 0 rgba(0,0,0,.35)" }}>{i + 1}</span>
                  <VideoPlatformBadge kind={videoKindOf(item)} size={24} inset={6} />
                </div>
                <div className="pop-card-title" style={{ fontSize: 14.5, fontWeight: 600, color: "#222", lineHeight: 1.45, minHeight: "2.9em", marginTop: 8, wordBreak: "keep-all", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", letterSpacing: "-0.3px" }}>{item.title}</div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div style={{ color: "#999", fontSize: 13 }}>등록된 기사가 없습니다.</div>
      )}
    </div>
  );
}

export const PopularNewsSidebarWidget = React.memo(PopularNewsSidebarWidgetImpl);
PopularNewsSidebarWidget.displayName = "PopularNewsSidebarWidget";
