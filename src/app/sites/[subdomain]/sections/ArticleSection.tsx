"use client";

import React from "react";
import SectionTitle from "./SectionTitle";
import type { Theme } from "../theme";
import OpenVeil from "./OpenVeil";
import { usePreviewPhone, isPhoneNow } from "../previewDevice";

interface Props {
  officeName: string;
  theme: Theme;
  articles: any[];
  /** 새 창 주소를 만든다. 로컬·미리보기에서는 /sites/{주소} 가 앞에 붙는다 */
  hrefFor: (path: string) => string;
  /** [기사 더보기]를 누르면 갈 기사·칼럼 페이지 (2026-12-01 사장님) — 없으면 그 자리에서 더 펼친다 (기사·칼럼 페이지·편집기 미리보기) */
  moreHref?: string;
  /** 기사·칼럼 페이지: 페이지 제목이 이미 있어 칸 제목은 뺀다 (2026-12-01 사장님: "반복됨") */
  noTitle?: boolean;
}

const BACK_KEY = "gs-as-back"; // 기사를 열었다 [뒤로] 올 때 되살릴 목록 자리

/** 2026-09-21T11:30 → "2026.09.21 11:30" */
function pressDate(v?: string): string {
  if (!v) return "";
  const d = v.slice(0, 10).replace(/-/g, ".");
  const t = v.slice(11, 16);
  return t ? `${d} ${t}` : d;
}

/**
 * 기사 · 칼럼.
 *
 * 공실뉴스 기사 목록과 같은 모양으로 깐다 — 왼쪽 사진, 오른쪽 제목·요약·출처.
 * 중개사가 쓴 글이 신문 기사와 같은 꼴로 보여야 "광고 글"이 아니라 "취재한 사람"으로
 * 읽힌다. 카드로 만들면 아래 매물 카드와 섞여서 둘 다 흐려진다.
 *
 * 본문은 새 창으로 넘긴다. 이 탭에는 접수 폼이 그대로 남는다. 링크는 포털이 아니라
 * 이 서브도메인 안이다 — 포털 기사 화면에는 다른 중개사의 기사와 광고가 붙어 있다.
 */
export default function ArticleSection({ officeName, theme, articles, hrefFor, moreHref, noTitle }: Props) {
  const forcedPhone = usePreviewPhone();
  /**
   * 매물과 같은 방식으로 새 창에 띄운다. 기사는 읽는 물건이라 창을 좀 더 넓게 잡는다.
   * 폰에는 팝업 창이 없으므로 모바일 서식(/m)으로 보낸다.
   */
  const [opening, setOpening] = React.useState(false);

  // 처음엔 최신 5개, 나머지는 [더보기]로. 세로 목록이라 다 깔면 아래 접수 폼이 멀어진다.
  const PAGE = 5;
  const [limit, setLimit] = React.useState(PAGE);
  const remaining = articles.length - limit;

  // 기사를 열었다가 [뒤로] 오면 다시 5개로 줄어 보던 자리에 다른 기사가 나왔다 (2026-12-07 사장님)
  //  열기 직전에 펼친 개수 · 스크롤 자리를 적어 두고, 뒤로 돌아왔을 때만 되살린다 (메뉴로 새로 들어오면 처음부터)
  const backScroll = React.useRef<number | null>(null);
  const saveForBack = () => {
    try { sessionStorage.setItem(BACK_KEY, JSON.stringify({ path: window.location.pathname, at: Date.now(), y: window.scrollY, limit })); } catch {}
  };
  React.useLayoutEffect(() => {
    let st: any = null;
    try { st = JSON.parse(sessionStorage.getItem(BACK_KEY) || "null"); sessionStorage.removeItem(BACK_KEY); } catch {}
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!st || nav?.type !== "back_forward" || st.path !== window.location.pathname || Date.now() - st.at > 6 * 3600e3) return;
    if (Number(st.limit) > PAGE) setLimit(Number(st.limit));
    backScroll.current = Number(st.y) || 0;
  }, []);
  React.useEffect(() => {
    const y = backScroll.current;
    if (y == null) return;
    backScroll.current = null;
    const go = () => window.scrollTo(0, y);
    requestAnimationFrame(go);
    const t = setTimeout(go, 250);
    return () => clearTimeout(t);
  });

  // 기사·칼럼 페이지: 아래로 내려 [더보기] 자리에 닿으면 저절로 다음 기사를 펼친다 (2026-12-02 사장님) — 단추는 그대로 두어 눌러도 된다
  const moreRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = moreRef.current;
    if (!el || moreHref || remaining <= 0 || forcedPhone !== undefined) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((n) => n + PAGE); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [moreHref, remaining, limit, forcedPhone]);

  /*
   * 뒤로가기로 돌아오면 브라우저가 화면을 캐시에서 그대로 되살린다.
   * 그때 막이 덮인 채로 남으면 홈페이지가 영영 안 보인다. pageshow 에서 걷는다.
   */
  React.useEffect(() => {
    const clear = (e: PageTransitionEvent) => { setOpening(false); if (e.persisted) try { sessionStorage.removeItem(BACK_KEY); } catch {} }; // 통째로 살아났으면 적어 둔 것은 버린다
    window.addEventListener("pageshow", clear);
    return () => window.removeEventListener("pageshow", clear);
  }, []);

  const open = (a: any, card?: HTMLElement | null) => {
    const key = a.article_no || a.id;
    const isPhone = isPhoneNow(forcedPhone);
    if (isPhone) {
      // 같은 탭으로 이동해야 뒤로가기로 원래 홈페이지와 스크롤 위치에 돌아온다.
      /*
       * 눌리자마자 막을 덮는다.
       *
       * 문서 간 View Transition 도 붙여 보았으나, 그것은 새 화면이 다 준비된
       * 뒤에야 움직이기 시작한다 — 느릴 때는 여전히 아무 일도 일어나지 않고,
       * 출발과 도착 사진의 모양이 달라 찌그러지며 잔상이 남았다.
       * 늦게 뜨는 것을 가려주는 일은 막이 더 잘한다.
       */
      setOpening(true);
      saveForBack();
      window.location.assign(hrefFor(`/m/news/${key}`));
      return;
    }
    // PC 도 같은 창에서 — 홈페이지 머리줄·메뉴·바닥줄이 그대로 있는 기사 페이지로 (2026-12-02 사장님: 새 창 말고 그 창에서)
    if (forcedPhone !== undefined) return; // 편집기 미리보기에서는 움직이지 않는다
    setOpening(true);
    saveForBack();
    window.location.assign(hrefFor(`/news/${key}`));
  };

  return (
    <section id="article" style={{ background: "#fff", padding: noTitle ? "28px 0 60px" : "56px 0 60px", scrollMarginTop: 54 }}>
      <OpenVeil show={opening} variant="article" theme={theme} />
      {!noTitle && <SectionTitle theme={theme} label="COLUMN" title="기사 · 칼럼" desc={`${officeName}가 전하는 부동산 소식입니다`} />}

      <div style={{ maxWidth: 940, margin: "0 auto", padding: "0 16px" }}>
        {articles.slice(0, limit).map((a, i) => (
          <article
            key={a.id}
            onClick={(ev) => open(a, ev.currentTarget as HTMLElement)}
            className="gs-article-row"
            style={{
              display: "flex",
              gap: 14,
              padding: "18px 0",
              borderTop: i === 0 ? "1px solid #eaeef2" : "none",
              borderBottom: "1px solid #eaeef2",
              cursor: "pointer",
              alignItems: "flex-start",
            }}
          >
            <div
              className="gs-card-shot"
              style={{
                flex: "0 0 auto",
                width: "clamp(112px, 20vw, 190px)",
                aspectRatio: "4/3",
                borderRadius: 2,
                overflow: "hidden",
                background: "#f1f3f5",
              }}
            >
              {a.thumbnail_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.thumbnail_url} alt="" loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              ) : (
                <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#c3ccd5", fontSize: 12, fontWeight: 800 }}>
                  공실뉴스
                </div>
              )}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <h3
                style={{
                  margin: "0 0 7px 0",
                  fontSize: 16.5,
                  fontWeight: 800,
                  color: "#16202b",
                  lineHeight: 1.45,
                  letterSpacing: "-0.5px",
                  wordBreak: "keep-all",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {a.title}
              </h3>

              {a.subtitle && (
                <p
                  style={{
                    margin: "0 0 9px 0",
                    fontSize: 13.5,
                    color: "#6b7684",
                    lineHeight: 1.6,
                    wordBreak: "keep-all",
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }}
                >
                  {a.subtitle}
                </p>
              )}

              <p style={{ margin: 0, fontSize: 12.5, color: "#a3adb8", fontWeight: 600 }}>
                {/* 가져온 공실뉴스 기사만 공실뉴스 딱지, 기자 이름은 모든 기사에 — 내 기사는 내 이름 (2026-12-10 사장님) */}
                {a.picked && <span style={{ display: "inline-block", marginRight: 6, padding: "1px 6px", borderRadius: 4, background: "#1a3a6b", color: "#fff", fontSize: 11, fontWeight: 800, verticalAlign: 1 }}>공실뉴스</span>}
                {a.author_name && <span style={{ marginRight: 6, color: "#6b7684" }}>{a.author_name} 기자</span>}
                {(() => { const sec = [a.section1, a.section2].find((x) => x && x !== "공실뉴스"); return sec ? <span style={{ color: theme.primary, fontWeight: 800 }}>[{sec}]</span> : null; })()}{" "}
                {pressDate(a.published_at || a.created_at)}
              </p>
            </div>
          </article>
        ))}
      </div>

      {moreHref && articles.length > 0 && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
          <a href={moreHref} style={{ padding: "13px 30px", borderRadius: 999, border: `1px solid ${theme.primary}`, background: "#fff", color: theme.primary, fontSize: 15, fontWeight: 800, textDecoration: "none" }}>
            기사 더보기 (전체 {articles.length}건) ›
          </a>
        </div>
      )}
      {/* 브라우저가 화면 아래(바닥줄) 자리를 붙잡아 두면 펼친 뒤에도 [더보기]가 계속 보여 한꺼번에 다 열렸다 — 이 페이지에서는 붙잡기를 끈다 */}
      {!moreHref && remaining > 0 && <style>{`html{overflow-anchor:none}`}</style>}
      {!moreHref && remaining > 0 && (
        <div ref={moreRef} style={{ display: "flex", justifyContent: "center", marginTop: 28 }}>
          <button
            type="button"
            onClick={() => setLimit((n) => n + PAGE)}
            style={{
              padding: "13px 30px",
              borderRadius: 999,
              border: `1px solid ${theme.primary}`,
              background: "#fff",
              color: theme.primary,
              fontSize: 15,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            기사 더보기 ({remaining}건 남음)
          </button>
        </div>
      )}
    </section>
  );
}
