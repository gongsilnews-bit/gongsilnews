import type { Metadata } from "next";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import { aboutSampleText, heroSlides } from "./theme";

/**
 * 회원 홈페이지 미리보기 정보 (카톡·문자·SNS 링크 미리보기) — 2026-12-02 사장님: "공실뉴스가 아니라 빌드온중개법인으로"
 *  제목: "페이지 | 상호" (홈은 상호만) · 설명: 회사소개 글 첫 문단(없으면 기본 소개글) · 그림: 첫 화면 사진 → 로고
 *  메뉴별 페이지에 이 정보가 없어서 공실뉴스 기본값(공실뉴스 - 부동산 중개망의 스마트한 변화)이 나갔다
 */
/** 파비콘을 바꾸면 주소 끝이 바뀌어 브라우저가 새 아이콘을 받는다 (안 넣었으면 끝 없음) */
export function iconVer(cfg: any): string {
  const u = String(cfg?.favicon_url || "");
  if (!u) return "";
  let h = 0;
  for (let i = 0; i < u.length; i++) h = (h * 31 + u.charCodeAt(i)) | 0;
  return `?v=${(h >>> 0).toString(36)}`;
}

/** 브라우저 탭 아이콘·바탕화면 아이콘 — 홈과 메뉴별 페이지 모두 (2026-12-02 사장님: 파비콘) */
export function siteIcons(cfg: any): Metadata["icons"] {
  const q = iconVer(cfg);
  return {
    icon: [{ url: `/icon/192${q}`, sizes: "192x192", type: "image/png" }],
    apple: [{ url: `/icon/192${q}`, sizes: "192x192" }],
  };
}

export async function siteMeta(subdomain: string, page?: string): Promise<Metadata> {
  const res = await getHomepageSettingsBySubdomain(subdomain);
  if (!res.success || !res.data) return { title: page ? `${page} | 부동산` : "부동산" };
  const d: any = res.data;
  const cp = d.companyProfile || {};
  const cfg = d.settings?.intake || {};
  const officeName = d.settings?.site_title || cp.name || cp.company_name || d.member?.name || "부동산";
  const address = [cp.address, cp.address_detail].filter(Boolean).join(" ");
  const firstPara = (t: string) => String(t || "").split("\n").map((x) => x.trim()).filter(Boolean)[0] || "";
  const desc = firstPara(cfg.about_text) || String(d.settings?.company_intro || "").trim() || firstPara(aboutSampleText(officeName, address));
  const hero = heroSlides(cfg, 1)[0]?.image || "";
  const image = hero || d.settings?.logo_url || "";
  const title = page ? `${page} | ${officeName}` : officeName;
  return {
    title,
    description: desc,
    icons: siteIcons(cfg),
    manifest: "/manifest.webmanifest",
    openGraph: { title, description: desc, siteName: officeName, type: "website", ...(image ? { images: [image] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description: desc, ...(image ? { images: [image] } : {}) },
  };
}
