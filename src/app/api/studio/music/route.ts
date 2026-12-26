import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getExtensionMember } from "@/utils/extensionMember";

/**
 * 음악만들기 — 우리 서버가 작곡해 준다 (2026-12-26 사장님: "우리 서버에서 제공하고", "수노와 같은 작곡 기능")
 *  엔진: 구글 Lyria 4 (GEMINI_API_KEY, 서버에만). 부를 때마다 한 곡 — 화면은 두 번 불러 두 곡을 들려준다.
 *  포인트는 잔액 하나에서, 곡마다 (point_settings.ai_music_per_song, 없으면 200). 먼저 잡아 두고 실패하면 그대로 돌려준다
 *   — 두 곡을 한꺼번에 부르므로 뒤에 빼면 잔액보다 많이 만들어질 수 있다. 장부(point_transactions)는 완성된 곡만 한 줄.
 *  GET  → { ready, rate, balance }
 *  POST { mode, idea, lyrics, styles[], voice, seconds, title, batch } → 첫 줄 JSON { lyrics, mime, cost, left } + 줄바꿈 + 소리 파일
 *   (한 곡이 4.5MB 를 넘을 수 있어 흘려보낸다)
 */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" };
const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });
const say = (body: object, status = 200) => NextResponse.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store" } });
const fail = (error: string, status: number, more: object = {}) => say({ success: false, error, ...more }, status);

async function rate() {
  const { data } = await db().from("point_settings").select("value").eq("key", "ai_music_per_song").maybeSingle();
  const v = data ? Number(data.value) : NaN;
  return Number.isFinite(v) && v >= 0 ? Math.round(v) : 200;
}

/** 잔액 바꾸기 — 읽은 잔액이 그대로일 때만 쓴다. 빼는데 모자라면 null */
async function move(memberId: string, diff: number): Promise<number | null> {
  const s = db();
  for (let i = 0; i < 12; i++) {
    const { data: m, error } = await s.from("members").select("point_balance").eq("id", memberId).maybeSingle();
    if (error) throw new Error("포인트를 확인하지 못했어요. 잠시 뒤 다시 해 주세요.");
    const bal = Number(m?.point_balance) || 0;
    if (bal + diff < 0) return null;
    if (!diff) return bal;
    const { data: done } = await s.from("members").update({ point_balance: bal + diff }).eq("id", memberId).eq("point_balance", bal).select("id");
    if (done?.length) return bal + diff;
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 150));
  }
  throw new Error("포인트 처리가 몰렸어요. 잠시 뒤 다시 해 주세요.");
}

const VOICE: Record<string, string> = { female: "a female vocalist", male: "a male vocalist", duet: "a male and female duet", choir: "a warm group choir", child: "a bright youthful voice" };
const cut = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

function promptOf(b: Record<string, unknown>) {
  const sec = Math.max(45, Math.min(240, Number(b.seconds) || 120));
  const styles = (Array.isArray(b.styles) ? b.styles : []).map((x) => cut(x, 60)).filter(Boolean).slice(0, 8).join(", ");
  const idea = cut(b.idea, 600), lyrics = cut(b.lyrics, 3000), title = cut(b.title, 60);
  const inst = b.mode === "inst";
  if (!idea && !styles && !lyrics) return null;
  const out = [`Create a ${sec}-second original piece of music.`];
  if (styles) out.push(`Style: ${styles}.`);
  if (idea) out.push(`What the member asked for (may be in Korean): ${idea}`);
  if (inst) out.push("Instrumental only, no vocals, no speech, no humming.");
  else {
    out.push(`Sung in natural, clearly pronounced Korean by ${VOICE[String(b.voice)] || "the vocalist that fits best"}, unless the request names another language.`);
    if (title) out.push(`Song title: ${title}`);
    if (lyrics) out.push(`Use exactly these lyrics, unchanged:\n\n${lyrics}`);
    else out.push("Write original Korean lyrics with a verse and a memorable chorus.");
  }
  return out.join("\n");
}

type Block = { type?: string; data?: string; text?: string; mime_type?: string };
function errOf(status: number, body: { error?: { code?: string | number; message?: string } } | null) {
  const code = String(body?.error?.code || "");
  if (/prohibited|recitation|safety|blocklist|blocked/i.test(code)) return ["이 내용으로는 만들 수 없어요. 가수·노래 이름이나 기존 가사가 들어 있으면 빼고 다시 해 주세요.", 422] as const;
  // 우리 계정 사정(잔액·키·한도)은 회원에게 회사 이름 없이. 자세한 것은 서버 기록에
  if (status === 402 || status === 401 || status === 403) return ["음악만들기 준비 중이에요. 공실뉴스에 문의해 주세요.", 503] as const;
  if (status === 429) return ["요청이 몰렸어요. 잠시 뒤 다시 해 주세요.", 429] as const;
  if (status === 400) return ["이 내용으로는 만들지 못했어요. 설명을 조금 바꿔 다시 해 주세요.", 422] as const;
  return ["곡을 만들지 못했어요. 잠시 뒤 다시 해 주세요.", 502] as const;
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest) {
  const member = await getExtensionMember(req);
  if (!member) return fail("로그인이 필요해요.", 401);
  const [r, m] = await Promise.all([rate(), db().from("members").select("point_balance").eq("id", member.id).maybeSingle()]);
  return say({ success: true, ready: Boolean(process.env.GEMINI_API_KEY), rate: r, balance: Number(m.data?.point_balance) || 0 });
}

export async function POST(req: NextRequest) {
  const member = await getExtensionMember(req);
  if (!member) return fail("로그인이 필요해요.", 401);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail("음악만들기 준비 중이에요.", 503);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const input = promptOf(b);
  if (!input) return fail("어떤 음악인지 한 줄이라도 적어 주세요.", 400);

  const cost = await rate();
  let left: number | null;
  try { left = await move(member.id, -cost); } catch (e) { return fail(e instanceof Error ? e.message : String(e), 503); }
  if (left === null) return fail(`포인트가 모자라요. 한 곡에 ${cost.toLocaleString("ko-KR")}P예요.`, 402, { points: true });
  const refund = () => move(member.id, cost).catch((e) => console.error("[음악만들기] 포인트 돌려주기 실패", member.id, cost, e));

  let audio: Buffer, mime = "audio/mpeg", text = "";
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "x-goog-api-key": key, "Api-Revision": "2026-05-20", "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.MUSIC_MODEL || "lyria-4", input }),
      signal: AbortSignal.timeout(270_000), // 서버가 끊기기(300초) 전에 멈춰야 포인트를 돌려줄 수 있다
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      console.error("[음악만들기]", r.status, JSON.stringify(j?.error || {}).slice(0, 400));
      await refund();
      if (member.plan === "admin" && r.status === 402) return fail("서버 Gemini 키의 선불 잔액이 떨어졌어요. 구글 AI 스튜디오에서 충전하면 바로 돼요. (이 안내는 최고관리자에게만 보여요. 포인트는 빠지지 않았어요)", 503);
      const [msg, st] = errOf(r.status, j);
      return fail(msg, st);
    }
    const blocks: Block[] = (j?.steps || []).filter((x: { type?: string }) => x.type === "model_output").flatMap((x: { content?: Block[] }) => x.content || []);
    const a = blocks.filter((x) => x.type === "audio" && x.data).pop();
    if (!a?.data) {
      console.error("[음악만들기] 소리 없음", JSON.stringify(j).slice(0, 400));
      await refund();
      return fail("곡을 만들지 못했어요. 설명을 조금 바꿔 다시 해 주세요.", 502);
    }
    audio = Buffer.from(a.data, "base64");
    mime = a.mime_type || mime;
    text = blocks.filter((x) => x.type === "text").map((x) => x.text || "").join("\n").trim();
  } catch (e) {
    console.error("[음악만들기]", e);
    await refund();
    return fail("시간이 너무 오래 걸려 멈췄어요. 포인트는 빠지지 않았어요.", 504);
  }

  const batch = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(b.batch || "")) ? String(b.batch) : null;
  if (cost > 0) {
    const { error } = await db().from("point_transactions").insert({ member_id: member.id, type: "SPEND", amount: cost, reason: "음악만들기 1곡", balance_after: left, reference_id: batch });
    if (error) console.error("[음악만들기] 장부 쓰기 실패", member.id, cost, error.message);
  }
  const head = Buffer.from(JSON.stringify({ lyrics: b.mode === "inst" ? "" : cut(b.lyrics, 3000) || text, mime, cost, left }) + "\n", "utf8");
  const all = Buffer.concat([head, audio]);
  let at = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(c) {
      if (at >= all.length) return c.close();
      c.enqueue(new Uint8Array(all.subarray(at, (at += 256 * 1024))));
    },
  });
  return new NextResponse(stream, { headers: { ...CORS, "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
}
