/**
 * 카카오 공유 도구(SDK) 불러오기 — 없으면 그때 받아 온다 (2026-12-02 사장님: 홈페이지 휴대폰 매물 상세에서 카톡 공유가 주소 복사로만 됐다)
 *  공실뉴스 화면은 머리에서 미리 받아 두지만, 회원 홈페이지 화면에는 없어서 window.Kakao 가 비어 있었다
 */
const DEFAULT_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "435d3602201a49ea712e5f5a36fe6efc";

export function loadKakaoShare(key: string = DEFAULT_KEY): Promise<any> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("ssr"));
    const w = window as any;
    const ready = () => { try { if (!w.Kakao.isInitialized()) w.Kakao.init(key); resolve(w.Kakao); } catch (e) { reject(e); } };
    if (w.Kakao?.Share) return ready();
    let s = document.querySelector('script[src*="kakao_js_sdk"],script[src*="kakao.min.js"]') as HTMLScriptElement | null;
    if (!s) {
      s = document.createElement("script");
      s.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js";
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", ready);
    s.addEventListener("error", () => reject(new Error("kakao")));
    setTimeout(() => (w.Kakao?.Share ? ready() : reject(new Error("timeout"))), 5000);
  });
}
