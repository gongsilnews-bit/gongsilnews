"use server";

/**
 * 이메일·비밀번호 가입 / 임시 비밀번호 메일 (2026-12-12 사장님 회의)
 *
 *  - 아이디 = 이메일 주소. 가입할 때 인증번호는 받지 않는다 (어르신이 메일함 오가다 포기하지 않게)
 *  - 가입 뒤 이름·휴대폰·약관은 기존 가입 마무리 창(SignupCompleteModal)이 받는다 — 구글·카카오와 같은 길
 *  - 비밀번호를 잊으면 임시 비밀번호를 메일로 보낸다 (Resend · RESEND_API_KEY 없으면 "준비 중")
 *  - 이메일을 잊으면 화면의 [이메일 찾기](이름+휴대폰 → 가린 주소) 또는 카카오톡 고객센터
 *  - 구글·카카오로 가입한 회원도 [비밀번호 찾기]로 임시 비밀번호를 받으면 이메일 로그인을 같이 쓸 수 있다
 */

import { createClient } from "@supabase/supabase-js";
import { randomInt } from "crypto";

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export type AuthResult = { ok: true; message?: string } | { ok: false; error: string; notReady?: boolean };

function normEmail(v: string) {
  return String(v || "").trim().toLowerCase();
}

/** 이메일로 가입 — 메일 확인 없이 바로 쓸 수 있는 계정을 만든다. 로그인은 화면에서 이어서 한다 */
export async function signUpWithEmail(emailRaw: string, password: string): Promise<AuthResult> {
  const email = normEmail(emailRaw);
  if (!EMAIL_RE.test(email)) return { ok: false, error: "이메일 주소를 다시 확인해 주세요." };
  if (!password || password.length < 6) return { ok: false, error: "비밀번호는 6자 이상으로 정해 주세요." };
  if (password.length > 72) return { ok: false, error: "비밀번호가 너무 길어요. 72자 안으로 정해 주세요." };

  const sb = admin();
  const { error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    const m = `${error.message || ""} ${(error as { code?: string }).code || ""}`;
    if (/already|exists|registered|email_exists/i.test(m)) {
      return { ok: false, error: "이미 가입된 이메일이에요. 구글·카카오로 가입하셨다면 그 단추로 들어오시거나, [비밀번호 찾기]로 비밀번호를 받으세요." };
    }
    return { ok: false, error: "가입하지 못했어요. 잠시 뒤 다시 해 주세요." };
  }
  return { ok: true };
}

/** 헷갈리는 글자(0·O·1·l·I) 없이 소문자 4 + 숫자 4 — PC 한글 입력 상태에서도 치기 쉽게 영문·숫자만 */
function makeTempPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += letters[randomInt(letters.length)];
  for (let i = 0; i < 4; i++) s += digits[randomInt(digits.length)];
  return s;
}

async function sendMail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const from = process.env.RESEND_FROM || "공실뉴스 <noreply@gongsilnews.com>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** 비밀번호 찾기 — 임시 비밀번호를 메일로 보낸다. 메일이 나간 뒤에만 비밀번호를 바꾼다 */
export async function sendTempPassword(emailRaw: string): Promise<AuthResult> {
  const email = normEmail(emailRaw);
  if (!EMAIL_RE.test(email)) return { ok: false, error: "이메일 주소를 다시 확인해 주세요." };
  if (!process.env.RESEND_API_KEY) {
    return { ok: false, notReady: true, error: "메일 보내기를 준비하고 있어요. 아래 카카오톡 상담으로 말씀해 주시면 바로 도와드릴게요." };
  }

  const sb = admin();
  const { data: member } = await sb.from("members").select("id").ilike("email", email).maybeSingle();
  if (!member?.id) return { ok: false, error: "이 이메일로 가입된 회원이 없어요. 주소를 다시 확인하시거나 [이메일 찾기]를 눌러 주세요." };

  const { data: u } = await sb.auth.admin.getUserById(member.id);
  const user = u?.user;
  if (!user) return { ok: false, error: "회원 정보를 찾지 못했어요. 카카오톡 상담으로 말씀해 주세요." };

  // 남이 마구 눌러 비밀번호를 바꿔 버리는 것을 막는다 — 2분에 한 번, 하루 3번
  const now = Date.now();
  const prev: number[] = ((user.app_metadata as { pw_reset_at?: number[] })?.pw_reset_at || []).filter((t) => now - t < 86_400_000);
  if (prev.length && now - prev[prev.length - 1] < 120_000) {
    return { ok: false, error: "방금 보내 드렸어요. 메일함(안 보이면 스팸함)을 먼저 봐 주세요. 2분 뒤 다시 보낼 수 있어요." };
  }
  if (prev.length >= 3) {
    return { ok: false, error: "오늘은 3번까지 보낼 수 있어요. 카카오톡 상담으로 말씀해 주세요." };
  }

  const temp = makeTempPassword();
  const html = `
<div style="font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;max-width:480px;margin:0 auto;padding:28px 24px;color:#1e293b">
  <div style="font-size:20px;font-weight:800;margin-bottom:16px">공실뉴스 임시 비밀번호</div>
  <p style="font-size:15px;line-height:1.7;margin:0 0 16px">요청하신 임시 비밀번호예요. 공실뉴스 로그인 화면에서 이메일과 함께 넣어 주세요.</p>
  <div style="font-size:30px;font-weight:900;letter-spacing:4px;background:#f1f5f9;border-radius:10px;padding:18px;text-align:center;margin-bottom:16px">${temp}</div>
  <p style="font-size:13px;line-height:1.7;color:#64748b;margin:0">· 로그인한 뒤 [정보설정] → 기본정보 → 로그인 비밀번호 [바꾸기]에서 다른 비밀번호로 바꿀 수 있어요.<br>· 직접 요청하지 않으셨다면 이 메일은 지우셔도 돼요. 이 비밀번호로만 들어올 수 있어요.</p>
  <p style="font-size:13px;margin:20px 0 0"><a href="https://gongsilnews.com/login" style="color:#1d4ed8">공실뉴스 로그인하기</a></p>
</div>`;
  const sent = await sendMail(email, "[공실뉴스] 임시 비밀번호를 보내 드려요", html);
  if (!sent) return { ok: false, error: "메일을 보내지 못했어요. 잠시 뒤 다시 해 주시거나 카카오톡 상담으로 말씀해 주세요." };

  const { error } = await sb.auth.admin.updateUserById(user.id, {
    password: temp,
    app_metadata: { ...(user.app_metadata || {}), pw_reset_at: [...prev, now] },
  });
  if (error) return { ok: false, error: "비밀번호를 바꾸지 못했어요. 잠시 뒤 다시 해 주세요." };
  return { ok: true, message: `${email} 로 임시 비밀번호를 보냈어요. 메일이 안 보이면 스팸함도 봐 주세요.` };
}

/** 로그인한 회원이 자기 비밀번호를 정하거나 바꾼다 (구글·카카오 회원도 가능) */
/** 비밀번호가 이미 있는 계정인지 — 이메일 가입, 임시 비밀번호를 받은 적 있음, 직접 정한 적 있음 */
function userHasPassword(user: { app_metadata?: Record<string, unknown> }) {
  const m = user.app_metadata || {};
  const providers = Array.isArray(m.providers) ? (m.providers as string[]) : [];
  return providers.includes("email") || m.provider === "email" || !!m.pw_reset_at || !!m.pw_set;
}

async function currentUser() {
  const { createClient: createServerClient } = await import("@/utils/supabase/server");
  const sb = await createServerClient();
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

/** 내 정보 화면용 — 로그인 이메일과 비밀번호가 이미 있는지 */
export async function getMyPasswordState(): Promise<{ ok: boolean; email: string; hasPassword: boolean }> {
  const user = await currentUser();
  if (!user || !user.email) return { ok: false, email: "", hasPassword: false };
  return { ok: true, email: user.email, hasPassword: userHasPassword(user) };
}

/** 로그인한 본인의 비밀번호 바꾸기 — 비밀번호가 이미 있으면 지금 비밀번호를 먼저 확인한다 */
export async function setMyPassword(newPassword: string, currentPassword = ""): Promise<AuthResult> {
  if (!newPassword || newPassword.length < 6) return { ok: false, error: "새 비밀번호는 6자 이상으로 정해 주세요." };
  if (newPassword.length > 72) return { ok: false, error: "비밀번호가 너무 길어요. 72자 안으로 정해 주세요." };
  const user = await currentUser();
  if (!user || !user.email) return { ok: false, error: "로그인이 필요해요." };

  if (userHasPassword(user)) {
    if (!currentPassword) return { ok: false, error: "지금 쓰는 비밀번호를 넣어 주세요." };
    const check = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: currentPassword });
    if (wrong) return { ok: false, error: "지금 비밀번호가 맞지 않아요. 잊으셨다면 로그아웃 뒤 [비밀번호 찾기]로 임시 비밀번호를 받으세요." };
    if (currentPassword === newPassword) return { ok: false, error: "지금 비밀번호와 다른 비밀번호로 정해 주세요." };
  }

  const { error } = await admin().auth.admin.updateUserById(user.id, {
    password: newPassword,
    app_metadata: { ...(user.app_metadata || {}), pw_set: new Date().toISOString() },
  });
  if (error) return { ok: false, error: "비밀번호를 바꾸지 못했어요. 잠시 뒤 다시 해 주세요." };
  return { ok: true, message: "비밀번호를 바꿨어요. 다음부터 이메일과 새 비밀번호로 로그인하세요." };
}
