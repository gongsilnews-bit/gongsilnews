"use server";
import { getTierLimits } from "@/utils/tierLimits";
import { revalidatePath } from "next/cache";
import { memberTier, LIMITS } from "@/utils/tier";
import { reviewArticleByAI, isAgentAutoMode } from "@/app/actions/agentChat";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { unstable_cache, revalidateTag } from "next/cache";
import { getEffectivePlan } from "@/utils/planCheck";
import { isAdminRole } from "@/utils/permissionCheck";
import { formatSection1, formatSection2, getSection2Aliases } from "@/utils/formatCategory";
import { createNotification } from "./notification";
import { webpForUpload } from "@/utils/serverWebp";
import { timeoutFetch } from "@/utils/supabase/timeoutFetch";

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function getArticleActor(supabase: ReturnType<typeof getAdminClient>) {
  const serverSupabase = await createServerClient();
  const {
    data: { user },
  } = await serverSupabase.auth.getUser();

  if (!user) {
    return { error: "로그인 후 기사를 작성할 수 있습니다." } as const;
  }

  const { data: member, error } = await supabase
    .from("members")
    .select("id, name, email, role, plan_type, plan_end_date, studio_end_date, max_articles_per_month, use_custom_registration_limits")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !member) {
    return { error: "로그인 계정의 회원정보를 확인할 수 없습니다." } as const;
  }

  return { user, member, isAdmin: isAdminRole(member.role) } as const;
}

/**
 * 이번 달 기사 작성 가능 여부. 요금제 이름이 아니라 회원 한도(max_articles_per_month)가 기준이다.
 * 한도는 [회원관리 → 등급별 기본 한도 설정]에서 내려오고 회원별로 덮어쓸 수 있다.
 * (예전에는 공실뉴스부동산만 통과시켜서, 표에 일반회원 3건을 적어도 쓸 수 없었다)
 * 유료 요금제가 만료된 부동산회원은 남아 있는 옛 한도 대신 무료부동산 기본 한도를 따른다.
 */
async function checkMonthlyArticleQuota(
  supabase: ReturnType<typeof getAdminClient>,
  member: { role?: string; plan_type?: string; plan_end_date?: string | null; studio_end_date?: string | null; max_articles_per_month?: number | null; use_custom_registration_limits?: boolean | null },
  authorId: string,
): Promise<{ allowed: true } | { allowed: false; error: string; quotaFull?: boolean }> {
  if (isAdminRole(member.role)) return { allowed: true };

  // 2026-11-04 사장님 등급 회의: 공실뉴스부동산(무료) 기사 작성 안 됨 · PRO 월 4건 · 비즈니스·일반회원은 회원 값
  // 회원마다 따로: [회원관리] "개별 한도 사용"을 켜면 그 회원의 max_articles_per_month
  const tier = memberTier(member);
  const custom = Boolean(member.use_custom_registration_limits);
  const L = await getTierLimits(); // 등급별 한도 화면 값 (2026-11-09)
  const maxArticles = custom ? (member.max_articles_per_month || 0)
    : tier === "free" ? L.freeArticles
    : tier === "pro" ? L.proArticles
    : tier === "biz" ? L.bizArticles
    : (member.max_articles_per_month || 0);
  if (maxArticles <= 0) {
    return { allowed: false, error: tier === "free" ? "공실뉴스부동산이 되시면 기사를 작성하실 수 있습니다." : "기사 작성 권한이 없는 회원 등급입니다. 요금제를 확인해 주세요." };
  }

  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const { count, error } = await supabase
    .from("articles")
    .select("id", { count: "exact", head: true })
    .eq("author_id", authorId)
    .gte("created_at", firstDayOfMonth)
    .eq("is_deleted", false)
    .neq("status", "DRAFT"); // 임시저장은 세지 않는다 — 한도는 공실뉴스에 올릴 때 (2026-11-05 사장님: "기사만 못쓰게 하면 되잖아")
  if (error) return { allowed: false, error: "기사 작성 한도 확인 중 오류가 발생했습니다." };
  if ((count || 0) >= maxArticles) {
    return { allowed: false, quotaFull: true, error: `이번 달 기사 등록 한도(${maxArticles}건)를 모두 사용했습니다.` };
  }
  return { allowed: true };
}

export async function checkArticleWritePermission(authorId?: string) {
  const supabase = getAdminClient();

  try {
    const actor = await getArticleActor(supabase);
    if ("error" in actor) return { allowed: false, error: actor.error };

    const targetAuthorId = actor.isAdmin && authorId ? authorId : actor.user.id;
    if (!actor.isAdmin && authorId && authorId !== actor.user.id) {
      return { allowed: false, error: "다른 회원의 기사 작성 권한은 사용할 수 없습니다." };
    }

    const { data: member, error: memberError } = await supabase
      .from("members")
      .select("role, plan_type, plan_end_date, studio_end_date, max_articles_per_month, use_custom_registration_limits")
      .eq("id", targetAuthorId)
      .single();
    if (memberError || !member) {
      return { allowed: false, error: "회원 정보를 확인할 수 없습니다." };
    }

    return await checkMonthlyArticleQuota(supabase, member, targetAuthorId);
  } catch (error: any) {
    return { allowed: false, error: error.message || "기사 작성 권한을 확인할 수 없습니다." };
  }
}

/* ── 기사 저장 (신규 + 수정 겸용) ── */
/** 임시저장(작성중) 한도 — 회원당 (2026-11-10) */
const DRAFT_LIMIT = 10;
export async function saveArticle(data: {
  /** "SNS" — [블로그·SNS로만 쓰기]로 저장한 임시저장 (SNS 글만 10건, 임시저장 10건과 따로 셈 — 2026-11-10) */
  form_type?: "SNS" | "NORMAL";
  id?: string;
  author_id?: string;
  author_name: string;
  author_email: string;
  status: string;
  section1: string;
  section2: string;
  title: string;
  subtitle: string;
  content: string;
  youtube_url: string;
  is_shorts: boolean;
  lat?: number | null;
  lng?: number | null;
  location_name?: string;
  published_at: string | null;
  keywords: string[];
  relatedIds?: string[];
  thumbnail_url?: string;
  reject_reason?: string;
  is_important?: boolean;
  is_headline?: boolean;
  skip_edit_count?: boolean;
}) {
  const supabase = getAdminClient();

  try {
    const actor = await getArticleActor(supabase);
    if ("error" in actor) return { success: false, error: actor.error };

    let articleId = data.id;
    let existingAuthorId: string | null = null;

    if (articleId) {
      const { data: existingArticle, error: existingArticleError } = await supabase
        .from("articles")
        .select("author_id")
        .eq("id", articleId)
        .maybeSingle();

      if (existingArticleError || !existingArticle) {
        return { success: false, error: "수정할 기사를 찾을 수 없습니다." };
      }

      existingAuthorId = existingArticle.author_id;
      if (!actor.isAdmin && existingAuthorId !== actor.user.id) {
        return { success: false, error: "본인이 작성한 기사만 수정할 수 있습니다." };
      }
    }

    // 일반 회원은 화면에서 어떤 값을 보내더라도 로그인한 본인 명의로 고정한다.
    // 최고관리자만 기존 기자변경 기능으로 다른 회원을 작성자로 선택할 수 있다.
    const effectiveAuthorId = actor.isAdmin
      ? data.author_id || existingAuthorId || actor.user.id
      : actor.user.id;
    const { data: authorMember, error: authorMemberError } = await supabase
      .from("members")
      .select("id, name, email, role, plan_type, plan_end_date, studio_end_date, max_articles_per_month, use_custom_registration_limits")
      .eq("id", effectiveAuthorId)
      .maybeSingle();

    if (authorMemberError || !authorMember) {
      return { success: false, error: "기사 작성자의 회원정보를 확인할 수 없습니다." };
    }

    // status 매핑 (한글 → DB 값)
    const statusMap: Record<string, string> = {
      "작성중": "DRAFT",
      "승인신청": "PENDING",
      "승인": "APPROVED",
      "광고중": "APPROVED",
      "반려": "REJECTED",
      "삭제": "DELETED",
    };

    let finalYoutubeUrl = data.youtube_url || null;
    if (!finalYoutubeUrl && data.content) {
      const ym = data.content.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
      if (ym) {
        finalYoutubeUrl = `https://www.youtube.com/watch?v=${ym[1]}`;
      }
    }

    const articleData = {
      author_id: effectiveAuthorId,
      author_name: authorMember.name || "작성자",
      author_email:
        authorMember.email ||
        (effectiveAuthorId === actor.user.id ? actor.user.email : null) ||
        "",
      status: statusMap[data.status] || data.status,
      // SNS 글만 표시 — 임시저장일 때만 SNS, 그 밖에(승인신청·다시 임시저장)는 보통 기사로
      form_type: data.form_type === "SNS" && (statusMap[data.status] || data.status) === "DRAFT" ? "SNS" : "NORMAL",
      section1: data.section1 || null,
      section2: formatSection2(data.section2) || null,
      title: data.title,
      subtitle: data.subtitle || null,
      content: data.content || null,
      youtube_url: finalYoutubeUrl,
      is_shorts: data.is_shorts,
      lat: data.lat || null,
      lng: data.lng || null,
      location_name: data.location_name || null,
      published_at: data.published_at || null,
      thumbnail_url: data.thumbnail_url || null,
    };
    if (data.reject_reason !== undefined) {
      (articleData as any).reject_reason = data.reject_reason;
    }
    if (data.is_important !== undefined) {
      (articleData as any).is_important = data.is_important;
    }
    if (data.is_headline !== undefined) {
      (articleData as any).is_headline = data.is_headline;
    }

    // 임시저장은 회원당 10건까지 (2026-11-10 사장님) — 이미 임시저장한 글을 다시 저장하는 것은 세지 않는다
    if (articleData.status === "DRAFT" && !actor.isAdmin) {
      let alreadyDraft = false;
      if (articleId) {
        const { data: prev } = await supabase.from("articles").select("status").eq("id", articleId).maybeSingle();
        alreadyDraft = prev?.status === "DRAFT";
      }
      if (!alreadyDraft) {
        // 임시저장 10건 · SNS 글만 10건은 따로 센다 (2026-11-10 사장님 확정: 월 4건 · 임시 10건 · SNS글만 10건)
        const sns = (articleData as { form_type?: string }).form_type === "SNS";
        let q = supabase.from("articles").select("id", { count: "exact", head: true }).eq("author_id", effectiveAuthorId).eq("status", "DRAFT").neq("is_deleted", true);
        q = sns ? q.eq("form_type", "SNS") : q.or("form_type.is.null,form_type.neq.SNS");
        const { count } = await q;
        if ((count || 0) >= DRAFT_LIMIT) return { success: false, error: sns
          ? `블로그·SNS 글쓰기는 ${DRAFT_LIMIT}건까지예요. 안 쓰는 글을 지운 뒤 다시 눌러 주세요.`
          : `임시저장은 ${DRAFT_LIMIT}건까지예요. 기사관리의 작성중 글 중 안 쓰는 글을 지우거나 승인신청해 주세요.` };
      }
    }

    // --- [권한/요금제 검증 (신규 작성 시에만)] ---
    //  임시저장(DRAFT)은 한도와 상관없이 — 블로그·SNS·대본 재료로 쓴다. 승인신청·발행할 때만 센다 (새 글 · 임시저장 글을 올릴 때)
    if (articleData.status !== "DRAFT" && !actor.isAdmin) {
      let wasDraft = !articleId;
      if (articleId) {
        const { data: prev } = await supabase.from("articles").select("status").eq("id", articleId).maybeSingle();
        wasDraft = prev?.status === "DRAFT";
      }
      if (wasDraft) {
        const quota = await checkMonthlyArticleQuota(supabase, authorMember, effectiveAuthorId);
        if (!quota.allowed) return { success: false, error: quota.error };
      }
    }
    // ---------------------------------------------

    if (articleId) {
      // 수정 횟수 제한 체크 (발행된 기사만 카운트, 최고관리자는 제한 없음)
      const { data: existing } = await supabase.from("articles").select("edit_count, status, author_id").eq("id", articleId).single();

      if (!actor.isAdmin && !data.skip_edit_count && existing && existing.status === "APPROVED" && (existing.edit_count || 0) >= 3) {
        return { success: false, error: "수정 가능 횟수(3회)를 초과했습니다. 배너/광고 설정만 변경 가능합니다." };
      }
      // 발행된 기사를 수정하면 edit_count 증가 (관리자도 카운트는 하되 제한만 안 걸림)
      // 단, 배너/광고 설정만 변경된 경우(skip_edit_count=true)에는 카운트하지 않음
      if (existing && existing.status === "APPROVED" && !data.skip_edit_count) {
        (articleData as any).edit_count = (existing.edit_count || 0) + 1;
      }
      // 수정일(updated_at)을 현재 시간으로 동기화
      (articleData as any).updated_at = new Date().toISOString();
      // 수정
      const { error } = await supabase
        .from("articles")
        .update(articleData)
        .eq("id", articleId);
      if (error) {
        if (error.message.includes("reject_reason")) {
           console.warn("❌ reject_reason column missing in DB. Ignoring reject_reason.");
           delete (articleData as any).reject_reason;
           const { error: fallbackError } = await supabase.from("articles").update(articleData).eq("id", articleId);
           if (fallbackError) return { success: false, error: fallbackError.message };
        } else {
           return { success: false, error: error.message };
        }
      }
    } else {
      // 신규
      const { data: inserted, error } = await supabase
        .from("articles")
        .insert(articleData)
        .select("id")
        .single();
      if (error) {
        if (error.message.includes("reject_reason")) {
           console.warn("❌ reject_reason column missing in DB. Ignoring reject_reason.");
           delete (articleData as any).reject_reason;
           const { data: fallbackInserted, error: fallbackError } = await supabase.from("articles").insert(articleData).select("id").single();
           if (fallbackError) return { success: false, error: fallbackError.message };
           articleId = fallbackInserted.id;
        } else {
           return { success: false, error: error.message };
        }
      } else {
        articleId = inserted.id;
      }
    }

    // 승인신청 상태로 저장되면 최고관리자가 처리해야 하므로 알림을 남긴다.
    // 상태 변경(adminUpdateArticleStatus)뿐 아니라 작성 화면에서 바로 승인신청으로
    // 저장하는 경로도 있어, 두 경로가 합쳐지는 이 지점에서 처리한다.
    if (articleId && articleData.status === "PENDING") {
      await createNotification({
        recipientRole: "ADMIN",
        type: "article_pending",
        title: "새 기사가 승인 대기 중입니다",
        body: `${articleData.author_name || "작성자"} · ${data.title || "(제목 없음)"}`,
        link: "/admin?menu=article",
        mobileLink: "/m/admin/article",
        sourceId: String(articleId),
        revive: true,
      });
    }

    // 발행되면 — 이 기자(사무소)·단지를 찜한 사람에게 🔔 새 기사 (2026-11-04)
    if (articleId && articleData.status === "APPROVED") await import("@/utils/starAlerts").then((m) => m.alertArticles([String(articleId)])).catch(() => {});

    // 키워드 처리: 기존 삭제 후 새로 INSERT
    if (articleId && data.keywords.length > 0) {
      await supabase
        .from("article_keywords")
        .delete()
        .eq("article_id", articleId);

      const keywordRows = data.keywords.map((kw) => ({
        article_id: articleId,
        keyword: kw,
      }));
      await supabase.from("article_keywords").insert(keywordRows);
    }

    // 관련기사 처리: 기존 삭제 후 새로 INSERT (전달되지 않으면 건드리지 않음)
    if (articleId && data.relatedIds !== undefined) {
      await supabase
        .from("article_relations")
        .delete()
        .eq("article_id", articleId);

      if (data.relatedIds.length > 0) {
        const relationRows = data.relatedIds
          .filter((rid) => rid !== articleId)
          .map((rid) => ({ article_id: articleId, related_id: rid }));
        if (relationRows.length > 0) {
          await supabase.from("article_relations").insert(relationRows);
        }
      }
    }

    // 캐시 무효화 (목록 및 상세 즉시 갱신)
    // @ts-ignore
    revalidateTag("articles");

    return { success: true, articleId };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 캐싱된 기사 목록 조회 (기본) ── */
// 표지가 비어 있고 유튜브 영상이 있으면 그 영상 사진으로 (2026-12-14: 목록에 회색 칸만 나오던 것)
function ytThumbOf(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed|shorts|live|v)\/)([\w-]{11})/) || url.match(/[?&]v=([\w-]{11})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : null;
}

export async function getArticles(filters?: {
  status?: string;
  section1?: string;
  section2?: string | string[];
  is_important?: boolean;
  is_headline?: boolean;
  hasVideo?: boolean;
  limit?: number;
  page?: number;
  keyword?: string;
  author_name?: string;
  author_id?: string;
  articleNo?: string;
  searchKeyword?: string;
  orderBy?: "published_at" | "updated_at" | "created_at";
  noCache?: boolean;
  countOnly?: boolean;
  /** 관리자 기사목록 화면 전용. 표에 실제로 그려지는 컬럼만 조회한다.
   *  article_keywords 조인과 본문 부가 필드를 제외한다.
   *  기존 호출처의 응답 형태를 바꾸지 않기 위해 명시적으로 켠 경우에만 적용된다. */
  slim?: boolean;
}) {
  const LIST_FIELDS = "id, article_no, status, section1, section2, title, subtitle, author_name, author_id, published_at, created_at, updated_at, is_deleted, thumbnail_url, view_count, views_week, views_month, lat, lng, location_name, youtube_url, is_shorts, is_important, is_headline, reject_reason, edit_count, article_keywords(keyword)";
  // 관리자 기사목록 표가 실제로 읽는 컬럼만 담은 축소 select (ArticleSection 기준)
  const SLIM_LIST_FIELDS = "id, article_no, status, section1, section2, title, author_name, author_id, published_at, created_at, updated_at, is_important, is_headline, reject_reason";

  const executeQuery = async () => {
    const supabase = getAdminClient();
    const selectFields = filters?.countOnly ? "id" : filters?.slim ? SLIM_LIST_FIELDS : LIST_FIELDS;
    let query = supabase
      .from("articles")
      .select(selectFields, { count: "exact", head: filters?.countOnly ?? false })
      .eq("is_deleted", false);

    if (filters?.orderBy === "updated_at") {
      query = query.order("updated_at", { ascending: false });
    } else if (filters?.orderBy === "created_at" || filters?.status === "PENDING" || filters?.status === "DRAFT" || filters?.status === "REJECTED") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query.order("published_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
    }

    if (filters?.status) {
      if (filters.status === "SCHEDULED") {
        query = query.eq("status", "APPROVED");
        query = query.gt("published_at", new Date().toISOString());
      } else if (filters.status === "APPROVED") {
        query = query.eq("status", "APPROVED");
        query = query.or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`);
      } else {
        query = query.eq("status", filters.status);
      }
    }
    if (filters?.section1) {
      if (filters.section1 === "공실뉴스" || filters.section1 === "공실현장") {
        query = query.in("section1", ["공실뉴스", "공실현장"]);
      } else if (filters.section1 === "부동산·경제" || filters.section1 === "정책시장") {
        query = query.in("section1", ["부동산·경제", "정책시장"]);
      } else if (filters.section1 === "AI마케팅" || filters.section1 === "AI중개실무") {
        query = query.in("section1", ["AI마케팅", "AI중개실무"]);
      } else if (filters.section1 === "라이프·오피니언" || filters.section1 === "기타") {
        query = query.in("section1", ["라이프·오피니언", "기타"]);
      } else {
        query = query.eq("section1", filters.section1);
      }
    }
    if (filters?.section2) {
      if (Array.isArray(filters.section2)) {
        query = query.in("section2", [...new Set(filters.section2.flatMap(getSection2Aliases))]);
      } else {
        const section2Aliases = getSection2Aliases(filters.section2);
        query = section2Aliases.length > 1
          ? query.in("section2", section2Aliases)
          : query.eq("section2", section2Aliases[0]);
      }
    }
    if (filters?.is_important !== undefined) query = filters.is_important ? query.eq("is_important", true) : query.or("is_important.is.null,is_important.eq.false");
    if (filters?.is_headline !== undefined) query = filters.is_headline ? query.eq("is_headline", true) : query.or("is_headline.is.null,is_headline.eq.false");
    if (filters?.hasVideo) query = query.not("youtube_url", "is", null).neq("youtube_url", "");
    if (filters?.author_name) query = query.eq("author_name", filters.author_name);
    if (filters?.author_id) query = query.eq("author_id", filters.author_id);
    
    if (filters?.articleNo) {
      query = query.eq("article_no", parseInt(filters.articleNo, 10));
    }
    if (filters?.searchKeyword) {
      const raw = filters.searchKeyword.trim();
      const p = `%${raw}%`;
      const conds = [`title.ilike.${p}`, `author_name.ilike.${p}`];
      // 숫자만 입력한 경우 기사번호도 함께 매칭한다 (int 범위를 넘는 값은 제외)
      if (/^\d{1,9}$/.test(raw)) conds.push(`article_no.eq.${raw}`);
      query = query.or(conds.join(","));
    }

    if (filters?.keyword) {
      // 키워드로 검색된 article_id 목록 추출
      const { data: kwData, error: kwError } = await supabase
        .from("article_keywords")
        .select("article_id")
        .eq("keyword", filters.keyword);
        
      if (!kwError && kwData && kwData.length > 0) {
        query = query.in("id", kwData.map((k: any) => k.article_id));
      } else {
        // 일치하는 키워드가 없는 경우 빈 배열 즉시 리턴
        return { success: true, data: [], count: 0 };
      }
    }

    if (filters?.page && filters?.limit) {
      const from = (filters.page - 1) * filters.limit;
      const to = from + filters.limit - 1;
      query = query.range(from, to);
    } else if (filters?.limit) {
      query = query.limit(filters.limit);
    }

    const { data, error, count } = await query;
    if (error) return { success: false, error: error.message };
    const normalizedData = (data || []).map((a: any) => ({
      ...a,
      section1: formatSection1(a.section1),
      section2: formatSection2(a.section2),
      thumbnail_url: a.thumbnail_url || ytThumbOf(a.youtube_url),
    }));
    return { success: true, data: normalizedData, count: count || 0 };
  };

  if (filters?.noCache) {
    return await executeQuery();
  }

  const cacheKey = JSON.stringify(filters || {});
  const fetcher = unstable_cache(
    executeQuery,
    ["articles-list", cacheKey],
    { tags: ["articles"], revalidate: 60 }
  );

  return await fetcher();
}

// Fetch every explicitly important article, independently of regular-list pagination.
export async function getImportantArticles(filters: { section1?: string; section2?: string; author_name?: string; keyword?: string } = {}) {
  const fetcher = unstable_cache(async () => {
    const articles: any[] = [];
    const pageSize = 500;
    for (let page = 1; ; page++) {
      const result = await getArticles({ ...filters, status: "APPROVED", is_important: true, page, limit: pageSize, noCache: true });
      if (!result.success) return result;
      articles.push(...(result.data || []));
      if (!result.data?.length || articles.length >= (result.count || 0)) break;
    }
    return { success: true, data: articles, count: articles.length };
  }, ["important-articles", JSON.stringify(filters)], { tags: ["articles"], revalidate: 60 });
  return fetcher();
}

/* ── 제목/본문 텍스트 검색 ── */
export async function searchArticles(query: string) {
  const supabase = getAdminClient();
  try {
    const searchPattern = `%${query}%`;
    const { data, error } = await supabase
      .from("articles")
      .select("id, article_no, status, section1, section2, title, subtitle, content, author_name, author_id, published_at, created_at, updated_at, is_deleted, thumbnail_url, view_count, lat, lng, location_name, youtube_url, is_shorts, is_important, is_headline, article_keywords(keyword)")
      .eq("is_deleted", false)
      .eq("status", "APPROVED")
      .or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`)
      .or(`title.ilike.${searchPattern},subtitle.ilike.${searchPattern},content.ilike.${searchPattern}`)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) return { success: false, error: error.message };
    const normalizedData = (data || []).map((a: any) => ({
      ...a,
      section1: formatSection1(a.section1),
      section2: formatSection2(a.section2),
    }));
    return { success: true, data: normalizedData };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 기사 탭별 건수 초고속 조회 (HEAD 쿼리로 본문 데이터 전송 없이 카운트만 고속 조회) ── */
export async function getArticleTabCounts(filters: { status?: string; section1?: string; section2?: string; articleNo?: string; searchKeyword?: string; author_id?: string } = {}) {
  try {
    const pendingCounts = new Map<string, ReturnType<typeof getArticles>>();
    const count = (extra: Record<string, unknown> = {}) => {
      const params = { ...filters, status: undefined, ...extra, countOnly: true, noCache: true };
      const key = JSON.stringify(params);
      if (!pendingCounts.has(key)) pendingCounts.set(key, getArticles(params));
      return pendingCounts.get(key)!;
    };
    const [all, pending, approved, scheduled, draft, rejected, headline, important, regular, typeAll] = await Promise.all([
      count(), count({ status: "PENDING" }), count({ status: "APPROVED" }),
      count({ status: "SCHEDULED" }), count({ status: "DRAFT" }), count({ status: "REJECTED" }),
      count({ status: filters.status, is_headline: true }),
      count({ status: filters.status, is_important: true }),
      count({ status: filters.status, is_headline: false, is_important: false }),
      count({ status: filters.status }),
    ]);
    const failed = [all, pending, approved, scheduled, draft, rejected, headline, important, regular, typeAll].find(result => !result.success);
    if (failed) return { success: false, error: failed.error };


    return {
      success: true,
      data: {
        typeAll: typeAll.count || 0,
        전체: all.count || 0,
        승인대기: pending.count || 0,
        발행됨: approved.count || 0,
        예약됨: scheduled.count || 0,
        작성중: draft.count || 0,
        반려: rejected.count || 0,
        헤드라인: headline.count || 0,
        중요: important.count || 0,
        일반기사: regular.count || 0,
      }
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 회원 본인 기사만 조회 (author_id 필터링, 대용량 content 필드 제외로 초고속 조회) ── */
export async function getMyArticles(authorId: string) {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase
      .from("articles")
      .select("id, article_no, status, section1, section2, title, subtitle, author_name, author_id, published_at, created_at, updated_at, is_deleted, thumbnail_url, view_count, lat, lng, location_name, youtube_url, is_shorts, is_important, is_headline, reject_reason, edit_count")
      .eq("is_deleted", false)
      .eq("author_id", authorId)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) return { success: false, error: error.message };
    const normalizedData = (data || []).map((a: any) => ({
      ...a,
      section1: formatSection1(a.section1),
      section2: formatSection2(a.section2),
    }));
    return { success: true, data: normalizedData };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 기사 상세 조회 (캐싱 적용) ── */
const getArticleDetailCached = unstable_cache(
  async (articleIdentifier: string) => {
    const supabase = getAdminClient();
    let query = supabase
      .from("articles")
      .select("*, article_keywords(keyword), article_media(*)");
      
    // 숫자로만 구성된 경우 article_no 로 조회, 아니면 id(UUID) 로 조회
    if (/^[0-9]+$/.test(articleIdentifier)) {
      query = query.eq("article_no", parseInt(articleIdentifier, 10));
    } else {
      query = query.eq("id", articleIdentifier);
    }
    
    const { data, error } = await query.single();
    if (error) return { success: false, error: error.message };
    const relatedArticles = data ? await fetchRelatedArticlesFor(supabase, data.id) : [];
    return {
      success: true,
      data: data ? { ...data, section1: formatSection1(data.section1), section2: formatSection2(data.section2), related_articles: relatedArticles } : null
    };
  },
  ["article-detail"],
  { tags: ["articles"], revalidate: 3600 }
);

export async function getArticleDetail(articleId: string, noCache: boolean = false) {
  if (noCache) {
    const supabase = getAdminClient();
    let query = supabase
      .from("articles")
      .select("*, article_keywords(keyword), article_media(*)");
      
    if (/^[0-9]+$/.test(articleId)) {
      query = query.eq("article_no", parseInt(articleId, 10));
    } else {
      query = query.eq("id", articleId);
    }
    
    const { data, error } = await query.single();
    if (error) return { success: false, error: error.message };
    const relatedArticles = data ? await fetchRelatedArticlesFor(supabase, data.id) : [];
    return {
      success: true,
      data: data ? { ...data, section1: formatSection1(data.section1), section2: formatSection2(data.section2), related_articles: relatedArticles } : null
    };
  }
  return await getArticleDetailCached(articleId);
}

/* ── 관련기사 목록 조회 (article_relations → articles 2단계 조회) ── */
async function fetchRelatedArticlesFor(supabase: ReturnType<typeof getAdminClient>, articleId: string) {
  const { data: relRows } = await supabase.from("article_relations").select("related_id").eq("article_id", articleId);
  if (!relRows || relRows.length === 0) return [];
  const relatedIds = relRows.map((r: any) => r.related_id);
  const { data: relArticles } = await supabase
    .from("articles")
    .select("id, title, section1, published_at, thumbnail_url")
    .in("id", relatedIds)
    .eq("is_deleted", false);
  return relArticles || [];
}

/* ── 기사 미디어 업로드 ── */
export async function uploadArticleMedia(formData: FormData) {
  const file = formData.get("file") as File;
  const articleId = formData.get("article_id") as string;
  const mediaType = formData.get("media_type") as string;
  const caption = formData.get("caption") as string;
  const sortOrder = parseInt(formData.get("sort_order") as string) || 0;

  if (!file || !articleId) {
    return { success: false, error: "파일 또는 기사ID가 누락되었습니다." };
  }

  const supabase = getAdminClient();

  try {
    const ext = file.name.split(".").pop() || "webp";
    let path = `articles/${articleId}/${Date.now()}.${ext}`;

    const __up = await webpForUpload(file, path); path = __up.path; // 사진은 무조건 WebP (2026-11-10)
    const { error: uploadError } = await supabase.storage
      .from("article-media")
      .upload(path, __up.body, { upsert: true, contentType: __up.contentType });
    if (uploadError) return { success: false, error: uploadError.message };

    const { data: urlData } = supabase.storage
      .from("article-media")
      .getPublicUrl(path);

    const { error: dbError } = await supabase.from("article_media").insert({
      article_id: articleId,
      media_type: mediaType || "PHOTO",
      url: urlData.publicUrl,
      filename: file.name,
      caption: caption || null,
      sort_order: sortOrder,
      file_size: file.size,
    });
    if (dbError) return { success: false, error: dbError.message };

    return { success: true, url: urlData.publicUrl };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 기사 삭제 (소프트) ── */
export async function deleteArticle(articleId: string) {
  const supabase = getAdminClient();
  try {
    const { error } = await supabase
      .from("articles")
      .update({ is_deleted: true })
      .eq("id", articleId);
    if (error) return { success: false, error: error.message };
    
    // @ts-ignore
    revalidateTag("articles");
    revalidatePath("/");
    revalidatePath("/m");
    
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 포토DB 목록 조회 (최근 업로드된 사진들) ── */
export async function getPhotoLibrary(filters?: {
  search?: string;
  isFavorite?: boolean;
  limit?: number;
  authorId?: string | null;
}) {
  const supabase = getAdminClient();

  const buildQuery = (excludeHidden: boolean) => {
    let query = supabase
      .from("article_media")
      .select(`id, url, filename, caption, is_favorite, created_at, file_size${filters?.authorId ? ', articles!inner(author_id)' : ''}`)
      .eq("media_type", "PHOTO")
      .order("created_at", { ascending: false });

    // 포토DB에서 삭제(숨김)한 사진 제외
    if (excludeHidden) {
      query = query.eq("hidden_from_library", false);
    }
    if (filters?.authorId) {
      query = query.eq('articles.author_id', filters.authorId);
    }
    if (filters?.isFavorite) {
      query = query.eq("is_favorite", true);
    }
    if (filters?.search) {
      // filename or caption 검색
      query = query.or(`filename.ilike.%${filters.search}%,caption.ilike.%${filters.search}%`);
    }
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }
    return query;
  };

  try {
    let { data, error } = await buildQuery(true);
    // hidden_from_library 컬럼 마이그레이션 적용 전이면 숨김 필터 없이 조회해 포토DB가 멈추지 않게 한다.
    if (error && error.message?.includes("hidden_from_library")) {
      ({ data, error } = await buildQuery(false));
    }
    if (error) return { success: false, error: error.message };

    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 포토DB에서 삭제 (보관함 목록에서만 숨김, 사진 파일·기사 첨부는 그대로 유지) ── */
export async function hidePhotoFromLibrary(mediaId: string) {
  const supabase = getAdminClient();

  try {
    const { error } = await supabase
      .from("article_media")
      .update({ hidden_from_library: true })
      .eq("id", mediaId);

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 포토DB 즐겨찾기 토글 ── */
export async function togglePhotoFavorite(mediaId: string, isFavorite: boolean) {
  const supabase = getAdminClient();

  try {
    const { error } = await supabase
      .from("article_media")
      .update({ is_favorite: isFavorite })
      .eq("id", mediaId);
      
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function updateArticleMediaCaption(mediaId: string, caption: string) {
  const supabase = getAdminClient();
  try {
    const { error } = await supabase
      .from("article_media")
      .update({ caption: caption || null })
      .eq("id", mediaId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 모자이크로 교체된 원본 사진 정리 ──
 * 기사 저장이 끝난 뒤 호출한다. 다른(삭제되지 않은) 기사 본문·대표사진에서 아직 쓰는 사진은 지우지 않고,
 * 그 외에는 사진 보관함 기록(article_media)과 스토리지 원본 파일을 삭제한다. */
const PURGEABLE_PHOTO_BUCKETS = ["article-media", "news-images"];

export async function purgeReplacedArticlePhotos(articleId: string, urls: string[]) {
  const supabase = getAdminClient();
  try {
    const actor = await getArticleActor(supabase);
    if ("error" in actor) return { success: false, error: actor.error };

    const { data: article } = await supabase.from("articles").select("author_id").eq("id", articleId).maybeSingle();
    if (!article) return { success: false, error: "기사를 찾을 수 없습니다." };
    if (!actor.isAdmin && article.author_id !== actor.user.id) {
      return { success: false, error: "이 기사의 사진을 정리할 권한이 없습니다." };
    }

    const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;
    const targets = Array.from(new Set(urls.filter(u => typeof u === "string" && /^https?:\/\//.test(u)))).slice(0, 50);
    const deleted: string[] = [];
    const keptShared: string[] = [];

    for (const url of targets) {
      // 이 기사를 포함해 아직 이 사진을 쓰는 기사가 있으면 원본을 남긴다.
      // 쿼리스트링을 떼고(&amp; 표기 차이 방지) 인코딩 전후 주소를 모두 검사해 애매하면 남기는 쪽으로 판단한다.
      const base = url.split("?")[0];
      let decodedBase = base;
      try { decodedBase = decodeURI(base); } catch {}
      const quote = (v: string) => `"${v.replace(/["\\]/g, m => `\\${m}`)}"`;
      const filters = Array.from(new Set([base, decodedBase]))
        .flatMap(v => [`content.ilike.${quote(`%${v}%`)}`, `thumbnail_url.ilike.${quote(`${v}%`)}`])
        .join(",");
      const { count, error: usageError } = await supabase
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("is_deleted", false)
        .or(filters);
      if (usageError || (count || 0) > 0) {
        keptShared.push(url);
        continue;
      }

      await supabase.from("article_media").delete().eq("url", url);

      if (url.startsWith(storagePrefix)) {
        const [bucket, ...pathParts] = decodeURIComponent(url.slice(storagePrefix.length).split("?")[0]).split("/");
        if (PURGEABLE_PHOTO_BUCKETS.includes(bucket) && pathParts.length > 0) {
          await supabase.storage.from(bucket).remove([pathParts.join("/")]);
        }
      }
      deleted.push(url);
    }

    return { success: true, deleted: deleted.length, keptShared: keptShared.length };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 관리자 기사 일괄 상태 수정 ── */
/** 승인신청된 기사를 최고관리자 알림으로 남긴다 (본래 작업을 막지 않도록 조용히 처리) */
async function notifyArticlesPending(articleIds: string[]) {
  try {
    if (!articleIds?.length) return;
    const supabase = getAdminClient();
    const { data } = await supabase
      .from("articles")
      .select("id, title, author_name")
      .in("id", articleIds);

    for (const a of data || []) {
      await createNotification({
        recipientRole: "ADMIN",
        type: "article_pending",
        title: "새 기사가 승인 대기 중입니다",
        body: `${a.author_name || "작성자"} · ${a.title || "(제목 없음)"}`,
        link: "/admin?menu=article",
        mobileLink: "/m/admin/article",
        sourceId: String(a.id),
        revive: true,
      });
    }
  } catch (err) {
    console.warn("[notifyArticlesPending]", err instanceof Error ? err.message : err);
  }
}

export async function adminUpdateArticleStatus(articleIds: string[], status: 'APPROVED' | 'REJECTED' | 'DRAFT' | 'PENDING', reject_reason?: string) {
  // 승인신청(PENDING)은 최고관리자가 처리해야 하는 일이라 알림을 남긴다
  if (status === 'PENDING') {
    void notifyArticlesPending(articleIds);
  }
  const supabase = getAdminClient();

  try {
    const updateData: any = { status };
    if (reject_reason) {
      updateData.reject_reason = reject_reason;
    }
    // 승인(APPROVED) 처리할 때 발행일(published_at)을 승인 시점(현재시간)으로 동기화
    if (status === 'APPROVED') {
      updateData.published_at = new Date().toISOString();
    }
    // 상태 변경도 변경사항이므로 수정일(updated_at)을 현재 시간으로 동기화
    updateData.updated_at = new Date().toISOString();

    const { error } = await supabase
      .from("articles")
      .update(updateData)
      .in("id", articleIds);
    // 승인되면 — 찜한 사람에게 🔔 새 기사 (2026-11-04)
    if (!error && status === "APPROVED") await import("@/utils/starAlerts").then((m) => m.alertArticles(articleIds.map(String))).catch(() => {});
      
    if (error) {
      if (error.message.includes("reject_reason")) {
        console.warn("❌ reject_reason column missing in DB. Ignoring reject_reason.");
        const fallbackUpdateData = { ...updateData };
        delete fallbackUpdateData.reject_reason;
        const { error: fallbackError } = await supabase.from("articles").update(fallbackUpdateData).in("id", articleIds);
        if (fallbackError) return { success: false, error: fallbackError.message };
        
        // @ts-ignore
        revalidateTag("articles");
        revalidatePath("/");
        revalidatePath("/m");
        return { success: true };
      }
      return { success: false, error: error.message };
    }
    // @ts-ignore
    revalidateTag("articles");
    revalidatePath("/");
    revalidatePath("/m");

    // 반려(REJECTED)와 동시에 반려 사유가 있으면 기사작성 + 사진 에이전트가 즉시 재작성하여 자동 재발행
    if (status === 'REJECTED' && reject_reason && reject_reason.trim()) {
      for (const id of articleIds) {
        adminReviseArticleWithFeedback(id, reject_reason).catch(e => console.error("Auto revise on reject error:", e));
      }
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 최고관리자 반려 사유를 반영한 AI 기사 자동 재작성 및 즉시 재발행 ── */
export async function adminReviseArticleWithFeedback(articleId: string, feedback: string) {
  const supabase = getAdminClient();

  try {
    const { data: article, error: fetchErr } = await supabase
      .from("articles")
      .select("*")
      .eq("id", articleId)
      .single();

    if (fetchErr || !article) {
      return { success: false, error: "기사를 찾을 수 없습니다." };
    }

    const articleSection2 = formatSection2(article.section2);

    const { generateWithGemini } = await import("@/lib/agents/core");

    const isNarrationFeedback = /나레이션|대본|자막뉴스|존댓말|소제목\s*빼/i.test(feedback);

    const styleInstruction = isNarrationFeedback
      ? `3. **방송 자막·나레이션 대본형 포맷 필수 적용 (최고관리자 지시사항)**:
   - 문체: 정중하고 귀에 쏙쏙 박히는 방송 앵커/기자 표준 존댓말 대본체 (~했습니다, ~인 겁니다, ~있습니다, ~조언했습니다).
   - ★ [절대 금지 1] '■ 소제목'을 절대 넣지 마라! (소제목 일체 배제)
   - ★ [절대 금지 2] '[왜 올랐나]', '[주의사항]' 등 미니 라벨도 절대 넣지 마라!
   - ★ [문단 나열] 오직 1~2문장 단위로 짧고 호흡감 있게 끊어서 <p> 태그로 나열하라.
   - ★ 하단 [■ 공실뉴스 시장전망 & 체크포인트] 박스는 일체 넣지 말고, 마지막 문단에서 전문가 제언과 향후 전망으로 자연스럽게 마무리하라.`
      : `3. **공실뉴스 시그니처 포맷 유지**:
   - 3줄 핵심 요약 부제목 (각 줄은 줄바꿈 \\n으로 구분)
   - 본문 내 3개의 맞춤형 소제목 (<b>■ [소제목]</b><br> - 숫자 1, 2, 3 제외!)
   - 본문 최하단에 [■ 공실뉴스 시장전망 & 체크포인트] 심층 분석 박스 포함`;

    const sampleContent = isNarrationFeedback
      ? `"<p>사건 핵심 브리핑 1~2문장...</p><p>원인 및 배경 분석 1~2문장...</p><p>현상 확장 및 유사 사례 1~2문장...</p><p>전문가 조언 및 당부 1~2문장...</p>"`
      : `"<p>수정된 기사 본문 문단들...</p><p><b>■ 맞춤 소제목 1</b><br>문단 내용...</p><p><b>■ 맞춤 소제목 2</b><br>문단 내용...</p><p><b>■ 맞춤 소제목 3</b><br>문단 내용...</p><div style=\\"margin-top:28px;padding:20px;background:#f8fafc;border-left:4px solid #3b82f6;border-radius:8px;\\"><h4 style=\\"margin:0 0 10px 0;font-size:15px;color:#1e293b;font-weight:800;\\">■ 공실뉴스 시장전망 & 체크포인트</h4><p style=\\"margin:0;font-size:13.5px;line-height:1.7;color:#475569;\\">수정된 시장 전망 및 전문가 체크포인트 분석 내용...</p></div>"`;

    const prompt = `너는 대한민국 1등 경제·부동산 종합 언론사 '공실뉴스'의 [수석 편집국장 AI]야.
방금 작성된 기사에 대해 최고관리자(발행인)로부터 다음과 같은 [반려 사유 및 수정 지시사항]이 접수되었다.

[기존 기사 정보]
- 카테고리: [${articleSection2 || article.section1 || '부동산·경제'}]
- 기존 제목: "${article.title}"
- 기존 부제목: "${article.subtitle || ''}"
- 기존 본문:
${article.content}

[최고관리자 반려 사유 및 필수 보완 지시사항]
"${feedback}"

[재작성 및 수정 지침 - ★필수 준수★]
1. **최고관리자의 지적 및 요구사항을 100% 철저하게 반영**하여 기사를 전문적이고 완성도 높게 재구성하라.
2. 기존 기사의 팩트와 구조를 살리면서, 지적된 미흡한 부분(예: 구체적 통계 수치 보강, 법적/세무 쟁점 상세화, 시장 영향 분석 심화 등)을 완벽히 보완하라.
${styleInstruction}
4. 타 언론사 명칭 및 외부 링크는 일체 기재하지 않는다.

출력 포맷: 반드시 아래 JSON 형식으로만 순수 JSON을 출력하라:
\\\`\\\`\\\`json
{
  "title": "수정 및 고도화된 메인 헤드라인",
  "subtitle": "수정된 3줄 부제목 1행\\n수정된 3줄 부제목 2행\\n수정된 3줄 부제목 3행",
  "content": ${sampleContent}
}
\\\`\\\`\\\``;

    const res = await generateWithGemini(prompt, { temperature: 0.3 });
    const text = res.text;

    let parsed: any = null;
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.warn("JSON parse failed, fallback to raw text", e);
    }

    const newTitle = parsed?.title || article.title;
    const newSubtitle = parsed?.subtitle || article.subtitle;
    const newContent = parsed?.content || text;

    // 2. 기사 동영상/사진 에이전트 가동 (반려 사유에 사진/이미지 요청사항이 있으면 나노바나나 AI 실사 즉시 생성 및 교체)
    let newThumbnailUrl = article.thumbnail_url;
    let newMediaType = article.media_type;
    let newYoutubeUrl = article.youtube_url;

    try {
      const { PhotoCurationAgent } = await import("@/lib/agents/PhotoCurationAgent");
      const media = await PhotoCurationAgent.resolvePhoto({
        category: articleSection2 || article.section1 || "부동산·경제",
        articleTitle: newTitle,
        articleSubtitle: newSubtitle,
        articleContent: newContent,
        sourceUrl: article.source_url || article.sourceUrl,
        mediaType: article.media_type,
        userFeedback: feedback,
        userEmail: article.author_email || "gongsilnews@gmail.com",
      });

      if (media?.thumbnailUrl) {
        newThumbnailUrl = media.thumbnailUrl;
        newMediaType = media.mediaType || "image";
        if (media.youtubeUrl) newYoutubeUrl = media.youtubeUrl;
      }
    } catch (mediaErr) {
      console.warn("Photo revision failed, keeping existing photo:", mediaErr);
    }

    // Supabase DB 업데이트: 수정된 기사 + 새 사진 반영 및 상태를 'APPROVED'(정식 발행)으로 즉시 재발행
    const nowIso = new Date().toISOString();
    let finalContent = newContent;
    if (!newYoutubeUrl && newContent) {
      const ym = newContent.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
      if (ym) newYoutubeUrl = `https://www.youtube.com/watch?v=${ym[1]}`;
    }
    if (newThumbnailUrl && !newYoutubeUrl && !finalContent.includes(newThumbnailUrl)) {
      finalContent = `<div style="text-align: center;"><img src="${newThumbnailUrl}" style="max-width: 100%; height: auto; border-radius: 8px;" /></div><br/>${finalContent}`;
    }
    const { error: updateErr } = await supabase
      .from("articles")
      .update({
        title: newTitle,
        subtitle: newSubtitle,
        content: finalContent,
        thumbnail_url: newThumbnailUrl,
        youtube_url: newYoutubeUrl || null,
        status: "APPROVED", // 수정 완료 후 즉시 정식 발행!
        published_at: nowIso,
        reject_reason: null,
        updated_at: nowIso,
      })
      .eq("id", articleId);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    // 수동 작성과 동일하게 article_media도 최신 사진으로 교체해 수정화면 "사진 첨부" 목록에 나타나도록 함
    if (newThumbnailUrl && !newYoutubeUrl) {
      await supabase.from("article_media").delete().eq("article_id", articleId).eq("media_type", "PHOTO");
      await supabase.from("article_media").insert({
        article_id: articleId,
        media_type: "PHOTO",
        url: newThumbnailUrl,
        sort_order: 0,
      });
    }

    // AI 로깅 (agent_chats)
    const tokens = res.usage?.totalTokens || 0;
    const costKrw = Math.round((tokens * 0.00000045) * 1380 * 100) / 100;
    await supabase.from("agent_chats").insert({
      channel_id: "article",
      role: "agent",
      content: `[gongsilnews@gmail.com] [반려 사유 반영 AI 기사 재작성 및 재발행] "${newTitle}" (피드백: ${feedback.slice(0, 40)}) - gemini-3.6-flash`,
      input_tokens: res.usage?.inputTokens || 0,
      output_tokens: res.usage?.outputTokens || 0,
      total_tokens: tokens,
      cost_krw: costKrw,
    });

    // @ts-ignore
    revalidateTag("articles");
    revalidatePath("/");
    revalidatePath("/m");

    return {
      success: true,
      revisedTitle: newTitle,
      revisedSubtitle: newSubtitle,
      revisedContent: newContent,
      message: "반려 사유를 반영하여 기사 및 사진이 성공적으로 재작성되었으며, 메인 뉴스에 즉시 재발행되었습니다."
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 관리자 기사 노출 유형(광고) 일괄 수정 ── */
export async function adminUpdateArticleFlags(articleId: string, isImportant: boolean, isHeadline: boolean) {
  const supabase = getAdminClient();
  try {
    const { error } = await supabase
      .from("articles")
      .update({ 
        is_important: isImportant, 
        is_headline: isHeadline,
        updated_at: new Date().toISOString()
      })
      .eq("id", articleId);
      
    if (error) return { success: false, error: error.message };
    
    // @ts-ignore
    revalidateTag("articles");
    revalidatePath("/");
    revalidatePath("/m");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 기사 조회수 1 증가 (누적 + 주간 views_week + 월간 views_month 동시 반영) ── */
export async function incrementArticleView(articleId: string) {
  const supabase = getAdminClient();
  try {
    let fetchRes = await supabase
      .from("articles")
      .select("view_count, views_week, views_month")
      .eq("id", articleId)
      .single();

    if (fetchRes.error) {
      // 컬럼이 아직 없을 때를 위한 안전망
      fetchRes = await supabase
        .from("articles")
        .select("view_count")
        .eq("id", articleId)
        .single();
    }

    const article = fetchRes.data;
    if (!article) return { success: false, error: fetchRes.error?.message };

    const newViewCount = (article.view_count || 0) + 1;
    const newViewsWeek = ((article as any).views_week || 0) + 1;
    const newViewsMonth = ((article as any).views_month || 0) + 1;

    const updateRes = await supabase
      .from("articles")
      .update({
        view_count: newViewCount,
        views_week: newViewsWeek,
        views_month: newViewsMonth,
      })
      .eq("id", articleId);

    if (updateRes.error) {
      // 컬럼 추가 전 호환성을 위해 기존 view_count 단독 업데이트
      await supabase
        .from("articles")
        .update({ view_count: newViewCount })
        .eq("id", articleId);
    }

    return { 
      success: true, 
      view_count: newViewCount, 
      views_week: newViewsWeek, 
      views_month: newViewsMonth 
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function getAuthorProfileByName(name: string) {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase.from('members').select('*').eq('name', name).limit(1).maybeSingle();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function getAuthorProfileById(id: string) {
  const supabase = getAdminClient();
  try {
    const { data, error } = await supabase.from('members').select('*').eq('id', id).limit(1).maybeSingle();
    if (error) return { success: false, error: error.message };
    
    // business_profiles에서 업종 정보 가져옴
    if (data) {
      const { data: bizProfile } = await supabase.from('business_profiles').select('business_type, company_name, address, contact_number, biz_num, description').eq('user_id', id).maybeSingle();
      if (bizProfile) {
        data.business_type = bizProfile.business_type || data.business_type;
        data.company_name = bizProfile.company_name || data.company_name;
        data.business_address = bizProfile.address;
        data.business_contact = bizProfile.contact_number;
        data.business_biz_num = bizProfile.biz_num;
        data.business_description = bizProfile.description;
      }
    }
    
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/* ── 틱톡 영상 표지 사진 → 기사 대표 사진 (2026-12-13)
   틱톡은 유튜브처럼 정해진 썸네일 주소가 없어, 영상 쪽 표지(cover)를 받아 우리 저장소에 넣는다.
   인스타 릴스는 서버에서 표지를 받을 길이 없어 null (편집자가 사진 칸에 대표 사진을 넣음) */
export async function saveVideoCover(articleId: string, videoUrl: string): Promise<string | null> {
  try {
    const id = videoUrl.match(/tiktok\.com\/(?:@[\w.-]+\/video\/|embed\/v2\/|player\/v1\/|v\/)(\d{8,})/i)?.[1];
    if (!articleId || !id) return null;
    const page = await fetch(`https://www.tiktok.com/@_/video/${id}`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" },
      cache: "no-store",
    });
    const html = await page.text();
    const raw = html.match(/"cover":"([^"]+)"/)?.[1] || html.match(/property="og:image" content="([^"]+)"/)?.[1];
    if (!raw) return null;
    const coverUrl = JSON.parse(`"${raw}"`) as string; // 주소 속 / 같은 글자 풀기
    const img = await fetch(coverUrl, { cache: "no-store" });
    if (!img.ok) return null;
    // 첫 화면 사진은 WebP 압축 (틱톡 표지가 원래 WebP 여도 jpeg 로 표시해 두면 webpForUpload 가 늘 sharp 로 줄여 바꿈)
    const blob = new Blob([await img.arrayBuffer()], { type: "image/jpeg" });
    let path = `articles/${articleId}/video-cover-${Date.now()}.jpg`;
    const supabase = getAdminClient();
    const up = await webpForUpload(blob, path, { maxWidth: 960 }); path = up.path;
    if (up.contentType !== "image/webp") return null; // WebP 로 못 바꾸면 넣지 않음
    const { error } = await supabase.storage.from("article-media").upload(path, up.body, { upsert: true, contentType: up.contentType });
    if (error) return null;
    return supabase.storage.from("article-media").getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}
