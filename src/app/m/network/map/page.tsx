// 공실네트워크 지도 (모바일 웹) — 첫 화면(/m/network) 종류 칸에서 열린다 (2026-11-30)
//  ?cat=apart|offi|… · 다른 종류로 바꿀 땐 ?lat=&lng=&at= 로 보던 자리를 넘긴다 (앱 browse 와 같음)
//  종류가 바뀌면 화면을 새로 — 2차 분류·상세검색·지도가 처음으로 (key)
import BrowseCat from "../_components/BrowseCat";
import { toCatKey } from "../_lib/gongsil";

export const metadata = { title: "공실네트워크 지도 | 공실뉴스" };

export default async function NetworkMapPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const sp = await searchParams;
  const cat = toCatKey(sp.cat) || "all"; // 종류 없이 오면 [전체] (2026-12-22) · 예전 "biz" 는 사무실·지식산업센터로
  const lat = Number(sp.lat), lng = Number(sp.lng);
  const goto = sp.lat && sp.lng && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, at: sp.at || "", sel: sp.sel || "", spot: sp.spot || "" } : null;
  return <BrowseCat key={`${cat}:${sp.at || ""}`} cat={cat} goto={goto} aptId={sp.apt || undefined} />;
}
