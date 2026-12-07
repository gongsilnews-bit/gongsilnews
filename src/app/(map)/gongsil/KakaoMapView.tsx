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
  const markersRef = useRef<any[]>([]);
  const clustererRef = useRef<any>(null);
  const markerIdMapRef = useRef<Map<any, string>>(new Map());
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

  // 숫자 크기(매물 밀집도)에 따라 마커의 버블 크기와 폰트 크기를 다이내믹하게 결정하는 헬퍼 함수
  const getMarkerDimensions = (count: number) => {
    if (count === 1) {
      return { size: 38, radius: 17, fontSize: 13 };
    } else if (count < 10) {
      return { size: 44, radius: 20, fontSize: 14 };
    } else if (count < 100) {
      return { size: 50, radius: 23, fontSize: 15 };
    } else {
      return { size: 58, radius: 27, fontSize: 17 };
    }
  };

  // 가격 및 원형 마커 SVG를 줌 레벨과 밀집도에 따라 동적 생성하는 헬퍼 함수
  const getMarkerSvg = (
    prop: any,
    group: any[],
    isSelected: boolean,
    isZoomedIn: boolean,
    isHover: boolean = false
  ) => {
    const overlappingCount = group.length;
    const color = isAuctionMode ? "%231a4282" : "%234b89ff";
    const textVal = overlappingCount.toString();
    const { size, radius, fontSize } = getMarkerDimensions(overlappingCount);

    const svgSize = isHover ? size + 6 : size;
    const center = svgSize / 2;
    const finalRadius = isHover ? radius + 3 : radius;
    const finalFontSize = isHover ? fontSize + 1 : fontSize;

    if (isHover) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}"><circle cx="${center}" cy="${center}" r="${finalRadius}" fill="${color}" stroke="white" stroke-width="2"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="white" font-size="${finalFontSize}" font-weight="bold" font-family="sans-serif">${textVal}</text></svg>`;
    } else {
      if (isSelected) {
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}"><circle cx="${center}" cy="${center}" r="${finalRadius}" fill="white" stroke="${color}" stroke-width="2"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="${color}" font-size="${finalFontSize}" font-weight="bold" font-family="sans-serif">${textVal}</text></svg>`;
      } else {
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}"><circle cx="${center}" cy="${center}" r="${finalRadius}" fill="${color}" stroke="white" stroke-width="2"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="white" font-size="${finalFontSize}" font-weight="bold" font-family="sans-serif">${textVal}</text></svg>`;
      }
    }
  };

  // Reactive Update of selection markers state for smooth transitions
  useEffect(() => {
    if (markersRef.current && (window as any).kakao?.maps && kakaoMapRef.current) {
      const map = kakaoMapRef.current;
      const isZoomedIn = map.getLevel() <= 5;

      markersRef.current.forEach((marker: any) => {
        const idStr = markerIdMapRef.current.get(marker);
        const prop = filteredVacanciesRef.current.find((v: any) => String(v.id) === idStr);
        if (!prop) return;

        const coordsProp = getJitteredCoords(prop, isZoomedIn);
        const group = filteredVacanciesRef.current.filter((v: any) => {
          const coordsV = getJitteredCoords(v, isZoomedIn);
          return Math.abs(coordsV.lat - coordsProp.lat) < 0.000001 && Math.abs(coordsV.lng - coordsProp.lng) < 0.000001;
        });
        const isSelected = group.some(
          (v) => selectedClusterIds?.includes(String(v.id)) || String(activeProperty) === String(v.id)
        );

        const { size } = getMarkerDimensions(group.length);
        const width = size;
        const height = size;

        const normalSvg = getMarkerSvg(prop, group, isSelected, isZoomedIn, false);
        const activeSvg = getMarkerSvg(prop, group, true, isZoomedIn, false);

        marker.setImage(
          new (window as any).kakao.maps.MarkerImage(
            `data:image/svg+xml,${isSelected ? activeSvg : normalSvg}`,
            new (window as any).kakao.maps.Size(width, height),
            { offset: new (window as any).kakao.maps.Point(width / 2, height / 2) }
          )
        );
        marker.setZIndex(isSelected ? 99 : 0);
      });
    }
  }, [activeProperty, selectedClusterIds]);

  // Main effect to cluster and render vacancies markers
  useEffect(() => {
    if (!kakaoMapRef.current) return;

    // 기존 마커 및 클러스터러를 항상 제거하여 완벽하게 초기화 (메모리 누수 및 중복 렌더링 방지)
    if (clustererRef.current) {
      clustererRef.current.clear();
      clustererRef.current = null;
    }
    if (markersRef.current && markersRef.current.length > 0) {
      markersRef.current.forEach((m: any) => {
        if (m && typeof m.setMap === "function") {
          m.setMap(null);
        }
      });
    }
    markersRef.current = [];
    markerIdMapRef.current.clear();

    // 1. 성능 최적화: 마커는 클러스터 선택에 영향받지 않고 전체 화면/선택지역 범위를 기준으로 노출하여 다른 마커 소멸 방지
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

    // [대표님 지침] 지도가 멀리 줌아웃된 상태(레벨 >= 9)에서는 직방처럼 지도 위에 아무런 매물/클러스터 마커도 노출하지 않고 메모리/성능을 극대화합니다.
    if (currentLevel >= 9 && activeCategory !== "wish") {
      if (clustererRef.current) {
        clustererRef.current.clear();
      }
      return;
    }

    // 2. 멀리 줌아웃된 상태에서 레벨별 그리드 최적화 (성능 60fps 극대화)
    let dynamicGridSize = 60;

    if (currentLevel >= 8) {
      dynamicGridSize = 100; // 매우 강력한 클러스터링으로 싱글 마커 생성 억제
    } else if (currentLevel === 7) {
      dynamicGridSize = 80; // 중간 수준 클러스터링
    } else if (currentLevel <= 5) {
      dynamicGridSize = 40; // 상세 동네 단위: 정밀 클러스터링
    }

    if (targetVacancies.length === 0) return;

    const kakao = (window as any).kakao;
    const map = kakaoMapRef.current;

    // 묶음(clusterer)이 없는 지도로 불렸으면 멈추지 말고 낱개로 그린다 (2026-11-23 "MarkerClusterer is not a constructor")
    const noCluster = typeof kakao.maps.MarkerClusterer !== "function";
    const ev = noCluster ? () => {} : kakao.maps.event.addListener;
    clustererRef.current = noCluster ? {
      list: [] as any[],
      addMarkers(ms: any[]) { ms.forEach((m) => { m.setMap(map); this.list.push(m); }); },
      clear() { this.list.forEach((m: any) => m.setMap(null)); this.list = []; },
    } : new kakao.maps.MarkerClusterer({
      map: map,
      averageCenter: true,
      minLevel: 4,
      gridSize: dynamicGridSize,
      disableClickZoom: true,
      calculator: [10, 30, 50],
      texts: (count: number) => count.toString(),
      styles: isAuctionMode
        ? [
            {
              width: "38px",
              height: "38px",
              background: "rgba(26, 66, 130, 0.85)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "38px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "13px",
              border: "2px solid #ffffff",
              boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
            {
              width: "46px",
              height: "46px",
              background: "rgba(26, 66, 130, 0.85)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "46px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "14px",
              border: "2px solid #ffffff",
              boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
            {
              width: "54px",
              height: "54px",
              background: "rgba(26, 66, 130, 0.85)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "54px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "15px",
              border: "2px solid #ffffff",
              boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
            {
              width: "62px",
              height: "62px",
              background: "rgba(26, 66, 130, 0.85)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "62px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "16px",
              border: "2px solid #ffffff",
              boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
          ]
        : [
            {
              width: "38px",
              height: "38px",
              background: "rgba(75, 137, 255, 0.75)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "38px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "13px",
              border: "2px solid #ffffff",
              boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
            {
              width: "46px",
              height: "46px",
              background: "rgba(75, 137, 255, 0.75)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "46px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "14px",
              border: "2px solid #ffffff",
              boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
            {
              width: "54px",
              height: "54px",
              background: "rgba(75, 137, 255, 0.75)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "54px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "15px",
              border: "2px solid #ffffff",
              boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
            {
              width: "62px",
              height: "62px",
              background: "rgba(75, 137, 255, 0.75)",
              color: "#fff",
              textAlign: "center",
              lineHeight: "62px",
              borderRadius: "50%",
              fontWeight: "900",
              fontSize: "16px",
              border: "2px solid #ffffff",
              boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
              boxSizing: "border-box",
            },
          ],
    });

    // Add cluster events only once
    ev(clustererRef.current, "clusterover", (cluster: any) => {
      const overlay = cluster.getClusterMarker().getContent();
      if (overlay && overlay.style) {
        overlay.style.transform = "scale(1.15)";
        overlay.style.transition = "transform 0.2s";
        overlay.style.zIndex = "100";
      }
    });

    ev(clustererRef.current, "clusterout", (cluster: any) => {
      const overlay = cluster.getClusterMarker().getContent();
      if (overlay && overlay.style) {
        overlay.style.transform = "scale(1)";
        overlay.style.zIndex = "0";
      }
    });

    ev(clustererRef.current, "clusterclick", (cluster: any) => {
      window.dispatchEvent(new CustomEvent("gs-vacancy-pick")); // 묶음 동그라미도 낱개 표시처럼 — 사무소·뉴스 화면을 닫고 공실 목록으로 (11-23)
      const markers = cluster.getMarkers();
      const ids = markers.flatMap((m: any) => {
        const pos = m.getPosition();
        const isZoom = kakaoMapRef.current ? kakaoMapRef.current.getLevel() <= 5 : true;
        return drawnVacanciesRef.current
          .filter((v: any) => {
            const coords = getJitteredCoords(v, isZoom);
            return Math.abs(coords.lat - pos.getLat()) < 0.00001 && Math.abs(coords.lng - pos.getLng()) < 0.00001;
          })
          .map((v: any) => String(v.id));
      });
      setSelectedClusterIds(Array.from(new Set(ids)));
      setShowDetail(false);
      setMapPick((b) => ({ ids: Array.from(new Set(ids)) as string[], n: (b?.n || 0) + 1 }));
    });

    ev(clustererRef.current, "clustered", (clusters: any[]) => {
      clusters.forEach((cluster) => {
        const markers = cluster.getMarkers();
        // Sum the counts of all coordinate groups inside this cluster
        let totalCount = 0;
        markers.forEach((m: any) => {
          const pos = m.getPosition();
          // Find the number of properties at this marker's coordinate
          const isZoom = kakaoMapRef.current ? kakaoMapRef.current.getLevel() <= 5 : true;
          const count = drawnVacanciesRef.current.filter((v: any) => {
            const coords = getJitteredCoords(v, isZoom);
            return Math.abs(coords.lat - pos.getLat()) < 0.00001 && Math.abs(coords.lng - pos.getLng()) < 0.00001;
          }).length;
          totalCount += count;
        });

        const overlay = cluster.getClusterMarker().getContent();
        if (overlay) {
          overlay.innerText = totalCount.toString();

          // Dynamically adjust cluster marker size proportional to the total property count
          let size = "38px";
          let lh = "38px";
          let fs = "13px";
          if (totalCount >= 100) {
            size = "62px";
            lh = "62px";
            fs = "16px";
          } else if (totalCount >= 30) {
            size = "54px";
            lh = "54px";
            fs = "15px";
          } else if (totalCount >= 10) {
            size = "46px";
            lh = "46px";
            fs = "14px";
          }
          overlay.style.width = size;
          overlay.style.height = size;
          overlay.style.lineHeight = lh;
          overlay.style.fontSize = fs;
          overlay.style.boxSizing = "border-box";
        }

        // Apply selected cluster styles if match
        if (selectedClusterIdsRef.current && selectedClusterIdsRef.current.length > 0) {
          const ids = markers.flatMap((m: any) => {
            const pos = m.getPosition();
            const isZoom = kakaoMapRef.current ? kakaoMapRef.current.getLevel() <= 5 : true;
            return drawnVacanciesRef.current
              .filter((v: any) => {
                const coords = getJitteredCoords(v, isZoom);
                return Math.abs(coords.lat - pos.getLat()) < 0.00001 && Math.abs(coords.lng - pos.getLng()) < 0.00001;
              })
              .map((v: any) => String(v.id));
          });
          const isMatch = ids.some((id: any) => id && selectedClusterIdsRef.current?.includes(id));
          if (isMatch && overlay && overlay.style) {
            overlay.style.background = "#ffffff";
            overlay.style.color = isAuctionMode ? "#1a4282" : "#4b89ff";
            overlay.style.border = isAuctionMode ? "2px solid #1a4282" : "2px solid #4b89ff";
            overlay.style.zIndex = "999";
          }
        }
      });
    });

    const isZoomedIn = currentLevel <= 5;
    lastZoomWasInRef.current = isZoomedIn;

    // 1. Group vacancies by unique coordinate (with dynamic snap-to-landmark for private listings)
    const coordinateGroups = new Map<string, any[]>();
    targetVacancies.forEach((v) => {
      const coords = getJitteredCoords(v, isZoomedIn);
      if (coords.lat && coords.lng) {
        const key = `${coords.lat.toFixed(6)}_${coords.lng.toFixed(6)}`;
        if (!coordinateGroups.has(key)) {
          coordinateGroups.set(key, []);
        }
        coordinateGroups.get(key)!.push({ ...v, lat: coords.lat, lng: coords.lng });
      }
    });

    const newMarkers: any[] = [];

    coordinateGroups.forEach((group, coordKey) => {
      if (group.length === 0) return;

      // Select the active/selected property as representative if present, otherwise the first one
      const activeInGroup = group.find((v) => String(v.id) === String(activeProperty));
      const selectedInGroup = group.find((v) => selectedClusterIdsRef.current?.includes(String(v.id)));
      const prop = activeInGroup || selectedInGroup || group[0];

      const position = new kakao.maps.LatLng(prop.lat, prop.lng);
      const strId = String(prop.id);

      // Group selection check: if ANY property in the group is active or selected, draw in active state
      const isSelected = group.some(
        (v) => selectedClusterIdsRef.current?.includes(String(v.id)) || String(activeProperty) === String(v.id)
      );

      const { size } = getMarkerDimensions(group.length);
      const width = size;
      const height = size;

      const normalSvg = getMarkerSvg(prop, group, isSelected, isZoomedIn, false);
      const activeSvg = getMarkerSvg(prop, group, true, isZoomedIn, false);
      const hoverSvg = getMarkerSvg(prop, group, isSelected, isZoomedIn, true);

      const markerImage = new kakao.maps.MarkerImage(
        `data:image/svg+xml,${isSelected ? activeSvg : normalSvg}`,
        new kakao.maps.Size(width, height),
        { offset: new kakao.maps.Point(width / 2, height / 2) }
      );

      const hoverImage = new kakao.maps.MarkerImage(
        `data:image/svg+xml,${hoverSvg}`,
        new kakao.maps.Size(width + 6, height + 6),
        { offset: new kakao.maps.Point((width + 6) / 2, (height + 6) / 2) }
      );

      const marker = new kakao.maps.Marker({ position, image: markerImage, title: strId });
      markerIdMapRef.current.set(marker, strId);

      kakao.maps.event.addListener(marker, "mouseover", () => {
        marker.setImage(hoverImage);
        marker.setZIndex(100);
      });
      kakao.maps.event.addListener(marker, "mouseout", () => {
        const currentSelected = group.some(
          (v) => selectedClusterIdsRef.current?.includes(String(v.id)) || String(activeProperty) === String(v.id)
        );
        const updatedSvg = currentSelected ? activeSvg : normalSvg;
        const currentWidth = size;
        const currentHeight = size;
        marker.setImage(
          new kakao.maps.MarkerImage(
            `data:image/svg+xml,${updatedSvg}`,
            new kakao.maps.Size(currentWidth, currentHeight),
            { offset: new kakao.maps.Point(currentWidth / 2, currentHeight / 2) }
          )
        );
        marker.setZIndex(currentSelected ? 99 : 0);
      });

      kakao.maps.event.addListener(marker, "click", () => {
        window.dispatchEvent(new CustomEvent("gs-vacancy-pick")); // 왼쪽 목록이 뉴스·부동산을 보고 있어도 공실로 (11-04 사장님)
        // 뉴스 말풍선과 같은 공실 개요 말풍선 (VacancyBalloon)
        window.dispatchEvent(new CustomEvent("gs-vacancy-marker", { detail: { ids: group.map((v) => String(v.id)), lat: position.getLat(), lng: position.getLng() } }));
        // 같은 표시를 또 누르면 — 고른 것을 풀고 왼쪽 목록은 지도 화면 공실로 (11-04 사장님)
        const ids = group.map((v) => String(v.id));
        const cur = selectedClusterIdsRef.current;
        if (cur && cur.length === ids.length && ids.every((id) => cur.includes(id))) { setSelectedClusterIds(null); return; }
        setSelectedClusterIds(group.map((v) => String(v.id)));
        setShowDetail(false);
        setMapPick((b) => ({ ids: group.map((v) => String(v.id)), n: (b?.n || 0) + 1 }));
      });

      newMarkers.push(marker);
      markersRef.current.push(marker);
    });

    if (clustererRef.current && newMarkers.length > 0) {
      clustererRef.current.addMarkers(newMarkers);
    }
  }, [
    filteredVacancies,
    selectedRegion,
    activeCategory,
    activeProperty,
    mapLoaded,
    isAuctionMode,
    zoomLevel,
    hiddenVacancyIds,
  ]);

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
      {!siteMode && <AgencyLayer kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} buttonSlot={layerButtonSlot} />}
      {/* [우리동네뉴스] — [부동산] 아래 (2026-11-21 사장님: 우리동네뉴스도 있어야지) */}
      {!siteMode && <NewsLayer kakaoMapRef={kakaoMapRef} mapLoaded={mapLoaded} buttonSlot={layerButtonSlot} category={isAuctionMode ? "auction" : activeCategory} />}
    </div>
  );
}
