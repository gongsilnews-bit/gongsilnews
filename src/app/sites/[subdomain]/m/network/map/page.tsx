// 중개사 홈페이지 모바일 공실네트워크 지도 — 공실뉴스 /m/network/map 과 같은 화면 (홈페이지 값은 layout 의 NetworkSiteProvider)
import BrowseCat from "@/app/m/network/_components/BrowseCat";
import { toCatKey } from "@/app/m/network/_lib/gongsil";
import { getHomepageSettingsBySubdomain } from "@/app/actions/homepage";

export default async function SiteNetworkMapPage({ params, searchParams }: { params: Promise<{ subdomain: string }>; searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const sp = await searchParams;
  const { subdomain } = await params;
  const k = toCatKey(sp.cat);
  // 경매/공매는 주인이 켜 두었을 때만 (기본 켜짐, 2026-12-02)
  const res = k === "auction" ? await getHomepageSettingsBySubdomain(subdomain) : null;
  const auctionOn = !res || (res as any).data?.settings?.intake?.network_auction !== false;
  const cat = k && k !== "all" && (k !== "auction" || auctionOn) ? k : "apart"; // [전체]는 공실뉴스에만 (2026-12-22)
  const lat = Number(sp.lat), lng = Number(sp.lng);
  const goto = sp.lat && sp.lng && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, at: sp.at || "", sel: sp.sel || "", spot: sp.spot || "" } : null;
  return <BrowseCat key={`${cat}:${sp.at || ""}`} cat={cat} goto={goto} aptId={sp.apt || undefined} />;
}
