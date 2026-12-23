"use client";

import { isWebStudio, setStudioWebMember, studioBridge, watchPublished } from "../studio-web";
import { useInnerHistory } from "@/utils/useInnerHistory";
import MediaEditGrid, { type MediaOp } from "./MediaEditGrid";
import StudioMyVideoPanel from "./StudioMyVideoPanel";
import VacancyCardGrid from "./VacancyCardGrid";
import WorkCardGrid, { LinkNotice } from "./WorkCardGrid";
import { useRouter } from "next/navigation";
import StudioStatusPills from "./StudioStatusPills";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { findStudioVacancyByNo, listMyStudioVacancies } from "@/app/actions/studio";
import OnbidPicker from "./OnbidPicker";
import StudioFreeWrite from "./StudioFreeWrite";
import StudioChannelTabs, { StepLine, StepTitle } from "./StudioChannelTabs";
import StudioColumnSource from "./StudioColumnSource";
import StudioSimSource from "./StudioSimSource";
import { StudioComplexSource, StudioNewsSource } from "./StudioSnsSources";
import { BusyDots, LoadingCover } from "./StudioLoading";
import { ProCover, ProCoverOverlay, ProTag } from "@/components/admin/ProBadge";
import { PRO_ORANGE } from "@/utils/tier";

/** 뉴스·SNS자동화 [네트워크공실] 메뉴 — 2026-12-14 사장님 "안 보이게" (홈페이지는 네트워크 물건이 다 보이게 바뀌어 가져오기가 필요 없음). 다시 쓰려면 true */
const SHOW_NETWORK_MENU = false;
/** [공실뉴스 기사] 메뉴도 숨김 (2026-12-14 사장님) · [경매·공매]도 숨김 (2026-12-17 사장님: "경매 공매 양쪽에서 다 없애줘" — 앱은 HIDDEN_CATEGORIES). 다시 쓰려면 지우기 */
const HIDDEN_SNS_MENUS: string[] = ["news", "auction"];

/**
 * SNS뉴스발행 (공실마케팅 앱 전용)
 *
 * 1단계 공실 분석·캡처: 공실을 고르면 앱이 안 보이는 창에서 공실열람을 열어
 * 매물 정보를 읽고, 등록 사진 전부 + 화면 3장(공실열람 검증·지도·로드뷰)을 모은다.
 * 결과는 앱(PC)에 저장되고 기사·블로그·SNS·영상이 함께 쓴다.
 * 3단계 블로그 쓰기: 크롬 확장과 같은 블로그 프롬프트(6문체·글자 수)로 소장님 AI(ChatGPT)가 쓴다.
 * 채널 탭(StudioChannelTabs): 공실뉴스 기사 · 네이버 블로그(③④) · 인스타그램 · 스레드 · 페이스북. ①②는 분석이 끝나면 한 줄로 접힌다.
 * 4단계 네이버 블로그 채우기: 확장과 같은 디자인 4종·사진 배치·출처 블록으로 네이버 글쓰기에 채운다.
 *   발행은 회원이 누른다. 태그는 발행 창이 열릴 때 채워진다.
 * 뉴스칼럼 카테고리(StudioColumnSource): 뉴스·주제를 소재로 확장 뉴스메이커와 같은 기사·블로그·SNS 를 쓴다.
 */

type MediaThumb = { kind: string; caption: string; thumb: string | null; real?: boolean };

type Analysis = {
  vacancyId: string;
  vacancy: { title?: string; priceText?: string; saleKind?: string; fields?: { label: string; value: string }[]; themes?: string[]; infra?: string };
  media: MediaThumb[];
  failures: string[];
  hiddenCount?: number;
};
type Usage = { plan: string; monthLimit: number; monthUsed: number; monthRemaining: number | null; dailyLimit: number | null; todayUsed: number; custom: boolean };
type AiItem = { id: string; name: string; ready: boolean; ok: boolean; account?: string; plan?: string };
type StudioBridge = {
  openAiConnect: () => Promise<void>;
  ai: { list: () => Promise<AiItem[]>; connect: (id: string) => Promise<{ ok: boolean }>; finishLogin: () => Promise<void> };
  blog?: { imageStyles?: (vacancyId?: string) => Promise<{ id: string; label: string }[]> };
  vacancy: { analyze: (id: string, o?: { shots?: boolean }) => Promise<Analysis>; load: (id: string) => Promise<Analysis | null>; media?: (id: string, op: MediaOp) => Promise<Analysis>; save?: (id: string, patch: { fields?: { label: string; value: string }[]; infra?: string; themes?: string[] }) => Promise<Analysis>; list?: () => Promise<WorkRow[]>; onProgress: (fn: (t: string) => void) => () => void };
};
/** [공실 바꾸기] 목록 한 줄 — 이 PC에서 작업한 공실 (앱 studio:vacancy-list) */
type WorkRow = { vacancyId: string; no: string; title: string; priceText: string; saleKind: string; thumb: string | null; updatedAt: string; done: Record<string, boolean> };
const DONE_LABELS: [string, string][] = [["article", "기사"], ["blog", "블로그"], ["instagram", "인스타"], ["threads", "스레드"], ["facebook", "페북"], ["youtube", "유튜브"]];
const whenText = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const hm = d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `오늘 ${hm}`;
  if (new Date(now.getTime() - 86400000).toDateString() === d.toDateString()) return `어제 ${hm}`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};
type VacancyRow = { id: string; vacancy_no: number; building_name?: string | null; trade_type?: string | null; property_type?: string | null; sido?: string; sigungu?: string; dong?: string };
type MyVacancy = { id: string; vacancy_no: number; building_name: string | null; trade_type: string | null; property_type: string | null; deposit: number | null; monthly_rent: number | null; address: string; created_at: string; photo: string | null; photoCount: number };

/* 원 단위 → "3억 5,000만" (공실열람과 같은 표기) */
function won(v: number | null) {
  if (!v) return "";
  const man = Math.floor(v / 10000);
  const eok = Math.floor(man / 10000);
  const rest = man % 10000;
  if (eok && rest) return `${eok}억 ${rest.toLocaleString()}만`;
  if (eok) return `${eok}억`;
  return `${man.toLocaleString()}만`;
}
function priceText(v: MyVacancy) {
  if (v.trade_type === "월세") return `월세 ${won(v.deposit) || "0"} / ${won(v.monthly_rent) || "0"}`;
  return `${v.trade_type || ""} ${won(v.deposit)}`.trim();
}

const bridge = (): StudioBridge | null => studioBridge<StudioBridge>(); // 웹이면 웹 대역 (2026-11-03)

// "free"(블로그·SNS 글쓰기) · "myvideo"(내 영상 홍보) · "auction"(경매·공매) — 앱에서도 숨김 (2026-12-17 사장님: "블로그 SNS글쓰기 없애줘" · "내영상홍보도 없애줘" · "경매 공매 양쪽에서 다 없애줘"). 코드·쓴 글은 그대로
const HIDDEN_CATEGORIES = ["interior", "remodel", "free", "myvideo", "auction"];
/* 뉴스 카테고리 (2026-10-15 회의: 구성만 먼저, 공실뉴스부터) */
const NEWS_CATEGORIES = [
  // 2026-12-17 사장님: 앱도 웹처럼 "내 물건" (전: 공실뉴스)
  { id: "gongsil", label: "내 물건", lead: "공실 하나로 공실뉴스 기사·네이버 블로그·SNS 글을 소장님 AI가 씁니다. 등록·발행은 소장님이 누릅니다." },
  // 2026-12-17 사장님: 앱도 웹처럼 "내 기사" (전: 뉴스칼럼)
  { id: "column", label: "내 기사", lead: "뉴스나 주제 하나로 공실뉴스 기사·네이버 블로그·SNS 글을 소장님 AI가 씁니다. 원문 문장은 옮기지 않고 사실만 살려 새로 씁니다." },
  // 단지시세정보 — 앱에도 (2026-12-17 사장님: "단지 시세정보 어플에도 넣어줘"), 내 기사 밑 · 웹과 같은 화면(StudioComplexSource)
  { id: "complex", label: "단지시세정보", lead: "단지 하나의 국토부 실거래·단지 정보로 블로그·SNS 글을 씁니다. 출처·기준일을 붙이고 동·호수는 쓰지 않습니다." },
  // 자유 글쓰기 — 뉴스칼럼 밑 (2026-11-05 사장님): 공실 없이 제목·본문만 쓰고 블로그·SNS·대본, 원하면 뉴스 기사로
  { id: "free", label: "블로그·SNS 글쓰기", lead: "기사 등록 없이 블로그·SNS·쇼츠릴스 대본만 쓰는 곳이에요. 내 PC에 저장해서 건수 제한이 없고, 기사 4건에서도 빠지지 않아요." },
  // 편집이 끝난 영상 파일을 그대로 SNS에 (2026-10-29 사장님 — 뉴스칼럼과 인테리어뉴스 사이)
  { id: "myvideo", label: "내 영상 홍보", lead: "편집이 끝난 영상을 다시 굽지 않고 그대로 유튜브·인스타 릴스·스레드·페이스북에 올립니다. 글은 소장님 AI가 쓰고, [게시]는 소장님이 누릅니다." },
  // 경매·공매는 내 공실과 섞지 않고 따로 (2026-10-29 사장님) — 작업 화면은 공실뉴스와 같다
  { id: "auction", label: "경매·공매", lead: "법원 경매·캠코 공매 물건 하나로 기사·네이버 블로그·SNS 글을 소장님 AI가 씁니다. 사건번호·관리번호로 찾습니다." },
  // 인테리어뉴스·리모델링뉴스는 메뉴에서 숨김 (2026-10-29 사장님) — 코드·작업 파일은 그대로, 다시 보이려면 HIDDEN_CATEGORIES 에서 빼기
  { id: "interior", label: "인테리어뉴스", lead: "실내 사진 한 장으로 인테리어 예측 이미지와 예상 공사비를 만들고, 그 결과로 기사·블로그·SNS·유튜브 대본을 씁니다. (유료회원 전용)" },
  { id: "remodel", label: "리모델링뉴스", lead: "건물 외관 사진 한 장으로 리모델링 예측 이미지와 예상 공사비를 만들고, 그 결과로 기사·블로그·SNS·유튜브 대본을 씁니다. (유료회원 전용)" },
];
// 웹에서 보이는 카테고리 — 공실뉴스 · 뉴스칼럼(내 기사로, 2026-11-04 사장님: 공실뉴스 하단에)
// 웹은 등록한 공실만 (2026-11-21 사장님: 블로그·SNS 글쓰기·뉴스칼럼 없앰, 기사는 공실 카드의 [뉴스기사]로) — 코드는 그대로, 다시 보이려면 "column"·"free" 넣기
// 하나만 남으면 왼쪽 작은 목록 칸은 통째로 숨긴다
const WEB_CATEGORIES = ["gongsil"]; // 경매공매 숨김 · 자유 글쓰기는 "SNS 글만" 메뉴로 따로 (2026-11-10 사장님: "sns 글만 따로 빼자") // 경매·공매도 웹에 (2026-11-09 사장님: 온비드 물건을 따로 불러오게)
const WEB_LEAD: Record<string, string> = { auction: "경매·공매 물건 하나로 네이버 블로그·SNS 글·쇼츠 대본을 소장님 AI가 씁니다. 글 속 링크는 내 홈페이지의 그 물건 화면으로 갑니다. 지역·종류·반값 이하·마감 임박으로 골라 찾습니다.", news: "다른 기자가 쓴 공실뉴스 기사를 가져와 블로그·SNS 글을 씁니다. 가져온 기사는 내 홈페이지 [기사·칼럼]에도 올라가고, 글 속 링크는 내 홈페이지의 그 기사로 갑니다. 매물 기사는 가져올 수 없어요.", complex: "단지 하나의 국토부 실거래·단지 정보로 블로그·SNS 글을 씁니다. 출처·기준일을 붙이고 동·호수는 쓰지 않습니다.", column: "내가 쓴 공실뉴스 기사 하나로 네이버 블로그·SNS 글·쇼츠 대본을 소장님 AI가 씁니다. 글 속 링크는 내 홈페이지의 그 기사로 갑니다. 매물 기사는 [내 물건]에서 써 주세요." };
const LAST_KEY = "studio_last_vacancy"; // 마지막으로 작업한 공실·탭 (이 기기)
const CATEGORY_KEY = "studio_news_category"; // 마지막으로 연 카테고리
const KIND_LABEL: Record<string, string> = { photo: "등록 사진", proof: "공실열람 화면", detail: "매물 정보", map: "지도", roadview: "로드뷰", sky: "스카이뷰", ai: "AI 생성", upload: "내 사진" }; // detail·sky — 웹 실제 화면 찍기 (2026-11-09)

type Theme = { cardBg: string; textPrimary: string; textSecondary: string; border: string; bg?: string; darkMode?: boolean };

export default function StudioSnsSection({ theme, memberId }: { theme: Theme; memberId: string }) {
  const router = useRouter();
  // 웹 (2026-11-03 사장님: 앱의 공실뉴스 부분을 웹에서도) — 작업은 이 브라우저에, 공실뉴스 카테고리만
  setStudioWebMember(memberId);
  const [web, setWeb] = useState(false);
  // [내 물건 | 네트워크공실] (2026-12-03 회의) — 네트워크공실 = 건별로 가져온 남의 물건, 링크는 내 홈페이지
  const [owned, setOwnedState] = useState<"mine" | "network">("mine");
  // 왼쪽 [뉴스·SNS자동화]를 누르면 늘 [내 물건]부터 (2026-12-06 사장님) — 지난번 칸을 기억해 두지 않는다
  //  이미 이 메뉴에 있을 때 다시 눌러도 [내 물건]으로 (realty_admin 이 "gs-sns-home" 을 보낸다)
  useEffect(() => {
    const home = () => { setOwnedState("mine"); setCategoryState((c) => (c === "news" || c === "complex" || c === "column" || c === "auction" ? "gongsil" : c)); };
    window.addEventListener("gs-sns-home", home);
    return () => window.removeEventListener("gs-sns-home", home);
  }, []);
  const setOwned = (v: "mine" | "network") => setOwnedState(SHOW_NETWORK_MENU ? v : "mine");
  const [netReload, setNetReload] = useState(0);
  // [＋ 물건 가져오기] → 새 창 공실네트워크 지도(?netPick=sns)에서 보고 가져온다 (2026-12-10 사장님 회의: 목록 창 대신 지도)
  //  지도 창이 가져오거나 뺄 때마다 알려 와 카드를 다시 읽는다
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.type === "gs-net-pick") setNetReload((n) => n + 1); };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  const openNetMap = () => { window.open(`${window.location.origin}/gongsil?netPick=sns`, "gs-net-pick", "width=1400,height=900"); };
  useEffect(() => {
    if (!isWebStudio()) return;
    setWeb(true);
    // 기사 카드에서 왔으면 뉴스칼럼 — 아니면 공실뉴스
    let saved = "";
    try { saved = localStorage.getItem(CATEGORY_KEY) || ""; } catch {}
    setCategoryState(WEB_CATEGORIES.includes(saved) && !HIDDEN_SNS_MENUS.includes(saved) ? saved : "gongsil");
    watchPublished(); // 도우미로 올린 글 주소 → 홍보현황
  }, []);
  const [ai, setAi] = useState<AiItem[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [snsUsage, setSnsUsage] = useState<Usage | null>(null);
  const [youtubeUsage, setYoutubeUsage] = useState<Usage | null>(null);
  // 채널 탭 (회의 결정: 공통 ①②를 한 번 하고, 채널마다 탭)
  const [tab, setTab] = useState("article"); // 공실뉴스 기사가 맨 앞
  const [category, setCategoryState] = useState("gongsil"); // 왼쪽 뉴스 카테고리
  // 숨긴 메뉴(경매·공매 등) 화면에 머물러 있으면 내 물건으로 (2026-12-17 — 메뉴를 없앤 뒤에도 그 화면이 남지 않게)
  useEffect(() => { if (HIDDEN_CATEGORIES.includes(category) || HIDDEN_SNS_MENUS.includes(category)) setCategoryState("gongsil"); }, [category]);
  // 뉴스칼럼의 채널 탭 — 홈 "내 기사"에서 고른 채널이 있으면 그 탭으로 한 번 연다 (2026-10-28)
  const [columnTab, setColumnTab] = useState(() => {
    try {
      const t = typeof window === "undefined" ? "" : sessionStorage.getItem("gs-column-tab") || "";
      if (t) { sessionStorage.removeItem("gs-column-tab"); return t; }
    } catch {}
    return "article";
  });
  const [simTabs, setSimTabs] = useState<Record<string, string>>({ interior: "article", remodel: "article" }); // 인테리어·리모델링 채널 탭
  const [simAllowed, setSimAllowed] = useState<boolean | null>(null); // 유료회원만 (서버가 알려 줌)
  const [pro, setPro] = useState<boolean | null>(null);
  // 위 줄 "✓ 자동 저장됨 · 시각" · [다른 이름으로 저장] — 지금 열린 작업 (2026-11-10 사장님: "저장은 어떻게 하나?")
  const [colWork, setColWork] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<{ id: string; at: number } | null>(null);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ id: string; at: number }>).detail; if (d?.id) setSavedAt(d); };
    window.addEventListener("gs-work-saved", on);
    return () => window.removeEventListener("gs-work-saved", on);
  }, []);
  const askUp = () => { const f = (window as unknown as { __gsAskUpgrade?: () => void }).__gsAskUpgrade; if (f) f(); else window.open("/newsrealty/pricing", "_blank"); }; // 공실뉴스부동산 PRO — 뉴스칼럼·SNS·유튜브 (2026-11-04)
  // 공실 고르기 — "" = 지금 작업(한 줄 요약) · list = [공실 바꾸기] 작업 목록 · new = [+ 새로 작성] ①② (2026-10-24 사장님)
  // 2026-10-29 사장님: 들어오면 기사관리처럼 목록이 먼저 — [+ 새로 만들기] + 만든 작업 카드. 홈 카드·.gsn 으로 오면 바로 작업
  // 홈 공실 카드에서 막 눌렀으면(.auto) 목록을 거치지 않고 바로 그 작업으로 (2026-10-30 사장님: 목록이 잠깐 보인다)
  const [mode, setMode] = useState<"" | "list" | "new">(() => {
    try { if (typeof window !== "undefined" && JSON.parse(localStorage.getItem(LAST_KEY) || "null")?.auto) return ""; } catch {}
    return "list";
  });
  const [wideList, setWideList] = useState(true); // 뉴스칼럼·내 영상 홍보 목록일 때 폭을 넓힌다
  // .gsn 에서 연 작업 (2026-10-23, docs/2026-10-23_gsn_plan.md) — 앱이 주소 ?gsn=<id> 로 연다.
  // 각 화면이 "이 기기에 기억한 마지막 작업"을 불러오는 길을 그대로 쓴다 — 효과(useEffect)보다 먼저, 처음 그릴 때 기억을 바꿔 둔다
  const [gsnOpened] = useState(() => {
    if (typeof window === "undefined") return "";
    const u = new URL(window.location.href);
    const id = u.searchParams.get("gsn") || "";
    if (!/^[\w-]+$/.test(id)) return "";
    const cat = /^col-/.test(id) ? "column" : /^int-/.test(id) ? "interior" : /^rem-/.test(id) ? "remodel" : "gongsil";
    try {
      localStorage.setItem(CATEGORY_KEY, cat);
      if (cat === "column") { localStorage.setItem("studio_last_column", id); localStorage.setItem("studio_open_column", "1"); }
      else if (cat !== "gongsil") localStorage.setItem(`studio_last_sim_${cat}`, id);
      else localStorage.setItem(LAST_KEY, JSON.stringify({ vacancyId: id, picked: null }));
    } catch {}
    u.searchParams.delete("gsn");
    window.history.replaceState(window.history.state, "", u.toString());
    return id;
  });
  const setCategory = (id: string) => {
    setCategoryState(id);
    if (id === "gongsil" || id === "auction") setMode("list");
    try {
      localStorage.setItem(CATEGORY_KEY, id);
    } catch {}
  };
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CATEGORY_KEY);
      if (saved && NEWS_CATEGORIES.some((c) => c.id === saved) && !HIDDEN_CATEGORIES.includes(saved) && !isWebStudio()) setCategoryState(saved);
    } catch {}
  }, []);
  const loadUsage = useCallback(() => {
    fetch("/api/studio/usage", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) return;
        setUsage(d.usage);
        setSnsUsage(d.snsUsage || null);
        setYoutubeUsage(d.youtubeUsage || null);
        setSimAllowed(typeof d.simAllowed === "boolean" ? d.simAllowed : null);
        setPro(typeof d.pro === "boolean" ? d.pro : null);
      })
      .catch(() => {});
  }, []);
  useEffect(() => loadUsage(), [loadUsage]);
  const [mine, setMine] = useState<MyVacancy[] | null>(null);
  const [mineError, setMineError] = useState("");

  const [noInput, setNoInput] = useState("");
  const [picked, setPicked] = useState<VacancyRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Analysis | null>(null);
  const [curPicked, setCurPicked] = useState<VacancyRow | null>(null); // 지금 작업 중인 공실 ([취소]하면 되돌린다)
  const [works, setWorks] = useState<WorkRow[] | null>(null);
  const [workQ, setWorkQ] = useState("");
  const [showMedia, setShowMedia] = useState(false); // 요약 줄 [분석 내용 보기]
  const loadWorks = useCallback(() => {
    const b = bridge();
    if (!b?.vacancy.list) return setWorks([]);
    b.vacancy.list().then(setWorks).catch(() => setWorks([]));
  }, []);
  useEffect(() => loadWorks(), [loadWorks]);
  const loadAi = useCallback(async () => {
    const b = bridge();
    if (b) setAi(await b.ai.list());
  }, []);

  useEffect(() => {
    loadAi();
    const onFocus = () => loadAi();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadAi]);

  useEffect(() => {
    // 공실관리 표에서 광고종료 공실을 눌러 들어와도 그 공실이 골라져 있게 (2026-10-30)
    let lastId = "";
    try { lastId = JSON.parse(localStorage.getItem(LAST_KEY) || "null")?.vacancyId || ""; } catch {}
    listMyStudioVacancies(lastId).then((res) => {
      if (res.success) setMine(res.data);
      else {
        setMine([]);
        setMineError(res.error);
      }
    });
  }, [memberId]);



  const pickByNo = async () => {
    setError("");
    // 경매·공매 메뉴는 사건번호·관리번호만 — 숫자만 넣으면 남의 공실번호라 막는다 (다른 부동산 공실은 아직 쓰지 않는다, 2026-10-29)
    if (/^\d{1,9}$/.test(noInput.trim())) return setError("경매·공매 사건번호나 관리번호를 넣어 주세요. 다른 부동산 공실은 아직 쓸 수 없어요.");
    const res = await findStudioVacancyByNo(noInput);
    if (!res.success) return setError(res.error);
    choose(res.data as VacancyRow);
  };
  /* 공실을 고르면 — 이 PC에 작업이 있으면 바로 열고, 처음이면 분석·캡처를 저절로 시작 */
  const chooseRef = useRef<(v: VacancyRow) => void>(() => {});
  const choose = (v: VacancyRow) => {
    setPicked(v);
    setError("");
    if (works?.some((w) => w.vacancyId === v.id)) void openWork(v.id, v);
    else setResult(null); // 처음 고른 공실은 [분석·캡처 시작]을 눌러야 시작 (2026-11-09 사장님: "선택하자마자 그러면 안 되지, 분석하기 했을 때 해야지")
  };
  chooseRef.current = choose;
  // 지도에서 고른 경매·공매 — 바로 작업으로 만들어 카드가 생기게 (2026-12-10 사장님: "가져왔는데 안 보이네")
  //  처음부터 화면 캡처까지 다 한다 (2026-12-10 사장님: "처음할때 그렇게 해줘" — 11-10 "캡처는 [다시 분석]에서" 규칙을 바꿈)
  const auctionPickRef = useRef<(v: VacancyRow) => void>(() => {});
  /* 목록 카드에서 열기 (2026-10-29) — 써 둔 작업이 있으면 그 채널 탭으로, 처음이면 분석·캡처부터 */
  const openFromCard = async (p: VacancyRow, t: string) => {
    if (works?.some((w) => w.vacancyId === p.id)) {
      await openWork(p.id, p);
      chooseTab(t);
    } else {
      setPicked(p);
      setTab(t);
      setError("");
      setResult(null);
      // 카드에서 눌렀으면 공실 고르기 없이 그 공실 작업 화면을 바로 연다 → 누른 탭 (2026-11-21 사장님: "공실고르기를 하면 안되고 그 공실이 나와야지")
      // 공실 정보·등록 사진만 먼저 보여 주고, 분석·캡처는 [분석·캡처 시작]을 눌렀을 때 (2026-12-23 사장님: "누르자마자 분석부터 하면 뜬금없어")
      setFromCard(true);
      setMode("");
      void analyze(p, false);
    }
  };
  /* 작업해 둔 공실 열기 — 분석·캡처는 다시 하지 않는다 */
  const openWork = async (id: string, v?: VacancyRow) => {
    const b = bridge();
    if (!b) return;
    const r = await b.vacancy.load(id).catch(() => null);
    if (!r) return v ? analyze(v) : setError("이 공실 작업을 열지 못했어요.");
    const no = Number((r.vacancy.fields || []).find((f) => f.label === "공실광고번호")?.value) || 0;
    const row: VacancyRow = v || { id, vacancy_no: no, building_name: r.vacancy.title || "" };
    setPicked(row);
    await applyResult(r, row);
    chooseTab("article");
  };
  const openList = () => { setMode("list"); setWorkQ(""); loadWorks(); };
  const [fromCard, setFromCard] = useState(false); // 카드에서 연 공실 — ① 공실 고르기 칸을 숨긴다
  const [loadTitle, setLoadTitle] = useState("분석·캡처 중"); // 처음 열 때는 "공실 불러오는 중" (화면 캡처 없음)
  const openNew = () => { setFromCard(false); setMode("new");setPicked(null); setNoInput(""); setError(""); };
  const cancelPick = () => { setMode(""); setPicked(curPicked); setError(""); };

  /* 분석 결과를 화면에 올린다 (써 둔 기사·블로그·SNS 는 채널 탭이 불러온다) */
  const applyResult = async (r: Analysis, v: VacancyRow) => {
    setResult(r);
    setMode("");
    setCurPicked(v);
    setShowMedia(false);
    loadWorks();
    // 다른 메뉴(예: 기사쓰기)에 갔다 와도 이어서 보이게 이 기기에 기억한다
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ vacancyId: r.vacancyId, picked: v }));
    } catch {}
  };

  // 돌아오면 마지막 공실과 탭을 다시 불러온다 (분석·캡처는 다시 하지 않는다)
  useEffect(() => {
    const b = bridge();
    if (!b) return;
    let saved: { vacancyId: string; picked: VacancyRow; tab?: string; auto?: boolean } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(LAST_KEY) || "null");
      // auto 는 홈 카드에서 막 누른 한 번만 — 지워 두어 다음에 들어올 때 저절로 분석하지 않게
      if (saved?.auto) localStorage.setItem(LAST_KEY, JSON.stringify({ ...saved, auto: undefined }));
    } catch {}
    if (!saved?.vacancyId) return;
    // 그냥 들어오면 목록부터 — 홈 카드에서 막 눌렀거나(.auto) .gsn 파일로 열었을 때만 그 작업을 바로 연다
    if (!saved.auto && !gsnOpened) return;
    b.vacancy.load(saved.vacancyId).catch(() => null).then(async (r) => {
      if (!r) {
        // 처음 작업하는 공실 — 홈 카드에서 누른 공실로 바로 분석·캡처, 끝나면 누른 채널 탭 (2026-10-29 사장님)
        if (!saved!.auto || !saved!.picked) { setMode("list"); return; }
        setPicked(saved!.picked);
        if (saved!.tab) setTab(saved!.tab);
        setFromCard(true); setMode(""); // 불러오는 동안 ① 공실 고르기 칸은 숨긴다 (2026-11-21)
        await analyze(saved!.picked, false); // 공실 정보만 먼저, 분석·캡처는 단추로 (2026-12-23 사장님)
        return;
      }
      // .gsn 에서 연 작업은 고른 공실 정보가 없다 — 불러온 공실 정보로 채운다 (2026-10-23)
      const no = Number((r.vacancy.fields || []).find((f) => f.label === "공실광고번호")?.value) || 0;
      const picked: VacancyRow = saved!.picked || { id: r.vacancyId, vacancy_no: no, building_name: r.vacancy.title || "" };
      setPicked(picked);
      await applyResult(r, picked);
      if (saved!.tab) setTab(saved!.tab);
    }).catch(() => setMode("list"));
  }, []);
  const chooseTab = (id: string) => {
    setTab(id);
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_KEY) || "null");
      if (saved) localStorage.setItem(LAST_KEY, JSON.stringify({ ...saved, tab: id }));
    } catch {}
  };

  const analyze = async (v: VacancyRow | null = picked, shots = true) => {
    const b = bridge();
    if (!b || !v) return;
    setLoadTitle(shots ? "분석·캡처 중" : "공실 불러오는 중");
    setBusy(true);
    setError("");
    const off = b.vacancy.onProgress(setProgress);
    try {
      const r = await b.vacancy.analyze(v.id, { shots });
      const again = result?.vacancyId === v.id; // [다시 분석·캡처] — 끝나면 [분석 내용] 탭으로 모은 사진을 바로 보여 준다
      await applyResult(r, v);
      if (again) { setShowMedia(true); chooseTab("source"); }
    } catch (e) {
      setError((e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""));
    } finally {
      off();
      setProgress("");
      setBusy(false);
    }
  };

  auctionPickRef.current = (v: VacancyRow) => {
    setFromCard(false);
    setMode("new");
    choose(v);
    if (!works?.some((w) => w.vacancyId === v.id)) void analyze(v, false); // 정보만 먼저 (2026-12-23)
  };
  /* 공실열람 새 창 — 앱에서는 평소 크롬 새 창, 웹에서는 새 탭 */
  // 경매·공매도 지도에서 고르기 (2026-12-10 사장님) — 새 창 공실열람(?auctionPick=sns)에서 물건 상세 아래 [이 물건으로 SNS 글 쓰기]
  const openAuctionMap = () => { window.open(`${window.location.origin}/gongsil?auctionPick=sns`, "gs-auction-pick", "width=1400,height=900"); };
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.type === "gs-auction-pick" && e.data.row?.id) auctionPickRef.current(e.data.row as VacancyRow); };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);

  const card: React.CSSProperties = { background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: "22px 24px", marginBottom: 16 };
  const stepTitle = (n: number, t: string) => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
      <span style={{ width: 24, height: 24, borderRadius: "50%", background: "#1a3a6b", color: "#fff", fontSize: 13, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: theme.textPrimary }}>{t}</h3>
    </div>
  );
  /* 분석 사진 정리 (2026-10-28 사장님) — 화면은 MediaEditGrid (뉴스칼럼과 같이 씀) */
  /* 분석 내용 고치기 (2026-11-06 사장님: "분석 내용 · 글의 재료를 수정할 수 있어야 함") — [✎ 고치기] → 칸에서 고치고 [저장] */
  const [edit, setEdit] = useState<{ fields: { label: string; value: string }[]; infra: string; themes: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const canEdit = Boolean(bridge()?.vacancy.save);
  useEffect(() => { setEdit(null); }, [result?.vacancyId, result?.vacancy]); // 다른 공실을 고르거나 다시 분석하면 고치던 것은 접는다
  const startEdit = () => result && setEdit({ fields: (result.vacancy.fields || []).map((f) => ({ ...f })), infra: result.vacancy.infra || "", themes: (result.vacancy.themes || []).join(", ") });
  const saveEdit = async () => {
    const b = bridge();
    if (!result || !edit || !b?.vacancy.save) return;
    setSaving(true);
    try {
      setResult(await b.vacancy.save(result.vacancyId, { fields: edit.fields, infra: edit.infra, themes: edit.themes.split(/[,，\n]/) }));
      setEdit(null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setSaving(false);
  };
  const mediaOp = async (op: MediaOp) => {
    const b = bridge();
    if (!result || !b?.vacancy.media) throw new Error("앱을 새 버전으로 다시 켜 주세요.");
    setResult(await b.vacancy.media(result.vacancyId, op));
  };
  // "무엇을 그릴까요?" 추천 — 공실 정보(종류·주변 역·동네·테마)로 바로 만든다, AI 안 씀 (2026-10-28 사장님)
  const aiIdeas = (r: Analysis): string[] => {
    const t = r.vacancy.title || "";
    const dong = (/(\S+동)(?=\s|$)/.exec(t) || [])[1] || "";
    const station = (/지하철역:\s*([^,/]+?역)/.exec(r.vacancy.infra || "") || [])[1]?.replace(/\s*\d+호선/, "").trim() || "";
    const biz = /상가|사무실|오피스(?!텔)|빌딩|건물|공장|창고|토지|지식산업/.test(t);
    const out = biz
      ? [`${t} 건물 외관, 맑은 날 낮, 정면 3/4 시점`, "깔끔하게 정리된 사무 공간 내부, 큰 창으로 들어오는 자연광", "1층 상가 전면 유리창과 보행자가 있는 거리 (간판 글자 없이)"]
      : [`${t} 건물 외관, 맑은 날 낮`, "밝은 채광의 거실과 큰 창, 깔끔한 바닥", "정돈된 주방과 수납공간이 보이는 실내", "아늑한 침실, 부드러운 오후 햇살"];
    if (station) out.push(`${station} 주변 거리와 출구 풍경, 사람들이 오가는 낮`);
    if (dong) out.push(`${dong} 골목과 동네 상권 분위기, 따뜻한 저녁 조명`);
    if (/공원/.test(r.vacancy.infra || "")) out.push("가까운 공원과 산책로, 푸른 나무와 벤치");
    if (/학교|초등/.test(r.vacancy.infra || "")) out.push("등굣길 학교 앞 안전한 보행로, 아침 햇살");
    for (const th of r.vacancy.themes || []) {
      if (/반려/.test(th)) out.push("반려동물과 함께하는 밝은 거실");
      if (/주차/.test(th)) out.push("넓고 정돈된 건물 주차장");
      if (/엘리베이터/.test(th)) out.push("깔끔한 엘리베이터 홀과 복도");
    }
    return Array.from(new Set(out)).slice(0, 8);
  };
  const aiSeed = (r: Analysis) => [r.vacancy.title, r.vacancy.themes?.slice(0, 3).join(" "), "밝은 채광의 실내"].filter(Boolean).join(", ");
  /* 분석 내용 — 모은 사진·화면 (요약 줄 [분석 내용 보기]) */
  const mediaGrid = (r: Analysis) => (
    <>
      <div style={{ fontSize: 13, color: theme.textSecondary, lineHeight: 1.7 }}>
        상세 항목 {r.vacancy.fields?.length || 0}개{r.vacancy.themes?.length ? ` · ${r.vacancy.themes.join(" ")}` : ""}
        {r.vacancy.infra ? <div>주변환경: {r.vacancy.infra}</div> : null}
      </div>
      <MediaEditGrid theme={theme} items={r.media} hiddenCount={r.hiddenCount || 0} styleKey={r.vacancyId} ideas={aiIdeas(r)} seed={aiSeed(r)} onOp={mediaOp} />
      {r.failures.length > 0 && <div style={{ marginTop: 12, fontSize: 13, color: "#b45309" }}>못 가져온 것: {r.failures.join(" / ")}</div>}
    </>
  );
  // 건물 이름이 없는 공실(빌라 등)은 동·종류로 (2026-11-16 사장님: "92199 · 이름 없음"으로 보이던 것) — 그래도 없을 때만 "이름 없음"
  const vacancyLabel = (v: VacancyRow, fallback?: string) => `${v.vacancy_no} · ${v.building_name || [v.sigungu, v.dong].filter(Boolean).join(" ") || fallback || "이름 없음"}${v.trade_type ? ` · ${v.trade_type}` : ""}`;
  const connectedAi = ai.filter((a) => a.ok);

  const navy = theme.darkMode ? "#5b8def" : "#1a3a6b";
  // 화면 캡처까지 했는지 — 처음엔 공실 정보·등록 사진만 불러오고, 캡처는 [화면 캡처·분석]을 눌렀을 때 (2026-11-21 사장님)
  const captured = Boolean(result?.media.some((m) => ["proof", "map", "roadview", "capture"].includes(String(m.kind))));
  const mediaNote = result ? (captured ? `사진·화면 ${result.media.length}장 · 화면 캡처 완료` : `공실 정보 불러옴 · 등록 사진 ${result.media.length}장`) : "";
  const desk = (category === "gongsil" || category === "auction") && Boolean(result) && mode === "";
  const netNoArticle = category === "gongsil"; // 공실 — 공실뉴스 기사 칸 없음 (네트워크공실 2026-12-10, 내 물건도 2026-12-23 사장님 "공실뉴스기사는 없애줘") · 블로그·SNS·쇼츠만
  // 뉴스칼럼·내 영상 홍보도 작업대 모양일 때는 여백 없이 꽉 채운다 (2026-11-03 사장님: 공실뉴스 디자인으로)
  const [subDesk, setSubDesk] = useState(false);
  const [listCall, setListCall] = useState(0); // 내 기사·단지시세정보 작업 화면 → 위 줄 [← 목록] (2026-12-23)
  // 자유 글쓰기로 만든 글을 연 작업 화면 — 뉴스칼럼 작업 화면을 같이 쓰지만 메뉴는 자유 글쓰기에 그대로 (2026-11-06 사장님: "자유글쓰기 클릭하면 뉴스칼럼으로 들어가네")
  const [freeOpen, setFreeOpen] = useState<string | null>(null);
  useEffect(() => { if (category !== "free") setFreeOpen(null); }, [category]);
  // [기사]·[단지시세정보] 카드로 연 글쓰기 작업 — 뉴스칼럼 작업대를 같이 쓰고 공실뉴스 기사 칸은 뺀다 (2026-12-10 사장님)
  const [srcOpen, setSrcOpen] = useState<string | null>(null);
  useEffect(() => { setSrcOpen(null); }, [category]);
  const srcCat = category === "news" || category === "complex";
  const openSrcWork = (id: string, t: string) => {
    try { localStorage.setItem("studio_last_column", id); localStorage.setItem("studio_open_column", "1"); } catch {}
    setColumnTab(t || "blog");
    setSrcOpen(id);
  };
  // [새 기사 작성] › [블로그·SNS로만 쓰기]로 넘어오면 그 글의 작업 화면을 바로 연다 (2026-11-10)
  useEffect(() => {
    if (category !== "free") return;
    try {
      const id = localStorage.getItem("studio_open_free") || "";
      if (!id) return;
      localStorage.removeItem("studio_open_free");
      localStorage.setItem("studio_last_column", id); localStorage.setItem("studio_open_column", "1");
      const k = "gs-allwrite:column"; const v = JSON.parse(localStorage.getItem(k) || "{}");
      localStorage.setItem(k, JSON.stringify({ ...v, article: { kind: "news", length: "normal", ...(v.article || {}), on: false } }));
      setColumnTab("blog");
      setFreeOpen(id);
    } catch { /* */ }
  }, [category]); // eslint-disable-line react-hooks/exhaustive-deps
  const fullDesk = subDesk && (category === "column" || category === "myvideo" || (category === "free" && Boolean(freeOpen)) || (srcCat && Boolean(srcOpen)));
  // 뒤로가기 = 작업대 → 공실 목록, 앞으로가기 = 그 작업대로 다시 (2026-11-03 사장님)
  useInnerHistory("sns-desk", desk, () => openList(), () => {
    if (result) return setMode("");
    // 다른 메뉴에 갔다 와서 화면이 새로 그려졌다 — 마지막에 작업한 공실을 다시 연다 (분석·캡처는 다시 하지 않는다)
    try { const id = JSON.parse(localStorage.getItem(LAST_KEY) || "null")?.vacancyId; if (id) void openWork(id); } catch {}
  });
  const soft = theme.darkMode ? "rgba(255,255,255,0.04)" : "#f8fafc";
  /* 작업대 왼쪽 맨 위 — 이 공실 (2026-11-03 사장님 시안 A3) */
  const head = result && (
    <div>
      <StepTitle theme={theme} n={1} label={category === "auction" ? "물건" : "공실"} state="done" />
      <div style={{ position: "relative", border: `1px solid ${theme.border}`, borderRadius: 12, padding: 12, minHeight: busy ? 150 : undefined }}>
        {busy && <LoadingCover theme={theme} title="분석·캡처 중" detail={progress} />}
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ width: 64, height: 64, borderRadius: 8, overflow: "hidden", background: theme.darkMode ? "#374151" : "#e5e7eb", flexShrink: 0 }}>
            {result.media[0]?.thumb && <img src={result.media[0].thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: theme.textPrimary, display: "flex", alignItems: "center", gap: 6, overflow: "hidden" }}>
              {result.vacancy.saleKind && <span style={{ flexShrink: 0, fontSize: 11, fontWeight: 800, padding: "1px 7px", borderRadius: 999, background: "#fee2e2", color: "#b91c1c" }}>{result.vacancy.saleKind}</span>}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{picked ? vacancyLabel(picked, result.vacancy.title) : result.vacancy.title}</span>
            </div>
            <div style={{ fontSize: 12.5, color: theme.textSecondary, marginTop: 3, lineHeight: 1.45 }}>
              {[result.vacancy.title, result.vacancy.priceText].filter(Boolean).join(" · ")}<br />{mediaNote}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
          <button onClick={() => chooseTab("source")} style={{ flex: 1, padding: "7px 0", borderRadius: 8, border: `1px solid ${theme.border}`, background: soft, color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}><span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5 }}><svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0 }}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 14h7M8.5 18h4" /></svg>분석 내용</span></button>
          <button onClick={() => void analyze(picked)} disabled={busy} title="같은 공실의 사진·화면을 새로 받습니다"
            style={{ flex: 1, padding: "7px 0", borderRadius: 8, border: 0, background: navy, color: "#fff", fontSize: 12.5, fontWeight: 800, cursor: busy ? "default" : "pointer" }}>
            {busy ? <>분석 중<BusyDots /></> : captured ? "↻ 다시 분석" : "화면 캡처·분석"}
          </button>
        </div>
        {error && <div style={{ marginTop: 8, fontSize: 12.5, color: "#c53030" }}>{error}</div>}
      </div>
    </div>
  );
  /* 작업대 가운데 [📋 분석 내용] — 기사·블로그·SNS 가 이 내용만 보고 쓴다 */
  const analysisView = result && (
    <div style={{ background: theme.cardBg, borderRadius: 14, border: `1px solid ${theme.border}`, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 18px", borderBottom: `1px solid ${theme.border}`, fontSize: 12.5, color: theme.textSecondary, flexWrap: "wrap" }}>
        <span style={{ flex: 1, minWidth: 260 }}>AI가 이 내용만 보고 기사·블로그·SNS를 씁니다. 사진은 끌어서 순서를 바꾸고 빼거나 더할 수 있어요.</span>
        <span>{mediaNote}</span>
        <button onClick={() => void analyze(picked)} disabled={busy} style={{ border: 0, background: "transparent", color: theme.darkMode ? "#93c5fd" : "#2563eb", fontSize: 12.5, fontWeight: 800, cursor: busy ? "default" : "pointer" }}>{busy ? "분석 중…" : captured ? "↻ 다시 분석·캡처" : "화면 캡처·분석"}</button>
      </div>
      {/* 고치기 줄 — [✎ 고치기] / 고치는 중이면 [저장] [취소] (2026-11-06) */}
      {canEdit && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 22px 0" }}>
          {edit ? (
            <>
              <span style={{ flex: 1, fontSize: 12.5, color: theme.textSecondary }}>고친 내용은 저장한 뒤 쓰는 글부터 반영돼요. [다시 분석]하면 새로 읽은 값으로 바뀌어요.</span>
              <button onClick={() => setEdit(null)} disabled={saving} style={{ padding: "7px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.cardBg, color: theme.textPrimary, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>취소</button>
              <button onClick={() => void saveEdit()} disabled={saving} style={{ padding: "7px 16px", borderRadius: 8, border: 0, background: navy, color: "#fff", fontSize: 13, fontWeight: 800, cursor: saving ? "default" : "pointer" }}>{saving ? "저장 중…" : "저장"}</button>
            </>
          ) : (
            <>
              <span style={{ flex: 1 }} />
              <button onClick={startEdit} style={{ padding: "7px 14px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.cardBg, color: theme.textPrimary, fontSize: 13, fontWeight: 800, cursor: "pointer" }}>✎ 분석 내용 고치기</button>
            </>
          )}
        </div>
      )}
      <div style={{ padding: "18px 22px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <div style={{ border: `1px solid ${edit ? navy : theme.border}`, borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: theme.textPrimary, marginBottom: 10 }}>{category === "auction" ? "물건 정보" : "공실 정보"} <span style={{ fontSize: 12, fontWeight: 600, color: theme.textSecondary }}>상세 항목 {(edit ? edit.fields : result.vacancy.fields || []).length}개</span></div>
          {edit ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {edit.fields.map((f, i) => (
                <div key={i} style={{ display: "flex", gap: 6 }}>
                  <input value={f.label} onChange={(e) => setEdit({ ...edit, fields: edit.fields.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} placeholder="항목" style={{ width: 110, flexShrink: 0, padding: "6px 8px", border: `1px solid ${theme.border}`, borderRadius: 6, fontSize: 13, background: theme.cardBg, color: theme.textSecondary }} />
                  <input value={f.value} onChange={(e) => setEdit({ ...edit, fields: edit.fields.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)) })} placeholder="내용" style={{ flex: 1, minWidth: 0, padding: "6px 8px", border: `1px solid ${theme.border}`, borderRadius: 6, fontSize: 13, fontWeight: 600, background: theme.cardBg, color: theme.textPrimary }} />
                  <button onClick={() => setEdit({ ...edit, fields: edit.fields.filter((_, k) => k !== i) })} title="이 항목 빼기" style={{ width: 28, flexShrink: 0, border: 0, background: "transparent", color: "#c53030", fontSize: 16, cursor: "pointer" }}>×</button>
                </div>
              ))}
              <button onClick={() => setEdit({ ...edit, fields: [...edit.fields, { label: "", value: "" }] })} style={{ alignSelf: "flex-start", marginTop: 4, padding: "5px 12px", borderRadius: 6, border: `1px dashed ${theme.border}`, background: "transparent", color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>+ 항목 더하기</button>
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", rowGap: 7, columnGap: 10, fontSize: 13.5 }}>
                {(result.vacancy.fields || []).map((f, i) => (
                  <React.Fragment key={i}><span style={{ color: theme.textSecondary }}>{f.label}</span><b style={{ fontWeight: 600, color: theme.textPrimary, wordBreak: "break-all" }}>{f.value}</b></React.Fragment>
                ))}
              </div>
              {!result.vacancy.fields?.length && <div style={{ fontSize: 13, color: theme.textSecondary }}>읽은 항목이 없습니다. [↻ 다시 분석·캡처]를 눌러 주세요.</div>}
            </>
          )}
        </div>
        <div style={{ border: `1px solid ${edit ? navy : theme.border}`, borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: theme.textPrimary, marginBottom: 10 }}>주변 환경 · 특징</div>
          {edit ? (
            <>
              <textarea value={edit.infra} onChange={(e) => setEdit({ ...edit, infra: e.target.value })} rows={6} placeholder="역·학교·상권 등 주변 환경" style={{ width: "100%", boxSizing: "border-box", padding: "8px 10px", border: `1px solid ${theme.border}`, borderRadius: 6, fontSize: 13.5, lineHeight: 1.6, resize: "vertical", background: theme.cardBg, color: theme.textPrimary, fontFamily: "inherit" }} />
              <div style={{ fontSize: 12.5, color: theme.textSecondary, margin: "10px 0 4px" }}>특징 (쉼표로 나눠요)</div>
              <input value={edit.themes} onChange={(e) => setEdit({ ...edit, themes: e.target.value })} placeholder="예: 역세권, 남향, 즉시입주" style={{ width: "100%", boxSizing: "border-box", padding: "6px 10px", border: `1px solid ${theme.border}`, borderRadius: 6, fontSize: 13, background: theme.cardBg, color: theme.textPrimary }} />
            </>
          ) : (
            <>
              <div style={{ fontSize: 13.5, color: theme.textPrimary, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{result.vacancy.infra || <span style={{ color: theme.textSecondary }}>주변 환경 정보가 없습니다.</span>}</div>
              {!!result.vacancy.themes?.length && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
                  {result.vacancy.themes.map((t) => <span key={t} style={{ padding: "4px 10px", borderRadius: 14, background: soft, border: `1px solid ${theme.border}`, fontSize: 12.5, fontWeight: 600, color: theme.textPrimary }}>{t}</span>)}
                </div>
              )}
            </>
          )}
        </div>
        <div style={{ gridColumn: "1 / -1", border: `1px solid ${theme.border}`, borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: theme.textPrimary, marginBottom: 4 }}>사진 · 화면 <span style={{ fontSize: 12, fontWeight: 600, color: theme.textSecondary }}>글에 들어갈 순서</span></div>
          <MediaEditGrid theme={theme} items={result.media} hiddenCount={result.hiddenCount || 0} styleKey={result.vacancyId} ideas={aiIdeas(result)} seed={aiSeed(result)} onOp={mediaOp} />
          {result.failures.length > 0 && <div style={{ marginTop: 12, fontSize: 13, color: "#b45309", background: theme.darkMode ? "rgba(180,83,9,0.12)" : "#fffbeb", borderRadius: 8, padding: "8px 10px" }}>못 가져온 것: {result.failures.join(" / ")}</div>}
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
      {/* 왼쪽: 작업 메뉴 — 제목·내 AI 연결·카테고리 (메인 메뉴처럼 글자 위주로 얌전하게) · 웹은 공실뉴스 하나뿐이라 숨김 (2026-11-21) */}
      {/* 웹은 [내 물건] [네트워크공실] 두 칸 — 보고서·홍보지처럼 (2026-12-03 사장님: "카테고리탭으로 나누게") */}
      {<aside style={{ width: 210, flexShrink: 0, background: theme.cardBg, borderRight: `1px solid ${theme.border}`, padding: "22px 14px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
        {/* 웹 — 홈 위쪽과 같은 [AI 설정] · [자동화 도우미] 두 칸을 메뉴 맨 위에 (2026-12-10 사장님) */}
        {web && <StudioStatusPills theme={theme} />}
        <h2 style={{ margin: "0 4px", fontSize: 19, fontWeight: 800, color: theme.textPrimary }}>SNS뉴스발행</h2>
          {/* 연결되면 초록, 아니면 회색 — 누르면 [내 AI 연결] 창 (앱만 — 웹은 왼쪽 큰 메뉴의 [AI 설정]) */}
          {!web && <button onClick={() => bridge()?.openAiConnect()} title="내 AI 연결"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "9px 12px", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 700,
              background: connectedAi.length ? (theme.darkMode ? "rgba(34,197,94,0.12)" : "#ecfdf5") : theme.cardBg, border: `1px solid ${connectedAi.length ? (theme.darkMode ? "rgba(110,231,183,0.6)" : "#6ee7b7") : theme.border}`, color: connectedAi.length ? (theme.darkMode ? "#6ee7b7" : "#047857") : theme.textPrimary }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: connectedAi.length ? "#22c55e" : "#cbd5e1", boxShadow: connectedAi.length ? "0 0 0 3px rgba(34,197,94,0.2)" : "none" }} />
            {connectedAi.length ? `AI 설정 · ${connectedAi.map((a) => a.name).join(", ")}` : "AI 설정"}
          </button>}
        <nav style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 6 }}>
          {/* 웹 — 내 물건(내가 등록한 공실) · 네트워크공실(건별로 가져온 남의 물건, 2026-12-03 회의) */}
          {/* 2026-12-10 사장님 회의: 네 칸 — 기사(공실뉴스 기사만, 매물 기사 빼고) · 단지시세정보(국토부 실거래) */}
          {/* 2026-12-10 사장님: 경매·공매도 웹 메뉴에 — 링크는 내 홈페이지 */}
          {/* 2026-12-10 사장님 회의: 물건과 짝 — 내 물건·네트워크공실 / 내 기사(내가 쓴 기사, 매물 기사 빼고)·공실뉴스 기사(가져온 남의 기사) */}
          {web && ([["mine", "내 물건"], ["network", "네트워크공실"], ["auction", "경매·공매"], ["column", "내 기사"], ["news", "공실뉴스 기사"], ["complex", "단지시세정보"]] as const).filter(([k]) => (SHOW_NETWORK_MENU || k !== "network") && !HIDDEN_SNS_MENUS.includes(k)).map(([k, label]) => {
            const on = k === "news" || k === "complex" || k === "column" || k === "auction" ? category === k : category === "gongsil" && owned === k;
            return (
              <button key={k} onClick={() => { if (k === "news" || k === "complex" || k === "column" || k === "auction") { setCategory(k); return; } setOwned(k); setCategory("gongsil"); }}
                style={{ display: "flex", alignItems: "center", textAlign: "left", padding: "9px 12px", border: 0, borderRadius: 8, cursor: "pointer", fontFamily: "inherit", fontSize: 14,
                  fontWeight: on ? 700 : 500, color: on ? (theme.darkMode ? "#ffffff" : "#1a3a6b") : theme.textSecondary, background: on ? (theme.darkMode ? "rgba(255,255,255,0.10)" : "rgba(26,58,107,0.08)") : "transparent",
                  boxShadow: on ? `inset 3px 0 0 ${(theme.darkMode ? "#ffffff" : "#1a3a6b")}` : "none" }}>
                {label}
              </button>
            );
          })}
          {!web && NEWS_CATEGORIES.filter((c) => !HIDDEN_CATEGORIES.includes(c.id) && (!web || WEB_CATEGORIES.includes(c.id))).map((c) => {
            const on = category === c.id;
            return (
              <button key={c.id} onClick={() => setCategory(c.id)}
                style={{ display: "flex", alignItems: "center", gap: 6, textAlign: "left", padding: "9px 12px", border: 0, borderRadius: 8, cursor: "pointer", fontFamily: "inherit", fontSize: 14,
                  fontWeight: on ? 700 : 500, color: on ? (theme.darkMode ? "#ffffff" : "#1a3a6b") : theme.textSecondary, background: on ? (theme.darkMode ? "rgba(255,255,255,0.10)" : "rgba(26,58,107,0.08)") : "transparent",
                  boxShadow: on ? `inset 3px 0 0 ${(theme.darkMode ? "#ffffff" : "#1a3a6b")}` : "none" }}>
                {/* 공실뉴스부동산(유료) 전용 — NEWS 딱지 대신 왼쪽 메뉴처럼 글자 오른쪽 위 주황 점, 모든 회원에게 (2026-11-10 사장님: "뉴스칼럼 자유글쓰기 경매공매는 유료 회원전용 · news 대신 점으로") */}
                <span style={{ flex: 1, whiteSpace: "nowrap" }}>{c.label}{(c.id === "column" || c.id === "free" || c.id === "auction" || c.id === "complex") && (
                  <span aria-label="공실뉴스부동산 전용" title="공실뉴스부동산 전용" style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: PRO_ORANGE, marginLeft: 3, verticalAlign: "top", position: "relative", top: 1 }} />
                )}</span>
                {(c.id === "interior" || c.id === "remodel") && (
                  <span title="공실마케팅 회원 전용" style={{ flexShrink: 0, padding: "2px 6px", borderRadius: 4, background: "#f97316", color: "#fff", fontSize: 10, fontWeight: 800, letterSpacing: 0.2, lineHeight: 1.3 }}>Membership</span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>}

      {/* 오른쪽 — 위 줄(제목 · 이용 횟수 · [파일 ▾]) + 작업 공간 (2026-11-03 사장님: 메뉴는 원래대로 왼쪽에) */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
      <div style={{ height: 56, flexShrink: 0, display: "flex", alignItems: "center", gap: 12, padding: "0 24px", background: theme.cardBg, borderBottom: `1px solid ${theme.border}` }}>
        {(desk || (fullDesk && category !== "myvideo")) && <button type="button" onClick={() => { if (desk) openList(); else setListCall((n) => n + 1); }} title={category === "auction" ? "물건 목록으로" : desk ? "공실 목록으로" : "목록으로"} style={{ border: 0, background: "transparent", padding: "4px 2px", color: theme.textSecondary, fontSize: 14, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>← 목록</button>}
        <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: theme.textPrimary, whiteSpace: "nowrap" }}>{web && category === "column" ? "내 기사" : web && category === "news" ? "공실뉴스 기사" : web && category === "complex" ? "단지시세정보" : web && category === "auction" ? "경매·공매" : web && category === "gongsil" ? (owned === "network" ? "네트워크공실" : "내 물건") : web && WEB_CATEGORIES.length === 1 ? "SNS뉴스발행" : NEWS_CATEGORIES.find((c) => c.id === category)?.label}</h3>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "nowrap" }}>
          {(() => {
            const id = category === "gongsil" || category === "auction" ? (desk && result ? result.vacancyId : null) : (category === "column" || (category === "free" && freeOpen) || (srcCat && srcOpen)) ? colWork : null;
            if (!id) return null;
            const at = savedAt?.id === id ? new Date(savedAt.at).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }) : "";
            return (<>
              <span title="쓰거나 고치면 이 브라우저와 PC 저장 폴더(01 뉴스SNS발행)에 저절로 저장돼요" style={{ fontSize: 12.5, fontWeight: 700, color: theme.textSecondary, whiteSpace: "nowrap" }}>✓ 자동 저장됨{at ? ` · ${at}` : ""}</span>
              <button type="button" onClick={async () => { try { const r = await studioBridge<{ file?: { saveAs: (id: string) => Promise<{ name: string } | null> } }>()?.file?.saveAs(id); if (r) setSavedAt({ id, at: Date.now() }); } catch (e) { alert(e instanceof Error ? e.message : String(e)); } }}
                title="원하는 곳·이름으로 이 작업을 PC에 저장해요" style={{ height: 32, padding: "0 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.cardBg, color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>다른 이름으로 저장</button>
            </>);
          })()}
          {(() => {
            const t = category === "column" || (category === "free" && freeOpen) || (srcCat && srcOpen) ? columnTab : category === "gongsil" || category === "auction" ? tab : simTabs[category];
            if (!t || t === "article" || ((category === "interior" || category === "remodel") && !simAllowed)) return null; // 기사 한도는 기사 등록할 때 센다
            const u = t === "blog" ? usage : t === "youtube" ? youtubeUsage : snsUsage;
            const name = t === "blog" ? "블로그" : t === "youtube" ? "유튜브" : "SNS";
            if (!u) return null;
            return u.monthRemaining === null ? (
              <span style={{ fontSize: 13, fontWeight: 700, padding: "8px 12px", borderRadius: 10, background: "#ecfdf5", color: "#047857" }}>
                {name} 무제한{u.dailyLimit !== null ? ` · 오늘 ${u.todayUsed}/${u.dailyLimit}건` : ""}
              </span>
            ) : u.monthRemaining > 0 ? (
              <span title="[한 번에 쓰기]·[이 글만 쓰기] 한 번이 1번이에요. [수정 요청]은 세지 않아요" style={{ fontSize: 13, fontWeight: 700, padding: "8px 12px", borderRadius: 10, background: "#eff6ff", color: "#1d4ed8" }}>
                이번 달 쓰기 {u.monthLimit}번 중 {u.monthRemaining}번 남음
              </span>
            ) : (
              <a href="/newsrealty/pricing" target="_blank" rel="noreferrer" onClick={(e) => { const f = (window as unknown as { __gsAskUpgrade?: () => void }).__gsAskUpgrade; if (f) { e.preventDefault(); f(); } }} style={{ fontSize: 13, fontWeight: 800, padding: "8px 12px", borderRadius: 10, background: "#fef3c7", color: "#b45309", textDecoration: "none" }}>
                {u.monthLimit === 0 ? <>{name}는 공실뉴스부동산에서 쓸 수 있어요 <ProTag /></> : <>이번 달 쓰기 {u.monthLimit}번을 다 썼어요 · PRO는 제한 없이 <ProTag /></>}
              </a>
            );
          })()}
          {/* 작업 파일 — 자동 저장 · [파일 ▾] (WorkFileBar 가 이 자리에 그린다) */}
          <div id="gs-workfile-slot" />
        </div>
      </div>

      {desk && result ? (<>
        {/* 네트워크공실은 공실뉴스 기사를 쓰지 않는다 — 남의 부동산 물건을 내 이름 기사로 내지 않게 (2026-12-10 사장님: "기사 작성은 빼줘"), 블로그·SNS·쇼츠만 */}
        <StepLine theme={theme} tab={netNoArticle && tab === "article" ? "blog" : tab} onTab={chooseTab} onFirst={openList} first={category === "auction" ? "물건 고르기" : "공실 고르기"} />
        <StudioChannelTabs key={result.vacancyId} layout="desk" head={head} analysis={analysisView} theme={theme} workId={result.vacancyId} kind="gongsil" tab={netNoArticle && tab === "article" ? "blog" : tab} onTab={chooseTab} onUsed={loadUsage} noArticle={netNoArticle} />
      </>) : (
      <div style={fullDesk ? { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 } : { flex: 1, overflowY: "auto", padding: 24 }}>
      {/* 목록(공실 카드)일 때는 폭 제한 없이 왼쪽부터 — 공실관리와 같이 (2026-10-29 사장님) */}
      <div style={fullDesk ? { flex: 1, display: "flex", flexDirection: "column", minHeight: 0 } : ((category === "gongsil" || category === "auction") && mode === "list") || ((category === "column" || category === "myvideo") && wideList) || category === "free" || category === "news" || category === "complex" ? { maxWidth: "none", margin: 0 } : { maxWidth: 980, margin: "0 auto" }}>
        <div style={{ display: fullDesk ? "none" : "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            {/* [SNS홍보형] 알약은 하나뿐이라 뺐다 (2026-12-10 사장님: 알약이 AI스러움) */}
            {false && ((category === "gongsil" && mode === "list") || (category === "column" && wideList)) && (
              <div style={{ display: "flex", padding: 3, gap: 2, borderRadius: 10, background: theme.darkMode ? "#2c2d31" : "#f1f3f5", marginLeft: 6 }}>
                {/* 뉴스·SNS발행에서는 SNS홍보형만 (2026-10-29 사장님) — 등록형은 공실관리·기사관리에서 */}
                {([["card", "SNS홍보형", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"]] as const).map(([k, label, d]) => {
                  const on = k === "card";
                  return (
                    <button key={k} aria-pressed={on}
                      onClick={() => {
                        if (on) return;
                        const art = category === "column"; // 뉴스칼럼 → 기사관리 표 · 공실뉴스 → 공실관리 표
                        try { localStorage.setItem(art ? "gs-article-view" : "gs-vacancy-view", "list"); } catch {}
                        router.push(art ? "?menu=article" : "?menu=gongsil", { scroll: false });
                      }}
                      style={{ display: "flex", alignItems: "center", gap: 6, height: 32, padding: "0 12px", border: 0, borderRadius: 8, cursor: on ? "default" : "pointer", fontSize: 13, fontWeight: 700,
                        background: on ? (theme.darkMode ? "#45474d" : "#fff") : "transparent", color: on ? theme.textPrimary : theme.textSecondary, boxShadow: on ? "0 1px 3px rgba(0,0,0,0.12)" : "none" }}>
                      <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          <p style={{ margin: 0, fontSize: 13.5, color: theme.textSecondary, flex: 1, minWidth: 280 }}>{(web && WEB_LEAD[category]) || NEWS_CATEGORIES.find((c) => c.id === category)?.lead}</p>
        </div>

        {/* 자유 글쓰기는 공실뉴스부동산 전용 — 무료 회원에게는 화면을 보이고 흰 막 + 안내 (2026-11-10 사장님) */}
        {category === "free" && !freeOpen && pro === false && (
          <ProCover what="블로그·SNS 글쓰기" message="공실뉴스부동산이 되시면 기사 등록 없이 블로그·SNS·쇼츠 대본을 만드실 수 있습니다." onUpgrade={askUp}>
            <StudioFreeWrite theme={theme} onOpenColumn={() => {}} />
          </ProCover>
        )}
        {category === "free" && !freeOpen && pro !== false && (
          <StudioFreeWrite theme={theme} onOpenColumn={(id, tab) => {
            try {
              localStorage.setItem("studio_last_column", id); localStorage.setItem("studio_open_column", "1");
              // 자유 글은 기사를 처음엔 끈다 — 뉴스 기사는 [뉴스 기사로 보내기]로
              const k = "gs-allwrite:column"; const v = JSON.parse(localStorage.getItem(k) || "{}");
              localStorage.setItem(k, JSON.stringify({ ...v, article: { kind: "news", length: "normal", ...(v.article || {}), on: false } }));
            } catch {}
            setColumnTab(tab || "blog");
            setFreeOpen(id); // 메뉴는 자유 글쓰기 그대로 — 아래 작업 화면을 연다
          }} />
        )}
        {category === "free" && freeOpen && (
          <StudioColumnSource listCall={listCall} key={freeOpen} theme={theme} tab={columnTab} onTab={setColumnTab} onUsed={loadUsage} onOpenWork={setColWork}
            onListView={(on) => { if (on) { setFreeOpen(null); setSubDesk(false); } }} onDesk={setSubDesk} memberId={memberId} />
        )}

        {/* 공실뉴스 기사·단지시세정보도 무료 회원에게는 흰 막 + 안내 (2026-12-14 사장님) */}
        {category === "news" && !srcOpen && (web && pro === false
          ? <ProCover what="공실뉴스 기사!" message={<>공실뉴스 기사를 가져와 내 블로그·SNS 글로 바꾸는<br />공실뉴스부동산 전용 기능!</>} button="공실뉴스부동산 신청하기 >>" onUpgrade={askUp}><StudioNewsSource theme={theme} memberId={memberId} onOpenWork={() => {}} /></ProCover>
          : <StudioNewsSource theme={theme} memberId={memberId} onOpenWork={openSrcWork} />)}
        {category === "complex" && !srcOpen && (pro === false /* 앱도 같은 안내 막 (2026-12-17) */
          ? <ProCover what="단지시세정보!" message={<>국토부 실거래로 우리 동네 단지 시세 글을 바로 쓰는<br />공실뉴스부동산 전용 기능!</>} button="공실뉴스부동산 신청하기 >>" onUpgrade={askUp}><StudioComplexSource theme={theme} memberId={memberId} onOpenWork={() => {}} /></ProCover>
          : <StudioComplexSource theme={theme} memberId={memberId} onOpenWork={openSrcWork} />)}
        {srcCat && srcOpen && (
          <StudioColumnSource listCall={listCall} key={srcOpen} theme={theme} tab={columnTab} onTab={setColumnTab} onUsed={loadUsage} onOpenWork={setColWork} noArticle /* 공실뉴스 기사·단지시세정보 둘 다 공실뉴스 기사 칸 없음 (2026-12-10, 단지시세정보는 2026-12-23 사장님 "필요없어") */
            onListView={(on) => { if (on) { setSrcOpen(null); setSubDesk(false); } }} onDesk={setSubDesk} memberId={memberId} />
        )}

        {category === "myvideo" && <StudioMyVideoPanel theme={theme} onListView={setWideList} onDesk={setSubDesk} />}

        {/* 뉴스칼럼 — 무료 회원에게는 화면을 보이고 흰 막 + 안내 (2026-11-10 사장님: "반투명으로 보여줘") */}
        {category === "column" && pro === false && (
          <ProCover what={web ? "내 기사!" : "뉴스칼럼"} message={web ? <>내가 쓴 공실뉴스 기사로 블로그·SNS·쇼츠 대본을 만드는<br />공실뉴스부동산 전용 기능!</> : "공실뉴스부동산이 되시면 내 공실뉴스 기사로 블로그·SNS·쇼츠 대본을 만드실 수 있습니다."} button="공실뉴스부동산 신청하기 >>" onUpgrade={askUp}>
            <StudioColumnSource listCall={listCall} theme={theme} tab={columnTab} onTab={setColumnTab} onUsed={loadUsage} onOpenWork={setColWork} onListView={setWideList} onDesk={setSubDesk} memberId={memberId} noArticle={web} noListing={web} />
          </ProCover>
        )}
        {category === "column" && pro !== false && (
          <StudioColumnSource listCall={listCall} theme={theme} tab={columnTab} onTab={setColumnTab} onUsed={loadUsage} onOpenWork={setColWork} onListView={setWideList} onDesk={setSubDesk} memberId={memberId} noArticle={web} noListing={web} />
        )}

        {(category === "interior" || category === "remodel") && (
          <StudioSimSource key={category} theme={theme} kind={category} allowed={simAllowed} tab={simTabs[category]}
            onTab={(id) => setSimTabs((m) => ({ ...m, [category]: id }))} onUsed={loadUsage} />
        )}

        {/* 경매·공매도 무료 회원에게 화면을 보이고 흰 막 + 안내 (2026-11-10 사장님: "반투명으로 보여줘") */}
        {(category === "gongsil" || category === "auction") && (<div style={{ position: "relative" }}>
        {category === "auction" && web && pro === false && <ProCoverOverlay what="경매·공매!" message={<>온비드 경매·공매 물건으로 블로그·SNS·쇼츠 대본을 바로 만드는<br />공실뉴스부동산 전용 기능!</>} button="공실뉴스부동산 신청하기 >>" onUpgrade={askUp} />}
        {/* 네트워크공실도 무료 회원에게는 흰 막 + 안내 (2026-12-14 사장님) */}
        {category === "gongsil" && owned === "network" && web && pro === false && <ProCoverOverlay what="네트워크공실!" message={<>다른 부동산 공실도 내 물건처럼 블로그·SNS로 홍보하는<br />공실뉴스부동산 전용 기능!</>} button="공실뉴스부동산 신청하기 >>" onUpgrade={askUp} />}
        {/* 작업 목록 — 처음 화면 (2026-10-29 사장님: 기사관리처럼, 카드는 공실관리 SNS홍보형 그대로)
            맨 앞 [+ 새로 만들기] → 공실 고르기 · 카드/채널을 누르면 이 자리에서 그 공실 작업 */}
        {mode === "list" && (
          <div>
            {result && (
              <div style={{ marginBottom: 12 }}>
                <button onClick={cancelPick}
                  style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.cardBg, color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>지금 작업으로 돌아가기</button>
              </div>
            )}
            <LinkNotice darkMode={Boolean((theme as { darkMode?: boolean }).darkMode)} />
            {category === "gongsil" && owned === "network" ? (
              // 네트워크공실 — 탭 없이 종류 칩 + 카드, 첫 칸 [＋ 물건 가져오기] (2026-12-03 회의)
              <VacancyCardGrid theme={theme as unknown as React.ComponentProps<typeof VacancyCardGrid>["theme"]} memberId={memberId} showTypes network reloadKey={netReload}
                addLabel="물건 가져오기" onAdd={openNetMap}
                onMenuChange={(m) => router.push(`?menu=${m}`, { scroll: false })}
                onOpen={(p, t) => void openFromCard(p, t)} />
            ) : category === "gongsil" ? (
              // [새로 만들기] → 공실등록 화면, 등록·취소하면 이 화면으로 돌아온다 (2026-10-30 사장님)
              <VacancyCardGrid theme={theme as unknown as React.ComponentProps<typeof VacancyCardGrid>["theme"]} memberId={memberId} showTypes addLabel="새로 만들기" onAdd={() => router.push("?menu=gongsil&action=write&back=sns", { scroll: false })}
                onMenuChange={(m) => router.push(`?menu=${m}`, { scroll: false })}
                onOpen={(p, t) => void openFromCard(p, t)} />
            ) : (
              // 경매·공매도 공실 카드 그대로 — 링크체크·채널 링크·메뉴까지 (2026-10-29 사장님)
              works === null ? null : (
                <VacancyCardGrid theme={theme as unknown as React.ComponentProps<typeof VacancyCardGrid>["theme"]} memberId={memberId} addLabel="새로 만들기" onAdd={openNew}
                  ids={works.filter((w) => w.saleKind).map((w) => w.vacancyId)}
                  onMenuChange={(m) => router.push(`?menu=${m}`, { scroll: false })}
                  onOpen={(p, t) => void openFromCard(p, t)} />
              )
            )}
          </div>
        )}

        {/* [+ 새로 작성] (또는 처음) — ① 공실 고르기 ② 분석·캡처. 고르면 저절로 시작한다 */}
        {(!result || mode === "new") && mode !== "list" && (<>
        {!fromCard && <div style={card}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
            <div style={{ flex: 1 }}>{stepTitle(1, category === "auction" ? "경매·공매 물건 찾기" : "공실 고르기")}</div>
            {!result && works && works.length > 0 && <button onClick={openList}
              style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.cardBg, color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>← 목록</button>}
            {result && <button onClick={cancelPick}
              style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.cardBg, color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>취소</button>}
          </div>
          {/* 내가 등록한 공실은 셀렉트바로 (기사등록의 "보도 대상 공실 매물"과 같은 모양) — 경매·공매 메뉴에서는 번호 찾기만 */}
          {category === "gongsil" && (<>
          <label style={{ fontSize: 13, fontWeight: 700, color: theme.textSecondary, marginBottom: 6, display: "block" }}>보도 대상 공실 매물</label>
          {mine === null ? (
            <div style={{ fontSize: 13, color: theme.textSecondary }}>불러오는 중…</div>
          ) : mine.length === 0 ? (
            <div style={{ fontSize: 13.5, color: "#b45309", padding: "6px 0" }}>{mineError || "아직 등록한 공실이 없습니다."} 공실등록 메뉴에서 공실을 등록하면 여기에 나옵니다.</div>
          ) : (
            <select value={picked && mine.some((v) => v.id === picked.id) ? picked.id : ""} disabled={busy}
              onChange={(e) => {
                const v = mine.find((x) => x.id === e.target.value);
                if (v) choose(v);
              }}
              style={{ width: "100%", maxWidth: 560, padding: "10px 12px", border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 14, fontWeight: 600, background: theme.cardBg, color: theme.textPrimary }}>
              <option value="">공실을 골라 주세요 ({mine.length}개)</option>
              {mine.map((v) => (
                <option key={v.id} value={v.id}>
                  [{v.trade_type || "-"}] {v.building_name || "무제"} ({v.address || ""}) · {v.vacancy_no}
                </option>
              ))}
            </select>
          )}
          </>)}
          {/* 경매·공매 물건은 사건번호·관리번호로 (경매·공매 메뉴) */}
          {category === "auction" && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
            <input value={noInput} onChange={(e) => setNoInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && pickByNo()} placeholder="사건번호 또는 관리번호 (예: 2024타경12345)"
              style={{ width: 240, padding: "9px 12px", border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 13.5, background: theme.cardBg, color: theme.textPrimary }} />
            <button onClick={pickByNo} disabled={busy} style={{ padding: "9px 14px", background: theme.cardBg, color: theme.textPrimary, border: `1px solid ${theme.border}`, borderRadius: 8, fontSize: 13.5, fontWeight: 700, cursor: busy ? "default" : "pointer" }}>불러오기</button>
            {/* 지도에서 고르기 (2026-12-10 사장님: 경공매 찾는 것도 지도에서) — 물건을 누르면 이 화면으로 바로 */}
            <button onClick={openAuctionMap} title="공실열람 지도를 새 창으로 열어 경매·공매 물건을 고릅니다"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 16px", background: "#1a3a6b", color: "#fff", border: "1px solid #1a3a6b", borderRadius: 6, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4l-6 3v13l6-3 6 3 6-3V4l-6 3z" /><path d="M9 4v13M15 7v13" /></svg>
              지도에서 고르기
            </button>
          </div>
          )}
          {/* 온비드 물건을 번호 없이 골라 찾기 (2026-11-09) */}
          {category === "auction" && <OnbidPicker theme={theme as unknown as React.ComponentProps<typeof OnbidPicker>["theme"]} onPick={(r) => choose(r as unknown as VacancyRow)} />}
        </div>}

        {/* 2. 분석·캡처 — [분석·캡처 시작]을 눌러야 시작 (2026-11-09 사장님) */}
        <div style={{ ...card, position: "relative", minHeight: busy ? 200 : undefined }}>
          {busy && <LoadingCover theme={theme} title={loadTitle} detail={progress} />}
          {fromCard && !busy && <button onClick={() => { setFromCard(false); openList(); }}
            style={{ float: "right", padding: "7px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.cardBg, color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>← 목록</button>}
          {stepTitle(2, "공실 분석·캡처")}
          {!picked ? (
            <div style={{ fontSize: 14, color: theme.textSecondary }}>공실을 고르고 [분석·캡처 시작]을 누르세요. 전에 작업한 공실이면 써 둔 글이 바로 열립니다.</div>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: theme.textPrimary }}>{vacancyLabel(picked)}</span>
                <button onClick={() => void analyze(picked)} disabled={busy}
                  style={{ padding: "10px 18px", background: busy ? "#1a3a6b" : "#16a34a", color: "#fff", border: 0, borderRadius: 8, fontSize: 14, fontWeight: 800, cursor: busy ? "default" : "pointer" }}>
                  {busy ? <>분석·캡처 중<BusyDots /></> : error ? "다시 시도" : "분석·캡처 시작"}
                </button>
              </div>
              <div style={{ marginTop: 8, fontSize: 13, color: theme.textSecondary }}>{web ? "등록 사진 전부와 실제 화면 5장(공실열람·매물 정보·로드뷰·스카이뷰·주변 지도)을 모읍니다. 30초쯤 걸립니다." : "등록 사진 전부와 화면 3장(공실열람 검증·지도·로드뷰)을 모읍니다. 10초쯤 걸립니다."}</div>
            </>
          )}
          {progress && <div style={{ marginTop: 12, fontSize: 14, color: (theme.darkMode ? "#ffffff" : "#1a3a6b"), fontWeight: 600 }}>{progress}</div>}
          {error && <div style={{ marginTop: 12, fontSize: 14, color: "#c53030" }}>{error}</div>}
        </div>
        </>)}

        </div>)}
      </div>
      </div>
      )}
      </div>
    </div>
  );
}
