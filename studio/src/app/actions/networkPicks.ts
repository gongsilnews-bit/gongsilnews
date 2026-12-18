"use server";

import { createClient as createAdminSupabase } from "@supabase/supabase-js";
import { createClient as createCookieSupabase } from "@/utils/supabase/server";
import { getNetworkVacancies, isNetworkVacancy } from "@/app/actions/vacancy";

/**
 * 네트워크공실 홍보 (2026-12-03 회의, docs/2026-12-03_network_promo_meeting.md)
 *  뉴스·SNS자동화 [네트워크공실] — 남의 공실네트워크 물건을 건별로 가져와 내 홈페이지 링크로 홍보한다.
 *  가져온 목록은 network_picks 표 (supabase/migrations/20261203_network_picks.sql).
 *  내 물건은 여기 나오지 않는다 — 언제나 [내 물건]에.
 */

function admin() {
  return createAdminSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function me() {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  return user;
}

const tableMissing = (msg?: string) => /network_picks/.test(msg || "") && /does not exist|schema cache/.test(msg || "");
const MISSING = "네트워크공실 준비가 아직 안 됐어요 (서버 표 만들기 전).";

/** [＋ 물건 가져오기] 창 — 내 홈페이지에서 열리는 공실네트워크 물건 (임대인 직접 물건 먼저) + 내 사무소 구 */
export async function listNetworkCandidates(): Promise<{
  success: boolean;
  data: any[];
  /** 처음 보여 줄 구 — 내 공실이 가장 많은 구 */
  myGu: string;
  picked: string[];
  error?: string;
}> {
  const user = await me();
  if (!user) return { success: false, data: [], myGu: "", picked: [], error: "로그인이 필요합니다." };
  const db = admin();
  const [net, mine, picks] = await Promise.all([
    getNetworkVacancies(user.id, 500, { withoutCoords: true, candidates: true }), // 좌표 없어도 상세 링크는 열린다 (2026-12-03 사장님)
    db.from("vacancies").select("sigungu").eq("owner_id", user.id).eq("status", "ACTIVE").limit(500),
    db.from("network_picks").select("vacancy_id").eq("member_id", user.id),
  ]);
  if (!net.success) return { success: false, data: [], myGu: "", picked: [], error: (net as { error?: string }).error || "물건을 불러오지 못했어요." };

  // 내 공실이 가장 많은 구 — 사무소 주변부터 보여 준다
  const cnt = new Map<string, number>();
  for (const r of mine.data || []) if (r.sigungu) cnt.set(r.sigungu, (cnt.get(r.sigungu) || 0) + 1);
  const myGu = [...cnt.entries()].sort((a, z) => z[1] - a[1])[0]?.[0] || "";

  // 임대인 직접 물건(일반 회원이 올린 것) 맨 위, 그다음 새로 올라온 순
  const data = [...net.data].sort((a: any, z: any) => {
    const u = Number(String(z.owner_role).toUpperCase() === "USER") - Number(String(a.owner_role).toUpperCase() === "USER");
    return u || String(z.created_at).localeCompare(String(a.created_at));
  }).map((v: any) => ({ ...v, owner_id: undefined })); // 남의 회원 번호는 화면으로 보내지 않는다

  return { success: true, data, myGu, picked: tableMissing(picks.error?.message) ? [] : (picks.data || []).map((r) => String(r.vacancy_id)) };
}

/** 내가 가져온 물건 카드 — 거래 끝·광고종료된 것도 (카드에 "거래 끝남") */
export async function getMyNetworkPicks(): Promise<{ success: boolean; data: any[]; error?: string }> {
  const user = await me();
  if (!user) return { success: false, data: [], error: "로그인이 필요합니다." };
  const db = admin();
  const { data: rows, error } = await db.from("network_picks").select("vacancy_id, created_at").eq("member_id", user.id).order("created_at", { ascending: false }).limit(500);
  if (error) return { success: false, data: [], error: tableMissing(error.message) ? MISSING : error.message };
  if (!rows?.length) return { success: true, data: [] };
  const at = new Map(rows.map((r) => [String(r.vacancy_id), r.created_at]));
  const { data, error: e2 } = await db
    .from("vacancies")
    .select("id, vacancy_no, status, owner_role, trade_type, property_type, sub_category, deposit, monthly_rent, sigungu, dong, building_name, created_at, exposure_type, direction, exclusive_m2, room_count, bath_count, options, metadata, vacancy_photos(url, sort_order)")
    .in("id", [...at.keys()]);
  if (e2) return { success: false, data: [], error: e2.message };
  // 가져온 날을 카드 순서로 쓴다
  return { success: true, data: (data || []).map((v: any) => ({ ...v, picked_at: at.get(String(v.id)) })) };
}

/** 건별로 가져오기 — 내 홈페이지에서 열리는 네트워크 물건만 */
export async function addNetworkPick(vacancyId: string): Promise<{ success: boolean; error?: string }> {
  const user = await me();
  if (!user) return { success: false, error: "로그인이 필요합니다." };
  if (!/^[0-9a-f-]{36}$/i.test(vacancyId || "")) return { success: false, error: "물건 번호가 이상해요." };
  const db = admin();
  const { data: v } = await db.from("vacancies").select("id, owner_id, owner_role, status, trade_type, property_type, sub_category, exposure_type").eq("id", vacancyId).maybeSingle();
  if (!v) return { success: false, error: "물건을 찾지 못했어요." };
  if (v.owner_id === user.id) return { success: false, error: "내 물건은 [내 물건]에 있어요." };
  if (!(await isNetworkVacancy(v, user.id, { candidate: true }))) return { success: false, error: "지금은 가져올 수 없는 물건이에요 (광고가 끝났거나 내 홈페이지에서 숨긴 종류)." };
  const { error } = await db.from("network_picks").upsert({ member_id: user.id, vacancy_id: vacancyId }, { onConflict: "member_id,vacancy_id", ignoreDuplicates: true });
  if (error) return { success: false, error: tableMissing(error.message) ? MISSING : error.message };
  return { success: true };
}

/** [빼기] — 내 목록에서만 지운다. 올린 블로그·SNS 글 주소 기록도 같이 푼다 */
export async function removeNetworkPick(vacancyId: string): Promise<{ success: boolean; error?: string }> {
  const user = await me();
  if (!user) return { success: false, error: "로그인이 필요합니다." };
  const db = admin();
  const { error } = await db.from("network_picks").delete().eq("member_id", user.id).eq("vacancy_id", vacancyId);
  if (error) return { success: false, error: tableMissing(error.message) ? MISSING : error.message };
  await db.from("vacancy_promos").delete().eq("owner_id", user.id).eq("vacancy_id", vacancyId);
  return { success: true };
}

/** 공실네트워크 지도에서 고르기 (2026-12-10 사장님 회의: 보고 고른 것만 내 홈페이지 광고)
 *  상세 창 아래 [＋ 내 네트워크공실로 가져오기] 단추가 이 물건을 가져올 수 있는지·이미 가져왔는지 묻는다 */
export async function networkPickState(vacancyId: string): Promise<{ ok: boolean; picked: boolean; reason?: string; mine?: boolean; /** 경매·공매 — 내 홈페이지에서 열리나 (경매·공매 켜 둠) */ siteOk?: boolean }> {
  const user = await me();
  if (!user) return { ok: false, picked: false, reason: "로그인이 필요합니다." };
  if (!/^[0-9a-f-]{36}$/i.test(vacancyId || "")) return { ok: false, picked: false, reason: "물건 번호가 이상해요." };
  const db = admin();
  const [{ data: v }, { data: p }] = await Promise.all([
    db.from("vacancies").select("id, owner_id, owner_role, status, trade_type, property_type, sub_category, exposure_type").eq("id", vacancyId).maybeSingle(),
    db.from("network_picks").select("vacancy_id").eq("member_id", user.id).eq("vacancy_id", vacancyId).maybeSingle(),
  ]);
  if (!v) return { ok: false, picked: false, reason: "물건을 찾지 못했어요." };
  if (v.owner_id === user.id) return { ok: false, picked: false, mine: true, reason: "내 물건이에요. [내 물건]에 있어요." };
  if (v.trade_type === "경매" || v.trade_type === "공매") return { ok: false, picked: false, siteOk: await isNetworkVacancy(v, user.id), reason: "경매·공매는 [경매·공매] 메뉴에서 써 주세요." };
  if (p) return { ok: true, picked: true };
  if (!(await isNetworkVacancy(v, user.id, { candidate: true }))) return { ok: false, picked: false, reason: "네트워크광고 중인 물건이 아니라 가져올 수 없어요." };
  return { ok: true, picked: false };
}
