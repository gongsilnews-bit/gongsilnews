"use client";

// PC 첫 화면 카테고리 칸 위쪽 동영상 기사 카드의 미리보기 (2026-12-22 사장님: "플레이 안 해도 살짝 재생, 네이버 엔터처럼")
//  소리 없이 앞 10초 반복 · 한 번에 하나만(어느 카드를 틀지는 CategoryNewsGrid 가 정함)
//  유튜브(가로·쇼츠)·틱톡만, 인스타 릴스는 자동재생이 막혀 썸네일만
import { useEffect, useRef, useState } from "react";
import { parseVideoUrl, type ParsedVideo } from "@/components/admin/article_form/articleFormUtils";

/** 기사의 영상 — 영상 주소 칸 → 본문 첫 영상 → 본문 속 유튜브 주소 → 유튜브 썸네일 (기사 화면 맨 위 영상과 같은 순서) */
export function videoOfArticle(a: { youtube_url?: string | null; content?: string | null; thumbnail_url?: string | null }): ParsedVideo | null {
  const fromUrl = parseVideoUrl(a.youtube_url);
  if (fromUrl) return fromUrl;
  for (const m of (a.content || "").matchAll(/<iframe[^>]*?\ssrc="([^"]+)"/gi)) { const v = parseVideoUrl(m[1]); if (v) return v; }
  const yt = (a.content || "").match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/))([\w-]{11})/)?.[1]
    || a.thumbnail_url?.match(/(?:img\.youtube\.com|i\.ytimg\.com)\/vi(?:_webp)?\/([\w-]{11})\//)?.[1];
  return yt ? parseVideoUrl(`https://youtu.be/${yt}`) : null;
}

const PREVIEW_SEC = 10;

function previewSrc(v: ParsedVideo): string | null {
  if (v.platform === "youtube")
    return `https://www.youtube.com/embed/${v.id}?autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1`;
  if (v.platform === "tiktok")
    return `https://www.tiktok.com/player/v1/${v.id}?autoplay=1&muted=1&loop=1&controls=0&progress_bar=0&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&music_info=0&description=0&rel=0&native_context_menu=0&closed_caption=0`;
  return null; // 인스타 — 썸네일만
}

/** 세로 카드(3:4)를 덮는 미리보기 — 가로 영상은 높이에 맞추고 양옆을, 세로 영상은 폭에 맞추고 위아래를 자른다. 누름은 카드(기사 링크)로 */
export default function VideoPreviewFrame({ article, vertical }: { article: any; vertical: boolean }) {
  const v = videoOfArticle(article);
  const src = v ? previewSrc(v) : null;
  const frame = useRef<HTMLIFrameElement>(null);
  // 유튜브 — 앞 10초만 되풀이 (10초마다 처음으로)
  useEffect(() => {
    if (v?.platform !== "youtube") return;
    const t = setInterval(() => {
      try { frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "seekTo", args: [0, true] }), "*"); } catch { /* 그만 */ }
    }, PREVIEW_SEC * 1000);
    return () => clearInterval(t);
  }, [v?.platform]);
  if (!src) return null;
  return (
    <iframe ref={frame} src={src} title="" tabIndex={-1} aria-hidden="true" allow="autoplay; encrypted-media"
      style={vertical
        ? { position: "absolute", left: 0, top: "50%", width: "100%", aspectRatio: "9 / 16", height: "auto", transform: "translateY(-50%)", border: 0, pointerEvents: "none" }
        : { position: "absolute", top: 0, left: "50%", height: "100%", aspectRatio: "16 / 9", width: "auto", transform: "translateX(-50%)", border: 0, pointerEvents: "none" }} />
  );
}

// ─── 화면 전체에서 미리보기 하나만 (모바일 첫 화면 2026-12-22) ───
//  칸이 여러 개여도, 화면에 60% 이상 보이는 영상 카드 중 맨 위(같은 줄이면 왼쪽) 하나만 재생
const pvSeen = new Map<string, HTMLElement>();
const pvEls = new Map<string, HTMLElement>();
const pvSubs = new Set<(id: string | null) => void>();
let pvIo: IntersectionObserver | null = null;
let pvCur: string | null = null;
function pvPick() {
  let best: string | null = null, bt = Infinity, bl = Infinity;
  for (const [id, el] of pvSeen) {
    const r = el.getBoundingClientRect();
    if (r.top < bt - 8 || (Math.abs(r.top - bt) <= 8 && r.left < bl)) { best = id; bt = r.top; bl = r.left; }
  }
  if (best !== pvCur) { pvCur = best; pvSubs.forEach(f => f(best)); }
}
function pvObserver() {
  if (!pvIo) pvIo = new IntersectionObserver((es) => {
    for (const e of es) {
      const id = (e.target as HTMLElement).dataset.pv || "";
      if (e.isIntersecting && e.intersectionRatio >= 0.6) pvSeen.set(id, e.target as HTMLElement); else pvSeen.delete(id);
    }
    pvPick();
  }, { threshold: [0, 0.6, 1] });
  return pvIo;
}
const pvRefs = new Map<string, (el: HTMLElement | null) => void>();
/** 카드에 ref={pvRef(id)} 를 달면 그 카드가 차례가 될 때 playing === id */
export function pvRef(id: string) {
  let f = pvRefs.get(id);
  if (!f) {
    f = (el: HTMLElement | null) => {
      const old = pvEls.get(id);
      if (old && old !== el) { pvObserver().unobserve(old); pvEls.delete(id); pvSeen.delete(id); pvPick(); }
      if (el) { el.dataset.pv = id; pvEls.set(id, el); pvObserver().observe(el); }
    };
    pvRefs.set(id, f);
  }
  return f;
}
export function usePreviewPlaying(): string | null {
  const [cur, setCur] = useState<string | null>(pvCur);
  useEffect(() => { pvSubs.add(setCur); setCur(pvCur); return () => { pvSubs.delete(setCur); }; }, []);
  return cur;
}

/** 가로 카드 줄 — 휴대폰은 손가락으로, PC 화면에선 마우스로 끌어서 넘김 (2026-12-22 사장님) · 끌었으면 누름(기사 열기)은 막음 */
export function useDragScroll() {
  const st = useRef<{ x: number; left: number; moved: boolean; el: HTMLElement | null }>({ x: 0, left: 0, moved: false, el: null });
  return {
    onMouseDown: (e: import("react").MouseEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      st.current = { x: e.clientX, left: el.scrollLeft, moved: false, el };
      el.style.scrollSnapType = "none";
      const move = (ev: MouseEvent) => {
        const dx = ev.clientX - st.current.x;
        if (Math.abs(dx) > 5) st.current.moved = true;
        if (st.current.moved) el.scrollLeft = st.current.left - dx;
      };
      const up = () => {
        window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up);
        el.style.scrollSnapType = "x mandatory";
      };
      window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
    },
    onClickCapture: (e: import("react").MouseEvent) => { if (st.current.moved) { e.preventDefault(); e.stopPropagation(); st.current.moved = false; } },
    onDragStart: (e: import("react").DragEvent) => e.preventDefault(),
  };
}
