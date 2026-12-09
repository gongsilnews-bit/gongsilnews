import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createClient as createSbClient } from "@supabase/supabase-js";

/**
 * 지금 공실뉴스에 로그인한 사람이 이 홈페이지(서브도메인)의 주인인가 (2026-12-09 사장님)
 *  홈페이지(buildon.gongsilnews.com)가 공실뉴스(gongsilnews.com)에 묻는다 — 같은 사이트라 로그인 쿠키가 따라온다
 *  답은 owner: true/false 뿐. 주인이면 홈페이지가 [관리자페이지] 단추와 공실뉴스 상세(등급 규칙 그대로)를 쓴다
 *  회원이 자기 도메인을 붙인 홈페이지는 쿠키가 안 따라와 늘 false — 손님 화면 그대로
 */
function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  let ok = false;
  try {
    const h = new URL(origin).hostname;
    ok = h === "gongsilnews.com" || h.endsWith(".gongsilnews.com") || h === "localhost" || h.endsWith(".localhost");
  } catch { ok = false; }
  return ok
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", Vary: "Origin", "Cache-Control": "private, no-store" }
    : { Vary: "Origin", "Cache-Control": "private, no-store" };
}

export async function GET(req: NextRequest) {
  const headers = corsHeaders(req);
  const sub = String(req.nextUrl.searchParams.get("sub") || "").toLowerCase();
  if (!/^[a-z0-9-]{2,63}$/.test(sub)) return NextResponse.json({ owner: false }, { headers });
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ owner: false }, { headers });
    const admin = createSbClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const { data: hs } = await admin.from("homepage_settings").select("owner_id").eq("subdomain", sub).maybeSingle();
    return NextResponse.json({ owner: !!hs && String(hs.owner_id) === String(user.id) }, { headers });
  } catch {
    return NextResponse.json({ owner: false }, { headers });
  }
}
