"use client";

import { helper } from "@/components/admin/studio-web/core";

/**
 * 기사쓰기 단지 분석 — 실제 화면을 그대로 여러 장 찍는다 (2026-11-09 사장님: 캡처가 부자연스러움 → 지도·공실뉴스가 다 보이게 → 다양하게 다 찍기)
 *  ① 우리동네부동산 단지 화면 (/gongsil?apt=) — 공실뉴스 머리줄 · 단지 시세 창 · 가격 지도
 *  ⑤ ①에서 왼쪽 단지 시세 창만 잘라 크게 (따로 찍지 않음)
 *  ② 단지 쪽을 보는 로드뷰 (/apt-capture?part=street)
 *  ③ 스카이뷰 단지 전경 (part=sky)
 *  ④ 넓은 지도 — 역·학교·큰길 (part=wide)
 *  찍기: 도우미(크롬 확장 4.1.3+)가 있으면 자동, 없거나 크롬이 아니면 묻지 않고 화면을 그려 찍고 넘어간다 (2026-11-09)
 *  순서는 [무엇을 중심으로]에 따라 (맨 앞이 대표 사진). 예전 html-to-image 다시 그리기는 글자가 어긋나고 지도를 못 그려 어색했다
 */
export type RealShot = { url: string; thumb: string; caption: string };
export type ShotFocus = "all" | "complex" | "price" | "region";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 도우미에 "이 탭 찍기" — 도우미가 둘 깔려 있으면(웹스토어 예전 판 + 새 판) 둘 다 대답한다.
 *  예전 판은 찍기를 몰라 곧바로 실패로 답하므로, 실패가 먼저 와도 2.5초 더 기다려 성공한 답을 쓴다 */
export function askCapture(): Promise<{ ok?: boolean; dataUrl?: string; error?: string } | null> {
  return new Promise((resolve) => {
    const id = `${Date.now()}-${Math.random()}`;
    let fail: { ok?: boolean; error?: string } | null = null;
    let grace: ReturnType<typeof setTimeout> | null = null;
    const done = (v: { ok?: boolean; dataUrl?: string; error?: string } | null) => { clearTimeout(t); if (grace) clearTimeout(grace); window.removeEventListener("message", on); resolve(v); };
    const t = setTimeout(() => done(fail), 12000);
    const on = (e: MessageEvent) => {
      if (e.source !== window || !e.data || e.data.gsHelperRes !== true || e.data.id !== id) return;
      const r = e.data.res;
      if (r?.ok && r.dataUrl) return done(r);
      if (!fail || r?.error) fail = r || fail;
      if (!grace) grace = setTimeout(() => done(fail), 2500);
    };
    window.addEventListener("message", on);
    window.postMessage({ gsHelperReq: true, id, msg: { op: "captureTab" } }, location.origin);
  });
}

/** 찍는 도구 — 도우미 또는 크롬 탭 공유(한 번 허락하면 끝까지 이어 쓴다) */
type Snapper = { snap: () => Promise<Blob | null>; close: () => void };

async function helperSnapper(): Promise<{ s: Snapper | null; why: string }> {
  const ping = await helper({ op: "ping" }, 1500);
  if (!ping?.ok) return { s: null, why: "도우미(크롬 확장)가 이 탭에 연결되지 않았어요" };
  const ver = String(ping.version || "");
  const first = await askCapture();
  if (!first?.ok || !first.dataUrl) {
    const why = first == null ? `도우미 ${ver}가 대답하지 않았어요 (4.1.3 이상이면 자동으로 찍어요)` : `도우미 ${ver}: ${first.error || "찍지 못했어요"}`;
    console.warn("[단지 화면 찍기]", why, first);
    return { s: null, why };
  }
  // 첫 장은 이미 찍었다 — 그 사진을 먼저 돌려준다
  let pending: string | null = first.dataUrl;
  return {
    why: "",
    s: {
      snap: async () => {
        const url = pending || (await askCapture())?.dataUrl || null;
        pending = null;
        return url ? (await fetch(url)).blob() : null;
      },
      close: () => {},
    },
  };
}

/** 도우미가 없거나 크롬이 아닐 때 (2026-11-09 사장님: "안 되는 조건에서는 그냥 화면캡처를 하고 넘어가라고")
 *  묻는 창·단추 없이 띄운 화면을 그대로 그려서 찍고 넘어간다. 지도 타일·로드뷰처럼 그려지지 않아 거의 빈 사진은 넣지 않는다 */
function drawSnapper(frame: HTMLIFrameElement): Snapper {
  return {
    snap: async () => {
      const d = frame.contentDocument;
      if (!d?.body) return null;
      try {
        const { toCanvas } = await import("html-to-image");
        const w = frame.clientWidth || window.innerWidth, h = frame.clientHeight || window.innerHeight;
        const c = await toCanvas(d.body, { width: w, height: h, pixelRatio: 1, cacheBust: false, skipFonts: true, backgroundColor: "#ffffff",
          style: { width: `${w}px`, height: `${h}px`, overflow: "hidden" }, imagePlaceholder: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" });
        if (looksBlank(c)) return null;
        return await new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), "image/jpeg", 0.92));
      } catch (e) {
        console.warn("[화면 그려 찍기]", e);
        return null;
      }
    },
    close: () => {},
  };
}
/** 거의 한 가지 색이면 빈 사진 — 점 400개를 뽑아 서로 다른 색이 얼마나 되는지 본다 */
function looksBlank(c: HTMLCanvasElement): boolean {
  try {
    const g = c.getContext("2d");
    if (!g || !c.width || !c.height) return true;
    const { data } = g.getImageData(0, 0, c.width, c.height);
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const x = Math.floor(((i % 20) + 0.5) * c.width / 20), y = Math.floor((Math.floor(i / 20) + 0.5) * c.height / 20);
      const k = (y * c.width + x) * 4;
      seen.add(((data[k] >> 4) << 8) | ((data[k + 1] >> 4) << 4) | (data[k + 2] >> 4));
    }
    return seen.size < 6;
  } catch { return false; }
}

async function shareSnapper(): Promise<Snapper | null> {
  const md = navigator.mediaDevices as MediaDevices & { getDisplayMedia?: (o: unknown) => Promise<MediaStream> };
  if (!md?.getDisplayMedia) return null;
  try {
    const stream = await md.getDisplayMedia({ video: { displaySurface: "browser" }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "exclude" });
    const video = document.createElement("video");
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    await sleep(700); // 공유 확인 창이 사라진 뒤의 화면
    return {
      snap: async () => {
        await sleep(200);
        const c = document.createElement("canvas");
        c.width = video.videoWidth;
        c.height = video.videoHeight;
        c.getContext("2d")?.drawImage(video, 0, 0);
        return new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), "image/jpeg", 0.92));
      },
      close: () => stream.getTracks().forEach((t) => t.stop()),
    };
  } catch {
    return null; // [취소]를 눌렀다
  }
}

/** 큰 사진에서 한 부분(화면 좌표)만 잘라 낸다 — 찍은 사진 크기 / 창 크기 비율로 */
async function crop(blob: Blob, r: { x: number; y: number; w: number; h: number }): Promise<Blob | null> {
  const img = await createImageBitmap(blob);
  const k = img.width / window.innerWidth;
  const c = document.createElement("canvas");
  c.width = Math.round(r.w * k);
  c.height = Math.round(r.h * k);
  c.getContext("2d")?.drawImage(img, Math.round(r.x * k), Math.round(r.y * k), c.width, c.height, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b), "image/jpeg", 0.92));
}

/** 우리동네부동산 화면에서 왼쪽 단지 시세 창의 자리 — 단지 이름이 든 칸에서 위로 올라가며 폭 360~520 · 높이 60% 넘는 칸 */
function panelRect(doc: Document, name: string, maxW = 520, anyLeft = false): { x: number; y: number; w: number; h: number } | null {
  const all = Array.from(doc.querySelectorAll<HTMLElement>("h1,h2,h3,div,span")).filter((e) => e.childElementCount === 0 && (e.textContent || "").includes(name));
  for (const e of all) {
    let p: HTMLElement | null = e;
    while (p && p !== doc.body) {
      const b = p.getBoundingClientRect();
      if (b.width >= 360 && b.width <= maxW && b.height >= window.innerHeight * 0.6 && (anyLeft || b.left < 40)) return { x: b.left, y: b.top, w: b.width, h: Math.min(b.height, window.innerHeight - b.top) };
      p = p.parentElement;
    }
  }
  return null;
}

const ORDER: Record<ShotFocus, string[]> = {
  all: ["screen", "street", "sky", "wide", "panel"],
  price: ["screen", "panel", "street", "sky", "wide"],
  complex: ["sky", "street", "screen", "panel", "wide"],
  region: ["wide", "sky", "street", "screen", "panel"],
};


/** 한 장 — 띄울 주소 · 다 떴다는 표시 · 기다릴 시간 · 찍지 않을 때(skip) · 설명 */
type Step = { key: string; status: string; src: string; ready: (d: Document) => boolean; ms: number; settle: number; skip?: (d: Document) => boolean; caption: string };
export type RealShotK = RealShot & { key: string };
type Rect = { x: number; y: number; w: number; h: number };

/** 실제 화면 찍기 엔진 — 첫 장(screen)은 우리동네부동산 화면, panelOf 가 있으면 그 화면에서 왼쪽 창을 잘라 panel 로 */
async function runCapture(first: Step, panelOf: ((d: Document) => Rect | null) | null, panelCaption: string, rest: Step[], onStatus?: (t: string) => void): Promise<RealShotK[]> {
  const cover = document.createElement("div");
  cover.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#fff";
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:100%;height:100%;border:0;display:block";
  cover.appendChild(frame);
  // 찍는 동안 화면이 덮여 헷갈리지 않게 — 위에 "화면을 찍는 중 2/5 · … 끝나면 저절로 닫혀요" 안내 (2026-12-10 사장님: "덮혀있으니까 헛갈려")
  //  안내 막대는 찍는 순간에만 숨긴다 (사진에 들어가지 않게)
  const total = 1 + rest.length;
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483647;padding:11px 20px;border-radius:10px;background:#1a3a6b;color:#fff;font:600 14px/1.4 Pretendard,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);white-space:nowrap";
  let aborted = false;
  let n = 0;
  // 안전장치 — 어디서 멈춰도 한 장에 40초 꼴을 넘기면 찍은 것까지만 넣고 덮인 화면을 닫는다 (2026-12-10 사장님: "자동으로 닫게")
  const guard = setTimeout(() => { aborted = true; bar.remove(); cover.remove(); }, total * 40000 + 20000);
  const show = (t: string) => { n += 1; bar.textContent = `화면을 찍는 중 ${Math.min(n, total)}/${total} · ${t.replace(/^[①②③④⑤]\s*/, "")} 끝나면 이 화면은 저절로 닫혀요`; onStatus?.(t); };
  document.body.appendChild(cover);
  document.body.appendChild(bar);
  const out: RealShotK[] = [];
  const keep = (key: string, blob: Blob | null, caption: string) => { if (blob) { const url = URL.createObjectURL(blob); out.push({ key, url, thumb: url, caption }); } };
  let snapper: Snapper | null = null;
  const open = async (st: Step) => {
    frame.src = st.src;
    await new Promise<void>((ok) => { frame.onload = () => ok(); setTimeout(ok, 20000); });
    for (let t = 0; t < st.ms && !aborted; t += 250) {
      const d = frame.contentDocument;
      if (d && (st.ready(d) || st.skip?.(d))) break;
      await sleep(250);
    }
    const d = frame.contentDocument;
    const css = d?.createElement("style");
    if (css && d) { css.textContent = "[data-gs-cap-launcher]{display:none!important}"; d.head.appendChild(css); } // 우리동네부동산 [화면캡처] 단추는 찍히지 않게
    if (!aborted && !(d && st.skip?.(d))) await sleep(st.settle);
  };
  // 한 장 찍기가 15초 안에 안 끝나면 그 장은 건너뛴다 (도우미 응답이 없을 때 계속 덮여 있지 않게)
  const snapNow = async () => { bar.style.visibility = "hidden"; await sleep(80); try { return await Promise.race([snapper!.snap(), sleep(15000).then(() => null)]); } finally { bar.style.visibility = ""; } };
  try {
    show(first.status);
    await open(first);
    if (aborted) return out;
    const h = await helperSnapper();
    snapper = h.s;
    if (!snapper) {
      // 도우미가 없거나 크롬이 아니면 묻지 않고 그냥 화면을 그려 찍고 넘어간다 (2026-11-09 사장님)
      console.info("[화면 찍기] 도우미 없음 → 그려서 찍기:", h.why);
      snapper = drawSnapper(frame);
    }
    const screen = await snapNow();
    keep(first.key, screen, first.caption);
    const r = panelOf && frame.contentDocument ? panelOf(frame.contentDocument) : null;
    if (screen && r) keep("panel", await crop(screen, r).catch(() => null), panelCaption);
    for (const st of rest) {
      if (aborted) break;
      show(st.status);
      await open(st);
      const d = frame.contentDocument;
      if (aborted || !d || st.skip?.(d) || !st.ready(d)) continue; // 찍지 않을 곳이거나 다 뜨지 않았으면 빈 화면을 넣지 않는다
      keep(st.key, await snapNow(), st.caption);
    }
    return out;
  } finally {
    clearTimeout(guard);
    snapper?.close();
    bar.remove();
    cover.remove();
  }
}

const roadviewReady = (d: Document) => Boolean(d.querySelector('[data-roadview-status="ready"]'));
const roadviewEnd = (d: Document) => Boolean(d.querySelector('[data-roadview-status="failed"]'));
const mapReady = (d: Document) => Boolean(d.querySelector('[data-map-ready="1"]'));

/** 단지 — 다섯 장 (순서는 [무엇을 중심으로]) */
/** site — 뉴스·SNS자동화 단지시세정보: 첫 두 장(단지 화면·시세 창)을 내 홈페이지 공실네트워크 지도에서 찍는다 (2026-12-10 사장님) */
export async function captureComplexScreens(complex: { id: string; name: string }, focus: ShotFocus, onStatus?: (t: string) => void, site?: { sub: string }): Promise<RealShotK[]> {
  const id = encodeURIComponent(complex.id), nm = complex.name;
  const home = site && /^[a-z0-9-]+$/i.test(site.sub) ? site.sub : "";
  const got = await runCapture(
    { key: "screen", status: home ? "① 내 홈페이지 단지 화면을 여는 중…" : "① 우리동네부동산 단지 화면을 여는 중…", src: home ? `/sites/${home}/network?apt=${id}` : `/gongsil?apt=${id}`, ready: (d) => Boolean(d.body?.innerText.includes(nm)), ms: 20000, settle: 3500, caption: home ? `[단지 화면] ${nm} 시세와 주변 지도 (자료: 국토교통부 실거래가 · 카카오맵)` : `[우리동네부동산] ${nm} 단지 시세와 주변 지도 (자료: 공실뉴스 · 국토교통부 실거래가 · 카카오맵)` },
    (d) => panelRect(d, nm, 520), home ? `[시세] ${nm} 최근 실거래 시세 흐름과 거래 내역 (자료: 국토교통부 실거래가)` : `[시세] ${nm} 최근 실거래 시세 흐름과 거래 내역 (자료: 국토교통부 실거래가 · 공실뉴스)`,
    [
      { key: "street", status: "② 단지 쪽 로드뷰를 찍는 중…", src: `/apt-capture/${id}?part=street`, ready: roadviewReady, skip: roadviewEnd, ms: 15000, settle: 800, caption: `[현장 로드뷰] ${nm} 진입로 주변 (사진: 카카오맵 로드뷰)` },
      { key: "sky", status: "③ 스카이뷰(위성) 단지 전경을 찍는 중…", src: `/apt-capture/${id}?part=sky`, ready: mapReady, ms: 12000, settle: 1500, caption: `[스카이뷰] ${nm} 단지 전경 (사진: 카카오맵 스카이뷰)` },
      { key: "wide", status: "④ 주변 지도(역·학교)를 찍는 중…", src: `/apt-capture/${id}?part=wide`, ready: mapReady, ms: 12000, settle: 1500, caption: `[위치] ${nm} 주변 역·학교·큰길 (지도: 카카오맵)` },
    ],
    onStatus,
  );
  const by = Object.fromEntries(got.map((x) => [x.key, x]));
  return ORDER[focus].map((k) => by[k]).filter(Boolean);
}

/** 공실뉴스 기사 — 내 홈페이지에 실린 그 기사 화면 3장: 첫 화면(제목·대표 사진) · 본문 · 내 홈페이지 기사 목록 (2026-12-10 사장님)
 *  홈페이지가 없으면 공실뉴스 기사 화면 2장(목록은 뺀다) */
export async function captureArticleScreen(articleNo: string, title: string, onStatus?: (t: string) => void, site?: { sub: string }): Promise<RealShotK[]> {
  const no = encodeURIComponent(articleNo), nm = title.trim(), key = nm.slice(0, 12);
  const home = site && /^[a-z0-9-]+$/i.test(site.sub) ? site.sub : "";
  const page = home ? `/sites/${home}/news/${no}` : `/news/${no}`;
  const has = (d: Document) => Boolean(key && d.body?.innerText.includes(key));
  // 본문 — 제목 아래로 한 화면쯤 내려 본문이 보이게
  const toBody = (d: Document) => {
    if (!has(d)) return false;
    const w = d.defaultView;
    const p = [...d.querySelectorAll("article p, .article-body p, [class*=body] p, p")].find((x) => (x.textContent || "").trim().length > 40) as HTMLElement | undefined;
    const y = p ? p.getBoundingClientRect().top + (w?.scrollY || 0) - 120 : 700;
    w?.scrollTo(0, Math.max(0, y));
    return true;
  };
  // 목록 — 그 기사 줄이 화면 가운데 오게
  const toRow = (d: Document) => {
    if (!has(d)) return false;
    const el = [...d.querySelectorAll("a")].find((a) => (a.textContent || "").includes(key)) as HTMLElement | undefined;
    el?.scrollIntoView({ block: "center" });
    return true;
  };
  return runCapture(
    { key: "article", status: home ? "① 내 홈페이지 기사 화면을 여는 중…" : "① 공실뉴스 기사 화면을 여는 중…", src: page, ready: has, ms: 15000, settle: 2000, caption: `[기사 화면] ${nm}` },
    null, "",
    [
      { key: "body", status: "② 기사 본문을 찍는 중…", src: `${page}?part=body`, ready: toBody, ms: 15000, settle: 1500, caption: `[기사 본문] ${nm}` },
      ...(home ? [{ key: "list", status: "③ 내 홈페이지 기사 목록을 찍는 중…", src: `/sites/${home}/news`, ready: toRow, ms: 15000, settle: 1500, caption: `[기사·칼럼] ${nm}` }] : []),
    ],
    onStatus,
  );
}

/** 매물 — 공실열람에 나와 있는 모습 · 상세 창 · 로드뷰 · 스카이뷰 · 주변 지도 (2026-11-09 사장님: 매물 분석도 단지처럼 5장)
 *  주소 비공개 매물은 로드뷰·스카이뷰를 찍지 않는다 (spot-capture 가 data-spot="private"), 위치가 없으면 지도도 뺀다 */
/** site — 내 물건·네트워크공실: 첫 두 장(매물 화면·상세)을 공실뉴스가 아니라 내 홈페이지 공실네트워크에서 찍는다 (2026-12-10 사장님)
 *  공실뉴스 화면에는 원래 등록한 부동산이 나와서 — 내 홈페이지 화면은 내 사무소로 보인다 */
export async function captureVacancyScreens(vacancyId: string, name: string, onStatus?: (t: string) => void, site?: { sub: string }): Promise<RealShotK[]> {
  const id = encodeURIComponent(vacancyId), nm = name.trim(), key = nm.slice(0, 12);
  const home = site && /^[a-z0-9-]+$/i.test(site.sub) ? site.sub : "";
  const noSpot = (d: Document) => Boolean(d.querySelector('[data-spot="private"],[data-spot="none"]'));
  return runCapture(
    { key: "screen", status: home ? "① 내 홈페이지 매물 화면을 여는 중…" : "① 공실열람 매물 화면을 여는 중…", src: home ? `/sites/${home}/network?id=${id}` : `/gongsil?id=${id}`, ready: (d) => /공실광고정보|물건정보|감정가/.test(d.body?.innerText || "") || Boolean(key && d.body?.innerText.includes(key)), ms: 15000, settle: 3500, caption: home ? `[매물 화면] ${nm}` : `[공실열람] ${nm} 공실뉴스 매물 화면 (자료: 공실뉴스)` },
    (d) => panelRect(d, "공실광고정보", 760, true) || panelRect(d, "물건정보", 760, true) || panelRect(d, "감정가", 760, true), home ? `[매물 정보] ${nm} 상세` : `[매물 정보] ${nm} 공실열람 상세 (자료: 공실뉴스)`,
    [
      { key: "street", status: "② 매물 쪽 로드뷰를 찍는 중…", src: `/spot-capture/${id}?part=street`, ready: roadviewReady, skip: (d) => noSpot(d) || roadviewEnd(d), ms: 15000, settle: 800, caption: `[현장 로드뷰] ${nm} 주변 (사진: 카카오맵 로드뷰)` },
      { key: "sky", status: "③ 스카이뷰(위성)를 찍는 중…", src: `/spot-capture/${id}?part=sky`, ready: mapReady, skip: noSpot, ms: 12000, settle: 1500, caption: `[스카이뷰] ${nm} 주변 전경 (사진: 카카오맵 스카이뷰)` },
      { key: "wide", status: "④ 주변 지도(역·학교)를 찍는 중…", src: `/spot-capture/${id}?part=wide`, ready: mapReady, skip: (d) => Boolean(d.querySelector('[data-spot="none"]')), ms: 12000, settle: 1500, caption: `[위치] ${nm} 주변 역·학교·큰길 (지도: 카카오맵)` },
    ],
    onStatus,
  );
}
