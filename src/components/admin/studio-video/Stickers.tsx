"use client";

// [삽입] → [스티커] — 부동산 스티커 (2026-10-18 사장님: "가격대비 짱!", "위치 역 1분!", "초품아!" 같은 강조 스티커 + 공실등록 테마·옵션도 모두 스티커로)
//  그림 파일을 모으지 않고 편집기에서 그린다 → 글자·색을 바꿀 수 있고 저작권 걱정 없음.
//  넣을 때 투명 PNG 한 장으로 만들어 "사진 올리기" 레이어로 붙인다 → 미리보기·완성 영상 모두 그대로, 등장·강조 움직임(톡·두근·흔들)도 사진 레이어 것을 그대로 쓴다.
//  빛 지나가기·움직이는 글로우는 다음 단계 (회의: 효과를 따로 만들어 아무 스티커에나 씌우기)
import React, { useEffect, useMemo, useState } from "react";
import type { LayerAnim, LibItem, Project } from "./types";
import { DRAG_STICKER, errText, stickerDrag, videoBridge } from "./types";
import { Btn, C, FONT, Icon } from "./ui";
import { Side } from "./Panels";
import { loadFont } from "./Pickers";
import { TEMPLATES, TPL_PREFIX, TemplatePanel, drawTemplate, tplFonts, type TplDef, FavStar, toggleGFav, useGFav } from "./Templates";

export type StickerStyle = "burst" | "tag" | "pin" | "bubble" | "stamp" | "ribbon" | "neon" | "check" | "marker" | "badge" | "arrow" | "ticket" | "cloud" | "sign" | "circle" | "block"
  | "speed" | "slant" | "emoji" | "frame" | "halftone" | "comicword" | "manga" | "panel"
  | "sbg" | "apt" | "aptlogo"; // 쇼츠배경 · 아파트 배경 · 아파트 브랜드 로고 (2026-11-06)
  // 쇼츠배경 (2026-11-06 사장님: 위아래 배경 + 제목, 가운데 가로 화면) · 강조 효과 (2026-10-30 사장님): 집중선 · 기울어진 말딱지 · 작은 아이콘 · 테두리 틀
export type Sticker = { text: string; style: StickerStyle; color?: string; icon?: string; mo?: number /* 1 = 모션 스티커 (순간마다 다시 그림) */ };

export const STYLE_LABEL: Record<StickerStyle, string> = {
  burst: "펑!", tag: "가격표", pin: "위치 핀", bubble: "말풍선", stamp: "도장", ribbon: "리본", neon: "네온", check: "체크", marker: "형광펜", badge: "아이콘",
  arrow: "화살표", ticket: "티켓", cloud: "구름", sign: "나무 간판", circle: "동그라미", block: "입체 글자",
  speed: "집중선", slant: "말딱지", emoji: "아이콘", frame: "테두리 틀",
  halftone: "만화 망점", comicword: "만화 효과음", manga: "만화 기호", panel: "만화 칸",
  sbg: "쇼츠배경", apt: "아파트 배경", aptlogo: "아파트 로고",
};
/** 화면 전체에 까는 그래픽 — 넣을 때 화면 너비 그대로 */
export const FULL_STYLES = new Set<StickerStyle>(["speed", "frame", "halftone", "panel", "sbg", "apt"]);
/** 움직이지 않는 그래픽 — 깔리는 배경·브랜드 로고 (반짝이·튀어나오기 없이, 2026-11-06 사장님: "굳이 움직이지 않아도 될 듯") */
export const STILL_STYLES = new Set<StickerStyle>(["sbg", "apt", "aptlogo"]);
/** 기본 색 (스티커 바탕·주색) */
const BASE: Record<StickerStyle, string> = {
  burst: "#FFD400", tag: "#E60012", pin: "#E60012", bubble: "#FFFFFF", stamp: "#D7261E", ribbon: "#1F5FD6", neon: "#FF3EA5", check: "#16A34A", marker: "#FFE600", badge: "#1A3A6B",
  arrow: "#E60012", ticket: "#FF7A00", cloud: "#FFFFFF", sign: "#8B5A2B", circle: "#E60012", block: "#FFD400",
  speed: "#FFFFFF", slant: "#111111", emoji: "#FFD400", frame: "#FFE14D",
  halftone: "#111111", comicword: "#FFD400", manga: "#111111", panel: "#111111",
  sbg: "#14306B", apt: "#14306B", aptlogo: "#FFFFFF",
};

/* 분류 — 공실등록 테마·옵션 (VacancyRegisterForm 테마/옵션 목록)도 모두 담았다 */
/* 아파트 브랜드 (2026-11-06) — 분류보다 먼저 (분류가 이 목록으로 그림을 만든다) */
type AptBrand = { key: string; name: string; sample: string; alt?: string; deep: string; mid: string; accent: string; ivory: string; ink: string; serif: boolean; plate?: boolean };
export const APT_BRANDS: AptBrand[] = [
  { key: "raemian", name: "래미안", sample: "래미안 단지 이름", deep: "#0C3438", mid: "#1D6A6A", accent: "#9ED9D3", ivory: "#F4F7F6", ink: "#0C3438", serif: false, plate: true },
  { key: "xi", name: "자이", sample: "자이 단지 이름", deep: "#062A38", mid: "#00809F", accent: "#8FD6EA", ivory: "#F3F7F9", ink: "#0A3B4E", serif: false },
  { key: "hillstate", name: "힐스테이트", sample: "힐스테이트 단지 이름", deep: "#4A060E", mid: "#8E0A16", accent: "#E2BE78", ivory: "#FAF6F1", ink: "#7A0A14", serif: true },
  { key: "prugio", name: "푸르지오", sample: "푸르지오 단지 이름", deep: "#0C3522", mid: "#1D6A44", accent: "#B7CF5A", ivory: "#F4F7F1", ink: "#124A2F", serif: false, plate: true },
  { key: "epyeonhan", name: "e편한세상", sample: "e편한세상 단지 이름", deep: "#2E241E", mid: "#5C4637", accent: "#F28A1A", ivory: "#F8F4EF", ink: "#3A2E26", serif: false },
  { key: "lottecastle", name: "롯데캐슬", sample: "롯데캐슬 단지 이름", alt: "lottecastle_wine", deep: "#141210", mid: "#2A241D", accent: "#C9A46A", ivory: "#F8F5EF", ink: "#5A4527", serif: true },
  { key: "thesharp", name: "더샵", sample: "더샵 단지 이름", deep: "#07142F", mid: "#16295A", accent: "#A9BEDF", ivory: "#F3F5F9", ink: "#0B1A3D", serif: true },
  { key: "paragon", name: "파라곤", sample: "파라곤 단지 이름", deep: "#1C150E", mid: "#3A2B1B", accent: "#C99A4B", ivory: "#F9F5EE", ink: "#6B4E22", serif: true },
  { key: "sk", name: "SK뷰", sample: "SK뷰 단지 이름", deep: "#17181B", mid: "#2B2D33", accent: "#F47725", ivory: "#F6F6F7", ink: "#1F2024", serif: false },
];

/** 단지 이름 → 브랜드 (2026-11-06 단지소개 테마) — 모르는 이름이면 "" */
const APT_ALIAS: [string, RegExp][] = [
  ["raemian", /래미안|raemian/i], ["xi", /자이|\bxi\b/i], ["hillstate", /힐스테이트|hillstate/i], ["prugio", /푸르지오|prugio/i],
  ["epyeonhan", /e\s*편한세상|이\s*편한세상/i], ["lottecastle", /롯데\s*캐슬|lotte\s*castle/i], ["thesharp", /더\s*샵|the\s*#|thesharp/i],
  ["paragon", /파라곤|paragon/i], ["sk", /sk\s*뷰|에스케이\s*뷰|sk\s*view/i],
];
export const aptBrandOf = (name: string) => APT_ALIAS.find(([, re]) => re.test(String(name || "")))?.[0] || "";

export const CATS: { id: string; label: string; items: Sticker[] }[] = [
  // 아파트 — 브랜드 색·글꼴에 맞춘 단지소개 배경 + 로고 (2026-11-06 사장님: "우리 사업의 핵심, 아파트 단지 부동산에게 혹하도록 이쁘게")
  //  배경 글 = "머리표|단지 이름|핵심 한 줄" · icon = "브랜드:dark|light"
  //  흰 바탕(light)은 고르는 칸에서 뺌 (2026-11-07 사장님: "아파트배경에서 흰색 빼줘") — 예전 프로젝트에 깔린 것은 그대로 그려짐
  { id: "aptbg", label: "아파트 배경", items: APT_BRANDS.flatMap((b) => (["dark"] as const).map((v) => ({ text: `NEWS|${b.sample}|핵심 한 줄을 써 주세요`, style: "apt" as StickerStyle, icon: `${b.key}:${v}` }))) },
  { id: "aptlogo", label: "아파트 로고", items: APT_BRANDS.flatMap((b) => [{ text: b.name, style: "aptlogo" as StickerStyle, icon: b.key }, ...(b.alt ? [{ text: `${b.name} (와인)`, style: "aptlogo" as StickerStyle, icon: b.alt }] : [])]) },
  {
    // 만화처럼 (2026-10-30 사장님: 만화와 같이 보이게) — 망점 · 의성어 효과음 글자 · 만화 기호 · 만화 칸 테두리. 모두 우리가 그린 기본 모양
    id: "comic", label: "만화 효과", items: [
      { text: "쾅!", style: "comicword" }, { text: "두둥!", style: "comicword", color: "#FF3B30" }, { text: "헉!", style: "comicword", color: "#7DD3FC" },
      { text: "짜잔!", style: "comicword", color: "#F9A8D4" }, { text: "번쩍!", style: "comicword", color: "#FFE14D" }, { text: "슝~", style: "comicword", color: "#A7F3D0" },
      { text: "띠용?!", style: "comicword", color: "#C4B5FD" }, { text: "와르르", style: "comicword", color: "#FDBA74" },
      { text: "땀방울", style: "manga", icon: "sweat", color: "#38BDF8" }, { text: "화남", style: "manga", icon: "anger", color: "#EF4444" }, { text: "충격", style: "manga", icon: "shock" },
      { text: "말줄임", style: "manga", icon: "dots" }, { text: "깨달음", style: "manga", icon: "bulb", color: "#FFD400" }, { text: "두근", style: "manga", icon: "beat", color: "#FF3EA5" },
      { text: "망점 검정", style: "halftone" }, { text: "망점 빨강", style: "halftone", color: "#EF4444" }, { text: "망점 파랑", style: "halftone", color: "#3B82F6" },
      { text: "만화 칸 테두리", style: "panel" }, { text: "만화 칸 사선", style: "panel", icon: "slash" },
    ],
  },
  {
    // 강조 효과 (2026-10-30 사장님: 썸네일·쇼츠의 집중선·말딱지·아이콘·테두리를 움직이는 그래픽으로)
    id: "fx", label: "강조 효과", items: [
      { text: "집중선", style: "speed" }, { text: "집중선 검정", style: "speed", color: "#111111" }, { text: "집중선 노랑", style: "speed", color: "#FFE14D" },
      { text: "옆 흐름선", style: "speed", icon: "side" }, { text: "옆 흐름선 검정", style: "speed", icon: "side", color: "#111111" },
      // 집중선 더 (2026-10-30 사장님: 다양하게, 효과음과 함께)
      { text: "굵은 집중선", style: "speed", icon: "bold" }, { text: "촘촘한 집중선", style: "speed", icon: "dense", color: "#111111" },
      { text: "빨려드는 집중선", style: "speed", icon: "zoom" }, { text: "회오리 집중선", style: "speed", icon: "spin", color: "#7DD3FC" },
      { text: "위에서 쏟아지는 선", style: "speed", icon: "down" }, { text: "아래서 솟는 선", style: "speed", icon: "up", color: "#FFE14D" },
      { text: "모서리 집중선", style: "speed", icon: "corner" }, { text: "번쩍 빛살", style: "speed", icon: "flash", color: "#FFE14D" },
      { text: "빨강 긴장선", style: "speed", icon: "dense", color: "#EF4444" }, { text: "파랑 충격선", style: "speed", icon: "bold", color: "#3B82F6" },
      { text: "N년차 중개사", style: "slant" }, { text: "현장 직접 다녀옴", style: "slant", color: "#1E9BF0" }, { text: "솔직 후기", style: "slant", color: "#E60012" },
      { text: "오늘의 매물", style: "slant", color: "#FFD400" },
      { text: "웃음", style: "emoji", icon: "smile" }, { text: "하트", style: "emoji", icon: "heart", color: "#FF3EA5" }, { text: "반짝", style: "emoji", icon: "sparkle", color: "#FFE14D" },
      { text: "느낌표", style: "emoji", icon: "bang", color: "#E60012" }, { text: "물음표", style: "emoji", icon: "question", color: "#1E9BF0" }, { text: "불꽃", style: "emoji", icon: "fire", color: "#FF7A00" },
      { text: "별", style: "emoji", icon: "star", color: "#FFD400" }, { text: "놀람", style: "emoji", icon: "wow" },
      { text: "노랑 테두리", style: "frame" }, { text: "노랑·파랑 테두리", style: "frame", icon: "double" }, { text: "흰 테두리", style: "frame", color: "#FFFFFF" },
    ],
  },
  {
    id: "hot", label: "강조", items: [
      { text: "가격대비 짱!", style: "burst" }, { text: "대박!", style: "burst", color: "#FF7A00" }, { text: "강추!", style: "burst", color: "#FF3EA5" },
      { text: "이 가격 실화?", style: "bubble" }, { text: "여기 보세요!", style: "bubble", icon: "👀" }, { text: "놓치면 후회!", style: "ribbon", color: "#E60012" },
      { text: "딱 하나 남음!", style: "neon", color: "#FFD400" }, { text: "선착순!", style: "stamp" }, { text: "꼭 보세요", style: "marker" },
      { text: "완전 추천!", style: "neon" }, { text: "오늘만 이 가격", style: "tag", color: "#FF7A00" }, { text: "미쳤다!", style: "burst", color: "#7C3AED" },
      { text: "짠!", style: "block" }, { text: "실화?!", style: "block", color: "#22D3EE" }, { text: "SALE", style: "circle" },
      { text: "BEST", style: "badge", icon: "🏆", color: "#FF7A00" }, { text: "HOT", style: "badge", icon: "🔥", color: "#E60012" }, { text: "NEW", style: "neon", color: "#22D3EE" },
    ],
  },
  {
    id: "price", label: "가격", items: [
      { text: "전세 3억", style: "tag" }, { text: "월세 50/1000", style: "tag", color: "#1F5FD6" }, { text: "매매 5억", style: "tag", color: "#16A34A" },
      { text: "급매!", style: "burst", color: "#FFD400" }, { text: "급매물", style: "stamp" }, { text: "시세보다 저렴", style: "ribbon", color: "#E60012" },
      { text: "가격 협의 가능", style: "bubble", icon: "🤝" }, { text: "관리비 저렴", style: "marker" }, { text: "가격 인하!", style: "burst", color: "#22D3EE" },
      { text: "무권리", style: "badge", icon: "💰", color: "#16A34A" }, { text: "무피", style: "badge", icon: "💰", color: "#FF7A00" }, { text: "마이너스피", style: "badge", icon: "📉", color: "#E60012" },
      { text: "중도금무이자", style: "ribbon", color: "#7C3AED" }, { text: "전세대출가능", style: "check", icon: "🏦" }, { text: "안심전세", style: "check", icon: "🛡️", color: "#1F5FD6" },
      { text: "저렴한임대료", style: "marker", color: "#A3E635" }, { text: "가성비", style: "burst", color: "#A3E635" }, { text: "가성비매물", style: "badge", icon: "👍", color: "#16A34A" },
    ],
  },
  {
    id: "place", label: "위치·생활", items: [
      { text: "역 1분!", style: "pin", icon: "🚇" }, { text: "역세권", style: "pin", icon: "🚇", color: "#1F5FD6" }, { text: "초품아!", style: "bubble", icon: "🏫" },
      { text: "숲세권", style: "badge", icon: "🌳", color: "#16A34A" }, { text: "학세권", style: "badge", icon: "📚", color: "#1F5FD6" }, { text: "슬세권", style: "badge", icon: "🏪", color: "#FF7A00" },
      { text: "공원 앞", style: "pin", icon: "🌳", color: "#16A34A" }, { text: "버스정류장 앞", style: "pin", icon: "🚌", color: "#FF7A00" }, { text: "대로변", style: "check", icon: "🛣️" },
      { text: "IC인접", style: "pin", icon: "🚗", color: "#7C3AED" }, { text: "유동인구많음", style: "badge", icon: "👥", color: "#E60012" }, { text: "가시성최상", style: "badge", icon: "👀", color: "#1A3A6B" },
      { text: "코너자리", style: "ribbon", color: "#FF7A00" }, { text: "조용한동네", style: "bubble", icon: "🤫" }, { text: "여성안심", style: "check", icon: "🛡️", color: "#FF3EA5" },
      { text: "병원 가까움", style: "pin", icon: "🏥", color: "#22D3EE" }, { text: "마트 5분", style: "pin", icon: "🛒", color: "#16A34A" }, { text: "한강뷰", style: "neon", color: "#22D3EE" },
    ],
  },
  {
    id: "home", label: "집 장점", items: [
      { text: "신축첫입주", style: "ribbon", color: "#E60012" }, { text: "특올수리", style: "ribbon", color: "#7C3AED" }, { text: "로열층", style: "badge", icon: "👑", color: "#FF7A00" },
      { text: "뻥뷰", style: "neon", color: "#22D3EE" }, { text: "풀옵션", style: "ribbon" }, { text: "즉시입주", style: "stamp", color: "#1F5FD6" },
      { text: "반려동물가능", style: "check", icon: "🐶" }, { text: "주차편리", style: "check", icon: "🚗", color: "#1F5FD6" }, { text: "엘리베이터있음", style: "check", icon: "🛗", color: "#1A3A6B" },
      { text: "채광우수", style: "badge", icon: "☀️", color: "#FF7A00" }, { text: "남향", style: "marker" }, { text: "층간소음프리", style: "check", icon: "🔇", color: "#7C3AED" },
      { text: "마당있음", style: "badge", icon: "🌷", color: "#16A34A" }, { text: "테라스/옥상", style: "badge", icon: "🌇", color: "#FF7A00" }, { text: "복층", style: "ribbon", color: "#1A3A6B" },
      { text: "단기임대", style: "bubble", icon: "📅" }, { text: "투룸/쓰리룸", style: "badge", icon: "🛏️", color: "#1F5FD6" }, { text: "대가족추천", style: "badge", icon: "👨‍👩‍👧‍👦", color: "#E60012" },
      { text: "전원생활", style: "badge", icon: "🏡", color: "#16A34A" }, { text: "하이엔드", style: "neon", color: "#FFD400" }, { text: "리모델링", style: "ribbon", color: "#FF7A00" },
    ],
  },
  {
    id: "biz", label: "상가·사무실", items: [
      { text: "카페추천", style: "badge", icon: "☕", color: "#8B5A2B" }, { text: "음식점추천", style: "badge", icon: "🍽️", color: "#E60012" }, { text: "사옥추천", style: "badge", icon: "🏢", color: "#1A3A6B" },
      { text: "통임대", style: "ribbon", color: "#1F5FD6" }, { text: "수익형건물", style: "badge", icon: "📈", color: "#16A34A" }, { text: "메디컬빌딩", style: "badge", icon: "🏥", color: "#22D3EE" },
      { text: "드라이브인", style: "check", icon: "🚚" }, { text: "섹션오피스", style: "ribbon", color: "#7C3AED" }, { text: "층고높음", style: "badge", icon: "📏", color: "#FF7A00" },
      { text: "인테리어완비", style: "check", icon: "✨", color: "#FF3EA5" }, { text: "주차대수많음", style: "check", icon: "🅿️", color: "#1F5FD6" }, { text: "전면통유리", style: "badge", icon: "🪟", color: "#22D3EE" },
      { text: "대로변상가", style: "pin", icon: "🛣️", color: "#E60012" }, { text: "코너상가", style: "ribbon", color: "#FF7A00" }, { text: "공장부지", style: "badge", icon: "🏭", color: "#1A3A6B" },
    ],
  },
  {
    id: "opt", label: "옵션", items: [
      { text: "시스템에어컨", style: "check", icon: "❄️", color: "#1F5FD6" }, { text: "세탁기", style: "check", icon: "🧺" }, { text: "건조기", style: "check", icon: "🌀", color: "#7C3AED" },
      { text: "빌트인냉장고", style: "check", icon: "🧊", color: "#22D3EE" }, { text: "식기세척기", style: "check", icon: "🍽️", color: "#FF7A00" }, { text: "인덕션", style: "check", icon: "🔥", color: "#E60012" },
      { text: "붙박이장", style: "check", icon: "🚪", color: "#8B5A2B" }, { text: "스타일러", style: "check", icon: "👔", color: "#1A3A6B" }, { text: "도어락", style: "check", icon: "🔐" },
      { text: "무인택배함", style: "check", icon: "📦", color: "#FF7A00" }, { text: "CCTV", style: "check", icon: "📹", color: "#1A3A6B" }, { text: "중문설치", style: "check", icon: "🚪", color: "#7C3AED" },
      { text: "침대", style: "check", icon: "🛏️", color: "#1F5FD6" }, { text: "TV", style: "check", icon: "📺" }, { text: "비데", style: "check", icon: "🚽", color: "#22D3EE" },
      { text: "탕비실", style: "check", icon: "☕", color: "#8B5A2B" }, { text: "화물엘리베이터", style: "check", icon: "🛗", color: "#FF7A00" }, { text: "태양광설비", style: "check", icon: "🔆", color: "#FFB800" },
    ],
  },
  {
    id: "point", label: "가리키기", items: [
      { text: "여기!", style: "arrow" }, { text: "이 방!", style: "arrow", color: "#1F5FD6" }, { text: "주목!", style: "arrow", color: "#FF7A00" },
      { text: "포인트", style: "arrow", color: "#16A34A" }, { text: "꿀팁", style: "badge", icon: "🍯", color: "#FFB800" }, { text: "체크!", style: "check", icon: "👆", color: "#E60012" },
      { text: "놓치지 마세요", style: "cloud", icon: "👀" }, { text: "잠깐!", style: "circle", color: "#E60012" }, { text: "Q&A", style: "circle", color: "#1F5FD6" },
      { text: "궁금하죠?", style: "cloud", icon: "🤔" }, { text: "비밀 공개", style: "ticket", color: "#7C3AED" }, { text: "결론!", style: "block", color: "#FF3EA5" },
    ],
  },
  {
    id: "size", label: "면적·구조", items: [
      { text: "32평", style: "circle", color: "#1F5FD6" }, { text: "84㎡", style: "circle", color: "#16A34A" }, { text: "59㎡", style: "circle", color: "#FF7A00" },
      { text: "방3 욕실2", style: "check", icon: "🛏️", color: "#1F5FD6" }, { text: "15층", style: "badge", icon: "🏢", color: "#1A3A6B" }, { text: "판상형", style: "ribbon", color: "#16A34A" },
      { text: "4베이", style: "ribbon", color: "#FF7A00" }, { text: "대단지", style: "block", color: "#22D3EE" }, { text: "1,000세대", style: "burst", color: "#A3E635" },
      { text: "복층구조", style: "badge", icon: "🪜", color: "#7C3AED" }, { text: "넓은 거실", style: "cloud", icon: "🛋️" }, { text: "드레스룸", style: "check", icon: "👗", color: "#FF3EA5" },
      { text: "확장형", style: "ticket", color: "#1F5FD6" }, { text: "탑층", style: "circle", color: "#FFB800" }, { text: "1층 상가", style: "sign" },
    ],
  },
  {
    id: "call", label: "문의·채널", items: [
      { text: "구독", style: "block", color: "#E60012" }, { text: "좋아요", style: "badge", icon: "👍", color: "#1F5FD6" }, { text: "알림 설정", style: "badge", icon: "🔔", color: "#FFB800" },
      { text: "문의 주세요", style: "bubble", icon: "📞" }, { text: "지금 전화!", style: "burst", color: "#16A34A" }, { text: "방문 예약", style: "ticket", color: "#1F5FD6" },
      { text: "상담 무료", style: "circle", color: "#16A34A" }, { text: "더보기 👇", style: "cloud" }, { text: "공실뉴스", style: "sign" },
      { text: "매물 접수", style: "sign", color: "#1A3A6B" }, { text: "댓글 남겨주세요", style: "cloud", icon: "💬" }, { text: "끝까지 보세요", style: "ticket", color: "#E60012" },
      { text: "다음 편", style: "arrow", color: "#7C3AED" }, { text: "감사합니다", style: "block", color: "#FF3EA5" }, { text: "공유하기", style: "badge", icon: "🔗", color: "#16A34A" },
    ],
  },
  {
    id: "state", label: "상태", items: [
      { text: "계약완료", style: "stamp" }, { text: "SOLD", style: "stamp", color: "#E60012" }, { text: "공실", style: "stamp", color: "#1F5FD6" },
      { text: "예약중", style: "stamp", color: "#FF7A00" }, { text: "단독 매물", style: "ribbon", color: "#1A3A6B" }, { text: "OPEN", style: "neon", color: "#22D3EE" },
      { text: "오늘 입주 가능", style: "bubble", icon: "🔑" }, { text: "가격 조정", style: "circle", color: "#FF7A00" }, { text: "오픈 하우스", style: "sign" },
      { text: "회전율 최고", style: "ticket", color: "#16A34A" }, { text: "보러 오세요", style: "arrow", color: "#1F5FD6" }, { text: "마감 임박", style: "block", color: "#E60012" }, { text: "공실뉴스 추천", style: "badge", icon: "⭐", color: "#1A3A6B" }, { text: "현장 직접 다녀옴", style: "check", icon: "📸", color: "#FF7A00" },
    ],
  },
];

/** 스티커 글꼴의 글자 모양을 미리 받기 — 안 받으면 몇 글자만 다른 글꼴로 그려진다 */
export async function stickerGlyphs(texts: string[]) {
  const all = [...new Set(texts.join(""))].join("");
  if (!all || typeof document === "undefined" || !document.fonts) return;
  await Promise.all([`100px "Black Han Sans"`, `100px "Jua"`].map((f) => document.fonts.load(f, all).catch(() => [])));
}

/* ── 그리기 ── 큰 해상도(글자 110px 안팎)로 그려 영상에서도 또렷하게 */
const HEAD = `"Black Han Sans", "Malgun Gothic", sans-serif`;
const ROUND = `"Jua", "Malgun Gothic", sans-serif`;
const EMOJI = `"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;

/* ── 글자 없는 판 (2026-12-25) — 텍스트 [말풍선]: 같은 디자인을 글자만 빼고 그려 화면 글자·캡션 뒤에 깐다 ──
 *  그리는 동안만 ghost 를 켠다: 글자 폭은 w 로, 높이는 hk 배로 재고, 글자를 그릴 자리에서는 안 그리고 자리·색만 적는다 */
const GT = "\u200b";
type Ghost = { w: number; hk: number; cv?: HTMLCanvasElement; x: number; y: number; fs: number; font: string; color: string; line: string; lw: number };
let ghost: Ghost | null = null;
const gi = () => (ghost ? 0.22 : 0); // 화면 글자 앞에서는 아이콘과 조금 더 띄운다
const hf = (fs: number) => (ghost ? fs * ghost.hk : fs); // 글자 칸 높이 (여러 줄이면 늘어난다)
function watch(g: CanvasRenderingContext2D, cv: HTMLCanvasElement, gh: Ghost) {
  const note = (x: number, y: number) => {
    const p = g.getTransform().transformPoint({ x: x + (g.textAlign === "left" ? gh.w / 2 : 0), y });
    gh.cv = cv; gh.x = p.x; gh.y = p.y; gh.fs = parseFloat(g.font) || gh.fs; gh.font = /Jua/.test(g.font) ? "Jua" : "Black Han Sans";
  };
  const fill = g.fillText.bind(g), stroke = g.strokeText.bind(g);
  g.fillText = (t: string, x: number, y: number) => { if (t !== GT) return fill(t, x, y); note(x, y); if (typeof g.fillStyle === "string") gh.color = g.fillStyle; };
  g.strokeText = (t: string, x: number, y: number) => { if (t !== GT) return stroke(t, x, y); if (typeof g.strokeStyle === "string") { gh.line = g.strokeStyle; gh.lw = g.lineWidth; } };
}

function mk(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w);
  cv.height = Math.ceil(h);
  const g = cv.getContext("2d")!;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.textBaseline = "middle";
  g.textAlign = "center";
  if (ghost) watch(g, cv, ghost);
  return { cv, g };
}
const measure = (font: string, t: string) => {
  if (ghost && t === GT) return ghost.w;
  const g = document.createElement("canvas").getContext("2d")!;
  g.font = font;
  return g.measureText(t).width;
};
/** 밝은 바탕이면 검은 글자, 어두우면 흰 글자 */
function ink(hex: string) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * gg + 0.114 * b > 165 ? "#111111" : "#FFFFFF";
}
function shade(hex: string, k: number) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
/** 테두리 + 채움 글자 (스티커 느낌) */
function outlined(g: CanvasRenderingContext2D, t: string, x: number, y: number, fill: string, line: string, lw: number) {
  g.lineWidth = lw;
  g.strokeStyle = line;
  g.strokeText(t, x, y);
  g.fillStyle = fill;
  g.fillText(t, x, y);
}
/** 기울여 붙이기 — 기울인 만큼 캔버스를 넓힌다 */
function tilt(src: HTMLCanvasElement, deg: number) {
  if (!deg || ghost) return src; // 글자 없는 판은 똑바로 (글자가 똑바로라서)
  const r = (deg * Math.PI) / 180;
  const w = Math.abs(src.width * Math.cos(r)) + Math.abs(src.height * Math.sin(r));
  const h = Math.abs(src.width * Math.sin(r)) + Math.abs(src.height * Math.cos(r));
  const { cv, g } = mk(w, h);
  g.translate(w / 2, h / 2);
  g.rotate(r);
  g.drawImage(src, -src.width / 2, -src.height / 2);
  return cv;
}
/** 그림자·입체는 make3D 에서 한꺼번에 — 모양별로는 그대로 넘긴다 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function lift(src: HTMLCanvasElement, _glow?: string) {
  return src;
}

/** 모양 실루엣을 한 색으로 */
function silhouette(src: HTMLCanvasElement, color: string) {
  const { cv, g } = mk(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, cv.width, cv.height);
  return cv;
}
/** 반짝이 별 (네 갈래) */
function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  g.save();
  g.shadowColor = color;
  g.shadowBlur = r * 0.9;
  g.fillStyle = "#FFFFFF";
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4 - Math.PI / 2, k = i % 2 ? 0.2 : 1;
    const px = x + Math.cos(a) * r * k, py = y + Math.sin(a) * r * k;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
  g.fill();
  g.fill();
  g.restore();
}
/**
 * 짠! 입체 스티커로 — 흰 칼선 테두리 + 아래로 두께(3D) + 위쪽 광택 + 그림자 + 반짝이 별
 *  (2026-10-18 사장님: 반짝반짝부터 짜잔! 까지 알아서, 3D 여도 좋다)
 */
function make3D(flat: HTMLCanvasElement, accent: string) {
  const B = 12, D = 16, M = M3D; // 테두리 · 두께 · 여백
  const W = flat.width + M * 2, H = flat.height + M * 2 + D;
  // 1) 흰 칼선 (모양을 사방으로 번지게)
  const { cv: cut, g: cg } = mk(W, H);
  const white = silhouette(flat, "#FFFFFF");
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16;
    cg.drawImage(white, M + Math.cos(a) * B, M + Math.sin(a) * B);
  }
  cg.drawImage(white, M, M);
  // 2) 광택 — 스티커 위쪽 절반에 흰 빛
  const { cv: face, g: fg } = mk(W, H);
  fg.drawImage(cut, 0, 0);
  fg.drawImage(flat, M, M);
  fg.globalCompositeOperation = "source-atop";
  const gl = fg.createLinearGradient(0, M - B, 0, M + flat.height * 0.55);
  gl.addColorStop(0, "rgba(255,255,255,0.42)");
  gl.addColorStop(1, "rgba(255,255,255,0)");
  fg.fillStyle = gl;
  fg.fillRect(0, 0, W, M + flat.height * 0.55);
  // 아래쪽 살짝 어둡게 — 둥글게 부푼 느낌
  const gd = fg.createLinearGradient(0, M + flat.height * 0.6, 0, M + flat.height + B);
  gd.addColorStop(0, "rgba(0,0,0,0)");
  gd.addColorStop(1, "rgba(0,0,0,0.16)");
  fg.fillStyle = gd;
  fg.fillRect(0, M + flat.height * 0.6, W, flat.height);
  // 3) 쌓기 — 그림자 → 두께 → 앞면
  const { cv, g } = mk(W, H);
  g.save();
  g.shadowColor = "rgba(0,0,0,0.5)";
  g.shadowBlur = 22;
  g.shadowOffsetY = D + 6;
  g.drawImage(silhouette(cut, "rgba(0,0,0,0.6)"), 0, 0);
  g.restore();
  const side = silhouette(cut, "#B9BEC9");
  for (let d = D; d > 0; d -= 2) g.drawImage(side, 0, d);
  g.drawImage(silhouette(cut, "#8E95A3"), 0, D); // 두께 아래 끝 진하게
  for (let d = 2; d > 0; d--) g.drawImage(side, 0, d);
  g.drawImage(face, 0, 0);
  // 4) 반짝이 — 모서리 쪽에 크고 작은 별 셋
  const r = Math.max(20, Math.min(46, flat.height * 0.2));
  star(g, M + 4, M + 6, r, accent);
  star(g, W - M - 6, M + flat.height * 0.75, r * 0.7, accent);
  star(g, W - M - r * 1.6, M - 4, r * 0.5, accent);
  return cv;
}

/* ── 아파트 배경 · 브랜드 로고 (2026-11-06) ──
 *  로고 = public/studio-brands/{key}.png (색) · {key}_w.png (흰색 한 가지 — 무늬가 뭉개지는 래미안·푸르지오는 흰 판 위에 색 로고)
 *  색은 각 브랜드 BI 가이드·로고에서 뽑은 색. 글꼴 — 고급 브랜드는 명조, 나머지는 Pretendard */
const APT_IMG = new Map<string, HTMLImageElement>();
let aptWarm: Promise<void> | null = null;
/** 로고 그림·글꼴을 미리 — 그리기는 바로(동기)라서 먼저 받아 둔다 */
export function warmApt() {
  if (typeof document === "undefined") return Promise.resolve();
  aptWarm ||= (async () => {
    const keys = APT_BRANDS.flatMap((b) => [b.key, `${b.key}_w`, ...(b.alt ? [b.alt, `${b.alt}_w`] : [])]);
    await Promise.all([
      ...keys.map((k) => new Promise<void>((ok) => { const im = new Image(); im.onload = () => { APT_IMG.set(k, im); ok(); }; im.onerror = () => ok(); im.src = `/studio-brands/${k}.png`; })),
      ...["800 80px Pretendard", "600 40px Pretendard", "bold 80px NanumMyeongjo"].map((f) => (document.fonts ? document.fonts.load(f, "가나다ABC123").catch(() => []) : Promise.resolve([]))),
    ]);
  })();
  return aptWarm;
}
const SANS = `Pretendard, "Malgun Gothic", sans-serif`;
const SERIF = `NanumMyeongjo, "Nanum Myeongjo", Batang, serif`;
function drawAptLogo(key: string) {
  const im = APT_IMG.get(key);
  if (!im) { const { cv, g } = mk(600, 200); g.fillStyle = "#1A3A6B"; g.font = `800 80px ${SANS}`; g.fillText(APT_BRANDS.find((b) => key.startsWith(b.key))?.name || key, 300, 100); return cv; }
  const k = Math.min(1, 520 / im.height);
  const { cv, g } = mk(im.width * k, im.height * k);
  g.drawImage(im, 0, 0, cv.width, cv.height);
  return cv;
}
function drawAptBg(icon: string, text: string) {
  const [key, mode] = icon.split(":");
  const B = APT_BRANDS.find((b) => b.key === key) || APT_BRANDS[0];
  const dark = mode !== "light";
  const W = 1080, H = 1920, { y0, y1 } = SBG_WIN;
  const { cv, g } = mk(W, H);
  const face = B.serif ? SERIF : SANS;
  // 바탕 — 짙은 브랜드 색 그라데이션 / 밝은 아이보리
  const fill = (ya: number, yb: number, up: boolean) => {
    const gr = g.createLinearGradient(0, ya, W * 0.35, yb);
    if (dark) { gr.addColorStop(0, up ? B.deep : B.mid); gr.addColorStop(1, up ? B.mid : B.deep); } else { gr.addColorStop(0, "#FFFFFF"); gr.addColorStop(1, B.ivory); }
    g.fillStyle = gr; g.fillRect(0, ya, W, yb - ya);
  };
  fill(0, y0, true);
  fill(y1, H, false);
  g.save();
  g.beginPath(); g.rect(0, 0, W, y0); g.rect(0, y1, W, H - y1); g.clip();
  // 빛 한 줄기 (위 왼쪽 → 오른쪽 아래) — 고급스러운 광택
  const sh = g.createLinearGradient(0, 0, W, y0);
  sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(0.5, dark ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.6)"); sh.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = sh; g.fillRect(0, 0, W, y0);
  // 아래 띠 — 브랜드 로고를 크게 아주 옅게 (워터마크)
  const wm = APT_IMG.get(dark ? `${B.key}_w` : B.key);
  if (wm) { const k = Math.min((W * 1.1) / wm.width, ((H - y1) * 0.9) / wm.height); g.globalAlpha = dark ? 0.06 : 0.07; g.drawImage(wm, (W - wm.width * k) / 2, y1 + (H - y1 - wm.height * k) / 2 + 40, wm.width * k, wm.height * k); g.globalAlpha = 1; }
  g.restore();
  // 창 테두리 — 얇은 브랜드 강조색 선 (위아래)
  g.fillStyle = B.accent;
  g.fillRect(0, y0 - 6, W, 6); g.fillRect(0, y1, W, 6);
  // 로고 — 흰색 한 가지(어두운 바탕) / 색(밝은 바탕) · 래미안·푸르지오는 흰 판 위에 색
  const plate = dark && B.plate;
  const lg = APT_IMG.get(dark && !plate ? `${B.key}_w` : B.key);
  const LH = 96, LY = 70;
  if (lg) {
    const k = Math.min(LH / lg.height, 520 / lg.width), lw = lg.width * k, lh = lg.height * k;
    if (plate) { g.fillStyle = "rgba(255,255,255,0.96)"; g.beginPath(); g.roundRect((W - lw) / 2 - 34, LY - 18, lw + 68, lh + 36, 18); g.fill(); }
    g.drawImage(lg, (W - lw) / 2, LY, lw, lh);
  }
  // 글 — "머리표|단지 이름|핵심 한 줄"
  const [tag, l1, l2] = splitBgText(text);
  g.textAlign = "center"; g.textBaseline = "middle";
  let y = 250;
  if (tag) {
    // 머리표 — 글자 사이를 띄운 작은 대문자 + 양옆 가는 선 (명품 광고 느낌)
    const f = `600 30px ${SANS}`; g.font = f;
    const spaced = tag.split("").join(" ");
    const tw = measure(f, spaced);
    g.fillStyle = dark ? B.accent : B.ink; g.fillText(spaced, W / 2, y);
    g.fillRect(W / 2 - tw / 2 - 90, y - 1, 60, 2); g.fillRect(W / 2 + tw / 2 + 30, y - 1, 60, 2);
    y += 20;
  }
  const line = (t: string, yy: number, col: string, size: number, weight: string) => {
    if (!t) return;
    let fs = size;
    while (fs > 40 && measure(`${weight} ${fs}px ${face}`, t) > W - 120) fs -= 3;
    g.font = `${weight} ${fs}px ${face}`;
    if (dark) { g.fillStyle = "rgba(0,0,0,0.28)"; g.fillText(t, W / 2, yy + 3); }
    g.fillStyle = col; g.fillText(t, W / 2, yy);
  };
  line(l1, l2 ? y + 110 : y + 160, dark ? "#FFFFFF" : B.ink, 92, "800");
  line(l2, y + 230, dark ? B.accent : B.mid, 64, B.serif ? "bold" : "700");
  return cv;
}

/* ── 쇼츠배경 (2026-11-06) — 1080×1920 세로 한 장. 가운데 16:9 창(656~1264)은 비워 둔다 → 그 뒤 클립 사진·영상이 보인다 ── */
const SBG: Record<string, { top: string; bot: string; title: string; hl: string; tag: string; tagInk: string; deco: string }> = {
  navy: { top: "#0F2A5F", bot: "#14306B", title: "#FFFFFF", hl: "#7FE3FF", tag: "#FFFFFF", tagInk: "#0F2A5F", deco: "stripe" },
  purple: { top: "#1B1150", bot: "#2A1A7A", title: "#5BF0C8", hl: "#FFFFFF", tag: "#5BF0C8", tagInk: "#1B1150", deco: "glow" },
  tech: { top: "#0B3D91", bot: "#0A2E6E", title: "#4FF0D2", hl: "#FFE14D", tag: "#4FF0D2", tagInk: "#0B3D91", deco: "grid" },
  gold: { top: "#0E0E10", bot: "#151518", title: "#E8C46A", hl: "#FFFFFF", tag: "#E8C46A", tagInk: "#111111", deco: "goldline" },
  white: { top: "#FFFFFF", bot: "#F3F5F9", title: "#14306B", hl: "#FF7A00", tag: "#14306B", tagInk: "#FFFFFF", deco: "thin" },
  red: { top: "#8E0F14", bot: "#6E0A0E", title: "#FFFFFF", hl: "#FFE14D", tag: "#FFE14D", tagInk: "#8E0F14", deco: "ribbon" },
  green: { top: "#E8F5E9", bot: "#D7EED9", title: "#1B5E20", hl: "#2E7D32", tag: "#1B5E20", tagInk: "#FFFFFF", deco: "leaf" },
  cream: { top: "#F6EFE1", bot: "#EFE5D0", title: "#1F1A14", hl: "#8B5A2B", tag: "#8B5A2B", tagInk: "#FFFFFF", deco: "paper" },
};
/** 배경 글 나누기 (2026-11-06 사장님: "글씨를 쓰는데 작아지네") — | 없이 쓰면 큰 제목으로
 *  "제목" → NEWS · 제목 / "제목|둘째 줄" → NEWS · 제목 · 둘째 줄 / "머리표|제목|둘째 줄" → 그대로 */
function splitBgText(text: string): [string, string, string] {
  const p = String(text || "").split(/[|｜]/).map((x) => x.trim());
  if (p.length >= 3) return [p[0], p[1], p.slice(2).join(" ")];
  if (p.length === 2) return ["NEWS", p[0], p[1]];
  return ["NEWS", p[0] || "", ""];
}
export const SBG_WIN = { y0: 656, y1: 1264 }; // 가운데 창 (16:9, 세로 1920 기준)
function fitFont(text: string, max: number, size: number) {
  let fs = size;
  while (fs > 40 && measure(`${fs}px ${HEAD}`, text) > max) fs -= 4;
  return fs;
}
function drawShortsBg(design: string, text: string) {
  const d = SBG[design] || SBG.navy;
  const W = 1080, H = 1920, { y0, y1 } = SBG_WIN;
  const { cv, g } = mk(W, H);
  const band = (ya: number, yb: number, c1: string, c2: string) => {
    const gr = g.createLinearGradient(0, ya, 0, yb); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(0, ya, W, yb - ya);
  };
  band(0, y0, d.top, shade(d.top, 0.86));
  band(y1, H, shade(d.bot, 0.9), d.bot);
  // 무늬 — 위아래 띠에만 (가운데 창은 비워 둔다)
  g.save();
  g.beginPath(); g.rect(0, 0, W, y0); g.rect(0, y1, W, H - y1); g.clip();
  const diag = (step: number, wd: number, a: number) => {
    g.globalAlpha = a; g.fillStyle = "#FFFFFF";
    for (let x = -H; x < W; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + wd, 0); g.lineTo(x + wd + H, H); g.lineTo(x + H, H); g.closePath(); g.fill(); }
    g.globalAlpha = 1;
  };
  if (d.deco === "stripe") diag(90, 40, 0.08);
  if (d.deco === "glow") {
    const r = g.createRadialGradient(W / 2, 0, 20, W / 2, 0, 700); r.addColorStop(0, "rgba(120,140,255,0.55)"); r.addColorStop(1, "rgba(120,140,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, W, y0);
    const r2 = g.createRadialGradient(W / 2, H, 20, W / 2, H, 700); r2.addColorStop(0, "rgba(150,90,255,0.45)"); r2.addColorStop(1, "rgba(150,90,255,0)");
    g.fillStyle = r2; g.fillRect(0, y1, W, H - y1);
  }
  if (d.deco === "grid") {
    g.globalAlpha = 0.16; g.strokeStyle = "#7FD8FF"; g.lineWidth = 2;
    for (let x = 0; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 0.5; g.fillStyle = "#7FFFE8";
    for (let i = 0; i < 70; i++) { const x = (i * 157) % W, y = i % 2 ? (i * 97) % y0 : y1 + ((i * 131) % (H - y1)); g.fillRect(x, y, 4, 4); }
    g.globalAlpha = 1;
  }
  if (d.deco === "goldline") {
    g.strokeStyle = d.title; g.lineWidth = 3;
    for (const y of [y0 - 40, y1 + 40]) { g.beginPath(); g.moveTo(60, y); g.lineTo(W - 60, y); g.stroke(); }
    g.globalAlpha = 0.22; g.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, y1 + 120 + i * 90); g.lineTo(W, y1 + 60 + i * 90); g.stroke(); }
    g.globalAlpha = 1;
  }
  if (d.deco === "thin") {
    g.strokeStyle = d.title; g.lineWidth = 4;
    for (const y of [y0 - 30, y1 + 30]) { g.beginPath(); g.moveTo(80, y); g.lineTo(W - 80, y); g.stroke(); }
  }
  if (d.deco === "ribbon") { diag(140, 60, 0.1); g.fillStyle = "#FFE14D"; g.fillRect(0, y0 - 22, W, 22); g.fillRect(0, y1, W, 22); }
  if (d.deco === "leaf") {
    g.globalAlpha = 0.22; g.fillStyle = "#66BB6A";
    for (let i = 0; i < 26; i++) { const x = (i * 211) % W, y = i % 2 ? (i * 53) % y0 : y1 + ((i * 89) % (H - y1)); g.beginPath(); g.ellipse(x, y, 46, 22, (i % 5) * 0.6, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }
  if (d.deco === "paper") {
    g.globalAlpha = 0.07; g.strokeStyle = "#5A4630"; g.lineWidth = 2;
    for (let y = 10; y < H; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + ((y * 7) % 5) - 2); g.stroke(); }
    g.globalAlpha = 1;
  }
  g.restore();
  // 글 — "머리표|첫 줄|둘째 줄"
  const [tag, l1, l2] = splitBgText(text);
  g.textAlign = "center"; g.textBaseline = "middle";
  if (tag) {
    const f = `54px ${HEAD}`, tw = measure(f, tag) + 64;
    g.fillStyle = d.tag;
    g.beginPath(); g.roundRect((W - tw) / 2, 110, tw, 80, 14); g.fill();
    g.fillStyle = d.tagInk; g.font = f; g.fillText(tag, W / 2, 152);
  }
  const line = (t: string, y: number, col: string, size: number) => {
    if (!t) return;
    const fs = fitFont(t, W - 110, size);
    g.font = `${fs}px ${HEAD}`;
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillText(t, W / 2, y + 4);
    g.fillStyle = col; g.fillText(t, W / 2, y);
  };
  line(l1, l2 ? 340 : 400, d.title, 104);
  line(l2, 470, d.hl, 112);
  return cv;
}

export function drawSticker(s: Sticker, colorIn?: string): HTMLCanvasElement {
  if (s.style === "sbg") return drawShortsBg(s.icon || "navy", s.text);
  if (s.style === "apt") return drawAptBg(s.icon || "raemian:dark", s.text);
  if (s.style === "aptlogo") return drawAptLogo(s.icon || "raemian");
  const color = colorIn || s.color || BASE[s.style];
  if (s.style === "speed") return drawSpeed(color, s.icon || "", 0);
  if (s.style === "frame") return drawFrame(color, s.icon === "double");
  if (s.style === "emoji") return drawEmoji(s.icon || "smile", color);
  if (s.style === "slant") return drawSlant(s.text.trim() || " ", color);
  if (s.style === "halftone") return drawHalftone(color);
  if (s.style === "panel") return drawPanel(color, s.icon === "slash");
  if (s.style === "comicword") return drawComicWord(s.text.trim() || " ", color);
  if (s.style === "manga") return drawManga(s.icon || "sweat", color);
  return make3D(drawFlat(s, color), s.style === "neon" ? color : s.style === "burst" || s.style === "marker" ? "#FFE14D" : color);
}

/** 말풍선으로 쓰는 디자인 — 글자가 곧 그림인 것(입체 글자)·배경·아이콘은 뺀다 */
export const PLATE_STYLES = new Set<StickerStyle>(["bubble", "cloud", "tag", "ribbon", "pin", "ticket", "sign", "check", "marker", "burst", "stamp", "neon", "circle", "arrow", "badge", "slant", "comicword"]);
const M3D = 46; // make3D 여백
export type Plate = { cv: HTMLCanvasElement; /** 글자 가운데가 놓일 자리 (그림 px) */ x: number; y: number; fs: number; font: string; color: string; line: string; lw: number };
/** 글자 없는 판 — w = 글자 폭(글자 크기 배수), hk = 글자 높이(글자 크기 배수, 한 줄 = 1) */
export function drawPlate(s: Sticker, w: number, hk: number): Plate | null {
  if (!PLATE_STYLES.has(s.style)) return null;
  const run = (px: number) => { const gh: Ghost = { w: px, hk, x: 0, y: 0, fs: 92, font: "Black Han Sans", color: "#111111", line: "", lw: 0 }; ghost = gh; try { const cv = drawSticker({ ...s, text: GT }); return { cv, gh }; } finally { ghost = null; } };
  const fs = run(10).gh.fs, { cv, gh } = run(Math.max(fs * 0.8, w * fs));
  const m = s.style === "slant" || s.style === "comicword" ? 0 : M3D;
  return { cv, x: gh.x + m, y: gh.y + m - 4, fs, font: gh.font, color: gh.color, line: gh.line, lw: gh.lw };
}

function drawFlat(s: Sticker, colorIn?: string): HTMLCanvasElement {
  const color = colorIn || s.color || BASE[s.style];
  const t = s.text.trim() || " ";
  const icon = s.icon || "";
  switch (s.style) {
    case "burst": {
      const fs = 110, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const rx = tw / 2 + 95, ry = hf(fs) * 0.62 + 70;
      const { cv, g } = mk(rx * 2 + 30, ry * 2 + 30);
      const cx = cv.width / 2, cy = cv.height / 2, N = 20;
      g.beginPath();
      for (let i = 0; i < N * 2; i++) {
        const a = (Math.PI * i) / N - Math.PI / 2, k = i % 2 ? 0.78 : 1;
        const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = "#111";
      g.stroke();
      g.font = font;
      const fg = ink(color) === "#111111" ? "#E60012" : "#FFFFFF";
      outlined(g, t, cx, cy + 4, fg, fg === "#FFFFFF" ? "#111" : "#FFFFFF", 16);
      return lift(tilt(cv, -6));
    }
    case "tag": {
      const fs = 100, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const h = hf(fs) + 76, w = tw + 170;
      const { cv, g } = mk(w + 8, h + 8);
      g.translate(4, 4);
      const nose = 62;
      g.beginPath();
      g.moveTo(0, h / 2); g.lineTo(nose, 0); g.lineTo(w - 22, 0); g.quadraticCurveTo(w, 0, w, 22);
      g.lineTo(w, h - 22); g.quadraticCurveTo(w, h, w - 22, h); g.lineTo(nose, h); g.closePath();
      g.fillStyle = color;
      g.fill();
      // 안쪽 점선
      g.save();
      g.setLineDash([14, 10]);
      g.lineWidth = 4;
      g.strokeStyle = ink(color) === "#FFFFFF" ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.45)";
      g.beginPath();
      g.moveTo(14, h / 2); g.lineTo(nose + 6, 12); g.lineTo(w - 14, 12); g.lineTo(w - 14, h - 12); g.lineTo(nose + 6, h - 12); g.closePath();
      g.stroke();
      g.restore();
      // 구멍
      g.globalCompositeOperation = "destination-out";
      g.beginPath(); g.arc(44, h / 2, 14, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "source-over";
      g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.arc(44, h / 2, 14, 0, Math.PI * 2); g.stroke();
      g.font = font;
      g.fillStyle = ink(color);
      g.fillText(t, nose + 12 + (w - nose - 12) / 2, h / 2 + 4);
      return lift(tilt(cv, -7));
    }
    case "pin": {
      const fs = 92, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const h = hf(fs) + 64, pr = (fs + 64) * 0.42;
      const pillX = pr * 1.4, w = pillX + tw + 110 + (icon ? fs * (0.9 + gi()) : 0);
      const { cv, g } = mk(w + 10, h + pr * 0.7 + 10);
      g.translate(5, 5);
      // 알약
      g.beginPath();
      g.roundRect(pillX - 20, 0, w - pillX + 20, h, h / 2);
      g.fillStyle = "#FFFFFF";
      g.fill();
      g.lineWidth = 8; g.strokeStyle = color; g.stroke();
      // 핀
      const cx = pr + 6, cy = pr + 4;
      g.beginPath();
      g.arc(cx, cy, pr, Math.PI * 0.78, Math.PI * 0.22);
      g.lineTo(cx, cy + pr * 1.75);
      g.closePath();
      g.fillStyle = color; g.fill();
      g.lineWidth = 6; g.strokeStyle = "#FFFFFF"; g.stroke();
      g.beginPath(); g.arc(cx, cy, pr * 0.4, 0, Math.PI * 2); g.fillStyle = "#FFFFFF"; g.fill();
      let x = pillX + 40;
      if (icon) {
        g.font = `${fs * 0.78}px ${EMOJI}`;
        g.textAlign = "left";
        g.fillText(icon, x, h / 2 + 4);
        x += fs * (0.9 + gi());
      }
      g.textAlign = "left";
      g.font = font;
      g.fillStyle = "#111111";
      g.fillText(t, x, h / 2 + 4);
      return lift(cv);
    }
    case "bubble": {
      const fs = 104, font = `${fs}px ${ROUND}`;
      const iw = icon ? fs * (1.05 + gi()) : 0;
      const tw = measure(font, t) + iw;
      const w = tw + 130, h = hf(fs) + 100, tail = 56;
      const { cv, g } = mk(w + 20, h + tail + 20);
      g.translate(10, 10);
      g.beginPath();
      g.roundRect(0, 0, w, h, h / 2.2);
      g.moveTo(w * 0.22, h - 4); g.lineTo(w * 0.14, h + tail); g.lineTo(w * 0.36, h - 4);
      g.fillStyle = color; g.fill();
      g.lineWidth = 10; g.strokeStyle = "#111"; g.stroke();
      // 꼬리 안쪽 선 지우기
      g.beginPath(); g.moveTo(w * 0.22 + 6, h - 6); g.lineTo(w * 0.36 - 6, h - 6); g.lineWidth = 12; g.strokeStyle = color; g.stroke();
      const fg = ink(color);
      let x = w / 2 - tw / 2;
      g.textAlign = "left";
      if (icon) {
        g.font = `${fs * 0.86}px ${EMOJI}`;
        g.fillText(icon, x, h / 2 + 4);
        x += iw;
      }
      g.font = font;
      g.fillStyle = fg;
      g.fillText(t, x, h / 2 + 6);
      return lift(tilt(cv, -3));
    }
    case "stamp": {
      const fs = 96, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const round = !ghost && [...t].length <= 2;
      const w = round ? Math.max(tw, fs) + 110 : tw + 120, h = round ? w : hf(fs) + 96;
      const { cv, g } = mk(w + 20, h + 20);
      g.translate(10, 10);
      g.strokeStyle = color;
      g.fillStyle = color;
      if (round) {
        g.lineWidth = 12; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 4; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 24, 0, Math.PI * 2); g.stroke();
      } else {
        g.lineWidth = 12; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 18); g.stroke();
        g.lineWidth = 4; g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 10); g.stroke();
      }
      g.font = font;
      g.fillText(t, w / 2, h / 2 + 4);
      // 도장 잉크 얼룩 — 군데군데 빼기
      g.globalCompositeOperation = "destination-out";
      let seed = [...t].reduce((a, ch) => a + ch.charCodeAt(0), 7);
      const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      for (let i = 0; i < 90; i++) {
        g.globalAlpha = 0.25 + rnd() * 0.6;
        g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 4, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      if (ghost) { g.globalCompositeOperation = "destination-over"; g.fillStyle = "#FFFFFF"; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 18); g.fill(); } // 글자가 없으면 안이 뚫려 보여서 흰 종이를 깐다
      g.globalCompositeOperation = "source-over";
      return lift(tilt(cv, -12), "rgba(0,0,0,0.25)");
    }
    case "ribbon": {
      const fs = 92, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const w = tw + 120, h = hf(fs) + 60, tail = 70, drop = 26;
      const { cv, g } = mk(w + tail * 2, h + drop + 6);
      const x0 = tail;
      const dark = shade(color, 0.62);
      // 양 끝 꼬리 (뒤)
      for (const side of [0, 1]) {
        g.beginPath();
        const bx = side ? x0 + w - 30 : x0 - tail + 0;
        g.moveTo(bx, drop); g.lineTo(bx + tail + 30, drop); g.lineTo(bx + tail + 30, drop + h);
        g.lineTo(bx, drop + h); g.lineTo(side ? bx + 40 : bx + 40, drop + h / 2);
        if (side) { g.moveTo(bx, drop); }
        g.closePath();
        g.fillStyle = dark; g.fill();
      }
      // 오른쪽 꼬리 제비꼬리 모양
      g.globalCompositeOperation = "destination-out";
      g.beginPath(); g.moveTo(cv.width, drop); g.lineTo(cv.width - 40, drop + h / 2); g.lineTo(cv.width, drop + h); g.closePath(); g.fill();
      g.globalCompositeOperation = "source-over";
      // 접힌 그림자
      g.fillStyle = shade(color, 0.4);
      g.beginPath(); g.moveTo(x0, h); g.lineTo(x0 + 0, h + drop); g.lineTo(x0 + tail * 0.5, h); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x0 + w, h); g.lineTo(x0 + w, h + drop); g.lineTo(x0 + w - tail * 0.5, h); g.closePath(); g.fill();
      // 몸통
      g.fillStyle = color;
      g.fillRect(x0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect(x0, 0, w, h * 0.42);
      g.font = font;
      outlined(g, t, x0 + w / 2, h / 2 + 4, ink(color), "rgba(0,0,0,0.25)", 6);
      return lift(cv);
    }
    case "neon": {
      const fs = 120, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const { cv, g } = mk(tw + 150, hf(fs) + 120);
      const cx = cv.width / 2, cy = cv.height / 2 + 4;
      // 네온 간판 판
      g.beginPath(); g.roundRect(0, 0, cv.width, cv.height, 34);
      g.fillStyle = "#12141C"; g.fill();
      g.lineWidth = 6; g.strokeStyle = color; g.globalAlpha = 0.55; g.stroke(); g.globalAlpha = 1;
      g.font = font;
      g.shadowColor = color;
      for (const [blur, lw] of [[40, 14], [22, 10], [10, 6]] as const) {
        g.shadowBlur = blur;
        g.lineWidth = lw;
        g.strokeStyle = color;
        g.strokeText(t, cx, cy);
      }
      g.shadowBlur = 8;
      g.shadowColor = "#FFFFFF";
      g.fillStyle = "#FFFFFF";
      g.fillText(t, cx, cy);
      return lift(cv, color);
    }
    case "check": {
      const fs = 84, font = `${fs}px ${HEAD}`;
      const iw = icon ? fs * (1.0 + gi()) : 0;
      const tw = measure(font, t) + iw;
      const h = hf(fs) + 56, w = h + tw + 70;
      const { cv, g } = mk(w + 10, h + 10);
      g.translate(5, 5);
      g.beginPath(); g.roundRect(h * 0.5, 0, w - h * 0.5, h, h / 2);
      g.fillStyle = "#FFFFFF"; g.fill();
      g.lineWidth = 7; g.strokeStyle = color; g.stroke();
      g.beginPath(); g.arc(h / 2, h / 2, h / 2, 0, Math.PI * 2); g.fillStyle = color; g.fill();
      g.lineWidth = 13; g.strokeStyle = ink(color);
      g.beginPath(); g.moveTo(h * 0.27, h * 0.52); g.lineTo(h * 0.44, h * 0.68); g.lineTo(h * 0.74, h * 0.34); g.stroke();
      let x = h + 22;
      g.textAlign = "left";
      if (icon) {
        g.font = `${fs * 0.8}px ${EMOJI}`;
        g.fillText(icon, x, h / 2 + 4);
        x += iw;
      }
      g.font = font;
      g.fillStyle = "#111111";
      g.fillText(t, x, h / 2 + 4);
      return lift(cv);
    }
    case "marker": {
      const fs = 110, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const { cv, g } = mk(tw + 90, hf(fs) + 80);
      const cx = cv.width / 2, cy = cv.height / 2;
      // 형광펜 — 살짝 삐뚤게 두 번 (여러 줄이면 첫 줄까지 다 칠한다)
      const up = ghost && ghost.hk > 1.2 ? hf(fs) * 0.5 : hf(fs) * 0.05 + (hf(fs) - fs) * 0.45;
      g.globalAlpha = 0.92;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(14, cy - up); g.lineTo(cv.width - 10, cy - up - fs * 0.11); g.lineTo(cv.width - 18, cy + hf(fs) * 0.5); g.lineTo(22, cy + hf(fs) * 0.56); g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.font = font;
      outlined(g, t, cx, cy + 2, "#111111", "#FFFFFF", 12);
      return lift(tilt(cv, -4), "rgba(0,0,0,0.2)");
    }
    case "arrow": {
      // 오른쪽을 가리키는 굵은 화살표 — 몸통 안에 글자
      const fs = 96, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const h = hf(fs) + 70, head = h * 0.62, bw = tw + 90;
      const { cv, g } = mk(bw + head + 10, h + head * 0.5 + 10);
      g.translate(5, 5 + head * 0.25);
      g.beginPath();
      g.moveTo(0, 14); g.quadraticCurveTo(0, 0, 14, 0); g.lineTo(bw, 0); g.lineTo(bw, -head * 0.25);
      g.lineTo(bw + head, h / 2); g.lineTo(bw, h + head * 0.25); g.lineTo(bw, h); g.lineTo(14, h); g.quadraticCurveTo(0, h, 0, h - 14);
      g.closePath();
      g.fillStyle = color; g.fill();
      g.lineWidth = 8; g.strokeStyle = shade(color, 0.6); g.stroke();
      g.font = font;
      outlined(g, t, bw / 2 + 6, h / 2 + 4, ink(color), "rgba(0,0,0,0.25)", 6);
      return cv;
    }
    case "ticket": {
      const fs = 88, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const stub = fs * 1.1, h = hf(fs) + 80, w = stub + tw + 90;
      const { cv, g } = mk(w + 8, h + 8);
      g.translate(4, 4);
      g.beginPath(); g.roundRect(0, 0, w, h, 16); g.fillStyle = color; g.fill();
      // 양옆 반달 홈 + 절취선
      g.globalCompositeOperation = "destination-out";
      for (const x of [0, w]) { g.beginPath(); g.arc(x, h / 2, 20, 0, Math.PI * 2); g.fill(); }
      for (const y of [0, h]) { g.beginPath(); g.arc(stub, y, 14, 0, Math.PI * 2); g.fill(); }
      g.globalCompositeOperation = "source-over";
      g.save(); g.setLineDash([10, 9]); g.lineWidth = 4; g.strokeStyle = ink(color) === "#FFFFFF" ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.4)";
      g.beginPath(); g.moveTo(stub, 18); g.lineTo(stub, h - 18); g.stroke(); g.restore();
      g.font = `${fs * 0.7}px ${EMOJI}`;
      g.fillStyle = ink(color);
      g.fillText(icon || "★", stub / 2 + 4, h / 2 + 4);
      g.font = font;
      g.fillText(t, stub + (w - stub) / 2, h / 2 + 4);
      return tilt(cv, -4);
    }
    case "cloud": {
      const fs = 96, font = `${fs}px ${ROUND}`;
      const iw = icon ? fs * (1.0 + gi()) : 0;
      const tw = measure(font, t) + iw;
      const w = tw + 140, h = hf(fs) + 120;
      const { cv, g } = mk(w + 40 + h * 0.8, h + 70 + h * 0.4);
      g.translate(20 + h * 0.4, 20 + h * 0.2);
      // 둥근 혹 여러 개로 구름
      const bumps: [number, number, number][] = [];
      const n = Math.max(3, Math.round(w / 110));
      for (let i = 0; i <= n; i++) {
        const x = (w * i) / n;
        bumps.push([x, h * 0.28, h * 0.3], [x, h * 0.72, h * 0.28]);
      }
      bumps.push([0, h / 2, h * 0.36], [w, h / 2, h * 0.36]);
      const draw = (pad: number, fill: string) => {
        g.fillStyle = fill;
        g.beginPath(); g.roundRect(-pad, h * 0.2 - pad, w + pad * 2, h * 0.6 + pad * 2, h * 0.3); g.fill();
        for (const [x, y, r] of bumps) { g.beginPath(); g.arc(x, y, r + pad, 0, Math.PI * 2); g.fill(); }
        // 생각 꼬리 동그라미
        g.beginPath(); g.arc(w * 0.08, h + 24, 16 + pad, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(w * 0.02, h + 52, 9 + pad, 0, Math.PI * 2); g.fill();
      };
      draw(8, "#111111");
      draw(0, color);
      let x = w / 2 - tw / 2;
      g.textAlign = "left";
      if (icon) { g.font = `${fs * 0.82}px ${EMOJI}`; g.fillText(icon, x, h / 2 + 4); x += iw; }
      g.font = font; g.fillStyle = ink(color);
      g.fillText(t, x, h / 2 + 6);
      return cv;
    }
    case "sign": {
      // 나무 간판 — 줄에 매달린 판
      const fs = 92, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const w = tw + 130, bh = hf(fs) + 80, top = 70;
      const { cv, g } = mk(w + 10, bh + top + 10);
      g.translate(5, 5);
      g.lineWidth = 7; g.strokeStyle = "#5B3A1E";
      g.beginPath(); g.moveTo(w * 0.18, top + 6); g.lineTo(w / 2, 6); g.lineTo(w * 0.82, top + 6); g.stroke();
      g.beginPath(); g.arc(w / 2, 8, 9, 0, Math.PI * 2); g.fillStyle = "#C9A227"; g.fill();
      const wood = g.createLinearGradient(0, top, 0, top + bh);
      wood.addColorStop(0, shade(color, 1.25)); wood.addColorStop(1, shade(color, 0.85));
      g.beginPath(); g.roundRect(0, top, w, bh, 14); g.fillStyle = wood; g.fill();
      g.lineWidth = 8; g.strokeStyle = shade(color, 0.55); g.stroke();
      // 나뭇결
      g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 3;
      for (let i = 1; i < 4; i++) { const y = top + (bh * i) / 4; g.beginPath(); g.moveTo(12, y); g.bezierCurveTo(w * 0.3, y - 6, w * 0.6, y + 6, w - 12, y); g.stroke(); }
      for (const x of [22, w - 22]) { g.beginPath(); g.arc(x, top + 20, 6, 0, Math.PI * 2); g.fillStyle = "#3B2412"; g.fill(); }
      g.font = font;
      outlined(g, t, w / 2, top + bh / 2 + 4, "#FFF4D6", shade(color, 0.45), 10);
      return cv;
    }
    case "circle": {
      // 동그란 배지 — 가장자리 점 장식, 큰 글자
      const len = [...t].length;
      const fs = ghost ? 92 : len <= 2 ? 120 : len <= 4 ? 92 : 72, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const R = Math.max(ghost ? Math.hypot(tw, hf(fs)) / 2 + 34 : tw / 2 + 50, fs * 0.95);
      const { cv, g } = mk(R * 2 + 20, R * 2 + 20);
      const c = R + 10;
      const rg = g.createRadialGradient(c - R * 0.3, c - R * 0.35, R * 0.1, c, c, R);
      rg.addColorStop(0, shade(color, 1.35)); rg.addColorStop(1, color);
      g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fillStyle = rg; g.fill();
      g.lineWidth = 6; g.strokeStyle = "rgba(255,255,255,0.85)";
      g.beginPath(); g.arc(c, c, R - 16, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "rgba(255,255,255,0.9)";
      for (let i = 0; i < 24; i++) { const a = (Math.PI * 2 * i) / 24; g.beginPath(); g.arc(c + Math.cos(a) * (R - 6), c + Math.sin(a) * (R - 6), 3.5, 0, Math.PI * 2); g.fill(); }
      g.font = font;
      outlined(g, t, c, c + 4, ink(color), "rgba(0,0,0,0.3)", 8);
      return tilt(cv, -8);
    }
    case "block": {
      // 굵은 입체 글자 — 그라데이션 + 두꺼운 테두리 + 아래로 겹친 그림자 글자
      const fs = 150, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const { cv, g } = mk(tw + 80, fs + 90);
      const cx = cv.width / 2, cy = cv.height / 2 - 4;
      g.font = font;
      g.lineWidth = 22; g.strokeStyle = "#111111"; g.fillStyle = "#111111";
      for (let d = 12; d > 0; d -= 2) { g.strokeText(t, cx, cy + d); g.fillText(t, cx, cy + d); }
      g.strokeText(t, cx, cy);
      const gr = g.createLinearGradient(0, cy - fs / 2, 0, cy + fs / 2);
      gr.addColorStop(0, shade(color, 1.45)); gr.addColorStop(0.55, color); gr.addColorStop(1, shade(color, 0.75));
      g.fillStyle = gr;
      g.fillText(t, cx, cy);
      return tilt(cv, -4);
    }
    case "badge":
    default: {
      const fs = 88, font = `${fs}px ${HEAD}`;
      const tw = measure(font, t);
      const isz = fs * 1.5;
      const w = Math.max(tw + 80, isz + 60), h = isz + hf(fs) + 70;
      const { cv, g } = mk(w + 12, h + 12);
      g.translate(6, 6);
      // 둥근 카드 + 위쪽 동그라미 아이콘
      g.beginPath(); g.roundRect(0, isz * 0.42, w, h - isz * 0.42, 30);
      g.fillStyle = color; g.fill();
      g.lineWidth = 6; g.strokeStyle = "#FFFFFF"; g.stroke();
      g.beginPath(); g.arc(w / 2, isz / 2 + 4, isz / 2, 0, Math.PI * 2);
      g.fillStyle = "#FFFFFF"; g.fill();
      g.lineWidth = 6; g.strokeStyle = color; g.stroke();
      g.font = `${isz * 0.66}px ${EMOJI}`;
      g.fillText(icon || "🏠", w / 2, isz / 2 + 8);
      g.font = font;
      g.fillStyle = ink(color);
      g.fillText(t, w / 2, isz + 4 + (h - isz - 4) / 2);
      return lift(cv);
    }
  }
}

/* ── 강조 효과 그리기 (2026-10-30) — 모두 우리가 그린 모양 ── */
/** 집중선 — 화면 가장자리에서 가운데로 모이는 뾰족한 선 (가운데는 비움). side = 왼쪽·오른쪽에서만 흐르는 선 */
/** 집중선 — kind: "" 기본 · side 옆 흐름 · bold 굵게 · dense 촘촘 · zoom 빨려듦 · spin 회오리 · down/up 쏟아짐·솟음 · corner 모서리 · flash 빛살 (2026-10-30) */
function drawSpeed(color: string, kind: string, frame = 0, t = 0) {
  const W = 1920, H = 1080;
  const { cv, g } = mk(W, H);
  const cx = W / 2, cy = H / 2;
  const side = kind === "side";
  let seed = (side ? 7 : 3) + frame * 131; // frame 마다 다른 선 → 움직이면 만화처럼 번쩍번쩍
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  g.fillStyle = color;
  const spike = (a: number, w: number, r0: number, r1: number, ox = cx, oy = cy) => {
    g.beginPath();
    g.moveTo(ox + Math.cos(a - w) * r1, oy + Math.sin(a - w) * r1);
    g.lineTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0);
    g.lineTo(ox + Math.cos(a + w) * r1, oy + Math.sin(a + w) * r1);
    g.closePath();
    g.fill();
  };
  const R = Math.hypot(cx, cy) * 1.05;
  if (kind === "bold" || kind === "dense") {
    const N = kind === "bold" ? 46 : 220;
    for (let i = 0; i < N; i++) {
      const a = (Math.PI * 2 * i) / N + (rnd() - 0.5) * 0.05, inner = (kind === "bold" ? 0.5 : 0.62) + rnd() * 0.25;
      spike(a, (kind === "bold" ? 0.03 + rnd() * 0.03 : 0.003 + rnd() * 0.006) * Math.PI, Math.min(cx, cy) * inner * 1.4, R);
    }
    return cv;
  }
  if (kind === "zoom" || kind === "spin") {
    // 선이 가운데로 빨려 들어감 (짧은 선이 바깥에서 안으로 흐름) · 회오리는 돌면서
    const N = 90, ph = (t * 1.6) % 1;
    for (let i = 0; i < N; i++) {
      const a = (Math.PI * 2 * i) / N + (kind === "spin" ? t * 1.2 : 0) + ((i * 7) % 5) * 0.01;
      const off = ((i * 0.37) % 1 + ph) % 1;
      const r1 = R * (1 - off * 0.55), r0 = r1 - R * (0.18 + ((i * 13) % 7) * 0.02);
      if (r0 < Math.min(cx, cy) * 0.45) continue;
      spike(a, 0.012 * Math.PI, r0, r1);
    }
    return cv;
  }
  if (kind === "down" || kind === "up") {
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, len = H * (0.15 + rnd() * 0.3), th = 2 + rnd() * 6, y = ((rnd() * H * 1.4 + (kind === "down" ? 1 : -1) * t * 1800) % (H * 1.4) + H * 1.4) % (H * 1.4) - H * 0.2;
      g.globalAlpha = 0.5 + rnd() * 0.5;
      g.beginPath();
      if (kind === "down") { g.moveTo(x - th, y); g.lineTo(x, y + len); g.lineTo(x + th, y); }
      else { g.moveTo(x - th, y + len); g.lineTo(x, y); g.lineTo(x + th, y + len); }
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
    return cv;
  }
  if (kind === "corner") {
    for (const [ox, oy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      const base = Math.atan2(cy - oy, cx - ox);
      for (let i = 0; i < 14; i++) {
        const a = base + (rnd() - 0.5) * 1.3, len = Math.min(W, H) * (0.25 + rnd() * 0.25), w = 0.02 + rnd() * 0.03;
        g.beginPath();
        g.moveTo(ox + Math.cos(a - w) * 4, oy + Math.sin(a - w) * 4);
        g.lineTo(ox + Math.cos(a) * len, oy + Math.sin(a) * len);
        g.lineTo(ox + Math.cos(a + w) * 4, oy + Math.sin(a + w) * 4);
        g.closePath();
        g.fill();
      }
    }
    return cv;
  }
  if (kind === "flash") {
    // 가운데에서 바깥으로 터지는 빛살 + 가운데 빛 (두근대며)
    const pulse = 0.75 + 0.25 * Math.abs(Math.sin(t * 6));
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.min(cx, cy) * 0.9 * pulse);
    gr.addColorStop(0, "rgba(255,255,255,0.85)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    g.fillStyle = color;
    g.globalAlpha = 0.85;
    for (let i = 0; i < 24; i++) spike((Math.PI * 2 * i) / 24 + t * 0.3, 0.035 * Math.PI, R * 1.2, Math.min(cx, cy) * 0.12, cx, cy);
    g.globalAlpha = 1;
    return cv;
  }
  if (side) {
    for (let i = 0; i < 46; i++) {
      const y = rnd() * H, len = W * (0.12 + rnd() * 0.22), th = 3 + rnd() * 9, left = i % 2 === 0;
      const x0 = left ? 0 : W, x1 = left ? len : W - len;
      g.beginPath();
      g.moveTo(x0, y - th);
      g.lineTo(x1, y);
      g.lineTo(x0, y + th);
      g.closePath();
      g.fill();
    }
    return cv;
  }
  const N = 120;
  for (let i = 0; i < N; i++) {
    const a = (Math.PI * 2 * i) / N + (rnd() - 0.5) * 0.04;
    const inner = 0.55 + rnd() * 0.3; // 가운데 빈 곳 (타원)
    const w = (0.006 + rnd() * 0.012) * Math.PI;
    const ix = cx + Math.cos(a) * cx * inner, iy = cy + Math.sin(a) * cy * inner;
    g.beginPath();
    g.moveTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R);
    g.lineTo(ix, iy);
    g.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R);
    g.closePath();
    g.fill();
  }
  return cv;
}
/** 테두리 틀 — 화면 둘레 굵은 테두리. double = 바깥 색 + 안쪽 파랑 줄 */
function drawFrame(color: string, double: boolean) {
  const W = 1920, H = 1080, T = 34;
  const { cv, g } = mk(W, H);
  g.lineJoin = "miter";
  g.strokeStyle = color;
  g.lineWidth = T;
  g.strokeRect(T / 2, T / 2, W - T, H - T);
  if (double) {
    g.strokeStyle = "#1E9BF0";
    g.lineWidth = 16;
    g.strokeRect(T + 8, T + 8, W - (T + 8) * 2, H - (T + 8) * 2);
  }
  return cv;
}
/* ── 만화 효과 (2026-10-30) ── */
/** 망점 — 화면 가장자리는 큰 점, 가운데로 갈수록 작아져 사라짐 (만화 배경 느낌) */
function drawHalftone(color: string) {
  const W = 1920, H = 1080, S = 30;
  const { cv, g } = mk(W, H);
  g.fillStyle = color;
  g.globalAlpha = 0.55;
  const cx = W / 2, cy = H / 2;
  for (let y = S / 2; y < H; y += S) for (let x = (Math.round(y / S) % 2 ? S : S / 2); x < W; x += S) {
    const d = Math.hypot((x - cx) / cx, (y - cy) / cy) / Math.SQRT2; // 0 가운데 ~ 1 모서리
    const r = Math.max(0, (d - 0.35) / 0.65) * S * 0.48;
    if (r < 0.8) continue;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}
/** 만화 칸 — 굵은 검은 테두리 + 흰 여백. slash = 사선으로 나뉜 칸 줄 */
function drawPanel(color: string, slash: boolean) {
  const W = 1920, H = 1080, G = 26, B = 14;
  const { cv, g } = mk(W, H);
  g.fillStyle = "#FFFFFF";
  g.fillRect(0, 0, W, G);
  g.fillRect(0, H - G, W, G);
  g.fillRect(0, 0, G, H);
  g.fillRect(W - G, 0, G, H);
  g.lineJoin = "miter";
  g.strokeStyle = color;
  g.lineWidth = B;
  g.strokeRect(G + B / 2, G + B / 2, W - (G + B / 2) * 2, H - (G + B / 2) * 2);
  if (slash) {
    g.strokeStyle = "#FFFFFF";
    g.lineWidth = G * 1.4;
    g.beginPath(); g.moveTo(W * 0.68, 0); g.lineTo(W * 0.58, H); g.stroke();
    g.strokeStyle = color;
    g.lineWidth = B;
    for (const o of [-G * 0.7 - B / 2, G * 0.7 + B / 2]) { g.beginPath(); g.moveTo(W * 0.68 + o, G); g.lineTo(W * 0.58 + o, H - G); g.stroke(); }
  }
  return cv;
}
/** 만화 효과음 글자 — 굵은 글자 + 검은 테두리 + 흰 바깥 테두리 + 뒤 뾰족 터짐, 비스듬히 */
function drawComicWord(text: string, color: string) {
  const fs = 150, font = `${fs}px ${HEAD}`;
  const tw = measure(font, text);
  const rx = tw / 2 + 120, ry = hf(fs) * 0.62 + 95;
  const { cv, g } = mk(rx * 2 + 40, ry * 2 + 40);
  const cx = cv.width / 2, cy = cv.height / 2, N = 16;
  // 뒤 뾰족 터짐 (흰 판 + 검은 테두리, 뾰족한 길이를 들쭉날쭉)
  g.beginPath();
  for (let i = 0; i < N * 2; i++) {
    const a = (Math.PI * i) / N - Math.PI / 2, k = i % 2 ? 0.7 : 0.92 + ((i * 37) % 9) / 60;
    const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.closePath();
  g.fillStyle = "#FFFFFF";
  g.fill();
  g.lineWidth = 9;
  g.strokeStyle = "#111111";
  g.stroke();
  g.font = font;
  outlined(g, text, cx + 8, cy + 12, "#111111", "#111111", 30); // 그림자
  outlined(g, text, cx, cy + 4, color, "#111111", 18);
  return tilt(cv, -9);
}
/** 만화 기호 — 땀방울 · 화남(핏대) · 충격(세로줄) · 말줄임 · 깨달음(전구) · 두근(하트 둘) */
function drawManga(kind: string, color: string) {
  const S = 360, { cv, g } = mk(S, S), c = S / 2;
  g.lineWidth = 14;
  g.strokeStyle = "#111111";
  g.fillStyle = color;
  switch (kind) {
    case "sweat": {
      g.beginPath();
      g.moveTo(c, c - 120);
      g.bezierCurveTo(c + 30, c - 50, c + 85, c + 10, c + 70, c + 70);
      g.arc(c, c + 60, 72, 0.05 * Math.PI, 0.95 * Math.PI);
      g.bezierCurveTo(c - 85, c + 10, c - 30, c - 50, c, c - 120);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,0.8)";
      g.beginPath(); g.ellipse(c - 28, c + 40, 12, 22, -0.4, 0, Math.PI * 2); g.fill();
      break;
    }
    case "anger": {
      g.lineWidth = 26;
      g.strokeStyle = color;
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(c, c);
        g.rotate((Math.PI / 2) * i + Math.PI / 4);
        g.beginPath();
        g.arc(70, 70, 62, Math.PI, 1.5 * Math.PI);
        g.stroke();
        g.restore();
      }
      break;
    }
    case "shock": {
      g.strokeStyle = color;
      g.lineWidth = 14;
      for (let i = 0; i < 5; i++) { const x = c - 110 + i * 55; g.beginPath(); g.moveTo(x, c - 130 + (i % 2) * 20); g.lineTo(x, c + 100 - (i % 2) * 30); g.stroke(); }
      break;
    }
    case "dots": {
      g.fillStyle = color;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(c - 100 + i * 100, c, 30, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case "bulb": {
      g.beginPath(); g.arc(c, c - 30, 95, 0.8 * Math.PI, 2.2 * Math.PI); g.lineTo(c + 40, c + 95); g.lineTo(c - 40, c + 95); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#9CA3AF"; g.fillRect(c - 42, c + 100, 84, 40); g.strokeRect(c - 42, c + 100, 84, 40);
      g.strokeStyle = color; g.lineWidth = 12;
      for (let i = 0; i < 5; i++) { const a = -Math.PI * (0.15 + i * 0.175); g.beginPath(); g.moveTo(c + Math.cos(a) * 125, c - 30 + Math.sin(a) * 125); g.lineTo(c + Math.cos(a) * 165, c - 30 + Math.sin(a) * 165); g.stroke(); }
      break;
    }
    case "beat": {
      const heart = (x: number, y: number, r: number) => {
        g.beginPath();
        g.moveTo(x, y + r * 0.85);
        g.bezierCurveTo(x - r * 1.3, y - r * 0.1, x - r * 0.55, y - r * 1.05, x, y - r * 0.35);
        g.bezierCurveTo(x + r * 0.55, y - r * 1.05, x + r * 1.3, y - r * 0.1, x, y + r * 0.85);
        g.closePath(); g.fill(); g.stroke();
      };
      heart(c - 50, c + 20, 95);
      heart(c + 85, c - 70, 55);
      break;
    }
  }
  return cv;
}
/** 기울어진 말딱지 — 흰 판 + 검은 테두리 + 뒤에 색 그림자 판, 살짝 기울임 */
function drawSlant(text: string, color: string) {
  const fs = 72, font = `${fs}px ${HEAD}`;
  const tw = measure(font, text);
  const pw = tw + 70, ph = hf(fs) + 46, off = 14;
  const { cv, g } = mk(pw + off + 12, ph + off + 12);
  g.fillStyle = color === "#111111" ? "#FFD400" : color;
  g.fillRect(6 + off, 6 + off, pw, ph);
  g.fillStyle = "#FFFFFF";
  g.fillRect(6, 6, pw, ph);
  g.lineWidth = 7;
  g.strokeStyle = "#111111";
  g.strokeRect(6, 6, pw, ph);
  g.font = font;
  g.fillStyle = "#111111";
  g.fillText(text, 6 + pw / 2, 6 + ph / 2 + 3);
  return tilt(cv, -7);
}
/** 작은 아이콘 — 웃음·하트·반짝·느낌표·물음표·불꽃·별·놀람 (굵은 검은 테두리) */
function drawEmoji(kind: string, color: string) {
  const S = 360, { cv, g } = mk(S, S), c = S / 2, r = S * 0.4;
  g.lineWidth = 16;
  g.strokeStyle = "#111111";
  g.fillStyle = color;
  const face = () => { g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill(); g.stroke(); };
  switch (kind) {
    case "smile":
    case "wow": {
      face();
      g.fillStyle = "#111111";
      if (kind === "smile") {
        g.lineWidth = 14;
        g.beginPath(); g.arc(c - r * 0.36, c - r * 0.12, r * 0.13, Math.PI, 0); g.stroke();
        g.beginPath(); g.arc(c + r * 0.36, c - r * 0.12, r * 0.13, Math.PI, 0); g.stroke();
        g.beginPath(); g.arc(c, c + r * 0.05, r * 0.5, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      } else {
        g.beginPath(); g.ellipse(c - r * 0.34, c - r * 0.15, r * 0.1, r * 0.16, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(c + r * 0.34, c - r * 0.15, r * 0.1, r * 0.16, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(c, c + r * 0.42, r * 0.17, r * 0.22, 0, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case "heart": {
      g.beginPath();
      g.moveTo(c, c + r * 0.85);
      g.bezierCurveTo(c - r * 1.3, c - r * 0.1, c - r * 0.55, c - r * 1.05, c, c - r * 0.35);
      g.bezierCurveTo(c + r * 0.55, c - r * 1.05, c + r * 1.3, c - r * 0.1, c, c + r * 0.85);
      g.closePath(); g.fill(); g.stroke();
      break;
    }
    case "star":
    case "sparkle": {
      const n = kind === "star" ? 5 : 4, k = kind === "star" ? 0.45 : 0.22;
      g.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (Math.PI * i) / n - Math.PI / 2, rr = i % 2 ? r * k : r * 1.05;
        if (i) g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); else g.moveTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
      }
      g.closePath(); g.fill(); g.stroke();
      break;
    }
    case "fire": {
      g.beginPath();
      g.moveTo(c, c - r * 1.05);
      g.bezierCurveTo(c + r * 0.2, c - r * 0.5, c + r * 0.95, c - r * 0.2, c + r * 0.75, c + r * 0.45);
      g.bezierCurveTo(c + r * 0.6, c + r * 0.95, c - r * 0.6, c + r * 0.95, c - r * 0.75, c + r * 0.45);
      g.bezierCurveTo(c - r * 0.9, c, c - r * 0.35, c - r * 0.3, c - r * 0.3, c - r * 0.65);
      g.bezierCurveTo(c - r * 0.05, c - r * 0.35, c, c - r * 0.75, c, c - r * 1.05);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#FFE14D";
      g.beginPath(); g.ellipse(c, c + r * 0.45, r * 0.3, r * 0.38, 0, 0, Math.PI * 2); g.fill();
      break;
    }
    case "bang":
    case "question": {
      g.font = `${Math.round(r * 2.1)}px ${HEAD}`;
      outlined(g, kind === "bang" ? "!" : "?", c, c + 10, color, "#111111", 22);
      break;
    }
    default: face();
  }
  return cv;
}

/* 그래픽마다 고유한 움직임 (2026-10-30 사장님: 다 같은 동작이라 똑같아 보인다 → 하나하나 특징대로)
   1) 글자 뜻으로 — 도장처럼 쾅 찍히는 것, 열쇠처럼 흔들리는 것, 동전처럼 도는 것…
   2) 뜻이 없으면 모양에 어울리는 움직임 여러 벌 중에서 글자마다 다르게 골라 (같은 모양끼리도 다르게) */
type Mv = Pick<LayerAnim, "in" | "emph" | "sfx"> & { dur?: number };
const MEANING: [RegExp, Mv][] = [
  [/완료|SOLD|계약|마감|선착순|급매|도장/i, { in: "big", emph: "shake", sfx: "boom", dur: 0.3 }], // 쾅 찍힘
  [/OPEN|NEW|네온|HOT|한강뷰|야경/i, { in: "fade", emph: "blink", sfx: "magic", dur: 0.6 }], // 간판 불 켜짐
  [/입주|열쇠|키|비밀번호|도어락/, { in: "swing", emph: "sway", sfx: "click" }], // 열쇠 달랑
  [/가격|억|만원|원|SALE|할인|인하|저렴|조절|무피|무권리|가성비|대출/i, { in: "spin", emph: "beat", sfx: "coin" }], // 동전처럼 핑그르
  [/역|버스|IC|분!|분 |교통|지하철|정류장/, { in: "slideR", emph: "bounce", sfx: "whistle-up" }], // 달려옴
  [/보러|여기|가리|문의|전화|상담|채널|구독/, { in: "slideL", emph: "wiggle", sfx: "whoosh-short" }], // 이쪽! 콕콕
  [/대단지|세대|층|베이|구조|평|㎡|복층|판상|타워|넓은/, { in: "stretch", emph: "pulse", sfx: "pop" }], // 쭉 펼쳐짐
  [/숲|공원|조용|힐링|채광|남향|뷰|정원|테라스/, { in: "fly", emph: "float", sfx: "glass", dur: 0.7 }], // 둥실
  [/추천|강추|짱|BEST|최고|인기|하트|관심/i, { in: "jelly", emph: "beat", sfx: "heartbeat" }], // 말랑 두근
  [/\?|실화|미쳤|대박|헉|놀람|느낌표/, { in: "drop", emph: "shake", sfx: "boing" }], // 툭 떨어져 덜덜
  [/신축|NEW|리모델링|올수리|깨끗/i, { in: "zoom", emph: "blink", sfx: "glass" }], // 반짝 새것
  [/주차|엘리베이터|옵션|에어컨|세탁|냉장고|풀옵션/, { in: "flip", emph: "bounce", sfx: "pluck" }], // 착 뒤집혀 나옴
  [/사진|현장|촬영|다녀옴/, { in: "zoom", emph: "pulse", sfx: "shutter" }], // 찰칵
  [/축하|감사|성공|완성|오픈/, { in: "pop", emph: "bounce", sfx: "success" }], // 짜잔
  [/쾅|두둥|와르르/, { in: "big", emph: "shake", sfx: "boom" }],
  [/슝|휙/, { in: "slideR", emph: "wiggle", sfx: "whistle-up" }],
  [/띠용|물음표/, { in: "drop", emph: "wiggle", sfx: "boing" }],
  [/땀|말줄임|충격/, { in: "drop", emph: "bounce", sfx: "whistle-down" }],
  [/전구|깨달음|반짝|별/, { in: "pop", emph: "blink", sfx: "magic" }],
  [/두근|화남/, { in: "pop", emph: "beat", sfx: "heartbeat" }],
];
const BY_STYLE: Partial<Record<StickerStyle, Mv[]>> = {
  burst: [{ in: "big", emph: "shake", sfx: "impact-bass-1" }, { in: "pop", emph: "beat", sfx: "pop" }, { in: "spin", emph: "pulse", sfx: "whoosh" }],
  tag: [{ in: "swing", emph: "sway", sfx: "ping" }, { in: "drop", emph: "shake", sfx: "pop" }, { in: "pop", emph: "wiggle", sfx: "ping" }],
  pin: [{ in: "drop", emph: "bounce", sfx: "pop" }, { in: "fly", emph: "pulse", sfx: "whoosh" }, { in: "zoom", emph: "bounce", sfx: "ping" }],
  bubble: [{ in: "pop", emph: "float", sfx: "pop" }, { in: "jelly", emph: "sway", sfx: "pop" }, { in: "zoom", emph: "wiggle", sfx: "notification" }],
  stamp: [{ in: "big", emph: "shake", sfx: "impact-bass-1" }, { in: "zoom", emph: "pulse", sfx: "impact-bass-1" }],
  ribbon: [{ in: "stretch", emph: "pulse", sfx: "whoosh-short" }, { in: "slideL", emph: "float", sfx: "whoosh-short" }, { in: "flip", emph: "sway", sfx: "click" }],
  neon: [{ in: "fade", emph: "blink", sfx: "chime" }, { in: "zoom", emph: "blink", sfx: "sparkle" }],
  check: [{ in: "pop", emph: "pulse", sfx: "ping" }, { in: "slideL", emph: "bounce", sfx: "click" }, { in: "flip", emph: "beat", sfx: "ping" }],
  marker: [{ in: "stretch", emph: "float", sfx: "whoosh-short" }, { in: "slideR", emph: "pulse", sfx: "whoosh-short" }],
  badge: [{ in: "spin", emph: "pulse", sfx: "ping" }, { in: "flip", emph: "bounce", sfx: "click" }, { in: "pop", emph: "beat", sfx: "pop" }, { in: "drop", emph: "float", sfx: "pop" }],
  arrow: [{ in: "slideL", emph: "wiggle", sfx: "whoosh" }, { in: "fly", emph: "bounce", sfx: "whoosh" }],
  ticket: [{ in: "roll", emph: "pulse", sfx: "whoosh-short" }, { in: "slideR", emph: "sway", sfx: "click" }],
  cloud: [{ in: "zoom", emph: "float", sfx: "pop" }, { in: "fly", emph: "sway", sfx: "sparkle" }],
  sign: [{ in: "swing", emph: "sway", sfx: "click" }, { in: "drop", emph: "sway", sfx: "pop" }],
  circle: [{ in: "spin", emph: "pulse", sfx: "ping" }, { in: "roll", emph: "beat", sfx: "whoosh" }],
  block: [{ in: "big", emph: "beat", sfx: "impact-bass-1" }, { in: "jelly", emph: "bounce", sfx: "pop" }, { in: "drop", emph: "shake", sfx: "impact-bass-1" }],
};
const hashT = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 17);
/** 그래픽 하나의 움직임 — 글자(text)를 주면 그 뜻·글자마다 다르게 */
export function stickerAnim(st: StickerStyle, text = ""): LayerAnim {
  const base = { out: "fade", dur: 0.45, sfxVol: 0.7 } as const;
  if (text && !FULL_STYLES.has(st) && st !== "neon") {
    const m = MEANING.find(([re]) => re.test(text));
    const pick = m ? m[1] : (BY_STYLE[st] || [])[hashT(text) % Math.max(1, (BY_STYLE[st] || []).length)];
    if (pick) return { ...base, ...pick } as LayerAnim;
  }
  switch (st) {
    case "stamp": return { ...base, in: "zoom", emph: "shake", sfx: "impact-bass-1" }; // 쾅 찍히고 흔들
    case "tag": return { ...base, in: "pop", emph: "shake", sfx: "ping" }; // 가격표 달랑달랑
    case "pin": return { ...base, in: "fly", emph: "pulse", sfx: "pop" };
    case "neon": return { ...base, in: "pop", emph: "blink", sfx: "chime" }; // 네온 깜빡
    case "check": return { ...base, in: "pop", emph: "pulse", sfx: "ping" };
    case "ribbon": return { ...base, in: "zoom", emph: "pulse", sfx: "whoosh-short" };
    case "arrow": return { ...base, in: "fly", emph: "shake", sfx: "whoosh" }; // 쓱 와서 콕콕
    case "sign": return { ...base, in: "fly", emph: "shake", sfx: "click" }; // 매달린 간판 흔들
    case "cloud": return { ...base, in: "zoom", emph: "pulse", sfx: "pop" };
    case "ticket": return { ...base, in: "roll", emph: "pulse", sfx: "whoosh-short" };
    case "circle": return { ...base, in: "spin", emph: "pulse", sfx: "ping" };
    case "block": return { ...base, in: "pop", emph: "pulse", sfx: "impact-bass-1" }; // 쾅 짠!
    case "speed": return { ...base, in: "fade", emph: "blink", sfx: "whoosh" }; // 집중선 — 번쩍번쩍
    case "comicword": return { ...base, in: "big", emph: "shake", sfx: "impact-bass-1" }; // 쾅! 두둥!
    case "manga": return { ...base, in: "pop", emph: "bounce", sfx: "pop" };
    case "halftone": return { ...base, in: "fade", sfx: "whoosh-short" };
    case "panel": return { ...base, in: "zoom", sfx: "click" };
    case "frame": return { ...base, in: "zoom", emph: "pulse", sfx: "impact-bass-1" }; // 테두리 쾅
    case "sbg": case "apt": return { sfx: "none" };
    case "aptlogo": return { sfx: "none" }; // 쇼츠배경 — 깔리는 틀이라 움직이지 않고 소리 없음
    case "slant": return { ...base, in: "pop", emph: "sway", sfx: "pop" }; // 말딱지 톡 · 살랑
    case "emoji": return { ...base, in: "pop", emph: "bounce", sfx: "sparkle" }; // 아이콘 통통
    default: return { ...base, in: "pop", emph: "pulse", sfx: "sparkle" }; // 반짝 짠!
  }
}

/**
 * 넣어 둔 스티커의 모양 — 레이어에 적어 둔 것, 없으면(먼저 넣은 것) 이름 "스티커_글자" 로 목록에서 찾는다
 *  (2026-10-19 사장님: 스티커 글씨를 고칠 수 있게)
 */
export function stickerSpecOf(l: { stk?: { style: string; text: string; icon?: string; color?: string }; name?: string }): Sticker | null {
  if (l.stk && l.stk.style in BASE) return { ...l.stk, style: l.stk.style as StickerStyle };
  const k = String(l.name || "").replace(/^스티커_/, "").replace(/_\d+(\.\w+)?$/, "");
  if (!k) return null;
  return CATS.flatMap((c) => c.items).find((x) => x.text.replace(/[\\/:*?"<>|\s]+/g, "") === k) || null;
}
/** 스티커를 큰 그림(PNG)으로 — 글꼴 모양을 받은 뒤 */
export async function stickerPng(s: Sticker) {
  await stickerFonts();
  await stickerGlyphs([s.text]);
  // 모션 스티커는 반짝이·빛살이 나갈 여백까지 같은 크기로 (움직이는 그림과 칸 크기가 같아야 한다)
  return (s.mo ? stickerFrame(s, 99) : drawSticker(s)).toDataURL("image/png");
}
/** 파일 이름에 쓸 글자 */
export const stickerFileName = (t: string) => `스티커_${t.replace(/[\\/:*?"<>|\s]+/g, "")}`;

/**
 * [글자 칸 › 텍스트 › 말풍선] — 화면 글자를 그 글자가 든 말풍선·가격표·리본… 스티커로 바꾸기 (회의 3-28 ④)
 *  글자는 바꾼 뒤에도 스티커 칸 [스티커 글자]에서 고칠 수 있다
 */
const BUBBLE_STYLES: StickerStyle[] = ["bubble", "cloud", "tag", "ribbon", "pin", "ticket", "sign", "check", "marker", "burst", "stamp", "neon", "circle", "block", "arrow", "badge"];
export function BubbleGrid({ text, onPick }: { text: string; onPick: (s: Sticker) => Promise<void> }) {
  const t = (text || "").replace(/\s*\n\s*/g, " ").trim().slice(0, 20) || "글자";
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  useEffect(() => {
    let live = true;
    stickerFonts().then(() => stickerGlyphs([t])).then(() => {
      const out: Record<string, string> = {};
      for (const st of BUBBLE_STYLES) {
        try { out[st] = small(drawSticker({ text: t, style: st }), 120); } catch {}
      }
      if (live) setThumbs(out);
    });
    return () => { live = false; };
  }, [t]);
  return (
    <div style={{ padding: "12px 16px" }}>
      <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.5, marginBottom: 10 }}>누르면 이 글자가 그 모양 안에 들어간 그래픽으로 바뀌어요. 자리·범위·애니메이션·순서는 그대로, 글자는 그래픽 칸에서 고칠 수 있어요.</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {BUBBLE_STYLES.map((st) => (
          <button key={st} type="button" disabled={Boolean(busy)} title={STYLE_LABEL[st]}
            onClick={async () => { setBusy(st); try { await onPick({ text: t, style: st }); } finally { setBusy(""); } }}
            style={{ height: 84, padding: 6, borderRadius: 8, border: `2px solid ${busy === st ? C.accent : "transparent"}`, background: "repeating-conic-gradient(#2a2f3a 0% 25%, #222630 0% 50%) 50% / 16px 16px", cursor: busy ? "default" : "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
            {thumbs[st] ? <img src={thumbs[st]} alt={STYLE_LABEL[st]} style={{ maxWidth: "100%", maxHeight: 58, objectFit: "contain" }} /> : <span style={{ color: C.sub, fontSize: 12 }}>…</span>}
            <span style={{ fontSize: 11.5, color: C.sub }}>{busy === st ? "바꾸는 중…" : STYLE_LABEL[st]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * 타임라인 텍스트 속성 [텍스트 › 말풍선] (캡컷처럼, 2026-12-24 사장님 "우리 그래픽 중에 글씨 쓰는 것을 말풍선으로")
 *  [그래픽] 칸의 글자 든 그래픽(말풍선·가격표·리본·펑·네온 …)을 이 글자로 그려 보여 주고, 누르면 그 그래픽으로 바꾼다
 */
const TEXT_GFX = new Set<string>([...BUBBLE_STYLES, "slant", "comicword"]);
export function TextGraphicGrid({ text, onPick }: { text: string; onPick: (s: Sticker) => Promise<void> }) {
  const t = (text || "").replace(/\s*\n\s*/g, " ").trim().slice(0, 20) || "글자";
  // 분류마다 글자 든 그래픽 — 같은 모양(모양·색·아이콘)은 하나만
  const groups = useMemo(() => CATS.map((c) => {
    const seen = new Set<string>();
    const items = c.items.filter((s) => TEXT_GFX.has(s.style)).filter((s) => { const k = `${s.style}|${s.color || ""}|${s.icon || ""}`; if (seen.has(k)) return false; seen.add(k); return true; });
    return { id: c.id, label: c.label, items };
  }).filter((g) => g.items.length), []);
  const [cat, setCat] = useState("");
  const shown = cat ? groups.filter((g) => g.id === cat) : groups;
  const list = shown.flatMap((g) => g.items);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const keyS = (s: Sticker) => `${s.style}|${s.color || ""}|${s.icon || ""}`;
  useEffect(() => {
    let live = true;
    // 조금씩 나눠 그린다 (한 번에 다 그리면 칸이 멈춘다)
    stickerFonts().then(() => stickerGlyphs([t])).then(async () => {
      const out: Record<string, string> = {};
      for (let i = 0; i < list.length && live; i++) {
        const s = list[i];
        try { out[keyS(s)] = small(drawSticker({ ...s, text: t }), 110); } catch {}
        if (i % 8 === 7) { setThumbs({ ...out }); await new Promise((r) => setTimeout(r, 0)); }
      }
      if (live) setThumbs({ ...out });
    });
    return () => { live = false; };
  }, [t, cat]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ padding: "8px 14px 14px" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
        <select value={cat} onChange={(e) => setCat(e.target.value)} title="그래픽 분류"
          style={{ height: 28, padding: "0 8px", borderRadius: 6, border: `1px solid ${C.line2}`, background: "#26262a", color: C.text, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>
          <option value="">모두</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {/* 없음 — 지금은 글자(말풍선 없음) */}
        <div title="말풍선 없음 (지금 글자 그대로)" style={{ aspectRatio: "1", borderRadius: 8, border: `2px solid ${C.sel}`, background: "#26262a", display: "flex", alignItems: "center", justifyContent: "center", color: C.sub }}>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg>
        </div>
        {list.map((s, i) => {
          const k = keyS(s);
          return (
            <button key={k + i} type="button" disabled={Boolean(busy)} title={`${STYLE_LABEL[s.style] || "그래픽"} — 누르면 이 글자가 든 그래픽으로 바뀌어요`}
              onClick={async () => { setBusy(k); try { await onPick({ ...s, text: t }); } finally { setBusy(""); } }}
              style={{ aspectRatio: "1", padding: 6, borderRadius: 8, border: `2px solid ${busy === k ? C.accent : "transparent"}`, background: "repeating-conic-gradient(#2a2f3a 0% 25%, #222630 0% 50%) 50% / 14px 14px", cursor: busy ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {thumbs[k] ? <img src={thumbs[k]} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /> : <span style={{ color: C.dim, fontSize: 12 }}>…</span>}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: 11.5, color: C.dim, lineHeight: 1.5, marginTop: 10 }}>바꾼 뒤에는 그래픽이 되고, 글자는 그래픽 속성에서 고쳐요. 되돌리기(Ctrl+Z)로 글자로 돌아와요.</div>
    </div>
  );
}

/* ── 칸 그림 (작게) — 한 번 그린 것은 기억 (칸을 다시 열면 바로) ── */
const thumbCache = new Map<string, string>();
export const keyOf = (s: Sticker) => `${s.style}|${s.text}|${s.icon || ""}|${s.color || ""}`;
/** 큰 그림을 작게 줄여 PNG 로 — 큰 그림을 그대로 PNG 로 바꾸는 것이 가장 느리다 */
function small(cv: HTMLCanvasElement, h: number) {
  const k = Math.min(1, h / cv.height);
  const o = document.createElement("canvas");
  o.width = Math.max(1, Math.round(cv.width * k));
  o.height = Math.max(1, Math.round(cv.height * k));
  const g = o.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(cv, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}
// 글꼴 받기는 앱을 켠 동안 한 번만
let fontsOnce: Promise<void> | null = null;
export function stickerFonts() {
  if (!fontsOnce)
    fontsOnce = Promise.all([...["Black Han Sans", "Jua", "Pretendard", "NanumMyeongjo"].map((f) => loadFont(f).catch(() => {})), warmApt()]) // 아파트 배경 글꼴·로고 (2026-11-06)
      .then(() => stickerGlyphs(CATS.flatMap((c) => c.items.map((x) => x.text))))
      .catch(() => {});
  return fontsOnce;
}

/** 칸 그림 하나 (이미지 편집의 스티커 칸) — 글꼴을 받은 뒤, 한 번 그린 것은 기억 */
export async function stickerThumb(x: Sticker) {
  await stickerFonts();
  const k = keyOf(x);
  if (!thumbCache.has(k)) thumbCache.set(k, small(drawSticker(x), 160));
  return thumbCache.get(k)!;
}

/** 편집 화면이 열리면 쉬는 틈에 글꼴·첫 분류 그림을 미리 (스티커 칸을 처음 열 때도 바로) */
export function warmStickers() {
  if (typeof document === "undefined") return;
  stickerFonts().then(() => {
    const todo = CATS[0].items.filter((x) => !thumbCache.has(keyOf(x)));
    const idle = (fn: () => void) => ((window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback || ((f: () => void) => setTimeout(f, 50)))(fn);
    const step = () => {
      const x = todo.shift();
      if (!x) return;
      try { thumbCache.set(keyOf(x), small(drawSticker(x), 160)); } catch {}
      idle(step);
    };
    idle(step);
  });
}

/* ── 스티커 칸 탭 (2026-10-20 사장님: "내 설정 · 부동산 · 예능 · 브이로그(감성) · 기타 — 찾기도 편하고 쓰기도 편하게") ──
 *  탭마다 작은 분류 한 줄 → 그림 → 맨 아래 고른 것 고치기. 찾기는 모든 탭에서. 템플릿(론박 견본으로 새로 그린 것)도 스티커 */
type TabId = "my" | "real" | "fun" | "vlog" | "social" | "etc";
type Sub = { id: string; label: string; stk?: string; tpl?: (d: TplDef) => boolean; tplHead?: string };
const isMoney = (d: TplDef) => d.label.startsWith("지폐");
const isTrip = (d: TplDef) => d.cat === "움직이는" && d.label.includes("목적지");
const catOf = (c: string) => (d: TplDef) => d.cat === c;
const STK_SUB = (id: string): Sub => ({ id, label: CATS.find((c) => c.id === id)?.label || id, stk: id });
const TABS: { id: TabId; label: string; subs: Sub[] }[] = [
  { id: "my", label: "내 그래픽", subs: [] },
  {
    id: "real", label: "부동산", subs: [
      ...["hot", "price", "place", "home", "biz", "opt", "size", "call", "state"].map(STK_SUB),
      STK_SUB("aptbg"), STK_SUB("aptlogo"), // 아파트 배경·브랜드 로고 — 아파트 탭을 없애고 부동산 안으로 (2026-11-07 사장님)
      { ...STK_SUB("point"), tpl: catOf("가리키기"), tplHead: "화살표·가리키기 템플릿" },
      { id: "money", label: "돈", tpl: isMoney },
      { id: "adlaw", label: "부동산 표시광고", tpl: catOf("부동산 표시광고") }, // 끝 화면 중개사무소 정보 (2026-10-20)
    ],
  },
  // 쇼츠배경 탭은 없앰 (2026-11-07 사장님: "너무 촌스러워 · 그냥 삭제해줘") — 예전 프로젝트에 깔린 것은 그대로 보이게 그리기만 남김
  // 강조 효과(집중선·말딱지·아이콘·테두리)는 예능 탭 맨 앞 (2026-10-30 사장님: 집중선 어디 있어?)
  { id: "fun", label: "예능", subs: [STK_SUB("fx"), STK_SUB("comic"), { id: "fsub", label: "예능 자막", tpl: catOf("예능 자막") }, { id: "fword", label: "예능 글자", tpl: catOf("예능 글자") }, { id: "react", label: "반응", tpl: catOf("반응") }] },
  { id: "vlog", label: "브이로그", subs: [{ id: "vlog", label: "브이로그", tpl: catOf("브이로그") }, { id: "trip", label: "여행 경로", tpl: isTrip }] },
  // 구독·좋아요 (2026-10-20 사장님: 프리미어 컴포저 Social Media 처럼 움직이는 것)
  { id: "social", label: "구독·좋아요", subs: [{ id: "subbtn", label: "구독·팔로우", tpl: catOf("구독 버튼") }, { id: "likes", label: "좋아요·알림", tpl: catOf("좋아요·알림") }, { id: "follow", label: "SNS 팔로우", tpl: catOf("SNS 팔로우") }] },
  {
    id: "etc", label: "기타", subs: [
      { id: "bar", label: "자막바", tpl: catOf("자막바") }, { id: "title", label: "제목", tpl: catOf("제목") }, { id: "card", label: "말풍선·카드", tpl: catOf("말풍선·카드") },
      { id: "screen", label: "검색창·화면", tpl: (d) => d.cat === "검색창·화면" && !isMoney(d) }, { id: "motion", label: "움직이는", tpl: (d) => d.cat === "움직이는" && !isTrip(d) },
    ],
  },
];
/** 내 설정 — 글·색·크기를 바꿔 저장한 스티커와 템플릿 (이 PC 에만) */
type MySticker = { id: string; name: string } & ({ kind: "stk"; s: Sticker; size: number } | { kind: "tpl"; tid: string; text: string; color: string });
const MY_KEY = "studio.mySticker.v1";
function loadMy(): MySticker[] {
  try { const v = JSON.parse(localStorage.getItem(MY_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function saveMy(list: MySticker[]) {
  try { localStorage.setItem(MY_KEY, JSON.stringify(list.slice(0, 200))); } catch {}
}
const TAB_KEY = "studio.stickerTab.v1";

export function StickerPanel({ project, onInsert, onClose, replacing, onTemplates, tplInsert, capcut }: {
  /** 타임라인 편집 — 캡컷처럼 왼쪽에 분류 메뉴(펼치면 작은 분류), 오른쪽에 그림 (2026-12-24 사장님 "그래픽도 옆에 메뉴두고") */
  capcut?: boolean;
  /** [가리키기·반응·움직이는 템플릿] 열기 (예전) */
  onTemplates?: () => void;
  /** 템플릿을 스티커 칸 안에서 넣기 */
  tplInsert?: (item: LibItem, o: { anim: LayerAnim; w: number; y?: number; spec: { style: string; text: string; color?: string }; clicks?: number[] }) => void | Promise<void>;
  /** [스티커 바꾸기]로 열었을 때 — 새로 넣지 않고 그 스티커 모양만 바꾼다 */
  replacing?: boolean;
  project: Project;
  /** 투명 PNG 를 내 자료에 담은 뒤 → 사진 레이어로 붙이기 */
  onInsert: (item: LibItem, o: { anim: LayerAnim; w: number; spec: Sticker }) => void | Promise<void>;
  onClose: () => void;
}) {
  const b = videoBridge()!;
  const tplOk = Boolean(tplInsert); // 바꾸기도 모든 그래픽(예능·브이로그·구독·기타 템플릿까지)에서 (2026-10-21 사장님: 부동산만 나옴)
  const tabs = TABS.map((t) => ({ ...t, subs: t.subs.filter((x) => x.stk || tplOk) })).filter((t) => t.id === "my" || t.subs.length);
  const [my, setMy] = useState<MySticker[]>(() => loadMy());
  const myShown = my.filter((x) => x.kind === "stk" || tplOk);
  const [tab, setTabRaw] = useState<TabId>(() => {
    let t: string | null = null;
    try { t = localStorage.getItem(TAB_KEY); } catch {}
    if (t && tabs.some((x) => x.id === t) && (t !== "my" || myShown.length)) return t as TabId;
    return myShown.length ? "my" : "real";
  });
  const setTab = (t: TabId) => { setTabRaw(t); try { localStorage.setItem(TAB_KEY, t); } catch {} };
  const [subOf, setSubOf] = useState<Record<string, string>>({});
  const tabDef = tabs.find((t) => t.id === tab) || tabs[1] || tabs[0];
  const sub = tabDef.subs.find((x) => x.id === subOf[tab]) || tabDef.subs[0];
  const [mySel, setMySel] = useState("");
  const favs = useGFav(); // 즐겨찾기 (☆) — [내 설정] 맨 위에
  const favStk = useMemo(() => CATS.flatMap((c) => c.items).filter((x, i, a) => favs.includes(`stk:${keyOf(x)}`) && a.findIndex((y) => keyOf(y) === keyOf(x)) === i), [favs]);
  const favTplOn = favs.some((k) => k.startsWith("tpl:"));
  const [q, setQ] = useState(""); // 스티커 찾기 (모든 탭에서)
  const [pick, setPick] = useState<Sticker>(CATS[0].items[0]);
  const [text, setText] = useState(CATS[0].items[0].text);
  const [size, setSize] = useState(0.45);
  const [fontsReady, setFontsReady] = useState(false); // 글꼴을 받은 뒤에 그린다 (두 번 그리지 않게)
  const [textReady, setTextReady] = useState(0); // 고친 글자의 글꼴 모양을 받았을 때 (위 큰 그림만 다시)
  const [thumbs, setThumbs] = useState<Record<string, string>>(() => Object.fromEntries(thumbCache));
  const [tplThumbs, setTplThumbs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");

  // 스티커 글꼴 (검은고딕·주아) — 늦어도 1.5초 뒤엔 그리기 시작
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => live && setFontsReady(true), 1500);
    stickerFonts().then(() => live && setFontsReady(true));
    return () => { live = false; clearTimeout(t); };
  }, []);
  // 글자를 바꾸면 그 글자 모양도 받아 두기 (웹 글꼴은 글자 묶음별로 나눠 받는다)
  useEffect(() => {
    let live = true;
    stickerGlyphs([text]).then(() => live && setTextReady((x) => x + 1));
    return () => { live = false; };
  }, [text]);

  const qk = q.replace(/\s+/g, "");
  /** 지금 보이는 스티커 (템플릿 말고) */
  const items = useMemo(() => {
    if (qk) return CATS.flatMap((c) => c.items).filter((x) => x.text.replace(/\s+/g, "").includes(qk) || STYLE_LABEL[x.style].includes(qk));
    if (tab === "my") return [...favStk, ...my.flatMap((x) => (x.kind === "stk" ? [x.s] : []))];
    return sub?.stk ? CATS.find((c) => c.id === sub.stk)?.items || [] : [];
  }, [qk, tab, sub, my, favStk]);
  // 칸 그림 — 칸은 바로 열고, 그림은 몇 개씩 차례로 채운다 (화면이 멈추지 않게)
  useEffect(() => {
    if (!fontsReady) return;
    const todo = items.filter((x) => !thumbCache.has(keyOf(x)));
    if (!todo.length) return;
    let live = true;
    let i = 0;
    const step = () => {
      if (!live) return;
      const t0 = performance.now();
      const add: Record<string, string> = {};
      while (i < todo.length && performance.now() - t0 < 24) {
        const x = todo[i++];
        try { const u = small(drawSticker(x), 160); thumbCache.set(keyOf(x), u); add[keyOf(x)] = u; } catch {}
      }
      setThumbs((v) => ({ ...v, ...add }));
      if (i < todo.length) setTimeout(step, 0);
    };
    let t: ReturnType<typeof setTimeout> | undefined;
    // 로고 그림(warmApt)도 받은 뒤에 그린다 — 안 그러면 로고 대신 이름 글자만 (2026-11-07 "로고 없어졌어")
    Promise.all([stickerGlyphs(todo.map((x) => x.text)), warmApt()]).then(() => { if (live) t = setTimeout(step, 0); });
    return () => { live = false; if (t) clearTimeout(t); };
  }, [items, fontsReady]);
  // 내 설정의 템플릿 그림
  useEffect(() => {
    if (tab !== "my") return;
    const todo = my.filter((x) => x.kind === "tpl" && !tplThumbs[x.id]);
    if (!todo.length) return;
    let live = true;
    tplFonts().then(() => {
      if (!live) return;
      const add: Record<string, string> = {};
      for (const x of todo) if (x.kind === "tpl") { try { add[x.id] = small(drawTemplate(TPL_PREFIX + x.tid, x.text, x.color), 160); } catch {} }
      setTplThumbs((v) => ({ ...v, ...add }));
    });
    return () => { live = false; };
  }, [tab, my]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur: Sticker = { ...pick, text: text || pick.text };
  const preview = useMemo(() => {
    if (!fontsReady) return "";
    try { return small(drawSticker(cur), 280); } catch { return ""; }
  }, [cur.text, cur.style, cur.icon, cur.color, fontsReady, textReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const [picked, setPicked] = useState(false); // 고른 뒤에만 고치는 칸 (목록 위)
  const choose = (s: Sticker) => {
    setPick(s);
    setText(s.text);
    setPicked(true);
  };
  /** 끌어 놓기 — 끌기 시작할 때 그 스티커(고른 것이면 고친 글자로)를 기억해 두고, 놓는 곳이 그린다 */
  const dragStart = (e: React.DragEvent, s: Sticker) => {
    if (!b.lib.saveImage) return;
    const sz = size;
    e.dataTransfer.setData(DRAG_STICKER, s.text);
    e.dataTransfer.effectAllowed = "copy";
    stickerDrag.make = async () => {
      const still = STILL_STYLES.has(s.style); // 아파트 배경·로고·쇼츠배경은 움직이지 않게 (2026-11-06 사장님)
      const m = still ? s : { ...s, mo: 1 };
      const url = await stickerPng(m);
      const item = await b.lib.saveImage!(project.dir, url, stickerFileName(s.text));
      return { item, o: { anim: still ? stickerAnim(s.style) : motionLayerAnim(m), w: FULL_STYLES.has(s.style) ? 1 : sz, spec: { style: s.style, text: s.text, icon: s.icon, color: s.color, ...(still ? {} : { mo: 1 }) } } };
    };
  };
  const insert = async (s: Sticker = cur) => {
    if (!b.lib.saveImage) return setErr("앱을 껐다 켜 주세요 (그래픽 기능을 새로 연결해요)");
    setErr("");
    setBusy(true);
    try {
      const still = STILL_STYLES.has(s.style); // 아파트 배경·로고·쇼츠배경은 움직이지 않게 (2026-11-06 사장님)
      const m = still ? s : { ...s, mo: 1 };
      const url = await stickerPng(m);
      const item = await b.lib.saveImage(project.dir, url, stickerFileName(s.text));
      await onInsert(item, { anim: still ? stickerAnim(s.style) : motionLayerAnim(m), w: FULL_STYLES.has(s.style) ? 1 : size, spec: { style: s.style, text: s.text, icon: s.icon, color: s.color, ...(still ? {} : { mo: 1 }) } });
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const addMy = (x: MySticker) => {
    const next = [x, ...my];
    setMy(next);
    saveMy(next);
    setNote("내 그래픽에 저장했어요");
    setTimeout(() => setNote(""), 1800);
  };
  const delMy = (id: string) => {
    const next = my.filter((x) => x.id !== id);
    setMy(next);
    saveMy(next);
    if (mySel === id) setMySel("");
  };
  const tplPanel = (key: string, only: (d: TplDef) => boolean) => tplInsert && (
    <TemplatePanel key={key} bare project={project} kind="sticker" only={only} onInsert={tplInsert} replacing={replacing} onClose={() => {}}
      onSave={(x) => addMy({ id: String(Date.now()), name: x.label, kind: "tpl", tid: x.id, text: x.text, color: x.color })} />
  );

  const chip = (on: boolean): React.CSSProperties => ({ height: 30, padding: "0 11px", borderRadius: 15, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: on ? C.text : C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });
  const head: React.CSSProperties = { fontSize: 13.5, fontWeight: 800, margin: "14px 0 7px" };
  const checker = "repeating-conic-gradient(#2a2f3a 0% 25%, #222630 0% 50%) 50% / 16px 16px";
  const myPick = tab === "my" && !qk ? my.find((x) => x.id === mySel) : undefined;
  // 아래 "고른 스티커" 칸 — 스티커 그림이 보일 때 (템플릿 칸은 자기 고치는 칸이 있다)
  const plainEdit = picked && (qk ? items.length > 0 : tab === "my" ? myPick?.kind === "stk" : Boolean(sub?.stk));

  const plainEditor = (
    <>
        {/* 고른 그래픽 — 글자·크기 고치고 넣기 (고르면 목록 위에, 2026-10-20 사장님) */}
        {plainEdit && (
          <div style={{ position: "sticky", top: 0, zIndex: 3, background: C.panel, margin: "0 -16px 14px", padding: "10px 16px 14px", borderBottom: `1px solid ${C.line}`, boxShadow: "0 8px 16px rgba(0,0,0,0.35)" }}>
            <div style={{ display: "flex", alignItems: "center", fontSize: 14, fontWeight: 800, marginBottom: 8 }}>고른 그래픽<button type="button" title="닫기 — 보던 목록 그대로" onClick={() => setPicked(false)} style={{ width: 26, height: 26, marginLeft: "auto", border: 0, borderRadius: 4, background: "transparent", color: C.sub, fontSize: 18, lineHeight: "26px", padding: 0, cursor: "pointer" }}>×</button></div>
            <div style={{ height: 130, borderRadius: 10, background: checker, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line2}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {preview && <div draggable onDragStart={(e) => dragStart(e, cur)} title="끌어서 클립·미리보기·타임라인에 놓으면 들어가요" style={{ width: "92%", height: 116, cursor: "grab" }}><StkMotion spec={cur} k={0.45} /></div>}
            </div>
            {/* 아파트 배경·쇼츠배경 — 세 줄 (엔터로 나눔). 안에서는 "|" 로 이어 둔다 (2026-11-06 사장님: "| 헛갈려 · 3줄로 하자") */}
            {(pick.style === "apt" || pick.style === "sbg") ? (<>
              <div style={head}>글자 <span style={{ fontSize: 12, color: C.dim, fontWeight: 600 }}>— 1줄 머리표 · 2줄 큰 제목 · 3줄 한 줄 설명</span></div>
              <textarea rows={3} value={text.split(/[|｜]/).join("\n")} onChange={(e) => setText(e.target.value.replace(/[|｜]/g, " ").split("\n").slice(0, 3).join("|"))}
                style={{ width: "100%", padding: "8px 10px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 15, lineHeight: 1.5, fontFamily: FONT, boxSizing: "border-box", resize: "none" }} />
            </>) : (<>
            <div style={head}>글자 <span style={{ fontSize: 12, color: C.dim, fontWeight: 600 }}>— 가격·역 이름 등 바꿔 쓰세요</span></div>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={20} onKeyDown={(e) => { if (e.key === "Enter") insert(); }}
              style={{ width: "100%", height: 38, padding: "0 10px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 15, fontFamily: FONT, boxSizing: "border-box" }} />
            </>)}
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 10 }}>
              <span style={{ fontSize: 13, color: C.sub, marginRight: 2 }}>크기</span>
              {([[0.3, "작게"], [0.45, "보통"], [0.65, "크게"]] as const).map(([v, l]) => <button key={v} type="button" onClick={() => setSize(v)} style={chip(size === v)}>{l}</button>)}
              <span style={{ flex: 1 }} />
              {!(tab === "my" && myPick) && <button type="button" onClick={() => addMy({ id: String(Date.now()), name: cur.text, kind: "stk", s: cur, size })} style={chip(false)}>내 그래픽에 저장</button>}
            </div>
          </div>
        )}
    </>
  );
  const grid = (list: Sticker[]) => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
      {list.map((s, i) => {
        const on = pick.text === s.text && pick.style === s.style && (pick.icon || "") === (s.icon || ""); // 같은 글이라도 모양(icon)이 다르면 따로 — 아파트 짙은·아이보리 (2026-11-06)
        return (
          <div key={s.text + i} style={{ position: "relative" }}>
          <button type="button" title={`${s.text} · ${STYLE_LABEL[s.style]} — 한 번 누르면 고르기, 두 번 누르면 바로 넣기, 끌어서 클립·미리보기에 놓아도 돼요`}
            onClick={() => choose(s)} onDoubleClick={() => { choose(s); insert(s); }}
            draggable onDragStart={(e) => { if (on) dragStart(e, cur); else { choose(s); dragStart(e, s); } }}
            style={{ width: "100%", height: 92, padding: 6, borderRadius: 8, border: `2px solid ${on ? C.accent : "transparent"}`, background: checker, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {thumbs[keyOf(s)] ? <div style={{ width: "100%", height: 80 }}><StkMotion spec={s} k={0.3} /></div> : <span style={{ color: C.text, fontSize: 13 }}>{s.text}</span>}
          </button>
          <FavStar on={favs.includes(`stk:${keyOf(s)}`)} onClick={() => toggleGFav(`stk:${keyOf(s)}`)} />
          </div>
        );
      })}
    </div>
  );

  return (
    <Side title={replacing ? "그래픽 바꾸기" : "그래픽"} onClose={onClose}
      footer={plainEdit ? (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ flex: 1, fontSize: 12.5, color: C.dim, lineHeight: 1.5 }}>그래픽을 끌어 클립·미리보기에 놓아도 들어가요. 넣은 뒤 오른쪽 속성에서 고쳐요.</span>
          <Btn primary onClick={() => insert()} disabled={busy}>{busy ? (replacing ? "바꾸는 중…" : "넣는 중…") : replacing ? "이 그래픽으로 바꾸기" : "화면에 넣기"}</Btn>
        </div>
      ) : undefined}>
      {/* 큰 탭 — 텍스트 칸과 같은 모양 (캡컷식이면 왼쪽 메뉴로) */}
      {!capcut && <div style={{ display: "flex", borderBottom: `1px solid ${C.line}` }}>
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => { setTab(t.id); setQ(""); setPicked(false); setMySel(""); }}
            style={{ flex: 1, height: 42, padding: 0, border: 0, borderBottom: `2px solid ${!qk && tab === t.id ? C.accent : "transparent"}`, background: "transparent", color: !qk && tab === t.id ? C.text : C.sub, fontSize: 13.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>
            {t.label}{t.id === "my" && myShown.length ? ` ${myShown.length}` : ""}
          </button>
        ))}
      </div>}
      <div style={capcut ? { display: "flex", alignItems: "flex-start", minHeight: "100%" } : undefined}>
      {capcut && (
        <nav style={{ position: "sticky", top: 0, width: 118, flexShrink: 0, alignSelf: "stretch", padding: "10px 8px", borderRight: `1px solid ${C.line}`, display: "flex", flexDirection: "column", gap: 6, boxSizing: "border-box" }}>
          {tabs.map((t) => {
            const on = !qk && tab === t.id;
            return (
              <React.Fragment key={t.id}>
                <button type="button" onClick={() => { setTab(t.id); setQ(""); setPicked(false); setMySel(""); }}
                  style={{ height: 28, padding: "0 10px", border: 0, borderRadius: 5, background: on ? "#2f2f34" : "#26262a", color: on ? C.sel : C.text, fontSize: 12, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer", textAlign: "left", whiteSpace: "nowrap", display: "flex", alignItems: "center" }}>
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{t.label}{t.id === "my" && myShown.length ? ` ${myShown.length}` : ""}</span>
                  {t.subs.length > 0 && <span style={{ display: "flex", transform: on ? "rotate(-90deg)" : "rotate(90deg)", color: C.dim }}><Icon name="chevron" size={10} /></span>}
                </button>
                {on && t.subs.map((x) => {
                  const so = sub?.id === x.id;
                  return <button key={x.id} type="button" onClick={() => { setSubOf((v) => ({ ...v, [t.id]: x.id })); setPicked(false); }}
                    style={{ minHeight: 28, padding: "0 10px", border: 0, borderRadius: 5, background: so ? "#2f2f34" : "transparent", color: so ? C.sel : C.text, fontSize: 12, fontWeight: so ? 700 : 500, fontFamily: FONT, cursor: "pointer", textAlign: "left", lineHeight: 1.3 }}>{x.label}</button>;
                })}
              </React.Fragment>
            );
          })}
        </nav>
      )}
      <div style={capcut ? { flex: 1, minWidth: 0, padding: "0 12px 20px" } : { padding: "4px 16px 20px" }}>
        {onTemplates && !tplInsert && !replacing && <Btn onClick={onTemplates} style={{ width: "100%", justifyContent: "center", marginTop: 14 }}>가리키기·반응·움직이는 템플릿 (화살표 20종·경로·카운트다운 …)</Btn>}
        <input value={q} onChange={(e) => { setQ(e.target.value); setPicked(false); }} placeholder="그래픽 찾기 (예: 역세권, 주차, 자막바)"
          style={{ width: "100%", height: 36, marginTop: 12, padding: "0 10px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 14, fontFamily: FONT, boxSizing: "border-box" }} />

        {/* 찾기 — 모든 탭에서 */}
        {qk ? (
          <>
            {items.length > 0 && <><div style={head}>그래픽 {items.length}</div>{plainEditor}{grid(items)}</>}
            {tplOk && TEMPLATES.some((d) => d.label.replace(/\s+/g, "").includes(qk) || d.cat.includes(qk)) && (
              <><div style={head}>템플릿</div>{tplPanel("q:" + qk, (d) => d.label.replace(/\s+/g, "").includes(qk) || d.cat.includes(qk))}</>
            )}
            {!items.length && !(tplOk && TEMPLATES.some((d) => d.label.replace(/\s+/g, "").includes(qk) || d.cat.includes(qk))) && (
              <div style={{ fontSize: 13.5, color: C.dim, padding: "12px 0" }}>찾는 그래픽이 없어요. 비슷한 그래픽을 고르고 아래 [글자]에 원하는 말을 쓰세요.</div>
            )}
          </>
        ) : tab === "my" ? (
          /* 내 설정 — 맨 위 ★ 즐겨찾기, 아래 내가 저장한 것 */
          <>
          {(favStk.length > 0 || (favTplOn && tplOk)) && (
            <>
              <div style={head}>★ 즐겨찾기</div>
              {favStk.length > 0 && <>{grid(favStk)}</>}
              {favTplOn && tplOk && <div style={{ marginTop: favStk.length ? 8 : 0 }}>{tplPanel("fav", (d) => favs.includes(`tpl:${d.id}`))}</div>}
              <div style={{ ...head, marginTop: 18 }}>내가 저장한 것</div>
            </>
          )}
          {myShown.length ? (
            <>
              <div style={{ fontSize: 12.5, color: C.dim, margin: "10px 0 8px" }}>한 번 누르면 고르기, 두 번 누르면 바로 넣기 · 이 PC 에 저장돼요</div>
              {plainEditor}
              {myPick?.kind === "tpl" && tplInsert && (
                <div style={{ margin: "4px 0 16px", paddingBottom: 14, borderBottom: `1px solid ${C.line}` }}>
                  <TemplatePanel key={myPick.id} bare noGrid project={project} kind="sticker" only={(d) => d.id === myPick.tid} init={{ id: myPick.tid, text: myPick.text, color: myPick.color }} onInsert={tplInsert} onClose={() => {}} />
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {myShown.map((x) => {
                  const th = x.kind === "stk" ? thumbs[keyOf(x.s)] : tplThumbs[x.id];
                  return (
                    <div key={x.id} style={{ position: "relative" }}>
                      <button type="button" title={`${x.name} — 한 번 누르면 고르기, 두 번 누르면 바로 넣기`}
                        onClick={() => { setMySel(x.id); if (x.kind === "stk") { choose(x.s); setSize(x.size); } }}
                        onDoubleClick={() => { if (x.kind === "stk") { choose(x.s); setSize(x.size); insert(x.s); } }}
                        style={{ width: "100%", height: 92, padding: 6, borderRadius: 8, border: `2px solid ${mySel === x.id ? C.accent : "transparent"}`, background: checker, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {th ? <img src={th} alt={x.name} style={{ maxWidth: "100%", maxHeight: 76, objectFit: "contain" }} /> : <span style={{ color: C.text, fontSize: 13 }}>{x.name}</span>}
                      </button>
                      <button type="button" title="내 그래픽에서 지우기" onClick={() => delMy(x.id)}
                        style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11, border: 0, background: "rgba(0,0,0,0.6)", color: "#fff", fontSize: 13, lineHeight: "22px", padding: 0, cursor: "pointer" }}>×</button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13.5, color: C.sub, lineHeight: 1.7, padding: "14px 0" }}>아직 저장한 그래픽이 없어요. 그래픽 칸 오른쪽 위 ☆를 누르면 즐겨찾기로, 글·색·크기를 바꾼 뒤 [내 그래픽에 저장]을 누르면 여기에 모여요.</div>
          )}
          </>
        ) : (
          <>
            {/* 작은 분류 */}
            {!capcut && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0 12px" }}>
              {tabDef.subs.map((x) => <button key={x.id} type="button" onClick={() => { setSubOf((v) => ({ ...v, [tab]: x.id })); setPicked(false); }} style={chip(sub?.id === x.id)}>{x.label}</button>)}
            </div>}
            {capcut && <div style={{ fontSize: 12.5, fontWeight: 700, color: C.sub, margin: "12px 0 8px" }}>{sub?.label}</div>}
            {sub?.stk && <>{plainEditor}{grid(items)}</>}
            {sub?.tpl && !sub.stk && tplOk && tplPanel(sub.id, sub.tpl)}
          </>
        )}

        {/* 가리키기 — 그래픽 아래 화살표 템플릿 */}
        {!qk && tab !== "my" && sub?.stk && sub.tpl && tplOk && (
          <>
            <div style={{ fontSize: 13.5, fontWeight: 800, margin: "18px 0 8px" }}>{sub.tplHead || "템플릿"}</div>
            {tplPanel("tpl-" + sub.id, sub.tpl)}
          </>
        )}
        {note && <div style={{ marginTop: 10, fontSize: 13, color: C.accent }}>{note}</div>}
        {err && <div style={{ marginTop: 12, fontSize: 14, color: C.danger, lineHeight: 1.6 }}>{err}</div>}
      </div>
      </div>
    </Side>
  );
}

/* ════════ 모션 스티커 (2026-10-30 사장님: "모션 그래픽처럼 — 하나하나 다 다르게 나타나야") ════════
 *  그림 한 장을 통째로 움직이던 것 → 순간마다 다시 그린다. 그래픽마다 "레시피"가 다르다:
 *   등장(톡 · 쾅 찍힘 · 툭 떨어짐 · 핑그르 · 쓱 그려짐 · 쭉 펼침) + 뒤 빛살 + 꽃가루 + 반짝이(하나씩) + 빛 지나가기 + 머무는 동안 움직임
 *  레시피는 글자 뜻(도장·가격·열쇠…)과 글자마다 다른 번호로 정해서, 같은 모양끼리도 다르게 나온다.
 *  미리보기(Player) · 완성 영상(AnimBake) · 목록 칸이 모두 stickerFrame 한 곳에서 그린다 → 셋이 같다 */
type Enter = "pop" | "stamp" | "drop" | "spin" | "wipe" | "unfold" | "zoomOut";
type Idle = "bob" | "sway" | "beat" | "tilt" | "none";
type Recipe = { enter: Enter; dur: number; idle: Idle; sparks: number; spark: string; shine: boolean; rays: boolean; confetti: boolean; ring: boolean };
const PAD = 0.24; // 반짝이·빛살이 나갈 여백 (그림 크기 비율)
const ENTERS: Enter[] = ["pop", "drop", "spin", "wipe", "unfold", "zoomOut", "stamp"];
const IDLES: Idle[] = ["bob", "sway", "beat", "tilt"];
const SPARKS = ["#FFFFFF", "#FFE14D", "#7DD3FC", "#F9A8D4", "#A7F3D0"];
function recipeOf(s: Sticker): Recipe {
  const t = s.text || "", h = hashT(`${s.style}|${t}|${s.icon || ""}`);
  const r: Recipe = {
    enter: ENTERS[h % ENTERS.length], dur: 0.42 + ((h >> 3) % 4) * 0.06, idle: IDLES[(h >> 5) % IDLES.length], sparks: 2 + ((h >> 7) % 4),
    spark: SPARKS[(h >> 9) % SPARKS.length], shine: (h >> 11) % 3 !== 0, rays: (h >> 12) % 3 === 0, confetti: false, ring: (h >> 13) % 4 === 0,
  };
  // 모양에 어울리게
  if (s.style === "stamp") Object.assign(r, { enter: "stamp", idle: "none", rays: false, ring: true, shine: false });
  if (s.style === "neon") Object.assign(r, { enter: "wipe", idle: "none", shine: false, sparks: 3, spark: "#FFFFFF" });
  if (s.style === "arrow") Object.assign(r, { enter: "wipe", idle: "tilt" });
  if (s.style === "sign" || s.style === "tag") Object.assign(r, { enter: h % 2 ? "drop" : "spin", idle: "sway" });
  if (s.style === "burst") Object.assign(r, { rays: true, idle: "beat" });
  if (s.style === "ribbon" || s.style === "marker" || s.style === "ticket") Object.assign(r, { enter: h % 2 ? "unfold" : "wipe" });
  if (s.style === "comicword") Object.assign(r, { enter: h % 2 ? "stamp" : "pop", rays: true, idle: h % 3 ? "tilt" : "beat", shine: false, sparks: 2, spark: "#FFFFFF" });
  if (s.style === "manga") Object.assign(r, { enter: s.icon === "sweat" ? "drop" : s.icon === "dots" ? "wipe" : "pop", idle: s.icon === "anger" || s.icon === "beat" ? "beat" : s.icon === "shock" ? "tilt" : "bob", sparks: s.icon === "bulb" ? 3 : 0, shine: false, rays: s.icon === "bulb", ring: false });
  if (s.style === "halftone" || s.style === "panel") Object.assign(r, { enter: s.style === "panel" ? "zoomOut" : "pop", idle: "none", sparks: 0, shine: false, rays: false, ring: false });
  if (s.style === "speed" || s.style === "frame") Object.assign(r, { enter: s.style === "frame" ? "zoomOut" : "pop", idle: s.style === "frame" ? "beat" : "none", sparks: 0, shine: false, rays: false, ring: false });
  // 글자 뜻으로
  if (/완료|SOLD|계약|마감|선착순|급매/i.test(t)) Object.assign(r, { enter: "stamp", ring: true, idle: "none" });
  if (/축하|감사|OPEN|오픈|NEW|신규|BEST|대박/i.test(t)) Object.assign(r, { confetti: true });
  if (/가격|억|만원|SALE|할인|인하|조정|무피|무권리/i.test(t)) Object.assign(r, { enter: "spin", spark: "#FFE14D", sparks: 4 });
  if (/입주|열쇠/.test(t)) Object.assign(r, { enter: "drop", idle: "sway" });
  if (/역|버스|IC|교통|분!/.test(t)) Object.assign(r, { enter: "wipe", idle: "bob" });
  if (/대단지|세대|베이|판상|층|평|구조|넓은/.test(t)) Object.assign(r, { enter: "unfold", idle: "beat" });
  if (/\?|실화|미쳤|헉/.test(t)) Object.assign(r, { enter: "drop", rays: true, idle: "tilt" });
  if (/하트|추천|강추|짱|관심|좋아요/.test(t)) Object.assign(r, { enter: "pop", idle: "beat", spark: "#F9A8D4" });
  return r;
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const backOut = (p: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
const bounceOut = (p: number) => {
  const n = 7.5625, d = 2.75;
  if (p < 1 / d) return n * p * p;
  if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
  if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
  return n * (p -= 2.625 / d) * p + 0.984375;
};
/** 반짝이 별 (네 갈래, 가운데 흰 빛) */
function twinkle(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  if (r <= 0.5 || a <= 0.01) return;
  g.save();
  g.globalAlpha = a;
  g.shadowColor = color;
  g.shadowBlur = r * 1.2;
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const an = (Math.PI * i) / 4 - Math.PI / 2, k = i % 2 ? 0.16 : 1;
    const px = x + Math.cos(an) * r * k, py = y + Math.sin(an) * r * k;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
  g.fill();
  g.fillStyle = "#FFFFFF";
  g.beginPath();
  g.arc(x, y, r * 0.18, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
const baseCache = new Map<string, HTMLCanvasElement>();
function baseOf(s: Sticker, k: number) {
  const key = `${s.style}|${s.text}|${s.icon || ""}|${s.color || ""}|${k}`;
  let c = baseCache.get(key);
  if (!c) {
    const full = drawSticker(s);
    if (k >= 0.999) c = full;
    else {
      c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(full.width * k));
      c.height = Math.max(1, Math.round(full.height * k));
      const g = c.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      g.drawImage(full, 0, 0, c.width, c.height);
    }
    if (baseCache.size > 300) baseCache.clear();
    baseCache.set(key, c);
  }
  return c;
}
/** 모션 스티커 한 순간 — t: 나타난 뒤 지난 초 (큰 값이면 다 나온 모습). k: 그림 배율 (목록 칸은 작게) */
export function stickerFrame(s: Sticker, t: number, k = 1): HTMLCanvasElement {
  // 집중선 — 1초에 12번 선을 새로 그린다 (강조 화면이 계속 번쩍이게, 2026-10-30)
  if (s.style === "speed" && t < 30) {
    const src = drawSpeed(s.color || BASE.speed, s.icon || "", Math.floor(t * (s.icon === "zoom" || s.icon === "spin" || s.icon === "down" || s.icon === "up" ? 24 : 12)), t);
    if (k >= 0.999) return src;
    const { cv, g } = mk(src.width * k, src.height * k);
    g.drawImage(src, 0, 0, cv.width, cv.height);
    return cv;
  }
  // 아파트 배경·쇼츠배경·로고 — 움직이지 않는 틀이라 반짝이 없이 (2026-11-06 사장님: "왜 이렇게 2개가 나오는 거야?")
  //  목록·미리보기 칸에서는 가운데 빈 창(영상 자리)을 회색 사진 자리로 채워 한 장으로 보이게 — 실제 영상에는 비어 있어 클립이 보인다
  if (STILL_STYLES.has(s.style)) {
    const b0 = baseOf(s, k);
    if (s.style === "aptlogo" || k >= 0.999) return b0; // 실제 영상(배율 1)은 창을 비워 둔다 — 예전에 움직이게 넣은 배경도
    const { cv, g } = mk(b0.width, b0.height);
    const r = b0.height / 1920, y0 = SBG_WIN.y0 * r, y1 = SBG_WIN.y1 * r;
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, "#9AA3AF"); gr.addColorStop(1, "#6B7280");
    g.fillStyle = gr; g.fillRect(0, y0, cv.width, y1 - y0);
    g.fillStyle = "rgba(255,255,255,0.85)"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `700 ${Math.max(10, Math.round(64 * r))}px ${SANS}`;
    g.fillText("영상 자리", cv.width / 2, (y0 + y1) / 2);
    g.drawImage(b0, 0, 0);
    return cv;
  }
  const base = baseOf(s, k);
  const full = FULL_STYLES.has(s.style);
  const pad = full ? 0 : PAD;
  const bw = base.width, bh = base.height;
  const W = Math.round(bw * (1 + pad * 2)), H = Math.round(bh * (1 + pad * 2));
  const { cv, g } = mk(W, H);
  const r = recipeOf(s);
  const cx = W / 2, cy = H / 2, p = clamp01(t / r.dur), after = Math.max(0, t - r.dur);
  const settle = t >= 30; // 저장할 그림(다 나온 모습) — 반짝이·빛 없이 깔끔하게
  // 1) 뒤 빛살 — 등장 끝무렵 확 퍼졌다 사라짐
  if (r.rays && !settle) {
    const q = clamp01((t - r.dur * 0.6) / 0.7);
    if (q > 0 && q < 1) {
      g.save();
      g.globalAlpha = (1 - q) * 0.85;
      g.fillStyle = r.spark;
      const R0 = Math.min(bw, bh) * 0.35, R1 = Math.max(bw, bh) * (0.55 + q * 0.35);
      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14 + q * 0.4, w = 0.07;
        g.beginPath();
        g.moveTo(cx + Math.cos(a - w) * R0, cy + Math.sin(a - w) * R0);
        g.lineTo(cx + Math.cos(a) * R1, cy + Math.sin(a) * R1);
        g.lineTo(cx + Math.cos(a + w) * R0, cy + Math.sin(a + w) * R0);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
  }
  // 2) 도장 동그라미 물결 — 쾅 찍힌 순간 퍼지는 테
  if (r.ring && !settle) {
    const q = clamp01((t - r.dur) / 0.5);
    if (q > 0 && q < 1) {
      g.save();
      g.globalAlpha = (1 - q) * 0.7;
      g.strokeStyle = r.spark === "#FFFFFF" ? "#FFE14D" : r.spark;
      g.lineWidth = Math.max(2, bh * 0.05 * (1 - q));
      g.beginPath();
      g.ellipse(cx, cy, bw * (0.42 + q * 0.25), bh * (0.42 + q * 0.3), 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }
  // 3) 본 그림 — 등장 + 머무는 동안 움직임
  let sx = 1, sy = 1, rot = 0, dx = 0, dy = 0, alpha = 1, clipW = 1;
  switch (r.enter) {
    case "pop": sx = sy = Math.max(0, backOut(p)); alpha = clamp01(p * 3); break;
    case "zoomOut": sx = sy = 1 + (1 - easeOut(p)) * 0.6; alpha = clamp01(p * 2); break;
    case "stamp": sx = sy = p < 1 ? 2.3 - 1.3 * p * p : 1; alpha = clamp01(p * 2.5); break;
    case "drop": dy = -(1 - bounceOut(p)) * H * 0.55; alpha = clamp01(p * 4); break;
    case "spin": rot = (1 - easeOut(p)) * -220; sx = sy = easeOut(p); break;
    case "wipe": clipW = easeOut(p); break;
    case "unfold": sx = Math.max(0.02, backOut(p)); sy = 1 + (1 - p) * 0.25; alpha = clamp01(p * 3); break;
  }
  if (r.enter === "stamp" && t > r.dur && t < r.dur + 0.3) {
    const q = (t - r.dur) / 0.3;
    dx = Math.sin(q * Math.PI * 7) * bw * 0.02 * (1 - q);
  }
  if (!settle && after > 0) {
    const w = after;
    if (r.idle === "bob") dy += Math.sin(w * Math.PI * 1.3) * bh * 0.03;
    if (r.idle === "sway") rot += Math.sin(w * Math.PI * 1.4) * 4;
    if (r.idle === "tilt") rot += Math.sin(w * Math.PI * 2.2) * 2.5;
    if (r.idle === "beat") { const b = Math.pow(Math.max(0, Math.sin(w * Math.PI * 1.8)), 6) * 0.06; sx *= 1 + b; sy *= 1 + b; }
  }
  if (alpha > 0.01 && sx > 0.01 && sy > 0.01 && clipW > 0.005) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(cx + dx, cy + dy);
    g.rotate((rot * Math.PI) / 180);
    g.scale(sx, sy);
    if (clipW < 1) {
      g.beginPath();
      g.rect(-bw / 2, -bh / 2, bw * clipW, bh);
      g.clip();
    }
    g.drawImage(base, -bw / 2, -bh / 2);
    // 빛 지나가기 — 그림 안에서만 비스듬한 흰 빛
    if (r.shine && !settle) {
      const cyc = 2.8, q = (after - 0.25) % cyc;
      if (after > 0.25 && q < 0.65) {
        const x = -bw / 2 - bw * 0.3 + (q / 0.65) * bw * 1.6;
        const { cv: m, g: mg } = mk(bw, bh);
        mg.drawImage(base, 0, 0);
        mg.globalCompositeOperation = "source-atop";
        const gr = mg.createLinearGradient(x + bw / 2 - bw * 0.12, 0, x + bw / 2 + bw * 0.12, bh * 0.3);
        gr.addColorStop(0, "rgba(255,255,255,0)");
        gr.addColorStop(0.5, "rgba(255,255,255,0.65)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        mg.fillStyle = gr;
        mg.fillRect(0, 0, bw, bh);
        g.drawImage(m, -bw / 2, -bh / 2);
      }
    }
    // 그려지는 끝 빛줄 (wipe)
    if (clipW < 1) {
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.fillRect(-bw / 2 + bw * clipW - Math.max(2, bw * 0.01), -bh / 2, Math.max(2, bw * 0.012), bh);
    }
    g.restore();
  }
  // 4) 꽃가루 — 등장 순간 위로 튀었다 떨어짐
  if (r.confetti && !settle) {
    const q = t - r.dur * 0.7;
    if (q > 0 && q < 1.8) {
      const cols = ["#FF3B30", "#FFD400", "#22C55E", "#3B82F6", "#FF3EA5", "#FFFFFF"];
      let sd = hashT(s.text) || 1;
      const rn = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
      g.save();
      g.globalAlpha = clamp01(1.8 - q);
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI / 2 + (rn() - 0.5) * 2.4, v = (0.6 + rn() * 0.8) * Math.max(bw, bh) * 0.9;
        const x = cx + Math.cos(a) * v * q, y = cy + Math.sin(a) * v * q + 0.5 * Math.max(bw, bh) * 1.6 * q * q;
        g.save();
        g.translate(x, y);
        g.rotate(q * 8 * (rn() - 0.5) * 2);
        g.fillStyle = cols[i % cols.length];
        const sz = Math.max(2, Math.min(bw, bh) * 0.06);
        g.fillRect(-sz / 2, -sz / 4, sz, sz / 2);
        g.restore();
      }
      g.restore();
    }
  }
  // 5) 반짝이 — 등장 뒤 하나씩 나타나 저마다 다른 박자로 반짝
  if (r.sparks && !settle) {
    let sd = hashT(`${s.text}*`) || 3;
    const rn = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < r.sparks; i++) {
      const a = rn() * Math.PI * 2, rr = 0.52 + rn() * 0.12;
      const x = cx + Math.cos(a) * bw * rr, y = cy + Math.sin(a) * bh * (rr + 0.05);
      const t0 = r.dur + 0.12 + i * 0.22, per = 0.9 + rn() * 0.8;
      if (t < t0) continue;
      const ph = ((t - t0) % per) / per;
      const sc = Math.sin(ph * Math.PI);
      twinkle(g, x, y, Math.min(bw, bh) * (0.09 + rn() * 0.06) * sc, r.spark, sc);
    }
  }
  return cv;
}
/** 이 레이어가 모션 스티커인가 (모션으로 넣은 것만 — 예전에 넣은 스티커는 그대로) */
export const isStickerMotion = (stk?: { style: string; mo?: number } | null) => Boolean(stk && stk.mo && stk.style in BASE);
/** 미리보기 · 칸 — 주어진 t 로 그리기 (t 를 안 주면 혼자 되풀이: 나타나기 → 3초 머무름) */
export function StkMotion({ spec, t, opacity = 1, flip, k = 1, loop = 3.4 }: { spec: Sticker; t?: number; opacity?: number; flip?: string; k?: number; loop?: number }) {
  const ref = React.useRef<HTMLCanvasElement | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (t !== undefined) return;
    let raf = 0, last = 0;
    const step = (now: number) => { if (now - last > 40) { last = now; setTick(now); } raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [t]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const tt = t !== undefined ? t : (tick / 1000) % loop;
    let src: HTMLCanvasElement;
    try { src = stickerFrame(spec, tt, k); } catch { return; }
    if (cv.width !== src.width || cv.height !== src.height) { cv.width = src.width; cv.height = src.height; }
    const g = cv.getContext("2d")!;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(src, 0, 0);
  }, [spec.style, spec.text, spec.icon, spec.color, t, tick, k, loop]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} style={{ width: "100%", height: "100%", display: "block", objectFit: "contain", opacity, transform: flip, pointerEvents: "none" }} />;
}
/** 모션 스티커의 레이어 움직임 — 그림이 스스로 움직이니 레이어는 소리·사라지기만 */
const SPEED_SFX: Record<string, string> = { "": "whoosh", side: "swish", bold: "boom", dense: "rise", zoom: "whistle-down", spin: "whistle-up", down: "whoosh-short", up: "rise", corner: "impact-bass-1", flash: "magic" };
export const motionLayerAnim = (s: Sticker): LayerAnim => {
  if (s.style === "speed") return { in: "fade", out: "fade", dur: 0.12, sfx: SPEED_SFX[s.icon || ""] || "whoosh", sfxVol: 0.6 }; // 집중선 종류마다 다른 소리
  const a = stickerAnim(s.style, s.text);
  return { in: "fade", out: "fade", dur: 0.12, sfx: a.sfx, sfxVol: a.sfxVol };
};
