"use server";

import { createClient as createAdminSupabase } from "@supabase/supabase-js";
import { createClient as createCookieSupabase } from "@/utils/supabase/server";
import { memberTier, TIER_NAME } from "@/utils/tier";

/**
 * 새 스튜디오 앱(공실뉴스studio) 회원 칸 · 공실 영상 [내 공실 불러오기] (2026-12-19 사장님)
 *  로그인은 화면에서 Supabase 이메일·비밀번호로 하고, 여기서는 로그인 쿠키로 본인만 확인한다.
 *  의뢰인·임대인·상세 주소(동·호)는 돌려주지 않는다 — 영상에 나갈 값만.
 */
const admin = () =>
  createAdminSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

async function me() {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  return user;
}

/** 아래 회원 칸에 보일 이름 · 이메일 · 등급 · 포인트 — 로그인 안 했으면 null (등급·포인트는 공실뉴스와 같은 값, 2026-12-21) */
export async function studioMe() {
  const user = await me();
  if (!user) return null;
  const { data } = await admin().from("members").select("name, role, plan_type, plan_end_date, studio_end_date, point_balance").eq("id", user.id).maybeSingle();
  const tier = memberTier(data);
  return {
    id: user.id,
    email: user.email || "",
    name: String(data?.name || "").trim() || user.email || "회원",
    tier,
    tierName: TIER_NAME[tier],
    points: Number(data?.point_balance) || 0,
  };
}

const won = (n: number) => {
  if (!n) return "";
  const eok = Math.floor(n / 10000), rest = n % 10000;
  if (!eok) return rest.toLocaleString("ko-KR");
  return rest ? `${eok}억 ${rest.toLocaleString("ko-KR")}` : `${eok}억`;
};
const floorOf = (x: unknown) => {
  const s = String(x ?? "").trim();
  if (!s || s === "ㅡ") return "";
  return /층|[A-Za-z]/.test(s) || /지하/.test(s) ? s : `${s}층`;
};
const numText = (x: unknown) => (x === null || x === undefined || x === "" || Number(x) === 0 ? "" : String(x));

/** 공실 하나를 영상 칸 값으로 — 본인 공실만 (최고관리자는 모든 공실) */
export async function getMyListingForVideo(id: string) {
  const user = await me();
  if (!user) return { success: false as const, error: "로그인이 필요해요." };
  if (!/^[\w-]{8,64}$/.test(id)) return { success: false as const, error: "공실을 찾지 못했어요." };
  const sb = admin();
  const { data: meRow } = await sb.from("members").select("role").eq("id", user.id).maybeSingle();
  const r0 = String(meRow?.role || "").toUpperCase();
  const isAdm = r0 === "ADMIN" || r0 === "SUPER_ADMIN" || r0 === "SUPERADMIN" || meRow?.role === "최고관리자";

  let q = sb
    .from("vacancies")
    .select("id, owner_id, vacancy_no, building_name, trade_type, property_type, sub_category, deposit, monthly_rent, sido, sigungu, dong, exclusive_m2, current_floor, total_floor, room_count, bath_count, description, vacancy_photos(url, sort_order)")
    .eq("id", id);
  if (!isAdm) q = q.eq("owner_id", user.id);
  const { data: v, error } = await q.maybeSingle();
  if (error) return { success: false as const, error: error.message };
  if (!v) return { success: false as const, error: "내 공실에서 찾지 못했어요." };

  // 끝 화면 사무소·연락처는 그 공실 주인 부동산 정보 (관리자가 남의 공실을 고르면 그 부동산 것)
  const { data: ag } = await sb.from("agencies").select("name, phone, cell").eq("owner_id", v.owner_id).maybeSingle();

  const deal = String(v.trade_type || "").trim();
  const dep = Number(v.deposit) || 0, mon = Number(v.monthly_rent) || 0;
  const price = deal === "월세" || deal === "단기" ? (dep || mon ? `${dep.toLocaleString("ko-KR")} / ${mon.toLocaleString("ko-KR")}` : "") : won(dep);
  const kind = String(v.sub_category || v.property_type || "").trim();
  const place = String(v.dong || v.sigungu || "").trim();
  const title = [place, String(v.building_name || "").trim() || kind].filter(Boolean).join(" ");
  const cur = floorOf(v.current_floor), tot = floorOf(v.total_floor);
  const photos = ((v.vacancy_photos as { url: string; sort_order: number | null }[] | null) || [])
    .slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((p) => p.url).filter(Boolean);

  return {
    success: true as const,
    data: {
      no: v.vacancy_no as number,
      listing: {
        title,
        deal: ["매매", "전세", "월세", "단기"].includes(deal) ? deal : "",
        price,
        address: [v.sido, v.sigungu, v.dong].filter(Boolean).join(" "),
        area: numText(v.exclusive_m2),
        floor: cur && tot ? `${cur} / ${tot}` : cur,
        rooms: numText(v.room_count),
        baths: numText(v.bath_count),
        desc: String(v.description || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, 300),
        office: String(ag?.name || "").trim(),
        phone: String(ag?.phone || ag?.cell || "").trim(),
      },
      photos,
    },
  };
}
