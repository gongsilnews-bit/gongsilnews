// 휴대폰 번호 하나에 계정 하나 (2026-12-12 사장님: "1인당 1계정만")
//  · 가입 마무리 · 정보설정(웹·앱) · 관리자 회원 수정에서 같은 번호를 쓰는 다른 계정이 있으면 막는다
//  · 번호는 숫자만 비교 (010-1234-5678 = 01012345678), 지운 회원(is_deleted)은 빼고 본다
//  · 문자 인증이 없어서 남의 번호를 먼저 적으면 진짜 주인이 막힌다 → 막힌 화면에 카카오톡 상담 안내
import type { SupabaseClient } from "@supabase/supabase-js";

export const phoneDigits = (p: string | null | undefined) => String(p || "").replace(/\D/g, "");

export function maskEmail(email: string): string {
  const [local, domain] = String(email || "").split("@");
  if (!domain) return "***";
  if (local.length <= 2) return local[0] + "***@" + domain;
  return local.slice(0, 3) + "***@" + domain;
}

/** 같은 번호의 다른 계정 (없으면 null) — 이메일은 가려서 돌려준다 */
export async function findPhoneOwner(
  db: SupabaseClient,
  phone: string,
  excludeId?: string,
): Promise<{ id: string; email: string; provider: string } | null> {
  const d = phoneDigits(phone);
  if (d.length < 9) return null; // 번호가 아직 덜 적힌 것은 여기서 따지지 않는다
  const dashed = d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d;
  const { data } = await db
    .from("members")
    .select("id, email, login_provider, phone, is_deleted")
    .or(`phone.eq.${d},phone.eq.${dashed},phone.ilike.%${d.slice(-4)}`)
    .limit(50);
  const hit = (data || []).find((m) => m.id !== excludeId && !m.is_deleted && phoneDigits(m.phone) === d);
  if (!hit) return null;
  return { id: hit.id, email: maskEmail(hit.email || ""), provider: hit.login_provider || "email" };
}

export const providerName = (p: string) => (p === "kakao" ? "카카오톡 가입" : p === "google" ? "구글 가입" : p === "naver" ? "네이버 가입" : "이메일 가입");

export const phoneTakenMessage = (o: { email: string; provider: string }) =>
  `이 휴대폰 번호로 이미 가입된 계정이 있어요: ${o.email} (${providerName(o.provider)}). 한 사람당 계정 하나만 쓸 수 있어요. 그 계정으로 로그인해 주세요. 본인 번호인데 모르는 계정이라면 카카오톡 상담으로 말씀해 주세요.`;
