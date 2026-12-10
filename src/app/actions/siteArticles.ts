/**
 * 홈페이지 [기사·칼럼] 목록 — 내가 쓴 기사 + 뉴스·SNS자동화 [공실뉴스 기사]에서 가져온 기사 (2026-12-10 사장님 회의)
 *  한 목록, 최신순. 가져온 기사는 picked: true — 화면에 "공실뉴스" 딱지와 기자 이름 (내가 쓴 것처럼 보이지 않게)
 *  가져온 기사 표(article_picks)가 아직 없으면 내 기사만 (홈페이지가 깨지지 않게)
 *  서버 화면(홈페이지 페이지들)에서만 부른다.
 */
import { createClient } from "@supabase/supabase-js";
import { getMyArticles } from "./article";
import { formatSection1, formatSection2 } from "@/utils/formatCategory";

const FIELDS = "id, article_no, status, section1, section2, title, subtitle, author_name, author_id, published_at, created_at, updated_at, is_deleted, thumbnail_url, view_count, lat, lng, location_name, youtube_url, is_important, is_headline, reject_reason, edit_count";

const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });

/** 이 홈페이지 주인이 가져온 기사 번호들 (없거나 표가 없으면 빈 목록) */
export async function sitePickedArticleIds(ownerId: string): Promise<string[]> {
  try {
    const { data, error } = await admin().from("article_picks").select("article_id").eq("member_id", ownerId).limit(500);
    if (error) return [];
    return (data || []).map((r) => String(r.article_id));
  } catch { return []; }
}

export async function getSiteArticles(ownerId: string): Promise<{ success: boolean; data?: any[]; error?: string }> {
  const [mine, ids] = await Promise.all([getMyArticles(ownerId), sitePickedArticleIds(ownerId)]);
  if (!mine.success) return mine;
  const own = (mine.data || []) as any[];
  if (!ids.length) return mine;
  const { data } = await admin().from("articles").select(FIELDS).in("id", ids).eq("status", "APPROVED").eq("is_deleted", false).lte("published_at", new Date().toISOString());
  const ownIds = new Set(own.map((a) => String(a.id)));
  const picked = (data || []).filter((a: any) => !ownIds.has(String(a.id))).map((a: any) => ({ ...a, section1: formatSection1(a.section1), section2: formatSection2(a.section2), picked: true }));
  const at = (a: any) => String(a.published_at || a.created_at || "");
  // 내 기사·가져온 기사 섞어서 날짜 최신순 (2026-12-10 사장님)
  return { success: true, data: [...own, ...picked].sort((p, q) => at(q).localeCompare(at(p))) };
}
