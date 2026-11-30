// 앱 기자 화면 (2026-11-30 사장님: 앱에서 기자를 누르면 모바일 웹으로 넘어가지 말고 앱 안에서)
//  GET ?id=<회원 id> (+ 선택 Authorization: Bearer <토큰>)
//   → { success, profile, agency, sns, tabs, articles(+tab), counts: { sub, cheer }, me: { subscribed, cheered } }
//  모바일 웹 /m/reporter/[id] 와 같은 자료 — 프로필(getAuthorProfileById) · 사무소(getAgencyInfo) · 발행 기사 · 구독·응원 수
//  공실 목록은 앱이 직접 읽는다 (앱 부동산 화면과 같은 방식)
import { NextRequest, NextResponse } from "next/server";
import { getAuthorProfileById } from "@/app/actions/article";
import { getAgencyInfo } from "@/app/actions/vacancy";
import { getCheerCount, getCheerStatus, getSubscriptionCount, getSubscriptionStatus } from "@/app/actions/subscription";
import { inReporterTab, reporterTabs } from "@/utils/reporterTabs";
import { adminDb, whoAmI } from "../auth";

const ID = /^[0-9a-f-]{36}$/i;

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!ID.test(id)) return NextResponse.json({ success: false, error: "기자를 찾지 못했습니다." }, { status: 404 });

  const [pRes, agRes, me] = await Promise.all([getAuthorProfileById(id), getAgencyInfo(id), whoAmI(req).catch(() => null)]);
  const p: any = pRes.success ? pRes.data : null;
  if (!p) return NextResponse.json({ success: false, error: "기자를 찾지 못했습니다." }, { status: 404 });
  const ag: any = agRes.success ? agRes.data : null;

  const { data: arts } = await adminDb().from("articles")
    .select("id, article_no, section1, section2, title, subtitle, thumbnail_url, youtube_url, published_at, created_at, author_name")
    .eq("author_id", id).eq("is_deleted", false).eq("status", "APPROVED")
    .or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`)
    .order("published_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false })
    .limit(500);

  const [sub, cheer, subd, cheered] = await Promise.all([
    getSubscriptionCount(id), getCheerCount(id),
    me ? getSubscriptionStatus(id, me.user.id) : Promise.resolve(null),
    me ? getCheerStatus(id, me.user.id) : Promise.resolve(null),
  ]);

  const links = p.sns_links && typeof p.sns_links === "object" ? p.sns_links : {};
  const sns = Object.keys(links)
    .filter((k) => k !== "api_info" && k !== "api_list" && links[k]?.url)
    .map((k) => { const u = String(links[k].url); return { key: k, url: u.startsWith("http") ? u : `https://${u}` }; });

  // 분류 탭 — 모바일 웹 기자 페이지와 같은 함수 (utils/reporterTabs). 기사마다 들어가는 탭 하나를 붙여 준다
  const list = arts || [];
  const tabs = reporterTabs(list);
  const articles = list.map((a) => ({ ...a, tab: tabs.find((t) => t.key !== "all" && inReporterTab(a, t.key))?.key || null }));

  const role = String(p.role || "");
  return NextResponse.json({
    success: true,
    profile: {
      id: p.id, name: p.name || "", photo: p.profile_image_url || null, phone: p.phone || "",
      companyName: p.company_name || "", role,
      // 이름 옆 딱지 — 모바일 웹과 같은 규칙
      badge: ag ? "부동산" : p.business_type || (role === "BIZ" ? "세무" : role === "REALTOR" ? "부동산" : "기자"),
      intro: ag?.intro || p.introduction || "",
      introHead: ag?.intro || role === "REALTOR" ? "부동산 소개" : role === "BIZ" ? "업체 소개" : "기자 소개",
    },
    agency: ag ? {
      name: ag.name || ag.agency_name || p.name || "", ceo: ag.ceo_name || ag.representative || p.name || "",
      regNum: ag.reg_num || ag.registration_number || "", address: [ag.address, ag.address_detail].filter(Boolean).join(" "),
      phone: ag.phone || "",
    } : null,
    sns,
    tabs,
    articles,
    counts: { sub: sub.count || 0, cheer: cheer.count || 0 },
    me: { login: !!me, subscribed: !!subd?.subscribed, cheered: !!cheered?.cheered },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
