"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { isPermissionAlive } from "@/utils/planCheck";
import { webpForUpload } from "@/utils/serverWebp";
import { createClient as createSessionClient } from "@/utils/supabase/server";
import { isAdminRole } from "@/utils/permissionCheck";
import { timeoutFetch } from "@/utils/supabase/timeoutFetch";

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (url, init) => timeoutFetch(url, { ...init, cache: "no-store" }) }, // 10초 넘는 조회는 끊는다 (2026-12-02)
  });
}

const NO_BANNER_PERMISSION = "기사 배너광고 권한이 없는 회원입니다.";

/** 지금 부른 사람이 최고관리자인가 (로그인 쿠키로) */
async function callerIsAdmin(): Promise<boolean> {
  try {
    const session = await createSessionClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return false;
    const { data: me } = await getAdminClient().from("members").select("role").eq("id", user.id).maybeSingle();
    return isAdminRole(me?.role);
  } catch {
    return false;
  }
}

/**
 * 기사에 배너광고를 붙일 수 있는가.
 *
 * 화면에서 입력칸을 감추는 것만으로는 막히지 않는다. 저장 요청을 직접
 * 보내면 그대로 들어오므로, 배너가 만들어지고 기사에 붙는 길목 두 곳에서
 * 서버가 다시 본다. 판정은 회원의 can_article_banner 한 칸이다.
 */
export async function canUseArticleBanner(memberId: string): Promise<boolean> {
  if (!memberId) return false;
  const supabase = getAdminClient();
  const { data: member } = await supabase
    .from("members")
    .select("role, plan_type, plan_end_date, studio_end_date, can_article_banner")
    .eq("id", memberId)
    .single();
  if (!member) return false;
  return isPermissionAlive(member, member.can_article_banner);
}

export interface AuthorBanner {
  id: string;
  author_id: string;
  name: string;
  image_url: string;
  link_url: string | null;
  link_target: string;
  is_active: boolean;
  click_count?: number;
  view_count?: number;
  start_date?: string | null;
  end_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthorBannerStat extends AuthorBanner {
  click_count: number;
  view_count: number;
  ctr: string;
}

export interface ArticleAdSetting {
  article_id: string;
  author_id: string;
  ad_type: "DEFAULT" | "BANNER" | "NONE";
  custom_banner_id: string | null;
  start_date: string | null;
  end_date: string | null;
  created_at?: string;
  updated_at?: string;
  custom_banner?: AuthorBanner | null;
}

/* ── 배너 데이터 정규화 헬퍼 (link_target 내 날짜 백업 인코딩 파싱) ── */
function normalizeAuthorBanner(b: any): AuthorBanner {
  if (!b) return b;
  let startDate = b.start_date || null;
  let endDate = b.end_date || null;
  let linkTarget = b.link_target || "_blank";

  if (linkTarget.includes("|dates:")) {
    const parts = linkTarget.split("|dates:");
    linkTarget = parts[0] || "_blank";
    const dateParts = (parts[1] || "").split(",");
    if (!startDate && dateParts[0]) startDate = dateParts[0];
    if (!endDate && dateParts[1]) endDate = dateParts[1];
  }

  return {
    ...b,
    link_target: linkTarget,
    start_date: startDate,
    end_date: endDate,
    click_count: Number(b.click_count) || 0,
    view_count: Number(b.view_count) || 0,
  };
}

/**
 * 최고관리자 [기사광고] 회원 고르기 (2026-11-11) — 기사를 쓰는 회원(부동산·비즈니스·최고관리자)을 이름·이메일·사무소로 찾는다
 *  keyword 가 없으면 배너를 가진 회원부터. 최고관리자만 부를 수 있다
 */
export type AdMember = { id: string; name: string; email: string; role: string; office: string; banners: number };
export async function adminSearchAdMembers(keyword = ""): Promise<{ success: boolean; data: AdMember[]; error?: string }> {
  if (!(await callerIsAdmin())) return { success: false, data: [], error: "최고관리자만 쓸 수 있어요." };
  const db = getAdminClient();
  const kw = keyword.trim().replace(/[%,()]/g, "");
  let q = db.from("members").select("id, name, email, role").in("role", ["ADMIN", "REALTOR", "BIZ"]).limit(kw ? 30 : 200); // role 칸은 영문 코드만 받는다
  if (kw) q = q.or(`name.ilike.%${kw}%,email.ilike.%${kw}%`);
  const [{ data: ms, error }, { data: bs }, agRes] = await Promise.all([
    q,
    db.from("article_author_banners").select("author_id"),
    kw ? db.from("agencies").select("owner_id, name").ilike("name", `%${kw}%`).limit(30) : db.from("agencies").select("owner_id, name").limit(2000),
  ]);
  if (error) return { success: false, data: [], error: error.message };
  const count = new Map<string, number>();
  for (const b of bs || []) count.set(String(b.author_id), (count.get(String(b.author_id)) || 0) + 1);
  const office = new Map<string, string>();
  for (const a of agRes.data || []) office.set(String(a.owner_id), String(a.name || ""));
  let rows = (ms || []) as { id: string; name: string | null; email: string | null; role: string | null }[];
  // 사무소 이름으로 찾은 회원도 더한다
  if (kw) {
    const more = [...office.keys()].filter((id) => !rows.some((r) => r.id === id));
    if (more.length) {
      const { data: m2 } = await db.from("members").select("id, name, email, role").in("id", more);
      rows = rows.concat((m2 || []) as typeof rows);
    }
  }
  const data = rows.map((m) => ({ id: m.id, name: m.name || "(이름 없음)", email: m.email || "", role: String(m.role || ""), office: office.get(m.id) || "", banners: count.get(m.id) || 0 }));
  data.sort((a, b) => b.banners - a.banners || a.name.localeCompare(b.name, "ko"));
  return { success: true, data: data.slice(0, 50) };
}

/**
 * 최고관리자 [기사광고] — 모든 배너 (주인 이름과 함께). 기사마다 어느 배너든 붙이게 (2026-11-11)
 */
export type AdminBannerOption = { id: string; name: string; author_id: string; author_name: string; is_admin: boolean };
export async function adminListAllBanners(): Promise<{ success: boolean; data: AdminBannerOption[]; error?: string }> {
  if (!(await callerIsAdmin())) return { success: false, data: [], error: "최고관리자만 쓸 수 있어요." };
  const db = getAdminClient();
  const { data: bs, error } = await db.from("article_author_banners").select("id, name, author_id").order("created_at", { ascending: false });
  if (error) return { success: false, data: [], error: error.message };
  const ids = Array.from(new Set((bs || []).map((b) => String(b.author_id))));
  const { data: ms } = ids.length ? await db.from("members").select("id, name, role").in("id", ids) : { data: [] as { id: string; name: string | null; role: string | null }[] };
  const who = new Map((ms || []).map((m) => [String(m.id), m]));
  return {
    success: true,
    data: (bs || []).map((b) => {
      const m = who.get(String(b.author_id));
      return { id: String(b.id), name: String(b.name || "배너"), author_id: String(b.author_id), author_name: String(m?.name || "회원"), is_admin: isAdminRole(m?.role) };
    }),
  };
}

/* ── 1. 작성자의 배너 목록 조회 ── */
export async function getAuthorBanners(authorId: string): Promise<{ success: boolean; data: AuthorBanner[]; error?: string }> {
  if (!authorId) return { success: true, data: [] };
  const supabase = getAdminClient();

  try {
    const { data, error } = await supabase
      .from("article_author_banners")
      .select("*")
      .eq("author_id", authorId)
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("getAuthorBanners notice:", error.message);
      return { success: true, data: [] };
    }
    const banners = (data || []).map(normalizeAuthorBanner);
    return { success: true, data: banners };
  } catch (err: any) {
    console.warn("getAuthorBanners catch:", err.message);
    return { success: true, data: [] };
  }
}

/* ── 2. 작성자 배너 저장 (신규/수정) ── */
export async function saveAuthorBanner(formData: FormData): Promise<{ success: boolean; data?: any; error?: string }> {
  const supabase = getAdminClient();

  try {
    const id = formData.get("id") as string | null;
    const authorId = formData.get("author_id") as string;
    const name = (formData.get("name") as string)?.trim() || "맞춤 배너";
    let linkUrl = (formData.get("link_url") as string)?.trim() || null;
    if (linkUrl && !linkUrl.startsWith("http://") && !linkUrl.startsWith("https://")) {
      linkUrl = `https://${linkUrl}`;
    }
    const linkTarget = (formData.get("link_target") as string) || "_blank";
    const startDate = (formData.get("start_date") as string)?.trim() || null;
    const endDate = (formData.get("end_date") as string)?.trim() || null;

    if (!authorId) {
      return { success: false, error: "작성자 정보가 없습니다." };
    }

    // 최고관리자가 [기사광고]에서 회원 대신 만들 때는 그 회원 권한과 상관없이 만든다 (2026-11-11 사장님)
    //  (기사에 보이는지는 여전히 그 회원 권한대로 — getArticleAdInfo)
    if (!(await canUseArticleBanner(authorId)) && !(await callerIsAdmin())) {
      return { success: false, error: NO_BANNER_PERMISSION };
    }

    // 이미지 업로드
    const imageFile = formData.get("image") as File | null;
    let imageUrl = (formData.get("image_url") as string) || "";

    if (imageFile && imageFile.size > 0) {
      const ext = imageFile.name.split(".").pop() || "jpg";
      let fileName = `article_banner_${authorId}_${Date.now()}.${ext}`;
      const __up = await webpForUpload(imageFile, fileName); fileName = __up.path; // 사진은 무조건 WebP (2026-11-10)
      const { error: uploadError } = await supabase.storage
        .from("banners")
        .upload(fileName, __up.body, { upsert: true, contentType: __up.contentType });

      if (uploadError) {
        return { success: false, error: "이미지 업로드 실패: " + uploadError.message };
      }
      const { data: publicData } = supabase.storage.from("banners").getPublicUrl(fileName);
      imageUrl = publicData.publicUrl;
    }

    if (!imageUrl) {
      return { success: false, error: "배너 이미지를 등록해주세요." };
    }

    const isColError = (err: any) =>
      Boolean(err && (err.code === "42703" || err.code === "PGRST204" || err.message?.includes("column") || err.message?.includes("schema cache")));

    if (id) {
      // 수정
      let updatePayload: any = {
        name,
        image_url: imageUrl,
        link_url: linkUrl,
        link_target: linkTarget,
        start_date: startDate,
        end_date: endDate,
        updated_at: new Date().toISOString(),
      };

      let { data, error } = await supabase
        .from("article_author_banners")
        .update(updatePayload)
        .eq("id", id)
        .eq("author_id", authorId)
        .select()
        .single();

      // 만약 start_date/end_date 컬럼 미존재(PGRST204 / 42703) 시 제외하고 안전하게 재시도
      if (isColError(error)) {
        delete updatePayload.start_date;
        delete updatePayload.end_date;
        const retry = await supabase
          .from("article_author_banners")
          .update(updatePayload)
          .eq("id", id)
          .eq("author_id", authorId)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) return { success: false, error: error.message };

      // ── 배너 기간 변경 시, 해당 배너를 사용하는 모든 기사의 ad_settings도 동기화 ──
      if (id && (startDate || endDate)) {
        try {
          await supabase
            .from("article_ad_settings")
            .update({
              start_date: startDate,
              end_date: endDate,
              updated_at: new Date().toISOString(),
            })
            .eq("custom_banner_id", id)
            .eq("author_id", authorId);
        } catch (syncErr) {
          console.warn("기사 광고설정 기간 동기화 중 오류 (무시):", syncErr);
        }
      }

      return { success: true, data: normalizeAuthorBanner(data) };
    } else {
      // 신규 등록
      let insertPayload: any = {
        author_id: authorId,
        name,
        image_url: imageUrl,
        link_url: linkUrl,
        link_target: linkTarget,
        start_date: startDate,
        end_date: endDate,
        is_active: true,
      };

      let { data, error } = await supabase
        .from("article_author_banners")
        .insert(insertPayload)
        .select()
        .single();

      // 만약 start_date/end_date 컬럼 미존재(PGRST204 / 42703) 시 제외하고 안전하게 재시도
      if (isColError(error)) {
        delete insertPayload.start_date;
        delete insertPayload.end_date;
        const retry = await supabase
          .from("article_author_banners")
          .insert(insertPayload)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) return { success: false, error: error.message };
      return { success: true, data: normalizeAuthorBanner(data) };
    }
  } catch (err: any) {
    return { success: false, error: err.message || "배너 저장 중 오류가 발생했습니다." };
  }
}

/* ── 2-1. 작성자 배너 활성/비활성 토글 ── */
export async function toggleAuthorBannerActive(bannerId: string, authorId: string, currentActive: boolean): Promise<{ success: boolean; error?: string }> {
  if (!bannerId || !authorId) return { success: false, error: "잘못된 요청입니다." };
  const supabase = getAdminClient();
  try {
    const { error } = await supabase
      .from("article_author_banners")
      .update({ is_active: !currentActive, updated_at: new Date().toISOString() })
      .eq("id", bannerId)
      .eq("author_id", authorId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 3. 작성자 배너 삭제 ── */
export async function deleteAuthorBanner(bannerId: string, authorId: string): Promise<{ success: boolean; error?: string }> {
  if (!bannerId || !authorId) return { success: false, error: "잘못된 요청입니다." };
  const supabase = getAdminClient();

  try {
    const { error } = await supabase
      .from("article_author_banners")
      .delete()
      .eq("id", bannerId)
      .eq("author_id", authorId);

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "삭제 중 오류가 발생했습니다." };
  }
}

/* ── 3-1. 작성자 배너 성과 분석(통계) 조회 ── */
export async function getAuthorBannerStats(authorId: string): Promise<{
  success: boolean;
  data: AuthorBannerStat[];
  error?: string;
}> {
  if (!authorId) return { success: true, data: [] };
  const supabase = getAdminClient();

  try {
    const { data: banners, error } = await supabase
      .from("article_author_banners")
      .select("*")
      .eq("author_id", authorId)
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("getAuthorBannerStats error:", error.message);
      return { success: true, data: [] };
    }

    const stats: AuthorBannerStat[] = (banners || []).map(normalizeAuthorBanner).map((b) => {
      const clickCount = Number(b.click_count) || 0;
      const viewCount = Number(b.view_count) || 0;
      const ctr = viewCount > 0 ? ((clickCount / viewCount) * 100).toFixed(2) : "0.00";
      return {
        ...b,
        click_count: clickCount,
        view_count: viewCount,
        ctr,
      };
    });

    // 클릭수 많은 순으로 정렬
    stats.sort((a, b) => (b.click_count - a.click_count) || (b.view_count - a.view_count));

    return { success: true, data: stats };
  } catch (err: any) {
    console.warn("getAuthorBannerStats catch:", err.message);
    return { success: true, data: [] };
  }
}

/* ── 3-2. 작성자 배너 클릭 추적 ── */
export async function trackAuthorBannerClick(bannerId: string): Promise<{ success: boolean }> {
  if (!bannerId) return { success: false };
  const supabase = getAdminClient();
  try {
    const { data } = await supabase
      .from("article_author_banners")
      .select("click_count")
      .eq("id", bannerId)
      .single();

    if (data && typeof data.click_count !== "undefined") {
      await supabase
        .from("article_author_banners")
        .update({ click_count: (Number(data.click_count) || 0) + 1 })
        .eq("id", bannerId);
    }
    return { success: true };
  } catch (err) {
    return { success: false };
  }
}

/* ── 3-3. 작성자 배너 노출 추적 ── */
export async function trackAuthorBannerView(bannerId: string): Promise<{ success: boolean }> {
  if (!bannerId) return { success: false };
  const supabase = getAdminClient();
  try {
    const { data } = await supabase
      .from("article_author_banners")
      .select("view_count")
      .eq("id", bannerId)
      .single();

    if (data && typeof data.view_count !== "undefined") {
      await supabase
        .from("article_author_banners")
        .update({ view_count: (Number(data.view_count) || 0) + 1 })
        .eq("id", bannerId);
    }
    return { success: true };
  } catch (err) {
    return { success: false };
  }
}

/* ── 4. 작성자의 기사 목록 및 각 기사의 광고 설정 조회 ── */
export async function getAuthorArticlesWithAdSettings(authorId: string): Promise<{
  success: boolean;
  articles: any[];
  error?: string;
}> {
  if (!authorId) return { success: true, articles: [] };
  const supabase = getAdminClient();

  try {
    // 1) 작성자의 기사 목록 (최신순)
    const { data: articles, error: artError } = await supabase
      .from("articles")
      .select("id, title, subtitle, thumbnail_url, section1, status, published_at, created_at")
      .eq("author_id", authorId)
      .neq("status", "DELETED")
      .order("created_at", { ascending: false });

    if (artError) {
      return { success: false, articles: [], error: artError.message };
    }

    if (!articles || articles.length === 0) {
      return { success: true, articles: [] };
    }

    const articleIds = articles.map((a) => a.id);

    // 2) 기사별 광고 설정 조회
    const { data: adSettings, error: adError } = await supabase
      .from("article_ad_settings")
      .select("*, custom_banner:article_author_banners(*)")
      .in("article_id", articleIds);

    const settingsMap = new Map<string, any>();
    if (adSettings && !adError) {
      adSettings.forEach((item: any) => {
        settingsMap.set(item.article_id, item);
      });
    }

    // 3) 병합
    const merged = articles.map((art) => {
      const setting = settingsMap.get(art.id) || {
        article_id: art.id,
        author_id: authorId,
        ad_type: "DEFAULT",
        custom_banner_id: null,
        start_date: null,
        end_date: null,
        custom_banner: null,
      };
      return {
        ...art,
        ad_setting: setting,
      };
    });

    return { success: true, articles: merged };
  } catch (err: any) {
    return { success: false, articles: [], error: err.message };
  }
}

/* ── 4-1. 기사관리용: 작성자의 기사별 광고 설정 맵 및 배너 목록 조회 ── */
export async function getAuthorArticlesAdSettingsMap(authorId: string): Promise<{
  success: boolean;
  settingsMap: Record<string, { ad_type: string; custom_banner_id: string | null; banner_name: string | null }>;
  banners: AuthorBanner[];
  error?: string;
}> {
  if (!authorId) return { success: true, settingsMap: {}, banners: [] };
  const supabase = getAdminClient();
  try {
    const [adRes, banRes] = await Promise.all([
      supabase
        .from("article_ad_settings")
        .select("article_id, ad_type, custom_banner_id, custom_banner:article_author_banners(name)")
        .eq("author_id", authorId),
      supabase
        .from("article_author_banners")
        .select("*")
        .eq("author_id", authorId)
        .order("created_at", { ascending: false }),
    ]);

    const settingsMap: Record<string, { ad_type: string; custom_banner_id: string | null; banner_name: string | null }> = {};
    if (adRes.data) {
      adRes.data.forEach((item: any) => {
        const bannerName = Array.isArray(item.custom_banner)
          ? item.custom_banner[0]?.name
          : item.custom_banner?.name || null;
        settingsMap[item.article_id] = {
          ad_type: item.ad_type || "DEFAULT",
          custom_banner_id: item.custom_banner_id || null,
          banner_name: bannerName,
        };
      });
    }

    return {
      success: true,
      settingsMap,
      banners: banRes.data || [],
    };
  } catch (err: any) {
    return { success: false, settingsMap: {}, banners: [], error: err.message };
  }
}

/* ── 4-2. 최고관리자용: 기사 목록 광고 설정 맵 및 전체 배너 목록 조회 ── */
export async function getAdminArticlesAdSettingsMap(articleIds: string[]): Promise<{
  success: boolean;
  settingsMap: Record<string, { ad_type: string; custom_banner_id: string | null; banner_name: string | null }>;
  banners: AuthorBanner[];
  error?: string;
}> {
  const supabase = getAdminClient();
  try {
    const promises: Promise<any>[] = [
      supabase
        .from("article_author_banners")
        .select("*")
        .order("created_at", { ascending: false }),
    ];

    if (articleIds && articleIds.length > 0) {
      promises.push(
        supabase
          .from("article_ad_settings")
          .select("article_id, ad_type, custom_banner_id, custom_banner:article_author_banners(name)")
          .in("article_id", articleIds)
      );
    }

    const [banRes, adRes] = await Promise.all(promises);

    const settingsMap: Record<string, { ad_type: string; custom_banner_id: string | null; banner_name: string | null }> = {};
    if (adRes?.data) {
      adRes.data.forEach((item: any) => {
        const bannerName = Array.isArray(item.custom_banner)
          ? item.custom_banner[0]?.name
          : item.custom_banner?.name || null;
        settingsMap[item.article_id] = {
          ad_type: item.ad_type || "DEFAULT",
          custom_banner_id: item.custom_banner_id || null,
          banner_name: bannerName,
        };
      });
    }

    return {
      success: true,
      settingsMap,
      banners: banRes?.data || [],
    };
  } catch (err: any) {
    return { success: false, settingsMap: {}, banners: [], error: err.message };
  }
}

/* ── 5. 선택된 기사들에 광고 설정 일괄/개별 저장 ── */
export async function updateArticlesAdSettings(
  articleIds: string[],
  authorId: string,
  settings: {
    ad_type: "DEFAULT" | "BANNER" | "NONE";
    custom_banner_id?: string | null;
    start_date?: string | null;
    end_date?: string | null;
  }
): Promise<{ success: boolean; count?: number; error?: string }> {
  if (!articleIds || articleIds.length === 0 || !authorId) {
    return { success: false, error: "적용할 기사를 선택해주세요." };
  }

  // 권한이 없으면 배너로는 못 바꾼다. 기본 프로필 카드나 노출 안 함은 막지 않는다.
  if (settings.ad_type === "BANNER" && !(await canUseArticleBanner(authorId)) && !(await callerIsAdmin())) {
    return { success: false, error: NO_BANNER_PERMISSION };
  }

  const supabase = getAdminClient();

  try {
    const upsertRows = articleIds.map((artId) => ({
      article_id: artId,
      author_id: authorId,
      ad_type: settings.ad_type || "DEFAULT",
      custom_banner_id: settings.ad_type === "BANNER" ? settings.custom_banner_id || null : null,
      start_date: settings.start_date || null,
      end_date: settings.end_date || null,
      updated_at: new Date().toISOString(),
    }));

    const { error } = await supabase
      .from("article_ad_settings")
      .upsert(upsertRows, { onConflict: "article_id" });

    if (error) {
      return { success: false, error: error.message };
    }

    // ── 배너 자체 기간도 동기화 (단일 소스: 어디서 수정해도 동일 값) ──
    if (settings.ad_type === "BANNER" && settings.custom_banner_id && (settings.start_date || settings.end_date)) {
      try {
        await supabase
          .from("article_author_banners")
          .update({
            start_date: settings.start_date || null,
            end_date: settings.end_date || null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", settings.custom_banner_id)
          .eq("author_id", authorId);
      } catch (syncErr) {
        console.warn("배너 기간 동기화 중 오류 (무시):", syncErr);
      }
    }

    // 캐시 무효화
    articleIds.forEach((id) => {
      revalidatePath(`/news/${id}`);
      revalidatePath(`/m/news/${id}`);
    });

    return { success: true, count: articleIds.length };
  } catch (err: any) {
    return { success: false, error: err.message || "광고 설정 저장 중 오류가 발생했습니다." };
  }
}

/* ── 5-2. 최고관리자용: 선택된 기사들에 광고 설정 일괄/개별 저장 ── */
export async function adminUpdateArticlesAdSettings(
  articleIds: string[],
  settings: {
    ad_type: "DEFAULT" | "BANNER" | "NONE";
    custom_banner_id?: string | null;
  }
): Promise<{ success: boolean; count?: number; error?: string }> {
  if (!articleIds || articleIds.length === 0) {
    return { success: false, error: "적용할 기사를 선택해주세요." };
  }
  const supabase = getAdminClient();

  try {
    // 1) 기사들의 author_id 조회
    const { data: arts } = await supabase
      .from("articles")
      .select("id, author_id")
      .in("id", articleIds);

    const authorMap = new Map((arts || []).map((a: any) => [a.id, a.author_id]));

    const upsertRows = articleIds.map((artId) => ({
      article_id: artId,
      author_id: authorMap.get(artId) || null,
      ad_type: settings.ad_type || "DEFAULT",
      custom_banner_id: settings.ad_type === "BANNER" ? settings.custom_banner_id || null : null,
      updated_at: new Date().toISOString(),
    }));

    const { error } = await supabase
      .from("article_ad_settings")
      .upsert(upsertRows, { onConflict: "article_id" });

    if (error) {
      return { success: false, error: error.message };
    }

    // 캐시 무효화
    articleIds.forEach((id) => {
      revalidatePath(`/news/${id}`);
      revalidatePath(`/m/news/${id}`);
    });
    revalidatePath("/admin");

    return { success: true, count: articleIds.length };
  } catch (err: any) {
    return { success: false, error: err.message || "광고 설정 저장 중 오류가 발생했습니다." };
  }
}

/* ── 6. 기사 상세용 광고 데이터 (배너 또는 기본 등록자 정보) 조회 ── */
export async function getArticleAdInfo(articleId: string, authorId?: string): Promise<{
  success: boolean;
  ad_type: "DEFAULT" | "BANNER" | "NONE";
  banner: AuthorBanner | null;
  agencyInfo: any | null;
  memberInfo: any | null;
  businessProfile: any | null;
  vacancyStats: { total: number; maemae: number; jeonse: number; rent: number; short: number };
}> {
  const supabase = getAdminClient();
  const todayStr = new Date().toISOString().split("T")[0];

  const defaultStats = { total: 0, maemae: 0, jeonse: 0, rent: 0, short: 0 };

  try {
    // 1) 기사의 광고 설정 확인
    const { data: adSetting } = await supabase
      .from("article_ad_settings")
      .select("*, custom_banner:article_author_banners(*)")
      .eq("article_id", articleId)
      .maybeSingle();

    let targetAuthorId = authorId;
    if (!targetAuthorId) {
      const { data: art } = await supabase.from("articles").select("author_id").eq("id", articleId).maybeSingle();
      targetAuthorId = art?.author_id;
    }

    if (!targetAuthorId) {
      return { success: true, ad_type: "NONE", banner: null, agencyInfo: null, memberInfo: null, businessProfile: null, vacancyStats: defaultStats };
    }

    // 2) 작성자의 회원 정보 및 부동산 정보 조회
    const { data: member } = await supabase
      .from("members")
      .select("id, name, email, phone, role, plan_type, profile_image_url, sns_links, agencies(*)")
      .eq("id", targetAuthorId)
      .maybeSingle();

    // 우리 기자(공실뉴스 직원 기자 = 공실뉴스 지메일 계정 · 최고관리자) 기사엔 등록자 프로필 카드를 절대 안 붙인다
    //  (2026-11-30 사장님: "절대 우리 기자는 이렇게 프로필광고하면 안됨") — 최고관리자가 일부러 붙인 배너만 그대로
    const isStaffReporter = isAdminRole(member?.role) || /^gongsilnews(\+[^@]*)?@gmail\.com$/i.test(String(member?.email || ""));

    const agency = member?.agencies
      ? Array.isArray(member.agencies)
        ? member.agencies[0]
        : member.agencies
      : null;

    // 2-1) 비즈니스 프로필 조회 (비즈니스 회원 맞춤형 카드용)
    const { data: bProfile } = await supabase
      .from("business_profiles")
      .select("*")
      .eq("user_id", targetAuthorId)
      .maybeSingle();

    // 작성자의 공실 통계 (전체/매매/전세/월세/단기 - 삭제 매물 제외, ACTIVE 매물만 집계)
    const { data: vacancies } = await supabase
      .from("vacancies")
      .select("trade_type")
      .eq("owner_id", targetAuthorId)
      .eq("status", "ACTIVE")
      .neq("trade_type", "경매")
      .neq("trade_type", "공매");

    const stats = { ...defaultStats };
    if (vacancies) {
      vacancies.forEach((v: any) => {
        const t = v.trade_type || "";
        if (t === "매매" || t.includes("매매")) stats.maemae += 1;
        else if (t === "전세" || t.includes("전세")) stats.jeonse += 1;
        else if (t === "월세" || t.includes("월세")) stats.rent += 1;
        else if (t === "단기" || t === "단기임대" || t.includes("단기")) stats.short += 1;
      });
      // 전체는 각 거래유형의 실제 합산으로 정확히 일치시킴
      stats.total = stats.maemae + stats.jeonse + stats.rent + stats.short;
    }

    /*
     * 3) 배너형 광고 유효성 체크 (기사 설정 또는 배너 자체의 노출 기간 모두 완벽 반영)
     *
     * 요금제가 끝났거나 권한이 닫힌 작성자의 배너는 여기서 내린다. 저장된 설정은
     * 손대지 않는다 — 화면에서만 빠지므로 재결제하면 그대로 다시 걸린다.
     * 기간이 지난 배너와 똑같이 기본형(등록자 카드)으로 떨어진다.
     */
    // 최고관리자가 붙인 배너는 글쓴이 권한과 상관없이 (2026-11-11 사장님: "최고관리자는 모든 것을 조절")
    //  = 배너 주인이 최고관리자이거나, 다른 사람 배너를 이 기사에 붙인 경우(회원은 자기 배너만 붙일 수 있어 최고관리자만 가능)
    const bannerOwner = (adSetting as any)?.custom_banner?.author_id as string | undefined;
    let byAdmin = false;
    if (adSetting?.ad_type === "BANNER" && bannerOwner) {
      if (bannerOwner !== targetAuthorId) byAdmin = true;
      else {
        const { data: owner } = await supabase.from("members").select("role").eq("id", bannerOwner).maybeSingle();
        byAdmin = isAdminRole(owner?.role);
      }
    }
    const bannerAllowed = byAdmin || (await canUseArticleBanner(targetAuthorId));

    // 권한이 닫혔으면 배너 자리를 비운다. 등록자 카드로 바꿔치지 않는다 —
    // 배너를 걸어둔 자리는 그냥 사라지는 것이 맞다.
    // (기간이 지난 배너는 예전처럼 기본형으로 떨어진다. 그건 권한 문제가 아니다.)
    if (!bannerAllowed && adSetting && adSetting.ad_type === "BANNER") {
      return { success: true, ad_type: "NONE", banner: null, agencyInfo: agency, memberInfo: member, businessProfile: bProfile || null, vacancyStats: stats };
    }

    if (bannerAllowed && adSetting && adSetting.ad_type === "BANNER" && adSetting.custom_banner) {
      const b = normalizeAuthorBanner(adSetting.custom_banner);
      const effectiveStartDate = adSetting.start_date || b.start_date;
      const effectiveEndDate = adSetting.end_date || b.end_date;
      const isStarted = !effectiveStartDate || effectiveStartDate <= todayStr;
      const isNotEnded = !effectiveEndDate || effectiveEndDate >= todayStr;

      if (b.is_active && isStarted && isNotEnded) {
        return {
          success: true,
          ad_type: "BANNER",
          banner: b,
          agencyInfo: agency,
          memberInfo: member,
          businessProfile: bProfile || null,
          vacancyStats: stats,
        };
      }
    }

    if (adSetting && adSetting.ad_type === "NONE") {
      return { success: true, ad_type: "NONE", banner: null, agencyInfo: agency, memberInfo: member, businessProfile: bProfile || null, vacancyStats: stats };
    }

    if (isStaffReporter) {
      return { success: true, ad_type: "NONE", banner: null, agencyInfo: null, memberInfo: null, businessProfile: null, vacancyStats: defaultStats };
    }

    // 기간 만료 또는 기본형일 때는 기본형(등록자정보)으로 리턴!
    return {
      success: true,
      ad_type: "DEFAULT",
      banner: null,
      agencyInfo: agency,
      memberInfo: member,
      businessProfile: bProfile || null,
      vacancyStats: stats,
    };
  } catch (err: any) {
    console.warn("getArticleAdInfo catch:", err.message);
    return { success: true, ad_type: "NONE", banner: null, agencyInfo: null, memberInfo: null, businessProfile: null, vacancyStats: defaultStats };
  }
}
