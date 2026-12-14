"use server";

import { createClient as createAdminSupabase } from "@supabase/supabase-js";
import { createClient as createCookieSupabase } from "@/utils/supabase/server";
import { isAdminRole } from "@/utils/permissionCheck";

/**
 * 공실홈페이지 테마 2 [THEME] 칸 기본 그림 — 최고관리자가 바꾼다 (2026-12-14 사장님: "이미지는 관리자가 수정할 수 있게")
 *  agent_settings id 'theme_tile_defaults' 의 settings = { tiles: [{ theme, image }] }
 *  홈페이지 그림 순서: 회원이 올린 그림 → 여기 기본 그림(같은 테마 이름) → 그 테마 매물 사진
 */

export type ThemeTileDefault = { theme: string; image: string };
const ID = "theme_tile_defaults";

function admin() {
  return createAdminSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function clean(v: unknown): ThemeTileDefault[] {
  const arr = Array.isArray((v as any)?.tiles) ? (v as any).tiles : Array.isArray(v) ? v : [];
  const seen = new Set<string>();
  return arr
    .map((t: any) => ({ theme: String(t?.theme || "").trim().slice(0, 30), image: String(t?.image || "").trim() }))
    .filter((t: ThemeTileDefault) => t.theme && /^https?:\/\//.test(t.image) && !seen.has(t.theme) && (seen.add(t.theme), true))
    .slice(0, 60);
}

/** 누구나 읽는다 (홈페이지·편집기) */
export async function getThemeTileDefaults(): Promise<ThemeTileDefault[]> {
  try {
    const { data } = await admin().from("agent_settings").select("settings").eq("id", ID).maybeSingle();
    return clean(data?.settings);
  } catch {
    return [];
  }
}

async function isAdmin() {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  if (!user) return false;
  const { data: member } = await admin().from("members").select("role").eq("id", user.id).maybeSingle();
  return isAdminRole(member?.role);
}

/** 최고관리자만 저장 */
export async function saveThemeTileDefaults(tiles: ThemeTileDefault[]) {
  if (!(await isAdmin())) return { success: false, error: "최고관리자만 바꿀 수 있습니다." };
  const { error } = await admin().from("agent_settings").upsert({ id: ID, settings: { tiles: clean(tiles) }, updated_at: new Date().toISOString() });
  if (error) return { success: false, error: error.message };
  return { success: true };
}
