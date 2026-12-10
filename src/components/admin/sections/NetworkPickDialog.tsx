"use client";

/**
 * [＋ 물건 가져오기] 창 — 네트워크공실 (2026-12-03 회의, docs/2026-12-03_network_promo_meeting.md)
 *  공실네트워크 물건을 건별로 가져온다. 처음엔 내 공실이 가장 많은 구, 임대인 직접 물건이 맨 위.
 *  가져온 물건은 뉴스·SNS자동화 [네트워크공실] 카드가 되고, 링크는 내 홈페이지로 간다.
 */
import React, { useEffect, useMemo, useState } from "react";
import type { AdminSectionProps } from "./types";
import { addNetworkPick, listNetworkCandidates } from "@/app/actions/networkPicks";
import { getCleanAddrText, getPriceText, formatAreaWithPy } from "@/app/(map)/gongsil/gongsilHelpers";
import { LoadingDots } from "./VacancyCardGrid";

const KIND_TABS: { label: string; type: string }[] = [
  { label: "아파트·오피스텔", type: "아파트·오피스텔" },
  { label: "빌라·주택", type: "빌라·주택" },
  { label: "원룸·투룸", type: "원룸·투룸(풀옵션)" },
  { label: "상가·사무실", type: "상가·사무실·건물·공장·토지" },
  { label: "신축/분양", type: "분양" },
];

export default function NetworkPickDialog({ theme, onClose, onPicked }: { theme: AdminSectionProps["theme"]; onClose: () => void; onPicked: () => void }) {
  const { cardBg, textPrimary, textSecondary, border, darkMode } = theme;
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [gu, setGu] = useState("");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState("");

  useEffect(() => {
    listNetworkCandidates().then((r) => {
      if (!r.success) { setErr(r.error || "물건을 불러오지 못했어요."); setRows([]); return; }
      setRows(r.data);
      setPicked(new Set(r.picked));
      // 내 구에 물건이 있으면 내 구부터, 없으면 전체
      setGu(r.myGu && r.data.some((v) => v.sigungu === r.myGu) ? r.myGu : "");
    }).catch(() => { setErr("물건을 불러오지 못했어요."); setRows([]); });
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const gus = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of rows || []) if (v.sigungu) m.set(v.sigungu, (m.get(v.sigungu) || 0) + 1);
    return [...m.entries()].sort((a, z) => a[0].localeCompare(z[0], "ko"));
  }, [rows]);
  const kw = q.trim().toLowerCase();
  const shown = (rows || []).filter((v) => (!gu || v.sigungu === gu) && (!kind || v.property_type === kind)
    && (!kw || `${v.dong || ""} ${v.building_name || ""} ${v.vacancy_no || ""} ${v.property_type || ""}`.toLowerCase().includes(kw)));
  const inGu = (rows || []).filter((v) => !gu || v.sigungu === gu);

  const take = async (id: string) => {
    setBusy(id);
    setErr("");
    const r = await addNetworkPick(id).catch(() => ({ success: false, error: "가져오지 못했어요." }));
    setBusy("");
    if (!r.success) { setErr(r.error || "가져오지 못했어요."); return; }
    setPicked((s) => new Set(s).add(id));
    onPicked();
  };

  const chip = (on: boolean): React.CSSProperties => ({
    height: 32, padding: "0 13px", borderRadius: 999, cursor: "pointer", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap",
    border: `1px solid ${on ? textPrimary : border}`, background: on ? textPrimary : cardBg, color: on ? (darkMode ? "#111" : "#fff") : textPrimary,
  });

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div role="dialog" aria-label="물건 가져오기" onClick={(e) => e.stopPropagation()}
        style={{ width: "min(760px, 100%)", maxHeight: "86vh", display: "flex", flexDirection: "column", background: cardBg, borderRadius: 16, boxShadow: "0 20px 60px rgba(0,0,0,0.3)", overflow: "hidden" }}>
        {/* 머리 */}
        <div style={{ padding: "20px 22px 14px", borderBottom: `1px solid ${border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: textPrimary, flex: 1 }}>물건 가져오기</h3>
            <button onClick={onClose} aria-label="닫기" style={{ width: 32, height: 32, border: 0, borderRadius: 8, background: "transparent", color: textSecondary, fontSize: 20, cursor: "pointer" }}>✕</button>
          </div>
          <p style={{ margin: "6px 0 14px", fontSize: 13, color: textSecondary, lineHeight: 1.6 }}>
            가져온 물건은 <b style={{ color: textPrimary }}>내 홈페이지 링크</b>로 홍보되고, 문의는 내게 와요.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select value={gu} onChange={(e) => setGu(e.target.value)}
              style={{ height: 34, padding: "0 10px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: textPrimary, fontSize: 13.5, fontWeight: 700 }}>
              <option value="">전체 지역 ({(rows || []).length})</option>
              {gus.map(([g, n]) => <option key={g} value={g}>{g} ({n})</option>)}
            </select>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="동·건물명·물건번호"
              style={{ flex: 1, minWidth: 160, height: 34, padding: "0 12px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: textPrimary, fontSize: 13.5 }} />
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            <button onClick={() => setKind("")} style={chip(!kind)}>전체 {inGu.length}</button>
            {KIND_TABS.map((t) => {
              const n = inGu.filter((v) => v.property_type === t.type).length;
              return n > 0 && <button key={t.type} onClick={() => setKind(t.type)} style={chip(kind === t.type)}>{t.label} {n}</button>;
            })}
          </div>
          {err && <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: "#c92a2a" }}>{err}</div>}
        </div>

        {/* 목록 */}
        <div style={{ overflowY: "auto", padding: "8px 14px 16px" }}>
          {rows === null ? <div style={{ padding: 40, display: "flex", justifyContent: "center" }}><LoadingDots color={textSecondary} /></div>
            : shown.length === 0 ? <div style={{ padding: "40px 10px", textAlign: "center", fontSize: 14, color: textSecondary }}>{(rows || []).length ? "조건에 맞는 물건이 없어요." : "지금 가져올 수 있는 물건이 없어요."}</div>
            : shown.map((v) => {
              const landlord = String(v.owner_role).toUpperCase() === "USER";
              const done = picked.has(String(v.id));
              const photo = Array.isArray(v.images) ? v.images[0] : null;
              return (
                <div key={v.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 8px", borderBottom: `1px solid ${border}` }}>
                  <div style={{ width: 72, height: 72, flexShrink: 0, borderRadius: 8, overflow: "hidden", background: darkMode ? "#2c2d31" : "#f1f3f5" }}>
                    {photo && <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "1px 5px", borderRadius: 4, whiteSpace: "nowrap",
                        color: landlord ? "#fff" : "#fa5252", background: landlord ? "#7048e8" : "transparent", border: `1px solid ${landlord ? "#7048e8" : "#fa5252"}` }}>{landlord ? "임대인직접" : "공동중개"}</span>
                      {v.vacancy_no && <span style={{ fontSize: 12, color: "#fa5252", fontWeight: 700 }}>{v.vacancy_no}</span>}
                      <span style={{ fontSize: 12, color: textSecondary }}>{[v.sigungu, v.dong].filter(Boolean).join(" ")}</span>
                    </div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{getCleanAddrText(v) || "공실 매물"}</div>
                    <div style={{ display: "flex", gap: 8, alignItems: "baseline", marginTop: 2 }}>
                      <span style={{ fontSize: 15, fontWeight: 800, color: "#1a73e8" }}>{getPriceText(v)}</span>
                      <span style={{ fontSize: 12.5, color: textSecondary }}>{[v.property_type, v.exclusive_m2 ? formatAreaWithPy(v.exclusive_m2, "m2") : ""].filter(Boolean).join(" · ")}</span>
                    </div>
                  </div>
                  <button onClick={() => !done && void take(String(v.id))} disabled={done || busy === String(v.id)}
                    style={{ flexShrink: 0, height: 36, padding: "0 16px", borderRadius: 8, border: done ? `1px solid ${border}` : 0, fontSize: 13.5, fontWeight: 800, whiteSpace: "nowrap",
                      cursor: done ? "default" : "pointer", background: done ? "transparent" : "#e8590c", color: done ? textSecondary : "#fff" }}>
                    {done ? "✓ 가져옴" : busy === String(v.id) ? "가져오는 중…" : "가져오기"}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
