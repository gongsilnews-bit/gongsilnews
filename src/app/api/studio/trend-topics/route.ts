/**
 * [대본 작성] → [자유 주제] → [🔥 요즘 뜨는 주제] (2026-12-17 사장님: "회원들이 지금 가장 핫한 영상 주제를 찾게 하고 싶은거야")
 *
 *  영상 종류(쇼핑 쇼츠·시니어 사연 …)마다 최근 7일/30일 한국 유튜브에서 조회수가 높은 영상을 모아,
 *  비슷한 제목끼리 "주제"로 묶어 조회수 합 순서로 돌려준다.
 *
 *  - 회원이 누를 때마다 검색하지 않는다 — 종류·기간·길이별로 6시간에 한 번만 유튜브를 검색하고(서버 캐시) 모든 회원이 그 결과를 같이 본다.
 *    24가지(종류 6 × 기간 2 × 길이 2) × 하루 4번 = 하루 검색 96번 → YouTube Data API 무료 한도(하루 1만 단위, 검색 1번 100단위) 안.
 *  - 주제 묶기는 서버 Gemini 가 6시간에 한 번 (2026-12-17 사장님 승인: 회원 키 안 씀). 실패하면 영상 제목을 그대로 주제로.
 *  - 키: YOUTUBE_API_KEY (Vercel 환경 변수에도 넣어야 함) · GEMINI_API_KEY
 */
import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { generateWithGemini } from "@/lib/agents/core";

export const maxDuration = 60;

/** 종류별 검색어 — TextWizard.tsx GENRES 의 id 와 같다 */
const QUERIES: Record<string, string> = {
  shop: "내돈내산 추천템|살림 꿀템|자취 꿀템|쿠팡 추천템",
  senior: "시니어사연|노후사연|사이다사연|인생사연|오디오드라마 사연",
  review: "드라마 리뷰|영화 리뷰|결말 정리|드라마 몰아보기",
  health: "건강 정보|건강 습관|50대 건강|음식 건강",
  money: "재테크|연금|경제 뉴스 해설|절세",
  story: "역사 이야기|미스터리|역사 미스터리|잡학 상식",
};

type Vid = { id: string; title: string; channel: string; views: number; publishedAt: string; thumb: string };
export type TrendTopic = { topic: string; why: string; views: number; videos: Vid[] };
type Result = { topics: TrendTopic[]; at: string; error?: string };

/** 1) 유튜브 검색 — 6시간 캐시 (AI 가 실패해도 검색을 다시 하지 않게 따로 둔다) */
async function fetchVids(genre: string, days: number, form: "shorts" | "long"): Promise<{ vids: Vid[]; at: string }> {
  const key = process.env.YOUTUBE_API_KEY || "";
  const after = new Date(Date.now() - days * 864e5).toISOString();
  const q = new URLSearchParams({
    part: "snippet", type: "video", order: "viewCount", maxResults: "50", regionCode: "KR", relevanceLanguage: "ko",
    publishedAfter: after, q: QUERIES[genre], videoDuration: form === "shorts" ? "short" : "medium", key,
  });
  const sr = await fetch(`https://www.googleapis.com/youtube/v3/search?${q}`, { cache: "no-store" });
  if (!sr.ok) {
    const e = await sr.json().catch(() => ({}));
    throw new Error(`유튜브 검색 실패: ${e?.error?.message || sr.status}`); // 던지면 캐시에 안 남는다 — 다음에 다시 시도
  }
  const sj = await sr.json();
  const ids: string[] = (sj.items || []).map((x: { id?: { videoId?: string } }) => x.id?.videoId).filter(Boolean);
  if (!ids.length) return { vids: [], at: new Date().toISOString() };
  // 조회수 — videos.list 는 1단위라 싸다
  const vr = await fetch(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: "snippet,statistics", id: ids.join(","), key })}`, { cache: "no-store" });
  const vj = vr.ok ? await vr.json() : { items: [] };
  const vids: Vid[] = (vj.items || []).map((v: { id: string; snippet: { title: string; channelTitle: string; publishedAt: string; thumbnails?: { medium?: { url: string }; default?: { url: string } } }; statistics?: { viewCount?: string } }) => ({
    id: v.id,
    title: v.snippet.title,
    channel: v.snippet.channelTitle,
    views: Number(v.statistics?.viewCount || 0),
    publishedAt: v.snippet.publishedAt,
    thumb: v.snippet.thumbnails?.medium?.url || v.snippet.thumbnails?.default?.url || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
  })).filter((v: Vid) => v.views > 0).sort((a: Vid, b: Vid) => b.views - a.views).slice(0, 40);
  return { vids, at: new Date().toISOString() };
}
const cachedVids = unstable_cache(fetchVids, ["studio-trend-vids-v1"], { revalidate: 21600 });

/** 2) 주제로 묶기 — 서버 Gemini, 6시간 캐시. 실패하면 던져서 캐시에 안 남기고 제목 그대로 보여 준다 */
async function group(genre: string, days: number, form: "shorts" | "long"): Promise<Result> {
  const { vids, at } = await cachedVids(genre, days, form);
  if (!vids.length) return { topics: [], at };
  const fallback = (): TrendTopic[] => vids.slice(0, 10).map((v) => ({ topic: v.title, why: "", views: v.views, videos: [v] }));
  try {
    const list = vids.map((v, i) => `${i}\t${v.views}\t${v.title}`).join("\n");
    const { text } = await generateWithGemini(
      `아래는 최근 한국 유튜브에서 조회수가 높은 영상 목록이에요 (번호 · 조회수 · 제목).\n` +
      `비슷한 이야기를 다루는 영상끼리 묶어 "영상 주제" 6~10개로 정리해 주세요.\n` +
      `- topic: 다른 사람이 새 영상을 만들 때 쓸 수 있는 주제 한 줄 (25자 안팎, 특정 채널·출연자 이름·자극적 표현 빼고, 제목을 그대로 베끼지 말 것)\n` +
      `- why: 왜 잘 보는지 한 줄 (20자 안팎)\n` +
      `- ids: 묶인 영상 번호들\n` +
      `JSON 배열만 답하세요. 예: [{"topic":"…","why":"…","ids":[0,3]}]\n\n${list}`,
      { temperature: 0.3 },
    );
    const m = text.match(/\[[\s\S]*\]/);
    const arr: { topic?: string; why?: string; ids?: number[] }[] = m ? JSON.parse(m[0]) : [];
    const topics = arr
      .map((t) => {
        const vs = (t.ids || []).map((i) => vids[i]).filter(Boolean).sort((a, b) => b.views - a.views);
        return { topic: String(t.topic || "").trim(), why: String(t.why || "").trim(), views: vs.reduce((n, v) => n + v.views, 0), videos: vs.slice(0, 3) };
      })
      .filter((t) => t.topic && t.videos.length)
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);
    if (!topics.length) throw new Error("빈 결과");
    return { topics, at };
  } catch (e) {
    console.error("[trend-topics] 주제 묶기 실패:", e instanceof Error ? e.message : e);
    // AI 가 못 묶었으면 제목 그대로를 보여 주되 6시간 캐시에는 남기지 않는다 (던지면 안 남음) — 다음에 다시 묶어 본다
    throw new Fallback({ topics: fallback(), at });
  }
}
class Fallback extends Error { constructor(public result: Result) { super("fallback"); } }

const cached = unstable_cache(group, ["studio-trend-topics-v3"], { revalidate: 21600 });

export async function GET(req: Request) {
  const u = new URL(req.url);
  const genre = u.searchParams.get("genre") || "";
  if (!QUERIES[genre]) return NextResponse.json({ topics: [], error: "모르는 영상 종류예요." }, { status: 400 });
  const days = u.searchParams.get("days") === "30" ? 30 : 7;
  const form = u.searchParams.get("form") === "long" ? "long" : "shorts";
  // 키가 없을 때 결과(빈 목록)가 6시간 굳지 않게 — 키부터 본다
  if (!process.env.YOUTUBE_API_KEY) return NextResponse.json({ topics: [], at: new Date().toISOString(), error: "유튜브 검색 키(YOUTUBE_API_KEY)가 아직 없어요." });
  try {
    return NextResponse.json(await cached(genre, days, form));
  } catch (e) {
    if (e instanceof Fallback) return NextResponse.json(e.result);
    return NextResponse.json({ topics: [], at: new Date().toISOString(), error: e instanceof Error ? e.message : "불러오지 못했어요." });
  }
}
