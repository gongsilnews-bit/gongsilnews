"use client";

// 타임라인 편집 (프리미어·캡컷처럼, 2026-10-20 사장님) — 텍스트 편집과 같은 프로젝트를 트랙으로 본다 (회의 10-19 A안·10장)
//  트랙: 맨 위 자막 줄 (프리미어 C1 처럼, 칸막이) · V3·V2… = 올린 영상·사진·스티커·글자 (위일수록 앞) · V1 = 메인 클립 (자석)
//  A 트랙: A1 = 메인 영상 소리 · A2 = AI 목소리 · A3… = 배경 음악·효과음·올린 영상 소리
//  모든 것은 누르면 고른다 (Ctrl = 더하기, 빈 곳을 끌면 네모로 여러 개). 끌면 좌우 = 시간, 위아래 = 트랙
//  전문가용이라 작고 촘촘하게 (텍스트 편집과 달리 12px 글자, 마우스를 올리면 이름표)
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Clip, Ease, Keyframe, Layer, Project, VolKf } from "./types";
import { DRAG_MEDIA, DRAG_STICKER, RATIO_SIZE, fmtTime, mediaDrag, volAt } from "./types";
import { animDur, animHas, mixOf } from "./clipAnim";
import { EASES, animLens, animOf, subAnimOf, clipText, easeVal, layerRange, sourceTimeAt, speedOf, zLayers, type FlatItem } from "./timeline";
import { capLines } from "./newsSub";
import { isMate, type Cam } from "./cams";
import { isSticker, layerTitle } from "./Layers";
import { DRAG_TRANS, transDrag, type TransDrop } from "./TransPanel";
import { transLabel, transOf } from "./transitions";
import { loadPeaks } from "./WordDetail";
import { C, FONT, Icon } from "./ui";

/** 타임라인에서 고른 것 — 클립(V1 화면)·레이어·메인텍스트·AI 목소리(A2)·원본 소리(A1)·화면전환 (sub·voice·src·trans 의 id = 클립 id) */
export type Pick = { kind: "clip" | "layer" | "sub" | "voice" | "src" | "trans"; id: string; /** 자막(sub) — 고른 칸 번호들. 없으면 그 클립 칸 모두 (2026-12-25 사장님 "하나 적용하면 다 적용되는거야?") */ lines?: number[] };
export const samePick = (a: Pick, b: Pick) => a.kind === b.kind && a.id === b.id;

export type TimelineTools = {
  /** 동기화한 영상 A·B·C — 어느 화면을 보일지 (2026-12-25 사장님) */
  cams: Cam[];
  camNow: number;
  onCam: (k: number) => void;
  undo: () => void;
  redo: () => void;
  split: () => void;
  trimHere: (side: "l" | "r") => void;
  remove: () => void;
  flip: () => void;
  rotate: () => void;
  key: () => void;
  keyState: { can: boolean; on: boolean };
  magnet: boolean;
  onMagnet: () => void;
  /** 자동 맞춤 — 클립 끝·재생 막대에 붙기 (캡컷 [자동 맞춤], 2026-12-24 자석과 나눔) */
  snap: boolean;
  onSnap: () => void;
  /** 미리보기 축 — 마우스를 올린 자리 화면을 플레이어에 (캡컷처럼) */
  axis: boolean;
  onAxis: () => void;
};

export type TrackOp = "addV" | "addA" | "del" | "rename" | "lock" | "hide";
/** 도구 (프리미어 도구 막대) — 선택 V · 앞으로 트랙 선택 A · 자르기 C · 손 H · 문자 T */
export type TlTool = "v" | "a" | "c" | "h" | "t";

type Props = {
  project: Project;
  items: FlatItem[];
  total: number;
  time: number;
  playing: boolean;
  picks: Pick[];
  tools: TimelineTools;
  /** 도구 줄 맨 앞 (선택·자르기·손·문자 도구 — 캡컷처럼 타임라인 위 한 줄에, 2026-12-24) */
  lead?: React.ReactNode;
  onSeek: (t: number) => void;
  /** 막대 위 키프레임 끌기 — 나타난 때부터 초 */
  onKfMove?: (pk: Pick, from: number, to: number) => void;
  /** 키프레임 오른쪽 클릭 — 가변 속도 / 삭제 */
  onKfEase?: (pk: Pick, t: number, e: Ease) => void;
  onKfDel?: (pk: Pick, t: number) => void;
  onPicks: (list: Pick[], add: boolean) => void;
  onTrimClip: (id: string, side: "l" | "r", dt: number, first: boolean) => void;
  onMoveClip: (id: string, targetId: string, before: boolean) => void;
  /** 레이어 끌기 — 각 레이어 새 시각 [s, e] 과 트랙 (영상 전체 초) */
  onLayersMove: (moves: { id: string; s: number; e: number; track?: number }[], first: boolean) => void;
  onTrack: (op: TrackOp, track: string, arg?: string) => void;
  /** 트랙 사이에 놓기 — 그 자리에 새 트랙을 끼워 넣고 옮긴다 (n = 새 트랙 번호, 그 위 트랙은 한 칸씩 위로) */
  onInsertTrack?: (ids: string[], kind: "v" | "a", n: number) => void;
  /** 자막 줄 막대를 V 트랙에 놓기 — 그 클립 메인텍스트를 그 트랙의 일반 텍스트로 */
  /** 텍스트를 자막 줄로 끌어 올리기 — subBackAt = 돌아갈 자리(없으면 null), onSubBack = 놓기 */
  subBackAt?: (ids: string[], at: number) => { s: number; e: number }[] | null;
  onSubBack?: (ids: string[], at: number) => void;
  onSubDetach?: (clipId: string, track: number, line: number) => void;
  /** 메인텍스트 막대(클립 안 한 줄)를 고름 — 그 줄만 서식을 바꾸게 (n = 그 클립 줄 수) */
  /** "cut" = 재생 막대 바로 뒤에 (클립 중간이면 나누고) */
  onDropMedia: (clipId: string, where: "before" | "after" | "replace" | "cut", raw: string) => void;
  /** 오른쪽 위 트랙(V2…)에 사진·영상 놓기 — 놓은 시각부터 */
  onDropOver: (t: number, track: number, raw: string) => void;
  onDropSticker: (t: number, track?: number) => void;
  tool?: TlTool;
  /** 자르기 도구 — 누른 것을 그 시각에서 나누기 */
  onRazor?: (pk: Pick, t: number) => void;
  /** 연결 해제(link=false) · 연결(link=true) — 메인 클립 화면·소리, 올린 영상·소리 */
  onLink?: (pk: Pick, link: boolean) => void;
  /** 오른쪽 단추 메뉴 (캡컷처럼, 2026-12-24) — 있으면 예전 연결 메뉴 대신 이것 */
  onMenu?: (pk: Pick, x: number, y: number) => void;
  /** 미리보기 축 — 마우스 자리 시각 (null = 나감) */
  onHover?: (t: number | null) => void;
  /** [전환] 탭에서 끌어 클립 사이에 놓기 — clipId = 경계 뒤 클립 */
  onDropTrans?: (clipId: string, d: TransDrop) => void;
  /** 전환 막대 끝 끌기 — 길이 (경계 앞뒤 같은 길이, half 초). audio = 크로스페이드 */
  onTransLen?: (clipId: string, half: number, audio: boolean, first: boolean) => void;
  /** 트랙 높이 (끌기·두 번 누르기) */
  onTrackH?: (track: string, h: number, first: boolean) => void;
  /** 소리 크기 선 — 조각 전체(volume) 또는 키프레임(volKf, null = 지우기). target.kind: clip(A1·A2) · layer */
  onVol?: (target: { kind: "clip" | "layer"; id: string }, patch: { volume?: number; volKf?: VolKf[] | null }, first: boolean) => void;
  /** 문자 도구 — 누른 V 트랙·시각에 글자 */
  onAddText?: (t: number, track: number) => void;
  /** 클립 두 번 누르기 — 텍스트 편집의 그 클립으로 (단어 편집) */
  onOpenText: (clipId: string) => void;
};

const HEAD = 180; // 트랙 머리 — 아이콘만, 캡컷처럼 넉넉하게 (2026-12-24 사장님 "왼쪽도 좀 크게" → "여기 좀 넓게" 180)
const RULER = 24;
const SUB_GAP = 6; // 자막 줄과 V 트랙 사이 칸막이
const H_V = 46; // 위 V 트랙 — 영상·사진은 메인처럼 그림 띠가 보이게 (캡컷처럼, 2026-12-24 사장님 "영상은 이렇게 나와야 해")
const H_SUB = 28;
const H_V1 = 68; // 메인 — 캡컷처럼 크게, 썸네일이 줄지어
const H_A = 38; // A1·A2
const H_A3 = 32; // A3…
// 2026-12-24 사장님 "조금만 더 크게, 잘 안 집혀" — 줄마다 6~8px 키움
const DEF_H: Record<string, number> = { v: H_V, sub: H_SUB, v1: H_V1, a1: H_A, a2: H_A, a: H_A3 };
const WIDE_A = 46; // 소리 트랙이 이만큼 넓으면 소리 크기 선을 보인다
const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
// 캡컷처럼 — 글자 주황 · 그래픽 보라 · 사진 청록 · 영상 파랑 · 음악 초록 (2026-12-24)
const COL = { text: "#c2742a", sticker: "#8b5cf6", image: "#0e9aa5", video: "#2f6fc0", sub: "#b98a2a", music: "#1f8f5c", sfx: "#c25a2b", voice: "#3567b5", source: "#12807a", main: "#0fb3bd" };
const FS = 11.5; // 글자 크기 (전문가용)
// 면도칼 커서 — 칼날 끝(왼쪽 아래)이 누르는 자리
const RAZOR_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M15.5 2.5l6 6L8.5 21.5l-6-6z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 11.5l2.5 2.5" stroke="#111" stroke-width="1.6" stroke-linecap="round"/><path d="M1 23l3-3" stroke="#111" stroke-width="1.6" stroke-linecap="round"/></svg>')}") 1 23, crosshair`;
const TOOL_CURSOR: Record<TlTool, string> = { v: "default", a: "e-resize", c: RAZOR_CURSOR, h: "grab", t: "text" };

const tlabel = (t: number, step: number) => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return step < 1 ? `${m}:${s.toFixed(1).padStart(4, "0")}` : `${m}:${String(Math.round(s)).padStart(2, "0")}`;
};

/* ── 소리 파형 ── */
const voiceCache = new Map<string, Promise<number[] | null>>();
export function voicePeaks(url: string): Promise<number[] | null> {
  let p = voiceCache.get(url);
  if (!p) {
    p = fetch(url).then((r) => r.arrayBuffer()).then((buf) => {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      return ctx.decodeAudioData(buf).then((ab) => {
        void ctx.close();
        const d = ab.getChannelData(0);
        const per = Math.max(1, Math.floor(ab.sampleRate / 100));
        const out: number[] = [];
        for (let i = 0; i < d.length; i += per) {
          let m = 0;
          for (let j = i; j < i + per && j < d.length; j++) m = Math.max(m, Math.abs(d[j]));
          out.push(Math.min(1, m * 1.4));
        }
        return out;
      });
    }).catch(() => null);
    voiceCache.set(url, p);
  }
  return p;
}
/** 클립 소리 파형 — kind: voice(AI 목소리) / src(원본 영상 소리) */
function useWave(project: Project, clip: Clip, dur: number, kind: "voice" | "src"): number[] | null {
  const [w, setW] = useState<number[] | null>(null);
  const key = `${kind}|${clip.id}|${clip.voice?.url || ""}|${clip.voice?.o || 0}|${clip.src?.asset || ""}|${clip.src?.s}|${clip.src?.e}|${dur.toFixed(2)}|${(clip.words || []).filter((x) => x.del).length}|${(clip.cuts || []).length}`;
  useEffect(() => {
    let dead = false;
    const N = Math.max(8, Math.min(600, Math.round(dur * 20)));
    if (kind === "voice" && clip.voice?.url) {
      voicePeaks(clip.voice.url).then((pk) => {
        if (dead || !pk) return;
        const out: number[] = [];
        const vo = Number(clip.voice!.o) || 0;
        const span = Math.min(dur * speedOf(clip, project.settings), clip.voice!.duration || 1);
        for (let i = 0; i < N; i++) {
          const a = Math.floor((vo + (i / N) * span) * 100), b = Math.max(a + 1, Math.floor((vo + ((i + 1) / N) * span) * 100));
          let m = 0;
          for (let j = a; j < b && j < pk.length; j++) m = Math.max(m, pk[j]);
          out.push(m);
        }
        setW(out);
      }).catch(() => {});
    } else if (kind === "src" && clip.src && project.assets[clip.src.asset]?.hasAudio) {
      loadPeaks(project, clip.src.asset).then((pk) => {
        if (dead) return;
        const out: number[] = [];
        for (let i = 0; i < N; i++) {
          const t0 = sourceTimeAt(clip, (i / N) * dur), t1 = sourceTimeAt(clip, ((i + 1) / N) * dur);
          const a = Math.floor(t0 * pk.rate), b = Math.max(a + 1, Math.floor(t1 * pk.rate));
          let m = 0;
          for (let j = a; j < b && j < pk.arr.length; j++) m = Math.max(m, pk.arr[j]);
          out.push(m / 255);
        }
        setW(out);
      }).catch(() => {});
    } else void Promise.resolve().then(() => { if (!dead) setW(null); });
    return () => { dead = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return w;
}
function Wave({ data, color, height }: { data: number[]; color: string; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = color;
    const w = cv.width / data.length;
    data.forEach((v, i) => {
      const h = Math.max(1, v * cv.height * 0.9);
      g.fillRect(i * w, (cv.height - h) / 2, Math.max(1, w - 0.5), h);
    });
  }, [data, color]);
  return <canvas ref={ref} width={Math.max(8, data.length * 2)} height={height} style={{ width: "100%", height: "100%", display: "block" }} />;
}
/* ── 소리 크기 선 (프리미어 고무줄처럼, 2026-10-25 사장님) — 소리 트랙을 넓히면 보인다
 *  선을 위아래로 끌기 = 크기 · Ctrl+누르기 = 점(키프레임) 넣기 · 점 끌기 = 그 시각 크기 · 점 오른쪽 클릭 = 빼기
 *  위치는 dB 로 (−40 ~ +6dB, 0dB = 원래 크기는 위쪽 1/8 쯤) */
const DB_MIN = -40, DB_MAX = 6;
const posOfG = (g: number) => (g <= 0.0101 ? 0 : Math.max(0, Math.min(1, (20 * Math.log10(g) - DB_MIN) / (DB_MAX - DB_MIN))));
const gOfPos = (p: number) => (p <= 0.005 ? 0 : Math.pow(10, (p * (DB_MAX - DB_MIN) + DB_MIN) / 20));
const dbText = (g: number) => (g <= 0.0101 ? "−∞ dB" : `${(20 * Math.log10(g)).toFixed(1)} dB`);
const KF_TIP = "studioVideo.kfTip.v1";
/** 노란 안내 — 고른 것에 키프레임이 둘 이상이면 그 위에. [확인]을 누르거나 한 번 써 보면 다시 안 뜬다 (캡컷, 2026-12-25 사장님) */
function KfTip({ pk, onDone }: { pk: string; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const step = () => {
      id = requestAnimationFrame(step);
      const el = box.current; if (!el) return;
      const ms = [...document.querySelectorAll<HTMLElement>(`[data-pk="${pk}"] [data-kfown=""]`)], area = document.querySelector<HTMLElement>("[data-tlscroll]"), hz = area?.getBoundingClientRect(), vt = area?.parentElement?.getBoundingClientRect();
      const m = ms.find((z) => z.dataset.kfat) || ms[ms.length - 1], r = m?.getBoundingClientRect();
      const ok = Boolean(r && ms.length > 1 && (!hz || (r.left + 10 > hz.left && r.left + 10 < hz.right)) && (!vt || (r.top > vt.top && r.bottom < vt.bottom)));
      el.style.visibility = ok ? "visible" : "hidden";
      if (!ok || !r) return;
      const cx = r.left + r.width / 2, w = el.offsetWidth, left = Math.max(8, Math.min(window.innerWidth - w - 8, cx - w / 2));
      el.style.left = `${left}px`; el.style.top = `${r.top - el.offsetHeight - 10}px`; el.style.setProperty("--a", `${cx - left - 7}px`);
    };
    step();
    return () => cancelAnimationFrame(id);
  }, [pk]);
  return createPortal(
    <div ref={box} data-kftip="" onPointerDown={(e) => e.stopPropagation()} style={{ position: "fixed", left: 0, top: 0, visibility: "hidden", zIndex: 70, width: 206, boxSizing: "border-box", padding: "11px 12px 8px", borderRadius: 8, background: "#f5c81f", color: "#1a1a1a", fontSize: 13, lineHeight: 1.45, fontWeight: 500, fontFamily: FONT, wordBreak: "keep-all", boxShadow: "0 6px 18px rgba(0,0,0,.45)" }}>
      키프레임을 마우스 오른쪽 버튼으로 클릭해 가변 속도 애니메이션을 만드세요
      <div style={{ textAlign: "right", marginTop: 4 }}><button type="button" onClick={onDone} style={{ padding: "3px 4px", border: 0, background: "transparent", color: "#1a1a1a", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>확인</button></div>
      <span style={{ position: "absolute", left: "var(--a)", bottom: -7, width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: "8px solid #f5c81f" }} />
    </div>, document.body);
}
/** 속도 모양 그림 */
const easePath = (e: Ease) => Array.from({ length: 13 }, (_, i) => `${i ? "L" : "M"}${(2 + (i / 12) * 18).toFixed(1)} ${(14 - easeVal(e, i / 12) * 12).toFixed(1)}`).join("");

function KfMarks({ kf, more, start, dur, now, x, per, top, onGo, onMove, onMenu, vol }: { /** 볼륨 키프레임 (소리 부분에 조금 작게) */ vol?: boolean; onMenu?: (t: number, x: number, y: number) => void; kf?: { t: number }[]; more?: Record<string, [number, number][]>; start: number; dur: number; now: number; x: (t: number) => number; per: number; top: number | string; onGo: (t: number) => void; onMove?: (from: number, to: number) => void }) {
  const [drag, setDrag] = useState<{ t: number; to: number } | null>(null);
  const own = new Set((kf || []).map((k) => k.t)), all = [...own];
  for (const l of Object.values(more || {})) for (const [t] of l) if (!all.some((z) => Math.abs(z - t) < 0.5 / 30)) all.push(t);
  all.sort((a, b) => a - b);
  // 모션 추적처럼 빽빽한 점은 겹치지 않을 만큼만
  let last = -1e9;
  const show = all.filter((t) => { if (t > dur + 0.02) return false; const at = Math.abs(t - now) < 0.5 / 30; if ((t - last) * per < 13 && !at) return false; last = t; return true; });
  return <>{show.map((t) => {
    const tt = drag?.t === t ? drag.to : t, at = Math.abs(tt - now) < 0.5 / 30;
    return (
      <span key={t} data-kfmark={t} data-kfown={onMenu && own.has(t) ? (vol ? "vol" : "") : undefined} data-kfat={at ? "1" : undefined} title={`${vol ? "볼륨 " : ""}키프레임 ${tt.toFixed(2)}초`}
        onContextMenu={onMenu && own.has(t) ? (e) => { e.preventDefault(); e.stopPropagation(); onMenu(t, e.clientX, e.clientY); } : undefined} onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const x0 = e.clientX; let to = t, moved = false;
        const mv = (ev: PointerEvent) => { if (!onMove || !own.has(t) || (!moved && Math.abs(ev.clientX - x0) < 4)) return; moved = true; to = Math.max(0, Math.min(dur, t + (ev.clientX - x0) / per)); setDrag({ t, to }); };
        const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setDrag(null); if (moved) onMove!(t, to); onGo(start + to + 0.0005); };
        window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
      }} style={{ position: "absolute", left: Math.max(4, Math.min(x(start + dur) - 24, x(start + tt) - 10)), top, width: 20, height: 20, marginTop: -10, color: at ? "#00c8d4" : "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", zIndex: 3, filter: "drop-shadow(0 0 1px #000) drop-shadow(0 0 1px #000)" }}><Icon name="diamondFill" size={vol ? 15 : 18} /></span>
    );
  })}</>;
}
function VolLine({ width, height, dur, gain, kf, onChange }: { width: number; height: number; dur: number; gain: number; kf?: VolKf[]; onChange: (patch: { volume?: number; volKf?: VolKf[] | null }, first: boolean) => void }) {
  const [tip, setTip] = useState<{ x: number; y: number; t: string } | null>(null);
  const yOf = (g: number) => 3 + (1 - posOfG(g)) * (height - 6);
  const gOfY = (y: number) => +gOfPos(1 - (y - 3) / Math.max(1, height - 6)).toFixed(3);
  const xOf = (t: number) => (t / Math.max(0.001, dur)) * width;
  const pts = kf?.length ? kf : null;
  const line = pts ? [{ t: 0, g: pts[0].g }, ...pts, { t: dur, g: pts[pts.length - 1].g }] : [{ t: 0, g: gain }, { t: dur, g: gain }];
  const local = (e: { clientX: number; clientY: number }, el: Element) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const drag = (e: React.PointerEvent, fn: (x: number, y: number, first: boolean) => void) => {
    e.preventDefault();
    e.stopPropagation();
    const host = (e.currentTarget as Element).closest("svg")!;
    let first = true;
    const go = (ev: { clientX: number; clientY: number }) => { const q = local(ev, host); fn(Math.max(0, Math.min(width, q.x)), Math.max(0, Math.min(height, q.y)), first); first = false; };
    go(e);
    const mv = (ev: PointerEvent) => go(ev);
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", () => { window.removeEventListener("pointermove", mv); setTip(null); }, { once: true });
  };
  // 선 누르기 — Ctrl 이면 점 넣기, 아니면 전체 크기 (점이 있으면 모든 점을 같이 올리고 내림)
  const onLine = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const host = (e.currentTarget as Element).closest("svg")!;
    const q = local(e, host);
    if (e.ctrlKey || e.metaKey) {
      const t = +((q.x / Math.max(1, width)) * dur).toFixed(3);
      const g = +volAt(pts || undefined, t, gain).toFixed(3);
      const next = [...(pts || []), { t, g }].sort((a, b) => a.t - b.t);
      const idx = next.findIndex((p) => p.t === t && p.g === g);
      onChange({ volKf: next }, true);
      return dragPt(e, next, idx, false);
    }
    const g0 = pts ? volAt(pts, (q.x / Math.max(1, width)) * dur, gain) : gain;
    drag(e, (x, y, first) => {
      const g = gOfY(y);
      setTip({ x, y, t: dbText(g) });
      if (!pts) onChange({ volume: g }, first);
      else { const k = g0 > 0.001 ? g / g0 : 1; onChange({ volKf: pts.map((p) => ({ t: p.t, g: +Math.min(2, p.g * k).toFixed(3) })) }, first); }
    });
  };
  const dragPt = (e: React.PointerEvent, base: VolKf[], i: number, first0 = true) => {
    let firstCall = first0;
    drag(e, (x, y) => {
      const lo = i > 0 ? base[i - 1].t + 0.01 : 0, hi = i < base.length - 1 ? base[i + 1].t - 0.01 : dur;
      const t = +Math.max(lo, Math.min(hi, (x / Math.max(1, width)) * dur)).toFixed(3), g = gOfY(y);
      setTip({ x, y, t: `${dbText(g)} · ${t.toFixed(2)}초` });
      onChange({ volKf: base.map((p, k) => (k === i ? { t, g } : p)) }, firstCall);
      firstCall = false;
    });
  };
  const d = line.map((p, i) => `${i ? "L" : "M"}${xOf(p.t).toFixed(1)},${yOf(p.g).toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", zIndex: 2, pointerEvents: "none" }}>
      <path d={d} fill="none" stroke="#fde047" strokeWidth={1.5} pointerEvents="none" />
      <path d={d} fill="none" stroke="transparent" strokeWidth={10} style={{ cursor: "ns-resize", pointerEvents: "stroke" }} onPointerDown={onLine}>
        <title>소리 크기 — 위아래로 끌기 · Ctrl+누르기 = 점 넣기</title>
      </path>
      {(pts || []).map((p, i) => (
        <circle key={i} cx={xOf(p.t)} cy={yOf(p.g)} r={4} fill="#fde047" stroke="#111" strokeWidth={1} style={{ cursor: "move", pointerEvents: "all" }}
          onPointerDown={(e) => { if (e.button === 0) dragPt(e, pts!, i); }}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); const n = pts!.filter((_, k) => k !== i); onChange({ volKf: n.length ? n : null }, true); }}>
          <title>{`${dbText(p.g)} · ${p.t.toFixed(2)}초 — 끌어서 옮기기 · 오른쪽 클릭 = 빼기`}</title>
        </circle>
      ))}
      {tip && <foreignObject x={Math.min(width - 90, tip.x + 6)} y={Math.max(0, tip.y - 22)} width={110} height={20} pointerEvents="none"><div style={{ fontSize: 10.5, fontWeight: 800, color: "#111", background: "#fde047", borderRadius: 3, padding: "1px 5px", display: "inline-block", whiteSpace: "nowrap" }}>{tip.t}</div></foreignObject>}
    </svg>
  );
}

function AudioPiece({ project, it, kind, left, width, height, picked, onDown, children }: { project: Project; it: FlatItem; kind: "voice" | "src"; left: number; width: number; height: number; picked: boolean; onDown: (e: React.PointerEvent) => void; children?: React.ReactNode }) {
  const c = it.clip;
  const wave = useWave(project, c, it.dur, kind);
  const muted = c.muted || c.volume === 0 || (kind === "voice" ? project.settings.off?.voice : project.settings.off?.source);
  const col = kind === "voice" ? COL.voice : COL.source;
  return (
    <div data-pk={`${kind}:${c.id}`} onPointerDown={onDown} title={`${kind === "voice" ? "AI 목소리" : "원본 소리"}${muted ? " · 꺼짐" : ""} — 눌러서 고르기`}
      style={{ position: "absolute", left, width: Math.max(2, width - 1), top: 2, height: height - 4, borderRadius: 3, background: `${col}66`, border: `1px solid ${picked ? "#fff" : col}`, boxSizing: "border-box", overflow: "hidden", cursor: "pointer", opacity: muted ? 0.4 : 1 }}>
      {wave && <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}><Wave data={wave} color={kind === "voice" ? "#93c5fd" : "#5eead4"} height={height - 6} /></div>}
      {width > 60 && <span style={{ position: "absolute", left: 4, top: 1, fontSize: 10, fontWeight: 700, color: "#fff", textShadow: "0 1px 2px #000", whiteSpace: "nowrap", pointerEvents: "none" }}>{kind === "voice" ? "AI 목소리" : "원본 소리"}{muted ? " · 꺼짐" : ""}</span>}
      {children}
    </div>
  );
}

/** 메인 클립 안 아래쪽 — 그 영상의 소리 (캡컷처럼 화면과 소리가 한 클립) */
function ClipWave({ project, it }: { project: Project; it: FlatItem }) {
  const c = it.clip;
  const isV = c.type === "voice"; // AI 목소리 클립에 넣은 영상 — 소리 모양은 없고 크기만
  const wave = useWave(project, c, it.dur, "src");
  const vol = isV ? c.visualVolume || 0 : c.muted ? 0 : c.volume ?? 1;
  const off = vol <= 0 || project.settings.off?.source;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 18, background: off ? "rgba(0,0,0,.55)" : "rgba(8,60,58,.82)", borderTop: `1px solid ${COL.source}`, pointerEvents: "none", overflow: "hidden" }}>
      {!isV && wave && !off && <div style={{ position: "absolute", inset: 0 }}><Wave data={wave} color="#5eead4" height={16} /></div>}
      <span style={{ position: "absolute", left: 4, top: 2, fontSize: 9, fontWeight: 700, color: "#fff", textShadow: "0 1px 2px #000", whiteSpace: "nowrap" }}>{off ? "영상 소리 꺼짐" : `영상 소리 ${Math.round(vol * 100)}%`}</span>
    </div>
  );
}

/* ── 작은 단추 ── */
/** 도구 고르기 — 캡컷처럼 지금 도구 아이콘 + ▾, 누르면 목록 (2026-12-24) */
export function ToolDrop({ tools, value, onChange }: { tools: [string, string, string][]; value: string; onChange: (k: string) => void }) {
  const [open, setOpen] = useState(false);
  const cur = tools.find((t) => t[0] === value) || tools[0];
  const svg = (d: string, sz = 18) => <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
  useEffect(() => {
    if (!open) return;
    const off = () => setOpen(false);
    window.addEventListener("pointerdown", off);
    return () => window.removeEventListener("pointerdown", off);
  }, [open]);
  return (
    <span style={{ position: "relative", display: "inline-flex" }} onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" title={cur[1]} onClick={() => setOpen(!open)}
        style={{ height: 30, padding: "0 4px 0 6px", border: 0, borderRadius: 4, background: open ? C.card : "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", gap: 3 }}>
        {svg(cur[2])}<Icon name="down" size={11} />
      </button>
      {open && (
        <div style={{ position: "fixed", zIndex: 200, marginTop: 34, padding: 4, borderRadius: 8, background: C.card, border: `1px solid ${C.line2}`, boxShadow: "0 10px 28px rgba(0,0,0,.5)", minWidth: 220 }}>
          {tools.map(([k, t, d]) => (
            <button key={k} type="button" onClick={() => { onChange(k); setOpen(false); }}
              style={{ width: "100%", height: 32, padding: "0 10px", border: 0, borderRadius: 5, background: k === value ? C.cardHover : "transparent", color: k === value ? C.sel : C.text, fontSize: 12.5, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 10, textAlign: "left", whiteSpace: "nowrap" }}>
              {svg(d, 16)}{t.split(" — ")[0]}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

function IconBtn({ icon, title, on, disabled, onClick, label }: { icon: string; title: string; on?: boolean; disabled?: boolean; onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title}
      style={{ height: 30, minWidth: 30, padding: label ? "0 7px" : 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, border: 0, borderRadius: 4, background: "transparent", color: on ? C.sel : C.text, opacity: disabled ? 0.35 : 1, fontSize: FS, fontWeight: 600, fontFamily: FONT, cursor: disabled ? "default" : "pointer", whiteSpace: "nowrap", flexShrink: 0 }}
      onMouseEnter={(e) => { if (!disabled && !on) e.currentTarget.style.background = C.card; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
      <Icon name={icon} size={18} />{label}
    </button>
  );
}

type Row = { id: string; kind: "v" | "sub" | "v1" | "a1" | "a2" | "a"; n: number; y: number; h: number; name: string };

export default function TimelineView(p: Props) {
  const { project, items, total, time, picks, tools } = p;
  const [Wd, Hd] = RATIO_SIZE[project.ratio] || RATIO_SIZE["16:9"];
  const scrollRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [viewW, setViewW] = useState(800);
  const [pps, setPps] = useState(0);
  const totalRef = useRef(total);
  useEffect(() => { totalRef.current = total; }, [total]);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      setViewW(w);
      setPps((v) => v || (w > 100 && totalRef.current > 0 ? Math.max(4, Math.min(400, (w - 40) / Math.max(1, totalRef.current))) : 0));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fitPps = () => Math.max(4, Math.min(400, (viewW - 40) / Math.max(1, total)));
  const k = pps || fitPps();
  const width = Math.max(viewW, total * k + 200);
  const X = (t: number) => t * k;
  const picked = (kind: Pick["kind"], id: string) => picks.some((x) => x.kind === kind && x.id === id);
  const locked = (tr: string) => Boolean(project.tl?.lock?.includes(tr));

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || scrub || hov !== null) return; // 끄는 중·미리보기 축은 그대로
    const x = X(time);
    // 재생 막대가 화면 밖이면 보이는 곳으로 (재생 중이 아니어도 — 단추·단축키로 옮겼을 때, 2026-12-24 "늘 보이게")
    if (x < el.scrollLeft + 20 || x > el.scrollLeft + el.clientWidth - 60) el.scrollLeft = Math.max(0, x - el.clientWidth * 0.25);
  }, [time, p.playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomTo = (nk: number) => {
    const el = scrollRef.current;
    const v = Math.max(4, Math.min(400, nk));
    if (el) {
      const anchor = X(time) - el.scrollLeft;
      setPps(v);
      requestAnimationFrame(() => { el.scrollLeft = Math.max(0, time * v - anchor); });
    } else setPps(v);
  };
  function fitAll() {
    setPps(fitPps());
    const el = scrollRef.current;
    if (el) el.scrollLeft = 0;
  }
  const onWheel = (e: React.WheelEvent) => {
    // Ctrl·Alt + 휠 = 타임라인 크게·작게 (캡컷처럼, 2026-12-24 사장님)
    if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
    e.preventDefault();
    zoomTo(k * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
  };
  const step = STEPS.find((s) => s * k >= 70) || 600;
  const ticks: number[] = [];
  for (let t = 0; t <= total + step; t += step) ticks.push(+t.toFixed(3));

  /* ── 트랙 나누기 ── */
  const ranges = useMemo(() => {
    const m = new Map<string, { s: number; e: number }>();
    for (const l of project.layers || []) {
      const r = layerRange(project, l, items);
      if (r) m.set(l.id, r);
    }
    return m;
  }, [project, items]);
  const isVid = (l: Layer) => Boolean(l.asset && project.assets[l.asset]?.kind === "video");
  /** V 트랙 — 정해 둔 트랙(track) 그대로, 없으면 겹치는 순서대로 쌓는다 (뒤 → 앞, 시간이 겹치면 위 트랙) */
  const vPlace = useMemo(() => {
    // 앞당겨 채우기 조각(lead)은 V2 가 아니라 V1 안에 — 다음 클립 영상이 앞 클립 끝으로 이어 들어간 모습 (2026-10-23 사장님)
    // 뉴스 자막(= 메인텍스트 그림)은 맨 위 자막 줄이 대신 보여 준다 — 같은 글이 두 줄에 나오지 않게 (2026-12-24 사장님 "메인자막이 맨 위에 있으니 이건 지워도")
    const vis = zLayers(project, project.layers || []).filter((l) => ranges.has(l.id) && !l.lead && !l.news);
    const placed: { l: Layer; track: number }[] = [];
    for (const l of vis) {
      let track = typeof l.track === "number" && l.track >= 2 ? l.track : 2;
      if (!(typeof l.track === "number" && l.track >= 2)) {
        const r = ranges.get(l.id)!;
        for (const q of placed) {
          const rq = ranges.get(q.l.id)!;
          if (rq.s < r.e - 0.001 && r.s < rq.e - 0.001) track = Math.max(track, q.track + 1);
        }
      }
      placed.push({ l, track });
    }
    return placed;
  }, [project, ranges]);
  /** A3… 트랙 — 음악·효과음(정해 둔 트랙 또는 빈 줄), 올린 영상 소리(연결, 빈 줄) */
  const aPlace = useMemo(() => {
    const placed: { l: Layer; track: number; linked?: boolean }[] = [];
    const free = (track: number, r: { s: number; e: number }) => !placed.some((q) => q.track === track && ranges.get(q.l.id)!.s < r.e - 0.001 && r.s < ranges.get(q.l.id)!.e - 0.001);
    const aud = (project.layers || []).filter((l) => (l.type === "music" || l.type === "sfx") && ranges.has(l.id));
    for (const l of aud.filter((x) => typeof x.track === "number" && x.track >= 3)) placed.push({ l, track: l.track! });
    for (const l of [...aud.filter((x) => !(typeof x.track === "number" && x.track >= 3) && x.type === "music"), ...aud.filter((x) => !(typeof x.track === "number" && x.track >= 3) && x.type === "sfx")]) {
      let tr = 3;
      while (!free(tr, ranges.get(l.id)!)) tr++;
      placed.push({ l, track: tr });
    }
    // 올린 영상 소리 — 영상과 같은 번호 트랙으로 (V2 → A2, V3 → A3, 프리미어처럼 2026-10-25 사장님).
    //  A2 는 AI 목소리 줄이라 그 시간에 AI 목소리가 있으면, 그 자리가 차 있으면 아래 빈 줄로
    const voiceFree = (r: { s: number; e: number }) => !items.some((it) => it.clip.voice && it.start < r.e - 0.001 && r.s < it.start + it.dur - 0.001);
    // 2026-12-24 사장님: 캡컷처럼 올린 영상 소리는 그 영상 막대 안에 — 아래 소리 줄로 따로 빼지 않는다 (연결 해제하면 따로 된 소리 레이어로)
    for (const l of (project.layers || []).filter((x) => x.type === "image" && isVid(x) && !x.pair && ranges.has(x.id) && project.assets[x.asset!]?.hasAudio && false)) {
      const r = ranges.get(l.id)!;
      const vt = vPlace.find((q) => q.l.id === l.id)?.track ?? 2;
      let tr = vt <= 2 && voiceFree(r) && free(2, r) ? 2 : Math.max(3, vt);
      while (tr >= 3 && !free(tr, r)) tr++;
      placed.push({ l, track: tr, linked: true });
    }
    return placed;
  }, [project, ranges, vPlace, items]); // eslint-disable-line react-hooks/exhaustive-deps
  const NV = Math.max(project.tl?.v ?? 1, ...vPlace.map((x) => x.track), 1);
  /** 화면전환 효과음 — 소리 트랙에 따로 보이게 (프리미어처럼, 2026-10-25 사장님). 전환이 시작될 때부터, 빈 A 트랙(3…)에 */
  const tSfx = useMemo(() => {
    const out: { id: string; s: number; e: number; name: string; track: number }[] = [];
    const busy = (tr: number, s: number, e: number) =>
      aPlace.some((q) => q.track === tr && ranges.get(q.l.id)!.s < e - 0.001 && s < ranges.get(q.l.id)!.e - 0.001) || out.some((o) => o.track === tr && o.s < e - 0.001 && s < o.e - 0.001);
    for (let i = 1; i < items.length; i++) {
      const tr = items[i].clip.trans;
      if (!tr?.sfx) continue;
      const a = Math.max(0, Math.min(Number(tr.a) || 0, items[i - 1].dur * 0.45));
      const s = Math.max(0, items[i].start - a), e = s + Math.max(0.6, a + (Number(tr.b) || 0));
      let track = 3;
      while (busy(track, s, e)) track++;
      out.push({ id: items[i].clip.id, s, e, name: tr.sfx, track });
    }
    return out;
  }, [items, aPlace, ranges]);
  const NA = Math.max(project.tl?.a ?? 2, ...aPlace.map((x) => x.track), ...tSfx.map((x) => x.track), 2);
  // 트랙 높이 — 머리 아래 경계를 끌거나 두 번 누르면 바뀐다 (프리미어처럼, 2026-10-25 사장님)
  const hOf = (id: string, d: number) => Math.max(18, Math.min(220, project.tl?.h?.[id] ?? d));
  const rows: Row[] = [];
  let y = RULER;
  // 자막 줄은 늘 맨 위 (프리미어 C1 처럼, 2026-10-25 사장님) — 그 아래 굵은 칸막이, 그 아래 V 트랙
  rows.push({ id: "SUB", kind: "sub", n: 0, y, h: hOf("SUB", H_SUB), name: "자막" }); y += hOf("SUB", H_SUB) + SUB_GAP;
  const VTOP = y; // V 트랙이 시작하는 곳 — 그 바로 위(칸막이)에 놓으면 새 V 트랙
  // 빈 트랙은 숨긴다 (캡컷처럼 쓰는 줄만, 2026-12-24 사장님) — 번호는 그대로라 텍스트 편집·저장 파일과 어긋나지 않는다. 새 줄은 칸막이에 놓으면 생긴다
  const usedV = new Set([...vPlace.map((x) => x.track), ...(project.tl?.extraV || [])]), usedA = new Set([...aPlace.map((x) => x.track), ...tSfx.map((x) => x.track), ...(project.tl?.extraA || [])]); // [트랙 추가]로 만든 줄은 비어 있어도
  for (let n = NV; n >= 2; n--) { if (!usedV.has(n)) continue; const h = hOf(`V${n}`, H_V); rows.push({ id: `V${n}`, kind: "v", n, y, h, name: project.tl?.names?.[`V${n}`] || `V${n}` }); y += h; }
  rows.push({ id: "V1", kind: "v1", n: 1, y, h: hOf("V1", H_V1), name: project.tl?.names?.V1 || "V1 메인" }); y += hOf("V1", H_V1) + 6;
  // A1·A2 도 빈 줄은 숨긴다 (2026-12-24 사장님 "트랙 지우기가 안되네") — A1 = 클립에서 떼어 낸 영상 소리가 있을 때만 (붙은 소리는 클립 안에), A2 = 켜진 AI 목소리가 있을 때만
  const showA1 = items.some((x) => { const c = x.clip; if (!c.unlink) return false; return (c.type !== "voice" && Boolean(c.src) && Boolean(project.assets[c.src!.asset]?.hasAudio)) || Boolean(c.visual && project.assets[c.visual.asset]?.kind === "video" && (c.visualVolume || 0) > 0); });
  const showA2 = items.some((x) => x.clip.type === "voice" && Boolean(x.clip.voice) && !x.clip.muted);
  { const h = showA1 ? hOf("A1", H_A) : 0; rows.push({ id: "A1", kind: "a1", n: 1, y, h, name: project.tl?.names?.A1 || "A1 소리" }); y += h; }
  { const h = showA2 ? hOf("A2", H_A) : 0; rows.push({ id: "A2", kind: "a2", n: 2, y, h, name: project.tl?.names?.A2 || "A2 목소리" }); y += h; }
  for (let n = 3; n <= NA; n++) { if (!usedA.has(n)) continue; const h = hOf(`A${n}`, H_A3); rows.push({ id: `A${n}`, kind: "a", n, y, h, name: project.tl?.names?.[`A${n}`] || `A${n}` }); y += h; }
  const fullH = y + 30;
  const rowOf = (id: string) => rows.find((r) => r.id === id)!;
  const newTop = (yy: number) => yy >= VTOP - SUB_GAP && yy < VTOP + 2; // 칸막이 = 맨 위 새 V 트랙

  /* ── 끌기 공통 ── */
  // 끄는 중에 타임라인이 사라져도(화면 바꾸기 등) 오류가 나지 않게 — 마지막 값 (2026-12-24 "Cannot read properties of null")
  const lastXY = useRef({ x: 0, y: 0 });
  const [vTop, setVTop] = useState(0); // 아래로 내려 본 만큼 — 눈금자·재생 막대 머리는 늘 위에 (2026-12-24 사장님 "타임바는 늘 보이게")
  const [hov, setHov] = useState<number | null>(null); // 미리보기 축 자리
  const hovMove = (e: React.MouseEvent) => {
    if (!tools.axis || !p.onHover || p.playing || e.buttons) { if (hov !== null) { setHov(null); p.onHover?.(null); } return; }
    const t = Math.max(0, Math.min(total, xOf(e) / k));
    setHov(t);
    p.onHover(t);
  };
  const hovLeave = () => { if (hov !== null) { setHov(null); p.onHover?.(null); } };
  const xOf = (e: { clientX: number }) => {
    const el = scrollRef.current;
    if (!el) return lastXY.current.x;
    const r = el.getBoundingClientRect();
    return (lastXY.current.x = e.clientX - r.left + el.scrollLeft);
  };
  const yOf = (e: { clientY: number }) => {
    const el = bodyRef.current;
    if (!el) return lastXY.current.y;
    return (lastXY.current.y = e.clientY - el.getBoundingClientRect().top + el.scrollTop);
  };
  const snapPts = useMemo(() => [0, total, ...items.map((x) => x.start), ...items.map((x) => x.start + x.dur), ...[...ranges.values()].flatMap((r) => [r.s, r.e])], [items, ranges, total]);
  /** 키프레임 자리 (영상 전체 초) — 재생 막대가 붙는다 */
  const kfPts = useMemo(() => {
    const out: number[] = [];
    const add = (o: { kf?: Keyframe[]; fx?: Layer["fx"]; trk?: boolean; volKf?: VolKf[] }, s: number, e: number) => {
      const ts = [...(o.volKf || []).map((q) => q.t), ...(o.trk || o.fx?.track ? [] : (o.kf || []).map((q) => q.t)), ...Object.values(o.fx?.grade?.kf || {}).flatMap((l) => l.map((q) => q[0]))]; // 모션 추적 점은 너무 촘촘해 뺀다
      for (const t of ts) if (s + t <= e + 0.02) out.push(s + t);
    };
    for (const x of items) { add(x.clip, x.start, x.start + x.dur); add({ kf: x.clip.subKf, trk: x.clip.subTrk }, x.start, x.start + x.dur); }
    for (const l of project.layers || []) { const r = ranges.get(l.id); if (r) add(l, r.s, r.e); }
    return out;
  }, [items, ranges, project.layers]);
  // 자석 — 클립·애셋 끝, 재생 막대 가까이(16px) 가면 딱 붙는다 (2026-10-25 사장님: 웬만하면 붙게). 붙은 곳은 노란 줄
  const snap = (t: number, skip: number[] = []) => {
    if (!tools.snap) return t;
    let best = t, bd = 16 / k;
    for (const s of [...snapPts, time]) {
      if (skip.some((x) => Math.abs(x - s) < 1e-6)) continue;
      const d = Math.abs(s - t);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  };
  const [scrub, setScrub] = useState(false);
  const [headHov, setHeadHov] = useState(false); // 재생 막대에 마우스가 올라감 — 머리를 채운다
  const [snapHit, setSnapHit] = useState<number | null>(null); // 재생 막대가 붙은 자리 (잠깐 표시)
  const startScrub = (e: React.PointerEvent) => {
    e.preventDefault();
    setScrub(true);
    // 끌면 클립·애셋 양 끝과 키프레임에 자석처럼 딱 붙는다 (캡컷처럼, 2026-12-25 사장님) — [자동 맞춤]을 끄면 Shift 를 누를 때만. Shift = 더 멀리서도
    const cx0 = e.clientX; let moved = false;
    const go = (ev: { clientX: number; shiftKey: boolean }) => {
      let t = Math.max(0, Math.min(total, xOf(ev) / k));
      let hit: number | null = null;
      moved ||= Math.abs(ev.clientX - cx0) > 2; // 그냥 누른 자리는 그대로
      if (ev.shiftKey || (tools.snap && moved)) {
        let bd = (ev.shiftKey ? 14 : 9) / k;
        for (const s of [...kfPts, ...snapPts]) { const d = Math.abs(s - t); if (d < bd) { bd = d; hit = s; } }
        if (hit !== null) t = hit;
      }
      setSnapHit(hit);
      p.onSeek(t);
    };
    go(e);
    // 눈금자에서 누른 채 아래(트랙 쪽)로 끌면 — 네모 고르기로 바뀐다 (캡컷처럼, 2026-12-24 사장님 "타임라인 위에서 선택해도 선택이 되어야")
    const inRuler = Boolean((e.currentTarget as HTMLElement).dataset?.ruler !== undefined);
    const t0 = time, bx = xOf(e), by = yOf(e);
    const mv = (ev: PointerEvent) => {
      if (!scrollRef.current) return up();
      if (inRuler && yOf(ev) > RULER + 10) {
        up();
        p.onSeek(t0); // 눈금자로 옮겨 버린 재생 위치는 되돌린다
        bandRun(bx, by, ev.ctrlKey || ev.metaKey || ev.shiftKey, true);
        setBand({ x0: bx, y0: by, x1: xOf(ev), y1: yOf(ev) });
        return;
      }
      go(ev);
    };
    const up = () => { window.removeEventListener("pointermove", mv); setScrub(false); setSnapHit(null); };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up, { once: true });
  };
  /** 연결된 것 — 메인 클립 화면(V1) · 원본 소리(A1) · AI 목소리(A2)는 같이 골라진다 (프리미어처럼, 2026-10-25 사장님).
   *  [연결 해제]한 클립은 따로. 올린 영상과 그 소리는 같은 레이어라 원래 같이 골라진다 */
  const srcPiece = (c: Clip) => (c.type !== "voice" && Boolean(c.src) && Boolean(project.assets[c.src!.asset]?.hasAudio)) || Boolean(c.visual && project.assets[c.visual.asset]?.kind === "video" && (c.visualVolume || 0) > 0);
  const linkedOf = (pk: Pick): Pick[] => {
    // 화면전환 ↔ 그 효과음 (트랙에 따로 보이는 것) — 같이 골라진다
    if (pk.kind === "trans" && !pk.id.endsWith(":a")) {
      const base = pk.id.replace(/:s$/, "");
      const has = Boolean(items.find((x) => x.clip.id === base)?.clip.trans?.sfx);
      return has ? [pk, ...([{ kind: "trans", id: base }, { kind: "trans", id: base + ":s" }] as Pick[]).filter((x) => !samePick(x, pk))] : [pk];
    }
    // AI 목소리는 따로 — 클립을 눌러도 같이 골라지지 않는다. 화면과 같이 묶이는 것은 그 영상의 소리뿐 (캡컷처럼, 2026-12-24 사장님)
    if (pk.kind !== "clip" && pk.kind !== "src") return [pk];
    const c = items.find((x) => x.clip.id === pk.id)?.clip;
    if (!c || c.unlink) return [pk];
    const all: Pick[] = [{ kind: "clip", id: c.id }];
    if (srcPiece(c)) all.push({ kind: "src", id: c.id });
    return [pk, ...all.filter((x) => !samePick(x, pk))]; // 누른 것을 앞에 (오른쪽 속성 칸이 그것을 보여 주게)
  };
  /** 누르기 — Ctrl/Shift = 더하기·빼기, 아니면 그것만 (연결된 것까지) */
  const pickOne = (pk: Pick, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey?: boolean }) => {
    const add = e.ctrlKey || e.metaKey || e.shiftKey;
    const grp = e.altKey ? [pk] : linkedOf(pk); // Alt+누르기 = 연결된 것 빼고 그것만 (프리미어처럼)
    if (add) p.onPicks(picked(pk.kind, pk.id) ? picks.filter((x) => !grp.some((g) => samePick(x, g))) : [...picks, ...grp.filter((g) => !picks.some((x) => samePick(x, g)))], false);
    else if (!picked(pk.kind, pk.id)) p.onPicks(grp, false);
    else if (picks.some((x) => !grp.some((g) => samePick(x, g)))) soloUp(() => p.onPicks(grp, false));
  };
  /** 여러 개 고른 채로 그중 하나를 끌지 않고 눌렀다 떼면 — 그것만 (캡컷처럼) */
  const soloUp = (fn: () => void) => {
    const e0 = window.event as PointerEvent | undefined;
    if (!e0 || e0.button) return;
    window.addEventListener("pointerup", (ev) => { if (Math.abs(ev.clientX - e0.clientX) + Math.abs(ev.clientY - e0.clientY) < 4) fn(); }, { once: true });
  };
  /** 자막 칸 누르기 — 칸마다 따로 고른다. Ctrl/Shift = 더하기·빼기 */
  const barOn = (x: Pick | undefined, i: number, n: number) => Boolean(x && (!x.lines || x.lines.some((q) => Math.min(q, n - 1) === i)));
  const pickBar = (id: string, i: number, n: number, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => {
    const me = picks.find((x) => x.kind === "sub" && x.id === id), on = barOn(me, i, n), one: Pick = { kind: "sub", id, lines: [i] };
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      const cur = me ? Array.from({ length: n }, (_, q) => q).filter((q) => barOn(me, q, n)) : [], nx = on ? cur.filter((q) => q !== i) : [...cur, i].sort((a, b) => a - b);
      if (!nx.length) return p.onPicks(picks.filter((x) => x !== me), false);
      const np: Pick = { kind: "sub", id, lines: nx };
      return p.onPicks(me ? picks.map((x) => (x === me ? np : x)) : [...picks, np], false);
    }
    if (!on) p.onPicks([one], false);
    else if (picks.length > 1 || (n > 1 && (!me!.lines || me!.lines.length > 1))) soloUp(() => p.onPicks([one], false));
  };
  /* 오른쪽 클릭 — [연결 해제] · [연결] */
  const [ctx, setCtx] = useState<{ pk: Pick; link: boolean; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!ctx) return;
    const close = () => setCtx(null);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [ctx]);
  const onCtx = (pk: Pick) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (p.onMenu) { if (!picked(pk.kind, pk.id)) p.onPicks([pk], false); p.onMenu(pk, e.clientX, e.clientY); return; }
    if (!p.onLink) return;
    if (pk.kind === "layer") {
      const l = (project.layers || []).find((x) => x.id === pk.id);
      if (!l) return;
      if (l.pair) return setCtx({ pk, link: true, x: e.clientX, y: e.clientY });
      if (isVid(l) && project.assets[l.asset!]?.hasAudio) return setCtx({ pk, link: false, x: e.clientX, y: e.clientY });
      return;
    }
    const c = items.find((x) => x.clip.id === pk.id)?.clip;
    if (!c || !(srcPiece(c) || (c.type === "voice" && c.voice))) return; // 소리가 없으면 연결할 것도 없다
    setCtx({ pk, link: Boolean(c.unlink), x: e.clientX, y: e.clientY });
  };

  // 전환 막대 끝 끌기 — 경계에서 멀어질수록 길게 (앞뒤 같은 길이)
  const startTransLen = (it: FlatItem, audio: boolean, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    let first = true;
    const mv = (ev: PointerEvent) => {
      const half = Math.abs(xOf(ev) / k - it.start);
      p.onTransLen?.(it.clip.id, half, audio, first);
      first = false;
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", mv), { once: true });
  };
  // 클립 다듬기
  const startTrim = (it: FlatItem, side: "l" | "r", e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (locked("V1")) return;
    const x0 = xOf(e);
    let first = true;
    const edge = side === "l" ? it.start : it.start + it.dur;
    const mv = (ev: PointerEvent) => {
      const want = edge + (xOf(ev) - x0) / k;
      const sn = side === "r" ? snap(want, [edge]) : tools.snap && Math.abs(want - time) < 8 / k ? time : want;
      p.onTrimClip(it.clip.id, side, sn - edge, first);
      first = false;
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", mv), { once: true });
  };
  // V1 클립 — 누르기 = 고르기, 좌우로 끌기 = 순서 바꾸기
  // 메인 클립 끌어 옮기기 — 캡컷처럼 클립이 마우스를 따라 떠 다니고, 다른 클립이 비켜 자리를 보여 준다 (2026-12-24 사장님 "부자연스러워")
  const [moving, setMoving] = useState<{ id: string; target: string; before: boolean; x: number; idx: number } | null>(null);
  const mvAt = useRef<Map<string, number> | null>(null);
  /** 끄는 클립을 뺀 나머지 순서에 idx 자리로 넣었을 때의 시작 시각 */
  const moveLayout = (id: string, idx: number) => {
    const me = items.find((x) => x.clip.id === id);
    const rest = items.filter((x) => x.clip.id !== id);
    const at = new Map<string, number>();
    let t = 0;
    rest.forEach((x, i) => { if (i === idx && me) t += me.dur; at.set(x.clip.id, t); t += x.dur; });
    let ms = 0; for (let i = 0; i < idx && i < rest.length; i++) ms += rest[i].dur;
    if (me) at.set(id, ms);
    return at;
  };
  const startClip = (it: FlatItem, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    pickOne({ kind: "clip", id: it.clip.id }, e);
    if (locked("V1")) return;
    const x0 = xOf(e);
    const grab = x0 - X(it.start); // 클립 안에서 잡은 자리
    const rest = items.filter((x) => x.clip.id !== it.clip.id);
    let drag = false;
    let last: { target: string; before: boolean } | null = null;
    const mv = (ev: PointerEvent) => {
      const x = xOf(ev);
      if (!drag && Math.abs(x - x0) < 6) return;
      drag = true;
      // 떠 있는 클립 가운데가 나머지 클립의 가운데를 넘으면 그 앞·뒤로
      const mid = (x - grab) / k + it.dur / 2;
      let idx = 0, t = 0;
      for (const y2 of rest) { if (mid > t + y2.dur / 2) idx++; t += y2.dur; }
      last = !rest.length ? null : idx < rest.length ? { target: rest[idx].clip.id, before: true } : { target: rest[rest.length - 1].clip.id, before: false };
      setMoving({ id: it.clip.id, target: last?.target || it.clip.id, before: last?.before ?? true, x: x - grab, idx });
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      setMoving(null);
      if (!drag || !last) return;
      // 제자리면 그대로
      const curIdx = items.findIndex((x) => x.clip.id === it.clip.id);
      const tIdx = rest.findIndex((x) => x.clip.id === last!.target) + (last.before ? 0 : 1);
      if (tIdx === curIdx) return;
      p.onMoveClip(it.clip.id, last.target, last.before);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up, { once: true });
  };
  /** 끌어 놓을 트랙 (y) — V 트랙(2…, 맨 위 위면 새 트랙) / A 트랙(3…) */
  const trackAt = (yy: number, kind: "v" | "a"): number | undefined => {
    if (kind === "v") {
      if (newTop(yy)) return NV + 1;
      const r = rows.find((q) => q.kind === "v" && yy >= q.y && yy < q.y + q.h);
      return r ? r.n : undefined;
    }
    const r = rows.find((q) => q.kind === "a" && yy >= q.y && yy < q.y + q.h);
    if (r) return r.n;
    const last = rows[rows.length - 1];
    if (yy >= last.y + last.h) return NA + 1;
    return undefined;
  };
  /** 트랙 경계(사이) — 놓으면 그 자리에 새 트랙 (2026-12-24 사장님 "트랙 사이에 드레그 이동이 가능해야지"). 돌려주는 값 = 새 트랙 번호 · 선 y */
  const insAt = (yy: number, kind: "v" | "a"): { n: number; y: number } | undefined => {
    const Z = 5;
    if (kind === "v") {
      for (const r of rows) if (r.kind === "v" && Math.abs(yy - (r.y + r.h)) <= Z) return { n: r.n, y: r.y + r.h };
      return undefined;
    }
    const as = rows.filter((r) => r.kind === "a2" || r.kind === "a");
    for (let i = 0; i < as.length - 1; i++) { const r = as[i]; if (Math.abs(yy - (r.y + r.h)) <= Z) return { n: r.kind === "a2" ? 3 : r.n + 1, y: r.y + r.h }; }
    return undefined;
  };
  /** 끄는 동안 — 잡은 막대만 화면에서 바로 따라오고(다시 그리지 않음), 놓일 자리는 회색 칸·새 트랙이면 청록 줄. 반영은 놓을 때 한 번 (2026-12-25 사장님 "클립만 스무스하게", 캡컷처럼) */
  const floatBars = (els: HTMLElement[]) => {
    const host = els[0]?.parentElement;
    const old = els.map((el) => [el, el.style.cssText] as const);
    const mark = document.createElement("div");
    mark.dataset.dropmark = "";
    mark.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;z-index:6";
    host?.appendChild(mark);
    for (const el of els) Object.assign(el.style, { zIndex: "20", pointerEvents: "none", cursor: "grabbing", willChange: "transform" });
    const box = (css: string) => { const d = document.createElement("div"); d.style.cssText = "position:absolute;box-sizing:border-box;" + css; return d; };
    return {
      move: (el: HTMLElement, dx: number, dy: number) => { el.style.transform = `translate(${dx}px, ${dy}px)`; },
      /** 놓일 자리들 — 없는 트랙이면 그 끝에 줄, insY = 트랙 사이 */
      drop: (kind: "v" | "a" | "sub", list: { s: number; e: number; track: number }[], insY?: number) => {
        const line = (y: number) => box(`left:0;top:${y - 2}px;width:${width}px;height:3px;background:${C.accent};box-shadow:0 0 6px ${C.accent}`);
        const out: HTMLElement[] = [];
        if (insY !== undefined) out.push(line(insY));
        else for (const q of list) {
          const row = rows.find((x) => x.id === (kind === "sub" ? "SUB" : `${kind === "v" ? "V" : "A"}${q.track}`));
          if (row) out.push(box(`left:${X(q.s)}px;top:${row.y + 3}px;width:${Math.max(5, X(q.e) - X(q.s))}px;height:${row.h - 6}px;border-radius:5px;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.22)`));
          else if (!out.length) out.push(line(kind === "v" ? VTOP - 1 : fullH - 28));
        }
        mark.replaceChildren(...out);
      },
      end: () => { mark.remove(); for (const [el, css] of old) el.style.cssText = css; },
    };
  };
  /** 놓으면 실제로 들어갈 트랙 — 그 시간에 다른 것이 있으면 위 빈 트랙 (Editor settleTracks 와 같은 규칙) */
  const landAt = (kind: "v" | "a", t0: number, a: number, b: number, skip: string[]) => {
    const place: { l: Layer; track: number }[] = kind === "v" ? vPlace : aPlace;
    let t = Math.max(kind === "v" ? 2 : 3, t0);
    while (place.some((q) => { const x = ranges.get(q.l.id); return q.track === t && !skip.includes(q.l.id) && x && x.s < b - 0.001 && a < x.e - 0.001; })) t++;
    return t;
  };
  /** 마우스 움직임을 한 프레임에 한 번으로 */
  const dragRun = (fn: (ev: PointerEvent) => void, done: () => void) => {
    let raf = 0, last: PointerEvent | null = null;
    const mv = (ev: PointerEvent) => { last = ev; if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (last) fn(last); }); };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (raf) { cancelAnimationFrame(raf); if (last) fn(last); }
      done();
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  /** 자막 줄 막대를 아래 트랙으로 끌어 내리기 = 그 칸만 일반 텍스트로 (프리미어 캡션 → 그래픽처럼, 2026-12-24 사장님) */
  const subDrag = (clipId: string, line: number, a: number, b: number, e: React.PointerEvent) => {
    const y0 = yOf(e), el = e.currentTarget as HTMLElement;
    let to: number | undefined;
    let fl: ReturnType<typeof floatBars> | null = null;
    dragRun((ev) => {
      const dy = yOf(ev) - y0;
      if (!fl && Math.abs(dy) < 8) return;
      fl = fl || floatBars([el]);
      fl.move(el, 0, dy);
      to = Math.abs(dy) < 8 ? undefined : trackAt(yOf(ev), "v");
      fl.drop("v", to !== undefined ? [{ s: a, e: b, track: landAt("v", to, a, b, []) }] : []);
    }, () => {
      fl?.end();
      if (to !== undefined) p.onSubDetach?.(clipId, to, line);
    });
  };
  // 레이어 막대 — 몸통 = 옮기기 (좌우 시간·위아래 트랙, 고른 것 모두), 끝 = 길이
  const startLayer = (l: Layer, mode: "move" | "l" | "r", cur: number, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const pk: Pick = { kind: "layer", id: l.id };
    const already = picked("layer", l.id);
    pickOne(pk, e);
    const kind: "v" | "a" = l.type === "music" || l.type === "sfx" ? "a" : "v";
    if (locked(`${kind === "v" ? "V" : "A"}${cur}`)) return;
    const group = mode === "move" && already && !(e.ctrlKey || e.metaKey || e.shiftKey) ? picks.filter((x) => x.kind === "layer").map((x) => x.id) : [l.id];
    const r0s = group.map((id) => ({ id, r: ranges.get(id)!, track: (vPlace.find((q) => q.l.id === id) || aPlace.find((q) => q.l.id === id))?.track })).filter((x) => x.r);
    const r0 = ranges.get(l.id);
    if (!r0) return;
    const x0 = xOf(e), y0 = yOf(e);
    const bars = [...(bodyRef.current?.querySelectorAll<HTMLElement>("[data-pk]") || [])];
    const elsOf = (id: string) => bars.filter((x) => x.dataset.pk === `layer:${id}`); // 올린 영상은 연결된 소리 막대도
    const me = e.currentTarget as HTMLElement;
    const self = me.closest<HTMLElement>("[data-pk]") || me;
    let insTo = 0;
    let fl: ReturnType<typeof floatBars> | null = null;
    let next: Parameters<typeof p.onLayersMove>[0] | null = null; // 놓을 때 한 번에
    const texts = mode === "move" && Boolean(p.onSubBack) && r0s.every((x) => (project.layers || []).find((q) => q.id === x.id)?.type === "text");
    let back: number | null = null; // 자막 줄 위 — 놓으면 메인텍스트로
    dragRun((ev) => {
      const dx = xOf(ev) - x0, dy = yOf(ev) - y0;
      // 거의 안 움직였으면 고르기만 — 위아래로만 끌어도 트랙을 옮기게 (2026-12-24 사장님 "트랙 드레그 가능하게": 옆으로 4px 움직여야만 끌렸다)
      if (!fl && mode === "move" && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      const all = mode === "move" ? r0s.flatMap((x) => elsOf(x.id)) : elsOf(l.id);
      fl = fl || floatBars(all.length ? all : [self]);
      const dt = dx / k;
      if (mode === "move") {
        const len = r0.e - r0.s;
        let s = Math.max(0, r0.s + dt); // 끝 너머로도 — 놓으면 영상이 그만큼 길어진다 (캡컷처럼)
        const ss = snap(s, [r0.s]), se = snap(s + len, [r0.e]);
        const useStart = Math.abs(ss - s) <= Math.abs(se - (s + len));
        const stuck = useStart ? (ss !== s ? ss : null) : se !== s + len ? se : null;
        s = useStart ? ss : se - len;
        setSnapHit(stuck);
        const d = Math.max(-Math.min(...r0s.map((x) => x.r.s)), s - r0.s);
        const sr = rowOf("SUB"), yy = yOf(ev);
        back = texts && yy >= sr.y && yy < sr.y + sr.h ? xOf(ev) / k : null;
        if (back !== null) {
          next = null; insTo = 0;
          for (const x of r0s) for (const el of elsOf(x.id)) fl.move(el, dx, dy);
          setSnapHit(null);
          fl.drop("sub", (p.subBackAt?.(group, back) || []).map((q) => ({ ...q, track: 0 })));
          return;
        }
        const can = l.type === "sfx" || l.type === "music" || l.type === "text" || l.type === "image";
        const ins = can && p.onInsertTrack && !l.news ? insAt(yOf(ev), kind) : undefined;
        insTo = ins ? ins.n : 0;
        const tr = can && !ins ? trackAt(yOf(ev), kind) : undefined;
        const dTr = tr !== undefined ? tr - cur : 0;
        next = r0s.map((x) => ({ id: x.id, s: x.r.s + d, e: x.r.e + d, track: ins ? undefined : typeof x.track === "number" ? Math.max(kind === "v" ? 2 : 3, x.track + dTr) : undefined }));
        for (const x of r0s) elsOf(x.id).forEach((el, i) => fl!.move(el, X(x.r.s + d) - X(x.r.s), can && !i ? dy : 0));
        fl.drop(kind, next.flatMap((q) => (typeof q.track === "number" ? [{ s: q.s, e: q.e, track: landAt(kind, q.track, q.s, q.e, group) }] : [])), ins?.y);
      } else {
        const s = mode === "l" ? Math.max(0, Math.min(r0.e - 0.1, snap(r0.s + dt, [r0.s]))) : r0.s, en = mode === "r" ? Math.max(r0.s + 0.1, snap(r0.e + dt, [r0.e])) : r0.e;
        next = [{ id: l.id, s, e: en }];
        for (const el of all) { el.style.left = `${X(s)}px`; el.style.width = `${Math.max(5, X(en) - X(s))}px`; }
      }
    }, () => {
      fl?.end();
      setSnapHit(null);
      if (back !== null) return p.onSubBack?.(group, back);
      if (!next) return;
      p.onLayersMove(next, true);
      if (insTo) p.onInsertTrack?.(r0s.map((x) => x.id), kind, insTo);
    });
  };
  // 빈 곳 끌기 = 네모로 여러 개 고르기 (빈 곳 누르기 = 고르기 풀기)
  const [band, setBand] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  /** 트랙이 없는 빈 바닥을 눌러도 고른 것 풀기 (스크롤 막대는 빼고, 2026-12-25) */
  const blankOff = (e: React.PointerEvent) => { const el = e.currentTarget, r = el.getBoundingClientRect(); if (e.target === el && !e.button && e.clientX < r.left + el.clientWidth && e.clientY < r.top + el.clientHeight && picks.length) p.onPicks([], false); };
  const startBand = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    bandRun(xOf(e), yOf(e), e.ctrlKey || e.metaKey || e.shiftKey, false);
  };
  /** 네모 고르기 — (x0, y0)에서 시작. moved0 = 이미 끌고 있던 중(눈금자에서 내려온 경우) */
  const bandRun = (x0: number, y0: number, add: boolean, moved0: boolean) => {
    let moved = moved0;
    const mv = (ev: PointerEvent) => {
      const x1 = xOf(ev), y1 = yOf(ev);
      if (!moved && Math.abs(x1 - x0) + Math.abs(y1 - y0) < 5) return;
      moved = true;
      setBand({ x0, y0, x1, y1 });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", mv);
      setBand(null);
      if (!moved) return p.onPicks([], false);
      const x1 = xOf(ev), y1 = yOf(ev);
      const L = Math.min(x0, x1) / k, R = Math.max(x0, x1) / k, T = Math.min(y0, y1), B = Math.max(y0, y1);
      const hit = (r: Row, s: number, en: number) => r.y < B && r.y + r.h > T && s < R && en > L;
      const out: Pick[] = [];
      for (const q of vPlace) { const r = ranges.get(q.l.id)!; if (hit(rowOf(`V${q.track}`), r.s, r.e)) out.push({ kind: "layer", id: q.l.id }); }
      for (const q of aPlace) { if (q.linked) continue; const r = ranges.get(q.l.id)!; if (hit(rowOf(`A${q.track}`), r.s, r.e)) out.push({ kind: "layer", id: q.l.id }); }
      for (const it of items) {
        if (hit(rowOf("V1"), it.start, it.start + it.dur)) out.push({ kind: "clip", id: it.clip.id });
        if (hit(rowOf("SUB"), it.start, it.start + it.dur)) {
          const ls = capLines(project, it.clip, it.dur, Wd, Hd).map((ln, i) => (!ln.cut && hit(rowOf("SUB"), it.start + ln.s, it.start + ln.e) ? i : -1)).filter((i) => i >= 0);
          if (ls.length) out.push({ kind: "sub", id: it.clip.id, lines: ls });
        }
        if (hit(rowOf("A1"), it.start, it.start + it.dur) && it.clip.type !== "voice" && it.clip.src) out.push({ kind: "src", id: it.clip.id });
        if (hit(rowOf("A2"), it.start, it.start + it.dur) && it.clip.voice) out.push({ kind: "voice", id: it.clip.id });
      }
      // 연결된 것까지 (V1 클립을 덮으면 그 소리도)
      const all: Pick[] = [];
      for (const x of out.flatMap(linkedOf)) if (!all.some((y2) => samePick(x, y2))) all.push(x);
      p.onPicks(add ? [...picks.map((x) => { const y2 = x.kind === "sub" && x.lines ? all.find((q) => samePick(x, q)) : undefined; return y2?.lines ? { ...x, lines: [...new Set([...x.lines!, ...y2.lines])].sort((a, b) => a - b) } : x; }), ...all.filter((x) => !picks.some((y2) => samePick(x, y2)))] : all, false);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up, { once: true });
  };

  // 끌어 놓기 (왼쪽 자료 칸 → 타임라인)
  const clipAtX = (x: number) => {
    const t = x / k;
    return items.find((y2) => t < y2.start + y2.dur) || items[items.length - 1];
  };
  const [dropRow, setDropRow] = useState("");
  // 전환 끌기 — 가장 가까운 클립 경계 (40px 안). 소리 줄 위면 오디오 쪽
  const [transCut, setTransCut] = useState<{ id: string; t: number; audio: boolean } | null>(null);
  /** 못 놓는 자리 안내 — 마우스 위 흰 말풍선 (2026-12-25 사장님, 캡컷처럼 "전환을 텍스트에 넣으려고 하면 이렇게 보여줘") */
  const [transNo, setTransNo] = useState<{ x: number; y: number; text: string } | null>(null);
  // 잠깐만 — 자막·텍스트 위에 올렸을 때 한 번 1.5초. 놓거나 끌기를 마치면 바로 사라진다 (2026-12-25 사장님 "계속 뜨면 안되지")
  const noTold = useRef("");
  const noTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideNo = () => { if (noTimer.current) clearTimeout(noTimer.current); noTimer.current = null; noTold.current = ""; setTransNo(null); };
  const tellNo = (x: number, y: number, text: string) => {
    if (noTold.current === text) { setTransNo((v) => (v ? { x, y, text } : v)); return; }
    if (noTimer.current) clearTimeout(noTimer.current);
    noTold.current = text;
    setTransNo({ x, y, text });
    noTimer.current = setTimeout(() => setTransNo(null), 1500);
  };
  useEffect(() => {
    const end = () => { if (noTimer.current) clearTimeout(noTimer.current); noTold.current = ""; setTransNo(null); setTransCut(null); };
    window.addEventListener("dragend", end);
    return () => { window.removeEventListener("dragend", end); if (noTimer.current) clearTimeout(noTimer.current); };
  }, []);
  /** 전환을 놓을 수 있나 — 화면 전환은 동영상 줄(V1), 오디오 전환은 소리 줄(동영상 줄도 됨)의 클립 경계에만 */
  const transSpot = (e: React.DragEvent) => {
    const yy = yOf(e), kind = rows.find((q) => yy >= q.y && yy < q.y + q.h)?.kind;
    const ok = kind === "v1" || (transDrag.audio && (kind === "a1" || kind === "a2" || kind === "a"));
    const cut = ok ? cutNear(xOf(e), yy) : null;
    // 안내는 자막·텍스트 막대 위에 올렸을 때만 — 빈 자리나 클립 위에서는 안 뜬다 (2026-12-25 사장님 "자막에 넣으려고 할때만")
    const [pk, id] = ((e.target as HTMLElement).closest?.("[data-pk]")?.getAttribute("data-pk") || "").split(":");
    const word = pk === "sub" || (pk === "layer" && (project.layers || []).some((l) => l.id === id && l.type === "text"));
    return { cut: cut && { ...cut, audio: transDrag.audio }, text: !cut && word ? `${transDrag.audio ? "오디오 전환은 소리" : "전환은 동영상"} 트랙에만 추가할 수 있습니다. 현재 위치에 추가할 수 없습니다.` : "" };
  };
  const cutNear = (x: number, yy: number) => {
    let best: FlatItem | null = null, bd = 40;
    for (let i = 1; i < items.length; i++) { const d = Math.abs(X(items[i].start) - x); if (d < bd) { bd = d; best = items[i]; } }
    if (!best) return null;
    const r = rows.find((q) => yy >= q.y && yy < q.y + q.h);
    return { id: best.clip.id, t: best.start, audio: Boolean(r && (r.kind === "a1" || r.kind === "a2" || r.kind === "a")) };
  };
  // 끄는 자료 자리 — 그 길이만큼 놓일 곳에 상자 (프리미어처럼, 2026-10-25 사장님). 앞·뒤 끝 중 가까운 쪽이 붙는다
  const [mGhost, setMGhost] = useState<{ s: number; len: number; row: string; label: string } | null>(null);
  const dropStart = (x: number, len: number) => {
    const t0 = Math.max(0, Math.min(total, x / k));
    if (!tools.snap) return t0;
    const ts = snap(t0), te = snap(t0 + len) - len;
    return Math.max(0, Math.abs(ts - t0) <= Math.abs(te - t0) ? ts : te);
  };
  /** 메인 줄에서 재생 막대 가까이 놓으면 — 막대 바로 뒤에 끼워 넣기 (2026-12-25 사장님) */
  const atHead = (x: number) => time > 0.05 && time < total - 0.05 && Math.abs(x - time * k) <= 16;
  const ghostAt = (x: number, yy: number) => {
    const len = mediaDrag.len;
    if (!(len > 0)) return null;
    const r = rows.find((q) => yy >= q.y && yy < q.y + q.h);
    if (mediaDrag.audio) return { s: dropStart(x, len), len, row: (r?.kind === "a" ? r : rows.find((q) => q.kind === "a") || rows[rows.length - 1])?.id || "", label: "" }; // 소리는 어디에 놓아도 소리 줄로
    if (r?.kind === "v1" && items.length && atHead(x)) return { s: time, len, row: "V1", label: "재생 막대 뒤에 끼워 넣기" };
    if (r?.kind === "v1" && items.length) {
      const it = clipAtX(x);
      const u = (x / k - it.start) / it.dur;
      if (u < 0.25) return { s: it.start, len, row: "V1", label: "앞에 끼워 넣기" };
      if (u > 0.75) return { s: it.start + it.dur, len, row: "V1", label: "뒤에 끼워 넣기" };
      return { s: it.start, len: it.dur, row: "V1", label: "화면 바꾸기" };
    }
    const row = r?.kind === "v" || r?.kind === "a" ? r.id : newTop(yy) ? `V${NV + 1}` : r?.kind === "a1" || r?.kind === "a2" ? r.id : "V2";
    return { s: dropStart(x, len), len, row, label: "" };
  };
  const onDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes(DRAG_TRANS)) {
      e.preventDefault();
      const { cut: c, text } = transSpot(e);
      e.dataTransfer.dropEffect = c ? "copy" : "none";
      if (c?.id !== transCut?.id || c?.audio !== transCut?.audio) setTransCut(c);
      if (!text) hideNo(); else tellNo(e.clientX, e.clientY, text);
      return;
    }
    if (!e.dataTransfer.types.includes(DRAG_MEDIA) && !e.dataTransfer.types.includes(DRAG_STICKER)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    const yy = yOf(e);
    const r = rows.find((q) => yy >= q.y && yy < q.y + q.h);
    const id = r?.id || (newTop(yy) ? `V${NV + 1}` : "");
    if (id !== dropRow) setDropRow(id);
    const t0 = Math.max(0, Math.min(total, xOf(e) / k)), t1 = snap(t0);
    // 글자·스티커 — 놓은 화면 줄에 3초 상자 (다른 줄 위면 빈 줄을 알아서 찾으므로 상자 없이)
    const g = e.dataTransfer.types.includes(DRAG_MEDIA) ? ghostAt(xOf(e), yOf(e)) : mediaDrag.len > 0 && (r?.kind === "v" || newTop(yy)) ? { s: dropStart(xOf(e), mediaDrag.len), len: mediaDrag.len, row: id, label: "" } : null;
    setMGhost(g);
    setSnapHit(g ? (Math.abs(g.s - t0) > 1e-3 ? g.s : null) : t1 !== t0 ? t1 : null);
  };
  const onDrop = (e: React.DragEvent) => {
    setDropRow("");
    if (e.dataTransfer.types.includes(DRAG_TRANS)) {
      e.preventDefault();
      setTransCut(null);
      hideNo();
      const c = transSpot(e).cut;
      try {
        const d = JSON.parse(e.dataTransfer.getData(DRAG_TRANS)) as TransDrop;
        if (c) p.onDropTrans?.(c.id, d);
      } catch {}
      return;
    }
    const yy = yOf(e);
    // 놓는 자리 — 끄는 동안 보인 상자 시작과 같게 (길이를 알면 앞·뒤 끝 중 가까운 쪽이 붙는다)
    const t = mediaDrag.len > 0 ? dropStart(xOf(e), mediaDrag.len) : snap(Math.max(0, Math.min(total, xOf(e) / k)));
    setSnapHit(null);
    setMGhost(null);
    mediaDrag.len = 0;
    const r = rows.find((q) => yy >= q.y && yy < q.y + q.h);
    if (e.dataTransfer.types.includes(DRAG_STICKER)) {
      e.preventDefault();
      p.onDropSticker(t, r?.kind === "v" ? r.n : newTop(yy) ? NV + 1 : undefined);
      return;
    }
    const raw = e.dataTransfer.getData(DRAG_MEDIA);
    if (!raw) return;
    e.preventDefault();
    let audio = false;
    try { const d = JSON.parse(raw) as { lib?: { kind?: string }; part?: string }; audio = d.lib?.kind === "audio" || d.part === "a"; } catch {} // part "a" = 미리보기 [소리만]
    if (audio) p.onDropOver(t, r?.kind === "a" ? r.n : 3, raw); // 소리 파일은 화면을 바꾸지 않고 소리 줄로 (2026-12-25)
    else if (r?.kind === "v1" && items.length && atHead(xOf(e))) p.onDropMedia(clipAtX(time * k).clip.id, "cut", raw);
    else if (r?.kind === "v1" && items.length) {
      const it = clipAtX(xOf(e));
      const u = (t - it.start) / it.dur;
      p.onDropMedia(it.clip.id, u < 0.25 ? "before" : u > 0.75 ? "after" : "replace", raw);
    } else if (!items.length) p.onDropMedia("", "after", raw);
    else p.onDropOver(t, r?.kind === "v" ? r.n : NV + 1, raw);
  };

  /* ── 트랙 머리 ── */
  const [menu, setMenu] = useState<{ track: string; x: number; y: number } | null>(null);
  const [renaming, setRenaming] = useState("");
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [menu]);
  const trackHidden = (r: Row) => {
    if (r.kind === "v1") return Boolean(project.settings.off?.visual);
    if (r.kind === "a1") return Boolean(project.settings.off?.source);
    if (r.kind === "a2") return Boolean(project.settings.off?.voice);
    if (r.kind === "sub") return !project.settings.subtitle.on;
    const ls = r.kind === "v" ? vPlace.filter((q) => q.track === r.n) : aPlace.filter((q) => q.track === r.n && !q.linked);
    return ls.length > 0 && ls.every((q) => q.l.off);
  };
  /** 트랙 머리 글자 — 동기화한 영상 트랙이면 A·B·C */
  const camLetter = (r: Row) => {
    if (tools.cams.length < 2) return "";
    if (r.kind === "v1") return "A";
    const l = r.kind === "v" ? vPlace.find((q) => q.track === r.n && isMate(project, q.l))?.l : undefined;
    return (l && tools.cams.find((c) => c.asset === l.asset)?.letter) || "";
  };
  const head = (r: Row) => {
    if (!r.h) return null; // 숨긴 줄 (A1·A2 가 비었을 때)
    const audio = r.kind === "a" || r.kind === "a1" || r.kind === "a2";
    const hidden = trackHidden(r);
    const lk = locked(r.id);
    return (
      <div key={r.id} onContextMenu={(e) => { e.preventDefault(); if (r.kind !== "sub") setMenu({ track: r.id, x: e.clientX, y: e.clientY }); }}
        onDoubleClick={(e) => { if ((e.target as HTMLElement).closest("input, button, [data-hname]")) return; const d0 = DEF_H[r.kind]; p.onTrackH?.(r.id, r.h > d0 + 4 ? d0 : Math.min(160, d0 * 2.4), true); }}
        style={{ position: "absolute", left: 0, top: r.y, height: r.h, width: HEAD, display: "flex", alignItems: "center", gap: 4, padding: "0 10px 0 14px", boxSizing: "border-box" }}>
        {renaming === r.id ? (
          <input autoFocus defaultValue={r.name} onBlur={(e) => { setRenaming(""); p.onTrack("rename", r.id, e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setRenaming(""); }}
            style={{ width: 52, height: 18, fontSize: 11, padding: "0 3px", border: `1px solid ${C.accent}`, background: C.bg, color: C.text, borderRadius: 3 }} />
        ) : (
          // 캡컷처럼 이름 대신 종류 아이콘만 (2026-12-24 사장님 "왼쪽도 깔끔하게") — 이름은 마우스를 올리면, 두 번 누르면 바꾸기
          <span onDoubleClick={() => r.kind !== "sub" && setRenaming(r.id)} title={`${r.kind === "sub" ? "메인텍스트" : r.name}${r.kind === "sub" ? "" : " · 두 번 누르면 이름 바꾸기 · 오른쪽 클릭 = 트랙 메뉴"}`}
            style={{ width: 22, flexShrink: 0, marginRight: 6, display: "flex", alignItems: "center", color: hidden ? C.dim : C.sub, cursor: "default" }}>
            {camLetter(r) ? <b style={{ fontSize: 13, width: 16, textAlign: "center" }}>{camLetter(r)}</b> : <Icon name={r.kind === "sub" ? "sub" : r.kind === "v1" ? "video" : r.kind === "v" ? "layers" : r.kind === "a1" ? "mic" : r.kind === "a2" ? "voice" : "music"} size={16} />}
          </span>
        )}
        {r.kind !== "sub" ? (
          <button type="button" title={lk ? "잠금 풀기" : "잠그기 (실수로 옮기지 않게)"} onClick={() => p.onTrack("lock", r.id)}
            style={{ width: 24, height: 24, padding: 0, border: 0, background: "transparent", color: lk ? C.accent : C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="lock" size={14} />
          </button>
        ) : <span style={{ width: 24 }} />}
        <button type="button" title={audio ? (hidden ? "소리 켜기" : "이 트랙 소리 끄기") : hidden ? "보이기" : "이 트랙 숨기기"} onClick={() => p.onTrack("hide", r.id)}
          style={{ width: 24, height: 24, padding: 0, border: 0, background: "transparent", color: hidden ? C.danger : C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name={audio ? (hidden ? "mute" : "volume") : "eye"} size={15} />
        </button>
        {hidden && !audio && <span style={{ position: "absolute", left: 3, top: 2, width: 3, height: r.h - 4, background: C.danger, borderRadius: 2 }} />}
        {/* 아래 경계 — 위아래로 끌어서 트랙 높이 (두 번 누르면 넓게·원래대로) */}
        <span title="위아래로 끌어서 트랙 높이 · 두 번 누르면 넓게/원래대로" onPointerDown={(e) => {
          e.preventDefault(); e.stopPropagation();
          const y0 = e.clientY, h0 = r.h; let first = true;
          const mv = (ev: PointerEvent) => { p.onTrackH?.(r.id, Math.round(Math.max(18, Math.min(220, h0 + ev.clientY - y0))), first); first = false; };
          window.addEventListener("pointermove", mv);
          window.addEventListener("pointerup", () => window.removeEventListener("pointermove", mv), { once: true });
        }} style={{ position: "absolute", left: 0, right: 0, bottom: -3, height: 6, cursor: "row-resize", zIndex: 2 }} />
      </div>
    );
  };

  /* ── 키프레임 안내·메뉴 ── */
  const [kfTip, setKfTip] = useState(() => { try { return !localStorage.getItem(KF_TIP); } catch { return false; } });
  const tipDone = () => { setKfTip(false); try { localStorage.setItem(KF_TIP, "1"); } catch { /* 저장 못 하면 다음에 또 보인다 */ } };
  const [kfMenu, setKfMenu] = useState<{ pk: Pick; t: number; x: number; y: number; seg: number | null; e: Ease; del?: () => void } | null>(null);
  useEffect(() => {
    if (!kfMenu) return;
    const off = (e: Event) => { if (!(e.target as HTMLElement | null)?.closest?.("[data-kfmenu]")) setKfMenu(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setKfMenu(null); };
    window.addEventListener("pointerdown", off, true); window.addEventListener("wheel", off, true); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("wheel", off, true); window.removeEventListener("keydown", key); };
  }, [kfMenu]);

  /* ── 그리기 ── */
  const curIt = items.find((x) => time >= x.start && time < x.start + x.dur);
  /** 막대 위 키프레임 — 캡컷처럼 늘 보이고, 누르면 그 자리로 · 끌면 옮긴다 (2026-12-25 사장님 "클립에도 키프레임이 나타나야지") */
  const kfDots = (pk: Pick, o: { kf?: Keyframe[]; fx?: Layer["fx"]; trk?: boolean }, start: number, dur: number, x0: number, top: number | string = "50%") => (
    <KfMarks kf={o.kf} more={o.fx?.grade?.kf} start={start} dur={dur} now={time - start} x={(t) => X(t) - x0} per={X(1)} top={top}
      onGo={(t) => { p.onPicks([pk], false); p.onSeek(t); }} onMove={p.onKfMove && !o.fx?.track ? (a, b) => p.onKfMove!(pk, a, b) : undefined}
      onMenu={p.onKfEase && !o.fx?.track && !o.trk ? (t, x, y) => {
        const ks = [...(o.kf || [])].sort((a, b) => a.t - b.t), i = ks.findIndex((q) => q.t === t), s = i === ks.length - 1 ? i - 1 : i; // 마지막 점은 그 앞 구간
        if (!picked(pk.kind, pk.id)) p.onPicks([pk], false);
        tipDone(); setKfMenu({ pk, t, x, y, seg: s >= 0 ? ks[s].t : null, e: s >= 0 ? ks[s].e || "linear" : "linear" });
      } : undefined} />
  );
  /** 소리 부분 위 볼륨 키프레임 (2026-12-25 사장님 "오디오 부분에 보이도록") — 트랙을 넓히면 볼륨 선(VolLine)의 점이 대신한다 */
  const volDots = (pk: Pick, tg: { kind: "clip" | "layer"; id: string }, kf: VolKf[] | undefined, start: number, dur: number, x0: number, top: number | string = "50%") => kf?.length ? (
    <KfMarks vol kf={kf} start={start} dur={dur} now={time - start} x={(t) => X(t) - x0} per={X(1)} top={top} onGo={(t) => { p.onPicks([pk], false); p.onSeek(t); }}
      onMove={p.onVol ? (a, b) => p.onVol!(tg, { volKf: [...kf.filter((q) => q.t !== a && Math.abs(q.t - b) >= 0.5 / 30), { ...kf.find((q) => q.t === a)!, t: +b.toFixed(3) }].sort((m, n) => m.t - n.t) }, true) : undefined}
      onMenu={p.onVol ? (t, x, y) => { if (!picked(pk.kind, pk.id)) p.onPicks([pk], false); setKfMenu({ pk, t, x, y, seg: null, e: "linear", del: () => { const n = kf.filter((q) => q.t !== t); p.onVol!(tg, { volKf: n.length ? n : null }, true); } }); } : undefined} />
  ) : null;
  /** 애니메이션 자리 — 캡컷처럼 막대 아래에 인은 앞에서, 아웃은 뒤에서 걸리는 만큼 흰 선. 반복·조합은 막대 끝까지 (2026-12-25 사장님) */
  const animMarks = (m: { i: number; o: number; all?: boolean } | null, bottom = 3) => {
    if (!m || (!m.i && !m.o && !m.all)) return null;
    const line = (key: string, st: React.CSSProperties, tick?: "left" | "right") => (
      <span key={key} data-animmark={key} style={{ position: "absolute", bottom, height: 2, background: "#fff", boxShadow: "0 0 2px rgba(0,0,0,.9)", pointerEvents: "none", zIndex: 2, ...st }}>
        {tick && <i style={{ position: "absolute", [tick]: 0, bottom: 0, width: 2, height: 6, background: "#fff", boxShadow: "0 0 2px rgba(0,0,0,.9)" }} />}
      </span>
    );
    return <>{m.all && line("all", { left: 0, right: 0, opacity: m.i || m.o ? 0.45 : 1 })}{m.i > 0 && line("in", { left: 0, width: Math.max(3, X(m.i)) }, "right")}{m.o > 0 && line("out", { right: 0, width: Math.max(3, X(m.o)) }, "left")}</>;
  };
  const fxMarks = (fx: Layer["fx"], T: number) => (animHas(fx?.anim) ? (mixOf(fx!.anim!.mix?.id) ? { i: 0, o: 0, all: true } : animDur(fx!.anim!, T)) : null);
  const lookMarks = (an: ReturnType<typeof animOf>, T: number) => (an ? { ...animLens(an, T), all: Boolean(an.emph || an.grow) } : null);
  const handles = (onL: (e: React.PointerEvent) => void, onR: (e: React.PointerEvent) => void) => (
    <>
      <span onPointerDown={onL} title="끌어서 앞 다듬기" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: "#fff", cursor: "ew-resize" }} />
      <span onPointerDown={onR} title="끌어서 뒤 다듬기" style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 6, background: "#fff", cursor: "ew-resize" }} />
    </>
  );
  const layerBar = (l: Layer, track: number, r: Row, linked = false) => {
    const rg = ranges.get(l.id)!;
    const on = picked("layer", l.id);
    const vid = isVid(l);
    const col = linked ? COL.video : l.type === "text" || l.nt ? COL.text : l.type === "music" ? COL.music : l.type === "sfx" ? COL.sfx : vid ? COL.video : isSticker(l) ? COL.sticker : COL.image;
    const w = Math.max(5, X(rg.e) - X(rg.s));
    const icon = l.type === "text" || l.nt ? "font" : l.type === "music" ? "music" : l.type === "sfx" ? "bell" : vid ? "video" : isSticker(l) ? "sticker" : "image";
    const a = l.asset ? project.assets[l.asset] : null;
    const thumb = (l.type === "image" && a && (a.thumb || (a.kind === "image" ? a.url : ""))) || "";
    // 영상·사진 — 메인 클립처럼 그림 띠 + 위에 이름 (캡컷처럼, 2026-12-24 사장님). 그래픽(스티커)·글자는 색 막대 그대로
    //  사진(PNG 등)은 그림을 깔지 않는다 — 색 막대와 이름만 (2026-12-24 사장님 "PNG 이렇게 보이게 하지마 복잡해 보여")
    const strip = !linked && vid && Boolean(thumb) && !isSticker(l) && r.h >= 40;
    const sound = strip && vid && !l.pair && Boolean(a?.hasAudio);
    const sVol = l.muted ? 0 : l.volume ?? 1;
    if (strip) return (
      <div key={l.id} data-pk={`layer:${l.id}`} onContextMenu={onCtx({ kind: "layer", id: l.id })} onPointerDown={(e) => startLayer(l, "move", track, e)}
        title={`${layerTitle(l)} — 끌어서 시각·트랙 옮기기 · 양 끝으로 길이`}
        style={{ position: "absolute", left: X(rg.s), top: r.y + 2, width: w, height: r.h - 4, borderRadius: 7, boxSizing: "border-box", overflow: "hidden", cursor: "grab", opacity: l.off ? 0.4 : 1, color: "#fff",
          border: `${on ? 2 : 1}px solid ${on ? "#fff" : col}`, boxShadow: on ? "0 0 0 1px #fff" : undefined, background: "#0d4d52" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 14, bottom: sound ? 13 : 2, background: `#123 url("${thumb}") repeat-x left center / auto 100%`, pointerEvents: "none" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 14, display: "flex", alignItems: "center", gap: 3, padding: "0 4px", pointerEvents: "none", overflow: "hidden" }}>
          <span style={{ display: "flex", flexShrink: 0 }}><Icon name={icon} size={10} /></span>
          {w > 40 && <span style={{ fontSize: 10, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{a?.name || layerTitle(l)}</span>}
          {w > 46 && <span style={{ marginLeft: "auto", flexShrink: 0, fontSize: 9.5, fontWeight: 700, padding: "0 4px", borderRadius: 3, background: "rgba(0,0,0,.35)" }}>{(rg.e - rg.s).toFixed(2)}</span>}
        </div>
        {sound && (
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 13, background: sVol > 0 ? "rgba(8,60,58,.85)" : "rgba(0,0,0,.6)", borderTop: `1px solid ${COL.source}`, pointerEvents: "none" }}>
            <span style={{ position: "absolute", left: 4, top: 0, fontSize: 8.5, fontWeight: 700, lineHeight: "12px", whiteSpace: "nowrap", textShadow: "0 1px 2px #000" }}>{sVol > 0 ? `영상 소리 ${Math.round(sVol * 100)}%` : "영상 소리 꺼짐"}</span>
          </div>
        )}
        {animMarks(fxMarks(l.fx, rg.e - rg.s), sound ? 15 : 3)}
        {kfDots({ kind: "layer", id: l.id }, l, rg.s, rg.e - rg.s, X(rg.s), sound ? "44%" : "56%")}
        {sound && volDots({ kind: "layer", id: l.id }, { kind: "layer", id: l.id }, l.volKf, rg.s, rg.e - rg.s, X(rg.s), "calc(100% - 7px)")}
        {on && !locked(r.id) && handles((e) => startLayer(l, "l", track, e), (e) => startLayer(l, "r", track, e))}
      </div>
    );
    return (
      <div key={l.id + (linked ? "_a" : "")} data-pk={`layer:${l.id}`} onContextMenu={onCtx({ kind: "layer", id: l.id })} onPointerDown={(e) => (linked ? pickOne({ kind: "layer", id: l.id }, e) : startLayer(l, "move", track, e))}
        title={`${linked ? "올린 영상 소리 · " : ""}${layerTitle(l)} — ${linked ? "영상과 연결 (영상을 옮기면 같이 · 오른쪽 클릭 = 연결 해제)" : l.pair ? "연결 해제됨 — 따로 옮겨요 (오른쪽 클릭 = 연결)" : "끌어서 시각·트랙 옮기기 · 양 끝으로 길이"}`}
        style={{ position: "absolute", left: X(rg.s), top: r.y + 3, width: w, height: r.h - 6, borderRadius: 6, background: `${col}${linked ? "88" : "e6"}`, /* 레이어 막대엔 그림을 깔지 않는다 — 색과 이름만 (2026-12-24 사장님 "레이어 위에 굳이 지저분하게 영상 보여주지마") */ border: `1px solid ${on ? "#fff" : col}`, boxShadow: on ? "0 0 0 1px #fff" : undefined, boxSizing: "border-box", overflow: "hidden", cursor: linked ? "pointer" : "grab", opacity: l.off ? 0.4 : 1, display: "flex", alignItems: "center", gap: 3, padding: "0 4px", color: "#fff" }}>
        <span style={{ display: "flex", flexShrink: 0, filter: "drop-shadow(0 1px 1px #000)" }}><Icon name={icon} size={11} /></span>
        <span style={{ fontSize: 10.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", pointerEvents: "none", textShadow: "0 1px 2px #000" }}>{l.type === "sfx" ? l.name || l.sfx : vid ? (linked ? "소리 · " : "") + (a?.name || "영상") : layerTitle(l)}</span>
        {!linked && (l.type === "image" || l.type === "text") && animMarks(vid ? fxMarks(l.fx, rg.e - rg.s) : lookMarks(animOf(project, l), rg.e - rg.s))}
        {!linked && kfDots({ kind: "layer", id: l.id }, l, rg.s, rg.e - rg.s, X(rg.s))}
        {on && !linked && !locked(r.id) && handles((e) => startLayer(l, "l", track, e), (e) => startLayer(l, "r", track, e))}
        {(linked || l.type === "music" || l.type === "sfx") && r.h < WIDE_A && volDots({ kind: "layer", id: l.id }, { kind: "layer", id: l.id }, l.volKf, rg.s, rg.e - rg.s, X(rg.s))}
        {(linked || l.type === "music" || l.type === "sfx") && r.h >= WIDE_A && p.onVol && (
          <VolLine width={w} height={r.h - 4} dur={Math.max(0.01, rg.e - rg.s)} gain={l.muted ? 0 : l.volume ?? 1} kf={l.volKf} onChange={(pt, f) => p.onVol!({ kind: "layer", id: l.id }, pt, f)} />
        )}
      </div>
    );
  };

  /* ── 도구 (프리미어 도구 막대) — 선택 말고 다른 도구면 누르기를 먼저 받는다 ── */
  const tool = p.tool || "v";
  const onToolDown = (e: React.PointerEvent) => {
    if (tool === "v" || e.button !== 0) return;
    const tgt = e.target as HTMLElement;
    if (tgt.closest("[data-ruler]")) return; // 눈금은 재생 막대 옮기기 그대로
    e.preventDefault();
    e.stopPropagation();
    const t = Math.max(0, Math.min(total, xOf(e) / k));
    const yy = yOf(e);
    if (tool === "h") {
      const sc = scrollRef.current, bd = bodyRef.current;
      if (!sc || !bd) return;
      const x0 = e.clientX, y0 = e.clientY, l0 = sc.scrollLeft, t0 = bd.scrollTop;
      const mv = (ev: PointerEvent) => { sc.scrollLeft = l0 - (ev.clientX - x0); bd.scrollTop = t0 - (ev.clientY - y0); };
      window.addEventListener("pointermove", mv);
      window.addEventListener("pointerup", () => window.removeEventListener("pointermove", mv), { once: true });
      return;
    }
    if (tool === "c") {
      const el = tgt.closest<HTMLElement>("[data-pk]");
      if (!el) return;
      const [kind, id] = String(el.dataset.pk).split(":") as [Pick["kind"], string];
      p.onRazor?.({ kind, id }, tools.snap && Math.abs(t - time) < 6 / k ? time : t);
      return;
    }
    if (tool === "a") {
      // 누른 곳부터 뒤에 시작하는 것 모두 (모든 트랙)
      const out: Pick[] = [];
      for (const it of items) if (it.start >= t - 0.001) out.push({ kind: "clip", id: it.clip.id });
      for (const [id, r] of ranges) if (r.s >= t - 0.001) out.push({ kind: "layer", id });
      p.onPicks(out, false);
      return;
    }
    if (tool === "t") {
      const r = rows.find((q) => yy >= q.y && yy < q.y + q.h);
      p.onAddText?.(t, r?.kind === "v" ? r.n : newTop(yy) ? NV + 1 : 2);
    }
  };

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", background: C.bg, fontFamily: FONT }}>
      {/* 도구 줄 */}
      {/* 도구 줄 — 캡컷처럼 아이콘 크게·간격 넉넉, 시각은 플레이어 아래에 (2026-12-24 사장님 "캡컷과 똑같이") */}
      <style>{`.gsv-zoom{-webkit-appearance:none;appearance:none;background:transparent;height:16px;cursor:pointer}.gsv-zoom::-webkit-slider-runnable-track{height:2px;border-radius:1px;background:#5a5a60}.gsv-zoom::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-5px;border-radius:50%;background:#fff}`}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 4, height: 40, padding: "0 10px", borderBottom: `1px solid ${C.line}`, overflowX: "auto", flexShrink: 0, background: C.panel }}>
        {p.lead}
        {p.lead ? <span style={{ width: 1, height: 16, background: C.line, margin: "0 4px" }} /> : null}
        <IconBtn icon="undo" title="되돌리기 (Ctrl+Z)" onClick={tools.undo} />
        <IconBtn icon="redo" title="다시 하기 (Ctrl+Y)" onClick={tools.redo} />
        <span style={{ width: 1, height: 16, background: C.line, margin: "0 4px" }} />
        <IconBtn icon="splitHere" title="재생 막대 자리에서 나누기 (Ctrl+B) — 고른 것, 없으면 메인 클립" onClick={tools.split} disabled={!curIt && !picks.length} />
        <IconBtn icon="trimL" title="재생 막대 앞을 잘라 내기 (Q)" onClick={() => tools.trimHere("l")} disabled={!curIt && !picks.length} />
        <IconBtn icon="trimR" title="재생 막대 뒤를 잘라 내기 (W)" onClick={() => tools.trimHere("r")} disabled={!curIt && !picks.length} />
        <IconBtn icon="trash" title="지우기 (Delete)" onClick={tools.remove} disabled={!picks.length} />
        <span style={{ width: 1, height: 16, background: C.line, margin: "0 4px" }} />
        <IconBtn icon="flipH" title="좌우 반전" onClick={tools.flip} disabled={!picks.length} />
        <IconBtn icon="rotate" title="90도 돌리기" onClick={tools.rotate} disabled={!picks.length} />
        <IconBtn icon={tools.keyState.on ? "diamondFill" : "diamond"} title={tools.keyState.on ? "이 시각 키프레임 빼기" : "키프레임 — 모든 항목을 이 시각에 찍기 (항목마다는 오른쪽 속성 칸 ◇)"} on={tools.keyState.on} onClick={tools.key} disabled={!tools.keyState.can} />
        {tools.cams.length > 1 && <>
          <span style={{ width: 1, height: 16, background: C.line, margin: "0 4px" }} />
          {tools.cams.map((c, i) => (
            <button key={c.asset} type="button" data-camtool={c.letter} onClick={() => tools.onCam(i)} title={`${c.letter} 화면 보이기 — ${c.name} (${i + 1})`}
              style={{ width: 26, height: 24, padding: 0, flexShrink: 0, border: `1px solid ${tools.camNow === i ? C.sel : C.line2}`, borderRadius: 5, background: "transparent", color: tools.camNow === i ? C.sel : C.text, fontSize: 12, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>{c.letter}</button>
          ))}
        </>}
        <span style={{ flex: 1, minWidth: 8 }} />
        {/* 캡컷처럼 — 메인 트랙 자석 · 자동 맞춤 · 미리보기 축 (2026-12-24 사장님 "여기도 기능 넣어달라니까") */}
        <IconBtn icon="magnet" title={tools.magnet ? "메인 트랙 자석 끄기 — 지운 클립 자리를 빈 공간으로 남겨요" : "메인 트랙 자석 켜기 — 지우면 뒤 클립이 당겨져 붙어요"} on={tools.magnet} onClick={tools.onMagnet} />
        <IconBtn icon="snapEdge" title={tools.snap ? "자동 맞춤 끄기 — 끌 때 끝에 붙지 않게" : "자동 맞춤 켜기 — 끌 때 클립 끝·키프레임·재생 막대에 붙어요"} on={tools.snap} onClick={tools.onSnap} />
        <IconBtn icon="axis" title={tools.axis ? "미리보기 축 끄기" : "미리보기 축 켜기 — 마우스를 올린 자리 화면이 플레이어에 보여요"} on={tools.axis} onClick={tools.onAxis} />
        <span style={{ width: 1, height: 18, background: C.line, margin: "0 6px" }} />
        <IconBtn icon="minus" title="작게 보기 (Ctrl+휠)" onClick={() => zoomTo(k / 1.4)} />
        <input type="range" min={0} max={100} step={1} value={Math.round((Math.log(k / 4) / Math.log(100)) * 100)} onChange={(e) => zoomTo(4 * Math.pow(100, Number(e.target.value) / 100))} title="타임라인 확대·축소" className="gsv-zoom" style={{ width: 110 }} />
        <IconBtn icon="plus" title="크게 보기 (Ctrl+휠)" onClick={() => zoomTo(k * 1.4)} />
        <IconBtn icon="fit" title="영상 전체가 한눈에 보이게" onClick={fitAll} />
      </div>

      <div ref={bodyRef} onScroll={(e) => setVTop(e.currentTarget.scrollTop)} onPointerDown={blankOff} style={{ flex: 1, minHeight: 0, display: "flex", overflowY: "auto", overflowX: "hidden" }}>
        {/* 트랙 머리 */}
        <div style={{ position: "relative", width: HEAD, flexShrink: 0, height: fullH, background: C.panel, borderRight: `1px solid ${C.line}` }}>
          <div style={{ position: "absolute", left: 0, top: vTop, width: HEAD, height: RULER, display: "flex", alignItems: "center", gap: 3, padding: "0 5px", boxSizing: "border-box", borderBottom: `1px solid ${C.line}`, background: C.panel, zIndex: 8 }}>
            {/* 트랙 더하기 단추는 뺐다 (캡컷처럼) — 맨 위 칸막이에 끌어 놓거나 트랙 오른쪽 클릭 메뉴로 */}
          </div>
          {rows.map(head)}
          <div style={{ position: "absolute", left: 0, top: VTOP - SUB_GAP, width: HEAD, height: SUB_GAP, background: C.line2, pointerEvents: "none" }} />
        </div>
        {/* 시간 막대 */}
        <div ref={scrollRef} data-tlscroll="" onPointerDown={blankOff} onWheel={onWheel} onMouseMove={hovMove} onMouseLeave={hovLeave} style={{ position: "relative", flex: 1, minWidth: 0, height: fullH, overflowX: "auto", overflowY: "hidden" }}
          onDragOver={onDragOver} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) { setDropRow(""); setSnapHit(null); setTransCut(null); hideNo(); setMGhost(null); } }} onDrop={onDrop}>
          <div data-tool={tool} style={{ position: "relative", width, height: fullH, cursor: TOOL_CURSOR[tool] }} onPointerDownCapture={onToolDown} onPointerDown={(e) => { if (e.target === e.currentTarget) startBand(e); }}>
            {/* 면도칼일 때는 클립·막대 위에서도 면도칼 커서 (클립의 "잡기" 커서보다 먼저) */}
            {tool === "c" && <style>{`[data-tool="c"] [data-pk], [data-tool="c"] [data-pk] * { cursor: ${RAZOR_CURSOR} !important; }`}</style>}
            {/* 눈금 */}
            <div data-ruler="" onPointerDown={startScrub} style={{ position: "absolute", left: 0, top: vTop, width, height: RULER, background: C.panel, borderBottom: `1px solid ${C.line}`, cursor: "pointer", zIndex: 8 }}>
              {ticks.map((t) => (
                <div key={t} style={{ position: "absolute", left: X(t), top: 0, height: RULER, borderLeft: `1px solid ${C.line2}`, pointerEvents: "none" }}>
                  <span style={{ position: "absolute", left: 3, top: 4, fontSize: 10, color: C.dim, whiteSpace: "nowrap" }}>{tlabel(t, step)}</span>
                </div>
              ))}
            </div>
            {/* 줄 바탕 */}
            {rows.map((r) => (
              <div key={r.id} onPointerDown={(e) => { if (e.target === e.currentTarget) startBand(e); }}
                style={{ position: "absolute", left: 0, top: r.y, width, height: r.h, borderBottom: `1px solid ${C.line}`, background: dropRow === r.id ? "rgba(59,130,246,0.18)" : r.kind === "v1" ? "rgba(255,255,255,0.03)" : undefined }} />
            ))}
            {/* 자막 줄 아래 칸막이 (프리미어처럼) */}
            <div style={{ position: "absolute", left: 0, top: VTOP - SUB_GAP, width, height: SUB_GAP, background: C.line2, pointerEvents: "none" }} />
            {dropRow === `V${NV + 1}` && <div style={{ position: "absolute", left: 0, top: VTOP - 3, width, height: 3, background: C.accent, pointerEvents: "none" }} />}

            {/* V2… */}
            {vPlace.map((q) => layerBar(q.l, q.track, rowOf(`V${q.track}`)))}
            {!vPlace.length && rows.some((r) => r.id === "V2") && <span style={{ position: "absolute", left: 8, top: rowOf("V2").y + 12, fontSize: 11, color: C.dim, pointerEvents: "none" }}>왼쪽 자료 칸의 사진·영상·그래픽을 여기로 끌어 놓으세요</span>}

            {/* 자막 */}
            {items.map((it) => {
              const r = rowOf("SUB");
              const lines = capLines(project, it.clip, it.dur, Wd, Hd);
              if (!lines.length) return null;
              const on0 = picked("sub", it.clip.id);
              return lines.map((ln, i) => { if (ln.cut) return null; const on = on0 && barOn(picks.find((x) => x.kind === "sub" && x.id === it.clip.id), i, lines.length); return (
                <div key={`${it.clip.id}_${i}`} data-pk={`sub:${it.clip.id}`} onPointerDown={(e) => { e.stopPropagation(); pickBar(it.clip.id, i, lines.length, e); if (e.button === 0 && p.onSubDetach) subDrag(it.clip.id, i, it.start + ln.s, it.start + ln.e, e); }} title={`메인텍스트 — 눌러서 고르기 · 아래 트랙으로 끌어 내리면 일반 텍스트 (말소리에 붙어 있어 좌우로는 안 움직여요)\n${ln.text}`}
                  style={{ position: "absolute", left: X(it.start + ln.s) + 1, top: r.y + 2, width: Math.max(3, X(ln.e - ln.s) - 2), height: r.h - 4, borderRadius: 3, background: `${COL.sub}bb`, border: `1px solid ${on ? "#fff" : COL.sub}`, boxShadow: on ? "0 0 0 1px #fff" : undefined, boxSizing: "border-box", overflow: "hidden", cursor: "pointer", opacity: project.settings.subtitle.on ? 1 : 0.35 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: "#fff", padding: "0 4px", whiteSpace: "nowrap", lineHeight: `${r.h - 5}px`, pointerEvents: "none" }}>{ln.text.replace(/\n/g, " ")}</span>
                  {animMarks(lookMarks(subAnimOf(project, it.clip, i), ln.e - ln.s))}
                  {kfDots({ kind: "sub", id: it.clip.id }, { kf: it.clip.subKf?.filter((q) => q.t >= ln.s - 0.02 && (q.t < ln.e || i === lines.length - 1)) }, it.start, it.dur, X(it.start + ln.s))}
                </div>
              ); });
            })}

            {/* V1 메인 */}
            {(() => { mvAt.current = moving ? moveLayout(moving.id, moving.idx) : null; return null; })()}
            {items.map((it, i) => {
              const r = rowOf("V1");
              const c = it.clip;
              const a = project.assets[c.visual?.asset || (c.type !== "voice" ? c.src?.asset || "" : "")] || null;
              const thumb = a ? a.thumb || (a.kind === "image" ? a.url : "") : "";
              const on = picked("clip", c.id);
              const w = Math.max(3, X(it.dur));
              const name = clipText(c).trim() || a?.name || (c.gap ? "빈 공간" : c.type === "silence" ? "말 없는 구간" : "화면 없음");
              return (
                <React.Fragment key={c.id}>
                  <div data-tlclip={c.id} data-pk={`clip:${c.id}`} onContextMenu={onCtx({ kind: "clip", id: c.id })} onPointerDown={(e) => startClip(it, e)} onDoubleClick={() => { if (project.editMode !== "timeline") p.onOpenText(c.id); }}
                    title={`클립 ${i + 1} · ${fmtTime(it.dur)}\n${name}${project.editMode === "timeline" ? "" : "\n끌어서 순서 바꾸기 · 두 번 누르면 텍스트 편집에서 단어 고치기"}`}
                    style={{ position: "absolute", left: moving?.id === c.id ? moving.x : X(mvAt.current?.get(c.id) ?? it.start), top: r.y + 2 + (moving?.id === c.id ? -6 : 0), width: w, height: r.h - 4, boxSizing: "border-box", borderRadius: 7, overflow: "hidden", cursor: moving?.id === c.id ? "grabbing" : "grab",
                      zIndex: moving?.id === c.id ? 20 : undefined, transition: moving && moving.id !== c.id ? "left 120ms ease-out" : undefined, pointerEvents: moving?.id === c.id ? "none" : undefined,
                      border: `${on ? 2 : 1}px solid ${on ? "#fff" : COL.main}`, boxShadow: moving?.id === c.id ? "0 8px 22px rgba(0,0,0,.6), 0 0 0 1px #fff" : on ? "0 0 0 1px #fff" : undefined, background: "#0d4d52", opacity: moving?.id === c.id ? 0.92 : 1 }}>
                    {/* 캡컷처럼 — 위 띠에 이름·길이, 그 아래 그림 띠 (2026-12-24 사장님 "그냥 이렇게 깔끔하게") */}
                    {thumb && <div style={{ position: "absolute", left: 0, right: 0, top: 16, bottom: srcPiece(c) && !c.unlink ? 18 : 2, background: `#123 url("${thumb}") repeat-x left center / auto 100%`, pointerEvents: "none" }} />}
                    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 16, display: "flex", alignItems: "center", gap: 4, padding: "0 4px", pointerEvents: "none", overflow: "hidden" }}>
                      <span style={{ fontSize: 10, fontWeight: 800, color: "#fff" }}>{i + 1}</span>
                      {w > 60 && <span style={{ fontSize: 10, color: "#e5e7eb", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{name}</span>}
                      {w > 46 && <span style={{ marginLeft: "auto", flexShrink: 0, fontSize: 9.5, fontWeight: 700, color: "#fff", padding: "0 4px", borderRadius: 3, background: "rgba(0,0,0,.35)" }}>{it.dur.toFixed(2)}</span>}
                    </div>
                    {/* 영상의 소리 — 캡컷처럼 클립 아래쪽에 같이 (연결 해제하면 아래 소리 줄로 따로) */}
                    {srcPiece(c) && !c.unlink && <ClipWave project={project} it={it} />}
                    {srcPiece(c) && !c.unlink && c.type !== "voice" && volDots({ kind: "clip", id: c.id }, { kind: "clip", id: c.id }, c.volKf, it.start, it.dur, X(it.start), "calc(100% - 9px)")}
                    {(c.adj || c.rot || (c.opacity ?? 1) < 1) && w > 36 && <span title="필터·돌리기·진하기" style={{ position: "absolute", left: 4, bottom: 2, color: "#fff", display: "flex", pointerEvents: "none", filter: "drop-shadow(0 1px 1px #000)" }}><Icon name="adjust" size={10} /></span>}
                    {animMarks(fxMarks(c.fx, it.dur), srcPiece(c) && !c.unlink ? 20 : 3)}
                    {kfDots({ kind: "clip", id: c.id }, c, it.start, it.dur, X(it.start), srcPiece(c) && !c.unlink ? "46%" : "58%")}
                    {on && !locked("V1") && handles((e) => startTrim(it, "l", e), (e) => startTrim(it, "r", e))}
                  </div>
                  {i > 0 && !transOf(items[i - 1], it) && (
                    <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => pickOne({ kind: "trans", id: c.id }, e)} title={c.trans ? "화면전환 — 눌러서 고르기" : "여기에 화면전환 넣기"}
                      style={{ position: "absolute", left: X(it.start) - 8, top: r.y + r.h / 2 - 8, width: 16, height: 16, padding: 0, borderRadius: 3, border: `1px solid ${c.trans ? (picked("trans", c.id) ? "#fff" : "#9ec5ff") : "transparent"}`, background: c.trans ? C.accent : "transparent", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", opacity: c.trans ? 1 : 0, zIndex: 2 }}
                      onMouseEnter={(e) => { e.currentTarget.style.opacity = "1"; if (!c.trans) e.currentTarget.style.background = C.card; }}
                      onMouseLeave={(e) => { if (!c.trans) { e.currentTarget.style.opacity = "0"; e.currentTarget.style.background = "transparent"; } }}>
                      <Icon name={c.trans ? "transition" : "plus"} size={11} />
                    </button>
                  )}
                </React.Fragment>
              );
            })}
            {/* 위 화면(B·C)이 보이는 동안 1번 트랙 그림은 어둡게 */}
            {tools.cams.length > 1 && !moving && vPlace.filter((q) => !q.l.off && isMate(project, q.l)).map((q) => { const r = rowOf("V1"), g = ranges.get(q.l.id)!; return <div key={`dim${q.l.id}`} data-camdim="" style={{ position: "absolute", left: X(g.s), top: r.y + 4, width: X(g.e - g.s), height: Math.max(0, r.h - 24), background: "rgba(0,0,0,.6)", pointerEvents: "none" }} />; })}
            {/* 화면전환 막대 — 경계를 가운데 두고 전환 길이만큼 (프리미어처럼). 마우스를 올리면 시작·끝·길이 */}
            {items.map((it, i) => {
              const tr = i > 0 ? transOf(items[i - 1], it) : null;
              if (!tr) return null;
              const r = rowOf("V1"), on = picked("trans", it.clip.id);
              const s0 = it.start - tr.a, e0 = it.start + tr.b;
              return (
                <div key={"tr" + it.clip.id} data-pk={`trans:${it.clip.id}`} onPointerDown={(e) => { e.stopPropagation(); pickOne({ kind: "trans", id: it.clip.id }, e); }}
                  title={`${transLabel(tr.type)}\n시작: ${fmtTime(s0)}\n끝: ${fmtTime(e0)}\n길이: ${(tr.a + tr.b).toFixed(2)}초`}
                  style={{ position: "absolute", left: X(s0), top: r.y + r.h * 0.3, width: Math.max(8, X(e0) - X(s0)), height: r.h * 0.42, boxSizing: "border-box", borderRadius: 3, zIndex: 3, cursor: "pointer", overflow: "hidden",
                    background: "linear-gradient(to top right, rgba(15,23,42,.92) 49.5%, rgba(255,255,255,.55) 50%, rgba(15,23,42,.92) 50.5%)", border: `1.5px solid ${on ? "#fff" : "#cbd5e1"}`, display: "flex", alignItems: "center", padding: "0 5px" }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textShadow: "0 1px 2px #000", pointerEvents: "none" }}>{transLabel(tr.type)}</span>
                  {on && (["l", "r"] as const).map((sd) => (
                    <span key={sd} onPointerDown={(e) => startTransLen(it, false, e)} title="끌어서 전환 길이" style={{ position: "absolute", [sd === "l" ? "left" : "right"]: 0, top: 0, bottom: 0, width: 5, background: "#fff", cursor: "ew-resize" }} />
                  ))}
                </div>
              );
            })}
            {/* 오디오 크로스페이드 막대 — A1 소리 경계 */}
            {items.map((it, i) => {
              const xf = i > 0 ? Math.min(Number(it.clip.xfade) || 0, items[i - 1].dur * 0.9, it.dur * 0.9) : 0;
              if (xf < 0.05) return null;
              const r = rowOf("A1"), on = picked("trans", it.clip.id + ":a");
              const s0 = it.start - xf / 2, e0 = it.start + xf / 2;
              return (
                <div key={"xf" + it.clip.id} onPointerDown={(e) => { e.stopPropagation(); pickOne({ kind: "trans", id: it.clip.id + ":a" }, e); }}
                  title={`크로스페이드 (오디오)\n시작: ${fmtTime(s0)}\n끝: ${fmtTime(e0)}\n길이: ${xf.toFixed(2)}초\nDelete = 빼기`}
                  style={{ position: "absolute", left: X(s0), top: r.y + r.h * 0.28, width: Math.max(8, X(e0) - X(s0)), height: r.h * 0.44, boxSizing: "border-box", borderRadius: 3, zIndex: 3, cursor: "pointer", overflow: "hidden",
                    background: "linear-gradient(to top right, rgba(6,40,38,.92) 49.5%, rgba(45,212,191,.8) 50%, rgba(6,40,38,.92) 50.5%)", border: `1.5px solid ${on ? "#fff" : "#2dd4bf"}`, display: "flex", alignItems: "center", padding: "0 5px" }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: "#fff", whiteSpace: "nowrap", textShadow: "0 1px 2px #000", pointerEvents: "none" }}>크로스페이드</span>
                  {on && (["l", "r"] as const).map((sd) => (
                    <span key={sd} onPointerDown={(e) => startTransLen(it, true, e)} title="끌어서 길이" style={{ position: "absolute", [sd === "l" ? "left" : "right"]: 0, top: 0, bottom: 0, width: 5, background: "#fff", cursor: "ew-resize" }} />
                  ))}
                </div>
              );
            })}
            {/* 끄는 자료가 놓일 자리 — 길이만큼 (프리미어처럼) */}
            {mGhost && (() => {
              const r = rows.find((q) => q.id === mGhost.row);
              const top = r ? r.y + 2 : VTOP - SUB_GAP - 2;
              const h = r ? r.h - 4 : H_V - 4;
              return (
                <div style={{ position: "absolute", left: X(mGhost.s), top, width: Math.max(4, X(mGhost.len)), height: h, boxSizing: "border-box", borderRadius: 3, zIndex: 6, pointerEvents: "none", overflow: "hidden",
                  border: `2px solid ${C.accent}`, background: mediaDrag.thumb ? `rgba(37,99,235,.35) url("${mediaDrag.thumb}") repeat-x left center / auto 100%` : "rgba(37,99,235,.35)", display: "flex", alignItems: "flex-start", gap: 4, padding: "1px 5px" }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: "#fff", whiteSpace: "nowrap", textShadow: "0 1px 2px #000", background: "rgba(0,0,0,.45)", borderRadius: 2, padding: "0 4px" }}>
                    {mGhost.label || mediaDrag.name} · {fmtTime(mGhost.len)}
                  </span>
                </div>
              );
            })()}
            {transNo && createPortal(
              <div data-transno="" style={{ position: "fixed", left: Math.max(180, Math.min(window.innerWidth - 180, transNo.x)), top: Math.max(8, transNo.y - 48), transform: "translateX(-50%)", zIndex: 99999, padding: "8px 16px", borderRadius: 18, background: "#fff", color: "#111", fontSize: 12.5, fontWeight: 500, fontFamily: FONT, whiteSpace: "nowrap", boxShadow: "0 4px 16px rgba(0,0,0,.4)", pointerEvents: "none" }}>{transNo.text}</div>, document.body)}
            {/* 전환을 끌고 오면 놓일 경계 표시 */}
            {transCut && (() => {
              const r = rowOf(transCut.audio ? "A1" : "V1");
              const i = items.findIndex((x) => x.clip.id === transCut.id), a = Math.max(20, X(Math.min(0.5, (items[i - 1]?.dur || 1) * 0.45))), w2 = Math.max(20, X(Math.min(0.5, (items[i]?.dur || 1) * 0.45)));
              return <div data-transcut="" style={{ position: "absolute", left: X(transCut.t) - a, top: r.y, width: a + w2, height: r.h, borderRadius: 4, background: "rgba(255,255,255,0.45)", pointerEvents: "none", zIndex: 30 }}>
                <svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" style={{ position: "absolute", left: a - 9, top: r.h / 2 - 7, filter: "drop-shadow(0 0 2px rgba(0,0,0,.6))" }}><path d="M2 2l14 10V2L2 12z" /></svg>
              </div>;
            })()}
            {/* V1 — 다음 클립 영상을 앞 클립 끝으로 이어 깐 부분 (화면 경계가 그만큼 앞으로) */}
            {(project.layers || []).filter((l) => l.lead && ranges.has(l.id)).map((l) => {
              const r = rowOf("V1");
              const rg = ranges.get(l.id)!;
              const owner = items.find((x) => x.clip.id === l.lead);
              if (!owner || rg.s >= owner.start - 0.01) return null;
              const a = l.asset ? project.assets[l.asset] : null;
              const thumb = a?.thumb || "";
              const s0 = rg.s, e0 = owner.start; // 앞 클립 끝 ~ 이 클립 시작
              return (
                <div key={l.id} title={`${items.indexOf(owner) + 1}번 영상을 ${(e0 - s0).toFixed(1)}초 먼저 시작 — 앞 클립 끝을 채워요 (V1 안에서 이어 깔기)`}
                  style={{ position: "absolute", left: X(s0), top: r.y + 2, width: Math.max(2, X(e0) - X(s0)), height: r.h - 4, boxSizing: "border-box", borderRadius: "3px 0 0 3px", overflow: "hidden", pointerEvents: "none",
                    border: `1px dashed ${COL.main}`, borderRight: 0, background: thumb ? `#123 url("${thumb}") repeat-x left center / auto 100%` : "#1d3a40", opacity: 0.9, zIndex: 1 }}>
                  <span style={{ position: "absolute", left: 3, top: 1, fontSize: 9.5, fontWeight: 800, color: "#fff", textShadow: "0 1px 2px #000" }}>↦{items.indexOf(owner) + 1}</span>
                </div>
              );
            })}
            {moving && mvAt.current && (() => {
              // 들어갈 자리 — 비켜 난 빈칸 테두리 (캡컷처럼)
              const me = items.find((x) => x.clip.id === moving.id);
              const r = rowOf("V1");
              const s0 = mvAt.current.get(moving.id) ?? 0;
              return me ? <div style={{ position: "absolute", left: X(s0) + 1, top: r.y + 3, width: Math.max(3, X(me.dur)) - 2, height: r.h - 6, border: `1.5px dashed ${C.accent}`, borderRadius: 7, background: "rgba(20,184,201,.08)", pointerEvents: "none", transition: "left 120ms ease-out" }} /> : null;
            })()}
            {!items.length && <span style={{ position: "absolute", left: 8, top: rowOf("V1").y + 18, fontSize: 11.5, color: C.dim }}>왼쪽 사진·영상을 여기로 끌어 놓으세요</span>}

            {/* A1 영상 소리 · A2 AI 목소리 */}
            {items.map((it) => {
              const c = it.clip;
              const out: React.ReactNode[] = [];
              const r1 = rowOf("A1"), r2 = rowOf("A2");
              if (srcPiece(c) && !c.unlink) { /* 클립 안에 같이 그린다 */ }
              else if (c.type !== "voice" && c.src && project.assets[c.src.asset]?.hasAudio) {
                const on = picked("src", c.id);
                out.push(<div key={c.id + "_a1"} onContextMenu={onCtx({ kind: "src", id: c.id })} style={{ position: "absolute", left: 0, top: r1.y, height: r1.h }}>
                  <AudioPiece project={project} it={it} kind="src" left={X(it.start)} width={X(it.dur)} height={r1.h} picked={on} onDown={(e) => { e.stopPropagation(); pickOne({ kind: "src", id: c.id }, e); }}>
                    {on && !locked("A1") && handles((e) => startTrim(it, "l", e), (e) => startTrim(it, "r", e))}
                    {r1.h < WIDE_A && volDots({ kind: "src", id: c.id }, { kind: "clip", id: c.id }, c.volKf, it.start, it.dur, X(it.start))}
                    {r1.h >= WIDE_A && p.onVol && <VolLine width={Math.max(2, X(it.dur) - 1)} height={r1.h - 4} dur={it.dur} gain={c.muted ? 0 : c.volume ?? 1} kf={c.volKf} onChange={(pt, f) => p.onVol!({ kind: "clip", id: c.id }, pt, f)} />}
                  </AudioPiece>
                </div>);
              } else if (c.visual && project.assets[c.visual.asset]?.kind === "video" && (c.visualVolume || 0) > 0) {
                // AI 목소리 클립에 넣은 영상의 소리
                const on = picked("src", c.id);
                out.push(<div key={c.id + "_a1v"} onContextMenu={onCtx({ kind: "src", id: c.id })} onPointerDown={(e) => { e.stopPropagation(); pickOne({ kind: "src", id: c.id }, e); }} title="넣은 영상 소리 — 눌러서 고르기"
                  style={{ position: "absolute", left: X(it.start), top: r1.y + 2, width: Math.max(2, X(it.dur) - 1), height: r1.h - 4, borderRadius: 3, background: `${COL.source}55`, border: `1px solid ${on ? "#fff" : COL.source}`, boxSizing: "border-box", cursor: "pointer" }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#fff", padding: "0 4px", whiteSpace: "nowrap" }}>넣은 영상 소리 {Math.round((c.visualVolume || 0) * 100)}%</span>
                </div>);
              }
              if (c.type === "voice" && c.voice && r2.h > 0) {
                const on = picked("voice", c.id);
                out.push(<div key={c.id + "_a2"} onContextMenu={onCtx({ kind: "voice", id: c.id })} style={{ position: "absolute", left: 0, top: r2.y, height: r2.h }}>
                  <AudioPiece project={project} it={it} kind="voice" left={X(it.start)} width={X(it.dur)} height={r2.h} picked={on} onDown={(e) => { e.stopPropagation(); pickOne({ kind: "voice", id: c.id }, e); }}>
                    {on && !locked("A2") && handles((e) => startTrim(it, "l", e), (e) => startTrim(it, "r", e))}
                    {r2.h < WIDE_A && volDots({ kind: "voice", id: c.id }, { kind: "clip", id: c.id }, c.volKf, it.start, it.dur, X(it.start))}
                    {r2.h >= WIDE_A && p.onVol && <VolLine width={Math.max(2, X(it.dur) - 1)} height={r2.h - 4} dur={it.dur} gain={c.muted ? 0 : c.volume ?? 1} kf={c.volKf} onChange={(pt, f) => p.onVol!({ kind: "clip", id: c.id }, pt, f)} />}
                  </AudioPiece>
                </div>);
              }
              return out;
            })}

            {/* A3… */}
            {aPlace.map((q) => layerBar(q.l, q.track, rowOf(`A${q.track}`), q.linked))}
            {/* 화면전환 효과음 — 전환과 연결 (전환을 옮기면 같이, 고르면 같이). Delete = 효과음만 빼기 */}
            {tSfx.map((q) => {
              const r = rowOf(`A${q.track}`);
              if (!r) return null;
              const on = picked("trans", q.id + ":s") || picked("trans", q.id);
              return (
                <div key={"ts" + q.id} data-pk={`trans:${q.id}:s`} onPointerDown={(e) => { e.stopPropagation(); pickOne({ kind: "trans", id: q.id + ":s" }, e); }}
                  title={`화면전환 효과음 · ${q.name}\n시작: ${fmtTime(q.s)}\n전환과 연결돼 있어요 (같이 골라져요) · Alt+누르기 = 효과음만 고르기 → Delete = 효과음만 빼기`}
                  style={{ position: "absolute", left: X(q.s), top: r.y + 2, width: Math.max(6, X(q.e) - X(q.s)), height: r.h - 4, boxSizing: "border-box", borderRadius: 3, overflow: "hidden", cursor: "pointer",
                    background: `${COL.sfx}cc`, border: `1px solid ${on ? "#fff" : COL.sfx}`, boxShadow: on ? "0 0 0 1px #fff" : undefined, display: "flex", alignItems: "center", gap: 3, padding: "0 4px", color: "#fff" }}>
                  <span style={{ display: "flex", flexShrink: 0, filter: "drop-shadow(0 1px 1px #000)" }}><Icon name="bell" size={11} /></span>
                  <span style={{ fontSize: 10.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textShadow: "0 1px 2px #000", pointerEvents: "none" }}>전환 효과음</span>
                </div>
              );
            })}

            {/* 네모 고르기 */}
            {band && <div style={{ position: "absolute", left: Math.min(band.x0, band.x1), top: Math.min(band.y0, band.y1), width: Math.abs(band.x1 - band.x0), height: Math.abs(band.y1 - band.y0), border: `1px solid ${C.accent}`, background: "rgba(59,130,246,0.12)", pointerEvents: "none", zIndex: 4 }} />}

            {/* Shift 로 붙은 자리 — 노란 세로줄 */}
            {hov !== null && <div style={{ position: "absolute", left: X(hov), top: 0, width: 1, height: fullH, background: "#f5c542", opacity: 0.9, pointerEvents: "none", zIndex: 6 }} />}
            {snapHit !== null && <div style={{ position: "absolute", left: X(snapHit) - 1, top: 0, width: 3, height: fullH, background: "#facc15", opacity: 0.85, pointerEvents: "none", zIndex: 5 }} />}
            {/* 재생 막대 */}
            {/* 재생 막대 — 줄도 잡아서 끌 수 있게 (양옆 4px 잡는 칸), 머리는 눈금자와 같이 늘 위에 (2026-12-24 사장님 "타임바가 선택이 되지 않아") */}
            <div style={{ position: "absolute", left: X(time) - 0.5, top: vTop + 14, width: 1, height: Math.max(0, fullH - vTop - 14), background: "#fff", pointerEvents: "none", zIndex: 9, boxShadow: scrub ? "0 0 4px #fff" : "0 0 2px rgba(0,0,0,.8)" }} />
            <div onPointerEnter={() => setHeadHov(true)} onPointerLeave={() => setHeadHov(false)} onPointerDown={(e) => {
              e.preventDefault(); e.stopPropagation();
              // 막대 밑에 키프레임이 있으면 키프레임을 잡는다
              const m = document.elementsFromPoint(e.clientX, e.clientY).find((z) => (z as HTMLElement).dataset?.kfmark !== undefined);
              if (m) { m.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: e.button, clientX: e.clientX, clientY: e.clientY })); return; }
              startScrub(e);
            }} onContextMenu={(e) => {
              const m = document.elementsFromPoint(e.clientX, e.clientY).find((z) => (z as HTMLElement).dataset?.kfown !== undefined);
              if (!m) return;
              e.preventDefault(); e.stopPropagation();
              m.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: e.clientX, clientY: e.clientY }));
            }} title="끌어서 재생 위치 옮기기"
              style={{ position: "absolute", left: X(time) - 4, top: vTop + RULER, width: 9, height: Math.max(0, fullH - vTop - RULER), cursor: "ew-resize", zIndex: 9 }} />
            {/* 머리 — 캡컷처럼 평소엔 가운데가 비고, 마우스를 올리거나 잡으면 채워진다 (2026-12-25 사장님) */}
            <div data-playhead={scrub || headHov ? "on" : "off"} onPointerEnter={() => setHeadHov(true)} onPointerLeave={() => setHeadHov(false)} onPointerDown={startScrub} title="끌어서 재생 위치 옮기기"
              style={{ position: "absolute", left: X(time) - 7, top: vTop, width: 14, height: 16, cursor: "ew-resize", zIndex: 10 }}>
              <svg width="14" height="16" viewBox="0 0 14 16" style={{ display: "block" }}>
                <path d="M4 1.5h6a1.8 1.8 0 0 1 1.8 1.8v6.2a1.8 1.8 0 0 1-.7 1.4L7.9 13.6a1.4 1.4 0 0 1-1.8 0L2.9 10.9a1.8 1.8 0 0 1-.7-1.4V3.3A1.8 1.8 0 0 1 4 1.5z" fill={scrub || headHov ? "#fff" : C.panel} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {(() => { const v = picks.filter((x) => x.kind === "clip" || x.kind === "layer" || x.kind === "sub"); return kfTip && v.length === 1 && !kfMenu && <KfTip pk={`${v[0].kind}:${v[0].id}`} onDone={tipDone} />; })()}
      {kfMenu && createPortal(
        <div data-kfmenu="" onContextMenu={(e) => e.preventDefault()} style={{ position: "fixed", left: Math.min(kfMenu.x, window.innerWidth - 176), top: Math.min(kfMenu.y, window.innerHeight - 200), zIndex: 80, width: 168, boxSizing: "border-box", padding: 4, borderRadius: 7, background: C.card, border: `1px solid ${C.line2}`, boxShadow: "0 8px 24px rgba(0,0,0,.5)", fontFamily: FONT }}>
          {([...(kfMenu.seg === null ? [] : EASES.map((q) => q.id)), "del"] as (Ease | "del")[]).map((id) => {
            const on = id === kfMenu.e, del = id === "del";
            return <button key={id} type="button" data-ease={id} onClick={() => { const m = kfMenu; setKfMenu(null); if (id === "del") { if (m.del) m.del(); else p.onKfDel?.(m.pk, m.t); } else p.onKfEase?.(m.pk, m.seg!, id); }}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", height: 32, padding: "0 10px", border: 0, borderTop: del && kfMenu.seg !== null ? `1px solid ${C.line2}` : 0, borderRadius: del ? 0 : 4, background: "transparent", color: on && !del ? "#00c8d4" : C.text, fontSize: 12.5, fontWeight: on && !del ? 700 : 500, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = C.cardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
              {id === "del" ? <span style={{ width: 22, display: "flex", justifyContent: "center" }}><Icon name="trash" size={14} /></span> : <svg width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d={easePath(id)} /></svg>}
              {id === "del" ? "키프레임 삭제" : EASES.find((q) => q.id === id)!.label}
            </button>;
          })}
        </div>, document.body)}
      {ctx && (
        <div onPointerDown={(e) => e.stopPropagation()} style={{ position: "fixed", left: ctx.x, top: ctx.y, zIndex: 80, minWidth: 150, padding: 4, borderRadius: 6, background: C.card, border: `1px solid ${C.line2}`, boxShadow: "0 8px 24px rgba(0,0,0,.5)", fontFamily: FONT }}>
          <button type="button" onClick={() => { const c = ctx; setCtx(null); p.onLink?.(c.pk, c.link); }}
            style={{ display: "block", width: "100%", textAlign: "left", padding: "6px 10px", border: 0, borderRadius: 4, background: "transparent", color: C.text, fontSize: 12, fontFamily: FONT, cursor: "pointer" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = C.cardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
            {ctx.link ? "연결 — 화면과 소리를 다시 하나로" : "연결 해제 — 화면과 소리를 따로"}
          </button>
        </div>
      )}
      {menu && (
        <div onPointerDown={(e) => e.stopPropagation()} style={{ position: "fixed", left: menu.x, top: menu.y, zIndex: 80, minWidth: 150, padding: 4, borderRadius: 6, background: C.card, border: `1px solid ${C.line2}`, boxShadow: "0 8px 24px rgba(0,0,0,.5)", fontFamily: FONT }}>
          {([
            // 누른 트랙 바로 위에 새 트랙 (프리미어처럼, 2026-12-24 사장님 "클릭한 트랙 위로 생겨야지") — V 는 위로 갈수록 번호가 크고, A 는 아래로 갈수록 크다
            ...((): [string, () => void][] => {
              const m = /^([VA])(\d+)$/.exec(menu.track);
              const ins = (kind: "v" | "a", n: number) => (p.onInsertTrack ? p.onInsertTrack([], kind, n) : p.onTrack(kind === "v" ? "addV" : "addA", menu.track));
              const k = m ? Number(m[2]) : 1;
              const vAt = m && m[1] === "V" ? k + 1 : 2; // 영상 트랙 — 누른 V 트랙 바로 위, 소리 트랙에서 누르면 V1 바로 위
              const aAt = m && m[1] === "A" && k >= 3 ? k : 3; // 소리 트랙 — 누른 A 트랙 바로 위 (A1·A2 는 고정이라 그 아래 첫 자리)
              return [["영상 트랙 추가", () => ins("v", vAt)], ["소리 트랙 추가", () => ins("a", aAt)]];
            })(),
            ["이름 바꾸기", () => setRenaming(menu.track)],
            // 모든 트랙 지우기 (2026-12-24 사장님 "오디오 트랙 삭제도", "영상트랙도") — 메인(V1)만 못 지운다. A1·A2 는 그 소리를 모두 끈다
            ...(menu.track === "V1" ? [] : [["트랙 지우기", () => {
              const what = menu.track === "A1" ? "영상 소리 트랙을 지우면 모든 클립의 영상 소리가 꺼져요." : menu.track === "A2" ? "AI 목소리 트랙을 지우면 모든 클립의 AI 목소리가 꺼져요." : "이 트랙과 안에 든 것을 모두 지워요.";
              if (window.confirm(`${what}\n(Ctrl+Z 로 되돌릴 수 있어요)`)) p.onTrack("del", menu.track);
            }] as [string, () => void]]),
          ] as [string, () => void][]).map(([t, fn]) => (
            <button key={t} type="button" onClick={() => { setMenu(null); fn(); }}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "6px 10px", border: 0, borderRadius: 4, background: "transparent", color: t === "트랙 지우기" ? C.danger : C.text, fontSize: 12, fontFamily: FONT, cursor: "pointer" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = C.cardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>{t}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── 오디오 미터 (프리미어처럼) — 재생 중 지금 소리 크기. 목소리·원본 소리 파형 값으로 (dB) ── */
const peakDone = new Map<string, number[] | { rate: number; arr: Uint8Array }>();
export function AudioMeter({ project, items, time, playing }: { project: Project; items: FlatItem[]; time: number; playing: boolean }) {
  const it = items.find((x) => time >= x.start && time < x.start + x.dur);
  const [, tick] = useState(0);
  let lv = 0;
  if (it && playing) {
    const c = it.clip;
    const loc = time - it.start;
    if (c.type === "voice" && c.voice?.url && !c.muted && !project.settings.off?.voice) {
      const key = "v" + c.voice.url;
      const pk = peakDone.get(key) as number[] | undefined;
      if (!pk) void voicePeaks(c.voice.url).then((x) => { if (x) { peakDone.set(key, x); tick((n) => n + 1); } });
      else {
        const i = Math.floor(((Number(c.voice.o) || 0) + loc * speedOf(c, project.settings)) * 100);
        for (let j = Math.max(0, i - 3); j <= i + 3 && j < pk.length; j++) lv = Math.max(lv, pk[j]);
        lv *= Math.max(0, Math.min(2, (project.settings.voice?.volume ?? 1) * (c.volume ?? 1)));
      }
    } else if (c.type !== "voice" && c.src && project.assets[c.src.asset]?.hasAudio && !c.muted && !project.settings.off?.source) {
      const key = "s" + c.src.asset;
      const pk = peakDone.get(key) as { rate: number; arr: Uint8Array } | undefined;
      if (!pk) void loadPeaks(project, c.src.asset).then((x) => { peakDone.set(key, x); tick((n) => n + 1); }).catch(() => {});
      else {
        const i = Math.floor(sourceTimeAt(c, loc) * pk.rate);
        for (let j = Math.max(0, i - 3); j <= i + 3 && j < pk.arr.length; j++) lv = Math.max(lv, pk.arr[j] / 255);
        lv *= Math.max(0, Math.min(2, (project.settings.sourceVolume ?? 1) * (c.volume ?? 1)));
      }
    }
  }
  const db = lv > 0 ? 20 * Math.log10(lv) : -99;
  const h = (d: number) => Math.max(0, Math.min(1, (d + 54) / 54)); // -54 ~ 0 dB
  const marks = [0, -6, -12, -18, -24, -30, -36, -42, -48, -54];
  const bar = (
    <div style={{ position: "relative", width: 7, height: "100%", background: "#111" }}>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${h(db) * 100}%`, background: db > -6 ? "linear-gradient(#ef4444, #eab308 12%, #22c55e 30%)" : db > -18 ? "linear-gradient(#eab308, #22c55e 40%)" : "#22c55e", transition: "height 60ms linear" }} />
    </div>
  );
  return (
    <div title="오디오 미터 — 지금 목소리·원본 소리 크기 (dB)" style={{ width: 40, flexShrink: 0, display: "flex", flexDirection: "column", background: C.panel, borderLeft: `1px solid ${C.line}`, padding: "30px 4px 18px", boxSizing: "border-box", fontFamily: FONT }}>
      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 2 }}>
        {bar}{bar}
        <div style={{ position: "relative", flex: 1 }}>
          {marks.map((m) => <span key={m} style={{ position: "absolute", left: 2, top: `${(1 - h(m)) * 100}%`, transform: "translateY(-50%)", fontSize: 8.5, color: C.dim }}>{m}</span>)}
        </div>
      </div>
      <div style={{ fontSize: 9, color: C.dim, textAlign: "center", marginTop: 4 }}>dB</div>
    </div>
  );
}
