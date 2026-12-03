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
   스레드 글 하나는 500자까지. 끝에 붙는 물건 상세 링크 + 법정 표시(약 220자)가 같은 글에 들어가게 본문은 250자 이내,
   "이 동네 다른 집 보기" 줄은 앱 스레드에서 뺀다 (본문 자리를 위해 — 법정 표시·상세 링크는 꼭 남김) */
function oneThreadPrompt(prompt: string) {
  const first = /- posts 첫 글: 450자 이내[^\n]*/;
  const more = /- 이어 쓰기 글 0~2개[^\n]*\n?/;
  if (!first.test(prompt)) return prompt + "\n\n[스레드 — 앱] posts 에는 글 하나만 넣고 250자 이내로 쓰십시오. 이어 쓰기 글은 쓰지 마십시오.";
  return prompt
    .replace(first, "- posts 글 하나만: 250자 이내 (이어 쓰기 없이 한 번에 올립니다). 이것만 읽어도 무엇이 어디에 얼마로 나왔는지 알 수 있게")
    .replace(more, "- 이어 쓰기 글은 쓰지 마십시오. posts 에는 항목 하나만 넣습니다\n");
}
// 홈페이지 링크 줄(추천 매물 보기 · 이 동네 매물 더 보기 · 내 집 내놓기, 2026-12-03) — 예전 모양도 함께 뺀다
const HOME_LINE = /\n*▶ (?:추천 매물 보기|이 동네 매물 더 보기|이 동네 다른 집 보기(?: · 내 집 내놓기)?|내 집 내놓기)\n\S+/g;
function oneThread(c: { posts?: string[]; text?: string }) {
  const all = (Array.isArray(c.posts) && c.posts.length ? c.posts : [String(c.text || "")])
    .map((x) => String(x || "").replace(HOME_LINE, "").trim()).filter(Boolean).join("\n\n");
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
      return NextResponse.json({ success: true, prompt: wantsThreads ? oneThreadPrompt(P.prompt) : P.prompt, keys: P.keys, vacancy });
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
