"use client";

// 텍스트로 영상 만들기 — 브루와 같은 3단계: ① 스타일 고르기 ② 대본 작성 ③ 영상 꾸미기 → 확인 → 자동 만들기
// 대본은 회원 AI(기본 글쓰기 AI), 길이는 글자 수 (사장님 결정). 화면 자료: 공실 사진 → 무료 자료 → AI 그림
import { REALTY } from "@/studio/edition"; // 새 studio — 부동산 기능 스위치
import React, { useEffect, useMemo, useRef, useState , useCallback } from "react";
import type { LibItem, Project, Ratio, Fill, Clip, Layer, StockItem } from "./types";
import { RATIO_LABEL, RATIO_PICK, datedName, errText, isStopped, uid, videoBridge } from "./types";
import { askApp, ratioLocked, webRatio } from "../appOnly"; // 웹은 9:16 만 (2026-12-23)
import { IMAGE_STYLES, imagePrompt } from "@/lib/studio-video/imageStyles";
import { splitScript, estimateSeconds, mergeSingleScenes } from "./timeline";
import { findVoice, voicePhoto } from "@/lib/studio-video/voices";
import { MUSIC_PICKABLE as MUSIC_LIBRARY, MUSIC_MOODS } from "@/lib/reels/music-catalog";
import { writingSearchComplexes } from "@/app/actions/writingFacts";
import { findStudioVacancyByNo, getStudioAgency, getStudioArticle, listMyStudioArticles, listMyStudioVacancies } from "@/app/actions/studio";
import { useStudioWriter, useStudioImager } from "@/components/admin/sections/useStudioWriter";
import { Btn, C, FONT, Hint, Icon, Modal, Toggle, Working, input, label } from "./ui";
import { MusicPanel, VoiceFace, VoicePanel } from "./Panels";
import { AiPick, aiChoiceName, effectiveAi, useAiPick } from "./AiPick";
import { EL_TAGS, ElevenDetail, elSetOf } from "./ElevenDetail";
import { WizardDeco, newsSubOf, twoTitleCanvas, logoPillCanvas, newsBarCanvas, loadDeco, subLookOf, TITLE_STYLES, CHANNEL_STYLES, endDefOf, endFieldsOf, type Agency, type Deco } from "./WizardDeco";
import { TPL_PREFIX, drawTemplate, tplFonts, tplTextOf } from "./Templates";
import { TRANSITIONS } from "./transitions";
import { lastVoice, saveLastVoice } from "./voiceMemory";

export type VideoStyle = { id: string; name: string; desc: string; icon: string; prompt: string; voice: string; speed: number; music: string; ratio?: Ratio; subtitle?: "long" | "short"; chars: number };

export const STYLES: VideoStyle[] = [
  { id: "listing", name: "매물 소개", desc: "공실 사진과 함께 매물을 차분히 소개해요", icon: "image", prompt: "부동산 매물 소개 영상. 첫 문장에 위치와 물건 종류, 이어서 장점과 조건, 마지막에 이 영상을 올리는 부동산 이름으로 짧게 마무리", voice: "Charon", speed: 1, music: "잔잔한", chars: 500 },
  { id: "news", name: "부동산 뉴스 해설", desc: "뉴스처럼 또박또박 설명해요", icon: "file", prompt: "부동산 뉴스 해설 영상. 사실을 먼저, 의미와 영향은 차분하게. 단정·과장 금지", voice: "Kore", speed: 1, music: "고급스러운", chars: 800 },
  { id: "auction", name: "경매·공매 브리핑", desc: "감정가·최저가·일정을 정리해요", icon: "template", prompt: "경매·공매 물건 브리핑 영상. 감정가, 최저입찰가, 유찰 횟수, 입찰 일정을 정확히. 입찰 전 확인할 점으로 마무리. 투자 권유 금지", voice: "Sadaltager", speed: 1, music: "잔잔한", chars: 700 },
  { id: "area", name: "동네·상권 소개", desc: "교통·학군·상권을 소개해요", icon: "bg", prompt: "동네·상권 소개 영상. 교통, 생활 편의, 학군, 상권 분위기를 친근하게", voice: "Sulafat", speed: 1, music: "경쾌한", chars: 700 },
  { id: "info", name: "정보 전달", desc: "알아 두면 좋은 부동산 정보", icon: "info", prompt: "부동산 정보 전달 영상. 쉬운 말로 핵심부터, 예시 하나, 정리 한 문장", voice: "Achird", speed: 1, music: "잔잔한", chars: 900 },
  { id: "shorts", name: "짧은 쇼츠", desc: "30초 안팎, 빠르고 짧게", icon: "shorts", prompt: "30초 세로 쇼츠. 첫 문장은 궁금하게 만드는 한마디, 문장은 아주 짧게", voice: "Puck", speed: 1, music: "경쾌한", ratio: "9:16", subtitle: "short", chars: 250 },
];

type Hint = { desc?: string; keywords?: string; kind?: string };
type Vac = { id: string; label: string };
/** 뉴스 영상 에피소드 — 주제(직접 적기: 시세·정치·오락·스포츠 무엇이든) · 매물 소개(내 공실) · 공실뉴스 기사 · 뉴스 주소. ref = 공실 id / 기사 id / 주소 */
/** 씬별 배경 음악 — 분위기 · 곡 직접 · 없음 */
type SceneBgm = { kind: "none" } | { kind: "mood"; mood: string } | { kind: "track"; track: { kind: "lib" | "mine"; id: string; label: string } };
type Ep = { kind: "topic" | "vacancy" | "article" | "url" | "market"; text: string; ref: string; media?: LibItem[]; chars?: number; capRef?: string; pick?: number; mkt?: Mkt | null; mktErr?: string };

/* ── 단지 시세 에피소드 — 국토부 아파트 실거래가 (2026-10-31 사장님: "우리 API가 있으니까 아파트 시세를 보여줄 수 있지 않을까")
 *  뉴스메이커와 같은 /api/extension/apt-trades 를 부른다. 숫자는 서버가 계산하고 AI 는 이 숫자로 문장만 쓴다 */
type MktTrade = { date: string; price: number; floor: number; area: number };
type Mkt = {
  candidates: { name: string; address: string }[]; picked: number; complexName: string; period: string;
  target: { name: string; address: string; dong?: string };
  summary: { tradeCount: number; buildYear: number; areas: { areaKey: string; pyeong: number; tradeCount: number; latest: MktTrade | null; previous: MktTrade | null; high: MktTrade | null; low: MktTrade | null; latestJeonse: { date: string; deposit: number; floor: number } | null; jeonseRatio: number | null }[] };
};
/** 동 이름과 도로명 사이 쉼표 — 대본 글 자체에 "논현동, 언주로 604" 로 적는다.
 *  붙여 쓰면 성우가 "논현동엔 주로"로 잘못 끊어 읽어서 (2026-10-31 사장님: 자막도 그렇게 적고 그렇게 읽게) */
const roadComma = (t: string) => t.replace(/([가-힣]+[0-9]*동)\s+([가-힣0-9]+(?:대로|로|길))(?=\s*\d)/g, "$1, $2");
/** 단지 이름 띄어 쓰기 — "아크로힐스논현" → "아크로힐스 논현". 붙여 쓰면 성우가 "아크로힐스 아이 논현"처럼 엉뚱하게 읽어서 (2026-10-31 사장님)
 *  대본에 나온 동 이름(논현동 → 논현)이 앞 낱말(2자 이상)에 붙어 끝나면 띄운다. 신논현·논현동·논현역처럼 이어지는 말은 그대로 */
function nameSpace(t: string, bases: string[]) {
  for (const b of bases) t = t.replace(new RegExp(`([가-힣]{2,})(${b})(?=(?:의|에|은|는|이|가|을|를|과|와|도|에서|까지)?(?![가-힣]))`, "g"), "$1 $2");
  return t;
}
/** AI 대본 답의 문장마다 roadComma · nameSpace. dongs = 단지 시세에서 불러온 동 이름도 함께 */
const fixLines = <T extends { scenes: { lines: { text: string }[] }[] }>(r: T, dongs: string[] = []): T => {
  const all = r.scenes.flatMap((sc) => sc.lines.map((l) => l.text)).join("\n");
  const bases = [...new Set([...[...all.matchAll(/([가-힣]{2,3})동(?![가-힣])/g)].map((m) => m[1]), ...dongs.map((d) => d.replace(/동$/, ""))])].filter((b) => b.length >= 2);
  r.scenes.forEach((sc) => sc.lines.forEach((l) => { l.text = nameSpace(roadComma(l.text), bases); }));
  return r;
};
/** AI 에게 — 이름 쓰는 법 (성우가 잘 읽게) */
/** AI 성우(일레븐랩스·타입캐스트·Gemini)가 그대로 읽어도 틀리지 않게 — 읽는 대로 적기 (2026-11-03 사장님). 다른 표기 규칙과 부딪히면 이 규칙이 우선 */
const TTS_RULE = [
  "[성우 읽기 표기 — AI 성우가 그대로 읽는 원고이므로 반드시 지키고, 위 다른 표기 규칙과 부딪히면 이 규칙을 따르세요]",
  "- 금액은 읽는 말로: 30억 8,500만 원 → 30억 8천5백만 원, 1,200만 원 → 1천2백만 원, 보증금/월세는 '보증금 5백만 원에 월세 55만 원'.",
  "- 매물 면적은 '제곱미터'로 읽는 말로 쓰세요 (예: 전용 84제곱미터, 25.5 → 25점5제곱미터). 매물 면적을 평으로 바꾸거나 평으로 말하지 마세요 (부동산 표시·광고 규정, 2026-12-10). 단지 시세 에피소드에 적힌 단지 시세 숫자는 자료 그대로 둡니다.",
  "- 날짜·시간은 읽는 말로: 2026.10.02 → 2026년 10월 2일, 26.07 → 2026년 7월, 15:30 → 오후 3시 30분.",
  "- 기호를 쓰지 말고 말로 풀어 쓰세요: % → 퍼센트, ~ → 에서, · / → 와 또는 쉼표, & → 앤, + → 플러스, → → 쓰지 않기. 괄호(), 따옴표, 대괄호[], 이모지, 해시태그, 별표도 쓰지 마세요.",
  "- 층·동·호·역은 숫자 그대로 두되 읽기 쉽게: 23층, 101동, 2호선 신논현역.",
  "- 영어 약어·영문은 한글 읽는 소리로: LH → 엘에이치, KB → 케이비, GTX → 지티엑스, APT → 아파트.",
  "- 전화번호·주소 번지·연락처는 쓰지 마세요.",
  "- 쉼표는 숨 쉬는 자리에만, 한 문장은 짧게. 문장 끝은 마침표·물음표·느낌표로 분명히.",
].join("\n");
const NAME_RULE = "아파트·건물·단지 이름은 브랜드와 동네 이름을 띄어 쓰고(예: 아크로힐스 논현, 래미안 대치팰리스), 영문 이름은 한글로 쓰세요(예: ACROHILLS → 아크로힐스).\n" + TTS_RULE;

async function fetchMarket(q: string, pick = 0): Promise<Mkt> {
  const r = await fetch(`/api/extension/apt-trades?mode=complex&q=${encodeURIComponent(q.trim())}&pick=${pick}`, { credentials: "include" });
  const j = await r.json().catch(() => null);
  if (!j?.success) throw new Error(j?.error || "실거래가 자료를 불러오지 못했어요.");
  return j as Mkt;
}
/* 만원 → "24억 5,000만 원" */
const wonText = (m: number) => { const e = Math.floor(m / 10000), r = m % 10000; return !m ? "-" : !e ? `${r.toLocaleString()}만 원` : r ? `${e}억 ${r.toLocaleString()}만 원` : `${e}억 원`; };
const tradeText = (t: MktTrade | null) => (t ? `${t.date} ${wonText(t.price)} (${t.floor}층, 전용 ${Math.round((t.area / 3.3058) * 10) / 10}평)` : "기록 없음");
/** AI 에게 주는 시세 표 */
function marketText(d: Mkt) {
  const s = d.summary;
  const out = [`- 단지: ${d.complexName || d.target.name}`, `- 소재지: ${d.target.address}`, s.buildYear ? `- 준공: ${s.buildYear}년` : "", `- 자료 기간: ${d.period}`, `- 기간 안 매매 신고: ${s.tradeCount}건`].filter(Boolean);
  if (!s.tradeCount) out.push("- 최근 12개월 매매 신고가 없음 — 시세 숫자를 만들지 말고 \"최근 1년 매매 신고가 없었다\"고만 쓸 것");
  for (const a of s.areas.slice(0, 3)) {
    out.push(`[전용 약 ${a.pyeong}평] 매매 ${a.tradeCount}건`, `- 가장 최근 매매: ${tradeText(a.latest)}`);
    if (a.previous) out.push(`- 그 직전 매매: ${tradeText(a.previous)}`);
    out.push(`- 기간 최고가: ${tradeText(a.high)}`, `- 기간 최저가: ${tradeText(a.low)}`);
    if (a.latestJeonse) out.push(`- 가장 최근 전세: ${a.latestJeonse.date} 보증금 ${wonText(a.latestJeonse.deposit)} (${a.latestJeonse.floor}층)`);
    if (a.jeonseRatio) out.push(`- 전세가율(매매가 대비 전세가 비율, 최근 6개월 가운데 값): 약 ${a.jeonseRatio}%`);
  }
  return out.join("\n");
}

/* 공실로 쓰기 — 용도 (2026-10-20 사장님): 고르면 글자 수·화면 비율·대본 구성이 그 용도에 맞게. 1단계 스타일보다 우선 */
type Purpose = "shorts" | "listing" | "area" | "etc";
const PURPOSES: { id: Purpose; name: string; chars?: number; ratio?: Ratio; prompt: string; hint: string }[] = [
  { id: "shorts", name: "릴스·쇼츠", chars: 250, ratio: "9:16", hint: "30~45초 세로 · 첫 문장에 궁금증",
    prompt: "릴스·쇼츠용 30~45초 세로 영상. 첫 문장은 손가락을 멈추게 하는 궁금증 한마디, 이어서 이 매물의 핵심 장점 3가지를 아주 짧은 문장으로, 마지막은 이 영상을 올리는 부동산 이름으로 마무리하는 한 줄. 문장은 15~25자 안팎으로 짧게" },
  { id: "listing", name: "매물 설명", chars: 600, ratio: "16:9", hint: "1~2분 · 매물을 차근차근",
    prompt: "매물 설명 영상. 위치와 매물 종류로 시작해 가격·면적·구조, 옵션과 장점, 계약 전에 확인할 점 순서로 차분하게 설명하고, 마지막에 이 영상을 올리는 부동산 이름으로 마무리하는 안내" },
  { id: "area", name: "단지·지역 소개", chars: 700, ratio: "16:9", hint: "1~2분 · 교통·생활·상권 위주",
    prompt: "단지·지역 소개 영상. 이 매물이 있는 단지·동네를 중심으로 교통, 생활 편의시설, 학군, 상권과 분위기를 소개하고, 마지막에 이 동네의 이 매물을 한 줄로 소개. 확인되지 않은 시설 이름·거리는 지어내지 말 것" },
  { id: "etc", name: "기타", hint: "[대본 요청]에 적은 대로", prompt: "" },
];

/* 뉴스 기사로 쓰기 — 용도 (2026-10-20 사장님): 릴스·쇼츠 / 뉴스·칼럼 / 기타 */
type NewsPurpose = "shorts" | "column" | "etc";
const NEWS_PURPOSES: { id: NewsPurpose; name: string; chars?: number; ratio?: Ratio; prompt: string; hint: string }[] = [
  { id: "shorts", name: "릴스·쇼츠", chars: 250, ratio: "9:16", hint: "30~45초 세로 · 첫 문장에 궁금증",
    prompt: "릴스·쇼츠용 30~45초 세로 뉴스 영상. 첫 문장은 손가락을 멈추게 하는 궁금증 한마디, 이어서 기사의 핵심 사실 2~3가지를 아주 짧은 문장으로, 마지막은 이 소식이 부동산에 주는 의미 한 줄. 문장은 15~25자 안팎으로 짧게" },
  { id: "column", name: "뉴스·칼럼", chars: 700, ratio: "16:9", hint: "1~2분 가로 · 보도·해설 말투",
    prompt: "뉴스·칼럼 영상. 무슨 일인지 한 문장으로 시작해 핵심 사실(숫자·날짜·지역)을 차분한 보도 말투로 전하고, 이어서 부동산 시장·실수요자에게 주는 의미를 해설한 뒤 한 줄로 정리" },
  { id: "etc", name: "기타", hint: "[대본 요청]에 적은 대로", prompt: "" },
];
type News = { title: string; publisher: string; publishedAt: string; url: string; body: string };
type ColumnBridge = { fetchNews: (url: string) => Promise<News>; openNews: () => Promise<unknown>; openUrl?: (url: string) => Promise<unknown>; grabNews: () => Promise<News>;
  get?: (id: string) => Promise<{ source?: { mode?: string; news?: News } } | null> };
/* 보도자료 사이트 바로가기 (2026-10-20 사장님) — 주소는 열어서 확인한 것만 */
const PRESS_SITES: { group: string; items: { name: string; url: string }[] }[] = [
  { group: "정부", items: [
    { name: "정책브리핑 (정부 전체)", url: "https://www.korea.kr/briefing/pressReleaseList.do" },
    { name: "청와대 브리핑", url: "https://www.president.go.kr/briefings" },
    { name: "국토교통부", url: "https://www.molit.go.kr/USR/NEWS/m_71/lst.jsp" },
    { name: "서울시", url: "https://www.seoul.go.kr/news/news_report.do" },
    { name: "국세청", url: "https://www.nts.go.kr/" },
  ] },
  { group: "금융", items: [
    { name: "금융위원회", url: "https://www.fsc.go.kr/no010101" },
    { name: "금융감독원", url: "https://www.fss.or.kr/fss/bbs/B0000188/list.do?menuNo=200218" },
    { name: "한국은행", url: "https://www.bok.or.kr/portal/singl/newsData/list.do?menuNo=201263" },
  ] },
  { group: "청약·부동산", items: [
    { name: "청약홈", url: "https://www.applyhome.co.kr/" },
    { name: "한국부동산원", url: "https://www.reb.or.kr/" },
    { name: "LH", url: "https://www.lh.or.kr/" },
    { name: "법원경매", url: "https://www.courtauction.go.kr/" },
    { name: "온비드", url: "https://www.onbid.co.kr/" },
  ] },
];
/** 기관 사이트 이름 — 읽은 화면이 이름 대신 주소만 줄 때 */
const SITE_NAMES: [RegExp, string][] = [
  [/korea\.kr$/, "대한민국 정책브리핑"], [/president\.go\.kr$/, "청와대"], [/molit\.go\.kr$/, "국토교통부"], [/seoul\.go\.kr$/, "서울시"],
  [/nts\.go\.kr$/, "국세청"], [/fsc\.go\.kr$/, "금융위원회"], [/fss\.or\.kr$/, "금융감독원"], [/bok\.or\.kr$/, "한국은행"],
  [/applyhome\.co\.kr$/, "청약홈"], [/reb\.or\.kr$/, "한국부동산원"], [/lh\.or\.kr$/, "LH 한국토지주택공사"], [/courtauction\.go\.kr$/, "법원경매정보"], [/onbid\.co\.kr$/, "온비드"],
];
const siteName = (url: string) => {
  try {
    const h = new URL(url).hostname;
    return SITE_NAMES.find(([re]) => re.test(h))?.[1] || "";
  } catch {
    return "";
  }
};
const columnBridge = () => (window as unknown as { gongsilStudio?: { column?: ColumnBridge } }).gongsilStudio?.column;

export default function TextWizard({ onCancel, onDone, onRecord, resume, seed, link, scriptOnly = false, onContinue, onVoice, onLoad, onNew }: {
  /** 동영상studio 안 대본 화면 (2026-12-23 사장님 "화면 하나로") — [AI 보이스로 만들고 편집] → 이 대본·공실로 영상 만들기 창 */ onVoice?: (script: string, vacancyId: string, title: string) => void;
  /** [링크로 만들기] 주소 — 뉴스 기사로 읽고 대본까지 저절로 (앱, 2026-11-11 사장님) */ link?: string;
  /** [대본 작성] 아래 단추 줄 — [불러오기] · [새 대본] (2026-11-03 사장님: 저장 옆에) */ onLoad?: () => void; onNew?: () => void; onCancel: () => void; onDone: (p: Project) => void; onRecord?: (script: string) => void;
  /** [대본 작성] 메뉴 (2026-11-03 사장님) — ①~⑧ 대본만 쓰고 멈춘다. 영상은 [동영상studio에서 이어서]로 (그 초안 .gss 를 넘긴다) */ scriptOnly?: boolean; onContinue?: (file: string) => void; /** 작성 중 초안(.gss)을 열었으면 — 그 단계에서 이어서 */ resume?: Project;
  /** 뉴스·SNS발행 › 유튜브 대본에서 넘어왔으면 — 매물 소개 · 그 공실 · 그 대본으로 시작 (2026-10-23 사장님) · col-… 이면 뉴스 기사로 */ seed?: { vacancyId: string; script: string } }) {
  const b = videoBridge()!;
  const writer = useStudioWriter();
  const imager = useStudioImager();
  const [step, setStep] = useState(1); // 스타일 고르기는 뺐다 (2026-10-20 사장님) — 대본 작성부터 바로
  const [style, setStyle] = useState<VideoStyle | null>(null);
  // ② 대본
  // 대본 갈래 (2026-10-20 사장님) — 매물 소개 / 뉴스 기사 / 자유 주제 (대본이 있으면 오른쪽 칸에 바로 붙여 넣어도 된다)
  const [src, setSrc] = useState<"vacancy" | "news" | "topic" | "episodes" | "market">(REALTY ? "vacancy" : "topic"); // 새 studio 는 자유 주제부터
  // ① [단지/시세] — 국토부 실거래가로 단지 시세 대본 (2026-11-03 사장님)
  const [mktQ, setMktQ] = useState("");
  const [mkt, setMkt] = useState<{ d: Mkt | null; err: string; pick: number }>({ d: null, err: "", pick: 0 });
  // [공실열람에서 고르기] — 공실열람을 새 창으로 열고, 단지 창의 [이 단지로 대본 쓰기]로 돌아온 단지를 받는다 (2026-11-03 사장님)
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "gs-apt-pick") return;
      const name = String(e.data.name || "").trim();
      if (!name) return;
      setSrc("market");
      setMktQ(name);
      void findMkt(name, 0, String(e.data.id || "") || undefined);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const openAptPick = () => {
    const w = window.open(`${window.location.origin}/gongsil?aptPick=1`, "gs-apt-pick", "width=1400,height=900");
    if (!w) setErr("공실열람 창을 열지 못했어요.");
  };
  // 단지 시세 화면 캡처 3~5장 (2026-11-03 사장님) — 공실열람 단지 창과 같은 화면(/apt-capture)을 위에서부터. 영상 만들 때 화면 자료로
  const [mktCaps, setMktCaps] = useState<LibItem[]>([]);
  const [mktCapping, setMktCapping] = useState(false);
  const capMkt = async (name: string, id?: string) => {
    if (!b.capturePage) return;
    setMktCaps([]);
    let cid = id || "";
    if (!cid) { const r = await writingSearchComplexes(name.replace(/\s+/g, "")).catch(() => null); cid = r && r.success ? r.data[0]?.id || "" : ""; }
    if (!cid) return;
    setMktCapping(true);
    b.capturePage(`${window.location.origin}/apt-capture/${encodeURIComponent(cid)}`, { mode: "full", max: 5, withTitle: true, title: name, credit: "자료: 국토교통부 실거래가" })
      .then(setMktCaps).catch(() => setMktCaps([])).finally(() => setMktCapping(false));
  };
  const findMkt = async (q: string, pick = 0, id?: string) => {
    if (q.trim().length < 2) return;
    setMkt({ d: null, err: "불러오는 중…", pick });
    try { const d = await fetchMarket(q, pick); setMkt({ d, err: "", pick: d.picked }); void capMkt(d.complexName || d.target.name || q, id); } catch (er) { setMkt({ d: null, err: errText(er), pick }); }
  };
  // 전문 문체 · 첫 3초 (2026-11-03 사장님: "문체 글자수 이런것은 좀 전문적으로")
  const [tone, setTone] = useState("");
  const [hook, setHook] = useState("");
  // 뉴스 영상 (2026-10-23 사장님) — 서론 · 에피소드 1·2·3 (+ 더) · 맺음말. 에피소드마다 주제만 적으면 AI 가 짧은 단락으로 쓴다
  const [newsName, setNewsName] = useState<string | null>(null); // null = 사무소 이름으로 저절로 (빌드온공인중개사 → 빌드온뉴스)
  const [episodes, setEpisodes] = useState<Ep[]>([{ kind: "topic", text: "", ref: "" }, { kind: "topic", text: "", ref: "" }, { kind: "topic", text: "", ref: "" }]);
  const setEp = (i: number, patch: Partial<Ep>) => setEpisodes((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const epReady = (e: Ep) => (e.kind === "topic" ? Boolean(e.text.trim()) : e.kind === "url" ? /^https?:\/\//i.test(e.ref.trim()) : e.kind === "market" ? e.ref.trim().length >= 2 : Boolean(e.ref));
  /** 단지 시세 찾기 — 후보가 여러 개면 pick 번째 */
  const findMarket = async (i: number, q: string, pick = 0) => {
    if (q.trim().length < 2) return;
    setEp(i, { mkt: null, mktErr: "불러오는 중…", pick });
    try { const d = await fetchMarket(q, pick); setEp(i, { mkt: d, mktErr: "", pick: d.picked }); }
    catch (er) { setEp(i, { mkt: null, mktErr: errText(er) }); }
  };
  const [introReq, setIntroReq] = useState("");
  const [tagline, setTagline] = useState<string | null>(null); // null = 저절로 — 오늘 날짜로 "2026년 10월 넷째주 뉴스" (회원이 고친다)
  const [outroReq, setOutroReq] = useState("");
  const [charMode, setCharMode] = useState<"total" | "each">("total"); // 글자 수 — 전체 / 에피소드별
  const epUsed = useRef<Ep[]>([]);
  const [paraMedia, setParaMedia] = useState<LibItem[][]>([]);
  /* ── AI 이미지·영상 (2026-10-31 사장님) — 초안 꾸미기 맨 위 [일반 영상 | AI 이미지·영상]
   *  AI 면 화면 자료 대신 나누는 길이 · 이미지 스타일 → [편집 초안 시작하기] 때 AI 한 번으로 클립마다 이미지·동영상 프롬프트 + 성우
   *  → step 3 = AI 이미지·영상 제작 (편집 화면의 그 창을 그대로) → [편집 시작] */
  const [aiFlow, setAiFlow] = useState(false);
  const [aiCopied, setAiCopied] = useState(""); // 클립 프롬프트 [복사] 표시
  const [aiStyle, setAiStyle] = useState<string>(() => { try { return localStorage.getItem("gsv:aiImgStyle") || "auto"; } catch { return "auto"; } });
  const [aiLen, setAiLen] = useState<"short" | "mid" | "long">("mid");
  const [aiMBusy, setAiMBusy] = useState<Record<number, string>>({}); // 클립 그림 만드는 중
  const [aiView, setAiView] = useState<{ item: LibItem; title: string } | null>(null); // 클립 그림·동영상 크게 보기 (2026-11-01 사장님)
  /** 초안 꾸미기 [프롬프트 만들기] 결과 — 클립마다 대사 · 이미지 · 동영상 프롬프트 (가운데에 쭉, 고칠 수 있음, 2026-10-31 사장님) */
  type AiClips = { len: string; style: string; sid: string; clips: { text: string; image: string; motion: string; media?: LibItem | null }[] };
  const [aiClips, setAiClips] = useState<AiClips | null>(null);
  const [aiPBusy, setAiPBusy] = useState(""); // 프롬프트 만드는 중
  const [aiDecoOpen, setAiDecoOpen] = useState(false); // 가운데 [꾸미기 ▸]
  const [paraReq, setParaReq] = useState<string[]>([]); // 문단별 화면 요청 (예: 무료 영상 중 드론 영상) // 문단(씬)별 사진·영상 — 대본 칸 아래에서 넣는다 // 대본을 쓸 때의 에피소드 (씬 "에피소드 N" ↔ 사진)
  // 대본 일부 다시 쓰기 — 문단을 골라 오른쪽 클릭 (2026-10-23 사장님)
  const [selMenu, setSelMenu] = useState<{ x: number; y: number; a: number; b: number } | null>(null);
  const [selReq, setSelReq] = useState("");
  const [topic, setTopic] = useState("");
  const [genre, setGenre] = useState(""); // [자유 주제] 영상 종류 (2026-12-17 사장님) — 고르면 문체·첫 3초·길이를 그 종류에 맞게 채운다
  const pickGenre = (id: string) => {
    if (genre === id) { setGenre(""); return; }
    const g = GENRES.find((x) => x.id === id); if (!g) return;
    setGenre(id); setTone(g.tone); setHook(g.hook); setUseChars(true); setChars(g.chars);
    setTrend(null);
  };
  /* 🔥 요즘 뜨는 주제 (2026-12-17 사장님: "회원들이 지금 가장 핫한 영상주제를 찾게") — 서버가 6시간마다 유튜브 조회수 높은 영상을 주제로 묶어 둔 것 */
  type TrendVid = { id: string; title: string; channel: string; views: number; publishedAt: string; thumb: string };
  type Trend = { topic: string; why: string; views: number; videos: TrendVid[] };
  const [trend, setTrend] = useState<{ topics: Trend[] | null; at?: string; error?: string; days: 7 | 30; form: "shorts" | "long"; open?: number } | null>(null);
  const loadTrend = async (days: 7 | 30, form: "shorts" | "long") => {
    if (!genre) return;
    setTrend({ topics: null, days, form });
    try {
      const r = await fetch(`/api/studio/trend-topics?genre=${genre}&days=${days}&form=${form}`).then((x) => x.json());
      setTrend({ topics: r.topics || [], at: r.at, error: r.error, days, form });
    } catch { setTrend({ topics: [], error: "불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.", days, form }); }
  };
  const autoTopic = useRef(false);
  const useTrend = (t: Trend) => { autoTopic.current = true; setTopic(t.topic); };
  useEffect(() => { if (autoTopic.current && topic) { autoTopic.current = false; void write(); } }, [topic]); // eslint-disable-line react-hooks/exhaustive-deps
  const [request, setRequest] = useState("");
  const [useChars, setUseChars] = useState(true);
  const [chars, setChars] = useState(500);
  const [script, setScript] = useState("");
  const hints = useRef<Record<string, Hint>>({});
  const sceneTitles = useRef<Record<string, string>>({}); // 첫 문장 → AI 가 지은 씬 이름
  const [writing, setWriting] = useState("");
  const [err, setErr] = useState("");
  const [textSaved, setTextSaved] = useState(""); // 텍스트로 내려받은 대본 파일
  // 만드는 중 멈추기 (2026-10-20 사장님) — open: 여기까지 만든 것으로 편집 화면 열기 · discard: 만들지 않고 닫기 (만들던 프로젝트는 휴지통)
  const stopRef = useRef<"" | "open" | "discard">("");
  const [stopping, setStopping] = useState<"" | "open" | "discard">("");
  const [vacs, setVacs] = useState<Vac[] | null>(null);
  const [vacId, setVacId] = useState("");
  const [vacInfo, setVacInfo] = useState<{ vacancy: unknown; photos: LibItem[]; shots?: LibItem[] } | null>(null);
  // 화면 캡쳐 (2026-10-20 사장님) — 기사·보도자료 화면 / 공실 검증·지도·로드뷰. 영상 만들 때 AI 가 문장에 맞춰 골라 넣는다
  const [caps, setCaps] = useState<LibItem[]>([]);
  const [capping, setCapping] = useState(false);
  const useCaps = true;
  // ③ 꾸미기
  const [ratio, setRatio0] = useState<Ratio>(() => webRatio("16:9" as Ratio));
  const setRatio = (r: Ratio) => setRatio0(webRatio(r)); // 웹은 9:16 만 (2026-12-23)
  const [projName, setProjName] = useState<string | null>(null); // null = 정하지 않음 (스타일 이름_날짜, 없으면 무제)
  const [folder, setFolder] = useState("");
  const [subOn, setSubOn] = useState(true);
  const [subPos, setSubPos] = useState<"bottom" | "middle-low" | "middle" | "middle-high" | "top">("bottom");
  // 자막 한 화면 최대 줄 수 — 가로 2줄, 세로(쇼츠) 1줄이 처음 값 (2026-10-19 사장님: 길게·짧게 대신 구체적으로)
  const [subLines, setSubLines] = useState<1 | 2 | 3>(2);
  // 영상 꾸미기 1~6 (자막 스타일 · 제목 · 채널명 · 화면전환 · 썸네일 · 엔딩) — 이 PC 에 기억 (2026-10-22 사장님 회의)
  const [deco, setDeco] = useState<Deco>(loadDeco);
  // 편집 요청 사항 · 저장해 둔 요청 (이 PC)
  const [editReq, setEditReq] = useState("");
  const [savedReqs, setSavedReqs] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("gsv-edit-reqs") || "[]"); } catch { return []; } });
  const keepReqs = (l: string[]) => { setSavedReqs(l); try { localStorage.setItem("gsv-edit-reqs", JSON.stringify(l)); } catch {} };
  const [agency, setAgency] = useState<Agency | null>(null);
  const [aiTitleBusy, setAiTitleBusy] = useState(false);
  useEffect(() => { getStudioAgency().then((r) => { if (r.success && r.data.name) setAgency(r.data as Agency); }).catch(() => {}); }, []);
  const newsNameNow = newsName ?? newsNameOf(agency?.name);
  const taglineNow = tagline ?? weekTagline();
  // 영상 꾸미기로 넘어오면 — 대본으로 제목을 저절로 (비어 있을 때 한 번, 2026-10-22 사장님). AI 가 안 되면 첫 문장을 줄여서
  const autoTitled = useRef("");
  useEffect(() => {
    if (step !== 2 || !script.trim() || deco.titleText.trim() || autoTitled.current === script) return;
    autoTitled.current = script;
    const two = Boolean(TITLE_STYLES.find((x) => x.id === deco.title)?.two);
    const first = (script.split(/(?<=[.!?。])\s+|\n+/).map((x) => x.trim()).find(Boolean) || "").replace(/[.!?。]+$/, "");
    const short = first.length > 24 ? first.slice(0, 24).replace(/\s+\S*$/, "") : first; // 말줄임 없이 낱말 끝에서
    setAiTitleBusy(true);
    void scriptTitle(two).catch(() => "").then((t) => {
      setDeco((d) => {
        if (d.titleText.trim()) return d; // 그사이 직접 썼으면 그대로
        if (t && two) { const [a2, b2] = t.split(/\n|\s*[/|]\s*/).map((x) => x.trim()).filter(Boolean); return { ...d, titleText: (a2 || short).slice(0, 20), title2: (b2 || "").slice(0, 24) }; }
        return { ...d, titleText: (t || short).slice(0, 30) };
      });
    }).finally(() => setAiTitleBusy(false));
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  // 2단 제목 스타일을 고르면 — 2단(아래 줄)이 비어 있을 때 대본으로 저절로 (2026-10-22 사장님). AI 가 안 되면 대본 문장에서
  const isTwo = Boolean(TITLE_STYLES.find((x) => x.id === deco.title)?.two);
  const auto2 = useRef("");
  useEffect(() => {
    if (step !== 2 || !isTwo || !script.trim() || (deco.title2 || "").trim() || auto2.current === `${deco.title}|${script}`) return;
    if (TITLE_STYLES.find((x) => x.id === deco.title)?.subnews) { auto2.current = `${deco.title}|${script}`; if (!deco.titleText.trim()) setDeco((d) => ({ ...d, titleText: "자막뉴스" })); return; } // 출처는 지어내지 않는다
    auto2.current = `${deco.title}|${script}`;
    const lines = script.split(/(?<=[.!?。])\s+|\n+/).map((x) => x.trim().replace(/[.!?。]+$/, "")).filter(Boolean);
    const cut = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
    setAiTitleBusy(true);
    void scriptTitle(true).catch(() => "").then((t) => {
      const [a2, b2] = (t || "").split(/\n|\s*[/|]\s*/).map((x) => x.trim()).filter(Boolean);
      setDeco((d) => {
        if ((d.title2 || "").trim()) return d; // 그사이 직접 썼으면 그대로
        const l1 = d.titleText.trim() || a2 || cut(lines[0] || "", 14);
        const l2 = b2 || (a2 && d.titleText.trim() ? a2 : "") || cut(lines[1] || lines[0] || "", 20);
        return { ...d, titleText: l1.slice(0, 20), title2: l2.slice(0, 24) };
      });
    }).finally(() => setAiTitleBusy(false));
  }, [step, deco.title]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 대본으로 영상 제목 — 회원 AI (이미지 편집 [AI 문구 바꾸기] 통로) */
  /** 대본 첫 문단 앞부분으로 제목 (AI 안 씀, 2026-10-28 사장님) — 한 줄은 첫 문장을 24자 안쪽 낱말 끝까지,
   *  2단은 첫 문장(14자 안쪽) / 둘째 문장(24자 안쪽). 숫자·가격도 대본 그대로 */
  const scriptTitle = async (two = false): Promise<string> => {
    const para = (script.split(/\n\s*\n/).map((x) => x.trim()).find(Boolean) || "");
    const sents = para.split(/(?<=[.!?。])\s+|\n+/).map((x) => x.trim().replace(/[.!?。]+$/, "")).filter(Boolean);
    const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") || t.slice(0, n) : t); // 말줄임 없이 낱말 끝에서
    if (two) return [cut(sents[0] || "", 14), cut(sents[1] || "", 24)].filter(Boolean).join("\n");
    return cut(sents[0] || "", 24);
  };
  const aiTitle = async (two = false): Promise<string> => {
    const pb = (window as unknown as { gongsilStudio?: { photo?: { aiText?: (o: { text: string; request: string; ai?: unknown }) => Promise<{ text: string }> } } }).gongsilStudio?.photo;
    if (!pb?.aiText || !script.trim()) return "";
    const r = await pb.aiText({ ai: aiUse, text: script.slice(0, 1500), request: two ? "이 대본으로 영상 왼쪽 위 2단 제목을 써 줘. 1단은 짧은 머리말(8자 안팎), 2단은 큰 제목(12자 안팎). 두 줄을 줄바꿈으로 나눠서만. 숫자·가격은 쓰지 말 것" : "이 대본으로 영상 화면 왼쪽 위에 들어갈 제목을 한국어 14자 안팎 한 줄로만. 숫자·가격은 쓰지 말 것" });
    if (two) return r.text.trim();
    return r.text.replace(/\s+/g, " ").replace(/^["'「]|["'」]$/g, "").trim().slice(0, 24);
  };
  const [voiceOn, setVoiceOn] = useState(true);
  const motionOn = true; // 사진 자동 움직임 — 늘 켬, 편집 화면에서 클립마다 바꾼다 (2026-10-20 사장님: 꾸미기에서 뺌)
  const aiDeco = false; // AI가 다 꾸미기 — 편집 화면 [AI 편집]에서 (2026-10-20 사장님)
  const [voiceId, setVoiceId] = useState(() => lastVoice()?.id || "Charon");
  const [emotion, setEmotion] = useState<string | undefined>(undefined); // 타입캐스트 말투 · 일레븐랩스 세부 설정 (x:…)
  const [voicePick, setVoicePick] = useState(false); // 목소리 고르기 창 (편집 화면과 같은 얼굴 카드 창)
  const [speed, setSpeed] = useState(1);
  const [voiceVol, setVoiceVol] = useState(1); // 목소리 크기 (2026-10-20 사장님)
  // 녹음 파일(WAV) 저장 폴더 — 문서\(앱 폴더)\08 AI생성물\AI보이스 (바꿨으면 그곳)
  const [audioDir, setAudioDir] = useState("");
  const [audioName, setAudioName] = useState<string | null>(null); // null = 프로젝트명 따라가기
  const [projDefDir, setProjDefDir] = useState(""); // 프로젝트 기본 저장 폴더
  useEffect(() => {
    b.project.folders?.().then((f) => setAudioDir(f.aiAudioDir || f.defaults.aiAudioDir || "")).catch(() => {});
    b.project.defaultDir?.().then(setProjDefDir).catch(() => {});
  }, [b]);
  // 영상 꾸미기 오른쪽 대본 — 일레븐랩스 v3 감정 태그를 글 쓰는 자리에 넣기
  const scriptRef = useRef<HTMLTextAreaElement>(null);
  const isV3 = voiceId.startsWith("el_") && Boolean(emotion?.startsWith("x:")) && elSetOf(emotion).m === "v3";
  const [smp, setSmp] = useState<"" | "busy" | "play">("");
  const [pv, setPv] = useState<"" | "busy" | "play">("");
  const listenRef = useRef<HTMLAudioElement | null>(null);
  const stopListen = () => { listenRef.current?.pause(); setSmp(""); setPv(""); };
  const playUrl = async (url: string, set: (v: "" | "play") => void) => {
    listenRef.current?.pause();
    const a = new Audio(url);
    listenRef.current = a;
    a.onended = () => set("");
    await a.play();
    set("play");
  };
  /** 성우 견본 — 각 회사가 주는 견본 녹음 (무료, 크레딧 안 씀). 제미나이는 우리 견본, 내 목소리는 등록 때 만든 견본 */
  const playSample = async () => {
    if (smp === "play") return stopListen();
    stopListen();
    setErr("");
    setSmp("busy");
    try {
      let url = "";
      if (voiceId.startsWith("el_")) url = (await b.eleven?.voices())?.find((x) => x.id === voiceId)?.preview || "";
      else if (voiceId.startsWith("tc_")) url = (await b.typecast?.voices())?.find((x) => x.id === voiceId)?.preview || "";
      else if (voiceId === "me") url = (await b.myVoice?.status())?.sampleUrl || "";
      else url = voicePhoto(voiceId).replace(/\.webp(\?.*)?$/, ".mp3");
      if (!url) throw new Error("이 성우는 견본 녹음이 없어요. [내 대본으로 미리 듣기]로 들어 보세요.");
      await playUrl(url, setSmp);
    } catch (e) {
      setErr(errText(e));
      setSmp("");
    }
  };
  /** 내 대본으로 — 처음 세 문장을 지금 성우·속도·세부 설정으로 (저장하지 않음) */
  const previewScript = async () => {
    if (pv === "play") return stopListen();
    if (!b.voiceSave) return;
    stopListen();
    setErr("");
    setPv("busy");
    try {
      const r = await b.voiceSave(scenes.flat().slice(0, 3), voiceId, { kind: "mp3", outFile: "", speed, emotion, preview: true });
      if (r.url) await playUrl(r.url, setPv);
      else setPv("");
    } catch (e) {
      setErr(errText(e));
      setPv("");
    }
  };
  useEffect(() => () => listenRef.current?.pause(), []);
  const putTag = (t: string) => {
    const ta = scriptRef.current;
    const at = ta ? ta.selectionStart : script.length;
    const ins = `[${t}] `;
    setScript(script.slice(0, at) + ins + script.slice(at));
    setTimeout(() => { if (ta) { ta.focus(); ta.selectionStart = ta.selectionEnd = at + ins.length; } }, 0);
  };
  const [musicOn, setMusicOn] = useState(true);
  const [mood, setMood] = useState<string>("잔잔한");
  // 곡 직접 고르기 (2026-10-20 사장님) — null = 분위기 첫 곡 자동 / lib = 공실뉴스 음악 / mine = 내 음악(PC)
  const [track, setTrack] = useState<{ kind: "lib" | "mine"; id: string; label: string } | null>(null);
  const [musicPick, setMusicPick] = useState(false);
  const [musicMode, setMusicMode] = useState<"all" | "scene">("all");
  const [sceneMusic, setSceneMusic] = useState<(SceneBgm | undefined)[]>([]); // undefined = 앞 씬과 같게 (씬 1 은 위 전체 설정)
  const [pickFor, setPickFor] = useState(-1); // 곡 직접 고르기 — -1 = 전체, 0~ = 그 씬

  // 화면 자료 — 영상·사진 첨부 · 무료 비디오 · 자동 음소거 · 채우기 · AI 이미지 (브루처럼, 2026-10-22 사장님). 아무것도 안 고르면 화면은 편집 화면에서
  // 공실 사진 · 무료 비디오는 처음부터 켜 둔다 (2026-10-31 사장님)
  const [usePhotos, setUsePhotos] = useState(true);
  const [useStock, setUseStock] = useState(true);
  // 공실뉴스 드론 — 이 공실 동네(동 → 구)의 드론 영상을 첫 화면부터 섞어 넣는다. 다른 동네 영상은 넣지 않는다. 처음부터 켬 (2026-10-31 사장님)
  const [useDrone, setUseDrone] = useState(true);
  const [useAi, setUseAi] = useState(false);
  const [autoMute, setAutoMute] = useState(true);
  // 내 영상에서 고르기 — 찍어 둔 영상·사진을 AI 가 문장에 맞춰 고른다 (회의 3-19). 첨부하면 [내 자료]에도 자동으로 담긴다
  const [foot, setFoot] = useState<LibItem[]>([]);
  const footOn = foot.length > 0;
  const visualLater = !footOn && !useStock && !useAi && !(src === "vacancy" && (usePhotos || useDrone)) && !paraMedia.some((m) => m?.length) && !paraReq.some((r) => r?.trim());
  const [footPick, setFootPick] = useState<LibItem[] | null>(null); // [내 자료에서 고르기] 창 — 목록
  const [footSel, setFootSel] = useState<string[]>([]); // 화면은 나중에 — 목소리(·자막·음악)만 먼저 만들고 편집 화면에서 클립마다 넣기 (2026-10-18 사장님)
  const [fill, setFillS] = useState<Fill>("cover"); // 채우기 켬 = 화면을 꽉 (잘라서) · 끔 = 다 보이게
  const [confirm, setConfirm] = useState(false);
  const [gen, setGen] = useState<{ title: string; detail?: string; frac?: number } | null>(null);
  // 만드는 동안 방금 넣은 그림 — 브루처럼 진행 창 가운데에 (2026-12-24 사장님 "영상 만들 때 이렇게 이미지가 뜸")
  const [genPic, setGenPic] = useState<{ url: string; video: boolean } | null>(null);

  const pickStyle = (s: VideoStyle | null) => {
    setStyle(s);
    if (s) {
      // 회원이 전에 고른 목소리가 있으면 그것을 (영상 종류의 기본 목소리로 덮어쓰지 않게)
      const lv = lastVoice();
      setVoiceId(lv?.id || s.voice);
      setSpeed(lv?.speed || s.speed);
      if (lv?.emotion) setEmotion(lv.emotion);
      setMood(s.music);
      setChars(s.chars);
      if (s.ratio) setRatio(s.ratio);
      if (s.subtitle) setSubLines(s.subtitle === "short" ? 1 : 2);
      if (s.id === "listing") setSrc("vacancy");
      // 1단계 스타일에 맞춰 공실 용도도 미리 (쇼츠 → 릴스·쇼츠, 동네·상권 → 단지·지역)
      setPurposeRaw(s.id === "shorts" ? "shorts" : s.id === "area" ? "area" : "listing");
    }
  };

  const loadVacs = () => {
    if (vacs) return;
    listMyStudioVacancies().then((r) => setVacs(r.success ? r.data.map((v) => ({ id: v.id, label: `[${v.trade_type || "-"}] ${v.building_name || v.property_type || "공실"} · ${v.address} · 사진 ${v.photoCount}장` })) : [])).catch(() => setVacs([]));
  };
  // 이 공실의 유튜브 대본 ([뉴스·SNS발행 › 유튜브 대본]에서 쓴 것, 이 PC) — 있으면 다시 쓰지 않고 가져온다 (2026-10-20 사장님)
  const [yt, setYt] = useState<{ title: string; narration: string[]; seconds: number } | null>(null);
  const ytBridge = () => (window as unknown as { gongsilStudio?: { youtube?: { get: (id: string) => Promise<{ title: string; narration: string[]; seconds: number } | null> } } }).gongsilStudio?.youtube;
  const takeYt = () => {
    if (!yt) return;
    const endMark = (t: string) => (/[.?!]["'」』)]*$/.test(t) ? t : t.replace(/[\s,~…·]+$/, "") + ".");
    pushHistory();
    hints.current = {};
    sceneTitles.current = {};
    setScript(yt.narration.map((x) => endMark(String(x).trim())).filter((x) => x.length > 1).join("\n\n"));
  };
  // 대본 수정 요청 — 지금 대본을 바탕으로 요청한 부분만 다시 쓰기 · 되돌리기 (2026-10-20 사장님)
  const [revReq, setRevReq] = useState("");
  const [purpose, setPurposeRaw] = useState<Purpose>("listing");
  const setPurpose = (id: Purpose) => {
    setPurposeRaw(id);
    const pp = PURPOSES.find((x) => x.id === id)!;
    if (pp.chars) { setChars(pp.chars); setUseChars(true); }
    if (pp.ratio) setRatio(pp.ratio);
  };
  const [aiSel, setAiSel, aiList] = useAiPick(); // 이번 대본을 쓸 AI (계정/API) — 비면 [AI 설정] 기본
  const aiUse = effectiveAi(aiSel, aiList); // 연결이 끊긴 걸 골라 뒀으면 기본으로
  const aiName = aiChoiceName(aiUse, aiList, writer);
  const [history, setHistory] = useState<string[]>([]);
  const pushHistory = () => { if (script.trim()) setHistory((h) => [...h.slice(-9), script]); };
  const undoScript = () => {
    setHistory((h) => {
      if (!h.length) return h;
      setScript(h[h.length - 1]);
      return h.slice(0, -1);
    });
  };
  // 유튜브 대본에서 넘어왔으면 — 매물 소개 · 그 공실 · 대본 칸에 그 대본 (오른쪽 칸에서 바로 고쳐 쓴다)
  useEffect(() => {
    if (!seed?.vacancyId) return;
    // 뉴스칼럼(홈 "내 기사" 포함)에서 넘어온 대본 — 공실이 아니라 뉴스 기사로 (2026-10-28)
    //  공실뉴스 기사면 그 기사(번호)를 불러오고, 남의 뉴스면 칼럼에 담긴 뉴스를 그대로
    if (/^col-/.test(seed.vacancyId)) {
      setSrc("news");
      if (seed.script.trim()) setScript(seed.script);
      columnBridge()?.get?.(seed.vacancyId).then((c) => {
        const n = c?.source?.news;
        const m = /\/news\/(\d+)(?:[/?#]|$)/.exec(String(n?.url || ""));
        if (n?.publisher === "공실뉴스" && m) void takeNews("article", m[1]);
        else if (n) { setNews(n); if (!topic.trim()) setTopic(n.title); }
      }).catch(() => {});
      return;
    }
    setSrc("vacancy");
    if (seed.script.trim()) setScript(seed.script);
    void chooseVac(seed.vacancyId);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // [링크로 만들기] — 뉴스 기사 칸에서 그 주소를 읽고(캡처 포함), 읽히면 바로 대본 쓰기 (2026-11-11 사장님)
  const linkWrite = useRef(false);
  useEffect(() => {
    const u = (link || "").trim();
    if (!u || seed?.vacancyId) return;
    setSrc("news");
    setNewsFrom(/gongsilnews\.com\/news\//i.test(u) ? "gongsil" : /\.(go|or)\.kr\//i.test(u) ? "press" : "naver");
    linkWrite.current = true;
    void takeNews("url", u).then(() => setTimeout(() => { if (!newsRef.current) linkWrite.current = false; }, 0)); // 못 읽었으면 나중에 고른 기사로 저절로 쓰지 않게
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 처음 열 때 내 공실 목록
  useEffect(() => {
    listMyStudioVacancies().then((r) => setVacs((cur) => cur ?? (r.success ? r.data.map((v) => ({ id: v.id, label: `[${v.trade_type || "-"}] ${v.building_name || v.property_type || "공실"} · ${v.address} · 사진 ${v.photoCount}장` })) : []))).catch(() => setVacs((cur) => cur ?? []));
  }, []);
  /* ── 뉴스 기사 — 공실뉴스 기사(목록·주소) / 네이버 뉴스(주소·보던 뉴스) ── */
  const [newsFrom, setNewsFrom] = useState<"gongsil" | "naver" | "press">("gongsil");
  /** 보도자료 사이트 — 앱이면 전용 크롬(거기서 [지금 보는 페이지 가져오기]), 아니면 브라우저 새 창 */
  const openSite = (url: string) => {
    const c = columnBridge();
    if (c?.openUrl) return void c.openUrl(url).catch((e) => setErr(errText(e)));
    const g = (window as unknown as { gongsilStudio?: { openInBrowser?: (u: string) => void } }).gongsilStudio;
    if (g?.openInBrowser) g.openInBrowser(url);
    else window.open(url, "_blank");
  };
  const [news, setNews] = useState<News | null>(null);
  const newsRef = useRef<News | null>(null);
  newsRef.current = news;
  const [arts, setArts] = useState<{ id: string; no: number | null; title: string; author: string; date: string }[] | null>(null);
  const [artQ, setArtQ] = useState("");
  const [newsUrl, setNewsUrl] = useState("");
  const [newsPurpose, setNewsPurposeRaw] = useState<NewsPurpose>("column");
  const setNewsPurpose = (id: NewsPurpose) => {
    setNewsPurposeRaw(id);
    const pp = NEWS_PURPOSES.find((x) => x.id === id)!;
    if (pp.chars) { setChars(pp.chars); setUseChars(true); }
    if (pp.ratio) setRatio(pp.ratio);
  };
  const loadArts = async (q = artQ) => {
    // 내가 쓴 기사만 (2026-11-03 사장님: 기사 고르기에 자기 기사만)
    const r = await listMyStudioArticles(q).catch((e) => ({ success: false as const, error: errText(e) }));
    if (!r.success) { setErr(r.error); setArts([]); return; }
    setArts(r.data);
  };
  const takeNews = async (how: "article" | "url" | "grab", key = "") => {
    setErr("");
    setWriting("기사를 읽는 중…");
    try {
      let n: News | null = null;
      if (how === "article" || (how === "url" && /gongsilnews\.com\/news\//i.test(key))) {
        const r = await getStudioArticle(key);
        if (!r.success) throw new Error(r.error);
        n = r.data;
      } else {
        const c = columnBridge();
        if (!c) throw new Error("네이버 뉴스 가져오기는 앱에서 돼요.");
        n = how === "grab" ? await c.grabNews() : await c.fetchNews(key);
        // 기관 이름이 주소(fsc.go.kr)로만 왔거나 제목이 "상세화면 - 보도자료 - …" 같은 메뉴 줄이면 다듬는다
        const nm = siteName(n.url);
        if (nm && (!n.publisher || /\.|보도자료|상세/.test(n.publisher))) n = { ...n, publisher: nm };
        if (/^(상세|보도자료)/.test(n.title) && n.body) n = { ...n, title: n.body.split("\n").map((x) => x.trim()).find((x) => x.length >= 8 && x.length <= 120) || n.title };
      }
      setNews(n);
      setNewsUrl("");
      if (n && !topic.trim()) setTopic(n.title);
      // 화면 캡쳐 — 남의 언론사 기사(네이버)는 제목 부분 1장 + 출처, 공실뉴스 기사·보도자료는 제목부터 몇 장
      setCaps([]);
      // 유튜브는 남의 영상 화면이라 캡쳐하지 않는다 (2026-12-17) — 화면은 내 사진·오픈자료로
      if (n?.url && b.capturePage && !/youtube\.com|youtu\.be/i.test(n.url)) {
        const from = how === "article" || /gongsilnews\.com/i.test(n.url) ? "gongsil" : newsFrom;
        setCapping(true);
        b.capturePage(n.url, {
          // 네이버 뉴스도 제목부터 본문까지 3~5장 (2026-11-03 사장님 — 예전엔 제목 1장). 기사가 짧으면 끝에서 멈춘다
          mode: "full",
          ...(from === "naver" ? { max: 5, withTitle: true } : {}),
          title: n.title,
          credit: from === "gongsil" ? "" : `출처: ${n.publisher || (from === "press" ? "보도자료" : "원문 기사")}`,
        }).then(setCaps).catch(() => setCaps([])).finally(() => setCapping(false));
      }
    } catch (e) {
      setErr(errText(e));
    }
    setWriting("");
  };
  // 번호로 찾기 — 공실번호(숫자) · 경매·공매 관리번호(2026-18154-001) — 내 공실이 아니어도 공실열람에 공개 중이면 (2026-10-20 사장님)
  const [vacNo, setVacNo] = useState("");
  const findByNo = async () => {
    setErr("");
    const r = await findStudioVacancyByNo(vacNo).catch((e) => ({ success: false as const, error: errText(e) }));
    if (!r.success) return setErr(r.error);
    const v = r.data as { id: string; vacancy_no: number; building_name: string | null; trade_type: string | null; property_type: string | null; sido: string | null; sigungu: string | null; dong: string | null };
    const label = `[${v.trade_type || "-"}] ${v.building_name || v.property_type || "공실"} · ${[v.sido, v.sigungu, v.dong].filter(Boolean).join(" ")} · ${v.vacancy_no}번`;
    setVacs((list) => [{ id: v.id, label }, ...(list || []).filter((x) => x.id !== v.id)]);
    setVacNo("");
    void chooseVac(v.id);
  };
  /** 공실열람에서 이 공실을 새 창으로 */
  const openGongsil = () => {
    // 늘 실제 공실뉴스 주소로, 바깥 브라우저 새 창에 (앱 안 팝업이 안 뜨는 경우가 있어서) — 공실을 안 골랐으면 공실열람 첫 화면
    const url = `https://www.gongsilnews.com/gongsil${vacId ? `?id=${encodeURIComponent(vacId)}` : ""}`;
    const g = (window as unknown as { gongsilStudio?: { openInBrowser?: (u: string) => void } }).gongsilStudio;
    if (g?.openInBrowser) g.openInBrowser(url);
    else window.open(url, "_blank");
  };
  const chooseVac = async (id: string) => {
    setVacId(id);
    setVacInfo(null);
    setYt(null);
    if (!id) return;
    ytBridge()?.get(id).then((r) => setYt(r && r.narration?.length ? r : null)).catch(() => setYt(null));
    setWriting("공실 정보와 사진을 받는 중…");
    try {
      setVacInfo(await b.vacancy(id));
    } catch (e) {
      setErr(errText(e));
    }
    setWriting("");
  };

  // [자유 주제] 칸에 링크를 붙여 넣으면 — 그 주소를 읽고 대본까지 저절로 (2026-12-17 사장님: "링크를 넣으면 자동으로 만들어지게")
  const goLink = (u: string) => {
    setSrc("news");
    setNewsFrom(/gongsilnews\.com\/news\//i.test(u) ? "gongsil" : /\.(go|or)\.kr\//i.test(u) ? "press" : "naver");
    setNewsUrl(u);
    linkWrite.current = true;
    void takeNews("url", u).then(() => setTimeout(() => { if (!newsRef.current) linkWrite.current = false; }, 0));
  };
  // [링크로 만들기] — 기사가 읽히면 바로 대본 쓰기
  useEffect(() => {
    if (!news || !linkWrite.current) return;
    linkWrite.current = false;
    void write();
  }, [news]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 고른 부분만 다시 쓰기 — 나머지 대본은 그대로 (2026-10-23 사장님) */
  const rewriteSel = async (a: number, z: number, req: string) => {
    const part = script.slice(a, z);
    if (!part.trim() || !req.trim()) return;
    setErr("");
    setWriting(`${aiName}가 고른 부분을 고치는 중…`);
    const off = b.onProgress((t) => setWriting(t));
    try {
      const r = fixLines(await b.ai.script({ topic: "대본 일부 고쳐 쓰기", style: "", request: `[수정 요청] ${req.trim()}\n위 [참고 글]은 대본의 한 부분이에요. 이 부분만 요청대로 다시 써 주세요. 빈 줄로 나뉜 문단 수는 되도록 그대로, 앞뒤 대본과 이어지게. 없는 사실(숫자·날짜·이름)은 지어내지 마세요.\n${NAME_RULE}`, chars: 0, source: part, ai: aiUse }));
      const text = r.scenes.map((sc) => sc.lines.map((l) => { hints.current[l.text] = { desc: l.desc, keywords: l.keywords, kind: l.kind }; return l.text; }).join("\n")).join("\n\n");
      if (!text.trim()) throw new Error("AI 답이 비었어요. 다시 해 주세요.");
      pushHistory();
      const lead = part.match(/^\s*/)?.[0] || "", tail = part.match(/\s*$/)?.[0] || "";
      setScript(script.slice(0, a) + lead + text + tail + script.slice(z));
    } catch (e) {
      setErr(errText(e));
    } finally {
      off();
      setWriting("");
    }
  };
  const write = async (revise?: string, fromYt?: boolean) => {
    setErr("");
    // 누르는 순간 덮개 — 준비가 길어도(캡쳐 등) 무엇을 하는지 보이게. [중지]·Esc 를 누르면 여기서 멈춘다
    const busy = busyBridge();
    const step = async (t: string) => { setWriting(t); const r = await busy?.text(t).catch(() => null); if (r?.stopped) throw new Error("중지했어요"); };
    await busy?.hold(revise ? `${aiName}에게 고칠 내용을 보내는 중…` : src === "episodes" ? "공실뉴스 대본을 준비하는 중…" : `${aiName}에게 보낼 자료를 준비하는 중…`).catch(() => null);
    setWriting(revise ? `${aiName}가 요청대로 고치는 중… (1~2분)` : `${aiName}가 대본을 쓰는 중… (1~2분)`);
    const off = b.onProgress((t) => setWriting(t));
    try {
      const pp = src === "vacancy" ? PURPOSES.find((x) => x.id === purpose) : src === "news" ? NEWS_PURPOSES.find((x) => x.id === newsPurpose) : undefined;
      const fromNews = !revise && src === "news" && news;
      const rq = revise
        ? `[수정 요청] ${revise}\n위 [참고 글]은 지금 대본이에요. 요청한 부분만 고치고 나머지 문장은 되도록 그대로 두세요.${request.trim() ? `\n(처음 요청: ${request.trim()})` : ""}`
        : fromNews
          ? `위 [참고 글]은 ${news.publisher || (newsFrom === "press" ? "정부·기관" : "뉴스")} ${newsFrom === "press" ? "보도자료" : "기사"}「${news.title}」${news.publishedAt ? ` (${news.publishedAt})` : ""}예요. 기사 문장을 그대로 옮기지 말고, 사실(숫자·날짜·지역·이름)만 살려 영상 대본으로 새로 써 주세요. 기사에 없는 사실은 지어내지 마세요. 마지막 문장은 "출처는 ${news.publisher || "원문 기사"}입니다." 처럼 출처를 밝혀 주세요.${request.trim() ? `\n${request.trim()}` : ""}`
        : fromYt
          ? `위 [참고 글]은 이 공실의 유튜브 대본이에요. 사실(가격·면적·위치)은 그대로 두고, 아래 용도에 맞게 길이와 구성을 바꿔 다시 써 주세요.${request.trim() ? `\n${request.trim()}` : ""}`
          : request;
      // 공실로 쓰기는 고른 용도가 스타일보다 우선 (기타는 스타일·요청 그대로)
      const gn = !revise && src === "topic" ? GENRES.find((x) => x.id === genre) : undefined;
      const st = gn ? `${gn.name} — ${gn.style}` : pp && pp.prompt ? `${pp.name} — ${pp.prompt}` : style ? `${style.name} — ${style.prompt}` : "";
      // 에피소드 자료 — 매물은 등록된 공실 정보, 기사는 공실뉴스 기사 본문 (적힌 것만 쓰게)
      const epList = !revise && src === "episodes" ? episodes.filter(epReady) : [];
      const epMat: string[] = [];
      const mktDongs: string[] = []; // 단지 이름 띄어 쓰기에 쓸 동 이름
      const eps: string[] = [];
      for (const [i, e] of epList.entries()) {
        const extra = e.text.trim();
        if (e.kind === "vacancy") {
          await step(`에피소드 ${i + 1} · 매물 정보와 사진을 받는 중…`);
          const v = await b.vacancy(e.ref);
          if (!e.media?.length && v.photos?.length) { const ph = v.photos; setEpisodes((l) => l.map((x) => (x === e ? { ...x, media: ph } : x))); e.media = ph; }
          const label = (vacs || []).find((x) => x.id === e.ref)?.label || "매물";
          eps.push(`매물 소개 — ${label}${extra ? ` (덧붙일 말: ${extra})` : ""}`);
          epMat.push(`[에피소드 ${i + 1} 매물 자료]\n${JSON.stringify(v.vacancy).slice(0, 3000)}`);
        } else if (e.kind === "article") {
          await step(`에피소드 ${i + 1} · 공실뉴스 기사를 읽는 중…`);
          const r = await getStudioArticle(e.ref);
          if (!r.success) throw new Error(r.error);
          if (b.capturePage && r.data.url && e.capRef !== e.ref) {
            await step(`에피소드 ${i + 1} · 기사 화면을 캡쳐하는 중…`);
            const caps2 = await b.capturePage(r.data.url, { mode: "full", title: r.data.title, credit: "" }).catch(() => [] as LibItem[]);
            e.media = [...(e.media || []), ...caps2]; e.capRef = e.ref; const m2 = e.media;
            setEpisodes((l) => l.map((x) => (x.ref === e.ref && x.kind === "article" ? { ...x, media: m2, capRef: e.ref } : x)));
          }
          eps.push(`공실뉴스 기사 요약 — 「${r.data.title}」${extra ? ` (덧붙일 말: ${extra})` : ""}`);
          epMat.push(`[에피소드 ${i + 1} 기사 자료] ${r.data.title}\n${String(r.data.body || "").slice(0, 3000)}`);
        } else if (e.kind === "url") {
          await step(`에피소드 ${i + 1} · 뉴스 기사를 읽는 중…`);
          const c = columnBridge();
          if (!c) throw new Error("뉴스 주소 가져오기는 앱에서 돼요.");
          const n = await c.fetchNews(e.ref.trim());
          const pub = n.publisher || siteName(n.url) || "원문 기사";
          if (b.capturePage && n.url && e.capRef !== e.ref && !/youtube\.com|youtu\.be/i.test(n.url)) {
            await step(`에피소드 ${i + 1} · 뉴스 화면을 캡쳐하는 중…`);
            const caps2 = await b.capturePage(n.url, { mode: "head", title: n.title, credit: `출처: ${pub}` }).catch(() => [] as LibItem[]);
            e.media = [...(e.media || []), ...caps2]; e.capRef = e.ref; const m2 = e.media;
            setEpisodes((l) => l.map((x) => (x.ref === e.ref && x.kind === "url" ? { ...x, media: m2, capRef: e.ref } : x)));
          }
          eps.push(`뉴스 요약 — 「${n.title}」 (출처: ${pub}, 마지막에 출처를 밝혀요)${extra ? ` (덧붙일 말: ${extra})` : ""}`);
          epMat.push(`[에피소드 ${i + 1} 뉴스 자료] ${n.title} · ${pub}\n${String(n.body || "").slice(0, 3000)}`);
        } else if (e.kind === "market") {
          await step(`에피소드 ${i + 1} · 국토부 실거래가를 불러오는 중…`);
          const d = e.mkt && e.mkt.target ? e.mkt : await fetchMarket(e.ref, e.pick || 0);
          const nm = d.complexName || d.target.name;
          if (d.target.dong) mktDongs.push(d.target.dong);
          eps.push(`단지 시세 — ${nm} 실거래가 (국토교통부 실거래가 신고 기준)${extra ? ` (덧붙일 말: ${extra})` : ""}`);
          epMat.push(`[에피소드 ${i + 1} 단지 시세 자료 — 국토교통부 실거래가 공개 자료 정리]\n${marketText(d)}`);
        } else eps.push(extra);
      }
      if (epList.length) { await step(`${aiName}가 대본을 쓰는 중… (1~2분)`); epUsed.current = epList; }
      const epChars = src === "episodes" && charMode === "each" ? epList.reduce((n, e) => n + (e.chars || 200), 0) + 250 : 0;
      // [단지/시세] — 시세 자료를 불러와 참고 글로 (숫자는 서버가 계산한 것만)
      let mktSrc = "";
      if (!revise && src === "market") {
        await step("국토부 실거래가를 불러오는 중…");
        const d = mkt.d && mkt.d.target ? mkt.d : await fetchMarket(mktQ, mkt.pick || 0);
        if (d.target.dong) mktDongs.push(d.target.dong);
        mktSrc = `[단지 시세 자료 — 국토교통부 실거래가 공개 자료 정리]\n${marketText(d)}`;
      }
      const source = revise ? script : mktSrc || (epMat.length ? epMat.join("\n\n") : fromNews ? `${news.title}\n\n${news.body}` : fromYt && yt ? yt.narration.join("\n\n") : undefined);
      const epReq = !revise && src === "episodes"
        ? [
          `「${newsNameNow}」 소식을 전하는 짧은 뉴스 영상 대본이에요. 아래 순서대로 씬을 나눠 주세요 (씬 하나 = 단락 하나).`,
          `1) 인사말 — 씬 이름 "인사말". 2~3문장. 인사 뒤 "${taglineNow}입니다." 로 이 뉴스를 소개하고 들어가요 (이 소개 문장은 그대로).${introReq.trim() ? ` (인사말 요청: ${introReq.trim()})` : ""}`,
          ...eps.map((e, i) => `${i + 2}) 에피소드 ${i + 1} — 씬 이름 "에피소드 ${i + 1} · (짧은 소제목)". ${charMode === "each" && useChars ? `약 ${epList[i]?.chars || 200}자` : "4~6문장"}의 짧은 단락. 주제: ${e}`),
          `${eps.length + 2}) 맺음말 — 씬 이름 "맺음말". 2~3문장. 위 에피소드를 한 줄씩 묶어 돌아보고 마무리 인사.${outroReq.trim() ? ` (맺음말 요청: ${outroReq.trim()})` : ""}`,
          epMat.length ? "매물·기사·뉴스 에피소드는 위 [참고 글]의 그 에피소드 자료에 있는 사실만 써요. 기사 문장을 그대로 옮기지 말고 새로 쓰고, 매물 가격·면적은 자료 값 그대로." : "",
          epList.some((e) => e.kind === "market") ? "단지 시세 에피소드는 그 시세 자료의 숫자(금액·평·층·건수·날짜)만 그대로 쓰고 새로 계산하지 마세요. \"국토교통부 실거래가 신고 기준\"이라고 한 번 밝히고, 최근 거래는 신고가 더 늘 수 있다고 짧게 덧붙여요. 면적은 평으로만 말하고(㎡ 쓰지 않기), 한 문장에 숫자는 두 개까지. 가격 전망·매수 권유·중개업소 인용은 쓰지 마세요." : "",
          "주제에 적힌 사실(숫자·날짜·장소·이름)만 쓰고, 적히지 않은 숫자·날짜·이름은 지어내지 마세요. 뉴스를 전하듯 또박또박, 한 문장은 짧게.",
          request.trim() ? `추가 요청: ${request.trim()}` : "",
        ].filter(Boolean).join("\n")
        : "";
      const mktRule = src === "market" && !revise ? "위 [참고 글]의 단지 시세 자료에 있는 숫자(금액·평·층·건수·날짜)만 그대로 쓰고 새로 계산하지 마세요. \"국토교통부 실거래가 신고 기준\"이라고 한 번 밝히고, 최근 거래는 신고가 더 늘 수 있다고 짧게 덧붙여요. 면적은 평으로만 말하고(㎡ 쓰지 않기), 한 문장에 숫자는 두 개까지. 가격 전망·매수 권유·중개업소 인용은 쓰지 마세요." : "";
      // 매물 소개·단지/시세·공실뉴스(정기 뉴스)는 회원이 자기 채널에 올리는 영상 — 마지막은 그 부동산 (2026-11-03 사장님: "왜 공실뉴스가 나오나")
      const office = (agency?.name || "").trim();
      const ownLine = !revise && (src === "vacancy" || src === "market" || src === "episodes")
        ? `[마무리 — 꼭 지키세요] 이 영상은 부동산 회원이 자기 채널에 올리는 영상입니다. "공실뉴스"라는 말은 대본 어디에도 쓰지 마세요 (앞 지시에 공실뉴스가 있어도 쓰지 않습니다). ${office ? `마지막 문장은 "${office}"(이 영상을 올리는 부동산) 이름으로 짧게 마무리하세요 — 예: "${office}였습니다." 또는 "더 궁금하신 점은 ${office}에서 알려 드립니다." 앞 지시에 사무소 이름을 쓰지 말라는 말이 있어도 이 마지막 한 문장에는 씁니다. 전화번호는 쓰지 마세요.` : "마지막 문장은 이 영상을 올리는 부동산을 주어로 짧게 마무리하세요. 이름은 지어내지 마세요."}`
        : "";
      const tn = TONES.find((t) => t.id === tone), hk = HOOKS.find((h) => h.id === hook);
      const toneLine = [tn ? `[문체] ${tn.name} — ${tn.prompt}` : "", hk ? `[첫 3초] ${hk.name} — ${hk.prompt}` : ""].filter(Boolean).join("\n");
      const r = fixLines(await b.ai.script({ topic: src === "news" && news ? news.title : src === "market" && !revise ? `${mkt.d?.complexName || mkt.d?.target.name || mktQ} 실거래 시세` : src === "episodes" && !revise ? `${newsNameNow} — ${eps.join(" / ")}` : topic, style: src === "episodes" && !revise ? "뉴스 영상 — 서론 · 에피소드 · 맺음말, 짧은 단락으로 소식을 전하는 정기 뉴스" : src === "market" && !revise ? "단지 시세 소개 영상 — 첫 문장에 단지와 가장 눈에 띄는 숫자, 평형별 최근 거래·전세, 흐름 한 줄로 정리" : st, request: `${[epReq || rq, gn ? `[${gn.name} — 꼭 지키세요] ${gn.rules}` : "", mktRule, toneLine, ownLine].filter(Boolean).join("\n")}\n${NAME_RULE}`, chars: useChars ? epChars || chars : 0, vacancy: src === "vacancy" ? vacInfo?.vacancy : null, ...(source ? { source } : {}), ai: aiUse }), mktDongs);
      pushHistory();
      hints.current = {};
      sceneTitles.current = {};
      const text = r.scenes.map((s) => s.lines.map((l, li) => {
        if (li === 0 && s.title) sceneTitles.current[l.text] = s.title; // 씬 이름 — 그 씬 첫 문장으로 찾는다 (회의 3-22)
        hints.current[l.text] = { desc: l.desc, keywords: l.keywords, kind: l.kind };
        return l.text;
      }).join("\n")).join("\n\n");
      setScript(text);
      if (epUsed.current.length && src === "episodes" && !revise) setParaMedia([[], ...epUsed.current.map((e) => e.media || [])]);
    } catch (e) {
      setErr(errText(e));
    } finally {
      off();
      setWriting("");
      void busy?.release().catch(() => null);
    }
  };

  // 기본 이름 "20261021 제목" — 매물 이름 / 기사 제목 / 주제, 없으면 무제 (2026-10-20 사장님)
  const vacTitle = (vacInfo?.vacancy as { title?: string } | undefined)?.title || (vacs || []).find((v) => v.id === vacId)?.label.replace(/^\[[^\]]*\]\s*/, "").split(" · ")[0] || "";
  const defaultName = datedName(src === "vacancy" ? vacTitle : src === "news" ? news?.title : src === "episodes" ? newsNameNow : topic);

  /* ── 작성 중 초안 (.gss) — 쓰기 시작하면 만들고 4초마다 바뀐 게 있으면 저장 (2026-10-23 사장님: 자꾸 꺼져서 다시 함) ── */
  const draftRef = useRef<Project | null>(resume || null);
  const draftHold = useRef(false); // 만드는 중엔 저장 안 함
  const lastSaved = useRef("");
  const savingDraft = useRef(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null); // 화면 아래 "저장됨 · 오후 9:44" (2026-10-31 사장님: 저장되는지 보이게)
  // 이어서 연 초안 — 되살린 내용이 화면에 들어가기 전에는 저장하지 않는다 (2026-10-23: 열자마자 빈 화면이 먼저 저장돼 대본이 지워졌다)
  const hydrated = useRef(!(resume as unknown as { draft?: unknown } | undefined)?.draft);
  // 저장할 것 — [값, 되살리기]
  const keep: Record<string, [unknown, (v: never) => void]> = {
    step: [step, setStep], style: [style, setStyle], src: [src, setSrc], newsName: [newsName, setNewsName], episodes: [episodes, setEpisodes], introReq: [introReq, setIntroReq],
    tagline: [tagline, setTagline], outroReq: [outroReq, setOutroReq], charMode: [charMode, setCharMode], paraMedia: [paraMedia, setParaMedia], paraReq: [paraReq, setParaReq],
    topic: [topic, setTopic], request: [request, setRequest], useChars: [useChars, setUseChars], chars: [chars, setChars], script: [script, setScript], vacId: [vacId, setVacId],
    vacInfo: [vacInfo, setVacInfo], caps: [caps, setCaps], ratio: [ratio, setRatio], projName: [projName, setProjName], subOn: [subOn, setSubOn], subPos: [subPos, setSubPos],
    subLines: [subLines, setSubLines], deco: [deco, setDeco], editReq: [editReq, setEditReq], voiceOn: [voiceOn, setVoiceOn], voiceId: [voiceId, setVoiceId], emotion: [emotion, setEmotion],
    speed: [speed, setSpeed], voiceVol: [voiceVol, setVoiceVol], musicOn: [musicOn, setMusicOn], mood: [mood, setMood], track: [track, setTrack], musicMode: [musicMode, setMusicMode],
    sceneMusic: [sceneMusic, setSceneMusic], usePhotos: [usePhotos, setUsePhotos], useStock: [useStock, setUseStock], useDrone: [useDrone, setUseDrone], useAi: [useAi, setUseAi], autoMute: [autoMute, setAutoMute],
    foot: [foot, setFoot], fill: [fill, setFillS], aiFlow: [aiFlow, setAiFlow], aiStyle: [aiStyle, setAiStyle], aiLen: [aiLen, setAiLen], aiClips: [aiClips, setAiClips], purpose: [purpose, setPurposeRaw], newsFrom: [newsFrom, setNewsFrom], news: [news, setNews], newsPurpose: [newsPurpose, setNewsPurposeRaw], yt: [yt, setYt], mktQ: [mktQ, setMktQ], mkt: [mkt, setMkt], mktCaps: [mktCaps, setMktCaps], tone: [tone, setTone], hook: [hook, setHook],
  };
  const snapRef = useRef("");
  snapRef.current = JSON.stringify({ v: 1, ...Object.fromEntries(Object.entries(keep).map(([k, [v]]) => [k, v])), hints: hints.current, sceneTitles: sceneTitles.current, epUsed: epUsed.current });
  // 이어서 열었으면 되살리기 (처음 한 번)
  useEffect(() => {
    const d = (resume as unknown as { draft?: Record<string, unknown> } | undefined)?.draft;
    if (!d) return;
    for (const [k, [, set]] of Object.entries(keep)) if (k in d && d[k] !== undefined) (set as (v: unknown) => void)(d[k]);
    if (d.hints) hints.current = d.hints as typeof hints.current;
    if (d.sceneTitles) sceneTitles.current = d.sceneTitles as typeof sceneTitles.current;
    if (d.epUsed) epUsed.current = d.epUsed as Ep[];
    lastSaved.current = JSON.stringify(d);
    const t = setTimeout(() => { hydrated.current = true; }, 800);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const nameRef = useRef(defaultName);
  nameRef.current = (projName ?? defaultName).trim() || defaultName;
  const ratioRef = useRef(ratio);
  ratioRef.current = ratio;
  const saveDraft = useCallback(async () => {
    if (savingDraft.current || draftHold.current || !hydrated.current) return;
    const snap = snapRef.current;
    if (snap === lastSaved.current) return;
    const d = JSON.parse(snap) as { script?: string };
    const prevScript = String(((draftRef.current as unknown as { draft?: { script?: string } } | null)?.draft || {}).script || "");
    if (prevScript.trim() && !String(d.script || "").trim() && !lastSaved.current) return;
    if (!draftRef.current && !String(d.script || "").trim()) return; // 글이 생기기 전엔 만들지 않는다
    savingDraft.current = true;
    try {
      if (!draftRef.current) draftRef.current = await b.project.create({ method: "text", ratio: ratioRef.current, name: nameRef.current });
      const p = draftRef.current;
      (p as unknown as { draft: unknown }).draft = JSON.parse(snap);
      p.ratio = ratioRef.current;
      if (b.project.flush) await b.project.flush(p); else await b.project.save(p);
      lastSaved.current = snap;
      setSavedAt(new Date());
    } catch {} finally { savingDraft.current = false; }
  }, [b]);
  useEffect(() => {
    const t = setInterval(() => void saveDraft(), 4000);
    return () => { clearInterval(t); void saveDraft(); }; // 나갈 때 마지막으로 한 번
  }, [saveDraft]);
  /** [저장] — 4초를 기다리지 않고 바로. 바뀐 게 없어도 저장된 것을 알 수 있게 시간을 새로 */
  const saveNow = async () => {
    if (!draftRef.current && !script.trim()) { setErr("대본이 생기면 저장할 수 있어요."); return; }
    for (let i = 0; i < 20 && savingDraft.current; i++) await new Promise((r) => setTimeout(r, 150));
    await saveDraft();
    if (draftRef.current) setSavedAt(new Date());
  };
  const scenes = useMemo(() => splitScript(script), [script]);
  const lineCount = scenes.reduce((a, s) => a + s.length, 0);
  const seconds = useMemo(() => scenes.flat().reduce((a, t) => a + estimateSeconds(t, speed) + 0.12, 0), [scenes, speed]);
  const photoCount = src === "vacancy" && usePhotos && !visualLater ? vacInfo?.photos.length || 0 : 0;

  /* ── 자동 만들기 ── */
  const build = async () => {
    setConfirm(false);
    setErr("");
    stopRef.current = "";
    setStopping("");
    const STOP = "__gsv_stop__";
    /** 멈춤 확인 — 버리기면 바로 그만, 열기면 true (남은 일은 건너뛴다) */
    const halt = () => {
      if (stopRef.current === "discard") throw new Error(STOP);
      return stopRef.current === "open";
    };
    let made: Project | null = null;
    const vLater = visualLater || aiFlow; // AI 이미지·영상 — 화면 자료는 다음 단계에서
    const off = b.onProgress((t, f) => setGen((g) => ({ title: g?.title || "만드는 중…", detail: t, frac: typeof f === "number" ? f : g?.frac })));
    try {
      setGenPic(null);
      setGen({ title: "프로젝트를 만드는 중…", frac: 0.02 });
      // 작성 중 초안(.gss)이 있으면 그 파일을 그대로 쓴다 (파일이 두 개 생기지 않게). 이름을 바꿨으면 먼저 이름부터
      let p: Project;
      const want = (projName ?? defaultName).trim();
      const dp = draftRef.current;
      if (dp) {
        draftHold.current = true;
        p = dp;
        if (want && p.name !== want && p.file && b.project.rename) {
          try {
            await b.project.flush?.(p);
            await b.project.rename(p.file, want);
            const nf = p.file.replace(/[^\\/]+\.gss$/i, `${want}.gss`);
            const r = await b.project.open(nf, "work");
            if (r && "scenes" in r) p = r as Project;
          } catch {}
        }
        p.ratio = ratio;
        p.method = "text";
        delete (p as unknown as { draft?: unknown }).draft;
        // 중간 저장본을 이어 쓸 때도 공실·칼럼을 붙인다 — 안 붙이면 [SNS에 올리기]가 어느 공실인지 몰라 링크가 빠진다 (2026-10-29 사장님)
        const link = src === "vacancy" ? vacId : src === "news" && seed && /^col-/.test(seed.vacancyId) ? seed.vacancyId : "";
        if (link) p.vacancyId = link;
      } else {
        // 공실이면 공실 id · 뉴스칼럼(홈 "내 기사")에서 넘어온 영상이면 그 칼럼 번호 (게시한 주소를 기사 홍보현황에, 2026-10-28)
        const link = src === "vacancy" ? vacId : src === "news" && seed && /^col-/.test(seed.vacancyId) ? seed.vacancyId : "";
        p = await b.project.create({ method: "text", ratio, vacancyId: link, name: want, folder: folder || undefined });
        made = p;
      }
      // 영상 종류 · 이 영상 자료 — 편집 화면 [AI 편집]이 처음부터 알고 쓴다 (2026-10-20 사장님)
      p.kind = src === "episodes" || src === "market" ? "topic" : src;
      p.materials = src === "vacancy" ? [...(vacInfo?.photos || []), ...(vacInfo?.shots || [])] : src === "news" ? caps : src === "market" ? mktCaps : [];
      p.settings.fill = fill;
      const nsub = newsSubOf(deco.sub); // 뉴스 자막 바 — 왼쪽 정렬
      p.settings.subtitle = { ...p.settings.subtitle, ...(subLookOf(deco.sub) || {}), ...(nsub ? { align: "left" as const, bgPad: 1.3 } : {}), on: subOn, position: subPos, length: subLines === 1 ? "short" : "long", maxLines: subLines };
      p.settings.voice = { id: voiceId, speed, volume: voiceVol, ...(emotion ? { emotion } : {}) } as Project["settings"]["voice"];
      p.settings.motion = motionOn ? "auto" : "none";
      if (aiDeco && !aiFlow) p.settings.aiAuto = true;
      // 편집 요청 사항 — 있으면 편집 화면에서 AI 자동 편집이 이 요청으로 한 번 (2026-10-22 사장님)
      if (editReq.trim() && !aiFlow) { p.settings.aiAuto = true; p.settings.aiAutoReq = { request: editReq.trim().slice(0, 600), keepTrans: deco.trans.length > 0 }; }
      // 클립
      // 씬 — AI 가 지은 이름을 붙이고, 클립 하나짜리 씬이 이어지면 묶는다 (회의 3-22)
      const paraOf = new Map<string, number>(); // 클립 → 문단 번호 (씬을 묶기 전)
      if (aiFlow) {
        // AI 이미지·영상 — 고른 길이로 나누고 (문단은 넘지 않음), AI 한 번으로 클립마다 이미지·동영상 프롬프트 (2026-10-31 사장님)
        const groups = aiGroups(aiLen);
        const auto = aiStyle === "auto";
        let ready = aiClipsOk(aiClips) ? aiClips : null;
        if (!ready) {
          setGen({ title: `${aiName}가 클립 ${aiTexts().length}개의 이미지·동영상 프롬프트를 쓰는 중…`, detail: "AI 한 번 — 1~2분 걸려요", frac: 0.05 });
          ready = await aiPrompt();
        }
        const sid = ready.sid;
        const res = { clips: ready.clips };
        p.aiStyle = sid;
        // 편집 화면 창의 스타일도 고른 것으로 (자동이면 AI 가 고른 스타일)
        try { const k = "gsv:aiEditPrefs"; const o = JSON.parse(localStorage.getItem(k) || "{}"); o.aiStyle = auto ? "auto" : sid; localStorage.setItem(k, JSON.stringify(o)); } catch {}
        let n = 0;
        p.scenes = groups.map((cl, si) => ({
          id: uid(), title: sceneTitles.current[scenes[si]?.[0] || ""] || undefined,
          clips: cl.map((ls) => {
            const t = ls.join(" ");
            const o = res.clips[n++] || { image: "", motion: "" };
            const c = { id: uid(), type: "voice", text: t, words: t.split(/\s+/).map((w) => ({ w, s: 0, e: 0 })), voice: null, visual: null,
              aiPic: { prompt: o.image || "", by: sid, ...(o.motion ? { motion: o.motion, motionId: "ai" } : {}) } } as Clip;
            paraOf.set(c.id, si);
            return c;
          }),
        }));
        // 초안 꾸미기에서 넣은 그림·동영상 — 그 클립 화면으로
        const flatC = p.scenes.flatMap((x) => x.clips);
        for (const [k, c] of flatC.entries()) {
          const m = ready.clips[k]?.media;
          if (!m) continue;
          try { const a = await b.project.addAsset(m.id); p.assets[a.id] = a; c.visual = { asset: a.id, s: 0 }; c.fillFrom = "ai"; } catch {}
        }
      } else
      p.scenes = mergeSingleScenes(scenes.map((ls, si) => ({ id: uid(), title: sceneTitles.current[ls[0]] || undefined, clips: ls.map((t) => { const c = { id: uid(), type: "voice", text: t, words: t.split(/\s+/).map((w) => ({ w, s: 0, e: 0 })), voice: null, visual: null, hint: hints.current[t] } as Clip; paraOf.set(c.id, si); return c; }) })));
      const clips = p.scenes.flatMap((s) => s.clips);
      // 음악 — 씬별로 (같은 음악이 이어지는 씬끼리 레이어 하나)
      if (musicOn && musicMode === "scene") {
        try {
          const base: SceneBgm = track ? { kind: "track", track } : { kind: "mood", mood };
          const res: SceneBgm[] = [];
          scenes.forEach((_, k) => { res[k] = sceneMusic[k] || (k ? res[k - 1] : base); });
          const keyOf = (m: SceneBgm) => (m.kind === "none" ? "" : m.kind === "mood" ? `mood:${m.mood}` : `${m.track.kind}:${m.track.id}`);
          const files: Record<string, { file: string; url: string; name: string }> = {};
          for (const m of res) {
            const key = keyOf(m);
            if (!key || files[key]) continue;
            if (m.kind === "track" && m.track.kind === "mine") { const r = await b.musicUse(p.dir, m.track.id); files[key] = { file: r.file, url: r.url, name: r.name || m.track.label }; }
            else {
              const t = (m.kind === "track" && MUSIC_LIBRARY.find((x) => x.id === m.track.id)) || MUSIC_LIBRARY.find((x) => x.mood === (m.kind === "mood" ? m.mood : mood)) || MUSIC_LIBRARY[0];
              const r = await b.musicGet(p.dir, `bgm/lib/${t.id.slice(4)}.mp3`);
              files[key] = { file: r.file, url: r.url, name: t.label };
            }
          }
          p.layers = p.layers || [];
          let run: { key: string; from: string; to: string } | null = null;
          const flush = () => { if (run && run.key && files[run.key]) { const f = files[run.key]; p.layers!.push({ id: uid(), type: "music", name: f.name, from: run.from, to: run.to, file: f.file, url: f.url, volume: 0.05, fadeIn: 0.6, fadeOut: 1.2, offset: 0, loop: true, track: 3 } as Layer); } run = null; };
          for (const c of p.scenes.flatMap((x) => x.clips)) {
            const k = paraOf.get(c.id) ?? 0;
            const key = keyOf(res[k] || base);
            if (run && run.key === key) run.to = c.id;
            else { flush(); run = { key, from: c.id, to: c.id }; }
          }
          flush();
          p.settings.music = { ...(p.settings.music || {}), on: false } as Project["settings"]["music"];
        } catch {}
      } else if (musicOn) {
        try {
          if (track?.kind === "mine") {
            const r = await b.musicUse(p.dir, track.id);
            p.settings.music = { on: true, file: r.file, url: r.url, name: r.name || track.label, mood, volume: 0.05 };
          } else {
            const t = (track && MUSIC_LIBRARY.find((x) => x.id === track.id)) || MUSIC_LIBRARY.find((x) => x.mood === mood) || MUSIC_LIBRARY[0];
            const r = await b.musicGet(p.dir, `bgm/lib/${t.id.slice(4)}.mp3`);
            p.settings.music = { on: true, file: r.file, url: r.url, name: t.label, mood, volume: 0.05 };
          }
        } catch {}
      }
      // 화면 자료
      const used = new Set<string>();
      // 문단(씬)마다 넣은 사진·영상을 그 문단 클립에 차례로 (2026-10-23 사장님) — 나머지는 아래에서 AI·무료 자료로
      if (!aiFlow && paraMedia.some((m) => m?.length)) {
        const idsOf: Record<number, string[]> = {};
        const nth: Record<number, number> = {};
        for (const c of p.scenes.flatMap((x) => x.clips)) {
          const k = paraOf.get(c.id);
          if (k === undefined) continue;
          const media = (paraMedia[k] || []).filter((m) => m.kind === "image" || m.kind === "video");
          if (!media.length) continue;
          if (!idsOf[k]) { idsOf[k] = []; for (const m of media) idsOf[k].push(await b.project.addAsset(m.id).then((a) => { p.assets[a.id] = a; return a.id; })); }
          const j = nth[k] = (nth[k] ?? -1) + 1;
          c.visual = { asset: idsOf[k][j % idsOf[k].length], s: 0 };
        }
      }
      const addAsset = async (item: LibItem) => {
        const a = await b.project.addAsset(item.id);
        p.assets[a.id] = a;
        if (item.kind === "image" || item.kind === "video") setGenPic({ url: item.kind === "image" ? item.url || item.thumb || "" : item.thumb || "", video: item.kind === "video" });
        return a.id;
      };
      const photos: string[] = [];
      if (!aiFlow && photoCount && vacInfo) {
        setGen({ title: "공실 사진을 넣는 중…", frac: 0.08 });
        for (const ph of vacInfo.photos) photos.push(await addAsset(ph));
      }
      // 내 영상에서 고르기 — AI 가 장면 모음을 보고 문장마다 영상·시작 초를 고른다
      const footIds: Record<string, string> = {};
      const capList = useCaps ? (src === "vacancy" ? vacInfo?.shots || [] : src === "news" ? caps : []) : [];
      const footAll = [...(footOn ? foot : []), ...capList];
      const reqOf0 = clips.some((c) => (paraReq[paraOf.get(c.id) ?? -1] || "").trim()); // 문단별 화면 요청이 있으면 화면 구성은 따로 (요청을 붙여 묻는다)
      if (!vLater && footAll.length && b.ai.footage && !halt()) {
        setGen({ title: `${writer}가 내 영상에서 문장마다 장면을 고르는 중…`, detail: "장면 모음을 만들어 AI 에 보내요 (원본 영상은 보내지 않아요)", frac: 0.1 });
        try {
          const ok = footAll.filter((f) => f.path && (f.kind === "video" || f.kind === "image"));
          // 화면 구성(무료 자료 검색어)도 한 번에 — 붙여 넣기를 한 번으로 (2026-10-28 사장님). 앱 0.1.14 는 hints 를 몰라 그대로 두 번
          const wantHints = (useStock || useAi) && !reqOf0;
          const r = await b.ai.footage(clips.map((c) => c.text), ok.map((f) => ({ path: f.path!, kind: f.kind, duration: f.duration })), { ai: aiUse, hints: wantHints }) as { v: number; t: number; hint?: { desc: string; keywords: string; kind: string } }[];
          for (let i = 0; i < clips.length; i++) {
            const m = r[i];
            if (m?.hint?.keywords && !clips[i].hint?.keywords) clips[i].hint = m.hint;
            if (!m || m.v < 0 || !ok[m.v]) continue;
            const f = ok[m.v];
            if (!footIds[f.id]) footIds[f.id] = await addAsset(f);
            clips[i].visual = { asset: footIds[f.id], s: m.t };
          }
        } catch (e) {
          setErr(`내 영상에서 장면을 고르지 못했어요 (나머지로 채워요): ${errText(e)}`);
        }
      }
      // 화면 검색어가 없는 문장은 회원 AI 에게 한 번에 묻는다
      // 문단별 화면 요청 — 그 씬 클립은 요청을 붙여 검색어를 새로 (무료 영상·사진에서 찾기)
      //  "공실뉴스 드론"(드론) — AI 에 묻지 않고 공실뉴스 드론 영상에서 바로 (2026-10-28 사장님). "공실뉴스 드론 역삼동"처럼 동네를 붙이면 그곳
      const reqOf = new Map<string, { req: string; kind: "video" | "photo" | "ai" | "drone" }>();
      for (const c of clips) {
        const r = (paraReq[paraOf.get(c.id) ?? -1] || "").trim();
        if (!r || c.visual) continue;
        reqOf.set(c.id, { req: r, kind: /드론/.test(r) ? "drone" : /AI\s*(그림|이미지|사진)/i.test(r) ? "ai" : /사진|이미지/.test(r) && !/영상|동영상|비디오/.test(r) ? "photo" : "video" });
      }
      // 드론 — 요청에 쓴 동네 · 없으면 이 공실의 동네 · 그래도 없으면 전체에서 (같은 영상은 되도록 한 번만)
      const droneLists = new Map<string, StockItem[]>();
      const vacDong = src === "vacancy" ? (/[가-힣]+\d*동(?=[\s"]|$)/.exec(JSON.stringify(vacInfo?.vacancy || "")) || [""])[0] : "";
      const droneFor = async (req: string): Promise<StockItem | null> => {
        const words = req.replace(/공실뉴스|드론|영상|화면|으로|넣어\s*줘|넣어|해\s*줘|사용|써\s*줘/g, " ").split(/\s+/).filter((w) => w.length >= 2);
        for (const q of [words.join(" "), vacDong, ""].filter((x, k, a) => a.indexOf(x) === k)) {
          if (!droneLists.has(q)) droneLists.set(q, (await b.stock.search(q, "drone", "").catch(() => ({ success: false, items: [] as StockItem[] }))).items || []);
          const list = droneLists.get(q)!;
          const pick = list.find((x) => !used.has(x.id)) || (q === "" ? list[Math.floor(Math.random() * list.length)] : null);
          if (pick) return pick;
        }
        return null;
      };
      if (reqOf.size && !halt()) {
        setGen({ title: `${writer}가 씬별 화면 요청에 맞는 화면을 고르는 중…`, frac: 0.11 });
        try {
          const rc = clips.filter((c) => reqOf.has(c.id) && reqOf.get(c.id)!.kind !== "drone");
          const hs = await b.ai.scenes(rc.map((c) => `[화면 요청: ${reqOf.get(c.id)!.req}] ${c.text}`), { ai: aiUse });
          rc.forEach((c, i) => { const k = reqOf.get(c.id)!.kind; c.hint = { ...(hs[i] || {}), kind: k === "photo" ? "image" : "video" }; });
        } catch {}
      }
      const needHint = clips.filter((c) => !c.hint?.keywords && !c.visual);
      if (!vLater && (useStock || useAi) && needHint.length && (!photos.length || photos.length < clips.length) && !halt()) {
        setGen({ title: `${writer}가 문장마다 어울리는 화면을 고르는 중…`, frac: 0.12 });
        try {
          const hs = await b.ai.scenes(needHint.map((c) => c.text), { ai: aiUse });
          needHint.forEach((c, i) => (c.hint = hs[i]));
        } catch {}
      }
      // 공실뉴스 드론 — 이 공실 동(없으면 구)의 드론 영상을 첫 화면 · 그 뒤 다섯 문장마다 (같은 영상은 한 번만, 다른 동네는 안 넣음)
      if (!vLater && src === "vacancy" && useDrone && !halt()) {
        setGen({ title: "공실뉴스 드론 영상을 찾는 중…", frac: 0.14 });
        const vacGu = (/[가-힣]+구(?=[\s"]|$)/.exec(JSON.stringify(vacInfo?.vacancy || "")) || [""])[0];
        let list: StockItem[] = [];
        for (const q of [vacDong, vacGu].filter(Boolean)) {
          list = ((await b.stock.search(q, "drone", "").catch(() => ({ success: false, items: [] as StockItem[] }))).items || []).filter((x) => !used.has(x.id));
          if (list.length) break;
        }
        for (let i = 0; i < clips.length && list.length && !halt(); i += 5) {
          const c = clips[i];
          if (c.visual || reqOf.has(c.id)) continue;
          const pick = list.shift()!;
          try {
            used.add(pick.id);
            const it = await b.stock.get(p.dir, pick);
            c.visual = { asset: await addAsset(it), s: 0 };
          } catch {}
        }
      }
      let stockOk = useStock;
      let aiLeft = useAi ? 8 : 0;
      for (let i = 0; i < (vLater ? 0 : clips.length); i++) {
        const c = clips[i];
        if (c.visual) continue; // 내 영상에서 이미 골랐다
        if (halt()) { // 여기까지 — 남은 문장은 사진이 있으면 사진, 없으면 앞 화면을 이어서
          if (photos.length) c.visual = { asset: photos[i % photos.length], s: 0 };
          else if (clips[i - 1]?.visual) c.visual = { ...clips[i - 1].visual! };
          continue;
        }
        setGen({ title: `화면 자료를 고르는 중… (${i + 1}/${clips.length})`, frac: 0.15 + (i / clips.length) * 0.45 });
        const rq = reqOf.get(c.id);
        if (rq?.kind === "drone") { // 요청: 공실뉴스 드론 — PC에 받지 않고 쓸 때마다 불러오는 자료
          setGen({ title: `공실뉴스 드론 영상을 고르는 중… (${i + 1}/${clips.length})`, frac: 0.15 + (i / clips.length) * 0.45 });
          try {
            const pick = await droneFor(rq.req);
            if (pick) {
              used.add(pick.id);
              const it = await b.stock.get(p.dir, pick);
              c.visual = { asset: await addAsset(it), s: 0 };
              continue;
            }
          } catch {}
        }
        if (rq?.kind === "ai") { // 요청: AI 그림
          setGen({ title: `${imager}가 그림을 그리는 중… (${i + 1}/${clips.length})`, detail: "한 장에 30초~1분 걸려요", frac: 0.15 + (i / clips.length) * 0.45 });
          try {
            const it = await b.ai.image(p.dir, `${rq.req} — ${c.hint?.desc || c.text} — 부동산 영상에 쓸 실사, 글자·사람 얼굴 없이, ${ratio === "9:16" ? "세로" : "가로"} 화면`, { ai: aiUse, ratio });
            c.visual = { asset: await addAsset(it), s: 0 };
            continue;
          } catch {}
        }
        if (!rq && photos.length && (i < photos.length || (!stockOk && !aiLeft))) {
          c.visual = { asset: photos[i % photos.length], s: 0 };
          continue;
        }
        if ((stockOk || (rq && rq.kind !== "ai")) && c.hint?.keywords) {
          try {
            const orient = ratio === "9:16" || ratio === "4:5" ? "portrait" : ratio === "1:1" ? "square" : "landscape";
            const r = await b.stock.search(c.hint.keywords, c.hint.kind === "image" ? "photo" : "video", orient);
            if (!r.success) {
              if (r.needKey) stockOk = false;
            } else {
              const pick = (r.items || []).find((x) => !used.has(x.id));
              if (pick) {
                used.add(pick.id);
                const it = await b.stock.get(p.dir, pick);
                c.visual = { asset: await addAsset(it), s: 0 };
                continue;
              }
            }
          } catch {}
        }
        if (aiLeft > 0) {
          aiLeft--;
          setGen({ title: `${imager}가 그림을 그리는 중… (${i + 1}/${clips.length})`, detail: "한 장에 30초~1분 걸려요", frac: 0.15 + (i / clips.length) * 0.45 });
          try {
            const it = await b.ai.image(p.dir, `${c.hint?.desc || c.text} — 부동산 영상에 쓸 실사 사진, 글자·사람 얼굴 없이, ${ratio === "9:16" ? "세로" : "가로"} 화면`, { ai: aiUse, ratio });
            c.visual = { asset: await addAsset(it), s: 0 };
            continue;
          } catch {}
        }
        // 못 찾았으면 앞 화면을 이어서
        const prev = clips[i - 1]?.visual;
        if (prev) c.visual = { ...prev };
        else if (photos.length) c.visual = { asset: photos[0], s: 0 };
      }
      // AI 목소리
      if (voiceOn) {
        let done = 0;
        let k = 0;
        // 요청이 몰려 기다리는 동안 진행 칸에 알린다 (2026-10-31 사장님: 뒷부분 목소리가 빠지던 것 — 이제 기다렸다 이어서 만든다)
        let note = "";
        const show = () => setGen({ title: `AI 목소리를 만드는 중… (${done}/${clips.length})`, ...(note ? { detail: note } : {}), frac: 0.6 + (done / clips.length) * 0.38 });
        const offWait = b.onVoiceWait?.((w) => { note = w.sec ? `${w.who} 요청이 몰려 ${w.sec}초 기다렸다가 이어서 만들어요` : ""; show(); });
        const one = async () => {
          while (k < clips.length && !halt()) {
            const c = clips[k++];
            try {
              const r = await b.voice(p.dir, c.text, voiceId, emotion ? { emotion } : undefined);
              c.voice = { file: r.file, url: r.url, duration: r.duration, id: r.id, text: r.text };
              c.words = r.words;
            } catch {}
            done++;
            show();
          }
        };
        await Promise.all([one(), one()]); // 둘씩 (셋이면 성우 API 분당 한도에 자주 걸렸다, 2026-10-23)
        // 못 만든 문장은 한 번 더 — 하나씩 천천히
        const miss = clips.filter((c) => !c.voice && c.text.trim());
        for (const [j, c] of miss.entries()) {
          if (halt()) break;
          setGen({ title: `목소리를 다시 만드는 중… (${j + 1}/${miss.length})`, detail: "요청이 몰려 못 만든 문장을 하나씩 다시 만들어요", frac: 0.97 });
          try {
            const r = await b.voice(p.dir, c.text, voiceId, emotion ? { emotion } : undefined);
            c.voice = { file: r.file, url: r.url, duration: r.duration, id: r.id, text: r.text };
            c.words = r.words;
          } catch {}
        }
        offWait?.();
        clips.forEach((c) => { if (!c.voice) c.hold = estimateSeconds(c.text, speed); }); // 멈춰서 못 만든 문장 — 글 길이만큼 (나중에 [목소리 다시 만들기])
      } else {
        clips.forEach((c) => (c.hold = estimateSeconds(c.text, speed)));
      }
      // AI 목소리 전체를 WAV 로 — 문서\(앱 폴더)\08 AI생성물\AI보이스 (2026-10-20 사장님). 만든 목소리를 잇기만 (다시 만들지 않음)
      if (voiceOn && b.voiceSave && clips.some((c) => c.voice)) {
        try {
          setGen({ title: "목소리를 WAV 로 저장하는 중… (AI보이스)", frac: 0.99 });
          const f = audioDir ? null : await b.project.folders?.().catch(() => null);
          const dir = audioDir || f?.aiAudioDir || f?.defaults.aiAudioDir;
          const nm = String((audioName ?? "").trim() || p.name || (projName ?? defaultName) || "AI 목소리").replace(/\.wav$/i, "").replace(/[\\/:*?"<>|]/g, "_").trim() || "AI 목소리";
          if (dir) await b.voiceSave(clips.map((c) => c.text), voiceId, { kind: "wav", outFile: `${dir}\\${nm}.wav`, speed, emotion, noOverwrite: true, files: clips.map((c) => c.voice?.file || "") });
        } catch {}
      }
      // 자동 음소거 — 화면으로 넣은 영상(무료 비디오 · 첨부 영상)의 원래 소리는 끈다 (AI 목소리가 잘 들리게)
      // 자동 음소거 = 화면으로 넣은 영상(첨부·무료 비디오)의 원래 소리만 끈다 — AI 보이스는 그대로 (2026-10-22 사장님)
      //  (clip.muted 는 AI 목소리까지 끄므로 쓰지 않는다 · 화면 영상 소리는 visualVolume: 0 = 끔, 1 = 원래대로)
      for (const c of p.scenes.flatMap((x) => x.clips)) { const a = c.visual?.asset ? p.assets[c.visual.asset] : null; if (a && a.kind === "video") c.visualVolume = autoMute ? 0 : 1; }
      // 뉴스 자막 바의 NEWS 딱지는 메인텍스트 [머리 딱지]로 — 자막과 같이 움직인다 (따로 그림 레이어를 만들지 않음, 2026-10-22)
      // 꾸미기 2~6 — 제목 · 채널명 · 화면전환 · 엔딩 · 썸네일 틀 (2026-10-22 사장님 회의)
      try {
        const its = p.scenes.flatMap((s) => s.clips);
        const first = its[0]?.id, last = its[its.length - 1]?.id;
        const tall = p.ratio === "9:16" || p.ratio === "4:5";
        p.layers = p.layers || [];
        // 화면 전체 PNG — 넣었으면 그 칸은 이 그림만 (2026-10-22 사장님)
        for (const [ov, nm] of [[deco.titleOv, "제목 PNG"], [deco.chOv, "채널명 PNG"]] as const) {
          if (ov && first && last && b.lib.saveImage) {
            const aid = await addAsset(await b.lib.saveImage(p.dir, ov, nm.replace(" ", "_")));
            p.layers.push({ id: uid(), type: "image", name: nm, from: first, to: last, asset: aid, x: 0.5, y: 0.5, w: 1, opacity: 1 } as Layer);
          }
        }
        const tS = deco.titleOv ? undefined : TITLE_STYLES.find((x) => x.id === deco.title);
        let tText = deco.titleText.trim();
        if (tS && !tS.two && !tText) tText = await scriptTitle().catch(() => ""); // 대본 첫 문단 앞부분 (AI 안 씀)
        if (tS?.newsBar && tText && first && last && b.lib.saveImage) {
          // 뉴스 자막 바 — 아래쪽 (왼쪽 네모 = 제목 로고, 없으면 NEWS)
          const lg = deco.titleLogo ? await new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = deco.titleLogo!; }) : null;
          await document.fonts.load("900 40px Pretendard").catch(() => []);
          const cv = newsBarCanvas(tS.newsBar, tText.slice(0, 34), { logo: lg, label: "" }); // 위에 NEWS 딱지는 늘, 왼쪽 네모는 제목 로고가 있을 때만
          const BW = tall ? 1080 : 1920, BH = tall ? 1920 : 1080;
          const w = Math.min(0.92, cv.width / BW), hh = (cv.height / BH) * (w / (cv.width / BW));
          const aid = await addAsset(await b.lib.saveImage(p.dir, cv.toDataURL("image/png"), "제목_뉴스바"));
          p.layers.push({ id: uid(), type: "image", name: "제목", from: first, to: last, asset: aid, x: 0.04 + w / 2, y: 0.9 - hh / 2, w, opacity: 1 } as Layer);
        } else if (tS?.logoPill && tText && first && last && b.lib.saveImage) {
          // 로고 + 한 줄 — 그림 한 장 (왼쪽 위)
          const logo = deco.titleLogo ? await new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = deco.titleLogo!; }) : null; // 제목 로고 (채널 로고와 따로)
          await document.fonts.load("800 40px Pretendard").catch(() => []);
          const cv = logoPillCanvas(tS.look, tText.slice(0, 42), logo, tS.hl);
          const BW = tall ? 1080 : 1920, BH = tall ? 1920 : 1080;
          const w = Math.min(0.94, cv.width / BW), hh = (cv.height / BH) * (w / (cv.width / BW));
          const aid = await addAsset(await b.lib.saveImage(p.dir, cv.toDataURL("image/png"), "제목_로고"));
          p.layers.push({ id: uid(), type: "image", name: "제목", from: first, to: last, asset: aid, x: 0.02 + w / 2, y: 0.03 + hh / 2, w, opacity: 1 } as Layer);
        } else if (tS?.two && first && last && b.lib.saveImage) {
          // 2단 제목 — 그림 한 장으로 (두 줄 왼쪽 끝을 맞추려고). 둘 다 비어 있으면 AI 가 두 줄로
          let l1 = deco.titleText.trim(), l2 = (deco.title2 || "").trim();
          if (tS.subnews) { l1 = l1 || "자막뉴스"; }
          else if (!l1 && !l2) {
            const two = await scriptTitle(true).catch(() => "");
            const [a2, b2] = two.split(/\n|\s*[/|]\s*/).map((x) => x.trim()).filter(Boolean);
            l1 = a2 || ""; l2 = b2 || "";
          }
          if (l1 || l2) {
            await document.fonts.load("900 40px Pretendard").catch(() => []);
            let cv = twoTitleCanvas(tS.two, l1.slice(0, 20), l2.slice(0, tS.news ? 40 : 24), 1, Boolean(tS.news));
            if (tS.logoTwo && deco.titleLogo) {
              // 로고 + 2단 — 왼쪽에 제목 로고 (두 줄 높이에 맞춰)
              const lg = await new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = deco.titleLogo!; });
              if (lg) {
                const lh = cv.height, lw = Math.round((lg.naturalWidth / lg.naturalHeight) * lh), gap = 14;
                const c2 = document.createElement("canvas");
                c2.width = lw + gap + cv.width; c2.height = cv.height;
                const g2 = c2.getContext("2d")!;
                g2.drawImage(lg, 0, 0, lw, lh);
                g2.drawImage(cv, lw + gap, 0);
                cv = c2;
              }
            }
            const BW = tall ? 1080 : 1920, BH = tall ? 1920 : 1080;
            const w = Math.min(0.9, cv.width / BW), hh = (cv.height / BH) * (w / (cv.width / BW));
            const aid = await addAsset(await b.lib.saveImage(p.dir, cv.toDataURL("image/png"), "제목_2단"));
            p.layers.push({ id: uid(), type: "image", name: "제목", from: first, to: last, asset: aid, x: 0.04 + w / 2, y: 0.05 + hh / 2, w, opacity: 1 } as Layer);
          }
        } else if (tS && tText && first && last) p.layers.push({ id: uid(), type: "text", name: "제목", from: first, to: last, text: tText.slice(0, 30), pos: "top", align: tall ? "center" : "left", size: tall ? 80 : 55, bold: true, font: "Pretendard", ...tS.look } as Layer);
        const cS = deco.chOv ? undefined : CHANNEL_STYLES.find((x) => x.id === deco.channel);
        const cText = (deco.logo ? deco.channelText.trim() : deco.channelText.trim() || agency?.name || "").slice(0, 24); // 로고가 있으면 직접 쓴 글만 (2026-12-17)
        // 채널명 — 오른쪽 위 (로고가 있으면 그 왼쪽에 글)
        let logoAid = "";
        if (cS && deco.logo && b.lib.saveImage && first && last) {
          try { logoAid = await addAsset(await b.lib.saveImage(p.dir, deco.logo, "채널로고")); } catch {}
        }
        if (cS && cText && first && last) p.layers.push({ id: uid(), type: "text", name: "채널명", from: first, to: last, text: cText, ...(tall ? { x: 0.5, y: 0.16 } : logoAid ? { x: 0.8, y: 0.07 } : { pos: "top", align: "right" }), size: 42, bold: true, font: "Pretendard", ...cS.look } as Layer);
        if (logoAid && first && last) p.layers.push({ id: uid(), type: "image", name: "채널 로고", from: first, to: last, asset: logoAid, x: tall ? 0.88 : 0.94, y: tall ? 0.06 : 0.07, w: tall ? 0.14 : 0.08, opacity: 1 } as Layer);
        // 미리보기에서 끌어 옮긴 자리 (2026-10-23 사장님) — 제목·채널명 레이어, 자막
        {
          const dr = (deco.dragR || {})[ratio] || {}; // 화면 비율마다 따로
          const mv = (names: string[], d?: { dx: number; dy: number; cx: number; cy: number }) => {
            if (!d || (Math.abs(d.dx) < 0.002 && Math.abs(d.dy) < 0.002)) return;
            for (const l of p.layers || []) {
              if (!names.includes(String(l.name || "")) || (l.fit === "cover" || l.fit === "contain")) continue;
              if (typeof l.x === "number" && typeof l.y === "number") { l.x = +(l.x + d.dx).toFixed(4); l.y = +(l.y + d.dy).toFixed(4); }
              else { l.x = +(d.cx + d.dx).toFixed(4); l.y = +(d.cy + d.dy).toFixed(4); }
            }
          };
          mv(["제목"], dr.title);
          mv(["채널명", "채널 로고"], dr.ch);
          const ds = dr.sub;
          if (ds && (Math.abs(ds.dx) >= 0.002 || Math.abs(ds.dy) >= 0.002)) p.settings.subtitle = { ...p.settings.subtitle, x: +(ds.cx + ds.dx).toFixed(4), y: +(ds.cy + ds.dy).toFixed(4) } as typeof p.settings.subtitle;
        }
        // 고른 크기 (2026-10-23 사장님) — 자막 size %, 글자 레이어 size, 그림 레이어 폭
        {
          const sz = (deco.sizeR || {})[ratio] || {};
          if (sz.sub && sz.sub !== 100) p.settings.subtitle = { ...p.settings.subtitle, size: Math.round((p.settings.subtitle.size || 100) * sz.sub / 100) };
          for (const l of p.layers || []) {
            const nm = String(l.name || "");
            const k = nm === "제목" ? sz.title : nm === "채널명" || nm === "채널 로고" ? sz.ch : undefined;
            if (!k || k === 100 || l.fit === "cover" || l.fit === "contain") continue;
            if (l.type === "text") l.size = Math.round((l.size || 100) * k / 100);
            else if (typeof l.w === "number") l.w = +Math.min(1, l.w * k / 100).toFixed(4);
          }
        }
        // 편집 화면과 같은 애니메이션 (인·아웃·반복·효과음·단어별) — 고른 것이 있으면 그대로 (2026-10-23)
        {
          const af = deco.animFull || {};
          // 자막 애니메이션은 쓰지 않는다 (2026-10-23 사장님 — 자막 스타일에서 애니메이션 없앰). 예전에 골라 둔 것도 무시
          void af; // 제목·채널명 애니메이션도 쓰지 않는다 (2026-10-23 사장님)
        }
        // 고른 애니메이션 (2026-10-23 사장님) — 자막은 줄마다, 제목·채널명은 처음 나타날 때
        {
          const an = deco.anim || {};
          const sf = an.sfx || {};
          void an; void sf;
          // 제목(왼쪽 위)·채널명(오른쪽 위)은 애니메이션 없이 그대로 떠 있다 (2026-10-23 사장님) — 예전에 골라 둔 것·스타일에 딸린 것도 뺀다
          for (const l of p.layers || []) {
            const nm = String(l.name || "");
            if (nm === "제목" || nm === "채널명" || nm === "채널 로고") delete (l as { anim?: unknown }).anim;
          }
        }
        const tMode = deco.transMode || "auto";
        if (deco.trans.length && tMode !== "none") {
          // 고른 순서대로 (5개까지), 다 쓰면 마지막 것을 반복. 넣는 곳 — 자동(클립마다) · 씬 전환만 · 씬 전환+자동(씬 안은 짧은 디졸브)
          const sceneHead = new Set(p.scenes.map((x) => x.clips[0]?.id).filter(Boolean));
          let n = 0;
          its.forEach((c, i) => {
            if (i === 0) return;
            const head = sceneHead.has(c.id);
            if (tMode !== "auto" && !head) {
              if (tMode === "scene_auto") c.trans = { type: "fade", a: 0.15, b: 0.15 };
              return;
            }
            const ty = deco.trans[Math.min(n++, deco.trans.length - 1)]; // 고른 순서대로, 그 뒤로는 마지막 것을 반복
            const ts = deco.transSfx || "auto"; // 전환 소리 — 자동 · 없음 · 고른 효과음
            const sx = ts === "none" ? undefined : ts === "auto" ? TRANSITIONS.find((x) => x.id === ty)?.sfx : ts;
            c.trans = { type: ty, a: 0.3, b: 0.3, ...(sx ? { sfx: sx } : {}) };
          });
        }
        const eD = deco.end !== "none" ? endDefOf(deco.end) : null;
        if (eD && agency && b.lib.saveImage && p.scenes.length) {
          await tplFonts();
          const style = TPL_PREFIX + eD.id, text = tplTextOf(endFieldsOf(agency));
          const item = await b.lib.saveImage(p.dir, drawTemplate(style, text, eD.color).toDataURL("image/png"), `템플릿_${eD.label}`);
          const aid = await addAsset(item);
          const card = { id: uid(), type: "voice", text: "", words: [], voice: null, visual: null, hold: 5, sub: false, card: "end" } as unknown as Clip;
          p.scenes[p.scenes.length - 1].clips.push(card);
          p.layers.push({ id: uid(), type: "image", name: "엔딩", from: card.id, to: card.id, asset: aid, x: 0.5, y: 0.5, w: tall ? 0.94 : 0.86, opacity: 1, anim: eD.anim, sticker: true, stk: { style, text, color: eD.color } } as Layer);
        }
        if (deco.thumb !== "none") (p.settings as unknown as Record<string, unknown>).thumb = { layout: deco.thumb, title: tText };
      } catch {}
      await b.project.save(p);
      setGen({ title: "편집 화면을 여는 중…", frac: 1 });
      onDone(p);
    } catch (e) {
      if (e instanceof Error && e.message === STOP) {
        // 만들지 않고 닫기 — 만들던 프로젝트는 휴지통으로 (되돌릴 수 있게)
        if (made && b.project.trash) await b.project.trash(made.dir).catch(() => "");
        draftHold.current = false; // 초안은 그대로 — 다음 저절로 저장 때 다시 담긴다
        setErr("만들기를 멈췄어요. 대본은 그대로 있어요.");
      } else setErr(errText(e));
      setGen(null);
      draftHold.current = false;
      lastSaved.current = "";
    } finally {
      off();
      stopRef.current = "";
      setStopping("");
    }
  };
  const stop = (how: "open" | "discard") => {
    stopRef.current = how;
    setStopping(how);
  };

  if (gen) {
    return (
      <Modal title="" width={760}
        footer={stopping ? <span style={{ fontSize: 14, color: C.sub }}>{stopping === "open" ? "지금 만드는 것까지 끝내고 편집 화면을 열어요…" : "멈추는 중… (지금 만드는 것 하나는 끝까지 기다려요)"}</span> : (
          <>
            <Btn onClick={() => stop("discard")}><Icon name="close" size={16} />중지하고 닫기</Btn>
            <span style={{ flex: 1 }} />
            <Btn onClick={() => stop("open")}><Icon name="check" size={16} />여기까지 만든 것으로 열기</Btn>
          </>
        )}>
        <Working title={gen.title} detail={gen.detail || "[중지하고 닫기]를 누르면 만들지 않고 대본으로 돌아가요"} frac={gen.frac ?? null} pic={genPic?.url || undefined} note="이 창을 닫으면 영상이 만들어지지 않아요" />
      </Modal>
    );
  }

  const chip = (on: boolean): React.CSSProperties => ({ height: 36, padding: "0 14px", borderRadius: 5, border: `1px solid ${on ? C.sel : C.line2}`, background: on ? C.sel : "transparent", color: on ? C.selText : C.sub, fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer" });
  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: "14px 0", borderBottom: `1px solid ${C.line}` };
  const steps = scriptOnly ? ["대본 작성"] : ["대본 작성", "초안 꾸미기"];
  const stepIdx = step - 1;

  /* ── AI 이미지·영상 — 준비 ── */
  /** 나누는 길이 — 문단(씬) 안에서 짧게(문장 하나) · 보통(2~3문장, 70자 안팎) · 길게(문단 하나) */
  const aiGroups = (len: "short" | "mid" | "long") => scenes.map((ls) => {
    if (len === "short") return ls.map((t) => [t]);
    if (len === "long") return [ls];
    const out: string[][] = [];
    let cur: string[] = [], n = 0;
    for (const t of ls) {
      cur.push(t); n += t.length;
      if (cur.length >= 3 || n >= 70) { out.push(cur); cur = []; n = 0; }
    }
    if (cur.length) { if (out.length && n < 25) out[out.length - 1].push(...cur); else out.push(cur); }
    return out;
  });
  const aiCount = (len: "short" | "mid" | "long") => aiGroups(len).reduce((n, g) => n + g.length, 0);
  /** 지금 고른 길이로 나눈 클립 글 */
  const aiTexts = () => aiGroups(aiLen).flat().map((g) => g.join(" "));
  /** 만들어 둔 프롬프트가 지금 대본·길이·스타일과 맞나 */
  const aiClipsOk = (c: AiClips | null): c is AiClips => {
    if (!c || c.len !== aiLen || c.style !== aiStyle) return false;
    const t = aiTexts();
    return c.clips.length === t.length && c.clips.every((x, i) => x.text === t[i]);
  };
  /** [프롬프트 만들기] — AI 한 번으로 클립마다 이미지·동영상 프롬프트 */
  const aiPrompt = async (): Promise<AiClips> => {
    if (!b.ai.clipPrompts) throw new Error("앱을 껐다 켜 주세요 (이미지·동영상 프롬프트 기능을 새로 연결해요)");
    const texts = aiTexts();
    if (!texts.length) throw new Error("대본이 비었어요.");
    const auto = aiStyle === "auto";
    const st = IMAGE_STYLES.find((x) => x.id === aiStyle) || IMAGE_STYLES[0];
    const r = await b.ai.clipPrompts(texts, auto
      ? { kinds: texts.map(() => "auto"), ai: aiUse, styles: IMAGE_STYLES.map((x) => ({ id: x.id, label: x.label, desc: x.desc, character: x.character })) }
      : { kinds: texts.map(() => "auto"), style: st.label, character: st.character, ai: aiUse });
    const res = Array.isArray(r) ? { style: "", clips: r } : r;
    const sid = auto ? (IMAGE_STYLES.some((x) => x.id === res.style) ? res.style : "realistic") : st.id;
    const keepM = new Map((aiClips?.clips || []).filter((x) => x.media).map((x) => [x.text, x.media!]));
    const out: AiClips = { len: aiLen, style: aiStyle, sid, clips: texts.map((t, i) => ({ text: t, image: res.clips[i]?.image || "", motion: res.clips[i]?.motion || "", media: keepM.get(t) || null })) };
    setAiClips(out);
    return out;
  };
  const aiPromptClick = async () => {
    setErr("");
    setAiPBusy(`${aiName}가 클립 ${aiTexts().length}개의 이미지·동영상 프롬프트를 쓰는 중… (1~2분)`);
    try { await aiPrompt(); } catch (e) { if (!isStopped(e)) setErr(errText(e)); } finally { setAiPBusy(""); }
  };
  /** 다른 곳(ChatGPT·Gemini·Flow)에 붙여 넣을 프롬프트 — 맨 앞에 clip N, 파일 이름도 clip N 으로 (2026-11-01 사장님)
   *  Flow 는 프롬프트 앞부분으로 파일 이름을 지어서 clip N 이 남고, [한 번에 올리기]가 번호대로 넣어요 */
  const clipTag = (i: number, prompt: string, ext: "png" | "mp4") => `clip ${i + 1} — File name: "clip ${i + 1}.${ext}" (the file name must start with "clip ${i + 1}"; do not write it or any text inside the ${ext === "png" ? "image" : "video"}). ${prompt}`;
  /** 프롬프트 TXT — [clip N] 모양 (AI 이미지·영상 제작 창과 같은 모양) */
  const aiTxt = (what: "image" | "video") => {
    if (!aiClips) return;
    const sty = IMAGE_STYLES.find((x) => x.id === aiClips.sid);
    const lines = aiClips.clips.map((c, i) => what === "image"
      ? `[clip ${i + 1}]\r\nNarrative: ${c.text}\r\nStyle: ${sty?.label || ""} — NO TEXT, NO WORDS, NO SPEECH BUBBLES\r\nVisual Prompt: ${clipTag(i, sty ? imagePrompt(c.image, sty) : c.image, "png")}\r\n-----------------------------------`
      : `[clip ${i + 1}]\r\nVideo Prompt: ${clipTag(i, `${sty ? imagePrompt(c.image, sty) : c.image} Camera & motion: ${c.motion} No text, no subtitles, no logos.`, "mp4")}\r\n-----------------------------------`);
    const header = `# ${(projName ?? defaultName).trim()} · ${what === "image" ? "이미지" : "동영상"} 프롬프트 · ${lines.length}개 clip\r\n# 만든 파일 이름을 clip 1, clip 2 … 로 하면 [한 번에 올리기]에서 번호대로 들어가요.\r\n\r\n`
      // 서두 지시 — TXT 를 통째로 붙여 넣어도 AI 가 파일 이름 앞에 clip 번호를 넣게 (2026-11-01 사장님)
      + `INSTRUCTIONS: Make one ${what === "image" ? "image" : "video"} for each [clip N] block below, in order. `
      + `Every file name MUST start with its clip number — "clip 1", "clip 2", "clip 3" … (for example "clip 1.${what === "image" ? "png" : "mp4"}", "clip 2.${what === "image" ? "png" : "mp4"}"). `
      + `Never put the clip number or any other text inside the ${what === "image" ? "image" : "video"} itself.`;
    const blob = new Blob(["\ufeff" + header + "\r\n\r\n" + lines.join("\r\n\r\n") + "\r\n"], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(projName ?? defaultName).trim()}_${what === "image" ? "이미지프롬프트" : "동영상프롬프트"}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  /* ── 클립 그림·동영상 칸 (2026-10-31 사장님: 화면 편집판처럼 클립마다) ── */
  const aiDirOf = async () => {
    if (!draftRef.current) await saveDraft();
    if (!draftRef.current) throw new Error("대본을 먼저 저장하지 못했어요. [저장]을 누른 뒤 다시 해 주세요.");
    return draftRef.current.dir;
  };
  const aiSetMedia = (i: number, m: LibItem | null) => setAiClips((o) => (o ? { ...o, clips: o.clips.map((x, j) => (j === i ? { ...x, media: m } : x)) } : o));
  const aiStyleObj = () => IMAGE_STYLES.find((x) => x.id === aiClips?.sid) || IMAGE_STYLES.find((x) => x.id === "realistic")!;
  /** 이 클립 이미지 만들기 — 이미지 프롬프트로 */
  const aiDraw = async (i: number) => {
    const c = aiClips?.clips[i];
    if (!c) return;
    setAiMBusy((x) => ({ ...x, [i]: "그림을 그리는 중… (30초~1분)" }));
    try {
      const dir = await aiDirOf();
      const pr = imagePrompt(c.image || c.text, aiStyleObj());
      // 내 계정(무료)은 프롬프트를 복사해 붙여 넣는 길 — 앞에 clip N 을 붙여 파일 이름이 번호로 남게. API 는 그림에 글자가 섞일까 봐 그대로
      const it = await b.ai.image(dir, aiUse?.mode === "api" ? pr : clipTag(i, pr, "png"), { ratio, ai: aiUse });
      aiSetMedia(i, it);
    } catch (e) { if (!isStopped(e)) setErr(`clip ${i + 1} 그림을 만들지 못했어요: ${errText(e)}`); throw e; }
    finally { setAiMBusy((x) => { const y = { ...x }; delete y[i]; return y; }); }
  };
  /** 이 클립 동영상 만들기 — 회원 Gemini API 키. 그림이 있으면 첫 장면으로 */
  const aiVideo = async (i: number): Promise<boolean> => {
    const c = aiClips?.clips[i];
    if (!c || !b.ai.video) { setErr("동영상 만들기는 앱을 새 버전으로 켜야 돼요."); return false; }
    setAiMBusy((x) => ({ ...x, [i]: "동영상을 만드는 중… (1~3분)" }));
    try {
      const dir = await aiDirOf();
      const img = c.media?.kind === "image" ? c.media.path : undefined;
      const it = await b.ai.video(dir, `${imagePrompt(c.image || c.text, aiStyleObj())} Camera & motion: ${c.motion || "slow cinematic push-in"} No text, no subtitles, no logos.`, { ratio, ...(img ? { image: img } : {}) });
      aiSetMedia(i, it);
      return true;
    } catch (e) { if (!isStopped(e)) setErr(`clip ${i + 1} 동영상을 만들지 못했어요 — Gemini API 키(유료 등급)가 있어야 돼요: ${errText(e)}`); return false; }
    finally { setAiMBusy((x) => { const y = { ...x }; delete y[i]; return y; }); }
  };
  /** PC·내 자료에서 넣기 */
  const aiPick = async (i: number) => {
    try { const got = (await b.lib.pick({ kinds: "media" })).filter((g) => g.kind === "image" || g.kind === "video"); if (got.length) aiSetMedia(i, got[0]); }
    catch (e) { setErr(errText(e)); }
  };
  /** 빈칸 이미지 전부 만들기 — 차례로. API(유료)로 고른 때만 (내 계정·수동은 한 장씩 붙여 넣어야 해서 여러 장은 안 함, 2026-10-31 사장님) */
  const aiApiOn = aiUse?.mode === "api";
  const aiDrawEmpty = async () => {
    setErr("");
    if (!aiApiOn) { setErr("빈칸 이미지 한 번에 만들기는 [쓸 AI]에서 API(유료)를 골랐을 때만 돼요. 내 계정(무료)은 클립마다 이미지 프롬프트 옆 [만들기]로 한 장씩 만들거나, [이미지 TXT]를 받아 다른 곳에서 만든 뒤 [한 번에 올리기]로 넣어 주세요."); return; }
    const ks = (aiClips?.clips || []).map((c, i) => (c.media ? -1 : i)).filter((i) => i >= 0);
    for (const i of ks) { try { await aiDraw(i); } catch (e) { if (isStopped(e)) break; } }
  };
  /** 동영상 한꺼번에 — 아직 동영상이 아닌 클립을 차례로 (그림이 있으면 첫 장면으로). 회원 Gemini API 키, 하나라도 안 되면 멈춤 */
  const aiVideoAll = async () => {
    setErr("");
    const ks = (aiClips?.clips || []).map((c, i) => (c.media?.kind === "video" ? -1 : i)).filter((i) => i >= 0);
    for (const i of ks) if (!(await aiVideo(i))) break;
  };
  /** 한 번에 올리기 — 파일 이름 속 번호(clip 1 · clip01 · 1.png)로, 번호 없으면 빈 클립에 이름순으로 */
  const aiBulk = async () => {
    const items = (await b.lib.pick({ kinds: "media" }).catch(() => [] as LibItem[])).filter((x) => x.kind === "image" || x.kind === "video");
    if (!items.length) return;
    const numOf = (name: string) => {
      const base = name.replace(/\.[^.]+$/, "");
      const m = /clip[\s_-]*0*(\d{1,3})/i.exec(base) || /^0*(\d{1,3})(?!\d)/.exec(base) || /(?:^|[\s_-])0*(\d{1,3})$/.exec(base);
      return m ? Number(m[1]) : 0;
    };
    setAiClips((o) => {
      if (!o) return o;
      const cl = o.clips.map((x) => ({ ...x }));
      const rest: LibItem[] = [];
      for (const it of [...items].sort((x, y) => (x.name || "").localeCompare(y.name || "", "ko", { numeric: true }))) {
        const no = numOf(it.name || "");
        if (no >= 1 && no <= cl.length) cl[no - 1].media = it; else rest.push(it);
      }
      for (const x of cl) if (!x.media && rest.length) x.media = rest.shift()!;
      return { ...o, clips: cl };
    });
  };
  let no = 0; // 대본 작성 칸 번호 — 그리는 차례대로
  const head = (text: React.ReactNode, inline?: boolean) => (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: inline ? 0 : 8 }}>
      <span style={{ width: 22, height: 22, flexShrink: 0, borderRadius: 11, background: C.accent, color: "#fff", fontSize: 12.5, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{++no}</span>
      <span style={{ ...label, margin: 0 }}>{text}</span>
    </div>
  );

  const footer = (
    <>
      {step > 0 && step < 3 && (
        <>
          {savedAt && <span style={{ fontSize: 12.5, color: C.dim, whiteSpace: "nowrap" }}>저장됨 · {savedAt.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}</span>}
          {onNew && <Btn onClick={onNew} title="빈 화면에서 새 대본을 써요">+ 새 대본</Btn>}
          {onLoad && <Btn onClick={onLoad} title="저장해 둔 대본을 다시 열어요"><Icon name="folder" size={15} />불러오기</Btn>}
          <Btn onClick={() => void saveNow()} title="지금 바로 저장 — 4초마다 저절로도 저장돼요. [내 프로젝트]에서 이어서 열 수 있어요"><Icon name="save" size={15} />저장</Btn>
        </>
      )}
      {step === 2 && <Btn onClick={() => setStep(1)}>이전</Btn>}

      {step === 2 && (
        <Btn primary onClick={() => setConfirm(true)} disabled={!lineCount} style={{ height: 46, padding: "0 26px", fontSize: 16 }}>
          <Icon name="video" size={18} />편집 초안 시작하기
        </Btn>
      )}
      {step === 0 && <Btn primary onClick={() => setStep(1)}>다음 <Icon name="chevron" size={16} /></Btn>}
      {/* 대본을 다 쓰면 만드는 방식을 고른다 (2026-10-20 사장님) — 내가 직접 녹화·녹음 / AI 보이스 */}
      {/* [대본 작성] 메뉴 — 대본만. 영상은 동영상studio 로 넘겨 이어서 (2026-11-03 사장님) */}
      {scriptOnly && step === 1 && (<>
        <Btn onClick={async () => { try { await navigator.clipboard.writeText(script); setErr(""); setTextSaved("복사했어요"); } catch { setErr("복사하지 못했어요."); } }} disabled={!script.trim()}><Icon name="copy" size={15} />복사</Btn>
        {/* 동영상studio 안 — [이어서] 대신 바로 다음 (2026-12-23 사장님: 두 화면이 겹침 → 하나로) */}
        {onVoice && onRecord && (
          <Btn onClick={() => { void saveNow(); onRecord(script.trim()); }} disabled={!script.trim()} title="이 대본을 프롬프터에 띄우고 내가 직접 읽으며 녹화해요. 녹화가 끝나면 편집 화면으로 가요">
            <Icon name="record" size={16} />직접 녹화·녹음하고 편집
          </Btn>
        )}
        {onVoice && <Btn primary onClick={() => { void saveNow(); onVoice(script.trim(), src === "vacancy" ? vacId : "", projName || ""); }} disabled={!script.trim()} title="이 대본으로 영상 만들기 창(템플릿 고르기)을 열어요. AI 성우가 읽고 사진·자막·음악을 붙여요" style={{ height: 46, padding: "0 22px", fontSize: 15.5 }}><Icon name="mic" size={16} />AI 보이스로 만들고 편집 <Icon name="chevron" size={16} /></Btn>}
        {!onVoice && <Btn primary disabled={!script.trim()} title="이 대본을 동영상studio에서 열어 AI 보이스로 만들거나 직접 녹화해요"
          onClick={async () => { await saveNow(); const f = (draftRef.current as unknown as { file?: string } | null)?.file || (draftRef.current?.dir?.startsWith("web:") ? draftRef.current.dir : ""); /* 웹 초안은 파일 대신 이 브라우저 자리(dir) — 2026-12-17 */ if (f && onContinue) onContinue(f); else setErr("먼저 저장이 되어야 해요. 잠시 뒤 다시 눌러 주세요."); }}
          style={{ height: 46, padding: "0 22px", fontSize: 15.5 }}>
          <Icon name="video" size={17} />동영상studio에서 이어서 (AI 보이스·녹화) <Icon name="chevron" size={16} />
        </Btn>}
      </>)}
      {!scriptOnly && step === 1 && onRecord && (
        <Btn onClick={() => onRecord(script.trim())} disabled={!script.trim()} title="이 대본을 프롬프터에 띄우고 내가 직접 읽으며 녹화해요. 녹화가 끝나면 편집 화면으로 가요">
          <Icon name="record" size={16} />직접 녹화·녹음하고 편집
        </Btn>
      )}
      {!scriptOnly && step === 1 && <Btn primary onClick={() => setStep(2)} disabled={!script.trim()} title="AI 성우가 대본을 읽고 사진·영상·자막을 붙여요"><Icon name="mic" size={16} />AI 보이스로 만들고 편집 <Icon name="chevron" size={16} /></Btn>}

    </>
  );

  /** 자막 칸 — 일반은 왼쪽, AI 이미지·영상은 가운데 [꾸미기] 안 (2026-11-01 사장님) */
  const subBlock = (h: React.ReactNode) => (
            <div style={{ ...row, flexWrap: "wrap" }}>
              <span style={{ flex: 1 }}>{h}</span>
              <Toggle on={subOn} onChange={setSubOn} />
              {subOn && (
                // 위치·줄 수 고르기 + 오른쪽에 작은 예시 화면 (2026-10-20 사장님)
                <div style={{ width: "100%", display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                      {([["top", "상단"], ["middle-high", "중상단"], ["middle", "중단"], ["middle-low", "중하단"], ["bottom", "하단"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setSubPos(k)} style={{ ...chip(subPos === k), height: 32, padding: "0 10px", fontSize: 13.5 }}>{l}</button>)}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 8 }}>
                      <span style={{ fontSize: 13.5, color: C.sub, marginRight: 3 }} title="자막이 이보다 길면 이 줄 수만큼씩 말하는 때에 맞춰 넘어가요">한 화면 최대</span>
                      {([1, 2, 3] as const).map((n) => <button key={n} type="button" onClick={() => setSubLines(n)} style={{ ...chip(subLines === n), height: 32, padding: "0 10px", fontSize: 13.5 }}>{n}줄</button>)}
                    </div>
                  </div>
                  {(() => {
                    const [w, h] = ratio.split(":").map(Number);
                    const W = w >= h ? 112 : (78 * w) / h;
                    const H = (W * h) / w;
                    return (
                      <div title="예시 화면 — 자막 위치·줄 수" style={{ position: "relative", width: W, height: H, flexShrink: 0, background: "#2a2b30", border: `1px solid ${C.line2}`, borderRadius: 4, overflow: "hidden" }}>
                        <div style={{ position: "absolute", left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, ...(subPos === "top" ? { top: H * 0.08 } : subPos === "middle-high" ? { top: H * 0.24 } : subPos === "middle" ? { top: "50%", transform: "translateY(-50%)" } : subPos === "middle-low" ? { bottom: H * 0.24 } : { bottom: H * 0.08 }) }}>
                          {Array.from({ length: subLines }, (_, i) => <span key={i} style={{ width: `${i === subLines - 1 && subLines > 1 ? 46 : 64}%`, height: 3, borderRadius: 2, background: "#fff", boxShadow: "0 0 0 1px #000" }} />)}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
  );

  /** SOUND 칸 — 초안 꾸미기 · AI 영상 초안 둘 다 (2026-10-31 사장님: AI 이미지 길은 실물용 초안 꾸미기와 따로) */
  const soundCol = () => ( // 함수로 — 번호가 왼쪽부터 차례로 붙게 (그리는 때 head 를 부른다)
          <div style={{ flex: 1, minWidth: 360, padding: "8px 26px 18px", borderLeft: `1px solid ${C.line}` }}>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: 2, color: C.accent, padding: "14px 0 2px" }}>SOUND</div>
            {!aiFlow && <div style={{ paddingTop: 10 }}>
              {head(<>대본 <span style={{ fontSize: 12.5, color: C.dim, fontWeight: 600 }}>· 고치려면 [이전]</span></>)}
              <div style={{ maxHeight: 280, overflowY: "auto", padding: "8px 12px", border: `1px solid ${C.line}`, borderRadius: 6, background: C.field, fontSize: 13.5, lineHeight: 1.7 }}>
                {scenes.map((ls, k) => (
                  <div key={k} style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 800, color: C.dim }}>씬 {k + 1}</div>
                    <div>{ls.join(" ")}</div>
                  </div>
                ))}
              </div>
            </div>}
            <div style={{ ...row, flexWrap: "wrap" }}>
              <span style={{ flex: 1 }}>{head("AI 목소리", true)}</span>
              <Toggle on={voiceOn} onChange={setVoiceOn} />
              {voiceOn && (
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
                  {/* 목록 대신 — 고른 성우 얼굴 카드, 누르면 얼굴 카드 창 */}
                  {(() => {
                    const v = findVoice(voiceId);
                    return (
                      <button type="button" onClick={() => setVoicePick(true)} title="눌러서 목소리 바꾸기"
                        style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 10, borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
                        {v && <VoiceFace id={v.id} name={v.name} size={56} />}
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: "block", fontSize: 17, fontWeight: 800 }}>{v?.name || "목소리"}</span>
                          {v && <span style={{ display: "block", fontSize: 14, color: C.sub, marginTop: 3 }}>{v.kind}{"age" in v && "mood" in v ? ` · ${v.age} · ${v.mood}` : ""}</span>}
                        </span>
                        <span role="button" tabIndex={0} title="성우 견본 듣기 (무료)" onClick={(e) => { e.stopPropagation(); void playSample(); }}
                          style={{ width: 36, height: 36, borderRadius: 18, flexShrink: 0, border: `1px solid ${C.line2}`, background: smp === "play" ? C.accent : "transparent", color: smp === "play" ? "#fff" : C.text, display: "inline-flex", alignItems: "center", justifyContent: "center", opacity: smp === "busy" ? 0.5 : 1 }}>
                          <Icon name={smp === "play" ? "pause" : "play"} size={15} />
                        </span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: C.sub, display: "inline-flex", alignItems: "center", gap: 4 }}>바꾸기<Icon name="chevron" size={14} /></span>
                      </button>
                    );
                  })()}
                  {voicePick && <VoicePanel initial={{ id: voiceId, speed, emotion }} pickLabel="이 목소리로" targetCount={0}
                    onApply={(o) => { setVoiceId(o.id); setSpeed(o.speed); setEmotion(o.emotion); saveLastVoice({ id: o.id, speed: o.speed, emotion: o.emotion }); setVoicePick(false); }} onClose={() => setVoicePick(false)} />}
                  {/* 일레븐랩스 — 고급 설정 (모델·안정성·유사도·스타일·속도·스피커 부스트) 다 펼쳐서 (2026-10-20 사장님) */}
                  {voiceId.startsWith("el_") && <ElevenDetail voiceId={voiceId} emotion={emotion || "normal"} onEmotion={setEmotion} openFirst />}
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 14, color: C.sub, width: 50 }}>속도</span>
                    <input type="range" min={0.7} max={1.6} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ flex: 1, accentColor: C.accent }} />
                    <span style={{ fontSize: 14, width: 44, textAlign: "right" }}>{speed.toFixed(2)}배</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 14, color: C.sub, width: 50 }}>볼륨</span>
                    <input type="range" min={0} max={1} step={0.05} value={voiceVol} onChange={(e) => setVoiceVol(Number(e.target.value))} style={{ flex: 1, accentColor: C.accent }} />
                    <span style={{ fontSize: 14, width: 44, textAlign: "right" }}>{Math.round(voiceVol * 100)}%</span>
                  </div>
                  <Btn small onClick={() => void previewScript()} disabled={!lineCount || pv === "busy" || !b.voiceSave} style={{ alignSelf: "flex-start" }}
                    title="지금 성우·속도·세부 설정으로 대본 처음 세 문장을 들어 봐요 (저장하지 않음)">
                    <Icon name={pv === "play" ? "pause" : "play"} size={15} />{pv === "busy" ? "만드는 중…" : pv === "play" ? "멈추기" : `내 대본으로 미리 듣기${lineCount > 3 ? " (처음 3문장)" : ""}${/^(el|tc)_/.test(voiceId) ? " · 크레딧 사용" : ""}`}
                  </Btn>
                  {err && <div style={{ fontSize: 13, color: C.danger }}>{err}</div>}
                </div>
              )}
            </div>
            <div style={{ ...row, flexWrap: "wrap" }}>
              <span style={{ flex: 1 }}>{head("배경 음악", true)}</span>
              <Toggle on={musicOn} onChange={setMusicOn} />
              {/* 자동 음소거 — 소리 설정이라 배경 음악과 함께 (2026-10-22 사장님) */}
              <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, margin: "4px 0 8px" }} title="화면에 넣은 영상의 원래 소리를 꺼요 (AI 목소리가 잘 들리게)">
                <span style={{ flex: 1, fontSize: 13.5 }}>자동 음소거 <span style={{ fontSize: 12, color: C.dim }}>· 첨부한 영상의 원래 소리만 끄기 (AI 보이스·배경음악은 그대로)</span></span>
                <Toggle on={autoMute} onChange={setAutoMute} />
              </div>
              {musicOn && <div style={{ width: "100%", display: "flex", gap: 6, flexWrap: "wrap" }}>{MUSIC_MOODS.map((m) => <button key={m} type="button" onClick={() => { setMood(m); if (track?.kind === "lib") setTrack(null); }} style={chip(mood === m && track?.kind !== "mine")}>{m}</button>)}</div>}
              {musicOn && (
                <div style={{ width: "100%", marginTop: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, color: C.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      ♪ {track ? track.label : `${(MUSIC_LIBRARY.find((x) => x.mood === mood) || MUSIC_LIBRARY[0]).label} (분위기 첫 곡)`}
                    </span>
                    <button type="button" onClick={() => { setPickFor(-1); setMusicPick(true); }} style={chip(false)}>곡 직접 고르기</button>
                  </div>
                  {/* 전체 한 곡 / 씬별로 (2026-10-23 사장님) */}
                  <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    {(["all", "scene"] as const).map((k) => <button key={k} type="button" onClick={() => setMusicMode(k)} style={{ ...chip(musicMode === k), height: 30, padding: "0 12px", fontSize: 13 }}>{k === "all" ? "전체 한 곡" : "씬별로"}</button>)}
                  </div>
                  {musicMode === "scene" && (
                    <div style={{ marginTop: 8, border: `1px solid ${C.line}`, borderRadius: 6, maxHeight: 280, overflowY: "auto" }}>
                      {scenes.map((ls, k) => {
                        const m = sceneMusic[k];
                        const val = !m ? "same" : m.kind === "none" ? "none" : m.kind === "mood" ? `mood:${m.mood}` : "track";
                        return (
                          <div key={k} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 8px", borderTop: k ? `1px solid ${C.line}` : "none" }}>
                            <span style={{ flexShrink: 0, width: 38, fontSize: 12, fontWeight: 800, color: C.sub }}>씬 {k + 1}</span>
                            <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: C.dim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={ls.join(" ")}>{ls[0]}</span>
                            <select value={val} onChange={(e) => { const v = e.target.value; setSceneMusic((l) => { const n = [...l]; n[k] = v === "same" ? undefined : v === "none" ? { kind: "none" } : v.startsWith("mood:") ? { kind: "mood", mood: v.slice(5) } : n[k]; return n; }); }}
                              style={{ ...input, width: 150, height: 30, fontSize: 12.5, padding: "0 6px" }}>
                              <option value="same">{k ? "앞 씬과 같게" : "위 전체 설정"}</option>
                              {MUSIC_MOODS.map((md) => <option key={md} value={`mood:${md}`}>{md}</option>)}
                              {m?.kind === "track" && <option value="track">♪ {m.track.label}</option>}
                              <option value="none">음악 없음</option>
                            </select>
                            <button type="button" title="이 씬 곡 직접 고르기" onClick={() => { setPickFor(k); setMusicPick(true); }} style={{ ...chip(m?.kind === "track"), height: 30, padding: "0 8px", fontSize: 12 }}>곡</button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {musicPick && (
                    // 편집 화면과 같은 [배경 음악] 칸 — 공실뉴스 음악 · 내 음악 · 무료 음악 사이트 (고르기만, 담는 건 [완료] 때)
                    <div onClick={() => setMusicPick(false)} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.55)", display: "flex", justifyContent: "flex-end" }}>
                      <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", height: "100%" }}>
                        <MusicPanel project={{ dir: "" } as Project} current={track ? ({ name: track.label } as Layer) : null} rangeText="" onPick={() => {}} onClose={() => setMusicPick(false)}
                          choose={(c) => { const t = { kind: c.kind, id: c.id, label: c.name }; if (pickFor >= 0) setSceneMusic((l) => { const n = [...l]; n[pickFor] = { kind: "track", track: t }; return n; }); else setTrack(t); setMusicPick(false); }} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
  );

  return (
    <Modal steps={steps} step={stepIdx} onClose={scriptOnly ? undefined : onCancel} width={1440} footer={footer}>
      {step === 0 && (
        <div style={{ padding: "22px 28px" }}>
          <div style={{ fontSize: 20, fontWeight: 800, textAlign: "center", marginBottom: 18 }}>원하는 영상 스타일을 고르세요</div>
          <button type="button" onClick={() => { pickStyle(null); setStep(1); }}
            style={{ width: "100%", height: 64, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 17, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>
            스타일 없이 바로 시작하기
          </button>
          <div style={{ ...label, margin: "22px 0 10px" }}>추천 스타일</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            {STYLES.map((s) => (
              <button key={s.id} type="button" onClick={() => pickStyle(s)}
                style={{ textAlign: "left", padding: "18px 18px", borderRadius: 6, border: `1px solid ${style?.id === s.id ? C.accent : C.line2}`, background: style?.id === s.id ? C.accentDim : C.card, color: C.text, cursor: "pointer", fontFamily: FONT }}>
                <Icon name={s.icon} size={26} />
                <div style={{ fontSize: 17, fontWeight: 800, marginTop: 12 }}>{s.name}</div>
                <div style={{ fontSize: 14, color: C.sub, marginTop: 4, lineHeight: 1.5 }}>{s.desc}</div>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 16 }}><Hint>스타일을 누른 뒤 아래 [다음]을 누르세요. 스타일마다 대본 말투·목소리·음악이 정해져 있어요.</Hint></div>
        </div>
      )}

      {step === 1 && (
        <div style={{ display: "flex", minHeight: "calc(92vh - 160px)" }}>
          <div style={{ width: 480, flexShrink: 0, padding: "22px 26px", borderRight: `1px solid ${C.line}`, display: "flex", flexDirection: "column", gap: 18 }}>
            {/* 순서대로 번호 (2026-10-20 사장님) — 갈래마다 칸이 달라 번호는 그리는 차례로 매긴다 */}
            <div>
            {head("무엇으로 쓸까요")}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {REALTY && <button type="button" onClick={() => { setSrc("vacancy"); loadVacs(); setPurpose(purpose); }} style={chip(src === "vacancy")}>매물 소개</button>}
              {REALTY && <button type="button" onClick={() => setSrc("market")} style={chip(src === "market")} title="국토부 실거래가로 단지 시세 대본">단지/시세</button>}
              <button type="button" onClick={() => { setSrc("news"); setNewsPurpose(newsPurpose); if (!arts) void loadArts(""); }} style={chip(src === "news")}>뉴스 기사</button>
              <button type="button" onClick={() => setSrc("topic")} style={chip(src === "topic")}>자유 주제</button>
              {/* [공실뉴스] — 인사말 · 에피소드 1·2 (+ 추가) · 맺음말로 쓰는 정기 뉴스 (2026-10-23 사장님) */}
              {/* [대본 작성] 메뉴에선 뺌 (2026-12-17 사장님: "대본작성에서 공실뉴스 없애줘") — 예전에 공실뉴스로 쓰던 초안을 열었을 때만 보인다 */}
              {REALTY && (!scriptOnly || src === "episodes") && <button type="button" onClick={() => { setSrc("episodes"); loadVacs(); if (!arts) void loadArts(""); }} style={chip(src === "episodes")} title="인사말 · 에피소드 · 맺음말 — 주제를 적거나 매물·기사를 고르면 짧은 단락으로 써요">공실뉴스</button>}
            </div>
            </div>
            {src === "vacancy" && (
              <div>
                {head("공실 고르기")}
                <div style={{ display: "flex", gap: 6 }}>
                  <select value={vacId} onFocus={loadVacs} onChange={(e) => chooseVac(e.target.value)} style={{ ...input, fontSize: 14, flex: 1, minWidth: 0 }}>
                    <option value="">{vacs === null ? "내 공실 불러오는 중…" : `공실을 고르세요 (${vacs.length}개)`}</option>
                    {(vacs || []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                  </select>
                  <Btn onClick={openGongsil} title="공실열람을 새 창으로 열어요 (공실을 골랐으면 그 공실)"><Icon name="open" size={15} />공실열람</Btn>
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                  <input value={vacNo} onChange={(e) => setVacNo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && vacNo.trim()) void findByNo(); }}
                    placeholder="번호로 찾기 — 공실번호 (88633) · 경매 관리번호 (2026-18154-001)" style={{ ...input, fontSize: 13.5, height: 38, flex: 1, minWidth: 0 }} />
                  <Btn onClick={() => void findByNo()} disabled={!vacNo.trim()}><Icon name="search" size={15} />찾기</Btn>
                </div>
                {vacInfo && <div style={{ fontSize: 13.5, color: C.sub, marginTop: 6 }}>사진 {vacInfo.photos.length}장을 PC에 받아 뒀어요. 가격·면적은 등록된 값 그대로 써요.</div>}
                {vacInfo && <CapStrip items={vacInfo.shots || []} busy={false} label="공실열람 검증·지도·로드뷰 화면" />}
                <div style={{ height: 18 }} />
                {head("용도")}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {PURPOSES.map((x) => <button key={x.id} type="button" onClick={() => setPurpose(x.id)} style={{ ...chip(purpose === x.id), height: 34 }}>{x.name}</button>)}
                </div>
                <div style={{ fontSize: 12.5, color: C.dim, marginTop: 5 }}>{PURPOSES.find((x) => x.id === purpose)?.hint}{PURPOSES.find((x) => x.id === purpose)?.ratio ? ` · 화면 ${PURPOSES.find((x) => x.id === purpose)?.ratio}` : ""}</div>
                {yt && (
                  <div style={{ marginTop: 10, padding: 12, borderRadius: 6, border: `1px solid ${C.accent}`, background: C.accentDim }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800 }}>이 공실은 유튜브 대본이 있어요</div>
                    <div style={{ fontSize: 13, color: C.sub, marginTop: 4, lineHeight: 1.5 }}>「{yt.title}」 · 약 {Math.round(yt.seconds)}초 — 다시 쓰지 않고 가져올 수 있어요 (AI 이용 횟수 안 써요)</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                      <Btn small primary onClick={takeYt}><Icon name="plus" size={15} />그대로 가져오기</Btn>
                      <Btn small onClick={() => void write(undefined, true)} disabled={Boolean(writing)} title="유튜브 대본을 바탕으로 고른 용도에 맞게 다시 써요 (AI 사용)"><Icon name="pen" size={15} />{PURPOSES.find((x) => x.id === purpose)?.name} 용도로 고쳐 쓰기</Btn>
                    </div>
                  </div>
                )}
              </div>
            )}
            {src === "news" && (
              <div>
                {head("기사 고르기")}
                <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                  <button type="button" onClick={() => setNewsFrom("gongsil")} style={{ ...chip(newsFrom === "gongsil"), height: 32 }}>공실뉴스 기사</button>
                  <button type="button" onClick={() => setNewsFrom("naver")} style={{ ...chip(newsFrom === "naver"), height: 32 }}>뉴스 주소</button>
                  <button type="button" onClick={() => setNewsFrom("press")} style={{ ...chip(newsFrom === "press"), height: 32 }}>보도자료</button>
                </div>
                {newsFrom === "gongsil" ? (
                  <>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input value={artQ} onChange={(e) => setArtQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void loadArts(); }} placeholder="기사 찾기 (제목) · 또는 기사 주소 붙여넣기" style={{ ...input, fontSize: 13.5, height: 38, flex: 1, minWidth: 0 }} />
                      <Btn onClick={() => (/^https?:\/\//i.test(artQ.trim()) ? void takeNews("url", artQ.trim()) : void loadArts())}><Icon name="search" size={15} />찾기</Btn>
                    </div>
                    <div style={{ marginTop: 6, maxHeight: 168, overflowY: "auto", border: `1px solid ${C.line}`, borderRadius: 6 }}>
                      {arts === null ? <div style={{ padding: 10, fontSize: 13, color: C.dim }}>기사 목록을 불러오는 중…</div>
                        : !arts.length ? <div style={{ padding: 10, fontSize: 13, color: C.dim }}>찾은 기사가 없어요</div>
                        : arts.map((a) => (
                          <button key={a.id} type="button" onClick={() => void takeNews("article", a.id)} title={a.title}
                            style={{ display: "block", width: "100%", textAlign: "left", padding: "7px 10px", border: "none", borderBottom: `1px solid ${C.line}`, background: news?.title === a.title ? C.accentDim : "transparent", color: C.text, fontFamily: FONT, cursor: "pointer" }}>
                            <div style={{ fontSize: 13.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.title}</div>
                            <div style={{ fontSize: 12, color: C.dim, marginTop: 2 }}>{a.date} · {a.author}</div>
                          </button>
                        ))}
                    </div>
                  </>
                ) : newsFrom === "press" ? (
                  <>
                    {PRESS_SITES.map((g) => (
                      <div key={g.group} style={{ display: "flex", flexWrap: "wrap", gap: 5, alignItems: "center", marginBottom: 6 }}>
                        <span style={{ width: 62, flexShrink: 0, fontSize: 12.5, fontWeight: 800, color: C.sub }}>{g.group}</span>
                        {g.items.map((x) => (
                          <button key={x.url} type="button" onClick={() => openSite(x.url)} title={`${x.name} 보도자료 열기 — ${x.url}`}
                            style={{ height: 28, padding: "0 9px", borderRadius: 14, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{x.name} ↗</button>
                        ))}
                      </div>
                    ))}
                    <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                      <input value={newsUrl} onChange={(e) => setNewsUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newsUrl.trim()) void takeNews("url", newsUrl.trim()); }} placeholder="보도자료 주소 붙여넣기 (https://…)" style={{ ...input, fontSize: 13.5, height: 38, flex: 1, minWidth: 0 }} />
                      <Btn onClick={() => void takeNews("url", newsUrl.trim())} disabled={!newsUrl.trim() || Boolean(writing)}>가져오기</Btn>
                    </div>
                    {columnBridge() && <div style={{ marginTop: 6 }}><Btn small onClick={() => void takeNews("grab")} disabled={Boolean(writing)} title="전용 크롬에서 보고 있는 보도자료를 가져와요">지금 보는 보도자료 가져오기</Btn></div>}
                    <div style={{ fontSize: 12, color: C.dim, marginTop: 6, lineHeight: 1.5 }}>사이트를 누르면 전용 크롬에 열려요. 보도자료 한 건을 연 뒤 [지금 보는 보도자료 가져오기]를 누르세요.</div>
                  </>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input value={newsUrl} onChange={(e) => setNewsUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newsUrl.trim()) void takeNews("url", newsUrl.trim()); }} placeholder="뉴스·블로그 주소 붙여넣기 (네이버 뉴스 · 언론사 · 블로그 https://…)" style={{ ...input, fontSize: 13.5, height: 38, flex: 1, minWidth: 0 }} />
                      <Btn onClick={() => void takeNews("url", newsUrl.trim())} disabled={!newsUrl.trim() || Boolean(writing)}>가져오기</Btn>
                    </div>
                    {columnBridge() && (
                      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                        <Btn small onClick={() => void columnBridge()!.openNews().catch((e) => setErr(errText(e)))}><Icon name="open" size={14} />네이버 뉴스 열기</Btn>
                        <Btn small onClick={() => void takeNews("grab")} disabled={Boolean(writing)} title="전용 크롬에서 보고 있는 기사를 가져와요">지금 보는 뉴스 가져오기</Btn>
                      </div>
                    )}
                  </>
                )}
                {news && (
                  <div style={{ marginTop: 10, padding: 10, borderRadius: 6, border: `1px solid ${C.accent}`, background: C.accentDim }}>
                    <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.4 }}>{news.title}</div>
                    <div style={{ fontSize: 12.5, color: C.sub, marginTop: 3 }}>{[news.publisher, news.publishedAt].filter(Boolean).join(" · ")} · 본문 {news.body.length.toLocaleString()}자 — 문장은 새로 쓰고 사실만 살려요</div>
                    <CapStrip items={caps} busy={capping} />
                  </div>
                )}
                <div style={{ height: 18 }} />
                {head("용도")}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {NEWS_PURPOSES.map((x) => <button key={x.id} type="button" onClick={() => setNewsPurpose(x.id)} style={{ ...chip(newsPurpose === x.id), height: 34 }}>{x.name}</button>)}
                </div>
                <div style={{ fontSize: 12.5, color: C.dim, marginTop: 5 }}>{NEWS_PURPOSES.find((x) => x.id === newsPurpose)?.hint}</div>
              </div>
            )}
            {(
              <>
                {src === "episodes" && (
                  <div>
                    {head("뉴스 이름")}
                    <input value={newsNameNow} onChange={(e) => setNewsName(e.target.value)} placeholder="예: 빌드온 뉴스" style={input} />
                    <div style={{ fontSize: 12.5, color: C.dim, marginTop: 5 }}>사무소 이름으로 저절로 넣었어요. 마음대로 고쳐도 돼요.</div>
                    <div style={{ height: 14 }} />
                    {head("소개 한 줄")}
                    <input value={taglineNow} onChange={(e) => setTagline(e.target.value)} placeholder="예: 2026년 10월 첫째주 뉴스" style={input} />
                    <div style={{ fontSize: 12.5, color: C.dim, marginTop: 5 }}>인사말에서 「{taglineNow || "…"}입니다」로 소개해요.</div>
                    <div style={{ height: 14 }} />
                    {head(<>인사말 <span style={{ color: C.dim, fontWeight: 600 }}>(선택)</span></>)}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 6 }}>
                      {greetings().map((g) => (
                        <button key={g.name} type="button" title={g.text} onClick={() => setIntroReq(introReq === g.text ? "" : g.text)}
                          style={{ ...chip(introReq === g.text), height: 28, padding: "0 10px", fontSize: 12.5 }}>{g.name}</button>
                      ))}
                    </div>
                    <input value={introReq} onChange={(e) => setIntroReq(e.target.value)} placeholder="위에서 고르거나 직접 적기 (예: 가을 인사로 시작)" style={input} />
                    <div style={{ height: 14 }} />
                    {head("에피소드 — 주제를 적거나 매물·기사를 고르면 짧은 단락으로 써요")}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {episodes.map((e, i) => (
                        <div key={i} style={{ display: "flex", gap: 6, alignItems: "flex-start", padding: "8px 0", borderTop: i ? `1px solid ${C.line}` : "none" }}>
                          <span style={{ flexShrink: 0, width: 26, height: 26, marginTop: 4, borderRadius: 13, background: C.accent, color: "#fff", fontSize: 12.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                            <div style={{ display: "flex", gap: 4 }}>
                              {([["topic", "주제"], ["vacancy", "매물 소개"], ["market", "단지 시세"], ["article", "공실뉴스 기사"], ["url", "뉴스 주소"]] as const).map(([k, n]) => (
                                <button key={k} type="button" onClick={() => setEp(i, { kind: k, ref: "", mkt: null, mktErr: "", pick: 0 })} style={{ ...chip(e.kind === k), height: 28, padding: "0 10px", fontSize: 12.5 }}>{n}</button>
                              ))}
                            </div>
                            {e.kind === "vacancy" && (
                              <select value={e.ref} onFocus={loadVacs} onChange={(ev) => setEp(i, { ref: ev.target.value })} style={{ ...input, fontSize: 13.5, height: 36 }}>
                                <option value="">{vacs === null ? "내 공실 불러오는 중…" : `공실을 고르세요 (${vacs.length}개)`}</option>
                                {(vacs || []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                              </select>
                            )}
                            {e.kind === "article" && (
                              <select value={e.ref} onFocus={() => { if (!arts) void loadArts(""); }} onChange={(ev) => setEp(i, { ref: ev.target.value })} style={{ ...input, fontSize: 13.5, height: 36 }}>
                                <option value="">{arts === null ? "기사 목록 불러오는 중…" : `공실뉴스 기사를 고르세요 (${arts.length}개)`}</option>
                                {(arts || []).map((a) => <option key={a.id} value={a.id}>{a.title} · {a.date}</option>)}
                              </select>
                            )}
                            {e.kind === "market" && (
                              <>
                                <div style={{ display: "flex", gap: 6 }}>
                                  <input value={e.ref} onChange={(ev) => setEp(i, { ref: ev.target.value, mkt: null, mktErr: "", pick: 0 })} onKeyDown={(ev) => { if (ev.key === "Enter") void findMarket(i, e.ref); }}
                                    placeholder="아파트 단지 이름 — 예: 논현 두산위브 1차, 대치 은마" style={{ ...input, fontSize: 13.5, height: 36, flex: 1, minWidth: 0 }} />
                                  <Btn small onClick={() => void findMarket(i, e.ref)} disabled={e.ref.trim().length < 2}><Icon name="search" size={14} />찾기</Btn>
                                </div>
                                {e.mkt && e.mkt.candidates.length > 1 && (
                                  <select value={e.pick || 0} onChange={(ev) => void findMarket(i, e.ref, Number(ev.target.value))} style={{ ...input, fontSize: 13, height: 34 }}>
                                    {e.mkt.candidates.map((c, k) => <option key={k} value={k}>{c.name} · {c.address}</option>)}
                                  </select>
                                )}
                                {e.mkt ? (
                                  <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.5 }}>
                                    <b style={{ color: C.text }}>{e.mkt.complexName || e.mkt.target.name}</b> · 최근 12개월 매매 {e.mkt.summary.tradeCount}건
                                    {e.mkt.summary.areas.slice(0, 2).map((a) => a.latest && <span key={a.areaKey}> · 전용 약 {a.pyeong}평 최근 {wonText(a.latest.price)} ({a.latest.date.slice(0, 7)})</span>)}
                                    <div style={{ color: C.dim }}>국토교통부 실거래가 신고 기준 — 대본에는 이 숫자만 들어가요</div>
                                  </div>
                                ) : e.mktErr ? <div style={{ fontSize: 12.5, color: e.mktErr === "불러오는 중…" ? C.sub : "#dc2626" }}>{e.mktErr}</div>
                                  : <div style={{ fontSize: 12, color: C.dim }}>[찾기]를 누르면 국토부 실거래가로 최근 매매·전세 숫자를 불러와요</div>}
                              </>
                            )}
                            {e.kind === "url" && (
                              <input value={e.ref} onChange={(ev) => setEp(i, { ref: ev.target.value })} placeholder="뉴스 기사 주소 붙여넣기 (정치·경제·연예·스포츠 무엇이든)" style={{ ...input, fontSize: 13.5, height: 36 }} />
                            )}
                            <textarea value={e.text} rows={e.kind === "topic" ? 2 : 1} onChange={(ev) => setEp(i, { text: ev.target.value })}
                              placeholder={e.kind === "topic" ? (["예: 논현동 이번 달 아파트 시세 — 매매·전세 흐름", "예: 이번 주 프로야구 한국시리즈 결과", "예: 11월 첫째 주 토요일 사무소 상담회"][i] || "무엇이든 — 시세·정치·연예·스포츠·동네 소식") : "덧붙일 말 (선택) — 예: 신혼부부에게 추천"}
                              style={{ ...input, height: "auto", padding: 8, lineHeight: 1.45, resize: "vertical", fontSize: 14 }} />
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <Btn small onClick={async () => { try { const got = await b.lib.pick({ kinds: "media" }); if (got.length) setEp(i, { media: [...(e.media || []), ...got.filter((g) => !(e.media || []).some((x) => x.id === g.id))] }); } catch (er) { setErr(errText(er)); } }}
                                title="이 에피소드 화면에 쓸 사진·영상 (PC)"><Icon name="image" size={14} />사진·영상 넣기</Btn>
                              {charMode === "each" && useChars && (
                                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12.5, color: C.sub }}>
                                  <input type="number" min={50} max={2000} step={50} value={e.chars || 200} onChange={(ev) => setEp(i, { chars: Number(ev.target.value) || 200 })} style={{ ...input, width: 72, height: 30, fontSize: 13, textAlign: "right" }} />자
                                </span>
                              )}
                            </div>
                            {(e.media || []).length > 0 && (
                              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                                {(e.media || []).map((x) => (
                                  <div key={x.id} style={{ position: "relative", width: 60, height: 38, borderRadius: 4, overflow: "hidden", background: "#000" }}>
                                    {x.thumb && <img src={x.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                                    <button type="button" onClick={() => setEp(i, { media: (e.media || []).filter((y) => y.id !== x.id) })} title="빼기" style={{ position: "absolute", right: 1, top: 1, width: 15, height: 15, borderRadius: 8, border: 0, background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: 9, cursor: "pointer", padding: 0 }}>✕</button>
                                  </div>
                                ))}
                                <span style={{ alignSelf: "center", fontSize: 12, color: C.dim }}>{(e.media || []).length}개 — 이 에피소드 화면에 차례로</span>
                              </div>
                            )}
                          </div>
                          <button type="button" title="이 에피소드 빼기" disabled={episodes.length <= 1} onClick={() => setEpisodes((l) => l.filter((_, k) => k !== i))}
                            style={{ flexShrink: 0, width: 30, height: 30, marginTop: 2, border: 0, borderRadius: 6, background: "transparent", color: C.dim, cursor: episodes.length <= 1 ? "default" : "pointer", opacity: episodes.length <= 1 ? 0.4 : 1 }}><Icon name="close" size={14} /></button>
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: 8 }}><Btn small onClick={() => setEpisodes((l) => [...l, { kind: "topic", text: "", ref: "" }])} disabled={episodes.length >= 8}><Icon name="plus" size={14} />에피소드 추가</Btn></div>
                    <div style={{ height: 14 }} />
                    {head(<>맺음말 <span style={{ color: C.dim, fontWeight: 600 }}>(선택)</span></>)}
                    <input value={outroReq} onChange={(e) => setOutroReq(e.target.value)} placeholder="예: 문의는 언제든 사무소로" style={input} />
                  </div>
                )}
                {src === "market" && (
                  <div>
                    {head("단지 찾기")}
                    <div style={{ display: "flex", gap: 6 }}>
                      <input value={mktQ} onChange={(e) => { setMktQ(e.target.value); setMkt({ d: null, err: "", pick: 0 }); }} onKeyDown={(e) => { if (e.key === "Enter") void findMkt(mktQ); }}
                        placeholder="아파트·오피스텔 단지 이름 — 예: 아크로힐스논현, 대치 은마" style={{ ...input, flex: 1, minWidth: 0 }} />
                      <Btn onClick={() => void findMkt(mktQ)} disabled={mktQ.trim().length < 2}><Icon name="search" size={15} />찾기</Btn>
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <Btn small onClick={openAptPick} title="공실열람 지도를 새 창으로 열어요 — 단지를 누르고 [이 단지로 대본 쓰기]를 누르면 여기로 와요"><Icon name="open" size={14} />공실열람에서 단지 고르기</Btn>
                    </div>
                    {mkt.d && mkt.d.candidates.length > 1 && (
                      <select value={mkt.pick || 0} onChange={(e) => void findMkt(mktQ, Number(e.target.value))} style={{ ...input, marginTop: 6 }}>
                        {mkt.d.candidates.map((c, k) => <option key={k} value={k}>{c.name} · {c.address}</option>)}
                      </select>
                    )}
                    {mkt.d ? (
                      <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.55, marginTop: 6 }}>
                        <b style={{ color: C.text }}>{mkt.d.complexName || mkt.d.target.name}</b> · 최근 12개월 매매 {mkt.d.summary.tradeCount}건
                        {mkt.d.summary.areas.slice(0, 3).map((a) => a.latest && <span key={a.areaKey}> · 전용 약 {a.pyeong}평 최근 {wonText(a.latest.price)} ({a.latest.date.slice(0, 7)})</span>)}
                        <div style={{ color: C.dim }}>국토교통부 실거래가 신고 기준 — 대본에는 이 숫자만 들어가요</div>
                        {(mktCapping || mktCaps.length > 0) && <div style={{ marginTop: 8 }}><CapStrip items={mktCaps} busy={mktCapping} label="단지 시세 화면" /></div>}
                      </div>
                    ) : mkt.err ? <div style={{ fontSize: 13, marginTop: 6, color: mkt.err === "불러오는 중…" ? C.sub : C.danger }}>{mkt.err}</div>
                      : <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>[찾기]를 누르면 국토부 실거래가로 최근 매매·전세 숫자를 불러와요</div>}
                  </div>
                )}
                {src === "topic" && (
                  <div>
                    {head("영상 종류")}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                      {GENRES.map((g) => <button key={g.id} type="button" onClick={() => pickGenre(g.id)} title={g.desc} style={{ ...chip(genre === g.id), height: 32, padding: "0 11px", fontSize: 13 }}>{g.name}</button>)}
                    </div>
                    {genre && (
                      <div style={{ marginBottom: 14 }}>
                        {!trend ? (
                          <button type="button" onClick={() => void loadTrend(7, (GENRES.find((x) => x.id === genre)?.chars || 0) <= 300 ? "shorts" : "long")}
                            style={{ ...chip(false), height: 34, padding: "0 12px", fontSize: 13.5, borderColor: "#f97316", color: "#c2410c" }}>🔥 요즘 뜨는 주제 보기</button>
                        ) : (
                          <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: 10 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 8, flexWrap: "wrap" }}>
                              <b style={{ fontSize: 13.5, color: "#c2410c", marginRight: 4 }}>🔥 요즘 뜨는 주제</b>
                              {([7, 30] as const).map((d) => <button key={d} type="button" onClick={() => void loadTrend(d, trend.form)} style={{ ...chip(trend.days === d), height: 26, padding: "0 8px", fontSize: 12 }}>{d}일</button>)}
                              {(["shorts", "long"] as const).map((fm) => <button key={fm} type="button" onClick={() => void loadTrend(trend.days, fm)} style={{ ...chip(trend.form === fm), height: 26, padding: "0 8px", fontSize: 12 }}>{fm === "shorts" ? "쇼츠" : "긴 영상"}</button>)}
                              <button type="button" onClick={() => setTrend(null)} style={{ marginLeft: "auto", border: 0, background: "none", color: C.dim, cursor: "pointer", fontSize: 15 }}>✕</button>
                            </div>
                            <div style={{ maxHeight: 300, overflowY: "auto" }}>
                              {trend.topics === null ? <div style={{ padding: 10, fontSize: 13, color: C.dim }}>요즘 뜨는 주제를 불러오는 중… (처음엔 20초쯤 걸려요)</div>
                                : !trend.topics.length ? <div style={{ padding: 10, fontSize: 13, color: trend.error ? C.danger : C.dim }}>{trend.error || "찾은 주제가 없어요."}</div>
                                : trend.topics.map((t, i) => (
                                  <div key={i} style={{ padding: "8px 4px", borderBottom: `1px solid ${C.line}` }}>
                                    <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
                                      <b style={{ fontSize: 13, color: "#c2410c", minWidth: 18 }}>{i + 1}.</b>
                                      <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{t.topic}</div>
                                        <div style={{ fontSize: 12, color: C.dim, marginTop: 2 }}>{t.why ? `${t.why} · ` : ""}비슷한 영상 {t.videos.length}개 · 조회수 {fmtViews(t.views)}</div>
                                        <div style={{ display: "flex", gap: 5, marginTop: 5 }}>
                                          <button type="button" disabled={Boolean(writing)} onClick={() => useTrend(t)} style={{ ...chip(true), height: 26, padding: "0 9px", fontSize: 12 }}>이 주제로 쓰기</button>
                                          <button type="button" onClick={() => setTrend({ ...trend, open: trend.open === i ? undefined : i })} style={{ ...chip(false), height: 26, padding: "0 9px", fontSize: 12 }}>영상 보기 {trend.open === i ? "▴" : "▾"}</button>
                                        </div>
                                        {trend.open === i && t.videos.map((v) => (
                                          <button key={v.id} type="button" onClick={() => openSite(`https://www.youtube.com/watch?v=${v.id}`)} title={v.title}
                                            style={{ display: "flex", gap: 8, width: "100%", textAlign: "left", marginTop: 6, padding: 0, border: 0, background: "none", cursor: "pointer" }}>
                                            <img src={v.thumb} alt="" style={{ width: 96, height: 54, objectFit: "cover", borderRadius: 4, flexShrink: 0 }} />
                                            <span style={{ minWidth: 0 }}>
                                              <span style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.title}</span>
                                              <span style={{ display: "block", fontSize: 11.5, color: C.dim }}>{v.channel} · 조회수 {fmtViews(v.views)} · {v.publishedAt.slice(0, 10)}</span>
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                            </div>
                            {trend.at && trend.topics?.length ? <div style={{ fontSize: 11.5, color: C.dim, marginTop: 6 }}>최근 {trend.days}일 한국 유튜브 조회수 기준 · 6시간마다 새로 고침 · 마지막 {new Date(trend.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" })}</div> : null}
                          </div>
                        )}
                      </div>
                    )}
                    {head("주제")}
                    <input value={topic} onChange={(e) => { const v = e.target.value; const u = v.trim(); if (/^https?:\/\/\S+$/i.test(u) && !writing) { setTopic(""); goLink(u); } else setTopic(v); }} placeholder={`${GENRES.find((x) => x.id === genre)?.ex || "예: 전세 계약할 때 꼭 확인할 것"} · 링크를 붙여 넣으면 저절로 써요`} style={input} />
                    <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>뉴스·보도자료·블로그 주소(https://…)를 붙여 넣으면 그 글을 읽고 대본까지 바로 써요</div>
                  </div>
                )}
                <div>
                  {head(<>문체 <span style={{ color: C.dim, fontWeight: 600 }}>(선택 — 안 고르면 용도에 맞게)</span></>)}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                    {TONES.map((t) => (
                      <button key={t.id} type="button" onClick={() => setTone(tone === t.id ? "" : t.id)} title={t.prompt}
                        style={{ ...chip(tone === t.id), height: "auto", padding: "8px 10px", textAlign: "left", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                        <span>{t.name}</span><span style={{ fontSize: 11.5, fontWeight: 600, opacity: 0.75, lineHeight: 1.35 }}>{t.desc}</span>
                      </button>
                    ))}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: C.sub, marginRight: 2 }}>첫 3초</span>
                    {HOOKS.map((h) => <button key={h.id} type="button" onClick={() => setHook(hook === h.id ? "" : h.id)} title={h.prompt} style={{ ...chip(hook === h.id), height: 30, padding: "0 10px", fontSize: 12.5 }}>{h.name}</button>)}
                  </div>
                </div>
                <div>
                  {head(<>대본 요청 <span style={{ color: C.dim, fontWeight: 600 }}>(선택)</span></>)}
                  <textarea value={request} onChange={(e) => setRequest(e.target.value)} rows={3} placeholder="말투·보는 사람·꼭 넣을 내용 (예: 신혼부부에게, 친근하게)" style={{ ...input, height: "auto", padding: 10, lineHeight: 1.5, resize: "vertical" }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ flex: 1 }}>{head("영상 길이 · 글자 수", true)}</span>
                  {src === "episodes" && (["total", "each"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => setCharMode(k)} disabled={!useChars} style={{ ...chip(charMode === k), height: 30, padding: "0 10px", fontSize: 12.5 }}>{k === "total" ? "전체" : "에피소드별"}</button>
                  ))}
                  <Toggle on={useChars} onChange={setUseChars} />
                  {src === "episodes" && charMode === "each" ? (
                    <span style={{ fontSize: 13, color: C.sub, whiteSpace: "nowrap" }}>합 {episodes.filter(epReady).reduce((n, e) => n + (e.chars || 200), 0) + 250}자</span>
                  ) : (<>
                  <input type="number" min={100} max={5000} step={50} value={chars} onChange={(e) => setChars(Number(e.target.value))} disabled={!useChars} style={{ ...input, width: 96, textAlign: "right" }} />
                  <span style={{ fontSize: 14, color: C.sub }}>자</span>
                  </>)}
                </div>
                {/* 길이로 고르기 — 짧게·중간·길게 (2026-10-23 사장님). 성우가 1초에 약 5자(띄어쓰기 빼고) 읽는 것으로 글자 수를 정한다 */}
                {useChars && !(src === "episodes" && charMode === "each") && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5, marginTop: -8 }}>
                    {DURATIONS.map((x) => {
                      const on = chars === x.chars;
                      return <button key={x.sec} type="button" onClick={() => setChars(x.chars)} title={`${x.use} · 약 ${x.chars}자`} style={{ ...chip(on), height: 34, padding: "0 4px", fontSize: 13 }}>{x.name}</button>;
                    })}
                  </div>
                )}
                {useChars && <div style={{ fontSize: 12.5, color: C.dim, marginTop: -4, lineHeight: 1.5 }}>{chars}자 ≈ 영상 약 {chars >= 300 ? `${Math.floor(chars / 300)}분 ${Math.round((chars % 300) / 5) ? Math.round((chars % 300) / 5) + "초" : ""}` : `${Math.round(chars / 5)}초`} · {DURATIONS.find((x) => x.chars === chars)?.use || "직접 정한 길이"} <span style={{ opacity: 0.8 }}>(성우 기준 띄어쓰기 빼고 1초에 약 5자)</span></div>}
                <div>{head("쓸 AI")}<AiPick value={aiSel} onChange={setAiSel} list={aiList} noTitle /></div>
                <div>{head("대본 쓰기")}
                <Btn primary onClick={() => void write()} disabled={Boolean(writing) || (src === "topic" && !topic.trim()) || (src === "episodes" && (!episodes.some(epReady) || !newsNameNow.trim())) || (src === "vacancy" && !vacInfo) || (src === "news" && !news) || (src === "market" && mktQ.trim().length < 2)} style={{ height: 52, fontSize: 16.5, width: "100%" }}>
                  <Icon name="pen" size={18} />{aiName}로 대본 쓰기
                </Btn>
                </div>
                {writing && <div style={{ fontSize: 14, color: C.sub }}>{writing}</div>}
              </>
            )}
            {src === "topic" && <Hint>대본이 이미 있으면 AI 없이 오른쪽 칸에 바로 쓰거나 붙여 넣어도 돼요. 빈 줄로 나누면 씬이 나뉘고, 문장마다 클립이 돼요.</Hint>}
            {err && <div style={{ fontSize: 14, color: C.danger, lineHeight: 1.5 }}>{err}</div>}
          </div>
          <div style={{ flex: 1, padding: "22px 26px", display: "flex", flexDirection: "column" }}>
            {head(scriptOnly ? "대본 확인·고치기 — 고르고 오른쪽 클릭하면 그 부분만 다시 써요" : "대본 확인·고치기 — 다 되면 아래에서 만드는 방식을 고르세요")}
            <textarea value={script} onChange={(e) => setScript(e.target.value)}
              onPaste={(e) => {
                // ChatGPT·Gemini 창의 대본 답(JSON — {"scenes":[{"title","lines":[{"text"}]}]})을 그대로 붙여 넣으면 대본으로 바꾼다
                const raw = e.clipboardData.getData("text");
                const sc = scriptFromJson(raw);
                if (!sc) return;
                e.preventDefault();
                pushHistory();
                // 고른 곳(커서 자리)에만 넣는다 — 나머지 대본은 그대로 (2026-10-23 사장님: 일부만 바꾸려다 전부 지워짐)
                const ta = e.currentTarget, sa = ta.selectionStart, sz = ta.selectionEnd;
                const text = sc.map((x) => x.lines.map((l, li) => { if (li === 0 && x.title) sceneTitles.current[l.text] = x.title; hints.current[l.text] = { desc: l.desc, keywords: l.keywords, kind: l.kind }; return l.text; }).join("\n")).join("\n\n");
                const before = script.slice(0, sa), after = script.slice(sz);
                // 앞뒤 대본과 빈 줄(씬 나눔) 하나씩 띄우기
                const gapA = before.trim() ? (/\n\s*\n\s*$/.test(before) ? "" : before.endsWith("\n") ? "\n" : "\n\n") : "";
                const gapZ = after.trim() ? (/^\s*\n\s*\n/.test(after) ? "" : "\n\n") : "";
                setScript(before + gapA + text + gapZ + (after.trim() ? (gapZ ? after.replace(/^[ \t]*\n?/, "") : after) : ""));
                setErr("");
              }}
              onContextMenu={(e) => {
                const t = e.currentTarget;
                if (t.selectionEnd - t.selectionStart < 2 || writing) return; // 고른 글이 없으면 평소 메뉴
                e.preventDefault();
                setSelReq("");
                setSelMenu({ x: e.clientX, y: e.clientY, a: t.selectionStart, b: t.selectionEnd });
              }} placeholder="직접 대본을 쓰거나, 왼쪽에서 AI로 쓰기를 눌러 보세요."
              style={{ flex: 1, minHeight: 400, padding: 16, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.field, color: C.text, fontSize: 17, lineHeight: 1.85, fontFamily: FONT, resize: "none", outline: "none" }} />
            {selMenu && (
              <div style={{ position: "fixed", inset: 0, zIndex: 3000 }} onMouseDown={() => setSelMenu(null)}>
                <div onMouseDown={(e) => e.stopPropagation()} style={{ position: "fixed", left: Math.min(selMenu.x, window.innerWidth - 340), top: Math.min(selMenu.y, window.innerHeight - 170), width: 320, padding: 12, borderRadius: 8, background: C.panel2, border: `1px solid ${C.line2}`, boxShadow: "0 10px 30px rgba(0,0,0,0.4)", fontFamily: FONT }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, marginBottom: 6 }}>✎ 고른 부분만 다시 쓰기 <span style={{ fontWeight: 600, color: C.dim }}>({selMenu.b - selMenu.a}자)</span></div>
                  <input autoFocus value={selReq} onChange={(e) => setSelReq(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && selReq.trim()) { const m = selMenu; setSelMenu(null); void rewriteSel(m.a, m.b, selReq); } if (e.key === "Escape") setSelMenu(null); }}
                    placeholder="어떻게 고칠까요? (예: 더 짧게, 친근하게, 숫자는 빼고)" style={{ ...input, height: 38, fontSize: 13.5, width: "100%" }} />
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 7 }}>
                    {["더 짧게", "더 쉽게", "친근하게", "뉴스처럼 또박또박", "다르게 다시"].map((q) => (
                      <button key={q} type="button" onClick={() => { const m = selMenu; setSelMenu(null); void rewriteSel(m.a, m.b, q); }} style={{ ...chip(false), height: 26, padding: "0 9px", fontSize: 12 }}>{q}</button>
                    ))}
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginTop: 9 }}>
                    <Btn small onClick={() => { void navigator.clipboard.writeText(script.slice(selMenu.a, selMenu.b)).catch(() => {}); setSelMenu(null); }}>복사</Btn>
                    <Btn small primary disabled={!selReq.trim()} onClick={() => { const m = selMenu; setSelMenu(null); void rewriteSel(m.a, m.b, selReq); }}><Icon name="pen" size={14} />다시 쓰기</Btn>
                  </div>
                </div>
              </div>
            )}
            {/* 수정 요청 — 대본이 있으면 */}
            {script.trim() && (
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 10 }}>
                <input value={revReq} onChange={(e) => setRevReq(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && revReq.trim() && !writing) { void write(revReq.trim()); setRevReq(""); } }}
                  placeholder="수정 요청 (예: 30초로 짧게, 첫 문장을 궁금하게, 관리비 얘기는 빼 줘)" disabled={Boolean(writing)} style={{ ...input, flex: 1, height: 40, fontSize: 14 }} />
                <Btn primary onClick={() => { void write(revReq.trim()); setRevReq(""); }} disabled={!revReq.trim() || Boolean(writing)}><Icon name="pen" size={15} />다시 쓰기</Btn>
                {history.length > 0 && <Btn onClick={undoScript} disabled={Boolean(writing)} title="바로 앞 대본으로"><Icon name="undo" size={15} />되돌리기</Btn>}
              </div>
            )}
            {writing && script.trim() && <div style={{ fontSize: 13.5, color: C.sub, marginTop: 6 }}>{writing}</div>}
            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 14, marginTop: 8, fontSize: 14, color: C.sub }}>
              {b.saveText && script.trim() && (
                <Btn small onClick={async () => { try { const f = await b.saveText!((projName ?? defaultName).trim() || "대본", script); setTextSaved(f || ""); if (f) setErr(""); } catch (e) { setErr(errText(e)); } }} style={{ marginRight: "auto" }} title="저장할 폴더와 파일 이름을 고르고 .txt 로 저장 (처음은 문서 › 앱 › 대본)">
                  <Icon name="file" size={15} />텍스트로 내려받기
                </Btn>
              )}
              {textSaved && b.showFile && <button type="button" onClick={() => b.showFile(textSaved)} title="저장한 폴더 열기" style={{ border: "none", background: "transparent", color: C.accent, fontSize: 13, fontFamily: FONT, cursor: "pointer", marginRight: "auto", marginLeft: -6, maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>✓ {textSaved.split(/[\\/]/).pop()} 저장됨</button>}
              <span>클립 {lineCount}개</span>
              <span>약 {Math.floor(seconds / 60) ? `${Math.floor(seconds / 60)}분 ` : ""}{Math.round(seconds % 60)}초</span>
              <span>{script.length.toLocaleString()} / 10,000자</span>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: "flex", minHeight: 520 }}>
          <div style={{ flex: 1, minWidth: 380, padding: "8px 26px 18px", borderRight: `1px solid ${C.line}` }}>
            {/* 화면을 무엇으로 — 일반(사진·영상) / AI 이미지·영상 (2026-10-31 사장님) */}
            <div style={{ display: "flex", gap: 0, margin: "14px 0 4px", border: `1px solid ${C.line2}`, borderRadius: 8, overflow: "hidden" }}>
              {([[false, "일반 영상", "사진·영상·무료 자료"], [true, "AI 이미지·영상", "클립마다 AI 그림·동영상"]] as const).map(([v, n, d]) => (
                <button key={n} type="button" onClick={() => setAiFlow(v)}
                  style={{ flex: 1, padding: "10px 12px", border: 0, background: aiFlow === v ? C.accent : "transparent", color: aiFlow === v ? "#fff" : C.sub, cursor: "pointer", fontFamily: FONT, textAlign: "center" }}>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>{n}</div>
                  <div style={{ fontSize: 11.5, opacity: 0.85, marginTop: 2 }}>{d}</div>
                </button>
              ))}
            </div>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: 2, color: C.accent, padding: "14px 0 2px" }}>VIDEO</div>
            {/* 영상 꾸미기 (2026-10-20 사장님) — 번호 순서, 화면 자료·AI 다 꾸미기·채우기는 편집 화면에서. 저장 칸은 맨 아래 */}
            <div style={{ ...row, flexWrap: "wrap" }}>
              <div style={{ width: "100%" }}>{head("화면 비율")}</div>
              {RATIO_PICK.map((r) => <button key={r} type="button" onClick={() => { if (ratioLocked(r) && askApp("wide")) return; setRatio(r); setSubLines(r === "9:16" ? 1 : 2); }} style={chip(ratio === r)}>{r}{ratioLocked(r) ? " · 앱" : ""}</button>)}
            </div>
            {!aiFlow && subBlock(head("자막", true))}
            {!aiFlow && (<>
            <div style={{ paddingTop: 18 }}>
              {head("화면 자료")}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                <Btn small onClick={async () => { try { const got = await b.lib.pick({ kinds: "media" }); if (got.length) setFoot((v) => [...v, ...got.filter((g) => !v.some((x) => x.id === g.id))]); } catch (e) { setErr(errText(e)); } }}><Icon name="plus" size={14} />영상·사진 첨부 (PC)</Btn>
                <Btn small onClick={async () => { try { const l = await b.lib.list({}); setFootSel(foot.map((x) => x.id)); setFootPick(l); } catch (e) { setErr(errText(e)); } }}><Icon name="folder" size={14} />내 자료에서</Btn>
              </div>
              {foot.length > 0 && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                  {foot.map((x) => (
                    <div key={x.id} style={{ position: "relative", width: 64, height: 40, borderRadius: 4, overflow: "hidden", background: "#000" }}>
                      {x.thumb && <img src={x.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                      <button type="button" onClick={() => setFoot((v) => v.filter((y) => y.id !== x.id))} title="빼기" style={{ position: "absolute", right: 1, top: 1, width: 16, height: 16, borderRadius: 8, border: 0, background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: 10, cursor: "pointer", padding: 0 }}>✕</button>
                    </div>
                  ))}
                  <span style={{ alignSelf: "center", fontSize: 12.5, color: C.dim }}>{foot.length}개 — AI가 문장마다 맞는 장면을 골라요</span>
                </div>
              )}
            {/* 문단(씬)별 화면 — 사진·영상을 넣으면 그 문단 클립에 차례로 (2026-10-23 사장님) */}
            {scenes.length > 0 && (
              <div style={{ marginBottom: 10, border: `1px solid ${C.line}`, borderRadius: 6, maxHeight: 320, overflowY: "auto" }}>
                <div style={{ padding: "7px 10px", fontSize: 13, fontWeight: 800, color: C.sub, borderBottom: `1px solid ${C.line}`, position: "sticky", top: 0, background: C.panel, zIndex: 1 }}>
                  문단별 화면 <span style={{ fontWeight: 500, color: C.dim }}>· 사진·영상을 넣거나 요청을 적으면 그 씬에 맞춰 넣어요 (둘 다 없으면 AI·무료 자료로)</span>
                </div>
                {scenes.map((ls, k) => (
                  <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderTop: k ? `1px solid ${C.line}` : "none" }}>
                    <span style={{ flexShrink: 0, width: 46, fontSize: 12.5, fontWeight: 800, color: C.sub }}>씬 {k + 1}</span>
                    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={{ fontSize: 13, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={ls.join(" ")}>{ls[0]}</span>
                      <input value={paraReq[k] || ""} onChange={(e) => { const v = e.target.value; setParaReq((l) => { const n = [...l]; n[k] = v; return n; }); }} onKeyDown={(e) => e.stopPropagation()}
                        placeholder="화면 요청 (예: 무료 영상 중 드론 영상 · AI 그림으로 야경)" style={{ ...input, height: 28, fontSize: 12.5, padding: "0 8px" }} />
                    </div>
                    {(paraMedia[k] || []).map((x) => (
                      <div key={x.id} style={{ position: "relative", width: 48, height: 30, borderRadius: 3, overflow: "hidden", background: "#000", flexShrink: 0 }}>
                        {x.thumb && <img src={x.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                        <button type="button" title="빼기" onClick={() => setParaMedia((l) => { const n = [...l]; n[k] = (n[k] || []).filter((y) => y.id !== x.id); return n; })}
                          style={{ position: "absolute", right: 0, top: 0, width: 14, height: 14, borderRadius: 7, border: 0, background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: 8, cursor: "pointer", padding: 0 }}>✕</button>
                      </div>
                    ))}
                    <Btn small onClick={async () => { try { const got = await b.lib.pick({ kinds: "media" }); if (got.length) setParaMedia((l) => { const n = [...l]; n[k] = [...(n[k] || []), ...got.filter((g) => !(n[k] || []).some((y) => y.id === g.id))]; return n; }); } catch (e) { setErr(errText(e)); } }}
                      title="이 문단 화면에 쓸 사진·영상 (PC)"><Icon name="image" size={13} />사진·영상</Btn>
                  </div>
                ))}
              </div>
            )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 18px" }}>
                {([
                  ...(src === "vacancy" ? [["공실 사진", usePhotos, setUsePhotos, "등록한 공실 사진부터"] as const] : []),
                  ["무료 비디오", useStock, setUseStock, "문장에 맞는 무료 영상·사진"] as const,
                  ...(src === "vacancy" ? [["공실뉴스 드론", useDrone, setUseDrone, "이 공실 동네의 공실뉴스 드론 영상 (없으면 넣지 않아요)"] as const] : []),
                ] as const).map(([name, on, set, tip]) => (
                  <div key={name} title={tip} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ flex: 1, fontSize: 13.5 }}>{name}</span>
                    <Toggle on={on} onChange={set as (v: boolean) => void} />
                  </div>
                ))}
              </div>
              {/* 채우기 — 브루처럼 세 가지 그림 단추: 원본 비율 · 꽉 채우기 · 흐린 배경 (2026-10-22 사장님) */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                <span style={{ flex: 1, fontSize: 13.5 }}>채우기</span>
                <div style={{ display: "flex", gap: 2, padding: 3, borderRadius: 8, background: C.bg }}>
                  {([["contain", "원본 비율 — 사진이 다 보이게 (남는 곳은 검게)"], ["cover", "꽉 채우기 — 화면 가득 (가장자리는 잘림)"], ["blur", "흐린 배경 — 사진은 다 보이고 남는 곳은 흐리게"]] as const).map(([k, tip]) => {
                    const on = fill === k;
                    return (
                      <button key={k} type="button" title={tip} onClick={() => setFillS(k)}
                        style={{ width: 40, height: 32, borderRadius: 6, border: on ? `1px solid ${C.line2}` : "1px solid transparent", background: on ? "#111" : "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                        <svg width="26" height="20" viewBox="0 0 26 20">
                          {k === "blur" && <rect x="1" y="1" width="24" height="18" rx="2" fill="#6b7280" opacity="0.55" />}
                          {k !== "cover" && <rect x="1" y="1" width="24" height="18" rx="2" fill="none" stroke="#9ca3af" strokeWidth="1.2" />}
                          {k === "cover"
                            ? <><rect x="1" y="1" width="24" height="18" rx="2" fill="#d1d5db" /><circle cx="13" cy="10" r="5.5" fill="#fff" /><path d="M10.6 11.2q2.4 2 4.8 0" stroke="#374151" strokeWidth="1" fill="none" /><circle cx="11.2" cy="9" r=".8" fill="#374151" /><circle cx="14.8" cy="9" r=".8" fill="#374151" /></>
                            : <><rect x="8" y="5" width="10" height="10" rx="1" fill="#d1d5db" /><circle cx="13" cy="10" r="3" fill="#fff" /><path d="M11.8 10.8q1.2 1 2.4 0" stroke="#374151" strokeWidth=".8" fill="none" /></>}
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div style={{ fontSize: 12, color: C.dim, marginTop: 8 }}>{visualLater ? "아무것도 안 켜면 화면은 비워 두고 편집 화면에서 넣어요" : "켠 것으로 클립마다 화면을 채워요 — 편집 화면에서 언제든 바꿀 수 있어요"}</div>
            </div>
            </>)}
            {aiFlow && (
              <div style={{ paddingTop: 18 }}>
                {head("이미지 스타일")}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 6 }}>
                  {[{ id: "auto", label: "자동 (AI가 맞춤)", desc: "대본을 읽고 AI가 골라요", bg: "linear-gradient(135deg,#334155,#0f172a)", thumb: "" }, ...IMAGE_STYLES].map((st) => (
                    <button key={st.id} type="button" onClick={() => { setAiStyle(st.id); try { localStorage.setItem("gsv:aiImgStyle", st.id); } catch {} }}
                      style={{ padding: 0, borderRadius: 6, overflow: "hidden", border: `2px solid ${aiStyle === st.id ? C.accent : "transparent"}`, background: C.card, cursor: "pointer", textAlign: "left", fontFamily: FONT }}>
                      <div style={{ height: 52, background: st.thumb ? `center/cover no-repeat url(${st.thumb}), ${st.bg}` : st.bg, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 12, fontWeight: 800 }}>{st.id === "auto" ? "AUTO" : ""}</div>
                      <div style={{ padding: "4px 6px", fontSize: 12, fontWeight: 800, color: aiStyle === st.id ? C.accent : C.text }}>{st.label}</div>
                    </button>
                  ))}
                </div>
                <div style={{ height: 16 }} />
                {head(<>나누는 길이 <span style={{ fontSize: 12.5, color: C.dim, fontWeight: 600 }}>· 클립 하나 = 그림(또는 동영상) 하나</span></>)}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {([["short", "짧게", "문장 하나씩"], ["mid", "보통", "2~3문장씩"], ["long", "길게", "문단 하나씩"]] as const).map(([k, n, d]) => (
                    <button key={k} type="button" onClick={() => setAiLen(k)} style={{ ...chip(aiLen === k), height: "auto", padding: "8px 14px", textAlign: "left" }}>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>{n} <span style={{ fontWeight: 600, fontSize: 12, opacity: 0.8 }}>· {d}</span></div>
                      {aiLen === k && <div style={{ fontSize: 12, fontWeight: 600, marginTop: 2, opacity: 0.85 }}>클립 {aiCount(k)}개</div>}
                    </button>
                  ))}
                </div>
                <Btn primary onClick={() => void aiPromptClick()} disabled={Boolean(aiPBusy) || !lineCount} style={{ width: "100%", height: 46, marginTop: 12, fontSize: 15.5 }}>
                  <Icon name="ai" size={17} />{aiPBusy ? "프롬프트 만드는 중…" : aiClipsOk(aiClips) ? "프롬프트 다시 만들기" : "프롬프트 만들기"}
                </Btn>
                <div style={{ fontSize: 12, color: C.dim, marginTop: 8, lineHeight: 1.6 }}>{aiName}를 한 번 써서 클립마다 이미지·동영상 프롬프트를 만들어 가운데에 보여 줘요. [편집 초안 시작하기]를 누르면 성우를 입히고 <b>AI 이미지·영상</b> 단계로 가요.</div>
              </div>
            )}
            <div style={{ paddingTop: 18 }}>
              {head("파일 이름")}
              {/* 한 줄씩 — 이름은 바로 고치고, [저장 폴더]로 위치 바꾸기 (2026-10-20 사장님) */}
              {(() => {
                const base = (x: string) => x.split(/[\\/]/).filter(Boolean).pop() || x;
                const projDir = folder || projDefDir;
                const rowS: React.CSSProperties = { display: "grid", gridTemplateColumns: "76px 1fr auto", gap: 8, alignItems: "center" };
                const lab: React.CSSProperties = { fontSize: 13.5, fontWeight: 700, color: C.sub };
                const dirBtn = (dir: string, onClick: () => void) => (
                  <button type="button" onClick={onClick} title={dir ? `${dir}\n눌러서 저장 폴더 바꾸기` : "눌러서 저장 폴더 고르기"}
                    style={{ height: 36, maxWidth: 150, padding: "0 10px", borderRadius: 5, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Icon name="folder" size={14} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{dir ? base(dir) : "저장 폴더"}</span>
                  </button>
                );
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={rowS}>
                      <span style={lab}>프로젝트명</span>
                      <div style={{ position: "relative" }}>
                        <input value={projName ?? defaultName} onChange={(e) => setProjName(e.target.value)} maxLength={60} onKeyDown={(e) => e.stopPropagation()} style={{ ...input, height: 36, fontSize: 14, paddingRight: 44, width: "100%", boxSizing: "border-box" }} />
                        <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", fontSize: 12.5, color: C.dim, pointerEvents: "none" }}>.gss</span>
                      </div>
                      {dirBtn(projDir, async () => { const d = await b.project.pickFolder?.("프로젝트를 저장할 폴더", projDir || undefined); if (d) setFolder(d); })}
                    </div>
                    {voiceOn && (
                      <div style={rowS}>
                        <span style={lab}>녹음 파일명</span>
                        <div style={{ position: "relative" }}>
                          <input value={audioName ?? ((projName ?? defaultName).trim() || "AI 목소리")} onChange={(e) => setAudioName(e.target.value)} maxLength={60} onKeyDown={(e) => e.stopPropagation()} style={{ ...input, height: 36, fontSize: 14, paddingRight: 44, width: "100%", boxSizing: "border-box" }} />
                          <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", fontSize: 12.5, color: C.dim, pointerEvents: "none" }}>.wav</span>
                        </div>
                        {dirBtn(audioDir, async () => {
                          const d = await b.project.pickFolder?.("녹음 파일(WAV)을 저장할 폴더", audioDir || undefined);
                          if (d) { setAudioDir(d); void b.project.setFolders?.({ aiAudioDir: d }).catch(() => {}); }
                        })}
                      </div>
                    )}
                    {src === "vacancy" && !folder && <div style={{ fontSize: 12, color: C.dim }}>공실 영상 프로젝트는 기본으로 그 매물 폴더에 저장돼요. 녹음 파일은 영상 만들 때 저절로 저장돼요.</div>}
                  </div>
                );
              })()}
            </div>
            {!aiFlow && (<>
            {/* 쓸 AI — 오른쪽 [다시 쓰기]에 쓴다. 지난번 고른 것이 그대로 골라져 있다 (2026-10-20 사장님) */}
            <div style={{ paddingTop: 18 }}>
              {/* AI 이미지 — 켜면 채우지 못한 클립을 AI 그림으로, 그릴 AI 고르기 (2026-10-22 사장님) */}
              {/* AI 이미지 — 처음엔 꺼 둠, 켜면 시간 경고 (2026-10-22 사장님) */}
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ flexShrink: 0 }}>{head("AI 이미지", true)}</span>
                <span style={{ flex: 1, fontSize: 12.5, color: C.dim }}>추후 편집 화면에서 추가할 수 있어요</span>
                <Toggle on={useAi} onChange={setUseAi} />
              </div>
              <div style={{ fontSize: 12.5, color: C.dim, margin: "6px 0 0" }}>채우지 못한 클립을 AI 그림으로 채워요 ({imager}, 8장까지)</div>
              {useAi && <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 6, background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.5)", color: "#fbbf24", fontSize: 13, fontWeight: 700 }}>⚠ 선택하면 제작 시간이 오래 걸릴 수 있어요 (5~10분)</div>}
            </div>
            {/* 편집 요청 사항 — AI 가 꾸미기 위에 반영 (2026-10-22 사장님) */}
            <div style={{ paddingTop: 18 }}>
              {head(<>편집 요청 사항 <span style={{ fontSize: 12.5, color: C.dim, fontWeight: 600 }}>· 선택 — 쓰면 AI가 편집 화면에서 반영해요</span></>)}
              <textarea value={editReq} onChange={(e) => setEditReq(e.target.value)} onKeyDown={(e) => e.stopPropagation()} rows={3}
                placeholder={"예) 자막뉴스처럼, 왼쪽 위에 출처 표시\n중요한 숫자는 노랑으로 강조\n3번째 문장에 쿵 효과음"}
                style={{ ...input, width: "100%", height: "auto", padding: "8px 10px", fontSize: 13.5, lineHeight: 1.5, resize: "vertical", fontFamily: FONT }} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6, alignItems: "center" }}>
                <button type="button" disabled={!editReq.trim() || savedReqs.includes(editReq.trim())} onClick={() => keepReqs([editReq.trim(), ...savedReqs].slice(0, 12))} style={{ ...chip(false), height: 28, padding: "0 10px", fontSize: 12.5 }}>☆ 요청 저장</button>
                {savedReqs.map((r) => (
                  <span key={r} style={{ display: "flex", alignItems: "center", gap: 2 }}>
                    <button type="button" title={r} onClick={() => setEditReq(editReq.trim() ? `${editReq.trim()}\n${r}` : r)} style={{ ...chip(false), height: 28, padding: "0 9px", fontSize: 12.5, maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>+ {r.split("\n")[0]}</button>
                    <button type="button" title="저장한 요청 지우기" onClick={() => keepReqs(savedReqs.filter((x) => x !== r))} style={{ border: 0, background: "transparent", color: C.dim, cursor: "pointer", fontSize: 12 }}>✕</button>
                  </span>
                ))}
              </div>
              {editReq.trim() && <div style={{ fontSize: 12, color: C.dim, marginTop: 6 }}>출처·숫자는 대본·기사에 있는 것만 써요 (지어내지 않아요). 고른 자막·제목·채널명·엔딩은 그대로 둬요.</div>}
            </div>
            </>)}
            {/* 쓸 AI — 늘 보이게 (대본 다시 쓰기 · 제목 · AI 이미지에 써요) */}
            <div style={{ paddingTop: 18 }}>
              {head(<>쓸 AI <span style={{ fontSize: 12.5, color: C.dim, fontWeight: 600 }}>· 제목 쓰기 · AI 이미지에 써요</span></>)}
              <AiPick value={aiSel} onChange={setAiSel} list={aiList} noTitle />
            </div>
          </div>
          <div style={{ width: 640, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", padding: "18px 22px", gap: 12 }}>
            {/* AI 이미지·영상 — 예시 화면 대신 클립별 프롬프트, 꾸미기는 [꾸미기 ▸]로 접어 둔다 (2026-10-31 사장님) */}
            {aiFlow && (
              <button type="button" onClick={() => setAiDecoOpen(!aiDecoOpen)} style={{ alignSelf: "stretch", height: 34, border: `1px solid ${C.line2}`, borderRadius: 6, background: "transparent", color: C.sub, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", textAlign: "left", padding: "0 12px" }}>
                {aiDecoOpen ? "▾" : "▸"} 꾸미기 — 자막 · 자막 스타일 · 제목 · 채널명 · 화면전환 · 썸네일 · 엔딩
              </button>
            )}
            {/* 예시 화면 (왼쪽) + 1~6 항목 (오른쪽) + 아래 샘플 (2026-10-22 사장님 회의) */}
            {aiFlow && aiDecoOpen && <div style={{ alignSelf: "stretch" }}>{subBlock(<span style={{ ...label, margin: 0 }}>자막</span>)}</div>}
            {(!aiFlow || aiDecoOpen) && <WizardDeco fill={fill} ratio={ratio} bgs={[...foot.map((x) => x.thumb), ...(src === "vacancy" && usePhotos ? (vacInfo?.photos || []).map((x) => x.thumb) : [])].filter(Boolean) as string[]} subOn={subOn} setSubOn={setSubOn} subPos={subPos} subLines={subLines} deco={deco} setDeco={setDeco} agency={agency}
              firstLine={(script.split(/(?<=[.!?。])\s+|\n+/).map((x) => x.trim()).find(Boolean) || "자막은 이 위치에 표시됩니다").slice(0, subLines === 1 ? 22 : subLines === 2 ? 44 : 66)}
              aiTitleBusy={aiTitleBusy} onAiTitle={() => {
                const two = Boolean(TITLE_STYLES.find((x) => x.id === deco.title)?.two);
                setAiTitleBusy(true);
                void aiTitle(two).then((t) => {
                  if (!t) return;
                  if (!two) return setDeco({ ...deco, titleText: t });
                  const [a2, b2] = t.split(/\n|\s*[/|]\s*/).map((x) => x.trim()).filter(Boolean);
                  setDeco({ ...deco, titleText: (a2 || "").slice(0, 20), title2: (b2 || "").slice(0, 24) });
                }).finally(() => setAiTitleBusy(false));
              }} />}
            {aiFlow && (() => {
              const list = aiClips?.clips || aiTexts().map((t) => ({ text: t, image: "", motion: "", media: null as LibItem | null }));
              const ok = aiClipsOk(aiClips);
              const empty = aiClips ? aiClips.clips.filter((c) => !c.media).length : 0;
              const busyAny = Object.keys(aiMBusy).length > 0;
              const ACT = 136; // 클립 줄 오른쪽 단추 칸 폭 — 모든 줄이 같은 세로줄에
              const vidLeft = aiClips ? aiClips.clips.filter((c) => c.media?.kind !== "video").length : 0;
              const tall = ratio === "9:16";
              return (
                <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontSize: 15, fontWeight: 800 }}>클립별 프롬프트</span>
                    <span style={{ fontSize: 12.5, color: C.dim }}>{ok ? `클립 ${aiClips!.clips.length}개 · 빈칸 ${empty}개 · ${IMAGE_STYLES.find((x) => x.id === aiClips!.sid)?.label || ""}` : aiClips ? "길이·스타일·대본이 바뀌었어요 — 왼쪽 [프롬프트 다시 만들기]" : `클립 ${aiCount(aiLen)}개 — 왼쪽 [프롬프트 만들기]를 눌러 주세요`}</span>
                  </div>
                  {aiClips && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, padding: 8, borderRadius: 6, background: C.card, border: `1px solid ${C.line}` }}>
                      <Btn small onClick={() => aiTxt("image")} title="이미지 프롬프트를 TXT 로 — 다른 곳에서 만들 때 (앞에 clip 번호)" style={{ justifyContent: "center" }}><Icon name="export" size={13} />이미지 TXT</Btn>
                      <Btn small onClick={() => aiTxt("video")} title="동영상 프롬프트를 TXT 로 — 다른 곳에서 만들 때 (앞에 clip 번호)" style={{ justifyContent: "center" }}><Icon name="export" size={13} />동영상 TXT</Btn>
                      <Btn small onClick={() => void aiBulk()} title="파일 이름 번호(clip 1 · 1.png · 1.mp4)대로 클립에 넣어요" style={{ justifyContent: "center" }}><Icon name="open" size={13} />한 번에 올리기</Btn>
                      <div style={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        <Btn small primary disabled={!empty || busyAny || !aiApiOn} onClick={() => void aiDrawEmpty()} title={aiApiOn ? "빈 클립을 차례로 그려요" : "[쓸 AI]에서 API(유료)를 골랐을 때만 돼요 — 내 계정(무료)은 클립마다 [만들기] 또는 TXT로"} style={{ justifyContent: "center" }}><Icon name="image" size={13} />빈칸 이미지 만들기 (API){empty ? ` · ${empty}개` : ""}</Btn>
                        <Btn small primary disabled={!vidLeft || busyAny} onClick={() => void aiVideoAll()} title="아직 동영상이 아닌 클립을 차례로 만들어요 — 그림이 있으면 그 그림이 첫 장면 (Gemini API 키, 유료 등급)" style={{ justifyContent: "center" }}><Icon name="video" size={13} />동영상 만들기 (API){vidLeft ? ` · ${vidLeft}개` : ""}</Btn>
                      </div>
                    </div>
                  )}
                  {aiPBusy && <div style={{ fontSize: 13.5, color: C.accent, fontWeight: 700 }}>{aiPBusy}</div>}
                  <div style={{ maxHeight: "calc(92vh - 330px)", overflowY: "auto", display: "flex", flexDirection: "column", paddingRight: 10 }}>
                    {list.map((c, i) => (
                      <div key={i} style={{ padding: "10px 4px", borderBottom: `1px solid ${C.line}` }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ flexShrink: 0, width: 46, fontSize: 12, color: C.dim, textAlign: "right" }}>clip {i + 1}</span>
                          <div onClick={c.media ? () => setAiView({ item: c.media!, title: `clip ${i + 1}` }) : undefined} title={c.media ? "눌러서 크게 보기" : undefined} style={{ position: "relative", flexShrink: 0, width: tall ? 40 : 96, height: tall ? 70 : 54, borderRadius: 4, overflow: "hidden", background: "#0b0d12", border: `1px dashed ${c.media ? "transparent" : C.line2}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: c.media ? "zoom-in" : "default" }}>
                            {c.media?.thumb ? <img src={c.media.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : !aiMBusy[i] && <span style={{ fontSize: 10.5, color: C.dim }}>빈칸</span>}
                            {c.media?.kind === "video" && <span style={{ position: "absolute", left: 3, bottom: 2, fontSize: 10, color: "#fff", textShadow: "0 0 3px #000" }}>▶</span>}
                            {aiMBusy[i] && <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 3 }}>만드는 중…</div>}
                          </div>
                          <span style={{ flexShrink: 0, height: 22, padding: "0 7px", borderRadius: 4, border: `1px solid ${C.line2}`, fontSize: 11.5, fontWeight: 700, color: C.sub, display: "inline-flex", alignItems: "center" }}>{c.media ? (c.media.kind === "video" ? "동영상" : "이미지") : "빈칸"}</span>
                          <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.text}>{c.text}</span>
                          {aiClips && (
                            // 클립 할 일은 고르기 칸 하나로 — 복사·만들기·넣기·빼기 (2026-11-01 사장님: 단추가 너무 많아 복잡)
                            <select value="" disabled={Boolean(aiMBusy[i])} title="이 클립에 할 일 고르기"
                              onChange={(e) => {
                                const v = e.target.value;
                                const sty = aiStyleObj();
                                const copy = (t: string) => void navigator.clipboard.writeText(t).then(() => { setAiCopied(String(i)); setTimeout(() => setAiCopied(""), 1500); });
                                if (v === "cimg") copy(clipTag(i, imagePrompt(c.image || c.text, sty), "png"));
                                else if (v === "cvid") copy(clipTag(i, `${imagePrompt(c.image || c.text, sty)} Camera & motion: ${c.motion || "slow cinematic push-in"} No text, no subtitles, no logos.`, "mp4"));
                                else if (v === "img") void aiDraw(i).catch(() => {});
                                else if (v === "vid") void aiVideo(i);
                                else if (v === "pc") void aiPick(i);
                                else if (v === "out") aiSetMedia(i, null);
                              }}
                              style={{ ...input, width: ACT, flexShrink: 0, height: 32, padding: "0 8px", fontSize: 13, fontWeight: 700, cursor: "pointer", colorScheme: "dark" }}>
                              <option value="" disabled hidden>{aiMBusy[i] ? "만드는 중…" : aiCopied === String(i) ? "복사됨 ✓" : "선택"}</option>
                              <option value="cimg">이미지 프롬프트 복사</option>
                              <option value="cvid">동영상 프롬프트 복사</option>
                              <option value="img">이미지 만들기</option>
                              <option value="vid">동영상 만들기 (API)</option>
                              <option value="pc">{c.media ? "PC에서 바꾸기" : "PC에서 넣기"}</option>
                              {c.media && <option value="out">빼기</option>}
                            </select>
                          )}
                        </div>
                        {aiClips && (
                          <div style={{ marginLeft: 56, marginTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
                            {(["image", "motion"] as const).map((k) => (
                              <div key={k} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                <span style={{ flexShrink: 0, width: 44, fontSize: 11.5, fontWeight: 700, color: C.dim, whiteSpace: "nowrap" }}>{k === "image" ? "이미지" : "동영상"}</span>
                                {/* 평소엔 두 줄만 깔끔하게(스크롤 화살표·크기 손잡이 없음), 누르면 글 길이만큼 펼쳐져요 (2026-11-01 사장님) */}
                                <textarea value={c[k]} rows={2} title="눌러서 고치기" onChange={(e) => { const v = e.target.value; setAiClips((o) => o ? { ...o, clips: o.clips.map((x, j) => (j === i ? { ...x, [k]: v } : x)) } : o); }}
                                  onFocus={(e) => { const t = e.currentTarget; t.style.height = `${t.scrollHeight + 2}px`; }}
                                  onInput={(e) => { const t = e.currentTarget; t.style.height = "auto"; t.style.height = `${t.scrollHeight + 2}px`; }}
                                  onBlur={(e) => { e.currentTarget.style.height = ""; e.currentTarget.scrollTop = 0; }}
                                  style={{ ...input, flex: 1, minWidth: 0, height: 42, padding: "5px 9px", fontSize: 12, lineHeight: 1.5, resize: "none", overflow: "hidden", scrollbarWidth: "none", color: C.sub, borderRadius: 6 }} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", fontSize: 14, color: C.sub }}>
              <span>{ratio} {RATIO_LABEL[ratio]}</span>
              {voiceOn && <span>{findVoice(voiceId)?.name}</span>}
              {musicOn && <span>{track ? `♪ ${track.label}` : `${mood} 음악`}</span>}
              <span>클립 {lineCount}개 · 약 {Math.round(seconds)}초</span>
            </div>
            {err && <div style={{ fontSize: 14, color: C.danger }}>{err}</div>}
          </div>
          {/* 오른쪽 — 음향: 대본 보기 · AI 목소리 · 배경 음악 (2026-10-23 사장님) — AI 영상 초안과 같은 칸 */}
          {soundCol()}
        </div>
      )}

      {footPick && (
        <Modal title="내 자료에서 고르기" onClose={() => setFootPick(null)} width={720}
          footer={<><Btn onClick={() => setFootPick(null)}>취소</Btn><Btn primary onClick={() => { setFoot(footPick.filter((x) => footSel.includes(x.id))); setFootPick(null); }}><Icon name="check" size={16} />{footSel.length}개 넣기</Btn></>}>
          <div style={{ padding: 16, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8, maxHeight: "60vh", overflowY: "auto" }}>
            {footPick.filter((x) => x.kind === "video" || x.kind === "image").map((x) => {
              const on = footSel.includes(x.id);
              return (
                <button key={x.id} type="button" onClick={() => setFootSel((v) => (on ? v.filter((y) => y !== x.id) : [...v, x.id]))}
                  style={{ position: "relative", aspectRatio: "16 / 10", padding: 0, borderRadius: 4, overflow: "hidden", border: `2px solid ${on ? C.accent : "transparent"}`, background: "#000", cursor: "pointer" }}>
                  {x.thumb && <img src={x.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                  {on && <span style={{ position: "absolute", left: 5, top: 5, width: 22, height: 22, borderRadius: 4, background: C.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="check" size={15} /></span>}
                  {x.kind === "video" && <span style={{ position: "absolute", left: 5, bottom: 4, fontSize: 11.5, color: "#fff", background: "rgba(0,0,0,0.6)", padding: "0 4px", borderRadius: 3 }}>{Math.round(x.duration)}초</span>}
                </button>
              );
            })}
            {!footPick.length && <div style={{ color: C.sub, fontSize: 14 }}>아직 [내 자료]가 없어요. [영상·사진 첨부]로 넣어 주세요.</div>}
          </div>
        </Modal>
      )}
      {aiView && (
        <Modal title={`${aiView.title} — ${aiView.item.kind === "video" ? "동영상" : "이미지"} 미리 보기`} onClose={() => setAiView(null)} width={ratio === "9:16" || ratio === "4:5" ? 520 : 960}>
          <div style={{ display: "flex", justifyContent: "center", background: "#000", borderRadius: 6, overflow: "hidden" }}>
            {aiView.item.kind === "video"
              ? <video src={aiView.item.url} poster={aiView.item.thumb || undefined} controls autoPlay loop style={{ maxWidth: "100%", maxHeight: "70vh", display: "block" }} />
              : <img src={aiView.item.url || aiView.item.thumb} alt="" style={{ maxWidth: "100%", maxHeight: "70vh", objectFit: "contain", display: "block" }} />}
          </div>
        </Modal>
      )}
      {confirm && (
        <Modal title="확인" onClose={() => setConfirm(false)} width={520} footer={<><Btn onClick={() => setConfirm(false)}>취소</Btn><Btn primary onClick={build}>확인</Btn></>}>
          <div style={{ padding: 22, fontSize: 16, lineHeight: 1.8 }}>
            <div style={{ fontWeight: 800, marginBottom: 6 }}>영상 초안 만들기를 시작할까요?</div>
            <div style={{ color: C.sub, fontSize: 15 }}>
              클립 {lineCount}개 · {voiceOn ? findVoice(voiceId)?.name : "목소리 없음"}
              {visualLater ? " · 화면은 나중에" : <>{footOn && foot.length ? ` · 내 영상 ${foot.length}개 (AI가 골라요)` : ""}{photoCount ? (() => { const ai = (vacInfo?.photos || []).filter((p) => /(^|[\\/])ai-\d+/.test(p.name || p.path || "")).length; return ` · 공실 사진 ${photoCount - ai}장${ai ? ` · AI 사진 ${ai}장` : ""}`; })() : ""}{src === "vacancy" && vacInfo?.shots?.length ? ` · 캡처 ${vacInfo.shots.length}장 (문장에 맞춰 AI가 골라요)` : ""}{useStock ? " · 무료 영상" : ""}{useAi ? ` · AI 그림(${imager})` : ""}</>}
              <br />예상 {visualLater ? "1분 안팎" : useAi ? "5~10분" : lineCount > 20 ? "2~4분" : "1~2분"}
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

/** 캡쳐한 화면 줄 — 작은 그림 몇 장 + 몇 장인지 */
function CapStrip({ items, busy, label: what = "화면 캡쳐" }: { items: LibItem[]; busy: boolean; label?: string }) {
  if (!busy && !items.length) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontSize: 12.5, color: C.sub, marginBottom: 5 }}>{busy ? "화면을 캡쳐하는 중…" : `${what} ${items.length}장 — 영상 만들 때 문장에 맞춰 넣어요`}</div>
      {items.length > 0 && (
        <div style={{ display: "flex", gap: 5, overflowX: "auto" }}>
          {items.map((it) => <img key={it.id} src={it.thumb || it.url} alt="" title={it.name} style={{ width: 96, height: 54, objectFit: "cover", borderRadius: 4, border: `1px solid ${C.line2}`, flexShrink: 0 }} />)}
        </div>
      )}
    </div>
  );
}

/** 사무소 이름 → 뉴스 이름 (2026-10-23 사장님 예: 빌드온공인중개사 → 빌드온뉴스 · 단지공인 → 단지공인뉴스 · 무지개부동산 → 무지개공인뉴스). 없으면 공실뉴스. 기본값일 뿐 회원이 고친다 */
function newsNameOf(name?: string | null): string {
  let n = String(name || "").replace(/\s+/g, "").replace(/\(.*?\)/g, "");
  if (!n) return "공실뉴스";
  n = n.replace(/(공인중개사사무소|공인중개사무소|공인중개사|부동산중개사무소|중개사무소|부동산중개)$/, "");
  n = n.replace(/부동산$/, "공인");
  return n ? n + " 뉴스" : "공실뉴스"; // 부동산명 뉴스 (예: 착한임대 뉴스 · 빌드온 뉴스), 공실뉴스는 붙여서
}

/** 소개 한 줄 기본값 — 오늘이 그 달 몇째 주인지 (1~7일 첫째주, 8~14일 둘째주 …) */
function weekTagline(d = new Date()): string {
  const nth = ["첫째", "둘째", "셋째", "넷째", "다섯째"][Math.min(4, Math.floor((d.getDate() - 1) / 7))];
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${nth}주 뉴스`;
}

/** 인사말 고르기 — 오늘 날짜에 맞춰 (계절·이달·명절·연말연초 등). 고르면 인사말 요청 칸에 그대로 들어간다 */
function greetings(d = new Date()): { name: string; text: string }[] {
  const m = d.getMonth() + 1;
  const season = m >= 3 && m <= 5 ? "봄" : m >= 6 && m <= 8 ? "여름" : m >= 9 && m <= 11 ? "가을" : "겨울";
  const look: Record<string, string> = {
    봄: "따뜻한 햇살과 꽃소식, 새 출발과 이사철",
    여름: "무더위와 장마, 시원한 휴가철",
    가을: "높고 푸른 하늘과 선선한 바람, 결실의 계절",
    겨울: "찬 바람과 첫눈, 따뜻한 집의 소중함",
  };
  const monthTalk: Record<number, string> = {
    1: "새해 첫 달, 새로운 계획과 다짐", 2: "설 명절 뒤 봄을 기다리는 마음", 3: "새 학기와 봄 이사철의 시작",
    4: "꽃이 활짝 핀 봄날", 5: "가정의 달, 가족과 함께하는 집", 6: "여름의 문턱, 상반기를 마무리하며",
    7: "본격적인 무더위와 휴가철", 8: "늦여름, 가을 이사철을 준비하며", 9: "추석 명절과 가을의 시작",
    10: "깊어가는 가을, 단풍과 결실", 11: "늦가을, 한 해를 정리하기 시작할 때", 12: "한 해를 마무리하는 연말",
  };
  const list = [
    { name: `${season} 인사`, text: `${season} 인사로 시작 — ${look[season]}` },
    { name: `${m}월 인사`, text: `${m}월 인사로 시작 — ${monthTalk[m]}` },
    { name: "날씨 인사", text: "요즘 날씨 이야기로 가볍게 시작하고, 건강 챙기시라는 안부" },
  ];
  if (m === 12 || m === 1) list.push({ name: m === 12 ? "연말 인사" : "새해 인사", text: m === 12 ? "한 해 동안 고마웠다는 연말 인사" : "새해 복 많이 받으시라는 새해 인사" });
  if (m === 1 || m === 2) list.push({ name: "설 인사", text: "설 명절 인사 — 가족과 넉넉한 명절 되시라는 안부" });
  if (m === 9 || m === 10) list.push({ name: "추석 인사", text: "추석 명절 인사 — 풍성하고 넉넉한 한가위 되시라는 안부" });
  list.push(
    { name: "감사 인사", text: "늘 찾아 주시는 분들께 고맙다는 인사로 시작" },
    { name: "응원 인사", text: "집을 찾는 분, 집을 내놓은 분 모두를 응원하는 따뜻한 인사" },
    { name: "시장 한마디", text: "요즘 부동산 시장 분위기를 한 문장으로 짚으며 시작 (숫자는 쓰지 않기)" },
  );
  return list;
}

/** 앱 덮개 (누르는 순간부터) — 웹에서는 없음 */
function busyBridge() {
  return (window as unknown as { gongsilStudio?: { busy?: { hold: (t: string, sub?: string) => Promise<{ stopped: boolean }>; text: (t: string, sub?: string) => Promise<{ stopped: boolean }>; release: () => Promise<void> } } }).gongsilStudio?.busy;
}

/** AI 대본 답(JSON) → 씬 목록. ```json 울타리·앞뒤 설명 글이 있어도 가운데 { } 만 읽는다. 형식이 아니면 null */
function scriptFromJson(raw: string): { title: string; lines: { text: string; desc?: string; keywords?: string; kind?: string }[] }[] | null {
  const t = String(raw || "");
  if (!/"scenes"\s*:/.test(t)) return null;
  const a = t.indexOf("{"), z = t.lastIndexOf("}");
  if (a < 0 || z <= a) return null;
  try {
    const j = JSON.parse(t.slice(a, z + 1)) as { scenes?: { title?: string; lines?: { text?: string; desc?: string; keywords?: string; kind?: string }[] }[] };
    const sc = (j.scenes || []).map((x) => ({ title: String(x.title || ""), lines: (x.lines || []).map((l) => ({ text: String(l.text || "").trim(), desc: l.desc, keywords: l.keywords, kind: l.kind })).filter((l) => l.text) })).filter((x) => x.lines.length);
    return sc.length ? sc : null;
  } catch { return null; }
}

/** 영상 길이로 글자 수 고르기 — 1초에 약 5자 (띄어쓰기 빼고, timeline.estimateSeconds 와 같은 셈) */
/** 전문 문체 — 영상 업계에서 쓰는 말투 (2026-11-03 사장님) */
const TONES = [
  { id: "anchor", name: "뉴스 앵커형", desc: "정확하고 또렷하게", prompt: "뉴스 앵커처럼 정확하고 또렷하게. 사실을 먼저, 의미는 짧게. 단정·과장 없이" },
  { id: "docu", name: "다큐 내레이션", desc: "차분하고 깊이 있게", prompt: "다큐멘터리 내레이션처럼 차분하고 깊이 있게. 장면을 그리듯 묘사하고 여운을 남긴다" },
  { id: "talk", name: "유튜버 토크형", desc: "친구에게 말하듯 리듬 있게", prompt: "유튜버가 말하듯 친근하고 리듬감 있게. 짧은 문장, 질문과 맞장구, 구어체 (반말은 쓰지 않음)" },
  { id: "expert", name: "전문가 해설", desc: "근거로 차분히 분석", prompt: "부동산 전문가가 근거(숫자·자료)를 들어 차분히 분석. 쉬운 말로 풀되 신뢰감 있게" },
  { id: "field", name: "현장 리포트", desc: "와 있는 듯 생생하게", prompt: "현장에 와 있는 리포터처럼 생생하게. 보이는 것·걷는 동선·분위기 중심" },
  { id: "story", name: "스토리텔링", desc: "한 사람 이야기로 공감", prompt: "한 사람(예: 첫 집을 찾는 신혼부부)의 이야기로 풀어 공감을 끌어낸다. 사실은 자료 그대로" },
  { id: "shorts", name: "쇼츠 후킹형", desc: "빠른 템포, 짧은 문장", prompt: "쇼츠용 빠른 템포. 한 문장 10~20자, 군더더기 없이 핵심만, 마지막에 다음 행동 한마디" },
  { id: "summary", name: "정보 요약형", desc: "핵심을 번호로 정리", prompt: "핵심을 첫째·둘째·셋째로 번호 붙여 정리. 문장마다 정보 하나" },
];
/** [자유 주제] 영상 종류 — 유튜브에서 많이 만들고 조회수가 나는 갈래 (2026-12-17 사장님 회의: 쇼핑 쇼츠·시니어 사연·드라마/영화 리뷰 …)
 *  고르면 문체·첫 3초·길이가 채워지고(회원이 바꿔도 됨), style·rules 는 AI 에 보낸다. 해외 반응·짜깁기는 수익 정지 위험이라 넣지 않음 */
const GENRES = [
  { id: "shop", name: "쇼핑 쇼츠", desc: "제품 하나를 30~60초로 빠르게 소개", ex: "예: 자취생 필수 무선 청소기", tone: "shorts", hook: "empathy", chars: 220,
    style: "쇼핑 쇼츠 — 첫 문장에 불편함이나 고민, 이어서 이 제품이 그걸 어떻게 풀어 주는지, 쓰는 장면이 그려지게 짧게, 마지막에 \"자세한 건 고정 댓글·설명란 링크에서\"",
    rules: "제품 정보(가격·사양·효능)는 주제·참고 글에 적힌 것만 쓰고 지어내지 마세요. \"최고\", \"무조건\", \"100%\" 같은 과장 광고 말과 의학적 효능은 쓰지 마세요. 마지막 문장 앞에 \"이 영상에는 제휴 링크가 포함될 수 있어요.\"를 한 번 넣으세요." },
  { id: "senior", name: "시니어 사연", desc: "사연을 차분히 들려주는 긴 영상 (50~70대 시청자)", ex: "예: 30년 모은 돈을 자식에게 다 주고 난 뒤", tone: "story", hook: "empathy", chars: 3000,
    style: "시니어 사연 낭독 — 한 사람의 이야기를 처음·위기·전환·깨달음 순서로, 귀로 듣기 쉽게 천천히, 대화는 짧게 넣고, 끝에 듣는 분께 건네는 따뜻한 한마디",
    rules: "어르신이 귀로 듣는 영상이에요. 어려운 말·외래어를 피하고 한 문장은 짧게. 실제 인물인 것처럼 실명·회사·지역을 특정하지 말고 지어낸 이야기임이 드러나게 하세요. 자극적인 막장·혐오 표현은 쓰지 마세요. 마지막은 \"끝까지 들어 주셔서 고맙습니다.\"로 맺어요." },
  { id: "review", name: "드라마/영화 리뷰", desc: "줄거리·볼거리·숨은 이야기", ex: "예: 오징어 게임 시즌3 결말 정리", tone: "talk", hook: "twist", chars: 1500,
    style: "드라마·영화 리뷰 — 작품 소개, 줄거리 요약(스포일러 전에 한 번 알림), 볼거리·명장면, 내 생각, 이런 분께 추천 순서",
    rules: "줄거리·출연진·결말은 주제·참고 글에 있는 것만 쓰고 모르는 장면은 지어내지 마세요. 스포일러가 나오기 전에 \"여기서부터 결말 이야기가 있어요\"라고 한 번 알려요. 대사를 길게 옮겨 적지 마세요." },
  { id: "health", name: "건강·생활 정보", desc: "생활 습관·음식·살림 정보", ex: "예: 50대 이후 아침에 피해야 할 습관", tone: "summary", hook: "warn", chars: 900,
    style: "건강·생활 정보 — 첫 문장에 놓치기 쉬운 점, 이어서 번호로 3~5가지, 끝에 한 줄 정리",
    rules: "치료·완치·약 효과를 장담하지 말고, 숫자·연구 결과는 참고 글에 있는 것만 쓰세요. 병·증상 이야기 끝에는 \"몸 상태는 사람마다 달라 꼭 의사와 상의하세요.\"를 한 번 넣어요." },
  { id: "money", name: "경제·재테크", desc: "금리·연금·세금을 쉽게", ex: "예: 내년부터 바뀌는 국민연금 5가지", tone: "anchor", hook: "num", chars: 1500,
    style: "경제·재테크 해설 — 무엇이 바뀌었나, 내 돈에 어떤 영향인가, 지금 확인할 것 순서로 쉬운 말로",
    rules: "숫자·제도·날짜는 주제·참고 글에 있는 것만 쓰고 지어내지 마세요. 특정 종목·상품을 사라고 권하거나 수익을 장담하지 마세요. 마지막에 \"투자 판단은 본인 책임이에요.\"를 짧게 넣어요." },
  { id: "story", name: "역사·이야기", desc: "역사·미스터리·잡학을 다큐처럼", ex: "예: 조선 시대 한양 집값은 얼마였을까", tone: "docu", hook: "q", chars: 2400,
    style: "역사·이야기 — 궁금증을 던지고, 배경, 사건의 흐름, 반전이나 뒷이야기, 오늘과 이어지는 한마디 순서",
    rules: "연도·인물·사건은 널리 알려진 사실만 쓰고, 설이나 추측은 \"~라는 이야기도 있어요\"처럼 분명히 구분하세요." },
];
/** 조회수 보기 좋게 — 1234567 → 123만 */
const fmtViews = (n: number) => (n >= 1e8 ? `${(n / 1e8).toFixed(1).replace(/\.0$/, "")}억` : n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString()}만` : n.toLocaleString());
/** 첫 3초 — 시작 방식 */
const HOOKS = [
  { id: "q", name: "질문", prompt: "첫 문장은 보는 사람이 답하고 싶어지는 질문" },
  { id: "num", name: "숫자", prompt: "첫 문장에 가장 눈에 띄는 숫자 하나 (자료에 있는 숫자만)" },
  { id: "twist", name: "반전", prompt: "첫 문장은 예상을 뒤집는 한마디" },
  { id: "empathy", name: "공감", prompt: "첫 문장은 보는 사람의 고민을 짚는 공감 한마디" },
  { id: "warn", name: "경고", prompt: "첫 문장은 놓치면 손해 보는 것을 알려 주는 경고" },
];
/** 영상 길이로 고르기 — 성우가 1초에 약 5자(띄어쓰기 빼고) 읽는 것으로 글자 수 (2026-11-03 사장님: 전문적으로) */
const DURATIONS = [
  { sec: 30, name: "30초", chars: 150, use: "쇼츠·릴스 짧게" },
  { sec: 45, name: "45초", chars: 220, use: "쇼츠·릴스" },
  { sec: 60, name: "60초", chars: 300, use: "쇼츠 최대 길이" },
  { sec: 90, name: "1분 30초", chars: 450, use: "짧은 소개 영상" },
  { sec: 120, name: "2분", chars: 600, use: "매물·단지 소개" },
  { sec: 180, name: "3분", chars: 900, use: "시세·정보 영상" },
  { sec: 300, name: "5분", chars: 1500, use: "해설·분석 영상" },
  { sec: 480, name: "8분", chars: 2400, use: "깊이 있는 해설" },
  { sec: 600, name: "10분", chars: 3000, use: "롱폼" },
  { sec: 900, name: "15분", chars: 4500, use: "롱폼·강의" },
];
const LENGTHS = [
  { id: "short", name: "짧게", time: "약 1분", chars: 300 },
  { id: "mid", name: "중간", time: "약 3~5분", chars: 1200 },
  { id: "long", name: "길게", time: "약 7분", chars: 2100 },
];
