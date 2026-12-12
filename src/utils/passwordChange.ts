// 로그인 비밀번호 바꾸기 — 사이트(정보설정 PasswordChangeBox)와 앱(/api/app/settings)이 같이 쓴다 (2026-12-12)
//  "use server" 파일이 아니다: 아래 함수는 이미 로그인 확인을 마친 user 만 넘겨받는다. 화면에서 직접 부르지 못하게 따로 둔다.
import { createClient } from "@supabase/supabase-js";

type AuthUser = { id: string; email?: string | null; app_metadata?: Record<string, unknown> };
export type PwResult = { ok: true; message: string } | { ok: false; error: string };

/** 비밀번호가 이미 있는 계정인지 — 이메일 가입, 임시 비밀번호를 받은 적 있음, 직접 정한 적 있음 */
export function userHasPassword(user: AuthUser) {
  const m = user.app_metadata || {};
  const providers = Array.isArray(m.providers) ? (m.providers as string[]) : [];
  return providers.includes("email") || m.provider === "email" || !!m.pw_reset_at || !!m.pw_reset_by_admin_at || !!m.pw_set;
}

/** 본인 비밀번호 바꾸기 — 비밀번호가 이미 있으면 지금 비밀번호를 먼저 확인한다 */
export async function changePasswordFor(user: AuthUser, newPassword: string, currentPassword = ""): Promise<PwResult> {
  if (!user.email) return { ok: false, error: "이메일이 없는 계정이라 비밀번호를 정할 수 없어요." };
  if (!newPassword || newPassword.length < 6) return { ok: false, error: "새 비밀번호는 6자 이상으로 정해 주세요." };
  if (newPassword.length > 72) return { ok: false, error: "비밀번호가 너무 길어요. 72자 안으로 정해 주세요." };

  if (userHasPassword(user)) {
    if (!currentPassword) return { ok: false, error: "지금 쓰는 비밀번호를 넣어 주세요." };
    const check = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: currentPassword });
    if (wrong) return { ok: false, error: "지금 비밀번호가 맞지 않아요. 잊으셨다면 로그아웃 뒤 [비밀번호 찾기]로 임시 비밀번호를 받으세요." };
    if (currentPassword === newPassword) return { ok: false, error: "지금 비밀번호와 다른 비밀번호로 정해 주세요." };
  }

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    password: newPassword,
    app_metadata: { ...(user.app_metadata || {}), pw_set: new Date().toISOString() },
  });
  if (error) return { ok: false, error: "비밀번호를 바꾸지 못했어요. 잠시 뒤 다시 해 주세요." };
  return { ok: true, message: "비밀번호를 바꿨어요. 다음부터 이메일과 새 비밀번호로 로그인하세요." };
}
