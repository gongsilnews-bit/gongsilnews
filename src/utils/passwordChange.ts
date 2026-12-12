// 로그인 비밀번호 바꾸기 — 사이트(정보설정 PasswordChangeBox)와 앱(/api/app/settings)이 같이 쓴다 (2026-12-12)
//  "use server" 파일이 아니다: 아래 함수는 이미 로그인 확인을 마친 user 만 넘겨받는다. 화면에서 직접 부르지 못하게 따로 둔다.
import { createClient } from "@supabase/supabase-js";
import { sendMail } from "./resendMail";

type AuthUser = { id: string; email?: string | null; app_metadata?: Record<string, unknown> };
export type PwResult = { ok: true; message: string } | { ok: false; error: string };

/** 비밀번호가 이미 있는 계정인지 — 이메일 가입, 임시 비밀번호를 받은 적 있음, 직접 정한 적 있음 */
export function userHasPassword(user: AuthUser) {
  const m = user.app_metadata || {};
  const providers = Array.isArray(m.providers) ? (m.providers as string[]) : [];
  return providers.includes("email") || m.provider === "email" || !!m.pw_reset_at || !!m.pw_reset_by_admin_at || !!m.pw_set;
}

/** 가입 방식(처음 가입한 길)과 지금 쓸 수 있는 로그인 방식 — google · kakao · email */
export function loginMethodsOf(user: AuthUser): { signup: string; methods: string[] } {
  const m = user.app_metadata || {};
  const providers = Array.isArray(m.providers) ? (m.providers as string[]) : [];
  const signup = typeof m.provider === "string" ? m.provider : providers[0] || "";
  const set = new Set<string>([signup, ...providers].filter(Boolean));
  if (userHasPassword(user)) set.add("email");
  const order = ["email", "google", "kakao"];
  return { signup, methods: [...set].filter((p) => order.includes(p)).sort((a, b) => order.indexOf(a) - order.indexOf(b)) };
}

/** 아직 바꾸지 않은 임시 비밀번호 (없으면 "") — 로그인 토큰 속 값이 아니라 최신 값을 서버에서 읽는다 */
export async function tempPasswordOf(userId: string): Promise<string> {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data } = await admin.auth.admin.getUserById(userId);
  const t = data?.user?.app_metadata?.pw_temp;
  return typeof t === "string" ? t : "";
}

/** 본인 비밀번호 바꾸기 — 이미 로그인한 본인이므로 지금 비밀번호는 다시 묻지 않는다 (2026-12-12 사장님: "지금 비밀번호 뜨는 건 이상해")
 *  대신 바꾼 뒤 가입 이메일로 "비밀번호가 바뀌었어요" 알림을 보낸다 — 남이 켜 둔 화면에서 바꿨다면 본인이 바로 알 수 있게 */
export async function changePasswordFor(user: AuthUser, newPassword: string): Promise<PwResult> {
  if (!user.email) return { ok: false, error: "이메일이 없는 계정이라 비밀번호를 정할 수 없어요." };
  if (!newPassword || newPassword.length < 6) return { ok: false, error: "새 비밀번호는 6자 이상으로 정해 주세요." };
  if (newPassword.length > 72) return { ok: false, error: "비밀번호가 너무 길어요. 72자 안으로 정해 주세요." };

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    password: newPassword,
    app_metadata: { ...(user.app_metadata || {}), pw_set: new Date().toISOString(), pw_temp: null },
  });
  if (error) return { ok: false, error: "비밀번호를 바꾸지 못했어요. 잠시 뒤 다시 해 주세요." };

  const when = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "long", timeStyle: "short" });
  await sendMail(user.email, "[공실뉴스] 로그인 비밀번호가 바뀌었어요", `
<div style="font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;max-width:480px;margin:0 auto;padding:28px 24px;color:#1e293b">
  <div style="font-size:20px;font-weight:800;margin-bottom:16px">로그인 비밀번호가 바뀌었어요</div>
  <p style="font-size:15px;line-height:1.7;margin:0 0 16px">${when}에 공실뉴스 정보설정에서 ${user.email} 계정의 로그인 비밀번호를 바꿨어요.</p>
  <p style="font-size:14px;font-weight:700;line-height:1.6;color:#b45309;background:#fffbeb;border-radius:8px;padding:10px 12px;margin:0 0 16px">직접 바꾸신 게 아니라면, 로그인 화면의 [비밀번호 찾기]로 임시 비밀번호를 받아 다시 바꾸시고 카카오톡 상담으로 알려 주세요.</p>
  <p style="font-size:13px;margin:0"><a href="https://gongsilnews.com/login?simple=1&amp;returnTo=%2F" style="color:#1d4ed8">공실뉴스 로그인하기</a></p>
</div>`).catch(() => false);

  return { ok: true, message: "비밀번호를 바꿨어요. 다음부터 이메일과 새 비밀번호로 로그인하세요." };
}
