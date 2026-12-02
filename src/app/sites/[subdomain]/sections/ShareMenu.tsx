"use client";

import React, { useEffect, useRef, useState } from "react";
import { kakaoShareUrl } from "@/utils/kakaoShareUrl";
import { prepareSiteKakao } from "@/utils/siteKakao";

/**
 * 홈페이지 공유 메뉴 (2026-12-02 사장님: "링크 복사만 말고")
 *  카카오톡 · 페이스북 · 문자(휴대폰) · 링크 복사 + 휴대폰은 [다른 앱으로](휴대폰 공유창)
 *  카카오톡은 카카오 공유가 되면 카드로, 안 되면 주소를 복사하고 "카톡에 붙여넣기" 안내
 */
const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";

function loadKakaoShare(): Promise<any> {
  return new Promise((resolve, reject) => {
    const w = window as any;
    const ready = () => { try { if (!w.Kakao.isInitialized()) w.Kakao.init(KAKAO_KEY); resolve(w.Kakao); } catch (e) { reject(e); } };
    if (w.Kakao?.Share) return ready();
    let s = document.querySelector('script[src*="kakao_js_sdk"]') as HTMLScriptElement | null;
    if (!s) {
      s = document.createElement("script");
      s.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js";
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", ready);
    s.addEventListener("error", () => reject(new Error("kakao")));
    setTimeout(() => (w.Kakao?.Share ? ready() : reject(new Error("timeout"))), 4000);
  });
}

export default function ShareMenu({ url, title, description, image, accent, size = 40, children }: {
  url: string; title: string; description?: string; image?: string | null; accent: string; size?: number;
  /** 단추 모양을 바꾸고 싶을 때 (없으면 둥근 링크 아이콘) */
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const canNative = typeof navigator !== "undefined" && !!(navigator as any).share;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 2200); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); flash("주소가 복사되었습니다"); }
    catch { window.prompt("아래 주소를 복사해 주세요", url); }
    setOpen(false);
  };
  const kakao = async () => {
    setOpen(false);
    try {
      const K = await loadKakaoShare();
      const link = await prepareSiteKakao(); // 그 부동산 카카오 키가 있으면 그 앱으로
      K.Share.sendDefault({
        objectType: "feed",
        content: { title, description: description || "", imageUrl: image || "", link: { mobileWebUrl: link(url), webUrl: link(url) } },
        buttons: [{ title: "자세히 보기", link: { mobileWebUrl: link(url), webUrl: link(url) } }],
      });
    } catch {
      try { await navigator.clipboard.writeText(url); } catch { /* 복사 막힘 */ }
      flash("주소를 복사했어요. 카카오톡에 붙여넣어 보내 주세요");
    }
  };
  const item: React.CSSProperties = { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", border: 0, background: "#fff", textAlign: "left", fontSize: 14, fontWeight: 700, color: "#111827", cursor: "pointer", textDecoration: "none", fontFamily: "inherit" };
  const dot = (bg: string, t: string, fg = "#fff") => <span style={{ width: 26, height: 26, borderRadius: "50%", background: bg, color: fg, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, flexShrink: 0 }}>{t}</span>;

  return (
    <div ref={box} style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 8 }}>
      {msg && <span style={{ fontSize: 13, fontWeight: 700, color: accent, whiteSpace: "nowrap" }}>{msg}</span>}
      <button type="button" aria-label="공유하기" title="공유하기" onClick={() => setOpen((o) => !o)}
        style={children ? { border: 0, background: "transparent", padding: 0, cursor: "pointer", display: "inline-flex", alignItems: "center" } : { width: size, height: size, borderRadius: "50%", border: "1px solid #e5e7eb", background: "#fff", color: "#374151", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
        {children || <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>}
      </button>
      {open && (
        <div style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 50, minWidth: 190, padding: "6px 0", borderRadius: 10, background: "#fff", boxShadow: "0 10px 28px rgba(0,0,0,.18)", border: "1px solid #eef0f3" }}>
          <button type="button" style={item} onClick={kakao}>{dot("#FEE500", "K", "#3c1e1e")}카카오톡</button>
          <a style={item} href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>{dot("#1877F2", "f")}페이스북</a>
          {touch && <a style={item} href={`sms:?body=${encodeURIComponent(`${title}\n${url}`)}`} onClick={() => setOpen(false)}>{dot("#10b981", "✉")}문자</a>}
          <button type="button" style={item} onClick={copy}>{dot("#6b7280", "🔗")}링크 복사</button>
          {touch && canNative && (
            <button type="button" style={item} onClick={() => { setOpen(false); (navigator as any).share({ title, url }).catch(() => {}); }}>{dot("#111827", "⋯")}다른 앱으로</button>
          )}
        </div>
      )}
    </div>
  );
}
