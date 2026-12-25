"use client";

// 미디어 칸의 소리 파일 그림 — 파란 바탕에 소리 모양 (캡컷처럼, 2026-12-25 사장님 "오디오 미디어에서 가져올 수 있게")
import React, { useEffect, useState } from "react";
import { voicePeaks } from "./TimelineView";
import { Icon } from "./ui";

const BARS = 56;
const done = new Map<string, number[]>();
let line: Promise<unknown> = Promise.resolve(); // 긴 음악 여러 개를 한꺼번에 풀지 않게 하나씩

export function AudioTile({ url, dur, small = false, pos = -1 }: { url: string; dur: number; /** 리스트 줄의 작은 그림 */ small?: boolean; /** 듣는 중이면 0~1, 아니면 -1 */ pos?: number }) {
  const [, tick] = useState(0);
  const bars = done.get(url);
  useEffect(() => {
    if (small || !url || done.has(url) || dur > 900) return; // 15분 넘는 소리는 모양을 그리지 않는다
    let dead = false;
    line = line.then(async () => {
      if (dead || done.has(url)) return;
      const pk = await voicePeaks(url).catch(() => null);
      if (!pk?.length) return;
      const top = pk.reduce((m, v) => Math.max(m, v), 0.01);
      done.set(url, Array.from({ length: BARS }, (_, i) => {
        const a = Math.floor((i / BARS) * pk.length), z = Math.max(a + 1, Math.floor(((i + 1) / BARS) * pk.length));
        let m = 0;
        for (let j = a; j < z && j < pk.length; j++) m = Math.max(m, pk[j]);
        return m / top;
      }));
      if (!dead) tick((n) => n + 1);
    });
    return () => { dead = true; };
  }, [url, dur, small]);
  return (
    <span style={{ position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f2c52", color: "#6db3f5", pointerEvents: "none" }}>
      {small || !bars ? <Icon name="music" size={small ? 16 : 26} /> : (
        <svg viewBox={`0 0 ${BARS * 3} 60`} preserveAspectRatio="none" style={{ width: "88%", height: "50%", display: "block" }}>
          {bars.map((v, i) => { const h = Math.max(2, v * 58); return <rect key={i} x={i * 3 + 0.5} y={30 - h / 2} width={2} height={h} fill={pos >= 0 && i / BARS <= pos ? "#ffffff" : "#4f9fe8"} />; })}
        </svg>
      )}
    </span>
  );
}
