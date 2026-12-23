"use client";
/** AI 가 글 쓰는 동안 — 공실이가 노트북으로 쓰는 모습을 동그라미 안에서 되풀이 (2026-12-19 사장님, 뮤즈 아이콘처럼).
 *  그림: public/studio-writing.gif (다운로드\공실이.mp4 를 정사각으로 잘라 GIF) */
import React from "react";
import { T } from "./theme";

export default function WritingBuddy({ size = 64, style }: { size?: number; style?: React.CSSProperties }) {
  return (
    <span title="공실이가 쓰는 중…" style={{ display: "inline-block", width: size, height: size, flexShrink: 0, borderRadius: "50%", overflow: "hidden", border: `2px solid ${T.card}`, boxShadow: `0 0 0 1px ${T.line}, 0 4px 14px rgba(0,0,0,.10)`, background: "#eceae6", ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/studio-writing.gif" alt="" width={size} height={size} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
    </span>
  );
}
