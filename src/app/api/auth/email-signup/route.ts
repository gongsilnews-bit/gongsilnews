// 앱(안드로이드)용 이메일 회원가입 — 계정 만들기 + 이름·휴대폰·약관까지 한 번에 (2026-12-12 사장님)
//  웹은 가입 뒤 가입 마무리 창(SignupCompleteModal)이 이름·휴대폰·약관을 받지만, 앱은 한 화면에서 다 받는다
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { signUpWithEmail } from "@/app/actions/emailAuth";
import { completeMemberSignup } from "@/app/actions/member";

export async function POST(req: NextRequest) {
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch {}
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "");
  const name = String(b.name || "").trim();
  const phone = String(b.phone || "").trim();
  if (!b.agreeTerms || !b.agreePrivacy) return NextResponse.json({ ok: false, error: "필수 약관 2개에 동의해 주세요." });
  if (!name) return NextResponse.json({ ok: false, error: "이름(실명)을 넣어 주세요." });
  if (phone.replace(/[^0-9]/g, "").length < 10) return NextResponse.json({ ok: false, error: "휴대폰 번호를 다시 확인해 주세요." });

  const r = await signUpWithEmail(email, password);
  if (!r.ok) return NextResponse.json(r);

  // 방금 만든 계정 찾기 — 회원 줄은 가입 순간 DB가 만든다
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });
  let userId = "";
  for (let i = 0; i < 5 && !userId; i++) {
    const { data } = await sb.from("members").select("id").ilike("email", email).maybeSingle();
    if (data?.id) userId = data.id;
    else await new Promise((res) => setTimeout(res, 300));
  }
  if (!userId) return NextResponse.json({ ok: true, partial: true, message: "가입됐어요. 로그인한 뒤 웹에서 이름·연락처를 마저 넣어 주세요." });

  const done = await completeMemberSignup({ userId, name, phone, email, marketingSms: !!b.marketingSms, marketingKakao: !!b.marketingKakao });
  if (!done.success) return NextResponse.json({ ok: true, partial: true, message: "가입됐어요. 이름·연락처 저장은 다시 해 주세요." });
  return NextResponse.json({ ok: true });
}
