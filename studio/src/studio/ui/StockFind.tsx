"use client";
/**
 * 큐시트 [✦ 영상 찾아 주기] — AI 가 clip 마다 만든 검색어로 앱이 무료 자료실을 찾아 후보를 보여 준다 (2026-12-19 사장님 회의)
 *  찾는 곳: Pixabay 영상·사진 + 공실뉴스 사진 (저작권이 분명한 곳만 — 유튜브·구글 이미지는 넣지 않음)
 *  공실뉴스 드론은 PC 에 받지 않기로 해서(2026-10-28) 여기서는 빼고, 편집기 [오픈자료]에서 쓴다
 *  첫째 후보를 미리 골라 두고(자료가 빈 clip 만), 회원이 다른 것을 누르면 바뀐다 → [넣기] 를 누르면 고른 것만 프로젝트 폴더로 받는다
 */
import React, { useEffect, useRef, useState } from "react";
import type { FindPlan } from "../ai";
import { T, btn, field } from "./theme";
import WritingBuddy from "./WritingBuddy";

export type StockItem = { id: string; kind: "image" | "video"; thumb: string; url: string; width: number; height: number; duration?: number; credit: string; source: string; page: string; tags?: string };
export type FindClip = { say: string; has: boolean; thumb?: string };
export type FindPick = { k: number; item: StockItem; file: File };

const API = "/api/studio/video/stock";
async function search(q: string, type: "video" | "photo"): Promise<StockItem[]> {
  if (!q.trim()) return [];
  const r = await fetch(`${API}?q=${encodeURIComponent(q.trim())}&type=${type}&orientation=landscape`).then((x) => x.json()).catch(() => null);
  // 공실뉴스 드론은 빼고 (PC 에 받지 않는 자료)
  // 가로(16:9) 영상이라 세로 자료는 뺀다 — Pixabay 영상은 방향을 골라 찾을 수 없어서
  return ((r?.items || []) as StockItem[]).filter((x) => x.source !== "공실뉴스" && (!x.width || x.width >= x.height));
}
async function searchGongsil(q: string): Promise<StockItem[]> {
  if (!q.trim()) return [];
  const r = await fetch(`${API}?type=gphoto&q=${encodeURIComponent(q.trim())}`).then((x) => x.json()).catch(() => null);
  return (r?.items || []) as StockItem[];
}
/** clip 하나 — 영어 검색어 차례로 + 공실뉴스 사진, 겹치는 것 빼고 10개까지 */
export async function findFor(pl: FindPlan): Promise<StockItem[]> {
  const out: StockItem[] = [];
  const seen = new Set<string>();
  const push = (l: StockItem[], n: number) => { for (const x of l) { if (out.length >= 10 || n <= 0) break; if (seen.has(x.id)) continue; seen.add(x.id); out.push(x); n--; } };
  const g = pl.ko ? await searchGongsil(pl.ko) : [];
  push(g, 3);
  for (const q of pl.en) {
    if (out.length >= 8) break;
    push(await search(q, pl.kind), 6);
  }
  // 영상이 모자라면 사진으로 채운다
  if (out.length < 5 && pl.kind === "video" && pl.en[0]) push(await search(pl.en[0], "photo"), 10);
  return out;
}

/** 고른 자료 하나 받기 — Pixabay 는 우리 서버를 거쳐서 (주소 그대로는 막힘) */
export async function fetchPick(k: number, item: StockItem): Promise<FindPick | null> {
  const url = item.source === "Pixabay" || item.source === "Wikimedia" ? `${API}?type=fetch&url=${encodeURIComponent(item.url)}` : item.url;
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) return null;
  const blob = await r.blob();
  const ext = item.kind === "video" ? "mp4" : /webp/.test(blob.type) ? "webp" : /png/.test(blob.type) ? "png" : "jpg";
  const name = `clip${String(k + 1).padStart(2, "0")} ${item.source} ${item.id.replace(/^\D+-/, "")}.${ext}`;
  return { k, item, file: new File([blob], name, { type: blob.type || (item.kind === "video" ? "video/mp4" : "image/jpeg") }) };
}
export default function StockFind({ clips, plans, onPut, onClose }: { clips: FindClip[]; plans: FindPlan[]; onPut: (p: FindPick[]) => Promise<void>; onClose: () => void }) {
  const [res, setRes] = useState<(StockItem[] | null)[]>(() => clips.map(() => null));
  const [pick, setPick] = useState<Record<number, string>>({}); // clip 번호 → 고른 자료 id ("" = 지금 것 그대로)
  const [q, setQ] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const alive = useRef(true);
  // 개발 모드는 effect 를 두 번 돌리므로(끄고 다시 켬) 켤 때 다시 true 로
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const clipsNow = useRef(clips);
  clipsNow.current = clips;
  // 처음 열 때 — clip 셋씩 함께 찾는다 (Pixabay 한도 1분 100번)
  useEffect(() => {
    let i = 0;
    let stop = false;
    const one = async (): Promise<void> => {
      const k = i++;
      const cs = clipsNow.current;
      if (k >= cs.length || stop) return;
      const l = await findFor(plans[k] || { kind: "video", en: [], ko: "" }).catch(() => []);
      if (stop) return;
      setRes((r) => r.map((x, j) => (j === k ? l : x)));
      if (!cs[k]?.has && l[0]) setPick((p) => (k in p ? p : { ...p, [k]: l[0].id }));
      return one();
    };
    void Promise.all([one(), one(), one()]);
    return () => { stop = true; };
  }, [plans]); // 검색어가 새로 왔을 때만 찾는다 (clip 목록은 화면이 그려질 때마다 새로 만들어져서 빼고)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, busy]);

  const again = async (k: number) => {
    const w = (q[k] || "").trim();
    if (!w) return;
    setRes((r) => r.map((x, j) => (j === k ? null : x)));
    const ko = /[가-힣]/.test(w);
    const [a, b] = await Promise.all([search(w, plans[k]?.kind || "video"), ko ? searchGongsil(w) : Promise.resolve([])]);
    const l = [...b.slice(0, 4), ...a].slice(0, 12);
    setRes((r) => r.map((x, j) => (j === k ? l : x)));
  };
  const done = res.filter((x) => x).length;
  const chosen = Object.entries(pick).filter(([, id]) => id).map(([k, id]) => ({ k: Number(k), item: res[Number(k)]?.find((x) => x.id === id) })).filter((x): x is { k: number; item: StockItem } => !!x.item);

  const put = async () => {
    setErr("");
    const out: FindPick[] = [];
    for (let j = 0; j < chosen.length; j++) {
      const { k, item } = chosen[j];
      setBusy(`받는 중 ${j + 1}/${chosen.length}`);
      const got = await fetchPick(k, item);
      if (!got) { setErr(`clip ${k + 1} 자료를 받지 못했어요. 다른 것을 골라 주세요.`); continue; }
      out.push(got);
    }
    setBusy("clip에 넣는 중…");
    await onPut(out);
    setBusy("");
    if (out.length === chosen.length) onClose();
  };

  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(20,18,14,0.35)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "min(1180px, 100%)", height: "min(880px, 100%)", background: T.card, borderRadius: 16, boxShadow: "0 20px 60px rgba(0,0,0,.18)", display: "flex", flexDirection: "column", overflow: "hidden", fontFamily: T.sans }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 20px", borderBottom: `1px solid ${T.line}` }}>
          {done < clips.length && <WritingBuddy size={44} />}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>✦ AI가 찾은 자료</div>
            <div style={{ fontSize: 12.5, color: T.sub, marginTop: 2 }}>
              {done < clips.length ? `clip ${done}/${clips.length} 찾는 중…` : "마음에 드는 것을 누르세요. 마우스를 올리면 영상이 움직여요."} · Pixabay 무료 자료 · 공실뉴스 사진
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={!!busy} title="닫기 (Esc)" style={{ width: 32, height: 32, border: 0, borderRadius: 8, background: "transparent", color: T.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "6px 20px" }}>
          {clips.map((c, k) => {
            const l = res[k];
            const cur = pick[k] || "";
            return (
              <div key={k} style={{ display: "flex", gap: 14, padding: "12px 0", borderBottom: `1px solid ${T.line}` }}>
                <div style={{ width: 230, flexShrink: 0 }}>
                  <div style={{ fontSize: 12.5, color: T.accent, fontWeight: 600 }}>clip {k + 1} <span style={{ color: T.dim, fontWeight: 400 }}>· {plans[k]?.kind === "photo" ? "사진" : "영상"}</span></div>
                  <div style={{ fontSize: 13, color: T.text, lineHeight: 1.55, marginTop: 3, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.say || "(말 없는 clip)"}</div>
                  <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
                    <input value={q[k] ?? plans[k]?.en[0] ?? ""} onChange={(e) => setQ((o) => ({ ...o, [k]: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter") void again(k); }}
                      placeholder="다른 말로 찾기" style={{ ...field, padding: "4px 8px", fontSize: 12.5, borderRadius: 8 }} />
                    <button type="button" onClick={() => void again(k)} style={{ ...btn(), padding: "4px 9px", fontSize: 12.5, borderRadius: 8, whiteSpace: "nowrap", flexShrink: 0 }}>찾기</button>
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 0, display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                  {c.has && (
                    <Tile on={!cur} onClick={() => setPick((p) => ({ ...p, [k]: "" }))} label="지금 것 그대로">
                      <span style={{ fontSize: 12, color: T.sub }}>지금 자료</span>
                      {c.thumb && <img src={c.thumb} alt="" onError={(e) => (e.currentTarget.style.display = "none")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                    </Tile>
                  )}
                  {!c.has && <Tile on={!cur} onClick={() => setPick((p) => ({ ...p, [k]: "" }))} label="넣지 않기"><span style={{ fontSize: 12, color: T.dim }}>비워 두기</span></Tile>}
                  {l === null && <div style={{ alignSelf: "center", fontSize: 12.5, color: T.dim, padding: "0 8px" }}>찾는 중…</div>}
                  {l && !l.length && <div style={{ alignSelf: "center", fontSize: 12.5, color: T.dim, padding: "0 8px" }}>못 찾았어요. 왼쪽에 다른 말로 찾아 보세요.</div>}
                  {l?.map((x) => <Cand key={x.id} x={x} on={cur === x.id} onClick={() => setPick((p) => ({ ...p, [k]: x.id }))} />)}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 20px", borderTop: `1px solid ${T.line}` }}>
          <div style={{ flex: 1, fontSize: 12.5, color: err ? T.danger : T.sub }}>{err || `고른 것 ${chosen.length}개 — 프로젝트 폴더로 받아 그 clip에 넣어요. 어디서 받았는지도 함께 적어 둬요.`}</div>
          <button type="button" style={btn()} disabled={!!busy} onClick={onClose}>닫기</button>
          <button type="button" style={btn(true)} disabled={!!busy || !chosen.length} onClick={() => void put()}>{busy || `${chosen.length}개 clip에 넣기`}</button>
        </div>
      </div>
    </div>
  );
}

function Tile({ on, onClick, label, children }: { on: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={label} style={{ flexShrink: 0, width: 150, padding: 0, border: 0, background: "none", cursor: "pointer", fontFamily: T.sans, textAlign: "left" }}>
      <div style={{ position: "relative", width: 150, height: 84, borderRadius: 8, overflow: "hidden", background: T.bg, display: "flex", alignItems: "center", justifyContent: "center", outline: on ? `3px solid ${T.accent}` : `1px solid ${T.line}`, outlineOffset: on ? -3 : -1 }}>{children}</div>
      <div style={{ fontSize: 11.5, color: on ? T.accent : T.sub, marginTop: 3 }}>{on ? "✓ " : ""}{label}</div>
    </button>
  );
}

/** 후보 하나 — 영상은 마우스를 올리면 움직인다 */
function Cand({ x, on, onClick }: { x: StockItem; on: boolean; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  const sec = x.duration ? `${Math.round(x.duration)}초` : "";
  return (
    <button type="button" onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} title={`${x.source} · ${x.credit}`}
      style={{ flexShrink: 0, width: 150, padding: 0, border: 0, background: "none", cursor: "pointer", fontFamily: T.sans, textAlign: "left" }}>
      <div style={{ position: "relative", width: 150, height: 84, borderRadius: 8, overflow: "hidden", background: "#111", outline: on ? `3px solid ${T.accent}` : "none", outlineOffset: -3 }}>
        {x.kind === "video" && hover
          ? <video src={x.url} muted autoPlay loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          : x.thumb ? <img src={x.thumb} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : null}
        <span style={{ position: "absolute", left: 5, bottom: 4, padding: "1px 5px", borderRadius: 4, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 10.5 }}>{x.kind === "video" ? `▶ ${sec}` : "사진"}</span>
      </div>
      <div style={{ fontSize: 11.5, color: on ? T.accent : T.sub, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{on ? "✓ " : ""}{x.source === "공실뉴스" ? "공실뉴스 사진" : x.source}</div>
    </button>
  );
}
