// 공실열람 지도 시세 — 전국 아파트·오피스텔을 매일 밤 차례로 (2026-11-03 사장님: 일단 아파트·오피스텔만)
//  크론 하나가 시각으로 자기 차례를 안다 (어디까지 했는지 따로 적지 않는다). 시각은 한국 시간.
//  ?mode=recent  새벽 2:00~6:55, 5분마다 60번 — 모든 시군구 × 아파트·오피스텔·빌라를 60 덩이로 나눠 최근 3개월만 (aptMap.syncRecent)
//                07:00~11:55 에 같은 것을 한 바퀴 더 (2026-11-04: 밤에 마포 등 30여 곳이 안 바뀌어 있었다 — 바뀐 것만 쓰니 두 번째는 가볍다)
//  ?mode=full    밤 0:00~1:55, 5분마다 24번 — 그날 차례인 시군구 하나씩 36개월 전체 (28일에 한 바퀴, aptMap.syncTrades)
//  손으로 시험: ?mode=recent&slot=3  ·  ?mode=full&slot=0&day=5  ·  ?mode=recent&lawd=11680&kind=offi
import { createClient as createSupabase } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { LAWD_NAMES, RECENT_MONTHS, infoRound, syncGeo, syncInfo, syncRecent, syncSupply, syncTrades, type Kind } from "@/utils/aptMap";
import { matchAuctions } from "@/utils/auctionMatch";

export const maxDuration = 300;

const JOBS: [string, Kind][] = Object.keys(LAWD_NAMES).flatMap((l) => [[l, "apt"], [l, "offi"]] as [string, Kind][]);
// 빌라는 최근 3개월만 매일 (2026-11-04 사장님: 빌라는 어떻게 갱신?) — 36개월 전체 다시 받기는 빌라 수가 많아 5분 안에 못 끝난다.
// 36개월 밖으로 나간 거래는 최근 갱신이 덜어 낸다
const RECENT_JOBS: [string, Kind][] = Object.keys(LAWD_NAMES).flatMap((l) => [[l, "apt"], [l, "offi"], [l, "villa"]] as [string, Kind][]);
const RECENT_SLOTS = 60; // 02:00~06:55 한 바퀴, 07:00~11:55 한 바퀴 더 (밤에 못 받은 곳 · 아침에 올라온 신고)
const FULL_DAYS = 28;

export async function GET(req: Request) {
  if (process.env.CRON_SECRET && req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "인증되지 않은 요청입니다." }, { status: 401 });
  }
  const params = new URL(req.url).searchParams;
  // ?mode=geo — 위치(좌표)가 빈 단지 채우기 (2026-11-05 사장님: "빌라도 다 해야지")
  //  낮 12:00~23:55 (크론이 쉬는 때) 30분마다 (2026-12-23 Vercel 요금 줄이기, 예전 5분). 아직 안 찾아본 빌라가 있는 시군구를 하나씩 골라 syncGeo (카카오 하루 한도에 걸리면 멈추고 다음에 이어서)
  if (params.get("mode") === "geo") return geoRound();
  const mode = params.get("mode") === "full" ? "full" : "recent";
  const kst = new Date(Date.now() + 9 * 3600_000);
  const min = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  const deadline = Date.now() + 270_000;

  let jobs: [string, Kind][];
  let slot: number;
  if (mode === "recent") {
    slot = params.has("slot") ? Number(params.get("slot")) : min >= 120 ? Math.floor((min - 120) / 5) % RECENT_SLOTS : -1;
    const per = Math.ceil(RECENT_JOBS.length / RECENT_SLOTS);
    jobs = slot >= 0 && slot < RECENT_SLOTS && min < 720 + (params.has("slot") ? 1440 : 0) ? RECENT_JOBS.slice(slot * per, slot * per + per) : [];
  } else {
    slot = params.has("slot") ? Number(params.get("slot")) : Math.floor(min / 5);
    const day = params.has("day") ? Number(params.get("day")) : kst.getUTCDate();
    const today = JOBS.filter((_, i) => i % FULL_DAYS === (day - 1) % FULL_DAYS);
    jobs = slot >= 0 && slot < today.length ? [today[slot]] : [];
  }

  // 손으로 한 곳만: ?mode=recent&lawd=11680&kind=offi
  const one = params.get("lawd");
  const k1 = params.get("kind");
  if (one && LAWD_NAMES[one]) jobs = [[one, k1 === "offi" ? "offi" : k1 === "villa" ? "villa" : "apt"]];

  // 두 번에 나눠 돈다 (2026-11-11 사장님: "왜 못 받은거야?" → "그렇게 해줘")
  //  예전엔 새 단지가 나오면 그 자리에서 세대수·단지 정보(건축물대장)를 남은 시간 끝까지 채워,
  //  같은 덩이 뒤 순서 지역이 "시간 부족"으로 매일 빠졌다 (용인 처인·기흥·수지, 의왕 등)
  //  1) 덩이 안 모든 곳의 실거래 먼저  2) 남는 시간에만 경매 맞추기 · 위치 · 평형 · 단지 정보 — 못 채운 것은 다음 회차·낮 채우기가 이어 간다
  const done: Record<string, unknown>[] = [];
  const later: Record<string, unknown>[] = [];
  for (const [lawd, kind] of jobs) {
    if (Date.now() > deadline - 20_000) { done.push({ lawd, kind, skipped: "시간 부족" }); continue; }
    const r: Record<string, unknown> = { lawd, kind, name: LAWD_NAMES[lawd] };
    try {
      const t = mode === "full" ? await syncTrades(lawd, kind) : await syncRecent(lawd, kind, RECENT_MONTHS);
      r.trades = t;
      later.push(r);
    } catch (e) {
      r.error = e instanceof Error ? e.message : String(e);
    }
    done.push(r);
  }
  // 2) 남는 시간 — 경매 맞추기(가볍다)를 먼저 다 하고, 그다음 위치·평형·정보
  for (const r of later) {
    if (Date.now() > deadline - 20_000) break;
    if (r.kind === "apt" && mode === "recent") r.auctions = await matchAuctions(String(r.lawd)).catch((e) => ({ error: e instanceof Error ? e.message : String(e) })); // 경매·공매 → 단지 (하루 한 번)
  }
  // 새 단지가 생긴 곳(또는 36개월 전체를 받은 날) 먼저, 남으면 나머지 — 지난 회차에 시간이 모자라 못 채운 단지도
  //  여기서 이어 채운다 (새 단지는 다음 회차엔 "새"로 안 잡히므로). 채울 게 없는 곳은 조회 몇 번으로 바로 끝난다.
  //  이미 찾은 단지는 다시 찾지 않는다
  const isNew = (r: Record<string, unknown>) => mode === "full" || Number((r.trades as { added?: number } | undefined)?.added) > 0;
  for (const r of [...later.filter(isNew), ...later.filter((x) => !isNew(x))]) {
    if (Date.now() > deadline - 20_000) { if (isNew(r)) r.fill = "다음에"; continue; }
    const lawd = String(r.lawd);
    try {
      r.geo = await syncGeo(lawd, deadline);
      if (r.kind !== "villa") { // 빌라는 위치만 (평형·단지 정보는 아파트·오피스텔만)
        r.supply = await syncSupply(lawd, deadline);
        r.info = await syncInfo(lawd, deadline);
      }
    } catch (e) {
      r.fillError = e instanceof Error ? e.message : String(e); // 채우기 실패는 실거래 받기 실패로 세지 않는다
    }
  }
  // 회차 기록 (2026-11-09 사장님: "확인 몇 곳 → 바뀐 몇 곳 · 실패" 를 AI 비서실에서 보게) — 온비드처럼 agent_chats 에 한 줄
  if (mode === "recent" && jobs.length) {
    const log = done.map((d) => {
      const t = d.trades as { complexes?: number; written?: number; fresh?: number } | undefined;
      return { l: d.lawd, k: d.kind, c: t?.complexes ?? null, w: t?.written ?? null, f: t?.fresh ?? null, ...(d.error ? { e: String(d.error).slice(0, 120) } : {}), ...(d.skipped ? { s: 1 } : {}) };
    });
    const sb = createSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    await sb.from("agent_chats").insert({ channel_id: "apt_sync_log", role: "agent", content: JSON.stringify({ mode, slot, total: RECENT_JOBS.length, manual: params.has("slot") || Boolean(one), jobs: log }) }).then(() => null, () => null);
  }
  // 찜한 단지·부동산 새 소식 🔔 (새 실거래·공실·기사 — 같은 알림은 한 번만, utils/starAlerts)
  // 새 실거래 알림은 한 바퀴가 끝날 때만 (06:55 · 11:55 — 하루 두 번, 회원이 많아도 가볍게). 공실·기사 알림은 올라오는 그때 따로
  const alerts = mode === "recent" && slot === RECENT_SLOTS - 1 ? await import("@/utils/starAlerts").then(async (m) => ({ sent: await m.alertTrades(14), pruned: await m.pruneNotifications(90) })).catch(() => null) : null;
  return NextResponse.json({ success: true, mode, slot, jobs: jobs.length, done, alerts });
}

/* 위치가 빈 단지 채우기 — 빌라를 먼저, 다 채우면 할 일이 없어 바로 끝난다 */
async function geoRound() {
  const deadline = Date.now() + 270_000;
  const sb = createSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const done: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  while (Date.now() < deadline - 20_000) {
    const { data } = await sb.from("apt_complexes").select("lawd_cd").eq("kind", "villa").is("geo_tried_at", null).limit(1);
    const lawd = String(data?.[0]?.lawd_cd || "");
    if (!lawd || !LAWD_NAMES[lawd] || seen.has(lawd)) break; // 남은 게 없거나, 같은 곳이 또 나오면(못 나아감) 이번엔 그만
    seen.add(lawd);
    const g = await syncGeo(lawd, deadline - 10_000);
    done.push({ lawd, name: LAWD_NAMES[lawd], ...g });
    if ("limited" in g && g.limited) break; // 카카오 하루 한도 — 자정에 풀린다
    if (!g.found && !g.missed) break;
    if (g.found + g.missed >= 500) seen.delete(lawd); // 한 번에 500곳까지라 아직 남았다 — 같은 곳을 이어서
  }
  const { count } = await sb.from("apt_complexes").select("id", { count: "exact", head: true }).eq("kind", "villa").is("geo_tried_at", null);
  // 위치를 다 채웠으면 남는 시간에 단지 정보(세대수·용적률·건폐율…) 빈 곳 채우기 (2026-11-05 사장님: "건축물대장부터 하자")
  //  5분마다 25곳 — 공공데이터포털 하루 한도 안에서 (12시간 × 25곳 × 약 2번 호출)
  //  한도에 걸리면 저절로 멈추고(찾아본 표시도 안 남김) 다음 날 이어서 — 그래서 넉넉히 40곳 (2026-11-09)
  const info = !count ? await infoRound(deadline - 10_000, 40) : null;
  return NextResponse.json({ success: true, mode: "geo", done, left: count, info });
}
