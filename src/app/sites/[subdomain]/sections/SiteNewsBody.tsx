"use client";

// 기사·칼럼 페이지 내용 — 홈의 기사 칸 그대로, 링크 앞자리만 이 페이지에서 (2026-12-01)
import React from "react";
import ArticleSection from "./ArticleSection";
import { useSitesBase } from "./SitePageShell";
import type { Theme } from "../theme";

export default function SiteNewsBody({ subdomain, officeName, theme, articles }: { subdomain: string; officeName: string; theme: Theme; articles: any[] }) {
  const base = useSitesBase(subdomain);
  if (!articles.length) return <div style={{ padding: "60px 16px", textAlign: "center", color: "#9ca3af" }}>아직 올린 기사가 없어요.</div>;
  return <ArticleSection noTitle officeName={officeName} theme={theme} articles={articles} hrefFor={(path) => `${base}${path}`} />;
}
