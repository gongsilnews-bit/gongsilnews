"use client";

// 지역 고르기 — 앱 gongsilnews-app/src/components/RegionPicker.tsx 를 웹으로 옮김 (2026-11-30)
// 아래에서 올라오는 창에서 시/도 → 시군구 → 동을 눌러 지도를 옮긴다
// 지역 이름·자리: 사이트 /api/apt-prices?agg= (시·도 · 시군구 · 동 — 아파트·빌라 거래가 있는 동)
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { IoChevronDown, IoClose } from "react-icons/io5";
import { fetchRegions, type RegionAgg } from "../_lib/apt";
import { LAWD_NAMES } from "../_lib/aptShared";
import { C } from "../_lib/theme";

export type PickedRegion = { name: string; lat: number; lng: number; level: "sido" | "gu" | "dong" };
type Step = "sido" | "gu" | "dong";

/** 시·도 · 시군구 (가볍다, 먼저) */
async function loadTop() {
  const [sido, gu] = await Promise.all([fetchRegions("sido", "apt"), fetchRegions("gu", "apt")]);
  return { sido, gu, dong: [] as RegionAgg[], dongReady: false };
}
/** 동 목록 — 아파트·빌라 두 자료를 합쳐 빠지는 동을 줄인다 (무겁다, 뒤에서) */
async function loadDong() {
  const [dA, dV] = await Promise.all([fetchRegions("dong", "apt"), fetchRegions("dong", "villa")]);
  const dong = new Map<string, RegionAgg>();
  for (const d of [...dA, ...dV]) if (!dong.has(d.key)) dong.set(d.key, d);
  return [...dong.values()];
}

function Spinner({ style }: { style?: React.CSSProperties }) {
  return <div style={{ width: "100%", display: "flex", justifyContent: "center", ...style }}><span className="nw-spin" /></div>;
}

/** 위쪽 [시/도▾][시군구▾][동▾] 칸 */
function Crumb({ label, on, active, onPress }: { label: string; on: boolean; active: boolean; onPress: () => void }) {
  return (
    <button onClick={onPress} disabled={!on}
      style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 3, height: 38, border: `1px solid ${active ? C.navy : "#e5e7eb"}`, borderRadius: 8, background: active ? "#f5f7fb" : "#fff", cursor: on ? "pointer" : "default", fontFamily: "inherit", padding: "0 4px" }}>
      <span style={{ fontSize: 13.5, color: !on ? "#c4c8cf" : active ? C.navy : "#374151", fontWeight: active ? 800 : 600, maxWidth: "80%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      <IoChevronDown size={13} color={active ? C.navy : "#9ca3af"} />
    </button>
  );
}

export default function RegionPicker({ open, onClose, onPick, currentSido, currentGu }: {
  open: boolean; onClose: () => void; onPick: (r: PickedRegion) => void; currentSido?: string; currentGu?: string;
}) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadTop>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [step, setStep] = useState<Step>("gu");
  const [sidoKey, setSidoKey] = useState<string | null>(null);
  const [guKey, setGuKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open || data) return;
    let alive = true;
    setFailed(false);
    // 하나도 못 받았으면 "다시 시도" — 시·도·시군구부터 보여 주고, 동 목록은 뒤에서 채운다
    loadTop().then((d) => {
      if (!alive) return;
      if (!d.sido.length) { setFailed(true); return; }
      setData(d);
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [open, data, tries]);

  // 동 목록은 따로 — 위에서 setData 하는 순간 그 effect 가 정리되며(alive=false) 동 목록을 버려 [동]이 계속 돌던 것 (2026-12-22)
  const dongWanted = !!data && !data.dongReady;
  useEffect(() => {
    if (!dongWanted) return;
    let alive = true;
    loadDong()
      .then((dong) => { if (alive) setData((p) => (p ? { ...p, dong, dongReady: true } : p)); })
      .catch(() => { if (alive) setData((p) => (p ? { ...p, dongReady: true } : p)); });
    return () => { alive = false; };
  }, [dongWanted]);

  // 창을 열 때 지금 지도 자리의 시·도/시군구에서 시작 — 열려 있는 동안엔 다시 맞추지 않는다 (앱과 같음)
  const [startedFor, setStartedFor] = useState<string | null>(null);
  const startKey = open && data ? "open" : null;
  if (startKey && startKey !== startedFor) {
    const sd = data!.sido.find((x) => x.name === currentSido) || null;
    const g = sd && currentGu ? data!.gu.find((x) => x.key.startsWith(sd.key) && LAWD_NAMES[x.key] === `${sd.name} ${currentGu}`) || null : null;
    setStartedFor(startKey);
    setSidoKey(sd?.key || null);
    setGuKey(g?.key || null);
    setStep(g ? "dong" : sd ? "gu" : "sido");
  }
  if (!open && startedFor !== null) setStartedFor(null);

  const sido = data?.sido.find((x) => x.key === sidoKey) || null;
  const gu = data?.gu.find((x) => x.key === guKey) || null;
  const list = useMemo(() => {
    if (!data) return [];
    const byName = (a: RegionAgg, b: RegionAgg) => a.name.localeCompare(b.name, "ko");
    if (step === "sido") return data.sido;
    if (step === "gu") return data.gu.filter((x) => sidoKey && x.key.startsWith(sidoKey)).map((x) => ({ ...x, name: (LAWD_NAMES[x.key] || x.name).split(" ").slice(1).join(" ") || x.name })).sort(byName);
    return data.dong.filter((x) => guKey && x.key.startsWith(guKey + ":")).sort(byName);
  }, [data, step, sidoKey, guKey]);

  const pick = (r: RegionAgg) => {
    if (step === "sido") { setSidoKey(r.key); setGuKey(null); setStep("gu"); onPick({ name: r.name, lat: r.lat, lng: r.lng, level: "sido" }); return; }
    if (step === "gu") { setGuKey(r.key); setStep("dong"); onPick({ name: r.name, lat: r.lat, lng: r.lng, level: "gu" }); return; }
    onPick({ name: r.name, lat: r.lat, lng: r.lng, level: "dong" });
    onClose();
  };

  if (!open) return null;
  return createPortal(
    <div style={{ fontFamily: "'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", letterSpacing: "-0.3px",  position: "fixed", top: 0, bottom: 0, left: 0, right: 0, margin: "0 auto", width: "100%", maxWidth: 448, zIndex: 300 }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.4)" }} onClick={onClose} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: "18px 16px calc(12px + env(safe-area-inset-bottom))", animation: "nwSlideUp .25s ease-out", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <span style={{ fontSize: 17, fontWeight: 800, color: "#111" }}>지역 고르기</span>
          <button onClick={onClose} aria-label="닫기" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", display: "flex" }}><IoClose size={24} color="#9ca3af" /></button>
        </div>
        <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
          <Crumb label={sido?.name || "시/도"} on active={step === "sido"} onPress={() => setStep("sido")} />
          <Crumb label={gu ? (LAWD_NAMES[gu.key] || gu.name).split(" ").slice(1).join(" ") || gu.name : "시군구"} on={!!sido} active={step === "gu"} onPress={() => setStep("gu")} />
          <Crumb label="동" on={!!gu} active={step === "dong"} onPress={() => setStep("dong")} />
        </div>
        {!data && failed ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "36px 0", gap: 10 }}>
            <span style={{ fontSize: 14.5, color: "#6b7280" }}>지역 목록을 불러오지 못했습니다.</span>
            <button onClick={() => setTries((n) => n + 1)} style={{ height: 40, padding: "0 20px", borderRadius: 10, background: C.navy, border: 0, color: "#fff", fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>다시 시도</button>
          </div>
        ) : !data ? <Spinner style={{ margin: "40px 0" }} /> : (
          <div style={{ maxHeight: 380, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6, paddingBottom: 8 }}>
            {list.map((r) => (
              <button key={r.key} className="nw-cell" onClick={() => pick(r)}
                style={{ height: 42, border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff", padding: "0 4px", fontSize: 13.5, color: "#111", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", cursor: "pointer", fontFamily: "inherit" }}>
                {r.name}
              </button>
            ))}
            {!list.length && (step === "dong" && !data.dongReady
              ? <div style={{ gridColumn: "1 / -1" }}><Spinner style={{ margin: "30px 0" }} /></div>
              : <div style={{ gridColumn: "1 / -1", textAlign: "center", color: "#9ca3af", padding: "30px 0" }}>목록이 없어요.</div>)}
          </div>
        )}
      </div>
    </div>
  , document.body);
}
