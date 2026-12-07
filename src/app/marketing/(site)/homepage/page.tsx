import React from "react";
import StudioSiteHeader from "@/components/studio-site/StudioSiteHeader";
import StudioVrewLanding from "@/components/studio-site/StudioVrewLanding";

export const metadata = {
  title: "공실홈페이지 | 공실뉴스부동산",
  description: "AI 마케팅 자동화 시대에 꼭 필요한 부동산 전용 홈페이지. 공실네트워크 · 추천공실 · 기사 · 물건 접수가 자동으로 연동됩니다.",
};

// 혜택 세부 페이지 (2026-12-07 사장님: 첫 화면은 개요, 자세한 내용은 세부 페이지 3장으로) — 주소 /newsrealty/homepage
export default function Page() {
  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#ffffff" }}>
      <StudioSiteHeader />
      <StudioVrewLanding part="homepage" />
    </div>
  );
}
