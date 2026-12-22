import { notFound } from "next/navigation";
import { getArticleDetail, getArticles } from "@/app/actions/article";
import { createClient } from "@supabase/supabase-js";
import NewsReadContent from "@/components/NewsReadContent";
import { getHomepageBase } from "@/app/actions/homepage";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const revalidate = 0;

import MobileArticleTopBar from "@/app/m/_components/header/MobileArticleTopBar";
import { isPermissionAlive } from "@/utils/planCheck";

export default async function MobileNewsReadPage({
  params,
  searchParams,
}: {
  params?: Promise<{ article_id: string }> | { article_id: string };
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }> | { [key: string]: string | string[] | undefined };
}) {
  const resolvedParams = params ? await params : null;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  // 앱 기사 화면 아래쪽 (?part=footer, 2026-11-16) — 앱이 제목·본문을 그리고 태그·기자·광고·추천·댓글·많이 본 뉴스만 이 화면을 붙인다
  const footerOnly = resolvedSearchParams?.part === 'footer';
  const isEmbedded = resolvedSearchParams?.embed === 'true' || footerOnly;
  const articleId = typeof resolvedParams?.article_id === "string" && resolvedParams.article_id.trim()
    ? resolvedParams.article_id.trim()
    : null;

  if (!articleId) {
    notFound();
  }

  // 서버에서 미리 데이터 가져오기 — 즉시 표시!
  let article = null;
  let popular: any[] = [];

  if (articleId) {
    const articleRes = await getArticleDetail(articleId, true);
    if (articleRes.success && articleRes.data) {
      article = articleRes.data;

      // ⚡ 초고속 60초 메모리 캐시 활성화 (noCache 제거) + 20건 경량 조회 (0ms 응답)
      const popularRes = await getArticles({
        section1: article.section1,
        status: "APPROVED",
        limit: 20,
      });
      popular = popularRes.success && popularRes.data ? popularRes.data : [];
    }
  }

  // 기사 없음
  if (!article) {
    return (
      <div className="flex flex-col w-full bg-white min-h-screen">
        <main className="container px-4" style={{ padding: "100px 0", textAlign: "center", color: "#888" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📄</div>
          <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>기사를 찾을 수 없습니다.</div>
          <div style={{ fontSize: 14, color: "#aaa", marginBottom: 24 }}>삭제되었거나 존재하지 않는 기사입니다.</div>
        </main>
      </div>
    );
  }

  let authorRole = null;
  let authorEmail = null;
  let authorHomepage = ""; // 작성자 홈페이지 — Pro · Studio 로 쓸 수 있을 때만 (2026-10-29)
  let attachedVacancy = null;

  // ⚡ 기사에 연결된 공실 매물(스냅샷) 추출 - 추가 DB 쿼리 0건!
  if (article?.article_media && Array.isArray(article.article_media)) {
    const attachedMedia = article.article_media.find(
      (m: any) =>
        (m.media_type === "FILE" && m.filename === "ATTACHED_VACANCY") ||
        m.media_type === "ATTACHED_VACANCY"
    );
    if (attachedMedia?.caption) {
      try {
        attachedVacancy = JSON.parse(attachedMedia.caption);
      } catch (e) {
        attachedVacancy = null;
      }
    }
  }

  if (article && article.author_id) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    
    const { data: member } = await supabase.from("members").select("role, email, plan_type, plan_end_date, studio_end_date, can_article_vacancy_banner").eq("id", article.author_id).single();
    if (member) {
      authorRole = member.role;
      authorEmail = member.email;
      if (member.role === "REALTOR" || member.role === "BIZ") authorHomepage = await getHomepageBase(article.author_id).catch(() => "");
      /*
       * 작성자가 권한을 잃었으면 추천 공실을 내린다. 저장된 스냅샷은 그대로
       * 두므로 재결제하면 손대지 않아도 다시 붙는다.
       */
      if (!(attachedVacancy as any)?.by_admin && !isPermissionAlive(member, member.can_article_vacancy_banner)) attachedVacancy = null; // 최고관리자가 붙인 공실은 권한과 상관없이 (2026-11-11)
    }
  }

  // 모바일 전용 래퍼 클래스로 감싸주어 globals.css의 반응형 속성을 적용
  return (
    <div className="flex flex-col w-full bg-white min-h-screen mobile-news-detail-wrapper" style={{ animationFillMode: "backwards", willChange: "auto" }}>
      {isEmbedded && (
        <style>{`
          nav { display: none !important; }
          .mobile-news-detail-wrapper { padding-bottom: 0 !important; }
          div[style*="padding-bottom: 60px"] { padding-bottom: 0 !important; }
          ${footerOnly ? ".scroll-progress, header, footer { display: none !important; } .news-detail-page-container { padding-top: 0 !important; margin-top: 0 !important; } body { background: #fff !important; }" : ""}
        `}</style>
      )}

      {/* 위 머리줄 — 앱 기사 화면과 같은 ‹ + 분류 이름 (2026-11-30 사장님) */}
      {!isEmbedded && <MobileArticleTopBar title={article.section1 || "공실뉴스"} />}

      <NewsReadContent
        article={article}
        popularArticles={popular}
        initialAuthorRole={authorRole}
        initialAuthorEmail={authorEmail}
        initialAttachedVacancy={attachedVacancy}
      authorHomepage={authorHomepage}
        footerOnly={footerOnly}
      />
    </div>
  );
}
