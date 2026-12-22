"use client";

// 모바일 홈 "공실네트워크" 칸 (2026-12-22 사장님: 실시간 경공매 대신 "그냥 공실네트워크 바로가기, 이미지를 넣어줘")
//  진짜 지도는 불러오지 않음 — 지도 그림 한 장(public/images/home/network-map-preview.webp, 실거래 가격 표시는 끈 캡처) + [공실네트워크 바로가기 ›]
//  숫자는 넣지 않음 · 누르면 공실네트워크 지도 [전체]
import Link from "next/link";

const HREF = "/m/network/map";

export default function NetworkTeaser() {
  return (
    <div style={{ background: "#fff", marginBottom: 12, borderBottom: "1px solid #f0f0f0" }}>
      <div className="sec-hd">
        <h2>공실네트워크</h2>
        <Link href={HREF} style={{ fontSize: 15, color: "#999999", textDecoration: "none", letterSpacing: "-0.2px" }}>더보기 ›</Link>
      </div>
      <div style={{ padding: "0 16px 16px" }}>
        <Link href={HREF} aria-label="공실네트워크 바로가기" style={{ position: "relative", display: "block", aspectRatio: "16 / 10", borderRadius: 12, overflow: "hidden", background: "#eef1f4", textDecoration: "none" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/home/network-map-preview.webp" alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 12 }}>
            <div style={{ height: 48, borderRadius: 10, background: "#102c57", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, letterSpacing: "-0.3px", boxShadow: "0 3px 10px rgba(0,0,0,.22)" }}>
              공실네트워크 바로가기 ›
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
