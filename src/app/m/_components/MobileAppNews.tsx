"use client";

// 모바일 웹 뉴스 — 공실뉴스 앱 뉴스 화면과 같은 모양 (2026-11-30 사장님: "모바일에서 뉴스를 누르면 어플과 같이")
//  앱 gongsilnews-app/app/news/index.tsx · src/components/NewsMagazine.tsx 를 웹으로 옮긴 것
//  위: ‹ 공실뉴스 · 검색 · 홈 / 분류 탭(전체 + 4칸, 밑줄) / 칸을 고르면 2차 분류 알약
//  [전체]: 헤드라인 → 섹션별 큰 사진 1 + 제목 4 → 동영상뉴스 → 많이 본 뉴스
//  [섹션]: 추천 뉴스 → 많이 본 뉴스(기간 고르기) → 최신 기사(아래로 내리면 더 불러오기)
//  검색어·기자 이름으로 들어온 화면은 예전 화면(MobileNewsClient) 그대로 쓴다

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { goBack, replacePath, cameByBack } from "./navTrack";
import { createClient } from "@/utils/supabase/client";
import { getSection2Aliases, section2Label } from "@/utils/formatCategory";
import VideoPlatformBadge, { videoKindOf } from "@/components/VideoPlatformBadge";
import MainBrandedBanners from "@/components/home/MainBrandedBanners";
import VideoPreviewFrame, { videoOfArticle, pvRef, usePreviewPlaying, useDragScroll } from "@/components/home/HomeVideoCard";

const SearchOverlay = dynamic(() => import("./header/SearchOverlay"), { ssr: false });

const NAVY = "#102c57";
const LINE = "#e5e7eb";
const SUB = "#6b7280";
const BG = "#f3f4f6";
const PAGE = 10; // 아래로 내리면 10개씩 (2026-12-22, 옛 20)

/* ── 뒤로 가기 하면 보던 자리로 (2026-12-13 사장님: "리스트 클릭 상세보기 뒤로가기 하면 엉뚱한데로 감")
 *  기사를 누르는 순간 → 누른 기사·화면에서의 높이·받아 둔 최신 기사 목록을 sessionStorage 에 적어 둔다
 *  뒤로 와서 같은 칸·같은 작은 분류면 → 목록은 서버에 다시 묻지 않고 그대로 그리고, 누른 기사가 같은 높이에 오게 맞춘다
 *  뒤로 가기(popstate)로 왔을 때만 되살린다. 30분 지나면 버린다. */
const BACK_KEY = "m_news_back";
type BackSave = { view: string; href: string; idx: number; box?: string; top: number; t: number; list?: { rows: Row[]; page: number; end: boolean } };
let listSnap: BackSave["list"] | undefined; // 지금 보이는 최신 기사 목록 (SectionList 가 채움)
/* 칸마다 받은 기사를 5분 기억 — 뒤로 오면 서버를 기다리지 않고 바로 그려서 보던 자리를 찾는다
 *  (2026-12-14 사장님: "3·4번은 잘 돌아오는데 그 이후 안 돌아오는 경우가 많네" — 응답이 늦으면 자리 맞추기 전에 끝나던 것) */
const MEMO = new Map<string, { t: number; v: unknown }>();
function memoGet<T>(k: string): T | undefined { const m = MEMO.get(k); return m && Date.now() - m.t < 5 * 60 * 1000 ? (m.v as T) : undefined; }
const memoSet = (k: string, v: unknown) => { MEMO.set(k, { t: Date.now(), v }); };

/** 기사가 들어 있는 칸의 이름 — data-box 가 있으면 그것, 아니면 칸 제목(h3) */
const boxName = (el: Element | null | undefined) => el?.getAttribute("data-box") || el?.querySelector("h3")?.textContent || "";
function readBack(view: string): BackSave | null {
  try {
    if (!cameByBack()) return null;
    const b = JSON.parse(sessionStorage.getItem(BACK_KEY) || "null") as BackSave | null;
    if (!b || b.view !== view || Date.now() - b.t > 30 * 60 * 1000) return null;
    return b;
  } catch { return null; }
}

export const SECTIONS: { name: string; path: string; subs: string[] }[] = [
  { name: "공실뉴스", path: "/m/news_gongsil", subs: ["아파트", "오피스텔", "빌라/주택", "원룸투룸(풀옵션)", "사무실·지식산업센터", "상가", "빌딩/건물 매매", "공장/토지/기타", "신축/분양/재건축", "경매/공매"] },
  { name: "부동산·경제", path: "/m/news_politics", subs: ["부동산정책/정치", "경제/재테크/주식", "세무/법률/기타"] },
  { name: "AI마케팅", path: "/m/news_marketing", subs: ["AI/NEWS", "부동산유튜브/블로그", "공실/임대관리"] },
  { name: "라이프·오피니언", path: "/m/news_etc", subs: ["인물/인터뷰", "중개실무/인테리어Tip", "맛집/여행/건강", "스포츠/연예/기타"] },
];

type Row = {
  id: string; article_no: number | null; title: string; section1: string | null; section2: string | null;
  thumbnail_url: string | null; youtube_url: string | null; is_shorts?: boolean | null; author_name: string | null; published_at: string;
};
const LIST = "id, article_no, title, section1, section2, thumbnail_url, youtube_url, is_shorts, author_name, published_at";
/** 2026-12-13 사장님: 모바일도 가운데 공실뉴스 재생 로고 대신 오른쪽 위에 영상 종류 로고 (유튜브·쇼츠·릴스·틱톡) */
const Badge = ({ a, size, inset }: { a: Row; size: number; inset: number }) => <VideoPlatformBadge kind={videoKindOf(a)} size={size} inset={inset} />;

const supabase = createClient();
const base = (opts?: { count?: boolean }) => {
  const q = opts?.count
    ? supabase.from("articles").select(LIST, { count: "exact" })
    : supabase.from("articles").select(LIST);
  return q.eq("status", "APPROVED").eq("is_deleted", false).lte("published_at", new Date().toISOString());
};

// 예전 1차 분류 이름으로 저장된 기사도 같은 칸에 (getArticles 와 같은 규칙)
const SEC1_ALIASES: Record<string, string[]> = {
  "공실뉴스": ["공실뉴스", "공실현장"],
  "부동산·경제": ["부동산·경제", "정책시장"],
  "AI마케팅": ["AI마케팅", "AI중개실무"],
  "라이프·오피니언": ["라이프·오피니언", "기타"],
};
const sec1In = (sec: string) => SEC1_ALIASES[sec] || [sec];

const youtubeId = (url?: string | null) => {
  const m = String(url || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
};
const thumbOf = (a: Row) => a.thumbnail_url || (youtubeId(a.youtube_url) ? `https://img.youtube.com/vi/${youtubeId(a.youtube_url)}/mqdefault.jpg` : null);
const href = (a: Row) => `/m/news/${a.article_no || a.id}`;

function ago(s?: string | null) {
  if (!s) return "";
  const m = Math.floor((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 1) return "방금 전";
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}일 전`;
  const t = new Date(s);
  return `${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, "0")}.${String(t.getDate()).padStart(2, "0")}`;
}

async function fetchArticles(sec: string | null, sub: string | null, page: number) {
  let q = base();
  if (sec) q = q.in("section1", sec1In(sec));
  if (sub) q = q.in("section2", getSection2Aliases(sub));
  const { data, error } = await q.order("published_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
  return { data: (data as Row[]) || [], error: !!error };
}

/* ── 기사 한 줄 — 왼쪽 사진 · 제목 두 줄 · 기자 · 시간 (2026-12-22 사장님: 사진은 왼쪽, 모바일 홈과 같이) ── */
function NewsRow({ a, last }: { a: Row; last?: boolean }) {
  const t = thumbOf(a);
  return (
    <Link href={href(a)} className="an-press" style={{ display: "flex", gap: 14, padding: "14px 0", borderBottom: last ? "none" : "1px solid #f1f3f5", textDecoration: "none" }}>
      {t && (
        <div style={{ position: "relative", flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={t} alt="" loading="lazy" style={{ width: 104, height: 80, borderRadius: 8, objectFit: "cover", background: LINE, display: "block" }} />
          <Badge a={a} size={22} inset={5} />
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div className="an-clamp2" style={{ fontSize: 16, fontWeight: 700, color: "#222", lineHeight: "24px", letterSpacing: "-0.3px" }}>{a.title}</div>
        <div style={{ fontSize: 12.5, color: "#555", marginTop: 6, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.author_name || "공실뉴스"} · {ago(a.published_at)}</div>
      </div>
    </Link>
  );
}

/* ── 칸 맨 위 동영상 카드 — 세로로 긴 카드, 손가락(PC는 마우스)으로 옆으로 넘김, 보이는 첫 영상만 소리 없이 재생 (2026-12-22 사장님) ── */
function VideoCards({ sec, sub }: { sec: string; sub: string | null }) {
  const key = `vc|${sec}|${sub || ""}`;
  const [list, setList] = useState<Row[]>(() => memoGet<Row[]>(key) || []);
  const playing = usePreviewPlaying();
  const drag = useDragScroll();
  useEffect(() => {
    if (memoGet(key)) return;
    let q = base().in("section1", sec1In(sec)).not("youtube_url", "is", null).neq("youtube_url", "");
    if (sub) q = q.in("section2", getSection2Aliases(sub));
    q.order("published_at", { ascending: false }).limit(6).then(({ data }) => {
      const v = ((data as Row[]) || []).filter((a) => !!videoOfArticle(a));
      memoSet(key, v); setList(v);
    });
  }, [key, sec, sub]);
  if (!list.length) return null;
  return (
    <div className="mv-row" {...drag} onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}
      style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x mandatory", padding: 12, margin: "10px 12px 0", background: "#e9ecef", borderRadius: 12, scrollbarWidth: "none", touchAction: "pan-x pan-y" }}>
      {list.map((a) => {
        const kind = videoKindOf(a);
        const id = `nv-${a.id}`;
        const t = thumbOf(a);
        return (
          <Link key={a.id} href={href(a)} ref={pvRef(id)}
            style={{ position: "relative", display: "block", flex: "0 0 42%", aspectRatio: "3 / 4", borderRadius: 10, overflow: "hidden", background: "#111", textDecoration: "none", scrollSnapAlign: "start" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {t && <img src={t} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
            {playing === id && <VideoPreviewFrame article={a} vertical={kind !== "youtube" && kind !== null} />}
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0) 40%, rgba(0,0,0,.82) 100%)", pointerEvents: "none" }} />
            <Badge a={a} size={24} inset={6} />
            <div style={{ position: "absolute", left: 10, right: 10, bottom: 10 }}>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: "#fff", lineHeight: 1.4, marginBottom: 4, wordBreak: "keep-all", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", letterSpacing: "-0.4px", textShadow: "0 1px 3px rgba(0,0,0,.5)" }}>{a.title}</div>
              <div style={{ fontSize: 11.5, color: "rgba(255,255,255,.8)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ago(a.published_at)}</div>
            </div>
          </Link>
        );
      })}
      <style>{`.mv-row::-webkit-scrollbar { display: none; }`}</style>
    </div>
  );
}

/* ── 큰 사진 넘기기 (헤드라인 · 추천 뉴스 같이 씀) ── */
function useSnap(count: number, auto: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const touching = useRef(false);
  const go = useCallback((n: number) => {
    const el = ref.current;
    if (!el || !count) return;
    const k = Math.max(0, Math.min(count - 1, n));
    el.scrollTo({ left: k * el.clientWidth, behavior: "smooth" });
    setI(k);
  }, [count]);
  useEffect(() => {
    if (!auto || count < 2) return;
    const t = setInterval(() => {
      if (touching.current) return;
      setI((cur) => {
        const n = (cur + 1) % count;
        const el = ref.current;
        if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
        return n;
      });
    }, 4000);
    return () => clearInterval(t);
  }, [auto, count]);
  const props = {
    ref,
    onScroll: (e: React.UIEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      if (el.clientWidth) setI(Math.round(el.scrollLeft / el.clientWidth));
    },
    onTouchStart: () => { touching.current = true; },
    onTouchEnd: () => { touching.current = false; },
  };
  return { i, go, props };
}

function HeadlineSlider() {
  const [list, setList] = useState<Row[]>(() => memoGet<Row[]>("hl") || []);
  useEffect(() => {
    if (memoGet("hl")) return;
    base().eq("is_headline", true).order("published_at", { ascending: false }).limit(8)
      .then(({ data }) => { const v = ((data as Row[]) || []).filter((a) => thumbOf(a)); memoSet("hl", v); setList(v); });
  }, []);
  const { i, props } = useSnap(list.length, true);
  if (!list.length) return null;
  return (
    <div style={{ position: "relative" }}>
      <div {...props} className="an-snap">
        {list.map((a) => (
          <Link key={a.id} href={href(a)} style={{ position: "relative", flex: "0 0 100%", aspectRatio: "1 / 0.62", scrollSnapAlign: "start", display: "block" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbOf(a)!} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.35)" }} />
            <Badge a={a} size={34} inset={12} />
            <div style={{ position: "absolute", left: 18, right: 18, bottom: 22 }}>
              <span style={{ display: "inline-block", background: "#dc2626", color: "#fff", fontSize: 11.5, fontWeight: 900, letterSpacing: 0.5, padding: "3px 8px", borderRadius: 4, marginBottom: 10 }}>HEADLINE</span>
              <div className="an-clamp2" style={{ color: "#fff", fontSize: 19, fontWeight: 800, lineHeight: "27px", letterSpacing: "-0.4px" }}>{a.title}</div>
              <div style={{ color: "rgba(255,255,255,.8)", fontSize: 12.5, marginTop: 8 }}>{a.author_name || "공실뉴스"} · {ago(a.published_at)}</div>
            </div>
          </Link>
        ))}
      </div>
      {list.length > 1 && (
        <div style={{ position: "absolute", right: 14, bottom: 10, display: "flex", gap: 4 }}>
          {list.map((a, k) => <span key={a.id} style={{ width: k === i ? 16 : 5, height: 5, borderRadius: 3, background: k === i ? "#fff" : "rgba(255,255,255,.5)", transition: "width .2s" }} />)}
        </div>
      )}
    </div>
  );
}

const secBox: React.CSSProperties = { background: "#fff", padding: "18px 20px", marginTop: 10 };
const secTitle: React.CSSProperties = { flex: 1, fontSize: 18, fontWeight: 900, color: "#111", letterSpacing: "-0.5px", margin: 0 };

/* ── [전체] 섹션 한 칸 — 큰 사진 1 + 제목 4 · 더보기 ── */
/* 사진 카드 (사진 위·제목 아래, 제목 두 줄 높이) — 모바일 칸·섹션 목록 같이 씀 */
function NewsCard({ a }: { a: Row }) {
  return (
    <Link href={href(a)} className="an-press" style={{ display: "block", textDecoration: "none", minWidth: 0 }}>
      <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", borderRadius: 8, overflow: "hidden", background: BG }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumbOf(a) && <img src={thumbOf(a)!} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
        <Badge a={a} size={24} inset={5} />
      </div>
      <div className="an-clamp2" style={{ fontSize: 14.5, fontWeight: 700, color: "#111", lineHeight: "21px", minHeight: 42, marginTop: 8, letterSpacing: "-0.3px" }}>{a.title}</div>
      <div style={{ fontSize: 12, color: SUB, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.author_name || "공실뉴스"} · {ago(a.published_at)}</div>
    </Link>
  );
}

function SectionBlock({ name, onMore }: { name: string; onMore: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(() => memoGet<Row[]>(`blk|${name}`) || null);
  useEffect(() => {
    if (memoGet(`blk|${name}`)) return;
    fetchArticles(name, null, 0).then((r) => { const v = r.data.slice(0, 7); if (!r.error) memoSet(`blk|${name}`, v); setRows(v); });
  }, [name]);
  if (rows && !rows.length) return null;
  const top = rows?.find((a) => thumbOf(a)) || rows?.[0];
  const rest = (rows || []).filter((a) => a !== top);
  const cards = rest.slice(0, 4);
  const list: Row[] = [];
  return (
    <section style={secBox}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
        <h3 style={secTitle}>{name}</h3>
        <button onClick={onMore} className="an-btn" style={{ fontSize: 13, color: SUB, fontWeight: 600 }}>더보기 ›</button>
      </div>
      {!rows && <div className="an-skel" style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 10 }} />}
      {top && (
        <Link href={href(top)} style={{ display: "block", marginBottom: 4, textDecoration: "none" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumbOf(top) && <div style={{ position: "relative" }}><img src={thumbOf(top)!} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 10, objectFit: "cover", background: BG, display: "block" }} /><Badge a={top} size={32} inset={10} /></div>}
          <div className="an-clamp2" style={{ fontSize: 17, fontWeight: 800, color: "#111", lineHeight: "25px", marginTop: 10, letterSpacing: "-0.3px" }}>{top.title}</div>
          <div style={{ fontSize: 12.5, color: SUB, marginTop: 4 }}>{top.author_name || "공실뉴스"} · {ago(top.published_at)}</div>
        </Link>
      )}
      {cards.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", rowGap: 16, columnGap: 10, padding: "14px 0", borderBottom: list.length ? "1px solid #f0f0f0" : "none" }}>
          {cards.map((a) => <NewsCard key={a.id} a={a} />)}
        </div>
      )}
      {list.map((a, k) => <NewsRow key={a.id} a={a} last={k === list.length - 1} />)}
      {/* 칸 끝 [더보기 ∨] — 내리다가 바로 그 칸으로 (2026-12-13 사장님) */}
      {rows && rows.length > 0 && (
        <button onClick={onMore} className="an-btn" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", height: 46, marginTop: 6, border: "1px solid #d1d5db", background: "#fff", fontSize: 14.5, fontWeight: 700, color: "#111" }}>
          더보기
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
        </button>
      )}
    </section>
  );
}

/* ── 동영상뉴스 — 유튜브가 붙은 최근 기사, 가로로 넘기기 ── */
function VideoRow() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    base().not("youtube_url", "is", null).neq("youtube_url", "").order("published_at", { ascending: false }).limit(10)
      .then(({ data }) => setRows(((data as Row[]) || []).filter((a) => youtubeId(a.youtube_url))));
  }, []);
  if (!rows.length) return null;
  return (
    <section style={{ ...secBox, background: "#111827" }}>
      <h3 style={{ ...secTitle, color: "#fff", marginBottom: 12 }}>동영상뉴스</h3>
      <div className="an-hscroll" style={{ display: "flex", gap: 12, overflowX: "auto", margin: "0 -20px", padding: "0 20px" }}>
        {rows.map((a) => (
          <Link key={a.id} href={href(a)} style={{ flex: "0 0 220px", textDecoration: "none" }}>
            <div style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://i.ytimg.com/vi/${youtubeId(a.youtube_url)}/hqdefault.jpg`} alt="" loading="lazy" style={{ width: 220, height: 124, borderRadius: 8, objectFit: "cover", background: "#374151", display: "block" }} />
              <Badge a={a} size={28} inset={8} />
            </div>
            <div className="an-clamp2" style={{ color: "#e5e7eb", fontSize: 14, fontWeight: 700, lineHeight: "20px", marginTop: 8 }}>{a.title}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ── 많이 본 뉴스 TOP 6 (사진 카드 2개씩 · 사진 위 큰 순위 숫자, 2026-12-13) — 1주·1달은 그 기간 조회수, 3·6·12개월은 그 기간에 올라온 기사의 전체 조회수 ── */
const PERIODS = [["1week", "지난 1주일"], ["1month", "지난 1달"], ["3months", "지난 3개월"], ["6months", "지난 6개월"], ["1year", "지난 1년"]] as const;
type Period = (typeof PERIODS)[number][0];
function Popular({ sec, sub, title = "많이 본 뉴스", pick = false }: { sec?: string | null; sub?: string | null; title?: string; pick?: boolean }) {
  const [period, setPeriod] = useState<Period>("1week");
  const key = `pop|${sec || ""}|${sub || ""}|${period}`;
  const [rows, setRows] = useState<Row[] | null>(() => memoGet<Row[]>(`pop|${sec || ""}|${sub || ""}|1week`) || null);
  useEffect(() => {
    const hit = memoGet<Row[]>(key);
    if (hit) { setRows(hit); return; }
    let q = base();
    if (sec) q = q.in("section1", sec1In(sec));
    if (sub) q = q.in("section2", getSection2Aliases(sub));
    if (period === "1week") q = q.order("views_week", { ascending: false, nullsFirst: false });
    else if (period === "1month") q = q.order("views_month", { ascending: false, nullsFirst: false });
    else {
      const d = new Date(); d.setMonth(d.getMonth() - (period === "3months" ? 3 : period === "6months" ? 6 : 12));
      q = q.gte("published_at", d.toISOString()).order("view_count", { ascending: false, nullsFirst: false });
    }
    let alive = true;
    q.order("published_at", { ascending: false }).limit(6).then(({ data, error }) => { const v = (data as Row[]) || []; if (!error) memoSet(key, v); if (alive) setRows(v); });
    return () => { alive = false; };
  }, [sec, sub, period, key]);
  if (rows && !rows.length && !pick) return null;
  return (
    <section style={{ ...secBox, padding: "20px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, paddingBottom: 8, borderBottom: "1px solid #111" }}>
        <h3 style={{ flex: 1, fontSize: 16, fontWeight: 800, color: "#111", margin: "0 8px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</h3>
        {pick && (
          <select value={period} onChange={(e) => setPeriod(e.target.value as Period)}
            style={{ fontSize: 12, fontWeight: 700, color: "#4b5563", padding: "4px 8px", background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 6, fontFamily: "inherit" }}>
            {PERIODS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        )}
      </div>
      {rows && rows.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", rowGap: 16, columnGap: 10, paddingTop: 4 }}>
          {rows.map((a, k) => (
            <Link key={a.id} href={href(a)} className="an-press" style={{ display: "block", textDecoration: "none", minWidth: 0 }}>
              <div style={{ position: "relative", width: "100%", aspectRatio: "1 / 0.92", borderRadius: 10, overflow: "hidden", background: BG }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {thumbOf(a) && <img src={thumbOf(a)!} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "45%", background: "linear-gradient(to top, rgba(0,0,0,.45), rgba(0,0,0,0))" }} />
                <span style={{ position: "absolute", left: 10, bottom: 0, fontSize: 52, lineHeight: 1, fontWeight: 900, fontStyle: "italic", color: "#fff", letterSpacing: "-2px", WebkitTextStroke: "1.5px #111", textShadow: "2px 2px 0 rgba(0,0,0,.35)" }}>{k + 1}</span>
                <Badge a={a} size={24} inset={6} />
              </div>
              <div className="an-clamp2" style={{ fontSize: 15, fontWeight: 600, color: "#1f2937", lineHeight: "22px", minHeight: 44, marginTop: 8, letterSpacing: "-0.3px", wordBreak: "keep-all" }}>{a.title}</div>
            </Link>
          ))}
        </div>
      )}
      {rows && !rows.length && <div style={{ color: SUB, padding: "12px 0" }}>이 기간에 기사가 없어요.</div>}
    </section>
  );
}

/* ── 섹션 추천 뉴스 — 관리자가 "중요"로 지정한 그 섹션 기사, 큰 사진으로 넘기기 · "3 / 356" · ‹ › ── */
function Recommended({ sec, sub }: { sec: string; sub?: string | null }) {
  const rkey = `rec|${sec}|${sub || ""}`;
  const [list, setList] = useState<Row[]>(() => memoGet<{ list: Row[] }>(rkey)?.list || []);
  const [total, setTotal] = useState(() => memoGet<{ total: number }>(rkey)?.total || 0);
  useEffect(() => {
    const hit = memoGet<{ list: Row[]; total: number }>(rkey);
    if (hit) { setList(hit.list); setTotal(hit.total); return; }
    let q = base({ count: true }).eq("is_important", true).in("section1", sec1In(sec));
    if (sub) q = q.in("section2", getSection2Aliases(sub));
    let alive = true;
    q.order("published_at", { ascending: false }).limit(30).then(({ data, count }) => {
      if (!alive) return;
      const v = ((data as Row[]) || []).filter((a) => thumbOf(a));
      memoSet(rkey, { list: v, total: count || 0 });
      setList(v);
      setTotal(count || 0);
    });
    return () => { alive = false; };
  }, [sec, sub, rkey]);
  const { i, go, props } = useSnap(list.length, false);
  const playing = usePreviewPlaying();
  if (!list.length) return null;
  const arrow: React.CSSProperties = { width: 28, height: 28, borderRadius: 6, border: `1px solid ${LINE}`, background: "#fff", fontSize: 18, color: "#374151", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, lineHeight: 1 };
  return (
    <section style={{ ...secBox, padding: "18px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 12, padding: "0 4px" }}>
        <h3 style={secTitle}><span style={{ color: NAVY }}>{sec}</span> 추천 뉴스</h3>
        <span style={{ color: SUB, fontSize: 13, marginRight: 8 }}>{i + 1} / {Math.max(total, list.length)}</span>
        <button onClick={() => go(i - 1)} style={arrow} aria-label="이전">‹</button>
        <button onClick={() => go(i + 1)} style={{ ...arrow, marginLeft: 4 }} aria-label="다음">›</button>
      </div>
      <div {...props} className="an-snap" style={{ borderRadius: 12 }}>
        {list.map((a) => (
          <Link key={a.id} href={href(a)} ref={videoOfArticle(a) ? pvRef(`rc-${a.id}`) : undefined} style={{ position: "relative", flex: "0 0 100%", aspectRatio: "1 / 0.72", scrollSnapAlign: "start", display: "block", borderRadius: 12, overflow: "hidden" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbOf(a)!} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            {/* 동영상 기사면 화면에 보일 때 소리 없이 재생 — 화면 전체에서 하나만 (2026-12-22 사장님) */}
            {playing === `rc-${a.id}` && <VideoPreviewFrame article={a} vertical={videoKindOf(a) !== "youtube" && videoKindOf(a) !== null} />}
            <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.35)" }} />
            <Badge a={a} size={34} inset={12} />
            <div style={{ position: "absolute", left: 18, right: 18, bottom: 22 }}>
              <div className="an-clamp2" style={{ color: "#fff", fontSize: 19, fontWeight: 800, lineHeight: "27px", letterSpacing: "-0.4px" }}>{a.title}</div>
              <div style={{ color: "rgba(255,255,255,.8)", fontSize: 12.5, marginTop: 8 }}>{(a.published_at || "").slice(0, 10).replace(/-/g, ".")}  ·  {a.author_name || "공실뉴스"}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ── 섹션 화면 기사 목록 — 아래로 내리면 더 불러오기 ── */
function SectionList({ sec, sub }: { sec: string; sub: string | null }) {
  const [saved] = useState(() => (typeof window === "undefined" ? null : readBack(`${sec}|${sub || ""}`)?.list || null));
  const [rows, setRows] = useState<Row[]>(saved?.rows || []);
  const [page, setPage] = useState(saved?.page || 0);
  const [loading, setLoading] = useState(!saved);
  const [end, setEnd] = useState(saved?.end || false);
  useEffect(() => { listSnap = { rows, page, end }; }, [rows, page, end]);
  useEffect(() => () => { listSnap = undefined; }, []);
  const [err, setErr] = useState("");
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback((pg: number) => {
    setLoading(true);
    fetchArticles(sec, sub, pg).then((r) => {
      setLoading(false);
      if (r.error) { setErr("기사를 불러오지 못했어요."); return; }
      setRows((cur) => (pg === 0 ? r.data : [...cur, ...r.data]));
      setPage(pg);
      if (r.data.length < PAGE) setEnd(true);
    });
  }, [sec, sub]);

  useEffect(() => { if (!saved) load(0); }, [load, saved]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || end) return;
    const io = new IntersectionObserver((ents) => {
      if (ents[0].isIntersecting && !loading && !end) load(page + 1);
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [load, loading, end, page]);

  return (
    <>
      <div style={{ background: BG, marginBottom: 6 }}>
        <Recommended sec={sec} sub={sub} />
        {/* 동영상 카드는 추천 뉴스 아래 (2026-12-22 사장님) */}
        <VideoCards sec={sec} sub={sub} />
        <Popular sec={sec} sub={sub} title={`${sub ? section2Label(sub) : sec} 많이 본 뉴스`} pick />
        <div style={{ ...secBox, padding: "14px 20px" }}><h3 style={secTitle}>{sub ? section2Label(sub) : sec} 최신 기사</h3></div>
      </div>
      <div style={{ padding: "0 20px" }}>
        {rows.length > 0 && (
          // data-box — 뒤로 오면 이 목록 안에서만 누른 기사를 찾는다 (같은 기사가 위 많이 본 뉴스에도 있으면 순서가 어긋나 맨 위로 가던 것, 2026-12-13)
          // 2026-12-22 사장님: 사진 카드 2개씩 → 목록(왼쪽 작은 사진 · 제목 · 기자·시간)
          <div data-box="최신 기사" style={{ padding: "2px 0" }}>
            {rows.map((a, k) => <NewsRow key={a.id} a={a} last={k === rows.length - 1} />)}
          </div>
        )}
        {!loading && !rows.length && <div style={{ textAlign: "center", color: SUB, marginTop: 50, marginBottom: 50 }}>{err || "이 분류의 기사가 아직 없어요."}</div>}
        {loading && <div style={{ textAlign: "center", color: SUB, padding: 20, fontSize: 13 }}>불러오는 중…</div>}
        <div ref={sentinel} style={{ height: 1 }} />
      </div>
    </>
  );
}

/* ── 화면 전체 ── */
export default function MobileAppNews({ initialSec, initialSub }: { initialSec: string | null; initialSub?: string | null }) {
  const router = useRouter();
  // 칸은 지금 주소에서 읽는다 — 탭을 바꾸면 주소만 바꿔 두므로, 뒤로 오면 처음 연 칸(initialSec)으로 잘못 돌아가던 것 (2026-12-13)
  const [sec, setSecState] = useState<string | null>(() => {
    if (typeof window === "undefined") return initialSec;
    const p = window.location.pathname.replace(/\/$/, "");
    const hit = SECTIONS.find((x) => x.path === p);
    return hit ? hit.name : (initialSec || "공실뉴스"); // [전체] 칸 없앰 (2026-12-22 사장님: 홈이 있으니까)
  });
  const [sub, setSub] = useState<string | null>(() => {
    if (typeof window === "undefined") return initialSub || null;
    return new URLSearchParams(window.location.search).get("section2") || null;
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  // 칸을 바꾸면 주소도 그 칸으로 (새로 고침·뒤로 가기 해도 같은 칸) — 화면은 다시 그리지 않고 주소만
  const setSec = (v: string | null) => {
    setSecState(v);
    setSub(null);
    const path = v ? SECTIONS.find((x) => x.name === v)?.path || "/m/news" : "/m/news";
    replacePath(path);
    try { window.history.replaceState(window.history.state, "", path); } catch { /* 무시 */ }
    window.scrollTo({ top: 0 });
  };
  const pickSub = (v: string | null) => {
    setSub(v);
    const path = SECTIONS.find((x) => x.name === sec)?.path || "/m/news";
    try { window.history.replaceState(window.history.state, "", v ? `${path}?section2=${encodeURIComponent(v)}` : path); } catch { /* 무시 */ }
    window.scrollTo({ top: 0 });
  };

  const subs = useMemo(() => SECTIONS.find((x) => x.name === sec)?.subs || [], [sec]);
  const back = () => {
    goBack(router, "/m");
  };

  // 기사를 누르면 자리 적어 두기 · 뒤로 오면 그 자리로
  const rememberClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest?.('a[href^="/m/news/"]') as HTMLAnchorElement | null;
    if (!a) return;
    const href = a.getAttribute("href") || "";
    // 같은 기사가 헤드라인·칸·많이 본 뉴스에 겹쳐 나올 수 있어서 — 들어 있는 칸 제목으로 찾는다
    const sec0 = a.closest("[data-box], section");
    const box = boxName(sec0);
    const same = Array.from((box && sec0 ? sec0 : document).querySelectorAll(`a[href="${href}"]`));
    const save: BackSave = { view: sec ? `${sec}|${sub || ""}` : "|", href, box, idx: Math.max(0, same.indexOf(a)), top: a.getBoundingClientRect().top, t: Date.now(), list: sec ? listSnap : undefined };
    try { sessionStorage.setItem(BACK_KEY, JSON.stringify(save)); } catch { /* 가득 차면 목록 없이 */ try { sessionStorage.setItem(BACK_KEY, JSON.stringify({ ...save, list: undefined })); } catch { /* 무시 */ } }
  };
  useEffect(() => {
    const b = readBack(sec ? `${sec}|${sub || ""}` : "|");
    if (!b) return;
    // 다 맞춘 뒤에 지운다 (개발 모드는 화면 준비를 두 번 해서, 처음에 지우면 두 번째가 못 찾음)
    const done = () => { try { sessionStorage.removeItem(BACK_KEY); } catch { /* 무시 */ } };
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    let stop = false;
    const quit = () => { stop = true; done(); off(); };
    const QUIT = ["touchstart", "wheel", "mousedown", "keydown"] as const;
    const off = () => QUIT.forEach((ev) => window.removeEventListener(ev, quit));
    QUIT.forEach((ev) => window.addEventListener(ev, quit, { passive: true }));
    // 기사가 늦게 떠도 10초 동안 계속 맞춘다 — 손으로 밀거나 누르면 그 자리에서 멈춤
    // (2026-12-14 사장님: "됐다 안 됐다" — 예전엔 자리가 맞은 채 1.5초 그대로면 끝내서, 서버 응답이 그보다 늦으면 위 칸이 늦게 차며 밀려났음)
    const started = Date.now();
    const tick = () => {
      if (stop) return;
      const finish = () => { done(); off(); };
      if (Date.now() - started > 10000) { finish(); return; }
      const root = b.box ? Array.from(document.querySelectorAll("[data-box], section")).find((x) => boxName(x) === b.box) : document;
      const el = root ? (root.querySelectorAll(`a[href="${b.href}"]`)[b.idx] as HTMLElement | undefined) : undefined;
      if (el) {
        const d = el.getBoundingClientRect().top - b.top;
        if (Math.abs(d) > 2) window.scrollBy(0, d);
      }
      setTimeout(tick, 120);
    };
    tick();
    return () => { stop = true; off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const icon = { width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", padding: 0, color: "#111827" } as React.CSSProperties;

  return (
    <div style={{ background: "#fff", minHeight: "100vh" }} onClickCapture={rememberClick}>
      <style>{`
        .an-snap{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch}
        .an-snap::-webkit-scrollbar,.an-hscroll::-webkit-scrollbar{display:none}
        .an-hscroll{scrollbar-width:none}
        .an-clamp2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
        .an-btn{background:none;border:none;cursor:pointer;padding:0;font-family:inherit}
        .an-press:active{background:#f9fafb}
        .an-skel{background:linear-gradient(90deg,#f3f4f6 25%,#e5e7eb 50%,#f3f4f6 75%);background-size:200% 100%;animation:anShim 1.5s infinite}
        @keyframes anShim{0%{background-position:200% 0}100%{background-position:-200% 0}}
      `}</style>

      {/* 위쪽 — ‹ 공실뉴스 · 검색 · 홈 + 분류 탭 (같이 붙어 다님) */}
      <div style={{ position: "sticky", top: 0, zIndex: 40, background: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, height: 52, padding: "0 6px" }}>
          <button onClick={back} style={icon} aria-label="뒤로가기">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <h1 style={{ flex: 1, fontSize: 18, fontWeight: 800, color: "#111827", margin: 0 }}>공실뉴스</h1>
          <button onClick={() => setSearchOpen(true)} style={icon} aria-label="검색">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
          </button>
          <Link href="/m" style={icon} aria-label="홈으로">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V21h5v-6h4v6h5V9.5" /></svg>
          </Link>
        </div>
        <div ref={tabsRef} className="an-hscroll" style={{ display: "flex", overflowX: "auto", borderBottom: `1px solid ${LINE}`, padding: "0 6px" }}>
          {/* [전체] 칸은 없앰 — 홈과 같은 내용이라 (2026-12-22 사장님) */}
          {SECTIONS.map((x) => x.name).map((n) => {
            const on = sec === n;
            return (
              <button key={n || "all"} onClick={() => setSec(n)} className="an-btn"
                style={{ flexShrink: 0, padding: "11px 14px 0", fontSize: 17, fontWeight: on ? 700 : 500, color: on ? NAVY : "#222222", whiteSpace: "nowrap", letterSpacing: "-0.3px" }}>
                {/* 2026-12-13 사장님: "메뉴 크기가 너무 작아 홈에서의 메뉴 크기로" — 홈 위 메뉴와 같은 17px · 밑줄 3px */}
                <span style={{ display: "inline-block", paddingBottom: 5, borderBottom: `3px solid ${on ? NAVY : "transparent"}` }}>{n || "전체"}</span>
              </button>
            );
          })}
        </div>
        {subs.length > 0 && (
          <div className="an-hscroll" style={{ display: "flex", gap: 6, overflowX: "auto", padding: "10px 14px", background: "#fff", borderBottom: `1px solid ${LINE}` }}>
            {[null, ...subs].map((n) => {
              const on = sub === n;
              return (
                <button key={n || "all"} onClick={() => pickSub(n)} className="an-btn"
                  style={{ flexShrink: 0, border: `1px solid ${on ? NAVY : LINE}`, background: on ? NAVY : "#fff", borderRadius: 99, padding: "8px 14px", fontSize: 15, fontWeight: 700, color: on ? "#fff" : "#4b5563", whiteSpace: "nowrap" }}>
                  {n ? section2Label(n) : "전체"}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!sec ? (
        <div style={{ background: BG, paddingBottom: 30 }}>
          <HeadlineSlider />
          {SECTIONS.slice(0, 2).map((x) => <SectionBlock key={x.name} name={x.name} onMore={() => setSec(x.name)} />)}
          {/* 동영상뉴스 칸 없앰 → BRANDED CONTENTS 배너 한 장씩 롤링 (2026-12-13 사장님, 홈과 같이) */}
          <MainBrandedBanners mobile />
          {SECTIONS.slice(2).map((x) => <SectionBlock key={x.name} name={x.name} onMore={() => setSec(x.name)} />)}
          <Popular />
        </div>
      ) : (
        <div style={{ paddingBottom: 30 }}>
          <SectionList key={`${sec}|${sub}`} sec={sec} sub={sub} />
        </div>
      )}

      {searchOpen && <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
