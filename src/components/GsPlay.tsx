// 공실뉴스 동영상 표시 — 사장님이 주신 그림(검은 동그라미 · 흰 원 · 주황 재생 삼각형, 12-11 파비콘 단순형은 "이건 아니야"로 되돌림) (2026-12-11 사장님: 동영상 표시는 모두 이것으로, 모바일·PC·앱)
// 어두운 사진 위에서도 보이게 옅은 그림자
import React from "react";

export const GS_PLAY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="#231a10"/><circle cx="24" cy="24" r="15.5" fill="#fff"/><path d="M19.5 15.5L33 24L19.5 32.5Z" fill="#F5A214" stroke="#231a10" stroke-width="2.6" stroke-linejoin="round"/></svg>';

export default function GsPlay({ size = 44, style }: { size?: number; style?: React.CSSProperties }) {
  return (
    <svg role="img" aria-label="동영상" width={size} height={size} viewBox="0 0 48 48" style={{ display: "block", flexShrink: 0, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.35))", ...style }}>
      <circle cx="24" cy="24" r="24" fill="#231a10" />
      <circle cx="24" cy="24" r="15.5" fill="#fff" />
      <path d="M19.5 15.5L33 24L19.5 32.5Z" fill="#F5A214" stroke="#231a10" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}
