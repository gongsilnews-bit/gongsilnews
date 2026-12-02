// 공실네트워크 지도 iframe 페이지 — 앱과 같은 카카오 지도 HTML 을 우리 사이트 주소에서 내려준다 (2026-11-30)
//  srcDoc 으로 띄우면 주소가 about:srcdoc 이 되어 카카오 주소·장소 검색(services)이 "ERROR" 로 막혔다 → 같은 사이트 주소로
//  GET ?lat=&lng=&level=
import { NextRequest } from "next/server";
import { kakaoMapHtml } from "../../_lib/kakaoMapHtml";

export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const num = (k: string, d: number) => { const v = Number(q.get(k)); return Number.isFinite(v) && q.get(k) !== null ? v : d; };
  const lat = num("lat", 37.5326), lng = num("lng", 127.0246);
  const level = Math.max(1, Math.min(14, Math.round(num("level", 7))));
  // 홈페이지(서브도메인)는 부동산 카카오 키 (2026-12-02) — 32자리 영문·숫자만
  const k = /^[0-9a-f]{32}$/i.test(q.get("k") || "") ? String(q.get("k")) : undefined;
  return new Response(kakaoMapHtml(lat, lng, level, { key: k }), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
