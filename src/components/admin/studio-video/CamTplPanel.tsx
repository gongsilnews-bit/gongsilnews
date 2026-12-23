"use client";
/**
 * 편집기 왼쪽 [템플릿] 칸 (2026-12-23 사장님) — 녹화 세팅 1~5 와 같은 화면 배치. 메인 영상 = 카메라 자리, 얹은 자료 = 모니터 자리
 *  LayoutSample — 배치 견본 그림 (영상 만들기 창 유튜브 템플릿 칸에도)
 */
import { C } from "./ui";
import { Side } from "./Panels";
import { CAM_TPLS, type CamTpl } from "./camLayout";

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

export default function CamTplPanel({ cur, onPick, onClose }: { cur: string | null; onPick: (id: string | null) => void; onClose: () => void }) {
  const row = (t: CamTpl | null) => {
    const on = (t?.id || null) === cur;
    return (
      <button key={t?.id || "none"} type="button" onClick={() => onPick(t?.id || null)}
        style={{ display: "flex", gap: 12, alignItems: "center", width: "100%", padding: 10, borderRadius: 8, border: `1.5px solid ${on ? C.accent : C.line}`, background: on ? C.accentDim : C.card, color: C.text, cursor: "pointer", textAlign: "left" }}>
        <LayoutSample t={t} w={140} />
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14.5, fontWeight: 800 }}>{t ? t.name : "템플릿 없음"}</span>
          <span style={{ display: "block", fontSize: 12.5, color: C.sub, marginTop: 4, lineHeight: 1.5 }}>{t ? t.desc : "얹은 그대로 — 배치를 저절로 바꾸지 않아요"}</span>
        </span>
      </button>
    );
  };
  return (
    <Side title="템플릿" onClose={onClose}>
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }}>
        <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.6 }}>
          녹화 세팅과 같은 화면 배치예요. 메인 영상이 카메라 자리, 그 위에 얹은 사진·영상(자료)이 모니터 자리예요. 자료가 없는 구간은 메인 영상이 화면 가득 나와요.
        </div>
        {CAM_TPLS.map((t) => row(t))}
        {row(null)}
      </div>
    </Side>
  );
}
