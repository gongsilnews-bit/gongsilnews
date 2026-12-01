// 중개사 홈페이지 모바일 공실네트워크 지도 — 공실뉴스 /m/network/map 과 같은 화면 (홈페이지 값은 layout 의 NetworkSiteProvider)
import BrowseCat from "@/app/m/network/_components/BrowseCat";
import { toCatKey } from "@/app/m/network/_lib/gongsil";

export default async function SiteNetworkMapPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const sp = await searchParams;
  const k = toCatKey(sp.cat);
  const cat = k && k !== "auction" ? k : "apart"; // 홈페이지에는 경매/공매 없음
  const lat = Number(sp.lat), lng = Number(sp.lng);
  const goto = sp.lat && sp.lng && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, at: sp.at || "", sel: sp.sel || "", spot: sp.spot || "" } : null;
  return <BrowseCat key={`${cat}:${sp.at || ""}`} cat={cat} goto={goto} />;
}
