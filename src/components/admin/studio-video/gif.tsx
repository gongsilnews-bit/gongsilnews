"use client";

// 움직이는 GIF 스티커 (2026-12-25 사장님 "스티커는 말 그대로 이미지 또는 GIF") — 나온 때부터 지난 시간에 맞는 그림을 골라 그린다
//  미리보기(GifMotion) · 웹 내보내기 · 앱 완성 영상(AnimBake)이 같은 그림
import React, { useEffect, useRef, useState } from "react";

export type Gif = { frames: { img: ImageBitmap; end: number /* 이 그림이 끝나는 초 */ }[]; total: number; width: number; height: number };
const cache = new Map<string, Promise<Gif | null>>();
const done = new Map<string, Gif | null>();
export const isGif = (a?: { path?: string; name?: string; url?: string; kind?: string } | null) => Boolean(a && a.kind !== "video" && (/\.gif$/i.test(a.path || "") || /\.gif$/i.test(a.name || "") || /\.gif(\?|$)/i.test(a.url || "")));
/** 그림들 풀기 — 한 장짜리(안 움직임)거나 못 풀면 null */
export function loadGif(url: string): Promise<Gif | null> {
  let p = cache.get(url);
  if (!p) {
    p = (async () => {
      type Dec = { tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } }; completed: Promise<void>; decode: (o: { frameIndex: number }) => Promise<{ image: VideoFrame }>; close: () => void };
      const ID = (window as unknown as { ImageDecoder?: new (o: { data: ArrayBuffer; type: string }) => Dec }).ImageDecoder;
      if (!ID) return null;
      const dec = new ID({ data: await (await fetch(url)).arrayBuffer(), type: "image/gif" });
      await dec.tracks.ready;
      await dec.completed;
      const n = Math.min(400, dec.tracks.selectedTrack?.frameCount || 0);
      if (n < 2) { dec.close(); return null; }
      const frames: Gif["frames"] = [];
      let t = 0, width = 0, height = 0;
      for (let i = 0; i < n; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        width = image.displayWidth; height = image.displayHeight;
        t += Math.max(0.02, (image.duration || 1e5) / 1e6);
        frames.push({ img: await createImageBitmap(image), end: t });
        image.close();
      }
      dec.close();
      return { frames, total: t, width, height };
    })().catch(() => null).then((g) => { done.set(url, g); return g; });
    cache.set(url, p);
  }
  return p;
}
export const gifNow = (url: string) => done.get(url) || null;
export function gifAt(g: Gif, t: number) {
  const x = ((t % g.total) + g.total) % g.total;
  return (g.frames.find((f) => x < f.end) || g.frames[g.frames.length - 1]).img;
}
export function GifMotion({ url, t, style }: { url: string; t: number; style: React.CSSProperties }) {
  const [g, setG] = useState<Gif | null>(() => gifNow(url));
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => { let live = true; setG(gifNow(url)); loadGif(url).then((x) => { if (live) setG(x); }); return () => { live = false; }; }, [url]);
  useEffect(() => {
    const cv = ref.current;
    if (!g || !cv) return;
    if (cv.width !== g.width) { cv.width = g.width; cv.height = g.height; }
    const c = cv.getContext("2d")!;
    c.clearRect(0, 0, cv.width, cv.height);
    c.drawImage(gifAt(g, t), 0, 0, cv.width, cv.height);
  }, [g, t]);
  // eslint-disable-next-line @next/next/no-img-element
  return g ? <canvas ref={ref} data-gif="" style={style} /> : <img src={url} alt="" draggable={false} style={style} />;
}
