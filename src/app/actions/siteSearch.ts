"use server";

/**
 * 공실홈페이지 통합 검색 (2026-12-06 사장님: "찾고 싶은 뉴스를 검색해 보세요"처럼 전체 화면으로 — 기사·공실·지역 다)
 *  - 그 홈페이지 주인의 공실(홈페이지만 공실 포함)과 발행된 기사만 찾는다
 *  - 낱말을 띄어 쓰면 모두 들어간 것만 (예: "역삼 오피스텔")
 *  - 숫자만 넣으면 공실번호로도 찾는다 — 주인 공실이 아니어도 그 홈페이지에서 열 수 있는 공실네트워크 공실이면 (findSiteVacancyByNo)
 *  - 빈 말이면 추천 검색어(공실이 많은 동네·종류)만 준다
 */

import { createClient } from "@supabase/supabase-js";
import { getVacanciesByOwnerId, findSiteVacancyByNo } from "./vacancy";
import { getSiteArticles } from "./siteArticles"; // 내 기사 + 가져온 공실뉴스 기사 (2026-12-10)
import { vacancyPrice } from "@/app/sites/[subdomain]/theme";

export type SiteSearchVacancy = { id: string; no: number | null; title: string; place: string; kind: string; price: string; photo: string; network?: boolean };
export type SiteSearchArticle = { key: string; title: string; sub: string; date: string; photo: string };
export type SiteSearchResult = { vacancies: SiteSearchVacancy[]; vacancyTotal: number; articles: SiteSearchArticle[]; articleTotal: number; hints: string[] };

const kindOf = (v: any) => String(v?.sub_category || "").trim() || String(v?.property_type || "").split("·")[0].trim() || "기타";
const priceOf = (v: any) => `${String(v?.trade_type || "")} ${vacancyPrice(v)}`.trim();
const photoOf = (v: any) => {
  const ph = Array.isArray(v?.vacancy_photos) ? [...v.vacancy_photos].sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
  return String(ph[0]?.url || "");
};

export async function searchSite(subdomain: string, query: string): Promise<SiteSearchResult> {
  const empty: SiteSearchResult = { vacancies: [], vacancyTotal: 0, articles: [], articleTotal: 0, hints: [] };
  if (!subdomain) return empty;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data: site } = await supabase.from("homepage_settings").select("owner_id").eq("subdomain", subdomain).maybeSingle();
  const ownerId = site?.owner_id ? String(site.owner_id) : "";
  if (!ownerId) return empty;

  const [vacRes, artRes] = await Promise.all([getVacanciesByOwnerId(ownerId, { includeHomepageOnly: true }), getSiteArticles(ownerId)]);
  const listings = (vacRes.success && vacRes.data ? (vacRes.data as any[]) : []).filter((v) => v.status === "ACTIVE" || !v.status);
  const articles = artRes.success && artRes.data ? (artRes.data as any[]).filter((a: any) => a.status === "APPROVED" && !a.is_deleted) : [];

  const q = String(query || "").trim().toLowerCase();
  if (!q) {
    // 추천 검색어 — 공실이 많은 동네 4 · 종류 4 (실제 공실에서만)
    const count = (f: (v: any) => string) => {
      const m = new Map<string, number>();
      listings.forEach((v) => { const k = f(v); if (k) m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    };
    return { ...empty, hints: [...count((v) => String(v.dong || "").trim()).slice(0, 4), ...count(kindOf).slice(0, 4)] };
  }
  const words = q.split(/\s+/).filter(Boolean);
  const hit = (text: string) => { const t = text.toLowerCase(); return words.every((w) => t.includes(w)); };

  const vHits = listings.filter((v) => hit([
    v.building_name, v.sido, v.sigungu, v.dong, v.address, kindOf(v), v.property_type, v.trade_type,
    ...(Array.isArray(v.themes) ? v.themes : []), ...(Array.isArray(v.options) ? v.options : []), v.vacancy_no ? String(v.vacancy_no) : "",
  ].filter(Boolean).join(" ")));
  const vacancies: SiteSearchVacancy[] = vHits.slice(0, 40).map((v) => ({
    id: String(v.id), no: v.vacancy_no ?? null,
    title: String(v.building_name || "").trim() || `${[v.sigungu, v.dong].filter(Boolean).join(" ")} ${kindOf(v)}`.trim(),
    place: [v.sigungu, v.dong].filter(Boolean).join(" "), kind: kindOf(v), price: priceOf(v), photo: photoOf(v),
  }));
  let vacancyTotal = vHits.length;
  // 숫자만 — 공실번호. 주인 목록에 없으면 공실네트워크에서
  const n = /^\d{2,9}$/.test(q) ? Number(q) : 0;
  if (n && !vHits.some((v) => Number(v.vacancy_no) === n)) {
    const net = await findSiteVacancyByNo(subdomain, n);
    if (net) {
      const { data: v } = await supabase.from("vacancies")
        .select("id, vacancy_no, building_name, sigungu, dong, sub_category, property_type, trade_type, deposit, monthly_rent, vacancy_photos(url, sort_order)")
        .eq("id", net.id).maybeSingle();
      if (v) {
        vacancies.unshift({ id: String(v.id), no: v.vacancy_no ?? null, title: String(v.building_name || "").trim() || `${[v.sigungu, v.dong].filter(Boolean).join(" ")} ${kindOf(v)}`.trim(),
          place: [v.sigungu, v.dong].filter(Boolean).join(" "), kind: kindOf(v), price: priceOf(v), photo: photoOf(v), network: true });
        vacancyTotal += 1;
      }
    }
  }

  const aHits = articles.filter((a) => hit([a.title, a.subtitle, a.location_name, a.section1, a.section2].filter(Boolean).join(" ")));
  return {
    vacancies, vacancyTotal,
    articles: aHits.slice(0, 30).map((a) => ({
      key: String(a.article_no || a.id), title: String(a.title || ""), sub: String(a.subtitle || ""),
      date: String(a.published_at || a.created_at || "").slice(0, 10).replace(/-/g, "."), photo: String(a.thumbnail_url || ""),
    })),
    articleTotal: aHits.length,
    hints: [],
  };
}
