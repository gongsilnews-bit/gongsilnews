"use client";
/**
 * 뉴스·SNS자동화 — [공실뉴스 기사] · [단지시세정보] (2026-12-10 사장님 회의)
 *  왼쪽 메뉴 다섯 칸: 내 물건 · 네트워크공실 · 내 기사(뉴스칼럼 화면) · 공실뉴스 기사 · 단지시세정보
 *  모양은 [네트워크공실]과 같이 — 맨 앞 주황 [＋ 가져오기] + 사각 카드 + 아래 SNS 아이콘 줄 (사장님: "사각형에 하단 SNS 모양이 좋아")
 *  - 기사: 공실뉴스 기사만 (매물 기사 빼고). 요약 + 원문 링크, 본문 통째로 옮기지 않기
 *  - 단지시세정보: 공실네트워크 지도에서 고른다. 국토부 실거래·단지 정보 그대로, 출처·기준일, 동·호수 없이
 *  카드를 누르면 글쓰기 작업 화면(블로그·인스타·스레드·페이스북·쇼츠 대본) — 공실뉴스 기사 칸은 없다.
 *  공실뉴스 기사 목록은 서버(article_picks, 홈페이지에도 나옴) · 단지 목록과 글쓰기 작업은 이 브라우저.
 */
import React, { useCallback, useEffect, useState } from "react";
import { addArticlePick, getMyArticlePicks, removeArticlePick, snsNewsArticleSource, snsNewsArticles, type PickedArticle, type SnsNewsArticle } from "@/app/actions/studioSnsSources";
import { writingComplexFacts } from "@/app/actions/writingFacts";
import { studioBridge } from "../studio-web";
import WorkCardGrid, { LinkNotice, type WorkCard } from "./WorkCardGrid";
import { useHomepageBase, CardMenu, IconOut, IconStar, IconLink, IconTrash, SITE, kakaoShare, type MenuItem } from "./VacancyCardGrid";
import { IconSend } from "./AdminIcons";
import { getHomepageBase } from "@/app/actions/homepage";
import { fullPrice } from "@/utils/aptMapShared";

type Theme = { cardBg: string; textPrimary: string; textSecondary: string; border: string; darkMode?: boolean };

/* 카드 아래 아이콘 줄 — 네트워크공실과 같이: 첫 칸(집 모양) = 원문(기사·단지) 링크, 나머지 = SNS */
const CHANNELS: [string, string][] = [["listing", "원문"], ["blog", "네이버 블로그"], ["instagram", "인스타그램"], ["threads", "스레드"], ["facebook", "페이스북"], ["youtube", "유튜브"]];
/* 카드를 누르면 글쓰기 작업 화면 (뉴스칼럼·자유 글쓰기와 같은 작업대, 공실뉴스 기사 칸은 뺀다 — 2026-12-10 사장님) */
type ColBridge = { column: { create: (source: unknown) => Promise<{ id: string }>; get: (id: string) => Promise<{ id: string; source?: { news?: { url?: string } } } | null>; setUrl?: (id: string, url: string) => Promise<unknown>; recapture?: (id: string) => Promise<unknown> } };
const colBridge = () => studioBridge<ColBridge>();
/* 글쓰기 AI 에게 주는 추가 요청 — 표시광고·저작권 원칙 */
const NEWS_ANGLE = "공실뉴스 기사를 소개하는 글이다. 기사 내용을 짧게 요약하고 원문 기사 링크로 안내한다. 기사 문장을 그대로 옮기지 않는다. 특정 매물을 광고하지 않는다. 면적은 ㎡로만 쓴다. 급매·최저가·수익 보장 같은 과장 표현은 쓰지 않는다.";
const COMPLEX_ANGLE = "국토교통부 실거래가·공동주택 기본정보로 이 단지 시세를 알려 주는 글이다. 자료에 있는 숫자만 쓰고, 출처(국토교통부 실거래가)와 기준일을 밝힌다. 동·호수는 쓰지 않는다. 비싸다·싸다·오른다·투자 가치 같은 판단이나 전망은 쓰지 않는다. 특정 매물을 광고하지 않는다. 면적은 ㎡로만 쓴다.";
/** 카드 → 작업 탭 (위쪽·집 모양 아닌 칸) */
const tabOf = (t: string) => (["blog", "instagram", "threads", "facebook", "youtube"].includes(t) ? t : "blog");

/* ── 가져온 목록 (이 브라우저) ── */
type PickComplex = { id: string; name: string; dong: string; kind: string; at: string; colId?: string };
const keyOf = (kind: "news" | "complex", memberId: string) => `gs-sns-picks:${kind}:${memberId || "me"}`;
function loadPicks<T>(k: string): T[] { try { const v = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } }
function savePicks<T>(k: string, v: T[]) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
const day = (iso: string) => (iso ? iso.slice(0, 10).replace(/-/g, ".") + "." : "");

function usePicks<T extends { id: string }>(kind: "news" | "complex", memberId: string) {
  const [list, setList] = useState<T[] | null>(null);
  useEffect(() => { setList(loadPicks<T>(keyOf(kind, memberId))); }, [kind, memberId]);
  const put = useCallback((next: T[]) => { setList(next); savePicks(keyOf(kind, memberId), next); }, [kind, memberId]);
  const add = useCallback((item: T) => { const cur = loadPicks<T>(keyOf(kind, memberId)).filter((x) => x.id !== item.id); put([item, ...cur]); }, [kind, memberId, put]);
  const remove = (id: string) => put(loadPicks<T>(keyOf(kind, memberId)).filter((x) => x.id !== id));
  const patch = (id: string, p: Partial<T>) => put(loadPicks<T>(keyOf(kind, memberId)).map((x) => (x.id === id ? { ...x, ...p } : x)));
  return { list, add, remove, patch };
}

/** 카드의 작업(칼럼)을 열거나 처음이면 만든다 */
function useOpenWork(onOpenWork: (colId: string, tab: string) => void) {
  const [busy, setBusy] = useState("");
  const open = async (colId: string | undefined, make: () => Promise<string>, tab: string, save: (colId: string) => void) => {
    const b = colBridge();
    if (!b || busy) return;
    try {
      if (colId && (await b.column.get(colId).catch(() => null))) return onOpenWork(colId, tabOf(tab));
      setBusy("글쓰기 재료를 모으는 중…");
      const id = await make();
      save(id);
      onOpenWork(id, tabOf(tab));
    } catch (e) { alert(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(""); }
  };
  return { busy, open };
}

const placeholderIcon = (d: string) => (
  <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="#adb5bd" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const NEWS_ICON = "M4 5h12v14H5a1 1 0 0 1-1-1zM16 9h4v9a1 1 0 0 1-1 1h-3M7 9h6M7 12h6M7 15h4";
const BLDG_ICON = "M4 21V7l6-3v17M10 21V10l10 3v8M3 21h18M6.5 9v.01M6.5 12v.01M6.5 15v.01M13 15v.01M16 15v.01M13 18v.01M16 18v.01";

const Busy = ({ text }: { text: string }) => (
  <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(17,24,39,.35)", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <div style={{ background: "#fff", borderRadius: 12, padding: "18px 26px", fontSize: 14.5, fontWeight: 700, color: "#1a3a6b", boxShadow: "0 10px 30px rgba(0,0,0,.25)" }}>{text}</div>
  </div>
);

/** 즐겨찾기 — 이 기기에 회원별로, 별 누른 카드가 맨 앞 (내 기사 카드와 같이) */
function useFavs(key: string) {
  const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => { try { setFavs(JSON.parse(localStorage.getItem(key) || "[]")); } catch { setFavs([]); } }, [key]);
  const toggle = (id: string) => setFavs((cur) => {
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    return next;
  });
  const sort = <T extends { id: string }>(list: T[]) => [...list.filter((x) => favs.includes(x.id)), ...list.filter((x) => !favs.includes(x.id))];
  return { favs, toggle, sort };
}
type MenuAt = { id: string; x: number; y: number } | null;
const Flash = ({ text }: { text: string }) => (text ? <div style={{ position: "fixed", left: "50%", bottom: 40, transform: "translateX(-50%)", zIndex: 3100, background: "#212529", color: "#fff", padding: "10px 18px", borderRadius: 10, fontSize: 13.5, fontWeight: 700 }}>{text}</div> : null);
function useFlash() {
  const [flash, setFlash] = useState("");
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(""), 2500); return () => clearTimeout(t); }, [flash]);
  return { flash, setFlash };
}


/* ── 공실뉴스 기사 — 가져온 목록은 서버(article_picks): 내 홈페이지 [기사·칼럼]에도 올라간다 (2026-12-10 사장님 회의) ── */
const colKey = (memberId: string) => `gs-sns-colid:news:${memberId || "me"}`; // 기사 → 이 브라우저의 글쓰기 작업 번호
function loadColIds(memberId: string): Record<string, string> { try { return JSON.parse(localStorage.getItem(colKey(memberId)) || "{}") || {}; } catch { return {}; } }

export function StudioNewsSource({ theme, memberId, onOpenWork }: { theme: Theme; memberId: string; onOpenWork: (colId: string, tab: string) => void }) {
  const [list, setList] = useState<PickedArticle[] | null>(null);
  const [error, setError] = useState("");
  const homepage = useHomepageBase(memberId);
  const work = useOpenWork(onOpenWork);
  const reload = useCallback(() => {
    getMyArticlePicks().then((r) => { if (r.success) { setList(r.data); setError(""); } else { setList([]); setError(r.error); } }).catch(() => { setList([]); setError("목록을 불러오지 못했어요."); });
  }, []);
  // 처음 만들 때 이 브라우저에만 두었던 목록은 서버로 옮긴다 (한 번)
  useEffect(() => {
    const old = loadPicks<{ id: string }>(keyOf("news", memberId));
    if (!old.length) { reload(); return; }
    Promise.all(old.map((x) => addArticlePick(x.id).catch(() => null))).then((rs) => {
      if (rs.every((r) => r?.success)) try { localStorage.removeItem(keyOf("news", memberId)); } catch {}
      const ids = loadColIds(memberId);
      (old as { id: string; colId?: string }[]).forEach((x) => { if (x.colId && !ids[x.id]) ids[x.id] = x.colId; });
      try { localStorage.setItem(colKey(memberId), JSON.stringify(ids)); } catch {}
    }).finally(reload);
  }, [memberId, reload]);
  // 글 속 [기사 보기] 링크 — 내 홈페이지가 있으면 내 홈페이지의 그 기사, 없으면 공실뉴스 (2026-12-10 사장님)
  //  홈페이지 주소는 화면이 뜰 때 늦게 읽히므로, 쓸 때 한 번 더 확실히 읽는다
  const linkOf = async (no: number) => {
    const base = homepage || (memberId ? await getHomepageBase(memberId).catch(() => "") : "");
    return base ? `${base}/news/${no}` : `${SITE}/news/${no}`;
  };
  const makeNews = async (a: PickedArticle) => {
    const r = await snsNewsArticleSource(a.id);
    if (!r.success) throw new Error(r.error);
    const c = await colBridge()!.column.create({ mode: "news", angle: NEWS_ANGLE, media: r.data.photos,
      news: { title: r.data.title, publisher: "공실뉴스", publishedAt: r.data.publishedAt, url: await linkOf(r.data.no), body: r.data.body } });
    // 처음부터 화면 캡처까지 — 내 홈페이지 기사 화면 (2026-12-10 사장님: "처음할때 그렇게 해줘")
    await colBridge()!.column.recapture?.(c.id).catch(() => null);
    return c.id;
  };
  const [open, setOpen] = useState(false);
  const fav = useFavs(`gs-newspick-fav:${memberId || "me"}`);
  const [menu, setMenu] = useState<MenuAt>(null);
  const { flash, setFlash } = useFlash();
  const shareUrl = (a: PickedArticle) => (homepage ? `${homepage}/news/${a.no}` : `${SITE}/news/${a.no}`);
  const openWork = (a: PickedArticle, t: string) => void (async () => {
    // 예전에 만든 작업이면 링크만 내 홈페이지 기사로 바꾼다 — 써 둔 글은 그대로, 새로 쓰는 글부터
    const old = loadColIds(memberId)[a.id];
    const b = colBridge();
    if (old && b?.column.setUrl) {
      const c = await b.column.get(old).catch(() => null);
      const want = await linkOf(a.no);
      if (c && c.source?.news?.url !== want) await b.column.setUrl(old, want).catch(() => null);
    }
  })().then(() => work.open(loadColIds(memberId)[a.id], () => makeNews(a), t, (colId) => {
    const ids = loadColIds(memberId); ids[a.id] = colId;
    try { localStorage.setItem(colKey(memberId), JSON.stringify(ids)); } catch {}
  }));
  const groups = (a: PickedArticle): MenuItem[][] => [
    [
      { label: "공실뉴스에서 보기", icon: <IconOut />, go: () => { window.open(`${SITE}/news/${a.no}`, "_blank", "noopener"); } },
      ...(homepage ? [{ label: "내 홈페이지에서 보기", icon: <IconOut />, go: () => { window.open(`${homepage}/news/${a.no}`, "_blank", "noopener"); } }] : []),
      { label: fav.favs.includes(a.id) ? "즐겨찾기 해제" : "즐겨찾기", icon: <IconStar />, go: () => fav.toggle(a.id) },
    ],
    [{ label: "블로그·SNS 글 쓰기", icon: <IconSend />, note: "이 기사로", go: () => openWork(a, "blog") }],
    [
      { label: "카카오톡으로 보내기", icon: <IconSend />, note: homepage ? "내 홈페이지 링크" : "친구·단톡방", go: () => {
          void kakaoShare({ title: a.title, description: homepage ? "맡길 물건이 있으면 홈페이지에 남겨 주세요" : "공실뉴스", imageUrl: a.thumb, url: shareUrl(a), button: "기사 보기", homepage })
            .catch((e) => setFlash(e instanceof Error ? e.message : "카카오톡을 열지 못했어요."));
        } },
      { label: "링크 복사", icon: <IconLink />, note: homepage ? "내 홈페이지" : undefined, go: () => { void navigator.clipboard.writeText(shareUrl(a)).then(() => setFlash(homepage ? "내 홈페이지 기사 링크를 복사했어요." : "기사 링크를 복사했어요.")).catch(() => setFlash("복사하지 못했어요.")); } },
    ],
    [{ label: "삭제", icon: <IconTrash />, danger: true, note: "내 목록·홈페이지에서만", go: async () => {
        if (!confirm(`"${a.title}" 기사를 내 목록에서 뺄까요?\n내 홈페이지 [기사·칼럼]에서도 내려가요. 공실뉴스 기사는 그대로예요.`)) return;
        const r = await removeArticlePick(a.id);
        if (!r.success) return setFlash(r.error || "빼지 못했어요.");
        setFlash("목록에서 뺐어요."); reload();
      } }],
  ];
  const menuFor = menu && (list || []).find((x) => x.id === menu.id);
  const cards: WorkCard[] | null = list && fav.sort(list).map((a) => ({
    id: a.id, badge: "공실뉴스", date: day(a.pickedAt), title: a.title, headline: a.section.split(" › ")[1] || a.section, line1: `기사 ${a.no} · 발행 ${day(a.publishedAt)}`,
    line2: homepage ? "내 홈페이지 [기사·칼럼]에 올라감" : "", thumb: a.thumb, done: { listing: true }, links: { listing: `/news/${a.no || a.id}` },
  }));
  return (
    <div>
      <LinkNotice darkMode={theme.darkMode} />
      {work.busy && <Busy text={work.busy} />}
      {error && <div style={{ marginBottom: 12, fontSize: 13, color: "#c53030" }}>{error}</div>}
      <WorkCardGrid theme={theme} cards={cards} channels={CHANNELS} addLabel="기사 가져오기" onAdd={() => setOpen(true)}
        placeholder={placeholderIcon(NEWS_ICON)}
        favIds={fav.favs} onFav={fav.toggle} onMenu={(id, x, y) => setMenu({ id, x, y })}
        onOpen={(id, t) => {
          const a = (list || []).find((x) => x.id === id);
          if (!a) return;
          if (t === "listing") window.open(homepage ? `${homepage}/news/${a.no}` : `/news/${a.no || a.id}`, "_blank", "noopener");
          else openWork(a, t);
        }} />
      <div style={{ marginTop: 14, fontSize: 12, color: theme.textSecondary }}>가져온 기사는 내 홈페이지 [기사·칼럼]에 "공실뉴스" 딱지와 함께 올라가요.</div>
      {menu && menuFor && <CardMenu theme={theme as unknown as React.ComponentProps<typeof CardMenu>["theme"]} title={menuFor.title} sub={`기사 ${menuFor.no} · 공실뉴스`} x={menu.x} y={menu.y} groups={groups(menuFor)} onClose={() => setMenu(null)} />}
      <Flash text={flash} />
      {open && <NewsPickDialog theme={theme} picked={new Set((list || []).map((x) => x.id))} onClose={() => setOpen(false)}
        onPick={async (a) => {
          const r = await addArticlePick(a.id);
          if (!r.success) return alert(r.error);
          setOpen(false); reload();
        }} />}
    </div>
  );
}

/** [＋ 기사 가져오기] 창 — 공실뉴스 기사 (매물 기사 빼고) */
function NewsPickDialog({ theme, picked, onClose, onPick }: { theme: Theme; picked: Set<string>; onClose: () => void; onPick: (a: SnsNewsArticle) => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<SnsNewsArticle[] | null>(null);
  const [error, setError] = useState("");
  const load = (t: string) => {
    setRows(null); setError("");
    snsNewsArticles(t).then((r) => { if (r.success) setRows(r.data); else { setRows([]); setError(r.error); } }).catch(() => { setRows([]); setError("기사를 불러오지 못했어요."); });
  };
  useEffect(() => { load(""); }, []);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(17,24,39,.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 980, maxWidth: "100%", maxHeight: "88vh", display: "flex", flexDirection: "column", background: theme.cardBg, borderRadius: 14, overflow: "hidden", boxShadow: "0 18px 50px rgba(0,0,0,.35)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 20px", borderBottom: `1px solid ${theme.border}` }}>
          <b style={{ fontSize: 17, color: theme.textPrimary }}>기사 가져오기</b>
          <span style={{ fontSize: 12.5, color: theme.textSecondary }}>공실뉴스에 발행된 기사 · 매물 기사는 빠져요</span>
          <span style={{ flex: 1 }} />
          <button onClick={onClose} aria-label="닫기" style={{ border: 0, background: "none", fontSize: 22, color: theme.textSecondary, cursor: "pointer" }}>✕</button>
        </div>
        <div style={{ display: "flex", gap: 8, padding: "12px 20px" }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load(q)} placeholder="기사 제목이나 기사 번호" autoFocus
            style={{ flex: 1, maxWidth: 420, padding: "9px 12px", border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 13.5, background: theme.cardBg, color: theme.textPrimary, fontFamily: "inherit" }} />
          <button onClick={() => load(q)} style={{ padding: "9px 16px", borderRadius: 8, border: 0, background: "#1a3a6b", color: "#fff", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>찾기</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "4px 20px 20px" }}>
          {rows === null ? <div style={{ fontSize: 13, color: theme.textSecondary }}>불러오는 중…</div>
            : error ? <div style={{ fontSize: 13, color: "#c53030" }}>{error}</div>
            : rows.length === 0 ? <div style={{ fontSize: 13, color: theme.textSecondary }}>맞는 기사가 없어요.</div>
            : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 12 }}>
                {rows.map((a) => {
                  const has = picked.has(a.id);
                  return (
                    <button key={a.id} onClick={() => onPick(a)} disabled={has} title={has ? "이미 가져온 기사예요" : "이 기사 가져오기"}
                      style={{ position: "relative", display: "flex", flexDirection: "column", textAlign: "left", padding: 0, border: `1px solid ${theme.border}`, borderRadius: 10, overflow: "hidden", background: theme.cardBg, cursor: has ? "default" : "pointer", opacity: has ? 0.5 : 1, fontFamily: "inherit" }}>
                      <div style={{ width: "100%", aspectRatio: "16 / 9", background: theme.darkMode ? "#2c2d31" : "#f1f3f5" }}>
                        {a.thumb && <img src={a.thumb} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                      </div>
                      {has && <span style={{ position: "absolute", left: 8, top: 8, fontSize: 11, fontWeight: 800, padding: "2px 7px", borderRadius: 6, background: "#2f9e44", color: "#fff" }}>가져옴</span>}
                      <div style={{ padding: "9px 11px" }}>
                        <div style={{ fontSize: 11.5, color: theme.textSecondary, marginBottom: 3 }}>{a.section} · {a.publishedAt}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{a.title}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
        </div>
      </div>
    </div>
  );
}

/* ── 단지시세정보 — [＋ 단지 가져오기] → 새 창 공실네트워크(/gongsil?aptPick=sns)에서 단지를 누르고
   단지 창 아래 [✍ 이 단지로 SNS 글 쓰기] → 창이 닫히고 카드로 들어온다 (2026-12-10 사장님: "지도에서 고르게") ── */
const KIND_KO: Record<string, string> = { apt: "아파트", offi: "오피스텔", villa: "빌라" };
type Trade = { a: number; d: string; f: number; p: number };
type Live = { headline: string; line2: string; build: string };

export function StudioComplexSource({ theme, memberId, onOpenWork }: { theme: Theme; memberId: string; onOpenWork: (colId: string, tab: string) => void }) {
  const { list, add, remove, patch } = usePicks<PickComplex>("complex", memberId);
  const work = useOpenWork(onOpenWork);
  const makeComplex = async (c: PickComplex) => {
    const r = await writingComplexFacts(c.id);
    if (!r.success) throw new Error(r.error);
    const made = await colBridge()!.column.create({ mode: "topic", angle: COMPLEX_ANGLE,
      topic: { subject: `${c.dong} ${r.data.title} 실거래 시세`, complexName: r.data.title, memo: `${r.data.text}\n- 단지 위치·시세 보기: ${window.location.origin}/gongsil?apt=${encodeURIComponent(c.id)}` } });
    // 처음부터 화면 캡처까지 — 내 홈페이지 단지 화면 5장 (2026-12-10 사장님: "처음할때 그렇게 해줘")
    await colBridge()!.column.recapture?.(made.id).catch(() => null);
    return made.id;
  };
  const [live, setLive] = useState<Record<string, Live>>({});
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "gs-apt-pick") return;
      const d = e.data as { id?: string; name?: string; dong?: string; kind?: string };
      if (d.id) add({ id: String(d.id), name: String(d.name || ""), dong: String(d.dong || ""), kind: String(d.kind || "apt"), at: new Date().toISOString() });
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [add]);
  // 카드의 시세 줄 — 국토부 실거래 최근 값 (가져올 때 적어 두지 않고 그때그때 읽는다)
  useEffect(() => {
    (list || []).filter((c) => !live[c.id]).forEach((c) => {
      fetch(`/api/apt-prices?id=${encodeURIComponent(c.id)}`).then((r) => r.json()).then((r) => {
        const x = r?.complex; if (!r?.success || !x) return;
        const trades = ((x.trades || []) as Trade[]).slice().sort((p, q) => q.d.localeCompare(p.d));
        const yearAgo = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
        const n = trades.filter((t) => t.d >= yearAgo).length;
        const t = trades[0];
        const built = x.info?.useAprDay ? String(x.info.useAprDay).slice(0, 4) : x.build_year ? String(x.build_year) : "";
        setLive((m) => ({ ...m, [c.id]: {
          headline: t ? `최근 매매 ${fullPrice(t.p)}` : "최근 매매 없음",
          line2: t ? `전용 ${Number(t.a.toFixed(2))}㎡ · ${t.d.replace(/-/g, ".")} · 최근 1년 ${n}건` : "국토부 실거래 기준",
          build: [x.info?.households ? `${x.info.households}세대` : "", built ? `${built}년 준공` : ""].filter(Boolean).join(" · "),
        } }));
      }).catch(() => {});
    });
  }, [list]); // eslint-disable-line react-hooks/exhaustive-deps
  const openMap = () => { window.open(`${window.location.origin}/gongsil?aptPick=sns`, "gs-apt-pick", "width=1400,height=900"); };
  const fav = useFavs(`gs-complexpick-fav:${memberId || "me"}`);
  const [menu, setMenu] = useState<MenuAt>(null);
  const { flash, setFlash } = useFlash();
  // 공유 링크 = 내 홈페이지 공실네트워크 지도의 그 단지 창 (홈페이지 없으면 공실뉴스 지도) (2026-12-10 사장님: 단지 시세정보 카톡 공유)
  const homepage = useHomepageBase(memberId);
  const mapUrl = (id: string) => (homepage ? `${homepage}/network?apt=${encodeURIComponent(id)}` : `${SITE}/gongsil?apt=${encodeURIComponent(id)}`);
  const openWork = (c: PickComplex, t: string) => void work.open(c.colId, () => makeComplex(c), t, (colId) => patch(c.id, { colId }));
  const groups = (c: PickComplex): MenuItem[][] => [
    [
      { label: "공실네트워크에서 보기", icon: <IconOut />, go: () => { window.open(`/gongsil?apt=${encodeURIComponent(c.id)}`, "_blank", "noopener"); } },
      ...(homepage ? [{ label: "내 홈페이지에서 보기", icon: <IconOut />, go: () => { window.open(mapUrl(c.id), "_blank", "noopener"); } }] : []),
      { label: fav.favs.includes(c.id) ? "즐겨찾기 해제" : "즐겨찾기", icon: <IconStar />, go: () => fav.toggle(c.id) },
    ],
    [{ label: "블로그·SNS 글 쓰기", icon: <IconSend />, note: "이 단지로", go: () => openWork(c, "blog") }],
    [
      { label: "카카오톡으로 보내기", icon: <IconSend />, note: homepage ? "내 홈페이지 링크" : "친구·단톡방", go: () => {
          const l = live[c.id];
          void kakaoShare({ title: `${c.dong} ${c.name} 실거래 시세`.trim(), description: [l?.headline, l?.line2].filter(Boolean).join(" · ") || "국토교통부 실거래가 기준", url: mapUrl(c.id), button: "단지 시세 보기", homepage })
            .catch((e) => setFlash(e instanceof Error ? e.message : "카카오톡을 열지 못했어요."));
        } },
      { label: "링크 복사", icon: <IconLink />, note: homepage ? "내 홈페이지" : "단지 시세 지도", go: () => { void navigator.clipboard.writeText(mapUrl(c.id)).then(() => setFlash(homepage ? "내 홈페이지 단지 시세 링크를 복사했어요." : "단지 시세 링크를 복사했어요.")).catch(() => setFlash("복사하지 못했어요.")); } },
    ],
    [{ label: "삭제", icon: <IconTrash />, danger: true, note: "내 목록에서만", go: () => { if (confirm(`"${c.name}" 단지를 목록에서 뺄까요?`)) { remove(c.id); setFlash("목록에서 뺐어요."); } } }],
  ];
  const menuFor = menu && (list || []).find((x) => x.id === menu.id);
  const cards: WorkCard[] | null = list && fav.sort(list).map((c) => {
    const l = live[c.id];
    return {
      id: c.id, badge: "단지시세", date: day(c.at), title: `${c.dong} ${KIND_KO[c.kind] || ""} ${c.name}`.trim(), headline: l?.headline || "",
      line1: [KIND_KO[c.kind] || c.kind, l?.build].filter(Boolean).join(" | "), line2: l?.line2 || "",
      thumb: null, done: { listing: true }, links: { listing: `/gongsil?apt=${encodeURIComponent(c.id)}` },
    };
  });
  return (
    <div>
      <LinkNotice darkMode={theme.darkMode} />
      {work.busy && <Busy text={work.busy} />}
      <WorkCardGrid theme={theme} cards={cards} channels={CHANNELS} addLabel="단지 가져오기" onAdd={openMap}
        placeholder={placeholderIcon(BLDG_ICON)}
        favIds={fav.favs} onFav={fav.toggle} onMenu={(id, x, y) => setMenu({ id, x, y })}
        onOpen={(id, t) => {
          const c = (list || []).find((x) => x.id === id);
          if (!c) return;
          if (t === "listing") window.open(`/gongsil?apt=${encodeURIComponent(id)}`, "_blank", "noopener");
          else openWork(c, t);
        }} />
      {menu && menuFor && <CardMenu theme={theme as unknown as React.ComponentProps<typeof CardMenu>["theme"]} title={menuFor.name} sub={`${menuFor.dong} · 단지시세`} x={menu.x} y={menu.y} groups={groups(menuFor)} onClose={() => setMenu(null)} />}
      <Flash text={flash} />
      <div style={{ marginTop: 14, fontSize: 12, color: theme.textSecondary }}>[단지 가져오기]를 누르면 공실네트워크 지도가 새 창으로 열려요. 단지를 누르고 단지 창 아래 [✍ 이 단지로 SNS 글 쓰기]를 누르면 여기 카드로 들어옵니다.</div>
    </div>
  );
}
