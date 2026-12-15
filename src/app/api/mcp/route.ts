// 공실뉴스 MCP 출입문 (2026-12-15 · 계획서 docs/2026-12-15_gongsilnews_mcp_plan.md)
//  ChatGPT·Claude 등 MCP 를 아는 AI 가 모두 이 주소 하나로 들어온다 — AI 마다 따로 만들지 않는다.
//  · 규격: MCP Streamable HTTP, 상태 없음(요청마다 JSON 으로 바로 답함, 흘려보내기 없음)
//  · 로그인: Supabase OAuth 2.1 서버가 준 토큰(Authorization: Bearer). 토큰이 없으면 401 + 어디서 로그인하는지 알려 줌
//    → AI 가 공실뉴스 로그인 창(/oauth/consent)을 띄운다
//  · 회원 확인은 앱 API 와 같은 whoAmI
import { NextRequest, NextResponse } from "next/server";
import { whoAmI } from "../app/auth";
import { TOOLS, runTool, type Me } from "./tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INSTRUCTIONS = [
  "공실뉴스(gongsilnews.com) 회원의 공실(빈 부동산 매물)을 등록·관리하는 도구입니다.",
  "순서: find_address 로 주소 확인 → preview_vacancy 로 정리표 보여 주기 → 빠진 필수 항목만 물어보기 → 회원이 '올려'라고 하면 create_vacancy.",
  "회원이 말하지 않은 값은 지어내지 말고 비워 두세요. 면적은 ㎡로 씁니다(평으로 말하면 ㎡로 바꿔 보여 주기). 금액은 만원 단위 숫자로 넘깁니다.",
  "입주가능일은 즉시입주(공실) · 날짜 · 'YYYY년 M월 초순/중순/하순' 세 가지 꼴만 됩니다.",
  "사진이 없어도 바로 등록되고, 등록 뒤 사진 넣기 링크를 안내하세요.",
  "수정·광고 끄기(계약 완료)도 바뀌는 내용을 먼저 보여 주고 확인받은 뒤에 하세요.",
].join("\n");

const originOf = (req: NextRequest) => {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
};

const unauthorized = (req: NextRequest) =>
  new NextResponse(JSON.stringify({ error: "unauthorized", error_description: "공실뉴스 로그인이 필요합니다." }), {
    status: 401,
    headers: {
      "Content-Type": "application/json",
      "WWW-Authenticate": `Bearer resource_metadata="${originOf(req)}/.well-known/oauth-protected-resource/api/mcp"`,
    },
  });

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method?: string; params?: any };
const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(msg: Rpc, ctx: { me: Me; origin: string; token: string }) {
  const { id, method, params } = msg;
  switch (method) {
    case "initialize":
      return ok(id, {
        protocolVersion: typeof params?.protocolVersion === "string" ? params.protocolVersion : "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "gongsilnews", title: "공실뉴스", version: "1.0.0" },
        instructions: INSTRUCTIONS,
      });
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS });
    case "tools/call": {
      const name = String(params?.name || "");
      if (!TOOLS.some((t) => t.name === name)) return fail(id, -32602, `없는 도구: ${name}`);
      try {
        const r = await runTool(name, params?.arguments || {}, ctx);
        const content = [{ type: "text", text: r.text + (r.data !== undefined ? `\n\n${JSON.stringify(r.data, null, 2)}` : "") }];
        return ok(id, { content, ...(r.data !== undefined && !Array.isArray(r.data) ? { structuredContent: r.data } : {}), isError: !!r.isError });
      } catch (e) {
        return ok(id, { content: [{ type: "text", text: `오류: ${e instanceof Error ? e.message : String(e)}` }], isError: true });
      }
    }
    default:
      return fail(id, -32601, `지원하지 않는 요청: ${method}`);
  }
}

export async function POST(req: NextRequest) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const me = token ? await whoAmI(req) : null;
  if (!me) return unauthorized(req);

  let body: Rpc | Rpc[];
  try { body = await req.json(); } catch { return NextResponse.json(fail(null, -32700, "JSON 이 아닙니다."), { status: 400 }); }

  const ctx = { me: me as unknown as Me, origin: originOf(req), token };
  const list = Array.isArray(body) ? body : [body];
  const answers = [];
  for (const m of list) {
    if (m?.id === undefined || m?.id === null) continue; // 알림(notifications/…)은 답이 없다
    answers.push(await handle(m, ctx));
  }
  if (!answers.length) return new NextResponse(null, { status: 202 });
  return NextResponse.json(Array.isArray(body) ? answers : answers[0], { headers: { "Cache-Control": "no-store" } });
}

// 흘려보내기(SSE)는 쓰지 않는다 — 규격대로 405
export async function GET(req: NextRequest) {
  if (!req.headers.get("authorization")) return unauthorized(req);
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
