"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import HomeVacancyList from "./HomeVacancyList";
import styles from "./HomeNewsHero.module.css";
import VideoPlatformBadge, { videoKindOf, VideoCoverFallback } from "@/components/VideoPlatformBadge";
import VideoPreviewFrame, { videoOfArticle } from "./HomeVideoCard";

interface Article {
  id: string;
  article_no?: number | null;
  title: string;
  subtitle?: string | null;
  section1?: string | null;
  thumbnail_url?: string | null;
  youtube_url?: string | null;
  is_shorts?: boolean | null;
}

function videoIdFor(article: Article) {
  const url = article.youtube_url || "";
  return url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|live\/))([\w-]{11})/)?.[1]
    || url.match(/[?&]v=([\w-]{11})/)?.[1]
    || article.thumbnail_url?.match(/(?:img\.youtube\.com|i\.ytimg\.com)\/vi(?:_webp)?\/([\w-]{11})\//)?.[1];
}

function thumbnailFor(article: Article) {
  const videoId = videoIdFor(article);
  return article.thumbnail_url || (videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null);
}

function ArticleImage({ article, lead = false, play = false }: { article: Article; lead?: boolean; play?: boolean }) {
  const videoId = videoIdFor(article);
  const source = thumbnailFor(article);
  const [failed, setFailed] = useState(false);
  const [useVideoFallback, setUseVideoFallback] = useState(false);
  const videoSource = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null;
  const kind = videoKindOf(article) || (videoId ? "youtube" : null);
  const noPhoto = !source || failed;
  return <div className={styles.image} style={{ position: "relative" }}>
    {/* Article photos retain their original source, as in the existing news grid. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {!noPhoto ? <img src={useVideoFallback && videoSource ? videoSource : source!} alt="" loading={lead ? "eager" : "lazy"} fetchPriority={lead ? "high" : "auto"} onError={() => { if (videoSource && source !== videoSource && !useVideoFallback) setUseVideoFallback(true); else setFailed(true); }} />
      : kind === "instagram" || kind === "tiktok" ? <VideoCoverFallback kind={kind} size={lead ? 84 : 56} />
      : <span className={styles.noImage}>공실뉴스</span>}
    {/* 마우스를 올리면 소리 없이 미리보기 (2026-12-22 사장님) */}
    {play && videoOfArticle(article) && <VideoPreviewFrame article={article} vertical={kind !== "youtube" && kind !== null} />}
    {/* 2026-12-13 사장님: 가운데 공실뉴스 재생 로고 대신 오른쪽 위에 영상 종류 로고 (유튜브·쇼츠·릴스·틱톡) — 표지가 로고뿐이면 겹치지 않게 뺌 */}
    {!(noPhoto && (kind === "instagram" || kind === "tiktok")) && <VideoPlatformBadge kind={kind} size={lead ? 44 : 32} inset={lead ? 14 : 10} />}
  </div>;
}

export default function HomeNewsHero({ headlines, latest }: { headlines: Article[]; latest: Article[] }) {
  const articles = useMemo(() => {
    const uniqueHeadlines = [...new Map(headlines.map(article => [article.id, article])).values()];
    return uniqueHeadlines.length >= 3 ? uniqueHeadlines : [...new Map([...uniqueHeadlines, ...latest].map(article => [article.id, article])).values()].slice(0, 3);
  }, [headlines, latest]);
  const [page, setPage] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const pages = articles.length;
  const currentPage = pages ? page % pages : 0;
  const lead = articles[currentPage];
  const supporting = Array.from({ length: Math.min(2, Math.max(0, pages - 1)) }, (_, index) => articles[(currentPage + index + 1) % pages]);
  const stopped = hovered || focused || paused || hidden;

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (pages <= 1 || stopped) return;
    const timer = window.setTimeout(() => setPage(value => (value + 1) % pages), 8000);
    return () => window.clearTimeout(timer);
  }, [page, pages, stopped]);

  // The next lead is already visible; only warm the one incoming thumbnail.
  useEffect(() => {
    if (pages <= 1 || hidden) return;
    let timer: number | undefined;
    const preload = () => {
      timer = window.setTimeout(() => {
        const next = articles[(currentPage + 3) % pages];
        const source = thumbnailFor(next);
        if (source) { const image = new window.Image(); image.src = source; }
      }, 1000);
    };
    if (document.readyState === "complete") preload();
    else window.addEventListener("load", preload, { once: true });
    return () => { window.clearTimeout(timer); window.removeEventListener("load", preload); };
  }, [articles, currentPage, pages, hidden]);

  return <section className={styles.hero} aria-label="주요 뉴스와 실시간 공실">
    <div className={styles.news} aria-label="헤드라인 뉴스" aria-roledescription="캐러셀"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>

      {lead ? <div className={styles.editorial} aria-live={stopped ? "polite" : "off"}>
        <div className={styles.supporting}>
          {supporting.map((article) => <article key={article.id} className={styles.supportArticle}>
            <Link href={`/news/${article.article_no || article.id}`} prefetch={false}
              onMouseEnter={() => setHoverId(String(article.id))} onMouseLeave={() => setHoverId(null)}>
              <ArticleImage article={article} play={hoverId === String(article.id)} />
              <span className={styles.category}>{article.section1 || "공실뉴스"}</span>
              <h3>{article.title}</h3>
            </Link>
          </article>)}
        </div>
        <article key={lead.id} className={styles.lead}>
          <Link href={`/news/${lead.article_no || lead.id}`} prefetch={false}
            onMouseEnter={() => setHoverId(String(lead.id))} onMouseLeave={() => setHoverId(null)}>
            <ArticleImage key={lead.id} article={lead} lead play={hoverId === String(lead.id)} />
            <span className={styles.leadLabel}>{lead.section1 || "공실뉴스"} <span>HEADLINE NEWS</span></span>
            <h1>{lead.title}</h1>
            {lead.subtitle && <p className={styles.leadSummary}>{lead.subtitle.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()}</p>}
          </Link>
        </article>
      </div> : <div className={styles.empty}>등록된 주요 뉴스가 없습니다.</div>}
      {pages > 1 && <div className={styles.controls}>
        <button type="button" aria-label="이전 헤드라인" onClick={() => setPage((currentPage - 1 + pages) % pages)}>‹</button>
        <span aria-label={`헤드라인 ${pages}개 중 ${currentPage + 1}번째`}>{currentPage + 1} / {pages}</span>
        <button type="button" aria-label="다음 헤드라인" onClick={() => setPage((currentPage + 1) % pages)}>›</button>
        <button type="button" aria-label={paused ? "자동 전환 재생" : "자동 전환 일시정지"} aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? "▶" : "Ⅱ"}</button>
      </div>}
    </div>
    <aside className={styles.sidebar} aria-label="실시간 공실과 공실 등록">
      <HomeVacancyList />
    </aside>
  </section>;
}
