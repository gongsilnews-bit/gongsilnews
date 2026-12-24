// 화면 모양 (2026-12-23 사장님: "도형 모양도 — 동그라미 네모 방사형 등등")
//  클립 화면(메인 사진·영상)과 위에 얹은 사진에 쓴다. 미리보기(CSS clip-path)·웹 굽기(Path2D)·앱 굽기(가림 PNG)가 모두 이 경로 하나를 쓴다.
//  동그라미·육각형·별·방사형·하트는 그림 가운데 정사각(짧은 변)에 맞춘다 — 가로 사진이면 가운데만 남는다.

export type ShapeId = "rect" | "round" | "circle" | "pill" | "hexagon" | "star" | "burst" | "heart";

export const SHAPES: { id: ShapeId; label: string }[] = [
  { id: "rect", label: "네모" },
  { id: "round", label: "둥근 네모" },
  { id: "circle", label: "동그라미" },
  { id: "pill", label: "알약" },
  { id: "hexagon", label: "육각형" },
  { id: "star", label: "별" },
  { id: "burst", label: "방사형" },
  { id: "heart", label: "하트" },
];

/** 모양 값 — 클립·사진 레이어에 같은 이름으로 */
export type ShapeLook = {
  shape?: ShapeId;
  /** 테두리 두께 — 완성 영상 짧은 변 1080 기준 px (0 = 없음) */
  shapeLine?: number;
  shapeColor?: string;
  shapeShadow?: boolean;
};

export const hasShape = (o?: ShapeLook | null) => Boolean(o && o.shape && o.shape !== "rect");
export const hasShapeDeco = (o?: ShapeLook | null) => Boolean(o && (Number(o.shapeLine) > 0 || o.shapeShadow));

const f = (n: number) => +n.toFixed(2);

/** 모양이 실제로 보이는 칸 — 동그라미·별 등은 가운데 정사각, 나머지는 칸 전체. 양쪽에서 들어간 만큼(px) */
export function shapeInset(id: ShapeId | undefined, w: number, h: number): { x: number; y: number } {
  if (!id || id === "rect" || id === "round" || id === "pill") return { x: 0, y: 0 };
  const s = Math.min(w, h);
  return { x: (w - s) / 2, y: (h - s) / 2 };
}

/** 가로 w × 세로 h 칸 안의 모양 경로 (SVG path, 0~w · 0~h) */
export function shapePath(id: ShapeId | undefined, w: number, h: number): string {
  const s = Math.min(w, h);
  const cx = w / 2, cy = h / 2;
  const poly = (pts: [number, number][]) => "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L") + " Z";
  const rr = (r: number) => {
    r = Math.min(r, w / 2, h / 2);
    return `M${f(r)} 0 H${f(w - r)} A${f(r)} ${f(r)} 0 0 1 ${f(w)} ${f(r)} V${f(h - r)} A${f(r)} ${f(r)} 0 0 1 ${f(w - r)} ${f(h)} H${f(r)} A${f(r)} ${f(r)} 0 0 1 0 ${f(h - r)} V${f(r)} A${f(r)} ${f(r)} 0 0 1 ${f(r)} 0 Z`;
  };
  const ring = (n: number, ro: number, ri: number, rot = -Math.PI / 2) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? ri : ro;
      const a = rot + (i * Math.PI) / n;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return poly(pts);
  };
  switch (id) {
    case "round": return rr(s * 0.12);
    case "pill": return rr(s / 2);
    case "circle": {
      const r = s / 2;
      return `M${f(cx - r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)} Z`;
    }
    case "hexagon": {
      const r = s / 2;
      return poly(Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3; return [cx + r * Math.cos(a), cy + r * Math.sin(a) * 0.98] as [number, number]; }));
    }
    case "star": return ring(5, s / 2, s * 0.2);
    case "burst": return ring(14, s / 2, s * 0.39);
    case "heart": {
      // 정사각 s 안 하트 (0~1 좌표를 키운다)
      const x0 = cx - s / 2, y0 = cy - s / 2;
      const P = (x: number, y: number) => `${f(x0 + x * s)} ${f(y0 + y * s)}`;
      return `M${P(0.5, 0.95)} C${P(0.12, 0.68)} ${P(0, 0.42)} ${P(0.06, 0.25)} C${P(0.14, 0.04)} ${P(0.42, 0.02)} ${P(0.5, 0.22)} C${P(0.58, 0.02)} ${P(0.86, 0.04)} ${P(0.94, 0.25)} C${P(1, 0.42)} ${P(0.88, 0.68)} ${P(0.5, 0.95)} Z`;
    }
    default: return `M0 0 H${f(w)} V${f(h)} H0 Z`;
  }
}

/** 테두리 두께(px) — 완성 영상 W×H 에서 */
export const shapeLinePx = (o: ShapeLook, W: number, H: number) => Math.max(0, Number(o.shapeLine) || 0) * (Math.min(W, H) / 1080);
/** 그림자 넓이(px) — 완성 영상 W×H 에서 */
export const shapeShadowPx = (W: number, H: number) => Math.round(Math.min(W, H) * 0.022);

/** 테두리·그림자 그림 — 모양 바깥 그림자 + 테두리만 (안쪽은 비움). pad 만큼 사방으로 크게 (앱·웹 굽기 공통) */
export function drawShapeDeco(g: CanvasRenderingContext2D, o: ShapeLook, w: number, h: number, pad: number, W: number, H: number) {
  const P = new Path2D(shapePath(o.shape, w, h));
  g.save();
  g.translate(pad, pad);
  if (o.shapeShadow) {
    const b = shapeShadowPx(W, H);
    g.save();
    g.shadowColor = "rgba(0,0,0,0.55)";
    g.shadowBlur = b;
    g.shadowOffsetY = b * 0.35;
    g.fillStyle = "#000";
    g.fill(P);
    g.restore();
    g.save();
    g.globalCompositeOperation = "destination-out";
    g.fill(P);
    g.restore();
  }
  const lw = shapeLinePx(o, W, H);
  if (lw > 0) {
    g.save();
    g.clip(P); // 테두리는 모양 안쪽으로 (그림 크기 그대로)
    g.lineJoin = "round";
    g.lineWidth = lw * 2;
    g.strokeStyle = o.shapeColor || "#FFFFFF";
    g.stroke(P);
    g.restore();
  }
  g.restore();
}

/** 앱 굽기용 — 가림 PNG(흰 모양·검은 바탕)와 테두리·그림자 PNG 를 data URL 로 */
export function shapePngs(o: ShapeLook, w: number, h: number, W: number, H: number): { mask: string; deco: string; pad: number } {
  const m = document.createElement("canvas");
  m.width = Math.max(2, Math.round(w));
  m.height = Math.max(2, Math.round(h));
  const g = m.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, m.width, m.height);
  g.fillStyle = "#fff";
  g.fill(new Path2D(shapePath(o.shape, m.width, m.height)));
  const pad = o.shapeShadow ? shapeShadowPx(W, H) * 3 : 2;
  const d = document.createElement("canvas");
  d.width = m.width + pad * 2;
  d.height = m.height + pad * 2;
  drawShapeDeco(d.getContext("2d")!, o, m.width, m.height, pad, W, H);
  return { mask: m.toDataURL("image/png"), deco: d.toDataURL("image/png"), pad };
}
