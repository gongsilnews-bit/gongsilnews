/** 사무소 주소 → 좌표 (카카오 주소 검색, 하루 캐시) — 공실네트워크 지도 첫 자리 (2026-12-01) */
export async function officeStart(address: string): Promise<{ lat: number; lng: number } | null> {
  if (!address || !process.env.KAKAO_REST_API_KEY) return null;
  try {
    const r = await fetch(`https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(address)}&size=1`, {
      headers: { Authorization: `KakaoAK ${process.env.KAKAO_REST_API_KEY}` },
      next: { revalidate: 86400 },
    }).then((x) => x.json());
    const doc = r?.documents?.[0];
    return doc ? { lat: Number(doc.y), lng: Number(doc.x) } : null;
  } catch {
    return null;
  }
}
