"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { fillOffice, heroImageOf, heroSlides, openDetailFromHome, youtubeId, HERO_FONTS, type HeroSlide, type HeroStyle, type Theme } from "../theme";

interface Props {
  /** 머리줄·메뉴 뒤까지 덮는다 (홈 공개 화면, 2026-12-01) — 위 118px 만큼 더 크게, 글자는 그만큼 아래로 */
  underHeader?: boolean;
  officeName: string;
  /** 사무소 주소 — 기본 글자의 {동네} */
  address?: string;
  /** 내 추천물건 — 기본 장의 매물 사진 */
  listings?: any[];
  theme: Theme;
  cfg: any;
  /** 이 회원이 쓸 수 있는 슬라이드 장수 */
  maxSlides?: number;
  /** 첫 화면에 영상을 넣을 수 있는가. 없으면 사진까지만 나온다 */
  allowVideo?: boolean;
  /** 글자 모양(위치·크기·글꼴…)을 쓸 수 있는가 — 공실뉴스부동산. 없으면 저장된 값은 두고 기본 모양으로 */
  allowStyle?: boolean;
  /**
   * 편집기 미리보기에서 마우스로 고치기 (2026-12-01 사장님: "마우스로 위치부터 크기 색상 바꿀 수 있게")
   *  글자 끌기 → 가까운 9칸에 붙음 · 모서리 손잡이 → 4단계 크기 · 누르면 도구 막대(글꼴·강조 색·사진·단추)
   *  고친 것은 편집기 왼쪽 칸에도 그대로 (장 번호, 바꿀 값)
   */
  /** 편집기 미리보기가 휴대폰 모양인가 — 없으면 화면 폭으로 판단 (PC·휴대폰 자리를 따로 쓴다) */
  mobileView?: boolean;
  /** patch 가 null 이면 그 장을 처음 모양(초기 설정)으로 */
  onStyleEdit?: (slideIndex: number, patch: Partial<HeroStyle> | null) => void;
  /** 미리보기에서 글자를 바로 고쳐 쓰기 (2026-12-01 사장님: "포토샵과 같이 텍스트 수정") — 칸 이름, 새 글 */
  onTextEdit?: (slideIndex: number, field: "title" | "highlight" | "desc" | "cta", value: string) => void;
  /** 섹션으로 보내는 진짜 링크. 스크립트가 막혀도 브라우저가 이동시킨다 */
  anchor: (id: string) => { href: string; onClick: (ev: React.MouseEvent) => void };
  /** 새 창 주소를 만든다. 로컬·미리보기에서는 /sites/{주소} 가 앞에 붙는다 */
  hrefFor: (path: string) => string;
}

/** 사진은 6초, 영상은 14초 뒤에 다음 장으로. 영상을 6초 만에 끊으면 본 것도 안 본 것도 아니다 */
const PHOTO_MS = 6000;
const VIDEO_MS = 14000;

/**
 * 첫 화면 — 최대 3장 슬라이드.
 *
 * 장면마다 사진이나 유튜브를 깔고 문구를 따로 얹는다. 배경을 어둡게 덮는 것은
 * 사진이 밝든 어둡든 흰 글씨가 읽혀야 하기 때문이다. 아무것도 안 올린 중개사는
 * 예전처럼 테마 색 단색으로 떨어진다 — 빈 회색 칸을 보이는 것보다 낫다.
 *
 * 유튜브는 음소거로 자동재생한다. 브라우저가 소리 있는 자동재생을 막기 때문이고,
 * 소리를 듣고 싶은 사람은 우측 아래 버튼을 누른다.
 *
 * 문구는 편집기에 적힌 그대로만 그린다. 비어 있으면 그 줄은 없다 — 여기서 기본
 * 문구로 되돌리면 중개사가 지워도 계속 살아나서 지울 방법이 없어진다.
 */
export default function HeroSection({ officeName, address, listings, theme, cfg, anchor, hrefFor, maxSlides, allowVideo = true, allowStyle = false, onStyleEdit, onTextEdit, mobileView, underHeader = false }: Props) {
  const phoneLive = useSyncExternalStore(
    (cb) => { window.addEventListener("resize", cb); return () => window.removeEventListener("resize", cb); },
    () => window.innerWidth < 821,
    () => false
  );
  const mob = mobileView ?? phoneLive;
  // 영상 권한이 없으면 저장된 유튜브 주소는 그대로 두고 화면에서만 뺀다.
  // 재결제하면 손대지 않은 그대로 다시 재생된다.
  const rawSlides: HeroSlide[] = heroSlides(cfg, maxSlides);
  const slides: HeroSlide[] = (allowVideo ? rawSlides : rawSlides.map((s) => ({ ...s, youtube: "", video: "" })))
    // 기본 글자 속 {상호}는 그 부동산 이름으로 (2026-12-02)
    .map((s) => ({ ...s, image: heroImageOf(s.image, listings), title: fillOffice(s.title, officeName, address), highlight: fillOffice(s.highlight, officeName, address), desc: fillOffice(s.desc, officeName, address) }));
  const [idx, setIdx] = useState(0);
  const [muted, setMuted] = useState(true);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const touchX = useRef<number | null>(null);

  const current = slides[Math.min(idx, slides.length - 1)] || {};
  const currentVid = youtubeId(current.youtube);
  // 드론 영상 — 유튜브가 먼저
  const currentDrone = !currentVid && current.video ? current.video : "";

  // 글자 모양 (2026-12-01 사장님 회의) — 고른 것이 없으면 예전 모양 그대로
  const st: HeroStyle = (allowStyle && current.style) || {};
  const pos = st.pos || "mc";
  const vAlign = pos[0] === "t" ? "flex-start" : pos[0] === "b" ? "flex-end" : "center";
  const hAlign = pos[1] === "l" ? "flex-start" : pos[1] === "r" ? "flex-end" : "center";
  const textAlign = pos[1] === "l" ? "left" : pos[1] === "r" ? "right" : "center";
  // 글자 크기 — 숫자(px) 로, 화면 폭에 맞춰 같은 비율로 (2026-12-01 회의 1단계)
  //  PC 는 폭 1200 기준 · 휴대폰은 폭 390 기준. 크기는 히어로 폭(cqw)을 따라가서 편집기 미리보기도 실제와 같다
  type Sz = "s" | "m" | "l" | "xl";
  type ElK = "t" | "h" | "d" | "b";
  const grp = (el: ElK) => (el === "t" || el === "h" ? "line" : el);
  const STEP_PC: Record<string, Record<Sz, number>> = { line: { s: 34, m: 46, l: 58, xl: 72 }, d: { s: 14.5, m: 16.5, l: 19, xl: 22 }, b: { s: 14, m: 16, l: 18, xl: 20 } };
  const STEP_M: Record<string, Record<Sz, number>> = { line: { s: 24, m: 30, l: 35, xl: 40 }, d: { s: 13, m: 14.5, l: 16, xl: 17.5 }, b: { s: 13, m: 14.5, l: 16, xl: 17.5 } };
  const MIN_M: Record<ElK, number> = { t: 18, h: 20, d: 12.5, b: 13 };
  const szPc = (el: ElK): Sz => st.sizes?.[el] || (el === "t" || el === "h" ? st.size : undefined) || "m";
  const pcPx = (el: ElK) => st.px?.[el] ?? STEP_PC[grp(el)][szPc(el)];
  const mPx = (el: ElK) =>
    st.pxM?.[el] ?? (st.sizesM?.[el] ? STEP_M[grp(el)][st.sizesM[el]!] : st.px?.[el] ? Math.max(MIN_M[el], Math.round(st.px[el]! * 0.62 * 2) / 2) : STEP_M[grp(el)][szPc(el)]);
  const pxOf = (el: ElK) => (mob ? mPx(el) : pcPx(el));
  const fsCss = (el: ElK) => {
    const v = pxOf(el);
    return mob ? `clamp(${(v * 0.85).toFixed(1)}px, ${(v / 3.9).toFixed(3)}cqw, ${(v * 1.15).toFixed(1)}px)` : `clamp(${(v * 0.6).toFixed(1)}px, ${(v / 12).toFixed(3)}cqw, ${v}px)`;
  };
  const boxOf = (el: ElK) => st.box?.[el] || {};
  const font = HERO_FONTS[st.font || "base"] || HERO_FONTS.base;
  const hlColor0 = st.hl === "white" ? "#fff" : st.hl === "yellow" ? "#ffd43b" : st.hl === "custom" && /^#[0-9a-f]{6}$/i.test(st.hlc || "") ? st.hlc! : theme.secondary;
  // 아주 밝은 색을 직접 골랐으면 밝은 사진 위에서도 읽히게 그림자를 진하게
  const hlColor = boxOf("h").color || hlColor0;
  const lum = (() => { const h = hlColor.replace("#", ""); if (h.length !== 6) return 0; const n = parseInt(h, 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; })();
  const hlShadow = (st.hl === "custom" || boxOf("h").color) && lum > 0.72 ? "0 2px 4px rgba(0,0,0,.55), 0 0 18px rgba(0,0,0,.45)" : undefined;
  const veil = st.dim === "light"
    ? `linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.3) 55%, ${theme.dark}99 100%)`
    : st.dim === "dark"
    ? `linear-gradient(180deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.72) 55%, ${theme.dark}f2 100%)`
    : `linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.58) 55%, ${theme.dark}e6 100%)`;
  const btnLook: React.CSSProperties = st.btn === "fill"
    ? { background: theme.primary, border: `1.5px solid ${theme.primary}`, color: "#fff" }
    : st.btn === "white"
    ? { background: "#fff", border: "1.5px solid #fff", color: "#111827" }
    : { background: "rgba(255,255,255,0.14)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", border: "1.5px solid rgba(255,255,255,0.85)", color: "#fff" };
  // 고른 글꼴은 쓰는 장이 있을 때만 불러온다
  // 글상자마다 다른 글꼴도 함께 (2026-12-01 사장님: "텍스트별로")
  const fontCss = allowStyle ? [...new Set(slides.flatMap((x) => [x.style?.font, ...Object.values(x.style?.box || {}).map((b) => b?.font)]).map((f) => (f ? HERO_FONTS[f]?.css : "")).filter(Boolean))] : [];

  const editing = !!(onStyleEdit && allowStyle);

  // 자동 넘김. 장이 한 장뿐이면 돌릴 것이 없다. 편집기에서 마우스로 고치는 중에는 넘기지 않는다
  useEffect(() => {
    if (slides.length < 2 || editing) return;
    const t = setTimeout(() => setIdx((i) => (i + 1) % slides.length), currentVid || currentDrone ? VIDEO_MS : PHOTO_MS);
    return () => clearTimeout(t);
  }, [idx, slides.length, currentVid, currentDrone, editing]);

  // 장이 바뀌면 다시 음소거로 돌아간다. 넘어간 장에서 갑자기 소리가 나면 놀란다.
  useEffect(() => {
    setMuted(true);
  }, [idx]);

  const toggleSound = () => {
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    const func = muted ? "unMute" : "mute";
    win.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
    setMuted(!muted);
  };

  const go = (next: number) => setIdx((next + slides.length) % slides.length);

  /**
   * 버튼이 하는 일은 장마다 다르다. 접수·오시는 길은 이 페이지 안에서 움직이고,
   * 매물·기사는 다른 섹션에서 카드를 눌렀을 때와 똑같이 연다 — 같은 물건이
   * 어디서 눌렀느냐에 따라 다르게 열리면 안 된다.
   */
  const cta = current.cta || {};
  const ctaLabel = cta.label ?? "";

  /**
   * 버튼도 진짜 링크로 만든다.
   *
   * 스크립트가 막힌 곳(인앱 브라우저 등)에서도 눌리면 어디든 가야 한다. 접수·연락처는
   * 같은 페이지 앵커로, 매물·기사는 상세 주소로, 직접 입력은 그 주소로 건다.
   * 스크립트가 살아 있으면 onClick 이 가로채 더 나은 방식(팝업·부드러운 이동)으로 연다.
   */
  const jumpTo = cta.type === "location" ? "contact" : "intake";
  const sectionAnchor = anchor(jumpTo);

  let ctaHref = sectionAnchor.href;
  let onCtaClick: (ev: React.MouseEvent) => void = sectionAnchor.onClick;
  let ctaTarget: string | undefined;

  // 같은 창을 고른 매물·기사는 PC·휴대폰 모두 그 주소로 넘어간다 (휴대폰은 원래 같은 창)
  const sameWin = cta.sameWindow === true;
  const goSame = (phoneHref: string, pcHref: string) => (ev: React.MouseEvent) => {
    ev.preventDefault();
    window.location.assign(window.innerWidth < 821 ? phoneHref : pcHref);
  };

  if (cta.type === "vacancy" && cta.vacancyId) {
    ctaHref = hrefFor(`/gongsil/detail/${cta.vacancyId}`);
    onCtaClick = sameWin ? goSame(hrefFor(`/m/gongsil/detail/${cta.vacancyId}`), ctaHref) : (ev) => {
      ev.preventDefault();
      openDetailFromHome({
        phoneHref: hrefFor(`/m/gongsil/detail/${cta.vacancyId}`),
        pcHref: hrefFor(`/gongsil/detail/${cta.vacancyId}`),
        windowName: `gongsil_popup_${cta.vacancyId}`,
      });
    };
  } else if (cta.type === "article" && cta.articleId) {
    ctaHref = hrefFor(`/news/${cta.articleId}`);
    onCtaClick = sameWin ? goSame(hrefFor(`/m/news/${cta.articleId}`), ctaHref) : (ev) => {
      ev.preventDefault();
      openDetailFromHome({
        phoneHref: hrefFor(`/m/news/${cta.articleId}`),
        pcHref: hrefFor(`/news/${cta.articleId}`),
        windowName: `gongsil_article_popup_${cta.articleId}`,
        width: Math.min(1180, Math.max(900, (typeof window !== "undefined" ? window.screen.width : 1280) - 260)),
        height: Math.max(700, (typeof window !== "undefined" ? window.screen.height : 900) - 160),
      });
    };
  } else if (cta.type === "url" && cta.url) {
    ctaHref = cta.url.startsWith("http") ? cta.url : `https://${cta.url}`;
    ctaTarget = sameWin ? undefined : "_blank";
    onCtaClick = () => {};
  } else if (cta.type === "vacancy" || cta.type === "article") {
    // 고르지 않은 채 저장한 경우. 그 섹션으로만 보낸다.
    const fallback = anchor(cta.type === "vacancy" ? "vacancy" : "article");
    ctaHref = fallback.href;
    onCtaClick = fallback.onClick;
  }

  // ── 편집기 미리보기에서 마우스로 고치기 ── (줄마다 따로: 첫 줄 · 둘째 줄 · 설명 · 단추)
  const sectionRef = useRef<HTMLElement | null>(null);
  type El = "t" | "h" | "d" | "b";
  const ELS: El[] = ["t", "h", "d", "b"];
  const drag = useRef<{ kind: "move" | "size"; el: El; node: HTMLElement | null; x: number; y: number; moved: boolean; px0: number; w0: number; c0: { x: number; y: number }; others: { x: number; y: number }[]; sw: number; sh: number } | null>(null);
  const [sel, setSel] = useState<El | null>(null);
  const [dragging, setDragging] = useState<"move" | "size" | null>(null);
  const [tools, setTools] = useState(false);
  // 도구 막대 자리 — 고른 글자 오른쪽 (2026-12-02 사장님: "조정은 텍스트 우측에"). 오른쪽이 모자라면 왼쪽
  const toolRef = useRef<HTMLDivElement | null>(null);
  const [toolPos, setToolPos] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    if (!tools || !sel || dragging) { if (!sel) setToolPos(null); return; }
    const place = () => {
      const sec = sectionRef.current;
      const node = sec?.querySelector(`[data-el="${sel}"]`) as HTMLElement | null;
      if (!sec || !node) { setToolPos(null); return; }
      const sr = sec.getBoundingClientRect(), r = node.getBoundingClientRect();
      const W = 250, H = toolRef.current?.offsetHeight || 170, gap = 14;
      let left = r.right - sr.left + gap;
      if (left + W > sr.width - 8) left = Math.max(8, r.left - sr.left - W - gap); // 오른쪽이 모자라면 글자 왼쪽
      const top = Math.min(Math.max(8, r.top - sr.top + r.height / 2 - H / 2), Math.max(8, sr.height - H - 8));
      setToolPos({ left, top });
    };
    place();
    const id = requestAnimationFrame(place); // 막대 높이를 잰 뒤 한 번 더
    window.addEventListener("resize", place);
    return () => { cancelAnimationFrame(id); window.removeEventListener("resize", place); };
  }, [tools, sel, dragging, idx]); // eslint-disable-line react-hooks/exhaustive-deps
  // 맞춤 안내선 (% 자리) — 가운데선이나 다른 글상자와 줄이 맞으면 보이고 붙는다
  const [guide, setGuide] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const slideNo = current.index ?? idx;
  const edit = (patch: Partial<HeroStyle>) => onStyleEdit?.(slideNo, patch);
  // PC·휴대폰 자리를 따로 — 휴대폰 자리를 안 정했으면 휴대폰은 겹치지 않는 묶음 배치(PC % 자리를 쓰면 줄이 겹친다)
  const freeSrc = mob ? st.freeM : st.free;
  const freeMap = allowStyle && freeSrc && Object.keys(freeSrc).length ? freeSrc : null;
  const FREE_DEF: Record<El, { x: number; y: number }> = { t: { x: 50, y: 38 }, h: { x: 50, y: 50 }, d: { x: 50, y: 61 }, b: { x: 50, y: 73 } };
  const setPx = (el: El, v: number) => {
    const nv = Math.max(10, Math.min(160, Math.round(v * 2) / 2));
    if (nv !== pxOf(el)) edit(mob ? { pxM: { ...st.pxM, [el]: nv } } : { px: { ...st.px, [el]: nv } });
  };
  const setBox = (el: El, patch: { bold?: boolean; color?: string; align?: "left" | "center" | "right"; font?: "base" | "bold" | "round" | "serif" }) => edit({ box: { ...st.box, [el]: { ...boxOf(el), ...patch } } });
  // ── 글자 바로 고쳐 쓰기 (포토샵처럼) — 고른 줄을 한 번 더 누르거나 두 번 누르면 그 자리에 커서
  const [typing, setTyping] = useState<El | null>(null);
  // 오른쪽 버튼 메뉴 (2026-12-01 사장님: "클릭하고 오른쪽 버튼 누르면 수정할 수 있게") — 히어로 안 자리(px)
  const [ctx, setCtx] = useState<{ el: El; x: number; y: number } | null>(null);
  const FIELD: Record<El, "title" | "highlight" | "desc" | "cta"> = { t: "title", h: "highlight", d: "desc", b: "cta" };
  const startTyping = (el: El) => {
    if (!editing || !onTextEdit) return;
    setSel(el); setTools(true); setTyping(el);
  };
  useEffect(() => {
    if (!ctx) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setCtx(null); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [ctx]);
  // 글자 칸이 그려진 뒤 커서를 끝에 둔다
  useEffect(() => {
    if (!typing) return;
    const n = sectionRef.current?.querySelector<HTMLElement>(`[data-type="${typing}"]`);
    if (!n) return;
    n.focus({ preventScroll: true });
    const r = document.createRange(); r.selectNodeContents(n); r.collapse(false);
    const sl = window.getSelection(); sl?.removeAllRanges(); sl?.addRange(r);
  }, [typing]);
  const endTyping = (el: El, n: HTMLElement, keep = true) => {
    setTyping(null);
    if (!keep) return;
    const v = n.innerText.replace(/\u00a0/g, " ").replace(/\n+$/, "");
    const cur = el === "t" ? current.title : el === "h" ? current.highlight : el === "d" ? current.desc : ctaLabel;
    if (v !== (cur || "")) onTextEdit?.(slideNo, FIELD[el], el === "b" ? v.replace(/\n/g, " ") : v);
  };
  const typeProps = (el: El) => ({
    "data-type": el,
    contentEditable: true as const,
    suppressContentEditableWarning: true,
    spellCheck: false,
    onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
    onClick: (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); },
    onBlur: (e: React.FocusEvent<HTMLElement>) => endTyping(el, e.currentTarget),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); const n = e.currentTarget; n.innerText = (el === "t" ? current.title : el === "h" ? current.highlight : el === "d" ? current.desc : ctaLabel) || ""; endTyping(el, n, false); n.blur(); }
      // 단추는 한 줄 — Enter 로 끝. 나머지는 Enter 로 줄 바꿈
      if (e.key === "Enter" && el === "b") { e.preventDefault(); e.currentTarget.blur(); }
    },
    style: { outline: "none", cursor: "text", userSelect: "text" as const, WebkitUserSelect: "text" as const, caretColor: "#34d399" },
  });

  const startDrag = (kind: "move" | "size", el: El) => (e: React.PointerEvent) => {
    if (!editing || !sectionRef.current || typing === el) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    // 옮길 것 — 따로 놓인 상태면 그 줄을 감싼 칸, 아니면 그 줄 자체
    const elNode = (e.currentTarget as HTMLElement).closest("[data-el]") as HTMLElement | null;
    const node = ((e.currentTarget as HTMLElement).closest("[data-wrap]") as HTMLElement | null) || elNode;
    const sct = sectionRef.current.getBoundingClientRect();
    const center = (n: Element) => { const r = n.getBoundingClientRect(); return { x: ((r.left + r.width / 2 - sct.left) / sct.width) * 100, y: ((r.top + r.height / 2 - sct.top) / sct.height) * 100 }; };
    const others = [...sectionRef.current.querySelectorAll("[data-el]")].filter((n) => n !== elNode).map(center);
    drag.current = { kind, el, node, x: e.clientX, y: e.clientY, moved: false, px0: pxOf(el), w0: elNode?.getBoundingClientRect().width || 100, c0: elNode ? center(elNode) : { x: 50, y: 50 }, others, sw: sct.width, sh: sct.height };
  };
  const onDragMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    let dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) { d.moved = true; setDragging(d.kind); setTools(false); setSel(d.el); }
    if (d.kind === "move" && d.node) {
      // 맞춤 — 가운데(50%) 또는 다른 글상자의 가운데와 1.2% 안이면 붙는다
      const cx = d.c0.x + (dx / d.sw) * 100, cy = d.c0.y + (dy / d.sh) * 100;
      const near = (v: number, list: number[]) => list.reduce<number | null>((best, t) => (Math.abs(v - t) < 1.2 && (best == null || Math.abs(v - t) < Math.abs(v - best)) ? t : best), null);
      const gx = near(cx, [50, ...d.others.map((o) => o.x)]);
      const gy = near(cy, [50, ...d.others.map((o) => o.y)]);
      if (gx != null) dx = ((gx - d.c0.x) / 100) * d.sw;
      if (gy != null) dy = ((gy - d.c0.y) / 100) * d.sh;
      if (gx !== guide.x || gy !== guide.y) setGuide({ x: gx, y: gy });
      d.node.style.translate = `${dx}px ${dy}px`;
    }
    if (d.kind === "size") setPx(d.el, (d.px0 * Math.max(20, d.w0 + dx)) / d.w0);
  };
  const onDragEnd = () => {
    const d = drag.current;
    drag.current = null;
    setGuide({ x: null, y: null });
    if (!d) return;
    // 누르기만 했으면 그 줄을 고르고 도구 막대
    if (!d.moved) {
      if (d.kind === "move") {
        // 이미 고른 줄을 한 번 더 누르면 글자 고쳐 쓰기
        if (sel === d.el && tools && onTextEdit) startTyping(d.el);
        else { setSel(d.el); setTools(true); }
      }
      return;
    }
    setDragging(null);
    if (d.kind !== "move" || !sectionRef.current) return;
    // 놓은 자리 — 모든 줄의 지금 가운데점을 % 로 (처음 따로 놓을 때 나머지 줄도 제자리에 그대로 남게)
    const sct = sectionRef.current.getBoundingClientRect();
    const next: NonNullable<HeroStyle["free"]> = {};
    sectionRef.current.querySelectorAll<HTMLElement>("[data-el]").forEach((n) => {
      const k = n.getAttribute("data-el") as El;
      const r = n.getBoundingClientRect();
      const x = ((r.left + r.width / 2 - sct.left) / sct.width) * 100;
      const y = ((r.top + r.height / 2 - sct.top) / sct.height) * 100;
      next[k] = { x: Math.round(Math.max(5, Math.min(95, x)) * 10) / 10, y: Math.round(Math.max(6, Math.min(94, y)) * 10) / 10 };
    });
    if (d.node) d.node.style.translate = "";
    edit(mob ? { freeM: next } : { free: next });
  };

  // 고른 줄 테두리 · 그 줄 오른쪽 아래 크기 손잡이
  const selLook = (el: El): React.CSSProperties => (editing && sel === el ? { outline: "2px solid #34d399", outlineOffset: 4, borderRadius: 4 } : {});
  const moveProps = (el: El) => editing && typing !== el ? {
    onPointerDown: startDrag("move", el), onPointerMove: onDragMove, onPointerUp: onDragEnd,
    onClickCapture: (e: React.MouseEvent) => e.preventDefault(),
    onDoubleClick: () => startTyping(el),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const r = sectionRef.current?.getBoundingClientRect();
      if (!r) return;
      setSel(el); setTools(false);
      setCtx({ el, x: e.clientX - r.left, y: e.clientY - r.top });
    },
    title: "끌어서 옮기기 · 누르면 고르기 · 한 번 더(두 번) 누르면 글자 고쳐 쓰기 · 휠로 크기",
  } : {};
  const editCss: React.CSSProperties = editing && !typing ? { cursor: dragging === "move" ? "grabbing" : "grab", touchAction: "none", userSelect: "none" } : {};
  const handle = (el: El) => editing && sel === el && typing !== el ? (
    <span
      aria-label="크기 바꾸기"
      title="끌어서 크기 바꾸기"
      onPointerDown={startDrag("size", el)}
      onPointerMove={onDragMove}
      onPointerUp={onDragEnd}
      style={{ position: "absolute", right: -12, bottom: -12, width: 16, height: 16, borderRadius: 3, background: "#fff", border: "2px solid #059669", cursor: "ew-resize", touchAction: "none", zIndex: 2 }}
    />
  ) : null;

  // 줄 하나하나 (따로 놓을 때도, 묶여 있을 때도 같은 모양)
  // 편집기에서 Enter 로 바꾼 줄은 그대로 (2026-12-01 사장님: "엔터가 필요함")
  // 글꼴 — 글상자마다 (없으면 전체 글꼴)
  const fontOf = (el: El) => HERO_FONTS[boxOf(el).font || st.font || "base"] || HERO_FONTS.base;
  const weightOf = (el: El, def?: number) => { const f = fontOf(el); const d0 = def ?? f.weight; return boxOf(el).bold === undefined ? d0 : boxOf(el).bold ? Math.max(d0, 800) : f.family === "inherit" ? 500 : d0; };
  const lineCss: React.CSSProperties = { whiteSpace: "pre-line", fontFamily: font.family, fontWeight: font.weight, lineHeight: 1.35, letterSpacing: "-1px", color: "#fff", wordBreak: "keep-all", textShadow: "0 2px 16px rgba(0,0,0,0.35)" };
  const nodes: Record<El, React.ReactNode> = {
    t: current.title ? <span data-el="t" {...moveProps("t")} style={{ ...lineCss, position: "relative", display: "inline-block", fontSize: fsCss("t"), fontFamily: fontOf("t").family, fontWeight: weightOf("t"), color: boxOf("t").color || "#fff", textAlign: boxOf("t").align, ...editCss, ...selLook("t") }}>{typing === "t" ? <span {...typeProps("t")}>{current.title}</span> : current.title}{handle("t")}</span> : null,
    h: current.highlight ? <span data-el="h" {...moveProps("h")} style={{ ...lineCss, position: "relative", display: "inline-block", fontSize: fsCss("h"), fontFamily: fontOf("h").family, fontWeight: weightOf("h"), textAlign: boxOf("h").align, color: hlColor, textShadow: hlShadow || lineCss.textShadow, ...editCss, ...selLook("h") }}>{typing === "h" ? <span {...typeProps("h")}>{current.highlight}</span> : current.highlight}{handle("h")}</span> : null,
    d: current.desc ? (
      <span data-el="d" {...moveProps("d")} style={{ position: "relative", display: "inline-block", whiteSpace: "pre-line", fontSize: fsCss("d"), fontFamily: boxOf("d").font ? fontOf("d").family : undefined, fontWeight: weightOf("d", boxOf("d").font ? undefined : 400), textAlign: boxOf("d").align, lineHeight: 1.8, color: boxOf("d").color || "rgba(255,255,255,0.86)", maxWidth: 520, wordBreak: "keep-all", textShadow: "0 1px 10px rgba(0,0,0,0.4)", ...editCss, ...selLook("d") }}>
        {typing === "d" ? <span {...typeProps("d")}>{current.desc}</span> : current.desc}{handle("d")}
      </span>
    ) : null,
    b: ctaLabel ? (
      <span data-el="b" {...moveProps("b")} style={{ position: "relative", display: "inline-block", ...editCss, ...selLook("b") }}>
        <a
          href={ctaHref}
          onClick={onCtaClick}
          target={ctaTarget}
          rel={ctaTarget ? "noopener noreferrer" : undefined}
          style={{
            display: "inline-block",
            textDecoration: "none",
            // 흰 계열 단추 — 반투명 흰 유리 + 얇은 흰 테두리, 올리면 흰 바탕·진한 글씨 (2026-12-01 사장님: "단추를 하얀색 계통으로, 촌스럽지 않게")
            padding: "0.95em 2.1em",
            ...btnLook,
            borderRadius: 4,
            fontSize: fsCss("b"),
            fontFamily: boxOf("b").font ? fontOf("b").family : undefined,
            fontWeight: boxOf("b").bold === false ? 500 : 700,
            letterSpacing: "0.5px",
            cursor: editing ? "inherit" : "pointer",
            transition: "background .18s ease, color .18s ease",
          }}
          className="gs-hero-cta"
        >
          {typing === "b" ? <span {...typeProps("b")}>{ctaLabel}</span> : ctaLabel} <span aria-hidden style={{ marginLeft: 8 }}>→</span>
        </a>
        {handle("b")}
      </span>
    ) : null,
  };

  // 고른 글상자 위에서 마우스 휠 — 크기 (포토샵처럼). 페이지가 같이 굴러가지 않게 직접 건다
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  useEffect(() => {
    wheelRef.current = (e: WheelEvent) => {
      if (!editing || !sel || typing) return;
      const n = (e.target as HTMLElement).closest?.("[data-el]");
      if (!n || n.getAttribute("data-el") !== sel) return;
      e.preventDefault();
      setPx(sel, pxOf(sel) + (e.deltaY < 0 ? 1 : -1));
    };
  });
  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec || !editing) return;
    const fn = (e: WheelEvent) => wheelRef.current(e);
    sec.addEventListener("wheel", fn, { passive: false });
    return () => sec.removeEventListener("wheel", fn);
  }, [editing]);

  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current == null || slides.length < 2) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchX.current;
    if (Math.abs(dx) > 45) go(idx + (dx < 0 ? 1 : -1));
    touchX.current = null;
  };

  return (
    <section
      id="top"
      ref={sectionRef}
      onClick={editing ? (e) => { if (ctx) { setCtx(null); return; } if (e.target === e.currentTarget) setTools((t) => !t); } : undefined}
      onContextMenu={editing ? (e) => { e.preventDefault(); setCtx(null); } : undefined}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{
        position: "relative",
        minHeight: underHeader ? "min(92vh, 760px)" : "min(82vh, 640px)",
        display: "flex",
        alignItems: vAlign,
        justifyContent: "center",
        padding: underHeader ? "190px 20px 64px" : "72px 20px 64px",
        textAlign,
        background: theme.dark,
        overflow: "hidden",
        // 글자 크기가 히어로 폭을 따라가게 (cqw)
        containerType: "inline-size",
      }}
    >
      {/* 배경 — 사진은 겹쳐두고 투명도로 바꾼다. 영상은 보고 있는 장만 심는다 */}
      {slides.map((s, i) => {
        const vid = youtubeId(s.youtube);
        const on = i === idx;
        if (vid) {
          return on ? (
            <span
              key={i}
              aria-hidden
              style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}
            >
              <iframe
                ref={frameRef}
                title=""
                src={`https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&loop=1&playlist=${vid}&controls=0&modestbranding=1&rel=0&playsinline=1&disablekb=1&fs=0&iv_load_policy=3&enablejsapi=1`}
                allow="autoplay; encrypted-media"
                frameBorder={0}
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  // 16:9 영상을 화면 가득 채운다. 둘 중 큰 쪽을 기준으로 잡아야 여백이 안 생긴다
                  width: "max(100%, 177.78vh)",
                  height: "max(100%, 56.25vw)",
                  transform: "translate(-50%, -50%)",
                  border: 0,
                }}
              />
            </span>
          ) : null;
        }
        if (s.video) {
          return on ? (
            <video
              key={i}
              aria-hidden
              src={s.video}
              poster={`${s.video}?thumb=1`}
              autoPlay
              muted
              loop
              playsInline
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none" }}
            />
          ) : null;
        }
        if (!s.image) return null;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={s.image}
            alt=""
            aria-hidden={!on}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: on ? 1 : 0,
              transition: "opacity .6s ease",
            }}
          />
        );
      })}

      <style>{`.gs-hero-cta:hover{background:#fff !important;color:#111827 !important}
/* PC 첫 화면 글씨 — 왼쪽에서 오른쪽으로 스르르 나타난다 (2026-12-02 사장님). 장이 바뀔 때마다 다시. 줄마다 조금씩 늦게 */
@keyframes gsHeroIn{from{opacity:0;transform:translateX(-36px);filter:blur(4px)}to{opacity:1;transform:none;filter:none}}
@keyframes gsHeroInFree{from{opacity:0;transform:translate(calc(-50% - 36px),-50%);filter:blur(4px)}to{opacity:1;transform:translate(-50%,-50%);filter:none}}
@media (min-width:1024px) and (prefers-reduced-motion:no-preference){
  .gs-hero-anim>*{animation:gsHeroIn .9s cubic-bezier(.22,.61,.36,1) both}
  .gs-hero-anim>*:nth-child(2){animation-delay:.18s}
  .gs-hero-anim>*:nth-child(3){animation-delay:.36s}
  .gs-hero-anim>*:nth-child(4){animation-delay:.54s}
  .gs-hero-anim h1>*{display:inline-block;animation:gsHeroIn .9s cubic-bezier(.22,.61,.36,1) both}
  .gs-hero-anim h1>*:nth-child(3){animation-delay:.18s}
  /* 줄마다 놓은 자리는 translate(-50%,-50%) 로 가운데를 잡는다 — 움직임이 그 자리 잡기를 지우면 글씨가 오른쪽으로 밀렸다 (2026-12-02) */
  .gs-hero-free{animation:gsHeroInFree .9s cubic-bezier(.22,.61,.36,1) both}
}`}</style>
      {fontCss.length > 0 && <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?${fontCss.map((f) => `family=${f}`).join("&")}&display=swap`} />}
      {(current.image || currentVid || currentDrone) && (
        <span
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            background: veil,
          }}
        />
      )}

      {freeMap ? (
        // 줄마다 따로 놓은 자리 — 가운데점 %, 글자 폭은 화면 안쪽으로
        ELS.filter((el) => nodes[el]).map((el) => {
          const p = freeMap[el] || FREE_DEF[el];
          return (
            <div key={`${el}-${idx}`} data-wrap={el} className={editing ? undefined : "gs-hero-free"} style={{ animationDelay: `${ELS.indexOf(el) * 0.18}s`, position: "absolute", left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%, -50%)", width: "max-content", maxWidth: `${Math.max(24, 2 * Math.min(p.x, 100 - p.x) - 4)}%`, textAlign: "center", zIndex: 4 }}>
              {el === "t" ? <h1 style={{ margin: 0, fontSize: "inherit" }}>{nodes.t}</h1> : nodes[el]}
            </div>
          );
        })
      ) : (
      /* 가로 위치 — 머리줄과 같은 폭(1160) 안에서 왼쪽·가운데·오른쪽 */
      <div style={{ position: "relative", width: "100%", maxWidth: 1160, display: "flex", justifyContent: hAlign }}>
      <div key={editing ? "edit" : `txt-${idx}`} className={editing ? undefined : "gs-hero-anim"} style={{ position: "relative", maxWidth: 720, width: "100%", zIndex: 4 }}>
        {/* 상호 한 줄은 뺌 — 머리줄 로고와 겹침 (2026-12-01 사장님: "촌스럽지 않게") */}
        {(nodes.t || nodes.h) && (
          <h1 style={{ margin: current.desc ? "0 0 18px 0" : "0 0 34px 0", fontSize: "inherit", lineHeight: 1.35 }}>
            {nodes.t}
            {nodes.t && nodes.h && <br />}
            {nodes.h}
          </h1>
        )}
        {nodes.d && (
          <p style={{ margin: textAlign === "center" ? "0 auto 34px" : textAlign === "right" ? "0 0 34px auto" : "0 0 34px", maxWidth: 520 }}>{nodes.d}</p>
        )}
        {nodes.b}
      </div>
      </div>
      )}

      {/* 맞춤 안내선 — 끄는 중 가운데·다른 글상자와 맞으면 */}
      {editing && dragging === "move" && guide.x != null && <span aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: `${guide.x}%`, width: 0, borderLeft: "1.5px solid #f472b6", zIndex: 5, pointerEvents: "none" }} />}
      {editing && dragging === "move" && guide.y != null && <span aria-hidden style={{ position: "absolute", left: 0, right: 0, top: `${guide.y}%`, height: 0, borderTop: "1.5px solid #f472b6", zIndex: 5, pointerEvents: "none" }} />}

      {/* 도구 막대 — 고른 글상자(크기 숫자 · 굵게 · 색 · 줄 맞춤) + 전체(글꼴 · 사진 · 단추) */}
      {editing && tools && (
        <div ref={toolRef} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}
          style={{ position: "absolute", ...(toolPos ? { top: toolPos.top, left: toolPos.left } : { top: 14, left: "50%", transform: "translateX(-50%)" }), zIndex: 6, display: "flex", flexDirection: "column", gap: 6, width: toolPos ? 250 : undefined, maxWidth: "calc(100% - 24px)", padding: "8px 10px", borderRadius: 10, background: "#fff", boxShadow: "0 8px 24px rgba(0,0,0,.3)", fontSize: 12.5, color: "#111827", textAlign: "left" }}>
          {(() => {
            const b = (on: boolean): React.CSSProperties => ({ padding: "5px 9px", borderRadius: 6, border: on ? "1.5px solid #059669" : "1px solid #e5e7eb", background: on ? "#ecfdf5" : "#fff", color: on ? "#047857" : "#111827", fontWeight: on ? 800 : 600, fontSize: 12.5, cursor: "pointer", lineHeight: 1.2 });
            const sep = <span style={{ width: 1, height: 22, background: "#e5e7eb", margin: "0 2px" }} />;
            const row: React.CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 };
            const NAME: Record<El, string> = { t: "첫 줄", h: "둘째 줄", d: "설명", b: "단추" };
            const bx = sel ? boxOf(sel) : {};
            const curColor = sel === "h" ? hlColor : sel === "d" ? bx.color || "#ffffff" : bx.color || "#ffffff";
            return (
              <>
                {sel && (
                  <div style={row}>
                    <span style={{ fontWeight: 800, color: "#059669", marginRight: 2 }}>{NAME[sel]}{mob ? " · 휴대폰" : ""}</span>
                    <button type="button" aria-label="작게" style={b(false)} onClick={() => setPx(sel, pxOf(sel) - 1)}>−</button>
                    <input type="number" value={pxOf(sel)} min={10} max={160} step={0.5}
                      onChange={(e) => { const v = Number(e.target.value); if (v) setPx(sel, v); }}
                      style={{ width: 54, padding: "5px 4px", border: "1px solid #e5e7eb", borderRadius: 6, fontSize: 13, fontWeight: 800, textAlign: "center" }} />
                    <button type="button" aria-label="크게" style={b(false)} onClick={() => setPx(sel, pxOf(sel) + 1)}>+</button>
                    {sel !== "b" && (
                      <>
                        {sep}
                        <button type="button" style={{ ...b(bx.bold !== false && (bx.bold || sel !== "d")), fontWeight: 900 }} onClick={() => setBox(sel, { bold: !(bx.bold !== false && (bx.bold || sel !== "d")) })}>B 굵게</button>
                        {sep}
                        {["#ffffff", theme.secondary, "#ffd43b", "#111827"].map((c) => (
                          <button key={c} type="button" aria-label={`색 ${c}`} onClick={() => setBox(sel, { color: c })}
                            style={{ width: 24, height: 24, borderRadius: "50%", background: c, cursor: "pointer", border: curColor.toLowerCase() === c.toLowerCase() ? "3px solid #059669" : "1px solid #cbd5e1" }} />
                        ))}
                        <label title="색 직접 고르기" style={{ position: "relative", width: 24, height: 24, borderRadius: "50%", cursor: "pointer", border: "1px solid #cbd5e1", background: "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)", overflow: "hidden" }}>
                          <input type="color" value={/^#[0-9a-f]{6}$/i.test(curColor) ? curColor : "#ffffff"} onChange={(e) => setBox(sel, { color: e.target.value })} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
                        </label>
                        {sep}
                        {([["left", "왼쪽"], ["center", "가운데"], ["right", "오른쪽"]] as const).map(([k, t]) => (
                          <button key={k} type="button" style={b((bx.align || "center") === k)} onClick={() => setBox(sel, { align: k })}>{t}</button>
                        ))}
                      </>
                    )}
                  </div>
                )}
                <div style={row}>
                  {(Object.keys(HERO_FONTS) as (keyof typeof HERO_FONTS)[]).map((f) => (
                    <button key={f} type="button" style={{ ...b(((sel && boxOf(sel).font) || st.font || "base") === f), fontFamily: HERO_FONTS[f].family }} onClick={() => (sel ? setBox(sel, { font: f }) : edit({ font: f }))}>{HERO_FONTS[f].label}</button>
                  ))}
                  {sep}
                  {([["light", "밝게"], ["normal", "보통"], ["dark", "어둡게"]] as const).map(([k, t]) => (
                    <button key={k} type="button" style={b((st.dim || "normal") === k)} onClick={() => edit({ dim: k })}>사진 {t}</button>
                  ))}
                  {(!sel || sel === "b") && <>
                    {sep}
                    {([["glass", "흰 유리"], ["fill", "대표색"], ["white", "흰색"]] as const).map(([k, t]) => (
                      <button key={k} type="button" style={b((st.btn || "glass") === k)} onClick={() => edit({ btn: k })}>단추 {t}</button>
                    ))}
                  </>}
                  <button type="button" aria-label="닫기" onClick={() => { setTools(false); setSel(null); setTyping(null); }} style={{ marginLeft: 2, width: 24, height: 24, borderRadius: "50%", border: 0, background: "#f1f5f9", cursor: "pointer", fontWeight: 900 }}>×</button>
                </div>
              </>
            );
          })()}
        </div>
      )}
      {/* 오른쪽 버튼 메뉴 */}
      {editing && ctx && (() => {
        const el = ctx.el;
        const bx = boxOf(el);
        const NAME: Record<El, string> = { t: "첫 줄", h: "둘째 줄", d: "설명", b: "단추" };
        const item: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "8px 12px", border: 0, background: "transparent", textAlign: "left", fontSize: 13.5, fontWeight: 600, color: "#111827", cursor: "pointer", borderRadius: 6 };
        const mini = (on: boolean): React.CSSProperties => ({ padding: "4px 8px", borderRadius: 5, border: on ? "1.5px solid #059669" : "1px solid #e5e7eb", background: on ? "#ecfdf5" : "#fff", fontSize: 12, fontWeight: on ? 800 : 600, cursor: "pointer", color: on ? "#047857" : "#111827" });
        const curColor = el === "h" ? hlColor : bx.color || "#ffffff";
        const boldOn = bx.bold !== false && (bx.bold || el !== "d");
        const W = 250;
        const left = Math.min(ctx.x, (sectionRef.current?.clientWidth || 800) - W - 8);
        const top = Math.min(ctx.y, (sectionRef.current?.clientHeight || 600) - 330);
        return (
          <div className="gs-hero-ctx" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}
            style={{ position: "absolute", left: Math.max(8, left), top: Math.max(8, top), zIndex: 8, width: W, padding: 6, borderRadius: 10, background: "#fff", boxShadow: "0 12px 32px rgba(0,0,0,.35)", textAlign: "left", fontSize: 13 }}>
            <div style={{ padding: "6px 12px 4px", fontSize: 12, fontWeight: 800, color: "#059669" }}>{NAME[el]}{mob ? " · 휴대폰" : ""}</div>
            {onTextEdit && <button type="button" className="gs-ctx-i" style={item} onClick={() => { setCtx(null); startTyping(el); }}>✏️ 글자 고쳐 쓰기 <span style={{ marginLeft: "auto", fontSize: 11.5, color: "#9ca3af" }}>두 번 누르기</span></button>}
            <div style={{ ...item, cursor: "default" }}>
              크기
              <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <button type="button" style={mini(false)} onClick={() => setPx(el, pxOf(el) - 1)}>−</button>
                <input type="number" value={pxOf(el)} min={10} max={160} step={0.5} onChange={(e) => { const v = Number(e.target.value); if (v) setPx(el, v); }}
                  style={{ width: 52, padding: "4px 2px", border: "1px solid #e5e7eb", borderRadius: 5, fontSize: 12.5, fontWeight: 800, textAlign: "center" }} />
                <button type="button" style={mini(false)} onClick={() => setPx(el, pxOf(el) + 1)}>+</button>
              </span>
            </div>
            {el !== "b" && (
              <>
                <button type="button" className="gs-ctx-i" style={item} onClick={() => setBox(el, { bold: !boldOn })}><b>B</b> 굵게 <span style={{ marginLeft: "auto", fontSize: 12, color: boldOn ? "#059669" : "#9ca3af", fontWeight: 800 }}>{boldOn ? "켜짐" : "꺼짐"}</span></button>
                <div style={{ ...item, cursor: "default" }}>
                  색
                  <span style={{ marginLeft: "auto", display: "inline-flex", gap: 5 }}>
                    {["#ffffff", theme.secondary, "#ffd43b", "#111827"].map((c) => (
                      <button key={c} type="button" aria-label={`색 ${c}`} onClick={() => setBox(el, { color: c })}
                        style={{ width: 20, height: 20, borderRadius: "50%", background: c, cursor: "pointer", border: curColor.toLowerCase() === c.toLowerCase() ? "3px solid #059669" : "1px solid #cbd5e1" }} />
                    ))}
                    <label style={{ position: "relative", width: 20, height: 20, borderRadius: "50%", border: "1px solid #cbd5e1", background: "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)", overflow: "hidden", cursor: "pointer" }}>
                      <input type="color" value={/^#[0-9a-f]{6}$/i.test(curColor) ? curColor : "#ffffff"} onChange={(e) => setBox(el, { color: e.target.value })} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
                    </label>
                  </span>
                </div>
                <div style={{ ...item, cursor: "default" }}>
                  줄 맞춤
                  <span style={{ marginLeft: "auto", display: "inline-flex", gap: 4 }}>
                    {([["left", "왼쪽"], ["center", "가운데"], ["right", "오른쪽"]] as const).map(([k, t]) => (
                      <button key={k} type="button" style={mini((bx.align || "center") === k)} onClick={() => setBox(el, { align: k })}>{t}</button>
                    ))}
                  </span>
                </div>
              </>
            )}
            {el === "b" && (
              <div style={{ ...item, cursor: "default" }}>
                모양
                <span style={{ marginLeft: "auto", display: "inline-flex", gap: 4 }}>
                  {([["glass", "흰 유리"], ["fill", "대표색"], ["white", "흰색"]] as const).map(([k, t]) => (
                    <button key={k} type="button" style={mini((st.btn || "glass") === k)} onClick={() => edit({ btn: k })}>{t}</button>
                  ))}
                </span>
              </div>
            )}
            <div style={{ ...item, cursor: "default", flexWrap: "wrap" }}>
              글꼴
              <span style={{ marginLeft: "auto", display: "inline-flex", flexWrap: "wrap", gap: 4, justifyContent: "flex-end" }}>
                {(Object.keys(HERO_FONTS) as (keyof typeof HERO_FONTS)[]).map((f) => (
                  <button key={f} type="button" style={{ ...mini((bx.font || st.font || "base") === f), fontFamily: HERO_FONTS[f].family }} onClick={() => setBox(el, { font: f })}>{HERO_FONTS[f].label}</button>
                ))}
              </span>
            </div>
            <div style={{ height: 1, background: "#f1f5f9", margin: "4px 6px" }} />
            <button type="button" className="gs-ctx-i" style={{ ...item, color: "#6b7280" }} onClick={() => setCtx(null)}>닫기 <span style={{ marginLeft: "auto", fontSize: 11.5 }}>Esc</span></button>
          </div>
        );
      })()}
      {editing && ctx && <style>{`.gs-ctx-i:hover{background:#f3f4f6 !important}`}</style>}

      {/* 초기 설정 — 그 장의 글자 모양을 처음으로 (2026-12-01 사장님: "원래 초기 설정 버튼") */}
      {editing && current.style && Object.keys(current.style).length > 0 && (
        <button type="button" onClick={(e) => { e.stopPropagation(); setSel(null); setTools(false); onStyleEdit?.(slideNo, null); }}
          style={{ position: "absolute", left: 14, bottom: 14, zIndex: 6, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 13px", borderRadius: 999, border: 0, background: "rgba(255,255,255,.95)", color: "#111827", fontSize: 13, fontWeight: 800, cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,.3)" }}>
          ↺ 초기 설정
        </button>
      )}
      {editing && <style>{`[data-el]:hover{outline:1.5px dashed rgba(255,255,255,.75);outline-offset:4px;border-radius:4px}`}</style>}

      {/*
        장 넘기는 화살표 — PC 에서만 나온다(.gs-hero-nav).
        폰은 손으로 밀면 되고, 좁은 화면에서는 사진을 가린다.
        display 는 일부러 안 적는다. 인라인으로 적으면 클래스의 미디어 쿼리를 이겨서
        폰에서도 나와버린다.
      */}
      {slides.length > 1 && (
        <>
          {([
            { key: "prev", to: idx - 1, label: "이전 화면", side: { left: 22 }, d: "M15 18L9 12L15 6" },
            { key: "next", to: idx + 1, label: "다음 화면", side: { right: 22 }, d: "M9 6L15 12L9 18" },
          ] as const).map((b) => (
            <button
              key={b.key}
              type="button"
              className="gs-hero-nav"
              aria-label={b.label}
              onClick={() => go(b.to)}
              style={{
                position: "absolute",
                top: "50%",
                ...b.side,
                transform: "translateY(-50%)",
                width: 48,
                height: 48,
                padding: 0,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.94)",
                color: "#16202b",
                boxShadow: "0 2px 12px rgba(0,0,0,0.22)",
                cursor: "pointer",
                zIndex: 3,
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d={b.d} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </>
      )}

      {/* 장 넘기는 점 */}
      {slides.length > 1 && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 22, display: "flex", justifyContent: "center", gap: 8 }}>
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`${i + 1}번째 화면`}
              onClick={() => setIdx(i)}
              style={{
                width: i === idx ? 26 : 8,
                height: 8,
                padding: 0,
                borderRadius: 999,
                border: "none",
                background: i === idx ? theme.secondary : "rgba(255,255,255,0.45)",
                cursor: "pointer",
                transition: "width .25s",
              }}
            />
          ))}
        </div>
      )}

      {/* 소리 — 영상이 깔린 장에만 */}
      {currentVid && (
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? "소리 켜기" : "소리 끄기"}
          style={{
            position: "absolute",
            right: 16,
            bottom: 52,
            width: 42,
            height: 42,
            borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.35)",
            background: "rgba(0,0,0,0.42)",
            color: "#fff",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {muted ? (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              <path d="M23 9l-6 6M17 9l6 6" />
            </svg>
          ) : (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14" />
            </svg>
          )}
        </button>
      )}
    </section>
  );
}
