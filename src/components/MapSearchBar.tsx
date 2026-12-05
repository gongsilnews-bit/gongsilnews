"use client";

import React, { useState, useEffect, useRef } from "react";
import { searchMapPlaces, announceMapPin, levelFor, type MapSearchItem } from "@/utils/mapAddressSearch";

interface MapSearchBarProps {
  onSearchCoord: (lat: number, lng: number, zoomLevel?: number) => void;
  onRegionSelect?: (sido: string, gugun: string, dong: string) => void;
  mapCenterRegion?: { sido: string; gugun: string; dong: string } | null;
  themeColor?: string;
  isPushedDown?: boolean;
  children?: React.ReactNode;
  beforeLocation?: React.ReactNode; // [내 위치] 바로 앞 (공실열람 [☑ 아파트 실거래가], 2026-12-06 사장님)
  afterLocation?: React.ReactNode; // [내 위치] 바로 옆 (공실열람 [아파트 시세][오피스텔 시세], 2026-11-02)
}

export default function MapSearchBar({ onSearchCoord, onRegionSelect, mapCenterRegion, themeColor = "#ff8e15", isPushedDown = false, children, beforeLocation, afterLocation }: MapSearchBarProps) {
  const [activePanel, setActivePanel] = useState<"region" | "search" | null>(null);
  const [activeTab, setActiveTab] = useState<"sido" | "gugun" | "dong">("sido");

  const [sidoList, setSidoList] = useState<any[]>([]);
  const [gugunList, setGugunList] = useState<any[]>([]);
  const [dongList, setDongList] = useState<any[]>([]);

  const [selectedSido, setSelectedSido] = useState<string>("시/도 선택");
  const [selectedGugun, setSelectedGugun] = useState<string>("-");
  const [selectedDong, setSelectedDong] = useState<string>("-");

  const [currentSidoCode, setCurrentSidoCode] = useState<string>("");
  const [currentGugunCode, setCurrentGugunCode] = useState<string>("");

  const [keyword, setKeyword] = useState("");
  const [searchResults, setSearchResults] = useState<MapSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const regionRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const regionMoveRequestRef = useRef(0);

  // Close panels on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (activePanel === "region" && regionRef.current && !regionRef.current.contains(e.target as Node)) {
        // Only close if click is not on the floating filter trigger buttons
        if (!(e.target as Element).closest("#wishFloatingFilter")) {
          setActivePanel(null);
        }
      }
      if (activePanel === "search" && searchRef.current && !searchRef.current.contains(e.target as Node)) {
        if (!(e.target as Element).closest("#wishFloatingFilter")) {
          setActivePanel(null);
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [activePanel]);

  // Load Sido on mount
  useEffect(() => {
    loadRegSido();
  }, []);

  // Update labels if map moves and we receive new center region, 
  // but only if the user is not actively trying to pick a region from the panel.
  useEffect(() => {
    if (mapCenterRegion && activePanel !== "region") {
      setSelectedSido(mapCenterRegion.sido || "시/도 선택");
      setSelectedGugun(mapCenterRegion.gugun || "-");
      setSelectedDong(mapCenterRegion.dong || "-");
    }
  }, [mapCenterRegion, activePanel]);

  const loadRegSido = async () => {
    try {
      const res = await fetch('/api/regcodes?regcode_pattern=*00000000');
      const data = await res.json();
      setSidoList(data.regcodes || []);
    } catch (e) {
      console.error(e);
    }
  };

  const loadRegGugun = async (sidoCode: string) => {
    setGugunList([]);
    const prefix = sidoCode.substring(0, 2);
    try {
      const res = await fetch(`/api/regcodes?regcode_pattern=${prefix}*00000&is_ignore_zero=true`);
      const data = await res.json();
      const sorted = (data.regcodes || []).sort((a: any, b: any) => a.name.localeCompare(b.name));
      const formatted = sorted.map((c: any) => {
        const nameParts = c.name.split(' ');
        return { code: c.code, name: nameParts.slice(1).join(' ') };
      });
      setGugunList(formatted);
    } catch (e) {
      console.error(e);
    }
  };

  const loadRegDong = async (gugunCode: string) => {
    setDongList([]);
    const prefix = gugunCode.substring(0, 5);
    try {
      const res = await fetch(`/api/regcodes?regcode_pattern=${prefix}*&is_ignore_zero=true`);
      const data = await res.json();
      const sorted = (data.regcodes || []).sort((a: any, b: any) => a.name.localeCompare(b.name));
      const formatted = sorted
        .filter((c: any) => c.code !== gugunCode)
        .map((c: any) => {
          const parts = c.name.split(' ');
          return { code: c.code, name: parts[parts.length - 1] };
        });
      setDongList(formatted);
    } catch (e) {
      console.error(e);
    }
  };

  const moveToMapSearchByKeyword = (searchKeyword: string, zlevel: number) => {
    const kakao = (window as any).kakao;
    if (!kakao || !kakao.maps || !kakao.maps.services) return;
    const requestId = ++regionMoveRequestRef.current;
    const moveToResult = (result: any) => {
      if (requestId !== regionMoveRequestRef.current) return;
      onSearchCoord(parseFloat(result.y), parseFloat(result.x), zlevel);
    };

    // 행정구역은 장소검색보다 주소검색을 우선하되, REGION 타입만 사용해 인접 지역 오선택 방지
    const geocoder = new kakao.maps.services.Geocoder();
    geocoder.addressSearch(searchKeyword, (data: any[], status: any) => {
      const regionResult = (status === kakao.maps.services.Status.OK && data.length > 0)
        ? data.find((d: any) => d.address_type === "REGION") || null
        : null;
      if (regionResult) {
        moveToResult(regionResult);
        return;
      }

      // REGION 결과 없는 일반 장소명은 장소검색으로 보완
      const ps = new kakao.maps.services.Places();
      ps.keywordSearch(searchKeyword, (placeData: any[], placeStatus: any) => {
        if (placeStatus === kakao.maps.services.Status.OK && placeData.length > 0) {
          moveToResult(placeData[0]);
        }
      });
    });
  };

  const onRegSelectSido = (code: string, name: string) => {
    setCurrentSidoCode(code);
    setSelectedSido(name);
    setSelectedGugun("-");
    setSelectedDong("-");
    loadRegGugun(code);
    setActiveTab("gugun");
    moveToMapSearchByKeyword(name, 8);
    onRegionSelect?.(name, "", "");
  };

  const onRegSelectGugun = (code: string, name: string) => {
    setCurrentGugunCode(code);
    setSelectedGugun(name);
    setSelectedDong("-");
    loadRegDong(code);
    setActiveTab("dong");
    moveToMapSearchByKeyword(`${selectedSido} ${name}`, 6);
    onRegionSelect?.(selectedSido, name, "");
  };

  const onRegSelectDong = (name: string) => {
    setSelectedDong(name);
    moveToMapSearchByKeyword(`${selectedSido} ${selectedGugun} ${name}`, 4);
    setActivePanel(null); // Close panel after final selection
    onRegionSelect?.(selectedSido, selectedGugun, name);
  };

  // 주소(지번·도로명)를 먼저, 장소는 그 아래 — 고르면 가까이(주소 level 2) 가서 핀 (2026-11-05 사장님)
  const goTo = (it: MapSearchItem) => {
    onSearchCoord(it.lat, it.lng, levelFor(it));
    announceMapPin(it);
  };

  const executeMapKeywordSearch = () => {
    if (!keyword.trim()) return;
    setIsSearching(true);
    searchMapPlaces(keyword).then((list) => {
      setIsSearching(false);
      setSearchResults(list);
      if (list.length) goTo(list[0]); // 검색 즉시 첫 번째(주소가 있으면 주소)로
    });
  };

  const onSelectSearchResult = (item: MapSearchItem) => {
    goTo(item);
    setActivePanel(null);
  };

  const moveToCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("현재 위치 기능을 사용할 수 없습니다.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        onSearchCoord(position.coords.latitude, position.coords.longitude, 5);
        setActivePanel(null);
      },
      () => alert("현재 위치를 확인할 수 없습니다. 브라우저의 위치 권한을 허용해주세요."),
      { enableHighAccuracy: true }
    );
  };

  const [position, setPosition] = useState({ x: 20, y: 15 });
  const [hasBeenDragged, setHasBeenDragged] = useState(false);
  const isDragging = useRef(false);
  const dragStartOffset = useRef({ x: 0, y: 0 });
  const [isDragActive, setIsDragActive] = useState(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('.wish-select') || (e.target as Element).closest('.region-close-btn')) return;
    
    const el = e.currentTarget.parentElement;
    if (el && !hasBeenDragged) {
      const rect = el.getBoundingClientRect();
      const parentRect = el.parentElement?.getBoundingClientRect();
      const currentX = parentRect ? (rect.left - parentRect.left) : rect.left;
      const currentY = parentRect ? (rect.top - parentRect.top) : rect.top;
      setPosition({ x: currentX, y: currentY });
      setHasBeenDragged(true);
      
      isDragging.current = true;
      setIsDragActive(true);
      dragStartOffset.current = {
        x: e.clientX - currentX,
        y: e.clientY - currentY
      };
    } else {
      isDragging.current = true;
      setIsDragActive(true);
      dragStartOffset.current = {
        x: e.clientX - position.x,
        y: e.clientY - position.y
      };
    }
    document.body.style.userSelect = 'none';
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      setPosition({
        x: e.clientX - dragStartOffset.current.x,
        y: e.clientY - dragStartOffset.current.y
      });
    };
    const handleMouseUp = () => {
      isDragging.current = false;
      setIsDragActive(false);
      document.body.style.userSelect = '';
    };
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [hasBeenDragged, position]);

  return (
    <div style={{
      position: "absolute",
      top: hasBeenDragged ? position.y : 15,
      left: hasBeenDragged ? position.x : "50%",
      transform: hasBeenDragged ? "none" : "translateX(-50%)",
      zIndex: 9,
      display: "flex",
      alignItems: "center",
      gap: 8,
      flexWrap: "nowrap",
      whiteSpace: "nowrap"
    }}>
      <style>{`
        #wishFloatingFilter { display: flex; flex-wrap: nowrap; white-space: nowrap; background: #fff; padding: 6px 12px; border-radius: 22px; box-shadow: 0 4px 10px rgba(0,0,0,0.1); border: 1px solid #ddd; align-items: center; gap: 8px; font-size: 15px; color: #333; transition: box-shadow 0.2s; cursor: ${isDragActive ? 'grabbing' : 'grab'}; }
        #wishFloatingFilter:hover { box-shadow: 0 6px 15px rgba(0,0,0,0.15); }
        .wish-select { background: none; border: none; cursor: pointer; font-weight: 800; padding: 5px 8px; white-space: nowrap; font-size: 15px; }
        .wish-select::after { content: ' ▼'; font-size: 10px; color: #999; }
        .region-tab { flex:1; padding:14px 12px; background:transparent; border:none; cursor:pointer; font-weight:bold; font-size:16px; color:#666; transition:all 0.2s; border-bottom:2px solid transparent; }
        .region-tab.active { color:${themeColor}; border-bottom:2px solid ${themeColor}; background:#fff; }
        .reg-item-btn { padding:10px 6px; background:#fff; border:1px solid #eee; border-radius:4px; font-size:15px; color:#444; cursor:pointer; transition:all 0.2s; text-align:center; }
        .reg-item-btn:hover { background:${themeColor}; color:#fff; border-color:${themeColor}; }
        .region-close-btn:hover { background:#ddd !important; }
      `}</style>

      {/* 지도 통합 플로팅 검색 바 */}
      <div id="wishFloatingFilter" onMouseDown={handleMouseDown}>
        <span className="wish-select" onClick={() => { setActivePanel("region"); setActiveTab("sido"); }}>
          {selectedSido}
        </span>
        <div style={{ width: 1, height: 12, background: "#ccc" }}></div>
        <span className="wish-select" onClick={() => { setActivePanel("region"); setActiveTab("gugun"); }}>
          {selectedGugun}
        </span>
        <div style={{ width: 1, height: 12, background: "#ccc" }}></div>
        <span className="wish-select" onClick={() => { setActivePanel("region"); setActiveTab("dong"); }}>
          {selectedDong}
        </span>
        <div style={{ width: 1, height: 12, background: "#ccc" }}></div>
        <span className="wish-select" style={{ color: themeColor }} onClick={() => setActivePanel(activePanel === "search" ? null : "search")}>
          {/* 이모지 돋보기 대신 선 아이콘 (2026-11-02 사장님: 촌스럽다) */}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            검색
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          </span>
        </span>
        <div style={{ width: 1, height: 12, background: "#ccc" }}></div>
        {beforeLocation}
        <button
          type="button"
          onClick={moveToCurrentLocation}
          // 흰 바탕 + 위치 아이콘 (2026-11-02 사장님: 주황이 촌스럽다)
          style={{
            border: "1.5px solid #d1d5db",
            borderRadius: 6,
            background: "#fff",
            color: "#374151",
            cursor: "pointer",
            padding: "6px 10px",
            fontSize: 14,
            fontWeight: 800,
            whiteSpace: "nowrap",
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={themeColor} strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill={themeColor} stroke="none" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>
          내 위치
        </button>
        {afterLocation}
      </div>

      {/* 추가 children (섹션 필터, 버튼 등) */}
      {children}

      {/* 지역 선택 캐스케이딩 패널 */}
      {activePanel === "region" && (
        <div ref={regionRef} style={{ position: "absolute", top: 52, left: 0, zIndex: 101, background: "#fff", width: 420, borderRadius: 8, boxShadow: "0 4px 15px rgba(0,0,0,0.2)", overflow: "hidden" }}>
          <div style={{ display: "flex", borderBottom: "1px solid #ccc", background: "#f9f9f9" }}>
            <button className={`region-tab ${activeTab === "sido" ? "active" : ""}`} onClick={() => setActiveTab("sido")}>시/도</button>
            <button className={`region-tab ${activeTab === "gugun" ? "active" : ""}`} onClick={() => setActiveTab("gugun")}>시/군/구</button>
            <button className={`region-tab ${activeTab === "dong" ? "active" : ""}`} onClick={() => setActiveTab("dong")}>읍/면/동</button>
          </div>
          <div style={{ padding: 15, height: 250, overflowY: "auto" }}>
            {activeTab === "sido" && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {sidoList.length > 0 ? (
                  sidoList.map(c => (
                    <button key={c.code} className="reg-item-btn" onClick={() => onRegSelectSido(c.code, c.name)}>{c.name}</button>
                  ))
                ) : (
                  <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 20, color: "#888" }}>로딩중...</div>
                )}
              </div>
            )}
            {activeTab === "gugun" && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {!currentSidoCode ? (
                  <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 20, color: "#888" }}>먼저 시/도를 선택해주세요.</div>
                ) : gugunList.length > 0 ? (
                  gugunList.map(c => (
                    <button key={c.code} className="reg-item-btn" onClick={() => onRegSelectGugun(c.code, c.name)}>{c.name}</button>
                  ))
                ) : (
                  <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 20, color: "#888" }}>세부 지역 없음</div>
                )}
              </div>
            )}
            {activeTab === "dong" && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {!currentGugunCode ? (
                  <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 20, color: "#888" }}>먼저 시/군/구를 선택해주세요.</div>
                ) : dongList.length > 0 ? (
                  dongList.map(c => (
                    <button key={c.code} className="reg-item-btn" onClick={() => onRegSelectDong(c.name)}>{c.name}</button>
                  ))
                ) : (
                  <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 20, color: "#888" }}>세부 지역 없음</div>
                )}
              </div>
            )}
          </div>
          <button className="region-close-btn" onClick={() => setActivePanel(null)} style={{ width: "100%", padding: 12, border: "none", background: "#eee", cursor: "pointer", fontSize: 15, color: "#555" }}>
            닫기
          </button>
        </div>
      )}

      {/* 지도 검색 입력 패널 */}
      {activePanel === "search" && (
        <div ref={searchRef} style={{ position: "absolute", top: 52, left: 0, zIndex: 101, background: "#fff", padding: 18, borderRadius: 8, boxShadow: "0 4px 15px rgba(0,0,0,0.2)", width: 500 }}>
          <div style={{ display: "flex", gap: 10, marginBottom: 12, alignItems: "stretch" }}>
            <input 
              type="text" 
              placeholder="주소(역삼동 685-19) 또는 장소 검색" 
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && executeMapKeywordSearch()}
              style={{ flex: 1, minWidth: 0, height: 52, padding: "0 16px", border: "1px solid #b8c0cc", borderRadius: 6, outline: "none", fontSize: 17, color: "#111827" }}
            />
            <button onClick={moveToCurrentLocation} style={{ height: 52, padding: "0 18px", background: "#1a4282", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: "bold", fontSize: 16, whiteSpace: "nowrap" }}>
              내 지역
            </button>
            <button onClick={executeMapKeywordSearch} style={{ height: 52, padding: "0 18px", background: themeColor, color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: "bold", fontSize: 16, whiteSpace: "nowrap" }}>
              이동
            </button>
          </div>
          <div style={{ maxHeight: 220, overflowY: "auto", fontSize: 14, color: "#555" }}>
            {isSearching ? (
              <div style={{ padding: 10 }}>검색 중...</div>
            ) : searchResults.length > 0 ? (
              searchResults.map((item, idx) => (
                <div key={idx} style={{ padding: 10, borderBottom: "1px solid #eee", cursor: "pointer" }} onClick={() => onSelectSearchResult(item)}>
                  <div style={{ fontWeight: "bold", color: item.isAddr ? "#1a2e5a" : "#333", marginBottom: 2 }}>{item.title}</div>
                  <div style={{ fontSize: 14, color: "#888" }}>{item.sub}</div>
                </div>
              ))
            ) : keyword && !isSearching ? (
              <div style={{ padding: 10, color: "#e74c3c" }}>검색 결과가 없습니다.</div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
