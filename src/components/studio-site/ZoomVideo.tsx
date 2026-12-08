"use client";

/**
 * 설명 영상 + 오른쪽 아래 검정 확대 단추 (2026-12-08 사장님: "영상 설명에 확대 표시, 검정색, 누르면 크게").
 * 평소에는 AutoVideo 처럼 소리 없이 반복 재생, 단추나 영상을 누르면 화면 가득 크게 보여 줌.
 * 크게 보기 창은 document.body 에 띄움 — 페이지의 container 규칙 안에서는 position:fixed 가 화면 기준이 아니어서.
 */
import React from "react";
import { createPortal } from "react-dom";
import AutoVideo from "./AutoVideo";

type Props = React.VideoHTMLAttributes<HTMLVideoElement> & { className?: string };

export default function ZoomVideo({ className, ...video }: Props) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  return (
    <div className={`zv ${className || ""}`}>
      <style>{CSS}</style>
      <AutoVideo {...video} onClick={() => setOpen(true)} style={{ cursor: "zoom-in" }} />
      <button type="button" className="zv-btn" aria-label="영상 크게 보기" onClick={() => setOpen(true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M10.5 7.5v6M7.5 10.5h6M15.5 15.5 21 21" /></svg>
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div className="zv-ov" role="dialog" aria-modal="true" aria-label="영상 크게 보기" onClick={() => setOpen(false)}>
          <style>{CSS}</style>
          <video src={video.src} poster={video.poster} autoPlay muted loop playsInline controls onClick={(e) => e.stopPropagation()} />
          <button type="button" className="zv-x" aria-label="닫기" onClick={() => setOpen(false)}>✕</button>
        </div>,
        document.body,
      )}
    </div>
  );
}

const CSS = `
.zv{position:relative;overflow:hidden}
.zv>video{display:block;width:100%;height:auto;border-radius:inherit}
.zv-btn{position:absolute;right:12px;bottom:12px;width:40px;height:40px;border-radius:10px;border:none;background:rgba(17,17,17,.88);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.25);transition:transform .15s,background .15s}
.zv-btn:hover{background:#000;transform:scale(1.06)}
.zv-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:4vh 4vw;cursor:zoom-out}
.zv-ov video{max-width:100%;max-height:100%;border-radius:10px;background:#000;cursor:default;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.zv-x{position:absolute;top:18px;right:22px;width:44px;height:44px;border-radius:50%;border:none;background:rgba(255,255,255,.14);color:#fff;font-size:20px;cursor:pointer}
.zv-x:hover{background:rgba(255,255,255,.26)}
`;
