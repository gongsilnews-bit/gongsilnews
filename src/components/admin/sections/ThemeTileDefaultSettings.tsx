"use client";

import React, { useEffect, useState } from "react";
import { getThemeTileDefaults, saveThemeTileDefaults, type ThemeTileDefault } from "@/app/actions/themeTileDefaults";
import { uploadHomepageFile } from "@/app/actions/homepage";

/**
 * 최고관리자: 공실홈페이지 테마 2 [THEME] 칸 기본 그림 (회원관리 > 홈페이지 테마 그림, 2026-12-14 사장님)
 *  테마 이름이 같은 칸에 이 그림이 나온다. 회원이 자기 그림을 올리면 회원 것이 먼저다.
 */
type Theme = { cardBg: string; textPrimary: string; textSecondary: string; border: string; bg?: string };

export default function ThemeTileDefaultSettings({ theme }: { theme: Theme }) {
  const [tiles, setTiles] = useState<ThemeTileDefault[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { getThemeTileDefaults().then(setTiles); }, []);

  const list = tiles || [];
  const patch = (i: number, p: Partial<ThemeTileDefault>) => setTiles(list.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setTiles(next);
  };
  const upload = async (i: number, file: File) => {
    setBusy(i);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("path", `theme-tile-defaults/${Date.now()}-${i}.webp`);
      const r = await uploadHomepageFile(fd);
      if (r.success && r.url) patch(i, { image: r.url });
      else setMsg({ ok: false, text: r.error || "그림을 올리지 못했습니다." });
    } finally {
      setBusy(null);
    }
  };
  const save = async () => {
    setSaving(true);
    setMsg(null);
    const empty = list.filter((t) => !t.theme.trim() || !t.image).length;
    const r = await saveThemeTileDefaults(list);
    setSaving(false);
    if (r.success) {
      setMsg({ ok: true, text: `저장했습니다. 홈페이지에 바로 적용됩니다.${empty ? ` (이름이나 그림이 빈 ${empty}칸은 빠졌습니다)` : ""}` });
      getThemeTileDefaults().then(setTiles);
    } else setMsg({ ok: false, text: r.error || "저장하지 못했습니다." });
  };

  const btn: React.CSSProperties = { padding: "6px 11px", borderRadius: 6, border: `1px solid ${theme.border}`, background: "transparent", color: theme.textPrimary, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };

  return (
    <div style={{ background: theme.cardBg, borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", padding: "22px 24px" }}>
      <h3 style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 800, color: theme.textPrimary }}>홈페이지 테마 그림</h3>
      <p style={{ margin: "0 0 16px", fontSize: 13, color: theme.textSecondary, lineHeight: 1.7 }}>
        공실홈페이지 <b>테마 2</b> 첫 화면 [THEME] 칸의 기본 그림입니다. 공실 테마 이름(예: 역세권, 풀옵션)이 같은 칸에 이 그림이 나옵니다.
        <br />회원이 자기 그림을 올린 칸은 회원 그림이 먼저이고, 여기에도 없는 테마는 그 테마 매물 사진이 나옵니다.
      </p>

      {!tiles ? (
        <div style={{ fontSize: 14, color: theme.textSecondary }}>불러오는 중…</div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 14 }}>
            {list.map((t, i) => (
              <div key={i} style={{ border: `1px solid ${theme.border}`, borderRadius: 10, overflow: "hidden" }}>
                <div style={{ position: "relative", aspectRatio: "16/10", background: "#e5e7eb" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {t.image && <img src={t.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                  {!t.image && <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#6b7280" }}>그림 없음</span>}
                  {busy === i && <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,.7)", fontSize: 13, fontWeight: 700 }}>올리는 중…</span>}
                </div>
                <div style={{ padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                  <input value={t.theme} onChange={(e) => patch(i, { theme: e.target.value })} placeholder="테마 이름 (예: 역세권)"
                    style={{ height: 34, padding: "0 10px", border: `1px solid ${theme.border}`, borderRadius: 6, fontSize: 13.5, color: theme.textPrimary, background: "transparent" }} />
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    <label style={btn}>
                      {t.image ? "그림 바꾸기" : "그림 올리기"}
                      <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(i, f); }} />
                    </label>
                    <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                      <button type="button" style={btn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="앞으로">←</button>
                      <button type="button" style={btn} disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label="뒤로">→</button>
                      <button type="button" style={{ ...btn, color: "#ef4444" }} onClick={() => setTiles(list.filter((_, j) => j !== i))}>빼기</button>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16 }}>
            <button type="button" style={{ ...btn, padding: "9px 16px" }} onClick={() => setTiles([...list, { theme: "", image: "" }])}>+ 테마 더하기</button>
            <button type="button" onClick={save} disabled={saving}
              style={{ padding: "9px 22px", borderRadius: 6, border: 0, background: "#1a3a6b", color: "#fff", fontSize: 13.5, fontWeight: 800, cursor: "pointer", opacity: saving ? 0.6 : 1 }}>
              {saving ? "저장 중…" : "저장"}
            </button>
            {msg && <span style={{ fontSize: 13, fontWeight: 700, color: msg.ok ? "#059669" : "#ef4444" }}>{msg.text}</span>}
          </div>
        </>
      )}
    </div>
  );
}
