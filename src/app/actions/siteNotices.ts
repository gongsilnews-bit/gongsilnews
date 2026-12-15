"use server";

/**
 * 공실홈페이지 공지사항 (2026-12-15 사장님 회의)
 *  · 유료 부동산(공실뉴스부동산)만 쓴다 — canUseHomepage
 *  · 글은 홈페이지 주인만(또는 최고관리자), 손님은 읽기만
 *  · 표: site_notices (sql/create_site_notices.sql)
 *  · 홈페이지 메뉴 [공지사항]은 글이 있을 때만 — 글 수를 design_settings.intake.notice_count 에 같이 적어 둔다
 *    (홈페이지를 열 때마다 공지 표를 다시 세지 않게)
 */

import { createClient as createAdmin } from "@supabase/supabase-js";
import { createClient as createCookieClient } from "@/utils/supabase/server";
import { canUseHomepage } from "@/utils/planCheck";
import { isAdminRole } from "@/utils/permissionCheck";

export type SiteNotice = {
  id: string;
  notice_no: number;
  title: string;
  content: string | null;
  image_url: string | null;
  is_pinned: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
};

const COLS = "id, notice_no, title, content, image_url, is_pinned, view_count, created_at, updated_at";
const MEMBER_COLS = "id, role, plan_type, plan_end_date, studio_end_date, can_homepage";

const admin = () =>
  createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });

/** 손님 화면 — 그 부동산 공지 목록 (고정 글 먼저, 최신순). 표가 아직 없으면 빈 목록 */
export async function listSiteNotices(ownerId: string, limit = 100): Promise<SiteNotice[]> {
  const { data, error } = await admin().from("site_notices").select(COLS).eq("owner_id", ownerId).eq("is_deleted", false)
    .order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(limit);
  if (error) return [];
  return (data || []) as SiteNotice[];
}

/** 손님 화면 — 공지 한 건 (번호로). 볼 때마다 조회수 +1 */
export async function getSiteNotice(ownerId: string, no: number): Promise<SiteNotice | null> {
  const db = admin();
  const { data } = await db.from("site_notices").select(COLS).eq("owner_id", ownerId).eq("notice_no", no).eq("is_deleted", false).maybeSingle();
  if (!data) return null;
  await db.from("site_notices").update({ view_count: (data.view_count || 0) + 1 }).eq("id", data.id);
  return data as SiteNotice;
}

/* ── 편집기 (홈페이지 주인 · 최고관리자) ── */

async function canEdit(ownerId: string): Promise<string | null> {
  const sb = await createCookieClient();
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return "로그인이 필요합니다.";
  const db = admin();
  const { data: me } = await db.from("members").select("role").eq("id", u.user.id).maybeSingle();
  if (u.user.id !== ownerId && !isAdminRole(me?.role)) return "내 홈페이지 공지만 고칠 수 있습니다.";
  const { data: owner } = await db.from("members").select(MEMBER_COLS).eq("id", ownerId).maybeSingle();
  if (!owner || !canUseHomepage(owner as any, (owner as any).can_homepage)) return "공지사항은 공실뉴스부동산 회원만 쓸 수 있습니다.";
  return null;
}

/** 글 수를 홈페이지 설정에 같이 적는다 — 메뉴 [공지사항] 보이기용 */
async function syncCount(ownerId: string) {
  const db = admin();
  const { count } = await db.from("site_notices").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("is_deleted", false);
  const { data: row } = await db.from("homepage_settings").select("design_settings").eq("owner_id", ownerId).maybeSingle();
  if (!row) return;
  const ds = row.design_settings || {};
  await db.from("homepage_settings").update({ design_settings: { ...ds, intake: { ...(ds.intake || {}), notice_count: count || 0 } } }).eq("owner_id", ownerId);
}

export async function myNotices(ownerId: string): Promise<{ success: boolean; data?: SiteNotice[]; error?: string; noTable?: boolean }> {
  const err = await canEdit(ownerId);
  if (err) return { success: false, error: err };
  const { data, error } = await admin().from("site_notices").select(COLS).eq("owner_id", ownerId).eq("is_deleted", false)
    .order("is_pinned", { ascending: false }).order("created_at", { ascending: false });
  if (error) return { success: false, error: "공지사항 표가 아직 없습니다. (sql/create_site_notices.sql 실행 필요)", noTable: true };
  return { success: true, data: (data || []) as SiteNotice[] };
}

export async function saveNotice(ownerId: string, input: { id?: string; title: string; content?: string; image_url?: string | null; is_pinned?: boolean }) {
  const err = await canEdit(ownerId);
  if (err) return { success: false, error: err };
  const title = String(input.title || "").trim().slice(0, 120);
  if (!title) return { success: false, error: "제목을 넣어 주세요." };
  const row = {
    title,
    content: String(input.content || "").slice(0, 20000) || null,
    image_url: input.image_url || null,
    is_pinned: !!input.is_pinned,
    updated_at: new Date().toISOString(),
  };
  const db = admin();
  const res = input.id
    ? await db.from("site_notices").update(row).eq("id", input.id).eq("owner_id", ownerId).select(COLS).maybeSingle()
    : await db.from("site_notices").insert({ ...row, owner_id: ownerId }).select(COLS).maybeSingle();
  if (res.error || !res.data) return { success: false, error: res.error?.message || "저장하지 못했습니다." };
  await syncCount(ownerId);
  return { success: true, data: res.data as SiteNotice };
}

export async function deleteNotice(ownerId: string, id: string) {
  const err = await canEdit(ownerId);
  if (err) return { success: false, error: err };
  const { error } = await admin().from("site_notices").update({ is_deleted: true, updated_at: new Date().toISOString() }).eq("id", id).eq("owner_id", ownerId);
  if (error) return { success: false, error: error.message };
  await syncCount(ownerId);
  return { success: true };
}
