// 썸네일 오른쪽 위 영상 종류 로고 — 유튜브(가로) · 유튜브 쇼츠 · 인스타 릴스 · 틱톡 (2026-12-13 사장님: 메인 썸네일에 공실뉴스 재생 로고 대신)
import React from "react";
import { parseVideoUrl } from "@/components/admin/article_form/articleFormUtils";

export type VideoKind = "youtube" | "shorts" | "instagram" | "tiktok";

/** 기사의 영상 종류 — youtube_url(없으면 본문 첫 영상) · is_shorts 로 정한다 */
export function videoKindOf(a: { youtube_url?: string | null; is_shorts?: boolean | null; content?: string | null }): VideoKind | null {
  let v = parseVideoUrl(a.youtube_url);
  if (!v && a.content) {
    for (const m of a.content.matchAll(/<iframe[^>]*?\ssrc="([^"]+)"/gi)) { v = parseVideoUrl(m[1]); if (v) break; }
  }
  if (!v) return null;
  if (v.platform === "youtube") return a.is_shorts || /\/shorts\//.test(String(a.youtube_url || "")) ? "shorts" : "youtube";
  return v.platform;
}

const LABEL: Record<VideoKind, string> = { youtube: "유튜브 영상", shorts: "유튜브 쇼츠", instagram: "인스타 릴스", tiktok: "틱톡 영상" };

function Logo({ kind, size }: { kind: VideoKind; size: number }) {
  if (kind === "youtube")
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="9" width="44" height="30" rx="9" fill="#FF0000" />
        <path d="M19.5 17v14l12-7z" fill="#fff" />
      </svg>
    );
  if (kind === "shorts")
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#FF0000" d="m18.931 9.99-1.441-.601 1.717-.913a4.48 4.48 0 0 0 1.874-6.078 4.506 4.506 0 0 0-6.09-1.874L4.792 5.929a4.504 4.504 0 0 0-2.402 4.193 4.521 4.521 0 0 0 2.666 3.904c.036.012 1.442.6 1.442.6l-1.706.901a4.51 4.51 0 0 0-2.369 3.967A4.528 4.528 0 0 0 6.93 24c.725 0 1.437-.174 2.08-.508l10.21-5.406a4.494 4.494 0 0 0 2.39-4.192 4.525 4.525 0 0 0-2.678-3.904Z" />
        <path fill="#fff" d="M9.597 15.19V8.824l6.007 3.184z" />
      </svg>
    );
  if (kind === "instagram") {
    const id = "gsIgGrad";
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
        <defs>
          <radialGradient id={id} cx="0.3" cy="1.05" r="1.15">
            <stop offset="0" stopColor="#FFD600" />
            <stop offset="0.25" stopColor="#FF7A00" />
            <stop offset="0.5" stopColor="#FF0069" />
            <stop offset="0.75" stopColor="#D300C5" />
            <stop offset="1" stopColor="#7638FA" />
          </radialGradient>
        </defs>
        <rect x="3" y="3" width="42" height="42" rx="12" fill={`url(#${id})`} />
        <rect x="11.5" y="11.5" width="25" height="25" rx="7.5" fill="none" stroke="#fff" strokeWidth="3.2" />
        <circle cx="24" cy="24" r="6" fill="none" stroke="#fff" strokeWidth="3.2" />
        <circle cx="31.6" cy="16.4" r="1.9" fill="#fff" />
      </svg>
    );
  }
  // tiktok — 검은 바탕 + 하늘·빨강 겹친 음표
  const note = "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="11" fill="#000" />
      <g transform="translate(11.5 10.5) scale(1.05)">
        <path d={note} fill="#25F4EE" transform="translate(-0.9 -0.6)" />
        <path d={note} fill="#FE2C55" transform="translate(0.9 0.6)" />
        <path d={note} fill="#fff" />
      </g>
    </svg>
  );
}

/** 썸네일(position: relative) 안에 넣는다 — 오른쪽 위 */
/** 대표 사진이 없을 때의 영상 표지 — 인스타(표지 사진을 받을 길이 없음)·틱톡(표지 받기 실패) (2026-12-13) */
export function VideoCoverFallback({ kind, size = 72 }: { kind: VideoKind; size?: number }) {
  const bg = kind === "instagram"
    ? "radial-gradient(circle at 30% 107%, #fdf497 0%, #fd5949 45%, #d6249f 60%, #285AEB 90%)"
    : kind === "tiktok" ? "#000" : "#111";
  return (
    <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: bg }}>
      <Logo kind={kind} size={size} />
    </span>
  );
}

export default function VideoPlatformBadge({ kind, size = 36, inset = 10 }: { kind: VideoKind | null; size?: number; inset?: number }) {
  if (!kind) return null;
  const onWhite = kind === "youtube" || kind === "shorts"; // 빨간 로고는 흰 바탕 위에
  return (
    <span role="img" aria-label={LABEL[kind]} title={LABEL[kind]}
      style={{ position: "absolute", top: inset, right: inset, zIndex: 4, pointerEvents: "none", display: "grid", placeItems: "center",
        width: size, height: size, borderRadius: Math.round(size * 0.26), background: onWhite ? "#fff" : "transparent",
        boxShadow: "0 2px 8px rgba(0,0,0,.35)", padding: onWhite ? Math.round(size * 0.1) : 0, boxSizing: "border-box" }}>
      <Logo kind={kind} size={onWhite ? size - Math.round(size * 0.2) : size} />
    </span>
  );
}
