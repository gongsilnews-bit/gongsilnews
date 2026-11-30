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
import { createClient } from "@/utils/supabase/client";
import { getSection2Aliases, section2Label } from "@/utils/formatCategory";

const SearchOverlay = dynamic(() => import("./header/SearchOverlay"), { ssr: false });

const NAVY = "#102c57";
const LINE = "#e5e7eb";
const SUB = "#6b7280";
const BG = "#f3f4f6";
const PAGE = 20;

export const SECTIONS: { name: string; path: string; subs: string[] }[] = [
  { name: "공실뉴스", path: "/m/news_gongsil", subs: ["아파트", "오피스텔", "빌라/주택", "원룸투룸(풀옵션)", "사무실·지식산업센터", "상가", "빌딩/건물 매매", "공장/토지/기타", "신축/분양/재건축", "경매/공매"] },
  { name: "부동산·경제", path: "/m/news_politics", subs: ["부동산정책/정치", "경제/재테크/주식", "세무/법률/기타"] },
  { name: "AI마케팅", path: "/m/news_marketing", subs: ["AI/NEWS", "부동산유튜브/블로그", "공실/임대관리"] },
  { name: "라이프·오피니언", path: "/m/news_etc", subs: ["인물/인터뷰", "중개실무/인테리어Tip", "맛집/여행/건강", "스포츠/연예/기타"] },
];

type Row = {
  id: string; article_no: number | null; title: string; section1: string | null; section2: string | null;
  thumbnail_url: string | null; youtube_url: string | null; author_name: string | null; published_at: string;
};
const LIST = "id, article_no, title, section1, section2, thumbnail_url, youtube_url, author_name, published_at";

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
  const m = String(url || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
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

/* ── 기사 한 줄 — 제목 두 줄 · 기자 · 시간 · 오른쪽 사진 ── */
function NewsRow({ a, last }: { a: Row; last?: boolean }) {
  const t = thumbOf(a);
  return (
    <Link href={href(a)} className="an-press" style={{ display: "flex", gap: 14, padding: "16px 0", borderBottom: last ? "none" : "1px solid #f1f3f5", textDecoration: "none" }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div className="an-clamp2" style={{ fontSize: 16, fontWeight: 700, color: "#222", lineHeight: "24px", letterSpacing: "-0.3px" }}>{a.title}</div>
        <div style={{ fontSize: 12.5, color: "#555", marginTop: 6, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.author_name || "공실뉴스"} · {ago(a.published_at)}</div>
      </div>
      {t && (
        <div style={{ position: "relative", flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={t} alt="" loading="lazy" style={{ width: 104, height: 80, borderRadius: 8, objectFit: "cover", background: LINE, display: "block" }} />
          {youtubeId(a.youtube_url) && <span style={{ position: "absolute", left: 40, top: 28, width: 24, height: 24, borderRadius: 12, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 10, textAlign: "center", lineHeight: "24px" }}>▶</span>}
        </div>
      )}
    </Link>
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
  const [list, setList] = useState<Row[]>([]);
  useEffect(() => {
    base().eq("is_headline", true).order("published_at", { ascending: false }).limit(8)
      .then(({ data }) => setList(((data as Row[]) || []).filter((a) => thumbOf(a))));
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
function SectionBlock({ name, onMore }: { name: string; onMore: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => { fetchArticles(name, null, 0).then((r) => setRows(r.data.slice(0, 5))); }, [name]);
  if (rows && !rows.length) return null;
  const top = rows?.find((a) => thumbOf(a)) || rows?.[0];
  const rest = (rows || []).filter((a) => a !== top).slice(0, 4);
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
          {thumbOf(top) && <img src={thumbOf(top)!} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 10, objectFit: "cover", background: BG, display: "block" }} />}
          <div className="an-clamp2" style={{ fontSize: 17, fontWeight: 800, color: "#111", lineHeight: "25px", marginTop: 10, letterSpacing: "-0.3px" }}>{top.title}</div>
          <div style={{ fontSize: 12.5, color: SUB, marginTop: 4 }}>{top.author_name || "공실뉴스"} · {ago(top.published_at)}</div>
        </Link>
      )}
      {rest.map((a, k) => <NewsRow key={a.id} a={a} last={k === rest.length - 1} />)}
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
              <span style={{ position: "absolute", left: 8, bottom: 8, width: 28, height: 28, borderRadius: 14, background: "rgba(220,38,38,.9)", color: "#fff", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center" }}>▶</span>
            </div>
            <div className="an-clamp2" style={{ color: "#e5e7eb", fontSize: 14, fontWeight: 700, lineHeight: "20px", marginTop: 8 }}>{a.title}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ── 많이 본 뉴스 TOP 5 — 1주·1달은 그 기간 조회수, 3·6·12개월은 그 기간에 올라온 기사의 전체 조회수 ── */
const PERIODS = [["1week", "지난 1주일"], ["1month", "지난 1달"], ["3months", "지난 3개월"], ["6months", "지난 6개월"], ["1year", "지난 1년"]] as const;
type Period = (typeof PERIODS)[number][0];
function Popular({ sec, sub, title = "많이 본 뉴스", pick = false }: { sec?: string | null; sub?: string | null; title?: string; pick?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [period, setPeriod] = useState<Period>("1week");
  useEffect(() => {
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
    q.order("published_at", { ascending: false }).limit(5).then(({ data }) => { if (alive) setRows((data as Row[]) || []); });
    return () => { alive = false; };
  }, [sec, sub, period]);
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
      {(rows || []).map((a, k) => (
        <Link key={a.id} href={href(a)} className="an-press" style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 6px", margin: "0 -4px", borderBottom: k === (rows || []).length - 1 ? "none" : "1px solid #e5e7eb", textDecoration: "none" }}>
          <span style={{ width: 20, fontSize: 17, fontWeight: 800, fontStyle: "italic", textAlign: "center", color: k < 3 ? "#508bf5" : "#71717a", flexShrink: 0 }}>{k + 1}</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 600, color: "#1f2937", lineHeight: "24px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.title}</span>
        </Link>
      ))}
      {rows && !rows.length && <div style={{ color: SUB, padding: "12px 0" }}>이 기간에 기사가 없어요.</div>}
    </section>
  );
}

/* ── 섹션 추천 뉴스 — 관리자가 "중요"로 지정한 그 섹션 기사, 큰 사진으로 넘기기 · "3 / 356" · ‹ › ── */
function Recommended({ sec, sub }: { sec: string; sub?: string | null }) {
  const [list, setList] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let q = base({ count: true }).eq("is_important", true).in("section1", sec1In(sec));
    if (sub) q = q.in("section2", getSection2Aliases(sub));
    let alive = true;
    q.order("published_at", { ascending: false }).limit(30).then(({ data, count }) => {
      if (!alive) return;
      setList(((data as Row[]) || []).filter((a) => thumbOf(a)));
      setTotal(count || 0);
    });
    return () => { alive = false; };
  }, [sec, sub]);
  const { i, go, props } = useSnap(list.length, false);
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
          <Link key={a.id} href={href(a)} style={{ position: "relative", flex: "0 0 100%", aspectRatio: "1 / 0.72", scrollSnapAlign: "start", display: "block", borderRadius: 12, overflow: "hidden" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbOf(a)!} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.35)" }} />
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
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [end, setEnd] = useState(false);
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

  useEffect(() => { load(0); }, [load]);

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
        <Popular sec={sec} sub={sub} title={`${sub ? section2Label(sub) : sec} 많이 본 뉴스`} pick />
        <div style={{ ...secBox, padding: "14px 20px" }}><h3 style={secTitle}>{sub ? section2Label(sub) : sec} 최신 기사</h3></div>
      </div>
      <div style={{ padding: "0 20px" }}>
        {rows.map((a, k) => <NewsRow key={a.id} a={a} last={k === rows.length - 1} />)}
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
  const [sec, setSecState] = useState<string | null>(initialSec);
  const [sub, setSub] = useState<string | null>(initialSub || null);
  const [searchOpen, setSearchOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  // 칸을 바꾸면 주소도 그 칸으로 (새로 고침·뒤로 가기 해도 같은 칸) — 화면은 다시 그리지 않고 주소만
  const setSec = (v: string | null) => {
    setSecState(v);
    setSub(null);
    const path = v ? SECTIONS.find((x) => x.name === v)?.path || "/m/news" : "/m/news";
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
    if (typeof window !== "undefined" && window.history.length > 1 && document.referrer.includes(window.location.host)) router.back();
    else router.push("/m");
  };

  const icon = { width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", padding: 0, color: "#111827" } as React.CSSProperties;

  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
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
          {[null, ...SECTIONS.map((x) => x.name)].map((n) => {
            const on = sec === n;
            return (
              <button key={n || "all"} onClick={() => setSec(n)} className="an-btn"
                style={{ flexShrink: 0, padding: "12px 9px", borderBottom: `2px solid ${on ? NAVY : "transparent"}`, fontSize: 14, fontWeight: on ? 900 : 700, color: on ? NAVY : SUB, whiteSpace: "nowrap", marginBottom: -1 }}>
                {n || "전체"}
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
                  style={{ flexShrink: 0, border: `1px solid ${on ? NAVY : LINE}`, background: on ? NAVY : "#fff", borderRadius: 99, padding: "6px 11px", fontSize: 12.5, fontWeight: 700, color: on ? "#fff" : "#4b5563", whiteSpace: "nowrap" }}>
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
          <VideoRow />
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
