/* eslint-disable @typescript-eslint/no-explicit-any */
// 안드로이드 앱 [SNS 올리기] (2026-11-22 사장님: 공실을 앱에서 인스타그램·스레드·페이스북으로)
//  웹 뉴스·SNS자동화와 같은 계산(utils/studio-web/writer.ts)을 그대로 쓴다 → 같은 질문·같은 글 모양·같은 글 끝 출처
//  글은 회원 본인 ChatGPT·Gemini 가 쓴다 (서버 AI 안 씀 — 회원 글쓰기 원칙). 서버는 질문을 만들고 답을 나눌 뿐.
//  한도는 아직 두지 않는다 (2026-11-22 사장님: "한도는 일단 만들지 마봐")
//
//  POST { op: "prompt", vacancy, only? }   → { prompt, keys, vacancy }   vacancy = 앱이 만든 매물 정보 { vacancyId, title, priceText, fields, themes, infra, images }
//  POST { op: "parse", text, keys, vacancy } → { channels: { instagram|threads|facebook: { text, posts, media } }, miss }
import { NextRequest, NextResponse } from "next/server";
import { studioWebOp } from "@/utils/studio-web/writer";
import { vacancyListing } from "@/utils/vacancyListing";
import { myVacancy, no, whoAmI } from "../auth";

export const runtime = "nodejs";

const SITE = "https://www.gongsilnews.com";
const CHANNELS = ["instagram", "threads", "facebook"];
// 웹 처음 문체와 같게 (StudioSnsPanel defaultTone): 인스타 체크체 · 스레드 스레드감성 · 페북 동네소식체, 인스타 끝맺음 DM
const TONE = { instagram: "check", threads: "thread", facebook: "local", igEnd: "dm" };

/* 앱 스레드는 글 1편 — 이어 쓰기 없이 한 번에 복사·붙여넣기 (2026-11-30 사장님, 웹·확장은 이어 쓰기 그대로)
   스레드 글 하나는 500자까지. 끝에 붙는 매물 정보 + 물건 상세 링크 + 법정 표시(약 310자)가 같은 글에 들어가게 본문은 170자 이내 (12-14),
   "이 동네 다른 집 보기" 줄은 앱 스레드에서 뺀다 (본문 자리를 위해 — 법정 표시·상세 링크는 꼭 남김) */
function oneThreadPrompt(prompt: string) {
  const first = /- posts 첫 글: 450자 이내[^\n]*/;
  const more = /- 이어 쓰기 글 0~2개[^\n]*\n?/;
  if (!first.test(prompt)) return prompt + "\n\n[스레드 — 앱] posts 에는 글 하나만 넣고 170자 이내로 쓰십시오. 이어 쓰기 글은 쓰지 마십시오.";
  return prompt
    .replace(first, "- posts 글 하나만: 170자 이내 (이어 쓰기 없이 한 번에 올립니다. 글 끝에 매물 정보·상세 링크·중개사무소 출처가 300자 넘게 붙어서 스레드 500자를 넘지 않게). 이것만 읽어도 무엇이 어디에 얼마로 나왔는지 알 수 있게")
    .replace(more, "- 이어 쓰기 글은 쓰지 마십시오. posts 에는 항목 하나만 넣습니다\n");
}
// 홈페이지 링크 줄(추천 매물 보기 · 이 동네 매물 더 보기 · 내 집 내놓기, 2026-12-03) — 예전 모양도 함께 뺀다
const HOME_LINE = /\n*▶ (?:추천 매물 보기|이 동네 매물 더 보기|이 동네 다른 집 보기(?: · 내 집 내놓기)?|내 집 내놓기)\n\S+/g;
/* 앱 스레드는 500자 한 편 — 매물 필수 정보(표시·광고)는 지키되 한두 줄로 (2026-12-14 사장님 회의: 579자로 넘쳐서)
   "· 관리비: 없음" 처럼 한 줄에 하나씩 → "매매 · 58억 · 관리비 없음 · 115.7㎡ / 105.8㎡ · 5층/15층 · 방3 욕실2 …" 한 덩어리
   항목은 하나도 빼지 않는다. 그래도 넘치면 해시태그를 뒤에서부터 뺀다. 상세 링크·중개사무소 출처(연락처)는 끝까지 남긴다 */
const THREADS_MAX = 500;
const FACT_LINE = /^· ([^:\n]{1,20}): (.+)$/;
function factShort(label: string, value: string) {
  const v = value.trim();
  if (/^(소재지|매물종류|물건종류|거래형태|금액|가격|방향)$/.test(label) || /면적/.test(label)) return v;
  if (/층/.test(label)) return v.replace(/\s*\/\s*/g, "/");
  if (/방.*욕실|방.*화장실/.test(label)) {
    const m = v.match(/(\d+)\D+(\d+)/);
    return m ? `방${m[1]} 욕실${m[2]}` : `방/욕실 ${v}`;
  }
  if (/준공|사용승인/.test(label)) return /^\d{4}/.test(v) ? `${v} 준공` : `준공 ${v}`;
  if (/주차/.test(label)) return `주차 ${v}`;
  if (/입주/.test(label)) return `입주 ${v}`;
  return `${label} ${v}`;
}
function compactFacts(text: string) {
  const lines = text.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!FACT_LINE.test(lines[i])) { out.push(lines[i]); continue; }
    let j = i;
    while (j < lines.length && FACT_LINE.test(lines[j])) j++;
    if (j - i < 2) { out.push(lines[i]); continue; } // 한 줄짜리 글머리는 매물 정보 덩어리가 아님
    out.push(lines.slice(i, j).map((l) => { const m = l.match(FACT_LINE)!; return factShort(m[1], m[2]); }).join(" · "));
    i = j - 1;
  }
  return out.join("\n");
}
function trimTags(text: string) {
  let t = text;
  while (t.length > THREADS_MAX) {
    const m = t.match(/[ \t]*#[^\s#]+(?![\s\S]*#[^\s#]+)/); // 맨 뒤 해시태그 하나
    if (!m || m.index == null) break;
    t = (t.slice(0, m.index) + t.slice(m.index + m[0].length)).replace(/\n{3,}/g, "\n\n").trim();
  }
  return t;
}
/** 해시태그를 다 빼도 500자를 넘으면 — 맨 앞 본문(AI 글)의 마지막 문장부터 줄인다 (2026-12-14 사장님: 504/500자)
 *  매물 정보(· 줄)·링크(▶)·부동산 연락처 등 뒤쪽 고정 부분은 건드리지 않는다 */
function trimBody(text: string) {
  if (text.length <= THREADS_MAX) return text;
  const cut = text.search(/\n(?:· |▶ )/);
  if (cut <= 0) return text.slice(0, THREADS_MAX - 1) + "…";
  let body = text.slice(0, cut).trimEnd();
  const tail = text.slice(cut);
  while (body.length + tail.length > THREADS_MAX) {
    const parts = body.split(/(?<=[.!?。…다요])\s+/);
    if (parts.length > 1) { parts.pop(); body = parts.join(" ").trimEnd(); continue; }
    const room = THREADS_MAX - tail.length - 1;
    body = room > 20 ? body.slice(0, room).trimEnd() + "…" : body;
    break;
  }
  return (body + tail).slice(0, THREADS_MAX);
}

function oneThread(c: { posts?: string[]; text?: string }) {
  const joined = (Array.isArray(c.posts) && c.posts.length ? c.posts : [String(c.text || "")])
    .map((x) => String(x || "").replace(HOME_LINE, "").trim()).filter(Boolean).join("\n\n");
  const all = trimBody(trimTags(compactFacts(joined)));
  return { posts: all ? [all] : [], text: all };
}

/** 글 끝 출처 (웹 fetchListing 과 같은 모양) */
async function listingOf(id: string, uid: string) {
  const l = await vacancyListing(id, uid);
  if (!l) return null;
  return { detailUrl: `${SITE}${l.detailPath}`, location: l.location, propertyType: l.propertyType, tradeType: l.tradeType, owner: l.owner, capturedAt: new Date().toISOString() };
}

/** 앱이 보낸 매물 정보 — 필요한 칸만, 글의 주인공(중개사무소 이름)은 서버가 붙인다 (웹 analyze 와 같다) */
function cleanVacancy(v: any, listing: any) {
  const s = (x: unknown) => String(x ?? "").trim();
  const out: any = {
    vacancyId: s(v?.vacancyId),
    title: s(v?.title),
    priceText: s(v?.priceText),
    fields: (Array.isArray(v?.fields) ? v.fields : []).filter((f: any) => f && s(f.label) && s(f.value)).map((f: any) => ({ label: s(f.label), value: s(f.value) })),
    themes: (Array.isArray(v?.themes) ? v.themes : []).map(s).filter(Boolean),
    infra: s(v?.infra),
    images: (Array.isArray(v?.images) ? v.images : []).map(s).filter((u: string) => /^https?:\/\//.test(u)),
    url: listing?.detailUrl || "",
  };
  const o = listing?.owner;
  if (o?.type === "agency" && o.name) { out.office = o.name; if (o.homepage) out.homepage = o.homepage; }
  else if (o?.type === "general" && o.name) out.landlord = o.name;
  return out;
}

export async function POST(req: NextRequest) {
  const me = await whoAmI(req);
  if (!me) return no("로그인이 필요합니다.", 401);
  const b = await req.json().catch(() => ({} as any));
  const id = String(b?.vacancy?.vacancyId || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return no("공실 번호가 올바르지 않습니다.");
  if (!(await myVacancy(me.db, id, me.user.id, me.isAdmin))) return no("내가 등록한 공실만 올릴 수 있어요.", 403);

  try {
    const listing = await listingOf(id, me.user.id);
    if (!listing) return no("공실을 찾지 못했습니다.", 404);
    const vacancy = cleanVacancy(b.vacancy, listing);
    if (!vacancy.fields.length) return no("공실 정보를 읽지 못했습니다. 다시 열어 주세요.");

    if (b.op === "prompt") {
      const only = (Array.isArray(b.only) ? b.only : []).filter((c: unknown) => typeof c === "string" && CHANNELS.includes(c));
      const P = studioWebOp("allPrompt", { vacancy, want: { sns: true }, tone: TONE, snsOnly: only }) as any;
      const wantsThreads = !only.length || only.includes("threads");
      // 질문이 6천 자라 AI(특히 Gemini)가 끝까지 읽고 형식을 잊고 평범한 글로 답하는 일이 있어, 맨 끝에 한 번 더 (2026-12-14)
      const body = wantsThreads ? oneThreadPrompt(P.prompt) : P.prompt;
      const tail = "\n\n[답 형식 — 마지막으로 꼭] 인사·설명·요약·검색 결과 없이, 코드 상자(```json) 하나에 {\"sns\": { … }} JSON 하나만 답하십시오.";
      return NextResponse.json({ success: true, prompt: body + tail, keys: P.keys, vacancy });
    }

    if (b.op === "parse") {
      const r = studioWebOp("allParse", { text: String(b.text || ""), keys: ["sns"], vacancy }) as any;
      if (!r.ok) return no(r.error || "AI 답을 읽지 못했어요.");
      if (!r.sns) return no("답에 SNS 글이 없어요. 답이 다 나온 뒤 [복사]를 눌러 주세요.");
      const posts = r.sns as Record<string, any>;
      const pool = vacancy.images.map((u: string, i: number) => ({ id: u, kind: "photo", caption: `등록 사진 ${i + 1}` }));
      const picked = (studioWebOp("snsPick", { pool }) as any).media as Record<string, string[]>;
      const composed = (studioWebOp("snsCompose", { vacancy, posts, noun: "매물", listing }) as any).channels as Record<string, any>;
      const channels: Record<string, unknown> = {};
      for (const ch of CHANNELS) {
        const raw = composed[ch]?.composed || { posts: [], text: "" };
        const c = ch === "threads" ? oneThread(raw) : raw; // 앱 스레드는 글 1편
        if (!posts[ch] || !String(c.text || "").trim()) continue;
        channels[ch] = { text: String(c.text || ""), posts: Array.isArray(c.posts) ? c.posts : [], media: picked?.[ch]?.length ? picked[ch] : vacancy.images };
      }
      return NextResponse.json({ success: true, channels, miss: r.miss || [] });
    }

    return no("알 수 없는 요청입니다.");
  } catch (e) {
    return no(e instanceof Error ? e.message : String(e));
  }
}
