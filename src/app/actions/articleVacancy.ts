"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getEffectivePlan, isPermissionAlive } from "@/utils/planCheck";
import type { EligibleVacancy, AuthorVacancyOptions } from "@/types/vacancy";
import { createClient as createSessionClient } from "@/utils/supabase/server";
import { isAdminRole } from "@/utils/permissionCheck";
import { timeoutFetch } from "@/utils/supabase/timeoutFetch";

/** 지금 부른 사람이 최고관리자인가 (로그인 쿠키로) */
async function callerIsAdmin(): Promise<boolean> {
  try {
    const s = await createSessionClient();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return false;
    const { data: me } = await getAdminClient().from("members").select("role").eq("id", user.id).maybeSingle();
    return isAdminRole(me?.role);
  } catch { return false; }
}

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (url, init) => timeoutFetch(url, { ...init, cache: "no-store" }) }, // 10초 넘는 조회는 끊는다 (2026-12-02)
  });
}

/**
 * 기사에 공실을 붙일 수 있는가.
 *
 * 판정은 회원의 can_article_vacancy_banner 한 칸만 본다. 등급은 가입·승인·
 * 요금제 변경 때 그 칸에 기본값을 넣어줄 뿐이다. 그래야 최고관리자가
 * 등급과 상관없이 한 사람씩 열고 닫을 수 있다.
 * 최고관리자·관리자는 언제나 열려 있다.
 */
export async function checkRealtorPaidPlan(authorId: string): Promise<{
  isPaid: boolean;
  plan: string;
  role: string | null;
}> {
  const supabase = getAdminClient();
  const { data: member } = await supabase
    .from("members")
    .select("id, role, plan_type, plan_end_date, studio_end_date, can_article_vacancy_banner")
    .eq("id", authorId)
    .single();

  if (!member) {
    return { isPaid: false, plan: "free", role: null };
  }

  const effectivePlan = getEffectivePlan(member);
  const isPaid = isPermissionAlive(member, member.can_article_vacancy_banner);

  return { isPaid, plan: effectivePlan, role: member.role };
}

/**
 * 작성자가 기사에 연결할 수 있는 적격 공실 목록 조회 (초경량 1회 조회)
 * 조건:
 * 1. 작성자 본인의 매물 (owner_id = authorId)
 * 2. 상태: ACTIVE (정상 진행 매물)
 * 3. 노출유형: '부동산노출 + 일반인노출' (완전 공개 매물만)
 * 4. 경매/공매 제외
 */
export async function getAuthorEligibleVacancies(authorId: string): Promise<{
  success: boolean;
  isPaid: boolean;
  vacancies: any[];
  error?: string;
}> {
  try {
    const { isPaid } = await checkRealtorPaidPlan(authorId);
    if (!isPaid) {
      return { success: true, isPaid: false, vacancies: [] };
    }

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from("vacancies")
      .select(
        "id, vacancy_no, building_name, sido, sigungu, dong, detail_addr, trade_type, property_type, deposit, monthly_rent, maintenance_fee, exclusive_m2, supply_m2, room_count, bath_count, themes, exposure_type, vacancy_photos(url, sort_order)"
      )
      .eq("owner_id", authorId)
      .eq("status", "ACTIVE")
      .neq("trade_type", "경매")
      .neq("trade_type", "공매")
      .ilike("exposure_type", "%일반인%")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[getAuthorEligibleVacancies] error:", error);
      return { success: false, isPaid, vacancies: [], error: error.message };
    }

    // '부동산노출 + 일반인노출' 매물만 엄격 필터링 (공백 차이 허용)
    const filtered = (data || []).filter((v: any) => {
      const exp = (v.exposure_type || "").replace(/\s/g, "");
      return exp === "부동산노출+일반인노출";
    });

    return { success: true, isPaid, vacancies: filtered };
  } catch (err: any) {
    console.error("[getAuthorEligibleVacancies] unexpected error:", err);
    return { success: false, isPaid: false, vacancies: [], error: err.message };
  }
}

/**
 * 여러 작성자의 연결 가능 공실을 한 번에 조회 (관리자 기사목록 전용)
 *
 * 관리자 목록에는 작성자가 서로 다른 기사가 섞여 있다. 기사에 붙일 수 있는 공실은
 * "그 기사 작성자"의 매물이므로 작성자별로 조회해야 한다. 작성자마다 개별 호출하면
 * 한 페이지에 최대 30회 요청이 되므로 회원 조회 1회 + 매물 조회 1회로 묶는다.
 */
export async function getEligibleVacanciesByAuthors(authorIds: string[]): Promise<{
  success: boolean;
  optionsByAuthor: AuthorVacancyOptions;
  error?: string;
}> {
  try {
    const ids = Array.from(new Set((authorIds || []).filter(Boolean)));
    if (ids.length === 0) return { success: true, optionsByAuthor: {} };

    const supabase = getAdminClient();
    const optionsByAuthor: AuthorVacancyOptions = {};
    ids.forEach((id) => {
      optionsByAuthor[id] = { isPaid: false, vacancies: [] };
    });

    const { data: members, error: mErr } = await supabase
      .from("members")
      .select("id, role, plan_type, plan_end_date, studio_end_date, can_article_vacancy_banner")
      .in("id", ids);

    if (mErr) return { success: false, optionsByAuthor, error: mErr.message };

    const paidIds: string[] = [];
    (members || []).forEach((m: { id: string; role?: string; plan_type?: string; plan_end_date?: string | null; can_article_vacancy_banner?: boolean }) => {
      const isPaid = isPermissionAlive(m, m.can_article_vacancy_banner);
      optionsByAuthor[m.id] = { isPaid, vacancies: [] };
      if (isPaid) paidIds.push(m.id);
    });

    if (paidIds.length === 0) return { success: true, optionsByAuthor };

    const { data, error } = await supabase
      .from("vacancies")
      .select(
        "id, vacancy_no, building_name, sido, sigungu, dong, detail_addr, trade_type, property_type, deposit, monthly_rent, maintenance_fee, exclusive_m2, supply_m2, room_count, bath_count, themes, exposure_type, owner_id, vacancy_photos(url, sort_order)"
      )
      .in("owner_id", paidIds)
      .eq("status", "ACTIVE")
      .neq("trade_type", "경매")
      .neq("trade_type", "공매")
      .ilike("exposure_type", "%일반인%")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[getEligibleVacanciesByAuthors] error:", error);
      return { success: false, optionsByAuthor, error: error.message };
    }

    // '부동산노출 + 일반인노출' 매물만 엄격 필터링 (공백 차이 허용)
    (data || []).forEach((v: EligibleVacancy) => {
      const exp = (v.exposure_type || "").replace(/\s/g, "");
      if (exp !== "부동산노출+일반인노출") return;
      if (v.owner_id) optionsByAuthor[v.owner_id]?.vacancies.push(v);
    });

    return { success: true, optionsByAuthor };
  } catch (err: any) {
    console.error("[getEligibleVacanciesByAuthors] unexpected error:", err);
    return { success: false, optionsByAuthor: {}, error: err.message };
  }
}

/**
 * 작성자의 기사들에 연결된 공실 매핑 맵 조회
 * 반환: Record<articleId, { vacancy_id: string; title: string; snapshot: any }>
 */
export async function getAuthorArticlesVacancyMap(authorId: string): Promise<{
  success: boolean;
  vacancyMap: Record<string, { vacancy_id: string; title: string; snapshot: any }>;
}> {
  try {
    const supabase = getAdminClient();

    // 1. 해당 작성자의 기사 ID 목록 조회
    const { data: articles } = await supabase
      .from("articles")
      .select("id")
      .eq("author_id", authorId)
      .neq("is_deleted", true);

    if (!articles || articles.length === 0) {
      return { success: true, vacancyMap: {} };
    }

    const articleIds = articles.map((a) => a.id);

    // 2. article_media 에서 ATTACHED_VACANCY 조회 (media_type: 'FILE', filename: 'ATTACHED_VACANCY')
    const { data: mediaList, error } = await supabase
      .from("article_media")
      .select("article_id, url, filename, caption, media_type")
      .in("article_id", articleIds)
      .or("media_type.eq.ATTACHED_VACANCY,and(media_type.eq.FILE,filename.eq.ATTACHED_VACANCY)");

    if (error) {
      console.error("[getAuthorArticlesVacancyMap] error:", error);
      return { success: false, vacancyMap: {} };
    }

    const vacancyMap: Record<string, { vacancy_id: string; title: string; snapshot: any }> = {};
    (mediaList || []).forEach((m) => {
      let snapshot = null;
      try {
        if (m.caption) snapshot = JSON.parse(m.caption);
      } catch (e) {
        snapshot = null;
      }
      vacancyMap[m.article_id] = {
        vacancy_id: m.url,
        title: snapshot?.title || "추천 공실",
        snapshot,
      };
    });

    return { success: true, vacancyMap };
  } catch (err: any) {
    console.error("[getAuthorArticlesVacancyMap] unexpected error:", err);
    return { success: false, vacancyMap: {} };
  }
}

/**
 * 최고관리자 전용: 특정 기사 목록(articleIds)에 연결된 공실 매핑 맵 조회
 */
export async function getAdminArticlesVacancyMap(articleIds: string[]): Promise<{
  success: boolean;
  vacancyMap: Record<string, { vacancy_id: string; title: string; snapshot: any }>;
}> {
  try {
    if (!articleIds || articleIds.length === 0) {
      return { success: true, vacancyMap: {} };
    }

    const supabase = getAdminClient();
    const { data: mediaList, error } = await supabase
      .from("article_media")
      .select("article_id, url, filename, caption, media_type")
      .in("article_id", articleIds)
      .or("media_type.eq.ATTACHED_VACANCY,and(media_type.eq.FILE,filename.eq.ATTACHED_VACANCY)");

    if (error) {
      console.error("[getAdminArticlesVacancyMap] error:", error);
      return { success: false, vacancyMap: {} };
    }

    const vacancyMap: Record<string, { vacancy_id: string; title: string; snapshot: any }> = {};
    (mediaList || []).forEach((m) => {
      let snapshot = null;
      try {
        if (m.caption) snapshot = JSON.parse(m.caption);
      } catch (e) {
        snapshot = null;
      }
      vacancyMap[m.article_id] = {
        vacancy_id: m.url,
        title: snapshot?.title || "추천 공실",
        snapshot,
      };
    });

    return { success: true, vacancyMap };
  } catch (err: any) {
    console.error("[getAdminArticlesVacancyMap] unexpected error:", err);
    return { success: false, vacancyMap: {} };
  }
}

/**
 * 기사에 공실 매물 단일 연결 또는 연결 해제
 * @param articleId 기사 ID
 * @param vacancyId 공실 ID (null 또는 빈 문자열이면 연결 해제)
 */
export async function updateArticleAttachedVacancy(
  articleId: string,
  vacancyId: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getAdminClient();

    // 기존 연결된 ATTACHED_VACANCY 삭제
    await supabase
      .from("article_media")
      .delete()
      .eq("article_id", articleId)
      .or("media_type.eq.ATTACHED_VACANCY,and(media_type.eq.FILE,filename.eq.ATTACHED_VACANCY)");

    // 공실 연결 해제 요청인 경우 삭제만 하고 종료
    if (!vacancyId || vacancyId === "NONE") {
      revalidatePath(`/news/${articleId}`);
      revalidatePath(`/m/news/${articleId}`);
      return { success: true };
    }

    // 공실 상세 데이터 1회 조회하여 경량 스냅샷 생성
    const { data: v, error: vErr } = await supabase
      .from("vacancies")
      .select(
        "id, vacancy_no, building_name, sido, sigungu, dong, detail_addr, trade_type, property_type, deposit, monthly_rent, maintenance_fee, exclusive_m2, supply_m2, room_count, bath_count, themes, exposure_type, vacancy_photos(url, sort_order)"
      )
      .eq("id", vacancyId)
      .single();

    if (vErr || !v) {
      return { success: false, error: "선택한 매물 정보를 찾을 수 없습니다." };
    }

    const photos = (v.vacancy_photos || []).sort(
      (a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0)
    );
    const thumbUrl = photos.length > 0 ? photos[0].url : "";
    const addr = v.building_name || [v.dong, v.sigungu].filter(Boolean).join(" ") || "추천 공실";

    const snapshot = {
      id: v.id,
      vacancy_no: v.vacancy_no,
      title: addr,
      building_name: v.building_name,
      dong: v.dong,
      sigungu: v.sigungu,
      trade_type: v.trade_type,
      property_type: v.property_type,
      deposit: v.deposit || 0,
      monthly_rent: v.monthly_rent || 0,
      maintenance_fee: v.maintenance_fee || 0,
      exclusive_m2: v.exclusive_m2 || 0,
      supply_m2: v.supply_m2 || 0,
      room_count: v.room_count || 0,
      bath_count: v.bath_count || 0,
      themes: v.themes || [],
      photo_url: thumbUrl,
      ...((await callerIsAdmin()) ? { by_admin: true } : {}), // 최고관리자가 붙인 공실 — 글쓴이 권한과 상관없이 기사에 보인다 (2026-11-11)
    };

    // article_media 제약조건(media_type IN ('PHOTO','FILE'))을 준수하여 media_type: 'FILE', filename: 'ATTACHED_VACANCY'로 저장
    const { error: insertErr } = await supabase.from("article_media").insert({
      article_id: articleId,
      media_type: "FILE",
      url: vacancyId,
      filename: "ATTACHED_VACANCY",
      caption: JSON.stringify(snapshot),
      sort_order: 999,
    });

    if (insertErr) {
      console.error("[updateArticleAttachedVacancy] insert error:", insertErr);
      return { success: false, error: insertErr.message };
    }

    revalidatePath(`/news/${articleId}`);
    revalidatePath(`/m/news/${articleId}`);
    return { success: true };
  } catch (err: any) {
    console.error("[updateArticleAttachedVacancy] unexpected error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * 여러 기사에 공실 매물 일괄 적용
 * @param articleIds 대상 기사 ID 목록
 * @param vacancyId 연결할 공실 ID (null 또는 'NONE'이면 일괄 해제)
 */
export async function updateMultipleArticlesAttachedVacancy(
  articleIds: string[],
  vacancyId: string | null
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    if (!articleIds || articleIds.length === 0) {
      return { success: true, count: 0 };
    }

    const supabase = getAdminClient();

    // 1. 기존 연결 일괄 삭제
    await supabase
      .from("article_media")
      .delete()
      .in("article_id", articleIds)
      .or("media_type.eq.ATTACHED_VACANCY,and(media_type.eq.FILE,filename.eq.ATTACHED_VACANCY)");

    if (!vacancyId || vacancyId === "NONE") {
      articleIds.forEach((id) => {
        revalidatePath(`/news/${id}`);
        revalidatePath(`/m/news/${id}`);
      });
      return { success: true, count: articleIds.length };
    }

    // 2. 공실 상세 1회 조회 후 스냅샷 생성
    const { data: v, error: vErr } = await supabase
      .from("vacancies")
      .select(
        "id, vacancy_no, building_name, sido, sigungu, dong, detail_addr, trade_type, property_type, deposit, monthly_rent, maintenance_fee, exclusive_m2, supply_m2, room_count, bath_count, themes, exposure_type, vacancy_photos(url, sort_order)"
      )
      .eq("id", vacancyId)
      .single();

    if (vErr || !v) {
      return { success: false, error: "선택한 매물 정보를 찾을 수 없습니다." };
    }

    const photos = (v.vacancy_photos || []).sort(
      (a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0)
    );
    const thumbUrl = photos.length > 0 ? photos[0].url : "";
    const addr = v.building_name || [v.dong, v.sigungu].filter(Boolean).join(" ") || "추천 공실";

    const snapshot = {
      id: v.id,
      vacancy_no: v.vacancy_no,
      title: addr,
      building_name: v.building_name,
      dong: v.dong,
      sigungu: v.sigungu,
      trade_type: v.trade_type,
      property_type: v.property_type,
      deposit: v.deposit || 0,
      monthly_rent: v.monthly_rent || 0,
      maintenance_fee: v.maintenance_fee || 0,
      exclusive_m2: v.exclusive_m2 || 0,
      supply_m2: v.supply_m2 || 0,
      room_count: v.room_count || 0,
      bath_count: v.bath_count || 0,
      themes: v.themes || [],
      photo_url: thumbUrl,
      ...((await callerIsAdmin()) ? { by_admin: true } : {}), // 최고관리자가 붙인 공실 — 글쓴이 권한과 상관없이 기사에 보인다 (2026-11-11)
    };

    const captionJson = JSON.stringify(snapshot);
    const rows = articleIds.map((articleId) => ({
      article_id: articleId,
      media_type: "FILE",
      url: vacancyId,
      filename: "ATTACHED_VACANCY",
      caption: captionJson,
      sort_order: 999,
    }));

    const { error: insertErr } = await supabase.from("article_media").insert(rows);
    if (insertErr) {
      console.error("[updateMultipleArticlesAttachedVacancy] error:", insertErr);
      return { success: false, error: insertErr.message };
    }

    articleIds.forEach((id) => {
      revalidatePath(`/news/${id}`);
      revalidatePath(`/m/news/${id}`);
    });

    return { success: true, count: articleIds.length };
  } catch (err: any) {
    console.error("[updateMultipleArticlesAttachedVacancy] unexpected error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * 최고관리자 [기사광고] — 모든 공실에서 찾기 (공실 번호·건물명·동) — 어느 기사에든 붙이게 (2026-11-11)
 *  keyword 가 없으면 최근 등록 30건. 광고 중(ACTIVE)만
 */
export type AdminVacancyOption = { id: string; vacancy_no: string; title: string; trade_type: string; owner_id: string; owner_name: string };
export async function adminSearchVacancies(keyword = "", ownerFirst = ""): Promise<{ success: boolean; data: AdminVacancyOption[]; error?: string }> {
  if (!(await callerIsAdmin())) return { success: false, data: [], error: "최고관리자만 쓸 수 있어요." };
  const db = getAdminClient();
  const kw = keyword.trim().replace(/[%,()]/g, "");
  let q = db.from("vacancies").select("id, vacancy_no, building_name, dong, sigungu, trade_type, owner_id, created_at").eq("status", "ACTIVE").neq("trade_type", "경매").order("created_at", { ascending: false }).limit(30);
  if (kw) q = /^\d+$/.test(kw) ? q.eq("vacancy_no", kw) : q.or(`building_name.ilike.%${kw}%,dong.ilike.%${kw}%,sigungu.ilike.%${kw}%`);
  const [{ data, error }, mine] = await Promise.all([
    q,
    ownerFirst && !kw ? db.from("vacancies").select("id, vacancy_no, building_name, dong, sigungu, trade_type, owner_id, created_at").eq("status", "ACTIVE").eq("owner_id", ownerFirst).order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] as any[] }),
  ]);
  if (error) return { success: false, data: [], error: error.message };
  const rows = [...(mine.data || []), ...(data || []).filter((v: any) => !(mine.data || []).some((x: any) => x.id === v.id))];
  const ownerIds = Array.from(new Set(rows.map((v: any) => String(v.owner_id)).filter(Boolean)));
  const { data: ms } = ownerIds.length ? await db.from("members").select("id, name").in("id", ownerIds) : { data: [] as { id: string; name: string | null }[] };
  const who = new Map((ms || []).map((m) => [String(m.id), String(m.name || "")]));
  return {
    success: true,
    data: rows.map((v: any) => ({
      id: String(v.id), vacancy_no: String(v.vacancy_no || ""),
      title: v.building_name || [v.sigungu, v.dong].filter(Boolean).join(" ") || "공실",
      trade_type: String(v.trade_type || ""), owner_id: String(v.owner_id || ""), owner_name: who.get(String(v.owner_id)) || "",
    })),
  };
}
