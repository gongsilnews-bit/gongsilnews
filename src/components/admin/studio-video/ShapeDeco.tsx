"use client";

// 미리보기 — 모양 테두리·그림자 (굽기와 같은 그림 함수 drawShapeDeco 로 그린다, 2026-12-23)
import React, { useEffect, useRef } from "react";
import { SHAPES, drawShapeDeco, hasShape, hasShapeDeco, shapePath, shapeShadowPx, type ShapeLook } from "./shapes";

/** 모양 가림 — CSS clip-path (w×h 칸 기준) */
export const shapeClip = (o: ShapeLook | null | undefined, w: number, h: number): string | undefined =>
  o && hasShape(o) ? `path('${shapePath(o.shape, w, h)}')` : undefined;

/** w×h 칸 위에 테두리·그림자 — 미리보기 화면 크기 W×H (굽기와 같은 비율) */
export function ShapeDeco({ o, w, h, W, H }: { o: ShapeLook; w: number; h: number; W: number; H: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pad = o.shapeShadow ? shapeShadowPx(W, H) * 3 : 2;
  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const key = `${o.shape}|${o.shapeLine}|${o.shapeColor}|${o.shapeShadow}|${Math.round(w)}|${Math.round(h)}|${W}|${H}`;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    g.scale(dpr, dpr);
    drawShapeDeco(g, o, w, h, pad, W, H);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, dpr]);
  if (!hasShapeDeco(o)) return null;
  return (
    <canvas ref={ref} width={Math.ceil((w + pad * 2) * dpr)} height={Math.ceil((h + pad * 2) * dpr)}
      style={{ position: "absolute", left: -pad, top: -pad, width: w + pad * 2, height: h + pad * 2, pointerEvents: "none" }} />
  );
}

/** 모양 고르기 칸 — 클립 화면·사진 레이어 오른쪽 속성에서 같이 쓴다 */
export function ShapePicker({ value, onChange, C, FONT }: { value: ShapeLook; onChange: (patch: ShapeLook) => void; C: Record<string, string>; FONT: string }) {
  const cur = value.shape || "rect";
  const line = Number(value.shapeLine) || 0;
  const COLORS = ["#FFFFFF", "#111111", "#FFD400", "#2563EB", "#E11D48", "#22C55E"];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
        {SHAPES.map((x) => (
          <button key={x.id} type="button" title={x.label} onClick={() => onChange({ shape: x.id === "rect" ? undefined : x.id })}
            style={{ height: 52, borderRadius: 6, border: `1px solid ${cur === x.id ? C.accent : C.line2}`, background: cur === x.id ? C.accentDim : "transparent", color: C.text, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, fontFamily: FONT, padding: 0 }}>
            <svg width={30} height={22} viewBox="0 0 30 22"><path d={shapePath(x.id, 30, 22)} fill="currentColor" opacity={0.85} /></svg>
            <span style={{ fontSize: 11, color: C.sub, fontWeight: 700 }}>{x.label}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: C.text }}>
        <span style={{ width: 56 }}>테두리</span>
        <input type="range" min={0} max={30} step={1} value={line} onChange={(e) => onChange({ shapeLine: Number(e.target.value) || undefined })} style={{ flex: 1, accentColor: C.accent }} />
        <span style={{ width: 28, textAlign: "right", color: C.sub }}>{line}</span>
      </div>
      {line > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 56, fontSize: 13, fontWeight: 700, color: C.text }}>색</span>
          {COLORS.map((c) => (
            <button key={c} type="button" onClick={() => onChange({ shapeColor: c })} title={c}
              style={{ width: 22, height: 22, borderRadius: 11, background: c, border: `2px solid ${(value.shapeColor || "#FFFFFF").toUpperCase() === c ? C.accent : C.line2}`, cursor: "pointer", padding: 0 }} />
          ))}
          <input type="color" value={value.shapeColor || "#FFFFFF"} onChange={(e) => onChange({ shapeColor: e.target.value })} style={{ width: 26, height: 24, border: 0, padding: 0, background: "transparent", cursor: "pointer" }} />
        </div>
      )}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: C.text, cursor: "pointer" }}>
        <input type="checkbox" checked={Boolean(value.shapeShadow)} onChange={(e) => onChange({ shapeShadow: e.target.checked || undefined })} style={{ width: 16, height: 16, accentColor: C.accent }} />
        그림자
      </label>
    </div>
  );
}
