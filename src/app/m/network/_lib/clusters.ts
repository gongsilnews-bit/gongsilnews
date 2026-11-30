// 웹 공실네트워크용 — 앱 gongsilnews-app/src/components/clusters.ts 를 그대로 옮김 (2026-11-30)
// 동네별 숫자 동그라미 — 같은 시군구·동끼리 묶어 가운데 자리에 개수
import { Vacancy } from "./gongsil";

export type Cluster = { key: string; label: string; lat: number; lng: number; items: Vacancy[] };
export type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };

export function clusterByDong(list: Vacancy[]): Cluster[] {
  const map = new Map<string, Cluster>();
  for (const v of list) {
    const lat = Number(v.lat), lng = Number(v.lng);
    if (!lat || !lng) continue;
    const key = `${v.sigungu || ""} ${v.dong || ""}`.trim() || "기타";
    const c: Cluster = map.get(key) || { key, label: v.dong || v.sigungu || "기타", lat: 0, lng: 0, items: [] as Vacancy[] };
    c.items.push(v);
    c.lat += lat; c.lng += lng;
    map.set(key, c);
  }
  return [...map.values()].map((c) => ({ ...c, lat: c.lat / c.items.length, lng: c.lng / c.items.length }));
}

export const inRegion = (r: Region, v: Vacancy) => {
  const lat = Number(v.lat), lng = Number(v.lng);
  return Math.abs(lat - r.latitude) <= r.latitudeDelta / 2 && Math.abs(lng - r.longitude) <= r.longitudeDelta / 2;
};

export function fitRegion(list: Vacancy[]): Region | null {
  const pts = list.filter((v) => Number(v.lat) && Number(v.lng));
  if (!pts.length) return null;
  const lats = pts.map((v) => Number(v.lat)), lngs = pts.map((v) => Number(v.lng));
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  return { latitude: (minLat + maxLat) / 2, longitude: (minLng + maxLng) / 2, latitudeDelta: Math.max(0.05, (maxLat - minLat) * 1.4), longitudeDelta: Math.max(0.05, (maxLng - minLng) * 1.4) };
}

export const SEOUL: Region = { latitude: 37.5326, longitude: 127.0246, latitudeDelta: 0.18, longitudeDelta: 0.18 };
