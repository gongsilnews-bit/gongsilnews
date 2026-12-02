import { kakaoShareUrl } from "@/utils/kakaoShareUrl";

/**
 * 카톡 공유를 회원 홈페이지의 카카오 앱으로 (2026-12-02 사장님: 카드 아래 "공실뉴스" 대신 그 부동산 이름)
 *  카드 아래 이름은 공유에 쓴 카카오 앱 이름이다. 부동산이 [카카오 지도]에 자기 키를 넣었으면 그 키로 다시 맞추고 링크를 바로 보낸다
 *  (그 앱에 홈페이지 주소를 등록해 두었으니). 키가 없으면 공실뉴스 키 + gongsilnews.com/go/… 넘겨주기
 */
let cache: { sub: string; key: string } | null = null;

function currentSub(): string {
  if (typeof window === "undefined") return "";
  const h = window.location.hostname.match(/^([a-z0-9-]+)\.gongsilnews\.com$/i);
  if (h && !["www", "admin", "api"].includes(h[1].toLowerCase())) return h[1].toLowerCase();
  const p = window.location.pathname.match(/^\/sites\/([a-z0-9-]+)/i);
  return p ? p[1].toLowerCase() : "";
}

/** 공유 직전에 부른다. 돌려주는 함수로 링크를 만든다 */
export async function prepareSiteKakao(): Promise<(url: string) => string> {
  const K = (window as any).Kakao;
  const sub = currentSub();
  if (!sub || !K) return kakaoShareUrl;
  if (!cache || cache.sub !== sub) {
    const j = await fetch(`/api/site-kakao-key?sub=${sub}`).then((r) => r.json()).catch(() => ({ key: "" }));
    cache = { sub, key: String(j?.key || "") };
  }
  if (!cache.key) return kakaoShareUrl;
  try {
    if (K.isInitialized() && K.__gsKey !== cache.key) K.cleanup();
    if (!K.isInitialized()) { K.init(cache.key); K.__gsKey = cache.key; }
    return (u: string) => u; // 그 부동산 앱에는 홈페이지 주소가 등록되어 있다 — 바로 보낸다
  } catch {
    return kakaoShareUrl;
  }
}
