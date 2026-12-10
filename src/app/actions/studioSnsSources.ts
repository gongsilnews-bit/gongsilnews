"use server";
/**
 * 뉴스·SNS자동화 [공실뉴스 기사] 칸 — 남의 공실뉴스 기사 가져오기 (2026-12-10 사장님 회의: 내 물건 · 네트워크공실 · 내 기사 · 공실뉴스 기사 · 단지시세정보)
 *  가져온 기사는 article_picks 표 (supabase/migrations/20261210_article_picks.sql) — 내 홈페이지 [기사·칼럼]에도 나온다.
 *  내가 쓴 기사는 [내 기사]에 있으므로 여기서는 뺀다.
 *  공실뉴스에 발행된 기사만. 매물 기사(공실을 붙인 기사)는 빼는데, 매물 홍보는 [내 물건]·[네트워크공실]에서 표시광고 규정대로 하기 때문이다.
 *  기사는 요약하고 원문 링크를 다는 데만 쓴다. 본문을 통째로 옮기지 않는다.
 */
import { createClient as createAdminSupabase } from "@supabase/supabase-js";
import { createClient as createCookieSupabase } from "@/utils/supabase/server";

const admin = () => createAdminSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });

export type SnsNewsArticle = { id: string; no: number; title: string; section: string; thumb: string | null; publishedAt: string };

export async function snsNewsArticles(q: string): Promise<{ success: true; data: SnsNewsArticle[] } | { success: false; error: string }> {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  if (!user) return { success: false, error: "로그인이 필요합니다." };
  let query = admin().from("articles").select("id, article_no, title, section1, section2, thumbnail_url, published_at")
    .eq("status", "APPROVED").eq("is_deleted", false).lte("published_at", new Date().toISOString()).neq("author_id", user.id);
  const t = String(q || "").trim().replace(/[%_,()]/g, " ").trim();
  if (t) query = /^\d+$/.test(t) ? query.eq("article_no", Number(t)) : query.ilike("title", `%${t}%`);
  const { data, error } = await query.order("published_at", { ascending: false }).limit(80);
  if (error) return { success: false, error: error.message };
  const rows = data || [];
  // 매물 기사 빼기 — 공실을 붙인 기사 (article_media 의 ATTACHED_VACANCY)
  const ids = rows.map((a) => a.id);
  const withVacancy = new Set<string>();
  if (ids.length) {
    const { data: media } = await admin().from("article_media").select("article_id")
      .in("article_id", ids).or("media_type.eq.ATTACHED_VACANCY,and(media_type.eq.FILE,filename.eq.ATTACHED_VACANCY)");
    (media || []).forEach((m) => withVacancy.add(m.article_id as string));
  }
  return {
    success: true,
    data: rows.filter((a) => !withVacancy.has(a.id)).slice(0, 40).map((a) => ({
      id: a.id, no: a.article_no, title: a.title, section: [a.section1, a.section2].filter(Boolean).join(" › "),
      thumb: a.thumbnail_url || null, publishedAt: String(a.published_at || "").slice(0, 10),
    })),
  };
}

/** [기사] 카드로 글쓰기 — 기사 제목·본문·사진 (발행된 공실뉴스 기사만, 매물 기사는 안 된다)
 *  글쓰기 AI 에게 재료로만 넘긴다. 블로그·SNS 글은 요약 + 원문 링크 (본문을 옮기지 않는다) */
export async function snsNewsArticleSource(id: string): Promise<{ success: true; data: { no: number; title: string; publishedAt: string; body: string; photos: { url: string; caption: string }[] } } | { success: false; error: string }> {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  if (!user) return { success: false, error: "로그인이 필요합니다." };
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return { success: false, error: "기사 번호가 이상해요." };
  const db = admin();
  const { data: a } = await db.from("articles").select("id, article_no, title, subtitle, content, thumbnail_url, published_at, status, is_deleted").eq("id", id).maybeSingle();
  if (!a || a.status !== "APPROVED" || a.is_deleted || (a.published_at && a.published_at > new Date().toISOString())) return { success: false, error: "발행된 기사가 아니에요." };
  const { data: att } = await db.from("article_media").select("article_id").eq("article_id", id).or("media_type.eq.ATTACHED_VACANCY,and(media_type.eq.FILE,filename.eq.ATTACHED_VACANCY)").limit(1);
  if (att?.length) return { success: false, error: "매물 기사는 [내 물건]·[네트워크공실]에서 써 주세요." };
  const clean = (t: string) => String(t || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const html = String(a.content || "");
  const keepLines = (t: string) => t.split(/\n/).map(clean).filter(Boolean).join("\n"); // 문단은 줄로 남긴다
  const body = [a.subtitle ? clean(a.subtitle) : "", keepLines(html.replace(/<\/(p|h\d|li|div|blockquote)>|<br\s*\/?>/gi, "\n"))].filter(Boolean).join("\n").slice(0, 6000);
  // 사진 — 기사 본문 사진 (설명은 기사에 적힌 것만), 없으면 대표 사진
  const photos: { url: string; caption: string }[] = [];
  const seen = new Set<string>();
  const add = (url: string, caption: string) => {
    const u = String(url || "").trim();
    if (!/^https:\/\//.test(u) || seen.has(u.split("?")[0])) return;
    seen.add(u.split("?")[0]);
    photos.push({ url: u, caption: clean(caption).slice(0, 200) });
  };
  for (const m of html.matchAll(/<figure[\s\S]*?<\/figure>|<img\b[^>]*>/gi)) {
    const block = m[0];
    add(/<img\b[^>]*\bsrc=["']([^"']+)["']/i.exec(block)?.[1] || "", /<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i.exec(block)?.[1] || /\balt=["']([^"']*)["']/i.exec(block)?.[1] || "");
    if (photos.length >= 20) break;
  }
  if (!photos.length && a.thumbnail_url) add(String(a.thumbnail_url), "");
  return { success: true, data: { no: a.article_no, title: a.title, publishedAt: String(a.published_at || "").slice(0, 10).replace(/-/g, "."), body, photos } };
}

/* ── 가져온 기사 (서버 article_picks) ── */
const tableMissing = (msg?: string) => /article_picks/.test(msg || "") && /does not exist|schema cache/.test(msg || "");
const MISSING = "공실뉴스 기사 가져오기 준비가 아직 안 됐어요 (서버 표 만들기 전).";

/** 공실을 붙인 기사(매물 기사) 번호들 */
async function listingIds(ids: string[]) {
  const out = new Set<string>();
  if (!ids.length) return out;
  const { data } = await admin().from("article_media").select("article_id").in("article_id", ids).or("media_type.eq.ATTACHED_VACANCY,and(media_type.eq.FILE,filename.eq.ATTACHED_VACANCY)");
  (data || []).forEach((m) => out.add(String(m.article_id)));
  return out;
}

export type PickedArticle = SnsNewsArticle & { pickedAt: string };

/** 내가 가져온 기사 카드 — 발행 중인 것만 (기사가 내려가면 카드도 안 보인다) */
export async function getMyArticlePicks(): Promise<{ success: true; data: PickedArticle[] } | { success: false; error: string }> {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  if (!user) return { success: false, error: "로그인이 필요합니다." };
  const { data: rows, error } = await admin().from("article_picks").select("article_id, created_at").eq("member_id", user.id).order("created_at", { ascending: false }).limit(500);
  if (error) return { success: false, error: tableMissing(error.message) ? MISSING : error.message };
  if (!rows?.length) return { success: true, data: [] };
  const at = new Map(rows.map((r) => [String(r.article_id), String(r.created_at)]));
  const { data, error: e2 } = await admin().from("articles").select("id, article_no, title, section1, section2, thumbnail_url, published_at, status, is_deleted")
    .in("id", [...at.keys()]).eq("status", "APPROVED").eq("is_deleted", false);
  if (e2) return { success: false, error: e2.message };
  return {
    success: true,
    data: (data || []).map((a) => ({ id: a.id, no: a.article_no, title: a.title, section: [a.section1, a.section2].filter(Boolean).join(" › "), thumb: a.thumbnail_url || null, publishedAt: String(a.published_at || "").slice(0, 10), pickedAt: at.get(String(a.id)) || "" }))
      .sort((p, q) => q.pickedAt.localeCompare(p.pickedAt)),
  };
}

/** 가져오기 — 발행된 남의 공실뉴스 기사, 매물 기사 아님 */
export async function addArticlePick(articleId: string): Promise<{ success: boolean; error?: string }> {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  if (!user) return { success: false, error: "로그인이 필요합니다." };
  if (!/^[0-9a-f-]{36}$/i.test(String(articleId || ""))) return { success: false, error: "기사 번호가 이상해요." };
  const { data: a } = await admin().from("articles").select("id, author_id, status, is_deleted, published_at").eq("id", articleId).maybeSingle();
  if (!a || a.status !== "APPROVED" || a.is_deleted || (a.published_at && a.published_at > new Date().toISOString())) return { success: false, error: "발행된 기사가 아니에요." };
  if (a.author_id === user.id) return { success: false, error: "내가 쓴 기사는 [내 기사]에 있어요." };
  if ((await listingIds([articleId])).size) return { success: false, error: "매물 기사는 가져올 수 없어요." };
  const { error } = await admin().from("article_picks").upsert({ member_id: user.id, article_id: articleId }, { onConflict: "member_id,article_id", ignoreDuplicates: true });
  if (error) return { success: false, error: tableMissing(error.message) ? MISSING : error.message };
  return { success: true };
}

/** 빼기 — 내 목록·내 홈페이지에서만 */
export async function removeArticlePick(articleId: string): Promise<{ success: boolean; error?: string }> {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  if (!user) return { success: false, error: "로그인이 필요합니다." };
  const { error } = await admin().from("article_picks").delete().eq("member_id", user.id).eq("article_id", articleId);
  if (error) return { success: false, error: tableMissing(error.message) ? MISSING : error.message };
  return { success: true };
}
