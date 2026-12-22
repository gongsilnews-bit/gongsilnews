"use client";

import { useState, useLayoutEffect, useRef, useEffect } from "react";
import Link from "next/link";
import BannerSlot from "@/components/BannerSlot";
import VideoPlatformBadge, { videoKindOf, VideoCoverFallback } from "@/components/VideoPlatformBadge";
import VideoPreviewFrame, { videoOfArticle } from "@/components/home/HomeVideoCard";

interface CategoryNewsGridProps {
  allNewsArticles?: any[];
  gongsilVideoArticles?: any[];
  videoArticles?: any[];
  mapArticles?: any[];
  issueRightBanners?: any[];
  middleIssueBanners?: any[];
  /** 공실뉴스·부동산경제 줄과 AI마케팅 줄 사이에 넣을 칸 (부동산특강) */
  middleSlot?: React.ReactNode;
}

export default function CategoryNewsGrid({ allNewsArticles = [], gongsilVideoArticles = [], videoArticles, mapArticles = [], issueRightBanners, middleIssueBanners, middleSlot }: CategoryNewsGridProps) {
  // PC 홈 스크롤 복원: 기사 클릭 후 뒤로가기 시 보던 위치로 즉시 복원 (깜빡임 제거)
  useLayoutEffect(() => {
    const savedScroll = sessionStorage.getItem('pc_home_scroll');
    if (savedScroll) {
      const scrollY = parseInt(savedScroll, 10);
      sessionStorage.removeItem('pc_home_scroll');
      window.scrollTo(0, scrollY);
      const origScrollTo = window.scrollTo;
      (window as any).scrollTo = function(...args: any[]) {
        let targetY: number | undefined;
        if (typeof args[0] === 'number') targetY = args[1] as number;
        else if (args[0] && typeof args[0] === 'object') targetY = (args[0] as ScrollToOptions).top;
        if (targetY === 0) return;
        return origScrollTo.apply(window, args as any);
      };
      setTimeout(() => { (window as any).scrollTo = origScrollTo; }, 300);
    }
  }, []);

  const saveScroll = () => sessionStorage.setItem('pc_home_scroll', window.scrollY.toString());

  // YouTube 추출 유틸리티
  const extractYoutubeIdInfo = (article: any) => {
    if (article.youtube_url) {
      const match = article.youtube_url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/))([\w-]{11})/);
      if (match) return { id: match[1], hasVideo: true };
    }
    if (article.content) {
      const match = article.content.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/))([\w-]{11})/);
      if (match) return { id: match[1], hasVideo: true };
    }
    const thumbnailMatch = article.thumbnail_url?.match(/(?:img\.youtube\.com|i\.ytimg\.com)\/vi(?:_webp)?\/([\w-]{11})\//);
    if (thumbnailMatch) return { id: thumbnailMatch[1], hasVideo: true };
    return { id: null, hasVideo: false };
  };

  const videoScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollVideoLeft, setCanScrollVideoLeft] = useState(false);
  const [canScrollVideoRight, setCanScrollVideoRight] = useState(true);
  const [isVideoHovered, setIsVideoHovered] = useState(false);

  const checkVideoScroll = () => {
    if (videoScrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = videoScrollRef.current;
      setCanScrollVideoLeft(scrollLeft > 0);
      setCanScrollVideoRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  const scrollVideo = (direction: "left" | "right") => {
    if (videoScrollRef.current) {
      const scrollAmount = videoScrollRef.current.clientWidth / 2;
      videoScrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth"
      });
      setTimeout(checkVideoScroll, 500);
    }
  };

  const allMarketing = allNewsArticles.filter(a => a.section1 === "AI중개실무" || a.section1 === "AI마케팅");
  const allEconomy = allNewsArticles.filter(a => a.section1 === "정책시장" || a.section1 === "부동산·경제");
  const allLife = allNewsArticles.filter(a => a.section1 === "기타" || a.section1 === "라이프·오피니언");
  const allGongsil = allNewsArticles.filter(a => a.section1 === "공실현장" || a.section1 === "공실뉴스");

  // 칸마다 위: 세로로 긴 동영상 기사 카드 3개(모자라면 사진 기사로 채움) · 아래: 예전 목록 3줄 (2026-12-22 사장님: "위에는 동영상 뉴스, 아래는 리스트")
  const hasVid = (a: any) => !!videoOfArticle(a);
  const splitTop = (list: any[]) => {
    const vids = list.filter(hasVid).slice(0, 3);
    const tops = [...vids, ...list.filter(a => !vids.includes(a)).slice(0, 3 - vids.length)];
    return { tops, rows: list.filter(a => !tops.includes(a)).slice(0, 3) };
  };
  const gongsilSplit = splitTop(allGongsil);
  const economySplit = splitTop(allEconomy);
  const marketingSplit = splitTop(allMarketing);
  const lifeSplit = splitTop(allLife);

  // 미리보기는 한 번에 하나 — 마우스를 올린 카드, 없으면 화면에 반 이상 보이는 영상 카드 중 맨 위(같은 줄이면 왼쪽)
  const vidEls = useRef(new Map<string, HTMLElement>());
  const vidSeen = useRef(new Set<string>());
  const vidIo = useRef<IntersectionObserver | null>(null);
  const vidRefs = useRef(new Map<string, (el: HTMLElement | null) => void>());
  const [autoVid, setAutoVid] = useState<string | null>(null);
  const [hoverVid, setHoverVid] = useState<string | null>(null);
  const pickTopVid = () => {
    let best: string | null = null, bt = Infinity, bl = Infinity;
    for (const id of vidSeen.current) {
      const r = vidEls.current.get(id)?.getBoundingClientRect();
      if (!r) continue;
      if (r.top < bt - 8 || (Math.abs(r.top - bt) <= 8 && r.left < bl)) { best = id; bt = r.top; bl = r.left; }
    }
    setAutoVid(best);
  };
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      for (const e of es) { const id = (e.target as HTMLElement).dataset.vid || ""; if (e.isIntersecting && e.intersectionRatio >= 0.5) vidSeen.current.add(id); else vidSeen.current.delete(id); }
      pickTopVid();
    }, { threshold: [0, 0.5, 1] });
    vidIo.current = io;
    vidEls.current.forEach((el) => io.observe(el));
    return () => { io.disconnect(); vidIo.current = null; };
  }, []);
  const registerVid = (id: string) => {
    let f = vidRefs.current.get(id);
    if (!f) {
      f = (el: HTMLElement | null) => {
        const old = vidEls.current.get(id);
        if (old && old !== el) { vidIo.current?.unobserve(old); vidEls.current.delete(id); vidSeen.current.delete(id); }
        if (el) { el.dataset.vid = id; vidEls.current.set(id, el); vidIo.current?.observe(el); }
      };
      vidRefs.current.set(id, f);
    }
    return f;
  };
  const playingVid = hoverVid || autoVid;
  
  // 동영상뉴스 목록은 전체 기사 중 유튜브 영상이 있는 기사를 최신순으로 표시
  const rawVideoArts = videoArticles && videoArticles.length > 0 ? videoArticles : gongsilVideoArticles;
  const videoArts = rawVideoArts.filter(a => extractYoutubeIdInfo(a).hasVideo).slice(0, 12);

  useEffect(() => {
    checkVideoScroll();
    window.addEventListener("resize", checkVideoScroll);
    return () => window.removeEventListener("resize", checkVideoScroll);
  }, [videoArts]);

  // 동영상뉴스 영상 캐러셀 4초 간격 자동 롤링 (마우스 오버 시 일시정지)
  useEffect(() => {
    if (videoArts.length <= 4 || isVideoHovered) return;

    const interval = setInterval(() => {
      if (!videoScrollRef.current) return;
      const { scrollLeft, scrollWidth, clientWidth } = videoScrollRef.current;
      const scrollStep = clientWidth / 2;

      if (scrollLeft + clientWidth >= scrollWidth - 15) {
        videoScrollRef.current.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        videoScrollRef.current.scrollBy({ left: scrollStep, behavior: "smooth" });
      }
      setTimeout(checkVideoScroll, 400);
    }, 4000);

    return () => clearInterval(interval);
  }, [videoArts.length, isVideoHovered]);

  // 날짜 포맷팅
  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  };

  // 본문에서 텍스트만 추출 (기사 복사 시 딸려온 팝업 X버튼 등 제거)
  const stripHtml = (html: string) => {
    if (!html) return "";
    let text = html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
    // 맨 앞에 X나 × 기호가 오고 그 뒤에 바로 한글이나 괄호가 오면 삭제 (광고창 닫기 버튼 찌꺼기)
    text = text.replace(/^(?:X|×|✕)(?=[가-힣\[\(])/i, "").trim();
    return text;
  };



  const getThumbnailSrc = (article: any, ytInfo: { id: string | null; hasVideo: boolean }) => {
    if (article.thumbnail_url) return article.thumbnail_url;
    if (ytInfo.id) return `https://img.youtube.com/vi/${ytInfo.id}/hqdefault.jpg`;
    return null;
  };

  // 공통 기사 렌더링 함수 (2단 리스트용)

  // 공통 기사 렌더링 함수 (2단 리스트용)
  const renderArticleList = ({ tops: cards, rows }: { tops: any[]; rows: any[] }) => {
    if (cards.length === 0) {
      return <div style={{ padding: "40px 0", color: "#999", fontSize: 14 }}>등록된 기사가 없습니다.</div>;
    }
    // 2026-12-13 사장님: 썸네일 카드 4개 → 2026-12-22: 위 카드 2개(동영상 기사 먼저) + 아래 예전 목록 3줄
    return <>
      {/* 위 — 세로로 긴 카드 3개, 제목은 사진 위 아래쪽 (2026-12-22 사장님: "영상 3개 길게") */}
      <div className="hv-row">
        {cards.map((item, i) => {
          const ytInfo = extractYoutubeIdInfo(item);
          const thumbSrc = getThumbnailSrc(item, ytInfo);
          const vKey = String(item.id || item.article_no);
          const isVid = hasVid(item);
          const vKind = videoKindOf(item);
          return (
            <Link key={item.id || i} href={`/news/${item.article_no || item.id}`} onClick={saveScroll} className="hv-card"
              ref={isVid ? registerVid(vKey) : undefined}
              onMouseEnter={isVid ? () => setHoverVid(vKey) : undefined} onMouseLeave={isVid ? () => setHoverVid(null) : undefined}>
              {thumbSrc ? <img className="hv-thumb" src={thumbSrc} alt={item.title} loading="lazy" />
                : (vKind === "instagram" || vKind === "tiktok") ? <div className="hv-fallback"><VideoCoverFallback kind={vKind} size={56} /></div>
                : <span className="hv-fallback hi-card-noimg">공실뉴스</span>}
              {/* 소리 없이 살짝 재생 — 한 번에 하나 (2026-12-22) */}
              {isVid && playingVid === vKey && <VideoPreviewFrame article={item} vertical={vKind !== "youtube" && vKind !== null} />}
              <div className="hv-shade" />
              {!(!thumbSrc && (vKind === "instagram" || vKind === "tiktok")) && <VideoPlatformBadge kind={vKind || (ytInfo.hasVideo ? "youtube" : null)} size={28} inset={8} />}
              <div className="hv-text">
                <h3 className="hv-title">{item.title}</h3>
                <div className="hv-meta">{formatDate(item.published_at || item.created_at)} · {item.author_name || "공실뉴스"}</div>
              </div>
            </Link>
          );
        })}
      </div>
      {rows.map((item, i) => {
      const ytInfo = extractYoutubeIdInfo(item);
      const thumbSrc = getThumbnailSrc(item, ytInfo);
      return (
        <Link key={i} href={`/news/${item.article_no || item.id}`} onClick={saveScroll} style={{ textDecoration: "none", color: "inherit", display: "block", marginBottom: 8 }}>
          <div 
            className="hi-item" 
            style={{ alignItems: "flex-start", display: "flex", gap: "20px", padding: "12px", borderRadius: "8px", transition: "background-color 0.2s ease" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = "#f9f9f9";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "transparent";
            }}
          >
            {thumbSrc && (
              <div className="hi-img" style={{ position: "relative", width: "160px", height: "100px", flexShrink: 0, overflow: "hidden", borderRadius: 4, background: "#111" }}
                onMouseEnter={hasVid(item) ? () => setHoverVid(String(item.id || item.article_no)) : undefined}
                onMouseLeave={hasVid(item) ? () => setHoverVid(null) : undefined}>
                <img src={thumbSrc} alt={item.title} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 4 }} />
                {/* 썸네일에 마우스를 올리면 소리 없이 미리보기 (2026-12-22 사장님) */}
                {hasVid(item) && playingVid === String(item.id || item.article_no) && <VideoPreviewFrame article={item} vertical={videoKindOf(item) !== "youtube" && videoKindOf(item) !== null} />}
                {/* 2026-12-13 사장님: 가운데 재생 로고 대신 오른쪽 위에 영상 종류 로고 */}
                <VideoPlatformBadge kind={videoKindOf(item) || (ytInfo.hasVideo ? "youtube" : null)} size={26} inset={6} />
              </div>
            )}
            <div className="hi-txt" style={{ flex: 1, display: "flex", flexDirection: "column", height: "100px", overflow: "hidden" }}>
              <h3 style={{ margin: "0 0 8px 0", fontSize: "16px", fontWeight: "bold", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.2 }}>{item.title}</h3>
              <p style={{ margin: 0, fontSize: "14px", color: "#666", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: 1.4, height: "2.8em" }}>{item.subtitle || ""}</p>
              <div style={{ fontSize: "12px", color: "#999", marginTop: "auto" }}>{formatDate(item.published_at || item.created_at)} · {item.author_name || "공실뉴스"}</div>
            </div>
          </div>
        </Link>
      );
    })}
    </>;
  };

  return (
    <>
      <style>{`
        .video-grid { display: flex; gap: 20px; }
        .vid-item { display: flex; flex-direction: column; cursor: pointer; text-decoration: none; color: inherit; }
        .vid-item:hover { transform: none !important; }
        .vid-item:hover .vid-title { color: #60a5fa !important; text-decoration: underline !important; text-underline-offset: 3px; }
        .vid-thumb { position: relative; width: 100%; padding-bottom: 56.25%; background: #000; border-radius: 8px; overflow: hidden; margin-bottom: 12px; }
        .vid-thumb img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; }
        .vid-title { font-size: 16px; font-weight: 700; line-height: 1.4; color: #111; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .hi-item { transition: background-color 0.2s ease !important; border-radius: 8px; border-bottom: 1px solid #eee; }
        .hi-item:hover { transform: none !important; background-color: #f9f9f9 !important; }
        .hi-item:hover .hi-txt h3 { color: #2563eb !important; text-decoration: underline !important; text-underline-offset: 3px; }
        .hide-scroll::-webkit-scrollbar { display: none; }
        .hi-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 24px 20px; padding: 12px 12px 20px; margin-bottom: 8px; border-bottom: 1px solid #eee; }
        .hi-card { display: block; text-decoration: none; color: inherit; min-width: 0; }
        .hi-card-img { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: 6px; overflow: hidden; background: #f1f5f9; margin-bottom: 12px; }
        .hi-card-img img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .3s ease; }
        .hi-card:hover .hi-card-img img { transform: scale(1.03); }
        .hi-card-noimg { display: grid; place-items: center; height: 100%; font-size: 18px; font-weight: 800; color: #1a4282; }
        .hi-card-title { margin: 0 0 8px; font-size: 17px; font-weight: 700; line-height: 1.45; color: #111; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: keep-all; min-height: 2.9em; } /* 제목이 1줄이어도 2줄 높이 — 날짜 줄이 나란히 (2026-12-13) */
        .hi-card:hover .hi-card-title { color: #2563eb; text-decoration: underline; text-underline-offset: 3px; }
        .hi-card-meta { font-size: 12px; color: #999; }
        /* 위 세로 카드 3개 (2026-12-22) */
        .hv-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 14px; margin: 4px 0 12px; background: #f1f3f5; border-radius: 12px; } /* 연한 회색 바탕 (2026-12-22 사장님) */
        .hv-card { position: relative; display: block; min-width: 0; aspect-ratio: 3 / 4; border-radius: 10px; overflow: hidden; background: #111; text-decoration: none; color: #fff; }
        .hv-thumb { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform .3s ease; }
        .hv-card:hover .hv-thumb { transform: scale(1.03); }
        .hv-fallback { position: absolute; inset: 0; display: grid; place-items: center; }
        .hv-shade { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(0,0,0,0) 40%, rgba(0,0,0,.82) 100%); pointer-events: none; }
        .hv-text { position: absolute; left: 12px; right: 12px; bottom: 12px; }
        .hv-title { margin: 0 0 6px; font-size: 15px; font-weight: 800; line-height: 1.4; color: #fff; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; word-break: keep-all; text-shadow: 0 1px 3px rgba(0,0,0,.5); }
        .hv-card:hover .hv-title { text-decoration: underline; text-underline-offset: 3px; }
        .hv-meta { font-size: 11.5px; color: rgba(255,255,255,.8); }
      `}</style>
      
      {/* 5. 공실뉴스 + 부동산·경제 */}
      <div id="row-gongsil-economy" className="mt-50 mb-50">
        <div className="hot-issue-wrap" style={{ gap: 40, marginBottom: "8px" }}>
          <div className="hi-left" style={{ flex: 1, minWidth: 0, width: "calc(50% - 20px)" }}>
            <div className="sec-title-wrap">
              <Link href="/news_gongsil" style={{ textDecoration: "none" }}><h2 className="sec-title">공실뉴스</h2></Link>
              <Link href="/news_gongsil" className="sec-more-btn">more</Link>
            </div>
            <div className="hi-list">
              {renderArticleList(gongsilSplit)}
            </div>
          </div>
          <div className="hi-left" style={{ flex: 1, minWidth: 0, width: "calc(50% - 20px)" }}>
            <div className="sec-title-wrap">
              <Link href="/news_politics" style={{ textDecoration: "none" }}><h2 className="sec-title">부동산·경제</h2></Link>
              <Link href="/news_politics" className="sec-more-btn">more</Link>
            </div>
            <div className="hi-list">
              {renderArticleList(economySplit)}
            </div>
          </div>
        </div>
      </div>

      {/* 6. 동영상뉴스 칸 없앰 → 그 자리에 부동산특강 (2026-12-13 사장님: "동영상뉴스 없애고 그 자리에 강의") */}
      {middleSlot}

      {/* 7. AI마케팅 + 라이프·오피니언 */}
      <div id="row-marketing-life" className="mt-50 mb-50">
        <div className="hot-issue-wrap" style={{ gap: 40, marginBottom: "8px" }}>
          <div className="hi-left" style={{ flex: 1, minWidth: 0, width: "calc(50% - 20px)" }}>
            <div className="sec-title-wrap">
              <Link href="/news_marketing" style={{ textDecoration: "none" }}><h2 className="sec-title">AI마케팅</h2></Link>
              <Link href="/news_marketing" className="sec-more-btn">more</Link>
            </div>
            <div className="hi-list">
              {renderArticleList(marketingSplit)}
            </div>
          </div>
          <div className="hi-left" style={{ flex: 1, minWidth: 0, width: "calc(50% - 20px)" }}>
            <div className="sec-title-wrap">
              <Link href="/news_etc" style={{ textDecoration: "none" }}><h2 className="sec-title">라이프·오피니언</h2></Link>
              <Link href="/news_etc" className="sec-more-btn">more</Link>
            </div>
            <div className="hi-list">
              {renderArticleList(lifeSplit)}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
