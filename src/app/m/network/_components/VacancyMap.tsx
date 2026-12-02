"use client";

// 공실네트워크 지도 (모바일 웹) — 앱 gongsilnews-app/src/components/VacancyMap.tsx 를 웹으로 옮김 (2026-11-30)
//  앱은 WebView, 웹은 같은 카카오 지도 HTML 을 iframe 으로 띄운다 (map/frame/route.ts 가 내려줌)
//  웹 → 지도: iframe 안 window.cmd(…)   지도 → 웹: parent.postMessage({ __kakaoMap: "…" })
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { colorOf, type Complex } from "../_lib/apt";
import { areaLabel, isNewDeal, shortPrice } from "../_lib/aptShared";
import { comma } from "../_lib/num";
import type { Cluster, Region } from "../_lib/clusters";
import type { Vacancy } from "../_lib/gongsil";
import { levelOf } from "../_lib/kakaoMapHtml";
import { PRESALE, PRESALE_DIM, presaleStage, type PresalePin } from "../_lib/presale";
import { useNetworkSite } from "../_lib/site";

/** 지도 가운데 동네 — dong 행정동(구월1동) · bdong 법정동(구월동, 단지·공실 자료의 동 이름) */
export type Place = { sido: string; gu: string; dong: string; bdong: string; lat: number; lng: number };
export type MapHandle = {
  moveTo: (r: Region, sel?: string, spot?: string) => void;
  showMe: (lat: number, lng: number) => void;
  /** 지도 안에 실린 카카오 — 🔍 장소 검색이 같이 쓴다 */
  kakao: () => unknown;
};
export type NewsPin = { id: string; article_no: number | null; title: string; lat: number; lng: number; thumbnail_url?: string | null; published_at?: string | null; author_name?: string | null };
export type AgencyPin = { owner_id: string; name: string; lat: number; lng: number };
/** 지역·블럭 평균 말풍선 */
export type RegionPin = { id: string; name: string; label: string; lat: number; lng: number; color: string; zoom: number; /** 있으면 말풍선 대신 원 안 숫자 (경공매 넓게 보기) */ count?: number };
type Props = {
  initial: Region; points: Vacancy[]; auction: boolean; onRegion: (r: Region) => void; onCluster: (c: Cluster) => void;
  complexes?: Complex[]; onComplex?: (c: Complex) => void;
  news?: NewsPin[]; onNews?: (n: NewsPin) => void; onNewsGroup?: (list: NewsPin[]) => void;
  agencies?: AgencyPin[]; onAgency?: (a: AgencyPin) => void;
  presales?: PresalePin[]; onPresale?: (x: PresalePin) => void;
  onPlace?: (p: Place) => void;
  regions?: RegionPin[]; onRegionTap?: (r: RegionPin) => void;
  bounds?: { id: string; rings: [number, number][][]; color: string }[];
};

/** 단지 상자 글자 — 매매 대표가, 없으면 최근 전월세 (사이트 priceOf 와 같음) */
export const priceOf = (c: Complex) =>
  c.rep_price && c.rep_area ? { a: c.rep_area, label: shortPrice(c.rep_price), sale: true }
    : c.rent0 && c.rent0.a ? { a: c.rent0.a, label: c.rent0.m ? `월세 ${comma(c.rent0.m)}` : `전세 ${shortPrice(c.rent0.dep)}`, sale: false } : null;

/** 묶음 아래 이름 — 건물·단지 이름, 없으면 동 */
const pointName = (v: Vacancy) => String(v.building_name || v.apt_name || v.complex_name || v.dong || v.sigungu || "").trim();
/** 목록 화면 제목 — 묶인 공실이 모두 한 동이면 그 동, 아니면 "첫 동 외 N곳" */
const groupTitle = (items: Vacancy[]) => {
  const dongs = [...new Set(items.map((v) => String(v.dong || v.sigungu || "").trim()).filter(Boolean))];
  if (!dongs.length) return "공실";
  return dongs.length === 1 ? dongs[0] : dongs[0] + " 외 " + (dongs.length - 1) + "곳";
};

type MapWin = Window & { cmd?: (o: unknown) => void; kakao?: unknown };

const VacancyMap = forwardRef<MapHandle, Props>(function VacancyMap(p, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const site = useNetworkSite(); // 홈페이지면 부동산 카카오 키로 (2026-12-02)
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  // 지도 HTML 은 처음 한 번만 만든다 (다시 만들면 지도가 처음 자리로 돌아감)
  //  srcDoc 이 아니라 같은 사이트 주소(/m/network/map/frame)에서 받는다 — srcDoc 이면 카카오 주소·장소 검색이 막힌다 (2026-11-30)
  //  주소는 화면이 살아난 뒤(알림 받을 준비가 된 뒤)에 넣는다 — 먼저 넣으면 지도가 "ready" 를 보낼 때 아무도 듣지 않아 지도가 비었다
  const [src, setSrc] = useState<string | null>(null);
  const initial = useRef(p.initial);
  const win = () => frame.current?.contentWindow as MapWin | null | undefined;
  const send = (o: unknown) => { try { win()?.cmd?.(o); } catch { /* 지도가 아직 없으면 버림 */ } };
  // 지도가 뜨기 전에 온 "옮기기"는 기억했다가 뜨면 보낸다
  const pending = useRef<unknown>(null);

  useImperativeHandle(ref, () => ({
    moveTo: (r, sel, spot) => {
      const cmd = { type: "move", lat: r.latitude, lng: r.longitude, level: levelOf(r.latitudeDelta), sel: sel || null, spot: spot || null };
      if (readyRef.current) send(cmd); else pending.current = cmd;
    },
    // 내 위치 — 파란 점 찍고 그 동네가 보이게(단계 5 ≈ 동 하나)
    showMe: (lat, lng) => {
      const cmd = { type: "me", lat, lng, level: 5 };
      if (readyRef.current) send(cmd); else pending.current = cmd;
    },
    kakao: () => { try { return win()?.kakao; } catch { return undefined; } },
  }));

  // 공실 점 — 번호·좌표·이름. __w = 이 점이 몇 건인지 (경공매 넓게 보기의 1km 칸) — 없으면 1건
  const pts = useMemo(() => p.points.map((v, i) => ({ id: String(v.id ?? i), lat: Number(v.lat), lng: Number(v.lng), nm: pointName(v), w: Number(v.__w) || 0, v })).filter((x) => x.lat && x.lng), [p.points]);
  const byId = useMemo(() => new Map(pts.map((x) => [x.id, x.v])), [pts]);

  const data = useMemo(() => ({
    type: "data",
    points: pts.map((x) => (x.w ? { id: x.id, lat: x.lat, lng: x.lng, w: x.w } : { id: x.id, lat: x.lat, lng: x.lng, nm: x.nm })),
    vcolor: p.auction ? "rgba(16,44,87,0.94)" : "rgba(75,137,255,0.95)",
    complexes: (p.complexes || []).map((c) => {
      const pr = priceOf(c);
      return pr ? { id: c.id, lat: c.lat, lng: c.lng, color: colorOf(c.kind), villa: c.kind === "villa", sale: pr.sale, area: areaLabel(pr.a), label: pr.label, fresh: isNewDeal(pr.sale ? c.t0 : c.rent0), news: c.news || 0, vac: c.vac || 0, tc: c.trade_count || 0 } : null;
    }).filter(Boolean),
    news: (p.news || []).map((n) => ({ id: n.id, lat: n.lat, lng: n.lng })),
    agencies: (p.agencies || []).map((a) => ({ id: a.owner_id, lat: a.lat, lng: a.lng, name: a.name })),
    presales: (p.presales || []).map((x) => {
      const st = presaleStage(x);
      return { id: x.id, lat: x.lat, lng: x.lng, color: st.done ? PRESALE_DIM : PRESALE, done: st.done, stage: st.short,
        area: x.rep?.area ? areaLabel(x.rep.area) : x.house_type || "분양", label: x.rep?.price ? shortPrice(x.rep.price) : "분양" };
    }),
    regions: (p.regions || []).map((r) => ({ id: r.id, lat: r.lat, lng: r.lng, name: r.name, label: r.label, color: r.color, count: r.count ?? null })),
  }), [pts, p.complexes, p.news, p.agencies, p.auction, p.regions, p.presales]);

  useEffect(() => { if (ready) send(data); }, [data, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) send({ type: "bounds", list: p.bounds || [] }); }, [p.bounds, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // 지도에서 오는 알림 — 늘 최신 props 로 처리
  const live = useRef({ p, byId });
  useEffect(() => { live.current = { p, byId }; });
  const lastCenter = useRef<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const raw = (e.data as { __kakaoMap?: string } | null)?.__kakaoMap;
      if (typeof raw !== "string") return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let m: any;
      try { m = JSON.parse(raw); } catch { return; }
      const { p: q, byId: ids0 } = live.current;
      if (m.type === "ready") { readyRef.current = true; setReady(true); if (pending.current) { send(pending.current); pending.current = null; } }
      // 동네 이름은 늦게 올 수 있다 — 지금 지도 가운데가 아닌 옛 자리 이름이면 버린다 (처음 자리 이름이 옮긴 뒤에 와서 덮던 것, 2026-11-30)
      else if (m.type === "place") { const c = lastCenter.current; if (c && (Math.abs(c.lat - m.lat) > 1e-7 || Math.abs(c.lng - m.lng) > 1e-7)) return; q.onPlace?.({ sido: m.sido || "", gu: m.gu || "", dong: m.dong || "", bdong: m.bdong || m.dong || "", lat: m.lat, lng: m.lng }); }
      else if (m.type === "region") { lastCenter.current = { lat: m.lat, lng: m.lng }; q.onRegion({ latitude: m.lat, longitude: m.lng, latitudeDelta: m.latDelta, longitudeDelta: m.lngDelta }); }
      else if (m.type === "tap") {
        if (m.kind === "vgroup") {
          const ids: string[] = m.ids || [];
          const items = ids.map((id) => ids0.get(id)).filter(Boolean) as Vacancy[];
          if (items.length) q.onCluster({ key: ids[0], label: groupTitle(items), lat: 0, lng: 0, items });
        }
        else if (m.kind === "complex") { const c = (q.complexes || []).find((x) => x.id === m.id); if (c) q.onComplex?.(c); }
        else if (m.kind === "news") { const n = (q.news || []).find((x) => x.id === m.id); if (n) q.onNews?.(n); }
        else if (m.kind === "newsGroup") { const ids: string[] = m.ids || []; const l = (q.news || []).filter((x) => ids.includes(x.id)); if (l.length) q.onNewsGroup?.(l); }
        else if (m.kind === "region") { const r = (q.regions || []).find((x) => x.id === m.id); if (r) q.onRegionTap?.(r); }
        else if (m.kind === "presale") { const x = (q.presales || []).find((y) => y.id === m.id); if (x) q.onPresale?.(x); }
        else if (m.kind === "agency") { const a = (q.agencies || []).find((x) => x.owner_id === m.id); if (a) q.onAgency?.(a); }
      }
    };
    window.addEventListener("message", onMessage);
    // 홈페이지인데 부동산 카카오 키가 없으면 지도를 띄우지 않는다 (2026-12-02 사장님)
    if (site && !site.kakaoKey) return () => window.removeEventListener("message", onMessage);
    const r = initial.current;
    setSrc(`/m/network/map/frame?lat=${r.latitude}&lng=${r.longitude}&level=${levelOf(r.latitudeDelta)}${site?.kakaoKey ? `&k=${site.kakaoKey}` : ""}`);
    return () => window.removeEventListener("message", onMessage);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (site && !site.kakaoKey) return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, background: "#f1f3f5", color: "#64748b", fontSize: 14.5, fontWeight: 700, textAlign: "center", padding: 20 }}>
      지도를 준비하고 있습니다
      <span style={{ fontSize: 13, fontWeight: 600 }}>아래 [목록]으로 매물을 보실 수 있습니다</span>
    </div>
  );
  return (
    <iframe ref={frame} src={src || undefined} title="공실 지도"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block" }} />
  );
});
export default VacancyMap;
