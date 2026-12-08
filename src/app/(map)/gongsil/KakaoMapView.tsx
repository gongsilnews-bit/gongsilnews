import { mapStart, rememberMap } from "@/utils/mapMemory";
import React, { useEffect, useRef, useState } from "react";
import MapSearchBar from "@/components/MapSearchBar";
import { getJitteredCoords } from "./gongsilHelpers";
import AptPriceLayer from "./AptPriceLayer";
import NewsLayer from "./NewsLayer";
import PresaleLayer from "./PresaleLayer";
import AgencyLayer from "./AgencyLayer";

interface KakaoMapViewProps {
  /** 중개사 홈페이지 공실네트워크: 실거래가·분양·부동산·우리동네뉴스 층 없음 (2026-12-01) */
  siteMode?: boolean;
  /** 중개사 홈페이지: 지도 처음 자리 = 사무소 (공실뉴스 공실열람의 기억 위치는 쓰지도 바꾸지도 않는다) */
  siteStart?: { lat: number; lng: number } | null;
  activePills?: string[];
  onSwitchCategory?: (key: string) => void;
  kakaoMapRef: React.MutableRefObject<any>;
  mapLoaded: boolean;
  mapError: string | null;
  initialVacancies: any[];
  filteredVacancies: any[];
  activeCategory: string;
  /** 지도 켜기·끄기 단추(실거래가·우리동네뉴스·부동산)를 그려 넣을 자리 — 공실열람 2줄 오른쪽 (2026-11-17). 없으면 예전처럼 [내 위치] 옆 */
  toggleSlot?: HTMLElement | null;
  activeProperty: string | number | null;
  isAuctionMode: boolean;
  setIsAuctionMode: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveMode: React.Dispatch<React.SetStateAction<"공실" | "분양" | "경매">>;
  setActiveCategory: React.Dispatch<React.SetStateAction<string>>;
  setActivePills: React.Dispatch<React.SetStateAction<any[]>>;
  showDetail: boolean;
  setShowDetail: React.Dispatch<React.SetStateAction<boolean>>;
  selectedClusterIds: string[] | null;
  setSelectedClusterIds: React.Dispatch<React.SetStateAction<string[] | null>>;
  selectedRegion: any;
  setSelectedRegion: React.Dispatch<React.SetStateAction<any>>;
  zoomLevel: number;
  setZoomLevel: React.Dispatch<React.SetStateAction<number>>;
  mapCenterRegion: any;
  setMapCenterRegion: React.Dispatch<React.SetStateAction<any>>;
  setMapBounds: React.Dispatch<React.SetStateAction<any>>;
  handleLocationPermissionDenied: () => void;
  handleLocationUnavailable: () => void;
  activeFilterDropdown: string | null;
  dbVacancies: any[];
  onResetSearch?: () => void;
  /** [리스트검색] — 공실뉴스 공실네트워크만 (2026-12-06). 없으면 "준비중입니다." */
  onListSearch?: () => void;
}

export default function KakaoMapView({
  activePills = [],
  onSwitchCategory,
  kakaoMapRef,
  mapLoaded,
  mapError,
  initialVacancies,
  filteredVacancies,
  activeCategory,
  toggleSlot,
  siteMode = false,
  siteStart = null,
  activeProperty,
  isAuctionMode,
  setIsAuctionMode,
  setActiveMode,
  setActiveCategory,
  setActivePills,
  showDetail,
  setShowDetail,
  selectedClusterIds,
  setSelectedClusterIds,
  selectedRegion,
  setSelectedRegion,
  zoomLevel,
  setZoomLevel,
  mapCenterRegion,
  setMapCenterRegion,
  setMapBounds,
  handleLocationPermissionDenied,
  handleLocationUnavailable,
  activeFilterDropdown,
  dbVacancies,
  onResetSearch,
  onListSearch,
}: KakaoMapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null);

  // Refs for high-performance map marker layer management
  const filteredVacanciesRef = useRef<any[]>([]);
  const selectedClusterIdsRef = useRef<string[] | null>(null);
  const dbVacanciesRef = useRef<any[]>(initialVacancies);
  const lastZoomWasInRef = useRef<boolean>(false);
  // [아파트 시세]를 켰을 때 단지 시세 표시에 숫자로 붙은 아파트 공실 — 공실 표시는 따로 그리지 않는다 (2026-11-02 사장님)
  const [hiddenVacancyIds, setHiddenVacancyIds] = useState<Set<string>>(new Set());
  // 지도에서 공실 표시를 눌렀다 — 단지 창이 비켜 준다 (2026-11-03 사장님)
  const [mapPick, setMapPick] = useState<{ ids: string[]; n: number } | null>(null);
  const drawnVacanciesRef = useRef<any[]>([]);
  const [priceButtonSlot, setPriceButtonSlot] = useState<HTMLSpanElement | null>(null); // 검색 줄 [내 위치] 옆
  // 공실열람 2줄 오른쪽 자리를 주면 거기로 (2026-11-17), 아니면 [내 위치] 옆
  // 2026-11-21 사장님: 위쪽 줄 단추들을 없애고 지도 오른쪽 네모 [시세][뉴스][부동산]으로 (직방처럼 심플하게)
  const [rightSlot, setRightSlot] = useState<HTMLDivElement | null>(null);
  void toggleSlot; void priceButtonSlot;
  const layerButtonSlot = rightSlot;

  // Sync state to refs for standard non-stale callback references inside Kakao Map events
  useEffect(() => {
    filteredVacanciesRef.current = filteredVacancies;
  }, [filteredVacancies]);

  useEffect(() => {
    selectedClusterIdsRef.current = selectedClusterIds;
  }, [selectedClusterIds]);

  const onResetSearchRef = useRef(onResetSearch);
  useEffect(() => {
    onResetSearchRef.current = onResetSearch;
  }, [onResetSearch]);

  useEffect(() => {
    dbVacanciesRef.current = dbVacancies;
  }, [dbVacancies]);

  // 1. Initialize Kakao Map immediately without waiting for data
  useEffect(() => {
    if (!mapLoaded) return;
    const kakao = (window as any).kakao;
    if (!mapRef.current || kakaoMapRef.current) return;

    let initialLat = 37.498095;
    let initialLng = 127.027610;
    if (initialVacancies && initialVacancies.length > 0) {
      const firstValid = initialVacancies.find((v: any) => v.lat && v.lng);
      if (firstValid) {
        initialLat = firstValid.lat;
        initialLng = firstValid.lng;
      }
    }

    const restored = siteMode
      ? { lat: siteStart?.lat ?? initialLat, lng: siteStart?.lng ?? initialLng, level: 5 }
      : mapStart("pc-gongsil-position", { lat: initialLat, lng: initialLng, level: 6 });
    const initialLevel = Math.min(restored.level || 6, 10);
    kakaoMapRef.current = new kakao.maps.Map(mapRef.current, {
      center: new kakao.maps.LatLng(restored.lat, restored.lng),
      level: initialLevel,
      draggable: true,
    });

    const map = kakaoMapRef.current;
    setZoomLevel(map.getLevel());
    setMapBounds(map.getBounds()); // 🚀 최초 맵 로드 시 Bounds를 즉각 주입하여 첫 화면 freeze 해결!

    // 제한된 범위 지정 (1: 가장 확대된 상태 20m 축척 — 2026-11-02 사장님: 더 확대되게, 10: 최대 줌아웃 - 광역 10km 축척 수준)
    map.setMinLevel(1);
    map.setMaxLevel(10);

    // 🚀 PC 페이지를 태블릿/모바일에서 열 때 터치 드래그 및 핀치 줌 강제 활성화 (자식 target에 이벤트 위임 및 휠/클릭 시뮬레이션)
    if (mapRef.current && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
      const container = mapRef.current;
      let initialPinchDistance = 0;
      let startX = 0;
      let startY = 0;
      let hasMoved = false;
      let isPinching = false;

      const forwardTouch = (e: TouchEvent, mouseType: string) => {
        // 1. 손가락이 두 개인 경우 (핀치 줌 제스처) 처리
        if (e.touches.length === 2) {
          isPinching = true;
          const t1 = e.touches[0];
          const t2 = e.touches[1];

          if (mouseType === 'mousedown') { // touchstart 대응
            initialPinchDistance = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
          } else if (mouseType === 'mousemove') { // touchmove 대응
            const currentDistance = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
            const diff = currentDistance - initialPinchDistance;

            if (Math.abs(diff) > 15) {
              const deltaY = diff > 0 ? 120 : -120;
              const centerX = (t1.clientX + t2.clientX) / 2;
              const centerY = (t1.clientY + t2.clientY) / 2;

              const target = e.target || document.elementFromPoint(centerX, centerY);
              if (target) {
                const wheelEvent = new WheelEvent('wheel', {
                  bubbles: true,
                  cancelable: true,
                  view: window,
                  deltaY: deltaY,
                  clientX: centerX,
                  clientY: centerY,
                });
                target.dispatchEvent(wheelEvent);
              }
              initialPinchDistance = currentDistance;
            }
          }
          e.preventDefault();
          return;
        }

        // 2. 손가락이 한 개인 경우 (드래그 및 클릭 구분 처리)
        if (e.touches.length > 1) return;
        const touch = e.touches[0] || e.changedTouches[0];
        const target = e.target as HTMLElement;
        if (!target) return;

        if (mouseType === 'mousedown') {
          startX = touch.clientX;
          startY = touch.clientY;
          hasMoved = false;
          if (e.touches.length === 0) isPinching = false;
        } else if (mouseType === 'mousemove') {
          const dist = Math.hypot(touch.clientX - startX, touch.clientY - startY);
          if (dist > 8) {
            hasMoved = true;
          }
        }

        const mouseEvent = new MouseEvent(mouseType, {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: touch.clientX,
          clientY: touch.clientY,
          screenX: touch.screenX,
          screenY: touch.screenY,
        });

        target.dispatchEvent(mouseEvent);

        if (mouseType === 'mouseup') {
          if (!hasMoved && !isPinching) {
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: touch.clientX,
              clientY: touch.clientY,
              screenX: touch.screenX,
              screenY: touch.screenY,
            });
            target.dispatchEvent(clickEvent);
          }
          if (e.touches.length === 0) isPinching = false;
        }

        if (mouseType !== 'mouseup') e.preventDefault();
      };
      container.addEventListener('touchstart', (e) => forwardTouch(e, 'mousedown'), { passive: false });
      container.addEventListener('touchmove', (e) => forwardTouch(e, 'mousemove'), { passive: false });
      container.addEventListener('touchend', (e) => forwardTouch(e, 'mouseup'), { passive: false });
    }

    kakao.maps.event.addListener(map, "idle", () => {
      if (!siteMode) rememberMap("pc-gongsil-position", map);
      setMapBounds(map.getBounds());
      // Reverse Geocoder for the center
      const center = map.getCenter();
      const geocoder = new kakao.maps.services.Geocoder();
      geocoder.coord2RegionCode(center.getLng(), center.getLat(), (result: any, status: any) => {
        if (status === kakao.maps.services.Status.OK) {
          const bCode = result.find((res: any) => res.region_type === "B");
          if (bCode) {
            setMapCenterRegion({
              sido: bCode.region_1depth_name,
              gugun: bCode.region_2depth_name,
              dong: bCode.region_3depth_name,
            });
          }
        }
      });
    });

    kakao.maps.event.addListener(map, "dragstart", () => {
      // 지도를 움직이면 — 보고 있던 목록 종류(공실·뉴스·부동산)는 그대로, 고른 것만 풀고 새 지도 화면 것으로 (2026-11-04 사장님)
      window.dispatchEvent(new CustomEvent("gs-map-moved"));
      setSelectedClusterIds(null);
      setSelectedRegion(null);
      if (onResetSearchRef.current) {
        onResetSearchRef.current();
      }
    });

    kakao.maps.event.addListener(map, "zoom_start", () => {
      setSelectedClusterIds(null);
    });

    kakao.maps.event.addListener(map, "zoom_changed", () => {
      setSelectedClusterIds(null);
      setSelectedRegion(null); // 휠·+−로 움직여도 위 동네 고정은 풀고 지도 화면 공실로 (끌 때만 풀리던 것, 11-23)
      const currentLevel = map.getLevel();
      setZoomLevel(currentLevel);
    });
  }, [mapLoaded]);

  // ── 공실 묶음 (2026-12-09 사장님: 어플과 같이) ──
  //  예전: 카카오 MarkerClusterer — 반투명 색이라 겹치면 연하고 진하게 보였고, 확대·축소 때 통째로 다시 그려 뚝뚝 끊겼다
  //  지금: 어플 지도(kakaoMapHtml.ts gdraw)와 같은 방식 — 화면에서 64px 안이면 하나로 묶고,
  //   확대하면 큰 묶음 자리에서 작은 묶음들이 퍼져 나가고, 축소하면 작은 묶음들이 큰 묶음 자리로 모이며 사라진다. 색은 한 가지(불투명)
  type VPoint = { ids: string[]; lat: number; lng: number };
  type VGroup = { key: string; ids: string[]; pts: VPoint[]; n: number; lat: number; lng: number; o?: any; node?: HTMLDivElement };
  const vGroupsRef = useRef<VGroup[]>([]);
  const vAnchorRef = useRef<any>(null);
  const vColor = isAuctionMode ? "#1a4282" : "#4b89ff";

  const isGroupOn = (g: VGroup) =>
    g.ids.some((id) => selectedClusterIdsRef.current?.includes(id) || String(activeProperty) === id);

  const paintGroup = (g: VGroup) => {
    const d = g.node?.firstElementChild as HTMLElement | null;
    if (!d) return;
    const on = isGroupOn(g);
    d.style.background = on ? "#fff" : vColor;
    d.style.color = on ? vColor : "#fff";
    d.style.borderColor = on ? vColor : "#fff";
    g.o?.setZIndex(on ? 99 : 4);
  };

  const clearGroups = () => {
    vGroupsRef.current.forEach((g) => g.o?.setMap(null));
    vGroupsRef.current = [];
  };

  // 고른 것이 바뀌면 동그라미 색만 바꾼다
  useEffect(() => {
    vGroupsRef.current.forEach(paintGroup);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProperty, selectedClusterIds, isAuctionMode]);

  const drawGroups = (points: VPoint[]) => {
    const kakao = (window as any).kakao;
    const map = kakaoMapRef.current;
    if (!map || !kakao?.maps) return;
    if (typeof document !== "undefined" && !document.getElementById("gs-vg-style")) {
      const st = document.createElement("style");
      st.id = "gs-vg-style";
      st.textContent =
        ".gs-vg{position:relative;transition:transform .22s ease-out,opacity .22s;cursor:pointer}" +
        ".gs-vg>div{box-sizing:border-box;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;" +
        "font-weight:700;font-family:sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .15s}" +
        ".gs-vg:hover>div{transform:scale(1.12)}";
      document.head.appendChild(st);
    }
    if (!vAnchorRef.current) vAnchorRef.current = new kakao.maps.LatLng(37.5665, 126.978);
    const proj = map.getProjection();
    const a0 = proj.containerPointFromCoords(vAnchorRef.current);
    const px = (lat: number, lng: number) => {
      const p = proj.containerPointFromCoords(new kakao.maps.LatLng(lat, lng));
      return { x: p.x - a0.x, y: p.y - a0.y };
    };
    // 3단계 이하(아주 가까이)에서는 묶지 않는다 — 예전 minLevel 4 와 같게
    const VG = map.getLevel() <= 3 ? 0 : 64;

    // 묶기 — 고정점 기준 화면 좌표, 같은 순서로 (지도를 옮겨도 묶음이 바뀌지 않게)
    const sorted = points.slice().sort((a, b) => b.lat - a.lat || a.lng - b.lng);
    const raw: { pts: VPoint[]; x0: number; y0: number; la: number; ln: number }[] = [];
    const cell: Record<string, typeof raw> = {};
    sorted.forEach((pt) => {
      const p = px(pt.lat, pt.lng);
      let hit: (typeof raw)[number] | null = null;
      if (VG > 0) {
        const cx = Math.floor(p.x / VG), cy = Math.floor(p.y / VG);
        for (let dx = -1; dx <= 1 && !hit; dx++)
          for (let dy = -1; dy <= 1 && !hit; dy++) {
            const l = cell[`${cx + dx}:${cy + dy}`];
            if (!l) continue;
            for (const g of l) if (Math.abs(g.x0 - p.x) < VG && Math.abs(g.y0 - p.y) < VG) { hit = g; break; }
          }
        if (!hit) {
          const g = { pts: [pt], x0: p.x, y0: p.y, la: pt.lat, ln: pt.lng };
          raw.push(g);
          (cell[`${cx}:${cy}`] = cell[`${cx}:${cy}`] || []).push(g);
          return;
        }
        hit.pts.push(pt); hit.la += pt.lat; hit.ln += pt.lng;
        return;
      }
      raw.push({ pts: [pt], x0: p.x, y0: p.y, la: pt.lat, ln: pt.lng });
    });
    const next: VGroup[] = raw.map((g) => {
      const ids = g.pts.flatMap((p) => p.ids);
      const k = g.pts.length;
      return { key: ids.join(","), ids, pts: g.pts, n: ids.length, lat: g.la / k, lng: g.ln / k };
    });

    const old = vGroupsRef.current;
    const where: Record<string, number> = {};
    const sameKey: Record<string, number> = {};
    old.forEach((g, i) => { g.ids.forEach((id) => { where[id] = i; }); sameKey[g.key] = i; });
    const kept = new Set<number>();
    const ghost: Record<number, VGroup> = {};

    const play = (node: HTMLElement, t: string, o: string) => {
      node.style.transition = "none"; node.style.transform = t; node.style.opacity = o;
      requestAnimationFrame(() => requestAnimationFrame(() => { node.style.transition = ""; node.style.transform = ""; node.style.opacity = ""; }));
    };

    next.forEach((g) => {
      // 그대로인 묶음은 지우지 않고 둔다 (깜빡임 없음)
      const si = sameKey[g.key];
      if (si != null && old[si].o && Math.abs(old[si].lat - g.lat) < 1e-9 && Math.abs(old[si].lng - g.lng) < 1e-9) {
        g.o = old[si].o; g.node = old[si].node; kept.add(si);
        // 누를 때 쓰는 묶음 정보를 새 것으로
        (g.node as any).__g = g;
        paintGroup(g);
        return;
      }
      const s = g.n >= 1000 ? 62 : g.n >= 100 ? 56 : g.n >= 20 ? 50 : g.n >= 5 ? 46 : 40;
      const t = g.n.toLocaleString("ko-KR");
      const node = document.createElement("div");
      node.className = "gs-vg";
      node.innerHTML = `<div style="width:${s}px;height:${s}px;font-size:${t.length >= 5 ? 12 : t.length >= 4 ? 13 : 15}px">${t}</div>`;
      (node as any).__g = g;
      node.addEventListener("mousedown", (e) => e.stopPropagation());
      node.addEventListener("click", (e) => {
        e.stopPropagation();
        onGroupClick((node as any).__g as VGroup);
      });
      g.node = node;
      g.o = new kakao.maps.CustomOverlay({ map, position: new kakao.maps.LatLng(g.lat, g.lng), content: node, yAnchor: 0.5, xAnchor: 0.5, zIndex: 4, clickable: true });
      paintGroup(g);
      const pi = where[g.ids[0]];
      const pg = pi == null ? null : old[pi];
      if (pg && pg.n > g.n) {
        // 흩어짐 — 옛 묶음 자리에서 반쯤 떨어진 곳에서 출발
        const a = px(pg.lat, pg.lng), b = px(g.lat, g.lng);
        play(node, `translate(${(a.x - b.x) * 0.5}px,${(a.y - b.y) * 0.5}px)`, ".5");
      } else if (pg && pg.n < g.n) {
        // 모임 — 새 묶음은 살짝 커지며 나타나고, 옛 묶음들은 이리로 모이며 사라진다
        play(node, "scale(.85)", "0");
        g.ids.forEach((id) => { const j = where[id]; if (j != null && ghost[j] == null && old[j].n < g.n) ghost[j] = g; });
      } else if (!pg) {
        play(node, "scale(.85)", "0");
      }
    });

    old.forEach((pg, i) => {
      if (kept.has(i) || !pg.o) return;
      const to = ghost[i];
      if (!to || !pg.node) { pg.o.setMap(null); return; }
      const a = px(pg.lat, pg.lng), b = px(to.lat, to.lng);
      pg.node.style.transform = `translate(${(b.x - a.x) * 0.5}px,${(b.y - a.y) * 0.5}px)`;
      pg.node.style.opacity = "0";
      pg.node.style.pointerEvents = "none";
      setTimeout(() => pg.o.setMap(null), 240);
    });
    vGroupsRef.current = next;
  };

  const onGroupClick = (g: VGroup) => {
    window.dispatchEvent(new CustomEvent("gs-vacancy-pick")); // 왼쪽 목록이 뉴스·부동산을 보고 있어도 공실로 (11-04 사장님)
    const ids = g.ids;
    if (g.pts.length === 1) {
      // 한 자리 공실 — 뉴스 말풍선과 같은 공실 개요 말풍선 (VacancyBalloon)
      window.dispatchEvent(new CustomEvent("gs-vacancy-marker", { detail: { ids, lat: g.pts[0].lat, lng: g.pts[0].lng } }));
      // 같은 표시를 또 누르면 — 고른 것을 풀고 왼쪽 목록은 지도 화면 공실로 (11-04 사장님)
      const cur = selectedClusterIdsRef.current;
      if (cur && cur.length === ids.length && ids.every((id) => cur.includes(id))) { setSelectedClusterIds(null); return; }
    }
    // 묶음은 어플처럼 확대하지 않고 그 숫자만큼 목록으로
    setSelectedClusterIds(ids);
    setShowDetail(false);
    setMapPick((b) => ({ ids, n: (b?.n || 0) + 1 }));
  };

  // 공실 묶음 그리기 — 자료·확대 단계가 바뀔 때마다 다시 묶고, 옛 묶음과 견줘 흩어지고 모인다
  useEffect(() => {
    if (!kakaoMapRef.current) return;

    // 1. 마커는 클러스터 선택에 영향받지 않고 전체 화면/선택지역 범위를 기준으로 노출
    let targetVacancies = filteredVacancies;
    if (activeCategory !== "wish") {
      if (selectedRegion) {
        targetVacancies = targetVacancies.filter((v) => {
          if (selectedRegion.sido && selectedRegion.sido !== "시/도 선택" && selectedRegion.sido !== "-") {
            const vSido = v.sido || "";
            const matchSido =
              vSido.includes(selectedRegion.sido) ||
              selectedRegion.sido.includes(vSido) ||
              selectedRegion.sido.substring(0, 2) === vSido.substring(0, 2);
            if (!matchSido) return false;
          }
          if (selectedRegion.gugun && selectedRegion.gugun !== "-") {
            const vGugun = v.sigungu || "";
            const matchGugun = vGugun.includes(selectedRegion.gugun) || selectedRegion.gugun.includes(vGugun);
            if (!matchGugun) return false;
          }
          if (selectedRegion.dong && selectedRegion.dong !== "-") {
            const vDong = v.dong || "";
            const matchDong = vDong.includes(selectedRegion.dong) || selectedRegion.dong.includes(vDong);
            if (!matchDong) return false;
          }
          return true;
        });
      }
    }
    if (hiddenVacancyIds.size) targetVacancies = targetVacancies.filter((v) => !hiddenVacancyIds.has(String(v.id)));
    drawnVacanciesRef.current = targetVacancies;
    const currentLevel = kakaoMapRef.current?.getLevel() || 6;

    // 전국이 보일 만큼 멀면(11단계~) 숨김 — 2026-12-09 사장님 "멀면 없어지는데 그러면 안되지" 9 → 11
    if ((currentLevel >= 11 && activeCategory !== "wish") || targetVacancies.length === 0) {
      clearGroups();
      return;
    }

    const isZoomedIn = currentLevel <= 5;
    lastZoomWasInRef.current = isZoomedIn;

    // 같은 자리(좌표) 공실은 한 점으로
    const byCoord = new Map<string, VPoint>();
    targetVacancies.forEach((v) => {
      const c = getJitteredCoords(v, isZoomedIn);
      if (!c.lat || !c.lng) return;
      const key = `${c.lat.toFixed(6)}_${c.lng.toFixed(6)}`;
      const p = byCoord.get(key);
      if (p) p.ids.push(String(v.id));
      else byCoord.set(key, { ids: [String(v.id)], lat: c.lat, lng: c.lng });
    });
    drawGroups(Array.from(byCoord.values()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filteredVacancies,
    selectedRegion,
    activeCategory,
    mapLoaded,
    isAuctionMode,
    zoomLevel,
    hiddenVacancyIds,
  ]);

  // 색(공실·경공매)이 바뀌면 처음부터 다시
  useEffect(() => () => clearGroups(), [isAuctionMode]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ flex: 1, height: "100%", position: "relative", minWidth: 0, background: "#eee" }}>
      {/* 서울블럭지도 / 지도검색 Floating Header at Top Right */}
      <div
        style={{
          position: "absolute",
          top: 8,
          right: 16,
          zIndex: 10,
          display: "flex",
          alignItems: "baseline",
          gap: 10,
          background: "rgba(255,255,255,0.95)",
          padding: "8px 14px",
          borderRadius: 6,
          boxShadow: "0 2px 10px rgba(0,0,0,0.15)",
          border: "1px solid #e5e7eb",
        }}
      >
        <span
          onClick={() => { if (onListSearch) onListSearch(); else alert("준비중입니다."); }}
          style={{ fontSize: 13, fontWeight: 600, color: "#6b7280", cursor: "pointer", transition: "color 0.15s" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#2845B3")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#6b7280")}
        >
          {onListSearch ? "블럭지도검색" : "리스트검색"}{/* 2026-12-06 사장님: 공실뉴스는 "블럭지도검색" */}
        </span>
        <span style={{ color: "#d1d5db", fontSize: 14 }}>|</span>
        <h2 style={{ fontSize: 16, fontWeight: 800, color: "#2845B3", margin: 0 }}>지도검색</h2>
      </div>

      <MapSearchBar
        mapCenterRegion={mapCenterRegion}
        onSearchCoord={(lat: any, lng: any, zoomLevel: any) => {
          if (!kakaoMapRef.current) return;
          const kakao = (window as any).kakao;
          setSelectedRegion(null); // 검색으로 옮겨도 지도 화면 공실로 (11-23)
          setSelectedClusterIds(null);
          if (zoomLevel) kakaoMapRef.current.setLevel(zoomLevel);
          kakaoMapRef.current.panTo(new kakao.maps.LatLng(lat, lng));
          if (onResetSearchRef.current) {
            onResetSearchRef.current();
          }
        }}
        onRegionSelect={(sido: any, gugun: any, dong: any) => {
          setSelectedRegion({ sido, gugun, dong });
          if (onResetSearchRef.current) {
            onResetSearchRef.current();
          }
        }}
        themeColor="#1a73e8"
        isPushedDown={activeFilterDropdown !== null}
        // [아파트 실거래가] 자리 — 공실열람은 [내 위치] 앞, 공실홈페이지는 [내 위치] 뒤 (2026-12-06 사장님)
        beforeLocation={siteMode ? undefined : <span ref={setPriceButtonSlot} style={{ display: "inline-flex", gap: 6 }} />}
        afterLocation={siteMode ? <span ref={setPriceButtonSlot} style={{ display: "inline-flex", gap: 6, marginLeft: 6 }} /> : undefined}
      />

      <div ref={mapRef} data-gs-map="" style={{ width: "100%", height: "100%", background: "#e8eaed", touchAction: "none" }}>
        {mapError && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "#ffefef",
              color: "#d32f2f",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              zIndex: 10,
            }}
          >
            <span style={{ fontSize: 40 }}>⚠️</span>
            <span style={{ fontSize: 16, fontWeight: "bold" }}>지도 로드 오류</span>
            <span style={{ fontSize: 14 }}>{mapError}</span>
          </div>
        )}
      </div>

      {/* Right Map Controls: Zoom controls (+, -) */}
      <div
        style={{
          position: "absolute",
          right: 20,
          top: 72, // [리스트검색|지도검색] 바로 아래 — 화면캡처는 맨 아래로 내렸다 (2026-11-21)
          zIndex: 1000,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
        }}
      >
        {/* [시세 최근] · [뉴스] · [부동산] 네모 단추 자리 (2026-11-21 사장님) */}
        <div ref={setRightSlot} style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 4 }} />
        {/* Zoom In / Out Container */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#fff",
            borderRadius: 4,
            boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
            overflow: "hidden",
          }}
        >
          <button
            onClick={() => {
              if (kakaoMapRef.current) kakaoMapRef.current.setLevel(kakaoMapRef.current.getLevel() - 1);
            }}
            style={{
              width: 36,
              height: 36,
              border: "none",
              borderBottom: "1px solid #e0e0e0",
              background: "#fff",
              fontSize: 20,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#666",
            }}
          >
            ＋
          </button>
          <button
            onClick={() => {
              if (kakaoMapRef.current) {
                const cur = kakaoMapRef.current.getLevel();
                if (cur < 10) kakaoMapRef.current.setLevel(cur + 1);
              }
            }}
            style={{
              width: 36,
              height: 36,
              border: "none",
              background: "#fff",
              fontSize: 24,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              lineHeight: 1,
              color: "#666",
            }}
          >
            －
          </button>
        </div>

      </div>

      {/* 건물 실거래 견본(논현동)은 내렸다 (2026-11-04 사장님) */}
      {/* 빌라 실거래 견본(논현동)은 내렸다 — 실제 자료가 [빌라 실거래가] 단추로 같은 지도에 (2026-11-03 사장님) */}

      {/* [아파트 시세] 켜기·끄기 + 단지 시세 (2026-11-02) — 신축/분양 칸에서는 [시세] 대신 [청약] (2026-11-26 사장님) */}
      {/* 홈페이지 공실네트워크도 단지 시세는 보인다 — 단지 창에서 공실뉴스용 장치만 뺀다 (2026-12-01 사장님) */}
      {(isAuctionMode || activeCategory !== "sale") && <AptPriceLayer
        siteMode={siteMode}
        buttonSlot={layerButtonSlot}
        pcSlot={priceButtonSlot}
        // [아파트]·[오피스텔]·[빌라/주택] 칸은 그 종류 시세만 (2026-11-21 사장님) — [전체]는 [시세]를 눌러 고른다
        onlyKind={isAuctionMode ? undefined : activeCategory === "villa" ? "villa" : activeCategory === "apart" && activePills.length > 0 ? (activePills.every((p) => p.includes("오피스텔")) ? "offi" : activePills.some((p) => p.includes("오피스텔")) ? undefined : "apt") : undefined}
        autoShow={!isAuctionMode && (activeCategory === "all" || activeCategory === "apart")}
        villaTab={!isAuctionMode && activeCategory === "villa"}
        kakaoMapRef={kakaoMapRef}
        mapLoaded={mapLoaded}
        vacancies={isAuctionMode ? [] : filteredVacancies}
        // 2차 카테고리(아파트·오피스텔)에 맞춰 시세도 거른다 — 아무것도 안 골랐거나 다른 카테고리면 둘 다 (2026-11-02 사장님)
        // 2026-11-17: 신축 칸 알약은 "분양:아파트"처럼 앞말이 붙고, 분양권 알약도 아파트·오피스텔 시세가 맞다
        kinds={{
          apt: !["apart", "sale", "auction", "one"].includes(activeCategory) || (activeCategory === "one" ? !activePills.includes("오피스텔만 보기") : activePills.length === 0 || activePills.some((p) => ["아파트", "분양:아파트", "분양권·재건축"].includes(p))),
          offi: !["apart", "sale", "auction"].includes(activeCategory) || activePills.length === 0 || activePills.some((p) => ["오피스텔", "분양:오피스텔", "오피스텔분양권"].includes(p)),
        }}
        // 공실 보기는 공실 탭으로, 경매 보기는 경매/공매 탭으로 바꾸고 그 단지 물건만 (2026-11-02)
        onShowVacancies={(ids) => { window.dispatchEvent(new CustomEvent("gs-vacancy-list")); if (isAuctionMode) onSwitchCategory?.("all"); setSelectedClusterIds(ids); setShowDetail(false); }}
        onShowAuctions={(ids) => { if (!isAuctionMode) onSwitchCategory?.("auction"); setSelectedClusterIds(ids); setShowDetail(false); }}
        mapPick={mapPick}
        onHideVacancies={(ids) => setHiddenVacancyIds((before) => (before.size === ids.size && [...ids].every((id) => before.has(id)) ? before : ids))}
      />}
      {/* [분양] — 신축/분양/재건축 칸에서 청약홈 분양 단지 (보라, 2026-11-26 사장님) · 오른쪽 [청약] 네모로 진행·마감 고르기 */}
      {<PresaleLayer kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} enabled={!isAuctionMode && activeCategory === "sale"} buttonSlot={layerButtonSlot} pcButton />}
      {/* [우리동네뉴스] 켜기·끄기 — 실거래가 단추 옆, 모든 기사를 지도 위 자리 그대로 (2026-11-04 사장님) */}
      {/* [부동산] 켜기·끄기 — 회원 부동산 집 모양 · 누르면 왼쪽 목록에 그 사무소 (2026-11-04 사장님) */}
      {/* 2026-12-09 사장님: "지도위에 부동산 보이는 거 당분간 숨기자" — 다시 켤 때 false 를 지운다 */}
      {false && !siteMode && <AgencyLayer kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} buttonSlot={layerButtonSlot} />}
      {/* [우리동네뉴스] — [부동산] 아래 (2026-11-21 사장님: 우리동네뉴스도 있어야지) */}
      {!siteMode && <NewsLayer kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} buttonSlot={layerButtonSlot} category={isAuctionMode ? "auction" : activeCategory} />}
    </div>
  );
}
