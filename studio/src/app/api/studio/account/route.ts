import { NextResponse } from "next/server";

/**
 * 공실뉴스studio 회원가입·이메일 찾기·비밀번호 찾기 (2026-12-21 사장님 "회원가입 ID 찾기 비밀번호 찾기도 만들어야지")
 *  공실뉴스 통합회원이라 공실뉴스 사이트의 것을 그대로 부른다 — 가입 마무리(이름·휴대폰·약관)·임시 비밀번호 메일까지 한 곳에서
 *  POST { action: "signup" | "find" | "reset", ... }
 */
const SITE = (process.env.STUDIO_SITE_URL || "https://www.gongsilnews.com").replace(/\/$/, "");
const PROVIDER: Record<string, string> = { google: "구글", kakao: "카카오", email: "이메일" };

export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (k: string) => String(b[k] ?? "").trim();
  try {
    if (b.action === "signup") {
      const r = await fetch(`${SITE}/api/auth/email-signup`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: s("email"), password: String(b.password ?? ""), name: s("name"), phone: s("phone"),
          agreeTerms: !!b.agreeTerms, agreePrivacy: !!b.agreePrivacy, marketingSms: !!b.marketingSms, marketingKakao: !!b.marketingKakao,
        }),
      });
      return NextResponse.json(await r.json());
    }
    if (b.action === "find") {
      if (!s("name") || s("phone").replace(/[^0-9]/g, "").length < 10) return NextResponse.json({ found: false, error: "이름과 휴대폰 번호를 넣어 주세요." });
      const r = await fetch(`${SITE}/api/find-account?name=${encodeURIComponent(s("name"))}&phone=${encodeURIComponent(s("phone"))}`);
      const d = (await r.json()) as { found?: boolean; email?: string; provider?: string; others?: { email: string; provider: string }[] };
      if (!d.found) return NextResponse.json({ found: false });
      const one = (e?: string, p?: string) => ({ email: e || "", provider: PROVIDER[p || ""] || p || "" });
      return NextResponse.json({ found: true, list: [one(d.email, d.provider), ...(d.others || []).map((o) => one(o.email, o.provider))] });
    }
    if (b.action === "reset") {
      const r = await fetch(`${SITE}/api/auth/temp-password`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: s("email") }),
      });
      return NextResponse.json(await r.json());
    }
    return NextResponse.json({ ok: false, error: "알 수 없는 요청이에요." }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "공실뉴스에 연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요." });
  }
}
