// 지도 → 목록으로 넘길 공실 묶음 — 앱 gongsilnews-app/src/lib/store.ts 와 같음 (2026-11-30)
//  웹은 새로고침해도 목록이 남게 sessionStorage 에도 한 벌 둔다 (못 쓰면 메모리만)
import type { CatKey, Vacancy } from "./gongsil";

type ListData = { cat: CatKey; title: string; items: Vacancy[] };
const KEY = "gsn_network_list";
let current: ListData | null = null;

export const setListData = (cat: CatKey, title: string, items: Vacancy[]) => {
  current = { cat, title, items };
  try { sessionStorage.setItem(KEY, JSON.stringify(current)); } catch { /* 너무 크거나 막혀 있으면 메모리만 */ }
};

/** 없으면 null — 목록 화면이 "지도에서 다시 골라 주세요"를 보인다 */
export const getListData = (): ListData | null => {
  if (current) return current;
  try {
    const j = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (j && Array.isArray(j.items)) { current = j; return j; }
  } catch { /* 읽지 못하면 없는 것으로 */ }
  return null;
};

// 지도 → 뉴스 목록 (2026-12-06 사장님: 앱처럼 [뉴스 N] → "뉴스 N개" 목록 → 기사)
export type NewsListItem = { id: string; article_no: number | null; title: string; subtitle?: string | null; section2?: string | null; thumbnail_url?: string | null; published_at?: string | null };
const NEWS_KEY = "gsn_network_news";
let currentNews: NewsListItem[] | null = null;
export const setNewsListData = (items: NewsListItem[]) => {
  currentNews = items;
  try { sessionStorage.setItem(NEWS_KEY, JSON.stringify(items)); } catch { /* 메모리만 */ }
};
export const getNewsListData = (): NewsListItem[] | null => {
  if (currentNews) return currentNews;
  try {
    const j = JSON.parse(sessionStorage.getItem(NEWS_KEY) || "null");
    if (Array.isArray(j)) { currentNews = j; return j; }
  } catch { /* 없음 */ }
  return null;
};
