import { NextResponse, type NextRequest } from "next/server";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";
import { siteKakaoKey } from "@/app/sites/[subdomain]/theme";

/**
 * 회원 홈페이지의 카카오 JavaScript 키 (2026-12-02) — 카톡 공유를 그 부동산 카카오 앱으로 보내려고
 *  JavaScript 키는 원래 홈페이지에 드러나는 공개용이라 내려줘도 된다. 없으면 ""
 */
export async function GET(req: NextRequest) {
  const sub = String(req.nextUrl.searchParams.get("sub") || "").toLowerCase();
  if (!/^[a-z0-9-]{2,63}$/.test(sub)) return NextResponse.json({ key: "" });
  const res = await getHomepageSettingsBySubdomain(sub).catch(() => null);
  const key = res && res.success ? siteKakaoKey((res.data as any)?.settings?.intake) : "";
  return NextResponse.json({ key }, { headers: { "Cache-Control": "public, max-age=300" } });
}
