// MCP 보호 자원 정보 (RFC 9728) — AI 가 "어디서 로그인하나"를 여기서 읽는다
//  /.well-known/oauth-protected-resource(/api/mcp) 주소로 들어온다 (next.config.ts rewrites)
//  로그인 서버 = 공실뉴스 Supabase Auth (OAuth 2.1 서버, 대시보드 Authentication › OAuth Server 에서 켬)
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const supabase = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  return NextResponse.json(
    {
      resource: `${proto}://${host}/api/mcp`,
      authorization_servers: [`${supabase}/auth/v1`],
      bearer_methods_supported: ["header"],
      resource_name: "공실뉴스",
      resource_documentation: `${proto}://${host}`,
    },
    { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } },
  );
}
