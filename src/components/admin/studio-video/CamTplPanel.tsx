"use client";
/**
 * 편집기 왼쪽 [템플릿] 칸 (2026-12-23 사장님) — 녹화 세팅 1~5 와 같은 화면 배치. 메인 영상 = 카메라 자리, 얹은 자료 = 모니터 자리
 *  LayoutSample — 배치 견본 그림 (영상 만들기 창 유튜브 템플릿 칸에도)
 */
import { useEffect, useRef, useState } from "react";
import { C, input } from "./ui";
import { Side } from "./Panels";
import { CAM_TPLS, getMyTpls, saveMyTpls, type CamTpl } from "./camLayout";

/** 배치 견본 — 파란 판 = 자료(모니터), 살구색 = 메인 영상(카메라) */
export function LayoutSample({ t, w, photo }: { t: CamTpl | null; w: number; photo?: string }) {
  const h = Math.round((w * 9) / 16);
  const mat: React.CSSProperties = { position: "absolute", background: photo ? `#222 url("${photo}") center/cover` : "linear-gradient(135deg,#3f6ea8,#1d2f4d)" };
  const cam: React.CSSProperties = { position: "absolute", background: "radial-gradient(circle at 50% 38%, #f1d2b6 0 18%, #c79a7c 19% 30%, #3d4a5c 31%)" };
  const tag = (s: string): React.CSSProperties => ({ position: "absolute", fontSize: Math.max(9, Math.round(h * 0.11)), fontWeight: 800, color: "#fff", textShadow: "0 1px 2px rgba(0,0,0,0.7)", ...(s === "m" ? { left: 6, top: 4 } : { right: 6, bottom: 4 }) });
  const camFull = t?.id === "camera";
  return (
    <div style={{ position: "relative", width: w, height: h, flexShrink: 0, borderRadius: 6, overflow: "hidden", background: "#111" }}>
      {!camFull && <div style={{ ...mat, left: `${(t?.mat?.x ?? 0) * 100}%`, top: 0, width: `${(t?.mat?.w ?? 1) * 100}%`, height: "100%" }}><span style={tag("m")}>자료</span></div>}
      {t?.cam && <div style={{ ...cam, left: `${t.cam.x * 100}%`, top: 0, width: `${t.cam.w * 100}%`, height: "100%" }}><span style={tag("c")}>메인 영상</span></div>}
      {t?.circle && <div style={{ ...cam, left: t.circle.x * w - (t.circle.d * h) / 2, top: t.circle.y * h - (t.circle.d * h) / 2, width: t.circle.d * h, height: t.circle.d * h, borderRadius: "50%", border: "2px solid #fff", boxShadow: "0 2px 6px rgba(0,0,0,0.5)" }} />}
      {t?.circle && <span style={{ ...tag("c"), right: (1 - t.circle.x) * w + (t.circle.d * h) / 2 + 5 }}>메인 영상</span>}
      {!t && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.7)", fontSize: 12 }}>배치 없음</div>}
    </div>
  );
}

/** 선으로 그린 배치 견본 — 칠 없이 얇은 선과 픽토그램만 (2026-12-24 사장님 "촌스럽지 않게 깔끔하게 선으로")
 *  9:16 이면 세로 그림 (높이는 16:9 견본과 같게) */
export function LayoutLine({ t, w, on, ratio }: { t: CamTpl | null; w: number; on?: boolean; ratio?: string }) {
  const tall = (ratio || t?.ratio) === "9:16";
  const h = Math.round((w * 9) / 16);
  const dw = tall ? Math.round((h * 9) / 16) : w;
  const ln = on ? "#14b8c9" : "#7a7a82";
  const S = 1.4; // 선 굵기 (viewBox 단위)
  const W = tall ? 90 : 160, H = tall ? 160 : 90, pad = 6;
  const IW = W - pad * 2, IH = H - pad * 2;
  const box = (b: { x: number; y: number; w: number; h: number }, key: string, kind: "mat" | "cam") => {
    const bx = pad + b.x * IW + 1.5, by = pad + b.y * IH + 1.5, bw = b.w * IW - 3, bh = b.h * IH - 3;
    const cx = bx + bw / 2, cy = by + bh / 2;
    const k = Math.max(0.35, Math.min(1, Math.min(bw, bh) / 62));
    return (
      <g key={key}>
        <rect x={bx} y={by} width={bw} height={bh} rx={4} fill="none" stroke={ln} strokeWidth={S} />
        <g transform={`translate(${cx} ${cy}) scale(${k})`} stroke={ln} strokeWidth={S / k} fill="none" strokeLinejoin="round" strokeLinecap="round">
          {kind === "mat" ? (
            // 사진 픽토그램 — 산과 해
            <><circle cx={9} cy={-9} r={3.2} /><path d="M-18 12 L-6 -2 L2 6 L8 0 L18 12 Z" /></>
          ) : (
            // 사람 픽토그램 — 머리와 어깨
            <><circle cx={0} cy={-7} r={8} /><path d="M-15 22 C-15 8 15 8 15 22" /></>
          )}
        </g>
      </g>
    );
  };
  const full = { x: 0, y: 0, w: 1, h: 1 };
  return (
    <svg width={dw} height={h} viewBox={`0 0 ${W} ${H}`} style={{ flexShrink: 0, display: "block", borderRadius: 6, background: "#141417" }}>
      {!t ? (
        <>
          <rect x={pad} y={pad} width={IW} height={IH} rx={4} fill="none" stroke={ln} strokeWidth={S} strokeDasharray="4 4" />
          <path d={`M${W / 2 - 10} ${H / 2 - 10} L${W / 2 + 10} ${H / 2 + 10} M${W / 2 + 10} ${H / 2 - 10} L${W / 2 - 10} ${H / 2 + 10}`} stroke={ln} strokeWidth={S} strokeLinecap="round" />
        </>
      ) : (
        <>
          {box(t.mat ? { x: t.mat.x, y: t.mat.y ?? 0, w: t.mat.w, h: t.mat.h ?? 1 } : full, "m", "mat")}
          {t.cam && box({ x: t.cam.x, y: t.cam.y ?? 0, w: t.cam.w, h: t.cam.h ?? 1 }, "c", "cam")}
          {t.circle && (() => {
            const r = (t.circle.d * Math.min(IW, IH)) / 2, cx = pad + t.circle.x * IW, cy = pad + t.circle.y * IH;
            return (
              <g stroke={ln} strokeWidth={S} fill="#141417" strokeLinecap="round">
                <circle cx={cx} cy={cy} r={r} />
                <circle cx={cx} cy={cy - r * 0.22} r={r * 0.3} fill="none" />
                <path d={`M${cx - r * 0.5} ${cy + r * 0.62} C${cx - r * 0.5} ${cy + r * 0.15} ${cx + r * 0.5} ${cy + r * 0.15} ${cx + r * 0.5} ${cy + r * 0.62}`} fill="none" />
              </g>
            );
          })()}
        </>
      )}
    </svg>
  );
}

type R2 = "16:9" | "9:16";
type B = { x: number; y: number; w: number; h: number };
const CIRCLE0 = { shape: "circle" as const, line: 6, color: "#FFFFFF", shadow: true };
/** 만들기 처음 모양 — 비율마다 */
const STARTS: Record<R2, { name: string; t: Pick<CamTpl, "mat" | "cam" | "circle"> }[]> = {
  "16:9": [
    { name: "좌우", t: { mat: { x: 0, y: 0, w: 0.5, h: 1 }, cam: { x: 0.5, y: 0, w: 0.5, h: 1 } } },
    { name: "자료 크게", t: { mat: { x: 0, y: 0, w: 0.66, h: 1 }, cam: { x: 0.66, y: 0, w: 0.34, h: 1 } } },
    { name: "작은 원", t: { circle: { x: 0.86, y: 0.8, d: 0.32, ...CIRCLE0 } } },
  ],
  "9:16": [
    { name: "위아래", t: { mat: { x: 0, y: 0, w: 1, h: 0.5 }, cam: { x: 0, y: 0.5, w: 1, h: 0.5 } } },
    { name: "자료 크게", t: { mat: { x: 0, y: 0, w: 1, h: 0.62 }, cam: { x: 0, y: 0.62, w: 1, h: 0.38 } } },
    { name: "작은 원", t: { circle: { x: 0.76, y: 0.86, d: 0.4, ...CIRCLE0 } } },
  ],
};
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** 가까운 선(0·반·끝·다른 칸 가장자리)에 붙인다 */
const snap = (v: number, lines: number[]) => { let best = v, d = 0.02; for (const l of lines) if (Math.abs(l - v) < d) { d = Math.abs(l - v); best = l; } return best; };

/** 내 템플릿 만들기·고치기 — 화면 그림에서 자료 칸·메인 영상 칸을 끌어 옮기고 모서리로 크기 */
function MyTplMaker({ ratio, init, count, onSave, onCancel }: { ratio: R2; init?: CamTpl; count: number; onSave: (t: CamTpl) => void; onCancel: () => void }) {
  const [t, setT] = useState<Pick<CamTpl, "mat" | "cam" | "circle">>(() => (init ? { mat: init.mat, cam: init.cam, circle: init.circle } : STARTS[ratio][0].t));
  const [name, setName] = useState(init?.name || `내 템플릿 ${count + 1}`);
  const ref = useRef<HTMLDivElement>(null);
  const tall = ratio === "9:16";
  const CW = tall ? 202 : 340, CH = tall ? 360 : 191;
  const drag = useRef<{ who: "mat" | "cam" | "circle"; mode: string; sx: number; sy: number; o: Pick<CamTpl, "mat" | "cam" | "circle"> } | null>(null);
  useEffect(() => {
    const mv = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = (e.clientX - d.sx) / CW, dy = (e.clientY - d.sy) / CH;
      setT(() => {
        const n = { ...d.o };
        if (d.who === "circle" && d.o.circle) {
          const c = d.o.circle;
          if (d.mode === "move") n.circle = { ...c, x: r3(snap(cl(c.x + dx, 0, 1), [0.5])), y: r3(snap(cl(c.y + dy, 0, 1), [0.5])) };
          else n.circle = { ...c, d: r3(cl(c.d + (dx * CW + dy * CH) / Math.min(CW, CH), 0.12, 0.9)) };
          return n;
        }
        const k = d.who as "mat" | "cam";
        const b0 = d.o[k] as B;
        const other = (k === "mat" ? d.o.cam : d.o.mat) as B | undefined;
        const xs = [0, 0.5, 1, ...(other ? [other.x, other.x + other.w] : [])], ys = [0, 0.5, 1, ...(other ? [other.y, other.y + other.h] : [])];
        let { x, y, w, h } = b0;
        if (d.mode === "move") {
          x = cl(b0.x + dx, 0, 1 - w); y = cl(b0.y + dy, 0, 1 - h);
          const sx = snap(x, xs), sx2 = snap(x + w, xs); x = sx !== x ? sx : sx2 !== x + w ? sx2 - w : x;
          const sy = snap(y, ys), sy2 = snap(y + h, ys); y = sy !== y ? sy : sy2 !== y + h ? sy2 - h : y;
        } else {
          let l = b0.x, tp = b0.y, rt = b0.x + b0.w, bt = b0.y + b0.h;
          if (d.mode.includes("w")) l = snap(cl(l + dx, 0, rt - 0.1), xs);
          if (d.mode.includes("e")) rt = snap(cl(rt + dx, l + 0.1, 1), xs);
          if (d.mode.includes("n")) tp = snap(cl(tp + dy, 0, bt - 0.1), ys);
          if (d.mode.includes("s")) bt = snap(cl(bt + dy, tp + 0.1, 1), ys);
          x = l; y = tp; w = rt - l; h = bt - tp;
        }
        n[k] = { x: r3(x), y: r3(y), w: r3(w), h: r3(h) };
        return n;
      });
    };
    const up = () => { drag.current = null; };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
  }, [CW, CH]);
  const start = (who: "mat" | "cam" | "circle", mode: string) => (e: React.PointerEvent) => { e.preventDefault(); e.stopPropagation(); drag.current = { who, mode, sx: e.clientX, sy: e.clientY, o: t }; };
  const handle = (who: "mat" | "cam" | "circle", mode: string, st: React.CSSProperties) => (
    <span onPointerDown={start(who, mode)} style={{ position: "absolute", width: 12, height: 12, borderRadius: 3, background: "#fff", border: "2px solid #14b8c9", cursor: `${mode}-resize`, ...st }} />
  );
  const boxEl = (k: "mat" | "cam", b: B, label: string, col: string) => (
    <div onPointerDown={start(k, "move")} style={{ position: "absolute", left: b.x * CW, top: b.y * CH, width: b.w * CW, height: b.h * CH, boxSizing: "border-box", border: `2px solid ${col}`, borderRadius: 4, background: `${col}22`, cursor: "move", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 12.5, fontWeight: 700, userSelect: "none" }}>
      {label}
      {handle(k, "nw", { left: -1, top: -1 })}{handle(k, "ne", { right: -1, top: -1 })}{handle(k, "sw", { left: -1, bottom: -1 })}{handle(k, "se", { right: -1, bottom: -1 })}
    </div>
  );
  const kind = t.circle ? "circle" : "box";
  const seg = (on: boolean): React.CSSProperties => ({ flex: 1, height: 32, borderRadius: 7, border: "none", background: on ? "#38383e" : "transparent", color: on ? "#fff" : "#8b8b93", fontSize: 13, fontWeight: 700, cursor: "pointer" });
  const save = () => {
    const desc = t.circle ? "자료 화면 가득 · 메인 영상은 동그라미" : "자료 칸 · 메인 영상 칸 직접 정함";
    onSave({ id: init?.id || `my-${Date.now().toString(36)}`, name: name.trim() || `내 템플릿 ${count + 1}`, desc, ratio, ...(t.circle ? { circle: t.circle } : { mat: t.mat, cam: t.cam }) });
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, borderRadius: 12, background: "#17171a", border: "1px solid #2a2a2f" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 14.5, fontWeight: 700, color: C.text, flex: 1 }}>{init ? "내 템플릿 고치기" : "내 템플릿 만들기"} · {ratio}</span>
      </div>
      <div style={{ display: "flex", gap: 4, padding: 3, borderRadius: 9, background: "#1c1c20" }}>
        {STARTS[ratio].map((s0) => <button key={s0.name} type="button" onClick={() => setT(s0.t)} style={seg(false)}>{s0.name}</button>)}
      </div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <div ref={ref} style={{ position: "relative", width: CW, height: CH, background: "#0e0e10", borderRadius: 6, outline: "1px solid #2a2a2f", overflow: "hidden", touchAction: "none" }}>
          {kind === "box" && t.mat && boxEl("mat", t.mat, "자료", "#7a8cff")}
          {kind === "box" && t.cam && boxEl("cam", t.cam, "메인 영상", "#14b8c9")}
          {kind === "circle" && (
            <>
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9aa3ff", fontSize: 12.5, fontWeight: 700, border: "2px solid #7a8cff", borderRadius: 4, background: "#7a8cff22", boxSizing: "border-box" }}>자료 (화면 가득)</div>
              {t.circle && (() => {
                const dpx = t.circle.d * Math.min(CW, CH);
                return (
                  <div onPointerDown={start("circle", "move")} style={{ position: "absolute", left: t.circle.x * CW - dpx / 2, top: t.circle.y * CH - dpx / 2, width: dpx, height: dpx, borderRadius: "50%", border: "2px solid #14b8c9", background: "#14b8c933", cursor: "move", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 11.5, fontWeight: 700, userSelect: "none" }}>
                    메인
                    {handle("circle", "se", { right: dpx * 0.1, bottom: dpx * 0.1 })}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      </div>
      <div style={{ fontSize: 12, color: C.sub, lineHeight: 1.5 }}>칸을 끌어 옮기고, 모서리를 끌어 크기를 바꿔요. 가장자리와 가운데에 저절로 붙어요.</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 40, fontSize: 13, color: C.sub }}>이름</span>
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} style={{ ...input, flex: 1, height: 36, padding: "0 10px", fontSize: 14 }} />
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" onClick={onCancel} style={{ height: 36, padding: "0 16px", borderRadius: 8, border: "1px solid #3a3a40", background: "transparent", color: C.text, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>취소</button>
        <button type="button" onClick={save} style={{ height: 36, padding: "0 18px", borderRadius: 8, border: "none", background: "#14b8c9", color: "#fff", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>저장</button>
      </div>
    </div>
  );
}

export default function CamTplPanel({ cur, ratio, onPick, onClose }: { cur: string | null; ratio: string; onPick: (id: string | null, def?: CamTpl) => void; onClose: () => void }) {
  const [mine, setMine] = useState<CamTpl[]>(() => getMyTpls());
  const [tab, setTab] = useState<R2>(ratio === "9:16" ? "9:16" : "16:9");
  const [making, setMaking] = useState<CamTpl | "new" | null>(null);
  const putMine = (list: CamTpl[]) => { setMine(list); saveMyTpls(list); };
  const row = (t: CamTpl | null, my?: boolean) => {
    const on = (t?.id || null) === cur;
    const okRatio = !my || t?.ratio === ratio || (!t?.ratio && ratio === "16:9");
    return (
      <div key={t?.id || "none"} className="gsv-tplrow" style={{ position: "relative" }}>
        <button type="button" disabled={!okRatio} title={okRatio ? undefined : `${t?.ratio} 영상에서 쓸 수 있어요`} onClick={() => onPick(t?.id || null, my && t ? t : undefined)}
          onMouseEnter={(e) => { if (!on && okRatio) e.currentTarget.style.background = "#1f1f23"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          style={{ display: "flex", gap: 14, alignItems: "center", width: "100%", padding: 10, borderRadius: 10, border: `1px solid ${on ? "#14b8c9" : "#2a2a2f"}`, background: "transparent", color: C.text, cursor: okRatio ? "pointer" : "default", textAlign: "left", opacity: okRatio ? 1 : 0.45 }}>
          <span style={{ width: 128, display: "flex", justifyContent: "center", flexShrink: 0 }}><LayoutLine t={t} w={128} on={on} ratio={my ? t?.ratio : "16:9"} /></span>
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, color: on ? "#14b8c9" : C.text }}>{t ? t.name : "템플릿 없음"}</span>
            <span style={{ display: "block", fontSize: 12.5, color: C.sub, marginTop: 4, lineHeight: 1.5 }}>{t ? t.desc : "얹은 그대로 — 배치를 저절로 바꾸지 않아요"}</span>
          </span>
        </button>
        {my && t && (
          <span className="gsv-tplact" style={{ position: "absolute", top: 8, right: 8, display: "flex", gap: 4 }}>
            <button type="button" title="고치기" onClick={() => setMaking(t)} style={miniBtn}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            </button>
            <button type="button" title="지우기" onClick={() => { if (confirm(`"${t.name}" 템플릿을 지울까요?`)) putMine(mine.filter((x) => x.id !== t.id)); }} style={{ ...miniBtn, color: "#ff6b6b" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
            </button>
          </span>
        )}
      </div>
    );
  };
  const list = mine.filter((t) => (t.ratio || "16:9") === tab);
  const seg = (on: boolean): React.CSSProperties => ({ height: 28, padding: "0 12px", borderRadius: 7, border: "none", background: on ? "#38383e" : "transparent", color: on ? "#fff" : "#8b8b93", fontSize: 12.5, fontWeight: 700, cursor: "pointer" });
  return (
    <Side title="템플릿" onClose={onClose}>
      <style>{`.gsv-tplact{opacity:0;transition:opacity .12s}.gsv-tplrow:hover .gsv-tplact{opacity:1}`}</style>
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }}>
        <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.6, marginBottom: 4 }}>
          녹화 세팅과 같은 화면 배치예요. 메인 영상이 카메라 자리, 그 위에 얹은 사진·영상(자료)이 모니터 자리예요. 자료가 없는 구간은 메인 영상이 화면 가득 나와요.
        </div>
        {row(null)}
        {CAM_TPLS.map((t) => row(t))}
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: C.text, flex: 1 }}>내 템플릿</span>
          <span style={{ display: "flex", gap: 2, padding: 3, borderRadius: 9, background: "#1c1c20" }}>
            {(["16:9", "9:16"] as R2[]).map((r) => <button key={r} type="button" onClick={() => { setTab(r); setMaking(null); }} style={seg(tab === r)}>{r}</button>)}
          </span>
        </div>
        {making ? (
          <MyTplMaker key={typeof making === "string" ? `new-${tab}` : making.id} ratio={typeof making === "string" ? tab : ((making.ratio as R2) || "16:9")} init={typeof making === "string" ? undefined : making} count={mine.length}
            onCancel={() => setMaking(null)}
            onSave={(nt) => {
              const has = mine.some((x) => x.id === nt.id);
              putMine(has ? mine.map((x) => (x.id === nt.id ? nt : x)) : [...mine, nt]);
              setMaking(null);
              if (cur === nt.id || (!has && (nt.ratio === ratio))) onPick(nt.id, nt); // 새로 만든 것은 바로 넣고, 쓰던 것을 고치면 다시 깐다
            }} />
        ) : (
          <>
            {list.map((t) => row(t, true))}
            {!list.length && <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>{tab} 영상에 쓸 배치를 직접 정해 두세요. 자료 칸과 메인 영상 칸을 끌어서 정해요.</div>}
            <button type="button" onClick={() => setMaking("new")}
              style={{ height: 44, borderRadius: 10, border: "1px dashed #3a3a40", background: "transparent", color: C.text, fontSize: 13.5, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              <span style={{ fontSize: 17, color: "#14b8c9" }}>+</span> {tab} 내 템플릿 만들기
            </button>
          </>
        )}
      </div>
    </Side>
  );
}
const miniBtn: React.CSSProperties = { width: 26, height: 26, borderRadius: 6, border: "1px solid #3a3a40", background: "#1c1c20", color: "#d6d6dc", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 };
