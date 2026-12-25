"use client";

// 미리보기 — 굽기(render.js)와 같은 규칙으로 화면·성우·원본 소리·음악·자막을 맞춰 보여 준다 (PC 파일을 바로 재생)
import { newsOn, newsPlain } from "./newsSub";
import React, { useEffect, useImperativeHandle, useMemo, useRef, useState, forwardRef } from "react";
import type { Clip, Layer, Project } from "./types";
import { isMate } from "./cams";
import { ShapeDeco, shapeClip } from "./ShapeDeco";
import { hasShapeDeco, shapeInset } from "./shapes";
import { RATIO_SIZE, rgba, volAt } from "./types";
/** 클립 소리 배수 — 볼륨 키프레임이 있으면 그 선을 따라 (2026-10-25) */
const fdOf = (o: { fadeIn?: number; fadeOut?: number }, loc: number, dur: number) => {
  const fi = Math.min(dur / 2, Number(o.fadeIn) || 0), fo = Math.min(dur / 2, Number(o.fadeOut) || 0);
  return Math.max(0, Math.min(1, fi > 0 ? loc / fi : 1, fo > 0 ? (dur - loc) / fo : 1));
};
const cgOf = (c: Clip, loc: number, dur: number) => (c.volKf?.length ? volAt(c.volKf, loc) : c.volume ?? 1) * fdOf(c, loc, dur);
/** 빠르기에 따라 높낮이도 바꿀지 (캡컷 [오디오 음조 변경]) */
const pitchOf = (el: HTMLMediaElement, c: Clip) => { const keep = !c.pitch; if (el.preservesPitch !== keep) el.preservesPitch = keep; };
import { fontCss, fontWeight } from "@/lib/studio-video/fonts";
import { useFonts } from "./Pickers";
import { fxSvg, hasFx, keyOn, maskOn, maskUrl, pxOn, skinOn, type ClipFx } from "./clipFx";
import { FxEdit, FxView } from "./FxView";
import { clipFxAt, layFxAt } from "./aiFx";
import { syOf, subStyleLine, effLeading, effSpacing, zLayers, sfxEvents, animAt, animCss, animOf, subAnimOf, layerSpan, clipOrder, clipText, flatten, motionCss, motionOf, layersAt, layerWindow, layerRange, musicLayers, sourceTimeAt, speedOf, rateAt, subStyleOf, subtitleLines, subWordOf, lineWords, wordState, layerAtTime, imgRect, kfAt, clipKeys, clipKeyBase, clipBaseRect, cropOf, adjMatrix, adjSvgValues } from "./timeline";
import { C, Icon } from "./ui";
import { transAt, transStyle } from "./transitions";
import { TransFx } from "./TransFx";
import { gradCss, patternCss, subLookCss, withAlpha } from "./SubPresets";
import { TplMotion, isMotionStyle } from "./Templates";
import { BubbleBack } from "./bubbles";
import { GifMotion, isGif } from "./gif";
import { StkMotion, isStickerMotion, type Sticker } from "./Stickers";

export type PlayerHandle = { play: () => void; pause: () => void; toggle: () => void; seek: (t: number) => void; time: () => number; playing: () => boolean; /** 지금 보이는 클립 화면 자리 (가운데·폭, 0~1) — 오른쪽 [크기·위치] 막대의 처음 값 */ visualBox?: (clipId: string) => { x: number; y: number; w: number } | null };

type Props = {
  /** 화면 위 작은 알림 — 뉴스 자막 바꾸는 중 (점점점, 2026-12-24) */
  busyNote?: string;
  project: Project;
  width: number;
  onTime?: (t: number) => void;
  onPlaying?: (p: boolean) => void;
  previewRate?: number;
  /** 미리보기 위 화면 글자·사진을 끌어 옮기기 / 모서리로 크기 (first = 한 번 끄는 동안 처음 바뀔 때) */
  selLayer?: string;
  /** 함께 고른 것들 (레이어 id · "__sub") — 테두리만 보여 준다 */
  selMore?: string[];
  /** 메인텍스트 칸을 보는 중 — 뉴스 자막 그림(= 메인텍스트)에 고른 테두리 (2026-12-24) */
  selNews?: boolean | "line"; // "line" = 띠 자막만 (제목·로고는 빼고 — 타임라인에서 메인텍스트를 골랐을 때)
  /** 타임라인 — 지금 보이는 자막이 골라져 있나. 켜지면 자막에 손잡이, 꺼지면 뺀다 (안 주면 예전대로) */
  subOn?: boolean;
  onLayerPick?: (id: string, multi?: boolean) => void;
  /** tau = 그 레이어가 나타난 때부터 지금까지 초 (키프레임이 있으면 그 시각 점을 고친다) */
  onLayerMove?: (id: string, patch: Partial<Layer>, first: boolean, tau: number) => void;
  /** 클립 화면 돌리기·키프레임 화면 옮기기·크기 — x·y(가운데 0~1)·s(처음 크기 배수)·r(도). tau = 클립 안 시각 */
  onVisualXf?: (clipId: string, patch: { x?: number; y?: number; s?: number; r?: number }, first: boolean, tau: number) => void;
  /** 화면에서 바로 글 고치기 (두 번 누르기) — 화면 글자 / 자막 */
  onLayerText?: (id: string, text: string) => void;
  onSubText?: (clipId: string, text: string) => void;
  /** 미리보기에서 클립 화면을 끌어 옮기기·크기 / 자막을 끌어 옮기기·줄 너비 */
  onVisualMove?: (clipId: string, box: { x: number; y: number; w: number }, first: boolean) => void;
  /** tau·clipId — 지금 클립 안 시각 (이 클립 자막에 키프레임이 있으면 그 시각 점을 고친다) */
  onSubMove?: (patch: { x?: number; y?: number; wrap?: number; size?: number; rot?: number }, first: boolean, tau: number, clipId: string) => void;
  /** 클립 화면·자막을 눌러 고르면 (오른쪽 속성 칸 열기) */
  onBoxPick?: (kind: "visual" | "sub", clipId: string) => void;
  /** 밖에서 메인텍스트 고르기 (클립 목록 자막 아이콘) — n 이 바뀔 때마다, 그 클립이 보이면 */
  subPick?: { clipId: string; n: number } | null;
  /** 메인 화면 잠금 — 이 클립 id 일 때만 미리보기에서 고르기·옮기기·크기 (기본은 잠금, 2026-10-21 사장님) */
  visualOpen?: string;
  /** 메인 화면을 두 번 누르면 잠금 풀기 · 빈 곳을 누르면 다시 잠그기 */
  onVisualOpen?: (clipId: string, multi?: boolean) => void;
  onVisualLock?: () => void;
  /** 미리보기 오른쪽 클릭 — target: 누른 것(레이어 id · __sub · __visual), 없으면 빈 곳 (잠그기·잠긴 것 풀기) */
  onPreviewMenu?: (m: { x: number; y: number; target: string; clipId: string }) => void;
};

/** 브라우저가 낼 수 있는 재생 빠르기 (0.0625~16배) — 20배는 미리보기에서 16배로 */
const rateOk = (r: number) => Math.max(0.0625, Math.min(16, r));
/** 고른 것 테두리 — 포토샵처럼 가는 선 + 작은 흰 네모 */
const SEL_LINE = "#5b9cff";
const PICK_LINE = "#19c3d6"; // 고른 글자·사진·그래픽 테두리 — 브루처럼 청록 (2026-12-24)
/** 돌리기 마우스 모양 — 휘어진 양쪽 화살표 (포토샵처럼, 흰 테두리로 어디서나 보이게) */
const ROT_CURSOR = `url("data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15a8 8 0 0 0 14 0" stroke="#fff" stroke-width="4"/><path d="M5 15a8 8 0 0 0 14 0" stroke="#000" stroke-width="1.6"/><path d="M3 12l2 3 3-2M21 12l-2 3-3-2" stroke="#fff" stroke-width="4"/><path d="M3 12l2 3 3-2M21 12l-2 3-3-2" stroke="#000" stroke-width="1.6"/></g></svg>')}") 12 12, alias`;

/** 화면 위 글자를 그 자리에서 고치는 칸 — 엔터: 줄바꿈, Ctrl+엔터·바깥 누르기: 저장, Esc: 취소 */
function InlineEdit({ text, style, onDone }: { text: string; style: React.CSSProperties; onDone: (t: string | null) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const r = document.createRange();
    r.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(r);
  }, []);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v);
  };
  return (
    <span ref={ref} contentEditable suppressContentEditableWarning
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          finish(ref.current?.innerText ?? null);
        } else if (e.key === "Enter") {
          e.preventDefault();
          document.execCommand("insertLineBreak");
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          finish(null);
        }
      }}
      onBlur={() => finish(ref.current?.innerText ?? null)}
      style={{ ...style, outline: "2px solid #3b82f6", outlineOffset: 2, cursor: "text", pointerEvents: "auto", userSelect: "text", WebkitUserSelect: "text" }}>
      {text}
    </span>
  );
}

/** 올린 영상 (타임라인 V2 위) — 미리보기 시각에 맞춰 재생·찾아가기. 짧으면 처음부터 다시 */
function LayerVideo({ url, time, playing, rate, volume, style, cors }: { cors?: boolean; url: string; time: number; playing: boolean; rate: number; volume: number; style: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const d = v.duration && isFinite(v.duration) ? v.duration : 0;
    const want = d > 0.1 ? time % d : time;
    v.volume = volume;
    v.muted = volume <= 0 || !playing;
    v.playbackRate = Math.max(0.0625, Math.min(16, rate));
    if (Math.abs(v.currentTime - want) > (playing ? 0.3 : 0.04)) {
      try {
        v.currentTime = want;
      } catch {}
    }
    if (playing && v.paused) v.play().catch(() => {});
    if (!playing && !v.paused) v.pause();
  }, [time, playing, rate, volume]);
  useEffect(() => () => ref.current?.pause(), []);
  return <video key={cors ? "c" : "n"} ref={ref} src={url} crossOrigin={cors ? "anonymous" : undefined} playsInline preload="auto" style={style} />;
}

const Player = forwardRef<PlayerHandle, Props>(function Player({ project, width, onTime, onPlaying, previewRate = 1, selLayer = "", selMore, selNews = false, subOn, onLayerPick, onLayerMove, onLayerText, onSubText, onVisualMove, onVisualXf, onSubMove, onBoxPick, subPick, visualOpen = "", onVisualOpen, onVisualLock, onPreviewMenu, busyNote }, ref) {
  const [editing, setEditing] = useState(""); // 고치는 중: 애셋 id 또는 "sub:클립id"
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, H] = RATIO_SIZE[project.ratio] || RATIO_SIZE["16:9"];
  const boxW = width;
  const vboxRef = useRef<{ id: string; x: number; y: number; w: number } | null>(null);
  const boxH = Math.round((width * H) / W);
  const k = boxW / W;
  const flat = useMemo(() => flatten(project), [project]);
  const order = useMemo(() => clipOrder(project), [project]);
  // 음악 애셋마다 [시작, 끝] (굽기 render.js 와 같은 계산)
  const musics = useMemo(
    () =>
      musicLayers(project, flat.items)
        .map((l) => {
          const rg = layerRange(project, l, flat.items, order); // 초 단위 구간(타임라인)까지
          return rg ? { l, s: rg.s, e: rg.e } : null;
        })
        .filter(Boolean) as { l: Layer; s: number; e: number }[],
    [project, flat, order]
  );
  const videoRef = useRef<HTMLVideoElement>(null) as React.MutableRefObject<HTMLVideoElement | null>; // 지금 보이는 영상 창 (아래 두 창 중 하나)
  // 영상 창 두 개 — 지금 클립 · 다음 클립 영상을 미리 열어 둔다 (경계에서 파일을 갈아 끼우면 검은 1프레임이 생겼다)
  const vA = useRef<HTMLVideoElement>(null), vB = useRef<HTMLVideoElement>(null);
  const slots = useRef<[string, string]>(["", ""]);
  const front = useRef(0);
  const elOf = (url?: string) => (url ? [vA.current, vB.current].find((e) => e && e.getAttribute("src") === url) || null : null);
  const bgRef = useRef<HTMLVideoElement>(null);
  const otherRef = useRef<HTMLVideoElement>(null); // 화면전환 상대 클립의 멈춘 장면
  const voiceRef = useRef<HTMLAudioElement>(null); // 원본 소리(화면만 바꾼 촬영 클립·소리 파일 클립) 전용
  // AI 목소리 — 주소마다 소리 요소를 따로 두고 지금·다음 클립 것을 미리 읽어 둔다 (경계에서 바로 나오게, 2026-10-23)
  const voicePool = useRef(new Map<string, HTMLAudioElement>());
  const voiceEl = (url: string) => {
    const pool = voicePool.current;
    let a = pool.get(url);
    if (a) { pool.delete(url); pool.set(url, a); return a; } // 최근에 쓴 것을 뒤로
    a = new Audio();
    a.preload = "auto";
    a.src = url;
    pool.set(url, a);
    while (pool.size > 10) { const [k, old] = pool.entries().next().value as [string, HTMLAudioElement]; old.pause(); old.removeAttribute("src"); old.load(); pool.delete(k); }
    return a;
  };
  const pauseVoices = (keep?: HTMLAudioElement) => { for (const a of voicePool.current.values()) if (a !== keep && !a.paused) a.pause(); };
  // 클립 경계 검은 화면 막기 (2026-10-18) — 화면 파일이 바뀌는 순간 앞 장면을 그림으로 떠서 덮어 두고, 새 화면이 뜨면 걷는다
  const imgRef = useRef<HTMLImageElement>(null);
  const holdRef = useRef<HTMLCanvasElement>(null);
  const fxSrc = useRef<Record<string, HTMLElement | null>>({}), fxOther = useRef<HTMLImageElement>(null);
  const mainCors = useMemo(() => project.scenes.some((sc) => sc.clips.some((c) => pxOn(c.fx))), [project]); // 화면을 읽어 그리려면 영상 창을 이렇게 연다
  const [hold, setHold] = useState<React.CSSProperties | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const releaseHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
    setHold(null);
  };
  const musicEls = useRef<Record<string, HTMLAudioElement | null>>({});
  // 배경 음악 200% 까지 (2026-10-20 사장님) — audio.volume 은 100% 가 끝이라, 넘으면 그 음악만 WebAudio 증폭으로 잇는다
  const musicCtx = useRef<AudioContext | null>(null);
  const musicGain = useRef(new WeakMap<HTMLAudioElement, GainNode>());
  const setMusicVol = (a: HTMLAudioElement, v: number) => {
    let g = musicGain.current.get(a);
    if (!g && v > 1) {
      try {
        const ctx = (musicCtx.current ||= new AudioContext());
        g = ctx.createGain();
        ctx.createMediaElementSource(a).connect(g).connect(ctx.destination);
        musicGain.current.set(a, g);
      } catch {}
    }
    if (g) {
      a.volume = 1;
      g.gain.value = v;
      if (musicCtx.current?.state === "suspended") void musicCtx.current.resume();
    } else a.volume = Math.min(1, v);
  };
  const [t, setT] = useState(0);
  const lastFrame = useRef(0);
  const sfxPrev = useRef(-1); // 효과음 — 지난번 확인한 시각 (그 사이에 있는 소리를 낸다)
  const [playing, setPlaying] = useState(false);
  const tRef = useRef(0);
  const playRef = useRef(false);
  const clock = useRef({ t0: 0, base: 0 });
  const curClip = useRef<string>("");
  const lastReport = useRef(0);

  const sfxList = useMemo(() => sfxEvents(project, flat.items), [project, flat]); // 애니메이션 효과음 (굽기와 같은 목록)
  const itemAt = (time: number) => flat.items.find((x) => time >= x.start && time < x.start + x.dur) || flat.items[flat.items.length - 1];
  const item = itemAt(t);
  const clip = item?.clip;
  const local = item ? Math.max(0, t - item.start) : 0;

  const visualOf = (c?: Clip) => {
    if (!c) return null;
    if (project.settings.off?.visual) return null; // 화면 레이어 끔
    if (c.visual && project.assets[c.visual.asset]) return project.assets[c.visual.asset];
    if (c.type !== "voice" && c.src) {
      const a = project.assets[c.src.asset];
      return a && a.kind !== "audio" ? a : null; // 소리 파일(오디오로 편집하기)은 화면이 아니다 — 소리는 원본 소리 길로 (2026-10-20)
    }
    return null;
  };
  const visual = visualOf(clip);
  const fill = clip?.fill || project.settings.fill;

  /** 화면·소리를 지금 시각에 맞춘다 (force: 클립이 바뀌었거나 찾아가기) */
  const sync = (time: number, force: boolean) => {
    const it = itemAt(time);
    if (!it) return;
    const c = it.clip;
    const loc = Math.max(0, time - it.start);
    // 오디오 크로스페이드 (2026-10-25) — 경계 앞뒤 반씩: 클립 처음은 키우고, 다음 경계 앞은 줄인다 (굽기 render.js 와 같게)
    const ii = flat.items.indexOf(it), nx = flat.items[ii + 1];
    const xin = ii > 0 ? (Number(c.xfade) || 0) / 2 : 0, xout = nx ? (Number(nx.clip.xfade) || 0) / 2 : 0;
    const xg = Math.max(0, Math.min(1, xin > 0.02 && loc < xin ? loc / xin : 1, xout > 0.02 && loc > it.dur - xout ? (it.dur - loc) / xout : 1));
    const vis = visualOf(c);
    const v = (vis?.kind === "video" ? elOf(vis.url) : null) || videoRef.current;
    for (const o of [vA.current, vB.current]) if (o && o !== v && !o.paused) { o.pause(); o.muted = true; } // 뒤에 숨은 창은 멈추고 소리 끄기
    const sameSource = c.type !== "voice" && vis && c.src && vis.id === c.src.asset;
    if (v && vis && vis.kind === "video") {
      let target: number;
      if (sameSource) target = sourceTimeAt(c, loc);
      else {
        const s = Number(c.visual?.s) || 0;
        // 클립보다 짧으면 처음부터 다시 (반복) — 마지막 장면에 멈추면 끝에서 튕겨 보였다 (2026-10-18 사장님)
        // [AI 편집 › 화면 채우기]로 넣은 영상(visualHold)은 마지막 장면에서 멈춤 (2026-10-21 사장님)
        target = vis.duration && s + loc >= vis.duration - 0.05 ? (c.visualHold ? Math.max(0, vis.duration - 0.06) : (s + loc) % Math.max(0.1, vis.duration - 0.05)) : s + loc;
        // 앞뒤 자르기 끝(visual.e)을 넘으면 그 장면에서 멈춤 (2026-10-21)
        const ve = Number(c.visual?.e);
        if (ve > s && s + loc >= ve - 0.04) target = Math.max(s, ve - 0.04);
      }
      // 클립이 바뀌어도 원본에서 바로 이어지면(지금 위치 ≈ 갈 위치) 다시 찾아가지 않는다 — 찾아가면 소리가 잠깐 끊겨 "씹힌다" (2026-10-18)
      if (Math.abs(v.currentTime - target) > (force ? 0.12 : 0.3)) {
        try {
          v.currentTime = target;
        } catch {}
      }
      const st = project.settings;
      // 원래 촬영 화면이면 원본 소리, 첨부한 영상이면 그 영상 소리를 올렸을 때만 (기본 무음)
      // 넣은 영상 소리 — [원본 소리] 칩·썸네일 메뉴의 값만 (목소리 칩 볼륨과는 따로)
      const vv = Math.max(0, Math.min(2, c.visualVolume || 0));
      v.muted = sameSource ? Boolean(c.muted) || Boolean(project.settings.off?.source) : vv <= 0;
      v.volume = (sameSource ? Math.max(0, Math.min(1, (st.sourceVolume ?? 1) * cgOf(c, loc, it.dur))) : Math.min(1, vv * fdOf(c, loc, it.dur))) * xg;
      v.playbackRate = rateOk(previewRate * (sameSource ? rateAt(c, loc) : 1));
      pitchOf(v, c);
      if (bgRef.current && fill === "blur") {
        try {
          if (force || Math.abs(bgRef.current.currentTime - target) > 0.5) bgRef.current.currentTime = target;
        } catch {}
      }
      if (playRef.current) {
        if (v.paused) v.play().catch(() => {});
        if (bgRef.current && fill === "blur" && bgRef.current.paused) bgRef.current.play().catch(() => {});
      } else {
        v.pause();
        bgRef.current?.pause();
      }
    }
    // 화면만 바꾼 촬영 클립: 원본 소리를 따로
    if (c.type === "voice" && c.voice?.url && !c.muted && !project.settings.off?.voice) {
      voiceRef.current?.pause();
      const a = voiceEl(c.voice.url);
      pauseVoices(a);
      {
        const sp = speedOf(c, project.settings);
        const target = loc * sp;
        a.playbackRate = rateOk(sp * previewRate);
        pitchOf(a, c);
        a.volume = Math.max(0, Math.min(1, (project.settings.voice?.volume ?? 1) * cgOf(c, loc, it.dur))) * xg;
        if (force || Math.abs(a.currentTime - (Number(c.voice.o) || 0) - target) > 0.3) {
          try {
            a.currentTime = (Number(c.voice.o) || 0) + Math.min(target, Math.max(0, (c.voice.duration || 0) - 0.01)); // o = 나눈 클립의 파일 안 시작
          } catch {}
        }
        if (playRef.current && target < (c.voice.duration || 0)) {
          if (a.paused) a.play().catch(() => {});
        } else a.pause();
      }
      // 다음 두 클립 목소리를 미리 읽어 둔다
      const i = flat.items.indexOf(it);
      for (const nx of [flat.items[i + 1], flat.items[i + 2]]) if (nx?.clip.type === "voice" && nx.clip.voice?.url) voiceEl(nx.clip.voice.url);
      return;
    }
    pauseVoices();
    const a = voiceRef.current;
    if (a) {
      if (c.type !== "voice" && c.src && !sameSource && project.assets[c.src.asset]?.hasAudio && !c.muted && !project.settings.off?.source) {
        a.volume = Math.max(0, Math.min(1, (project.settings.sourceVolume ?? 1) * cgOf(c, loc, it.dur))) * xg;
        a.playbackRate = rateOk(previewRate * rateAt(c, loc));
        pitchOf(a, c);
        const target = sourceTimeAt(c, loc);
        if (Math.abs(a.currentTime - target) > (force ? 0.12 : 0.3)) {
          try {
            a.currentTime = target;
          } catch {}
        }
        if (playRef.current && a.paused) a.play().catch(() => {});
        if (!playRef.current) a.pause();
      } else a.pause();
    }
  };

  // 클립이 바뀌면 소리·영상 주소를 바꾸고 맞춘다
  useEffect(() => {
    const a = voiceRef.current;
    if (!a || !clip) return;
    // 원본 소리를 따로 — 화면만 바꾼 촬영 클립, 화면이 없는 소리 파일 클립(오디오로 편집하기)
    const want = clip.type === "voice" ? "" : clip.src && (!visual || visual.id !== clip.src.asset) ? project.assets[clip.src.asset]?.url || "" : "";
    if (a.getAttribute("src") !== want) {
      if (want) a.setAttribute("src", want);
      else a.removeAttribute("src");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip?.id, clip?.voice?.url, visual?.id]);

  /** 자동 음악 조절 — 지금 나레이션이 나오는지 (AI 목소리 클립, 목소리 길이 안). 부드럽게 줄였다 키운다 (2026-11-02 사장님) */
  const duckNow = useRef(1);
  const duckAt = useRef(0);
  const speakingAt = (time: number) => flat.items.some((x) => x.clip.type === "voice" && x.clip.voice?.url && time >= x.start && time < x.start + Math.min(x.dur, Number(x.clip.voice.duration) || x.dur));
  const DUCK: Record<string, number> = { off: 1, low: 0.6, mid: 0.35, high: 0.2 };
  /** 음악 애셋 — 구간 안에서만, 시작 지점·반복·페이드 (force: 찾아가기) */
  const syncMusic = (time: number, force: boolean) => {
    const speaking = speakingAt(time);
    const now = performance.now();
    const dt = Math.min(0.5, Math.max(0, (now - duckAt.current) / 1000));
    duckAt.current = now;
    for (const { l, s, e } of musics) {
      const a = musicEls.current[l.id];
      if (!a) continue;
      const inside = time >= s && time < e;
      if (!inside || !playRef.current) {
        if (!a.paused) a.pause();
        continue;
      }
      const loc = time - s;
      const len = e - s;
      const dur = a.duration && isFinite(a.duration) ? a.duration : 0;
      let target = (Number(l.offset) || 0) + loc;
      if (dur) {
        if (l.loop !== false) target = target % dur;
        else if (target >= dur) {
          a.pause();
          continue;
        }
      }
      const fi = Math.min(len / 2, Number(l.fadeIn) || 0);
      const fo = Math.min(len / 2, Number(l.fadeOut) || 0);
      let g = 1;
      if (fi > 0 && loc < fi) g = Math.min(g, loc / fi);
      if (fo > 0 && len - loc < fo) g = Math.min(g, (len - loc) / fo);
      // 목소리가 시작되면 빨리(0.1초), 끝나면 천천히(0.5초) — 내보내기의 sidechain 과 비슷하게
      const base = l.volume ?? 0.15;
      const want = !speaking || l.duck === "off" ? 1 : l.duckVol != null && base > 0 ? Math.max(0, Math.min(1, l.duckVol / base)) : DUCK[l.duck || "mid"] ?? 0.35;
      if (force) duckNow.current = want;
      else duckNow.current += (want - duckNow.current) * Math.min(1, dt / (want < duckNow.current ? 0.1 : 0.5));
      setMusicVol(a, Math.max(0, Math.min(2, (l.volKf?.length ? volAt(l.volKf, loc) : l.volume ?? 0.15) * g * duckNow.current)));
      a.playbackRate = previewRate;
      if (force || Math.abs(a.currentTime - target) > 0.4) {
        try {
          a.currentTime = target;
        } catch {}
      }
      if (a.paused) a.play().catch(() => {});
    }
  };

  /** 지금 보이는 화면을 그림으로 떠서 덮기 — 새 화면이 뜨면(seeked·playing·load) 걷는다. 늦어도 1.2초 뒤엔 걷는다 */
  const grabFrame = (el: HTMLVideoElement | HTMLImageElement | null) => {
    const cv = holdRef.current;
    if (!el || !cv) return;
    const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
    const h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
    if (!w || !h) return;
    try {
      cv.width = w;
      cv.height = h;
      cv.getContext("2d")!.drawImage(el, 0, 0, w, h);
    } catch {
      return;
    }
    // 원래 화면과 같은 자리·크기·채우기로 덮는다
    const cs = getComputedStyle(el);
    setHold({ position: "absolute", left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, objectFit: cs.objectFit as React.CSSProperties["objectFit"], transform: cs.transform !== "none" ? cs.transform : undefined });
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => setHold(null), 1200);
  };

  const tick = () => {
    if (!playRef.current) return;
    const now = performance.now();
    let time = clock.current.base + ((now - clock.current.t0) / 1000) * previewRate;
    if (time >= flat.total) {
      time = flat.total;
      stop();
    }
    // 효과음 — 지난 프레임과 지금 사이에 있는 것 (멀리 건너뛰면 내지 않는다)
    if (sfxPrev.current >= 0 && time - sfxPrev.current < 0.5)
      for (const e of sfxList) if (e.t > sfxPrev.current - 0.001 && e.t <= time) {
        try {
          const au = new Audio(e.url || `/studio-sfx/${e.name}.mp3`); // 내 효과음은 그 파일
          au.volume = Math.min(1, e.vol);
          if (e.off) au.currentTime = e.off;
          void au.play().catch(() => {});
          if (e.max) setTimeout(() => au.pause(), (e.max * 1000) / (previewRate || 1)); // 끝을 줄인 효과음은 거기까지만
        } catch {}
      }
    sfxPrev.current = time;
    tRef.current = time;
    const it = itemAt(time);
    const changed = it && it.clip.id !== curClip.current;
    if (changed && it) {
      const prev = flat.items.find((x) => x.clip.id === curClip.current);
      const a = prev ? visualOf(prev.clip) : null;
      const bVis = visualOf(it.clip);
      const ready = bVis?.kind === "video" && (elOf(bVis.url)?.readyState || 0) >= 2;
      if (a && bVis && a.id !== bVis.id && !ready) grabFrame(a.kind === "video" ? videoRef.current : imgRef.current);
    }
    if (it) curClip.current = it.clip.id;
    sync(time, Boolean(changed));
    syncMusic(time, false);
    // 화면은 1초에 30번쯤 (애니메이션·사진 움직임이 부드럽게), 편집기에 알리기는 지금처럼 띄엄띄엄
    if (now - lastFrame.current > 30 || changed) {
      lastFrame.current = now;
      setT(time);
    }
    if (now - lastReport.current > 90 || changed) {
      lastReport.current = now;
      onTime?.(time);
    }
    if (playRef.current) requestAnimationFrame(tick);
  };

  const start = () => {
    if (!flat.items.length) return;
    if (tRef.current >= flat.total - 0.05) tRef.current = 0;
    clock.current = { t0: performance.now(), base: tRef.current };
    playRef.current = true;
    setPlaying(true);
    onPlaying?.(true);
    const it = itemAt(tRef.current);
    curClip.current = it?.clip.id || "";
    setTimeout(() => {
      sync(tRef.current, true);
      syncMusic(tRef.current, true);
    }, 0);
    requestAnimationFrame(tick);
  };
  const stop = () => {
    playRef.current = false;
    setPlaying(false);
    onPlaying?.(false);
    videoRef.current?.pause();
    vA.current?.pause();
    vB.current?.pause();
    bgRef.current?.pause();
    voiceRef.current?.pause();
    pauseVoices();
    Object.values(musicEls.current).forEach((a) => a?.pause());
  };
  const seek = (time: number) => {
    const v = Math.max(0, Math.min(flat.total, time));
    tRef.current = v;
    clock.current = { t0: performance.now(), base: v };
    sfxPrev.current = v - 0.02; // 옮긴 자리 바로 그 시각의 효과음도 (효과 미리 보기)
    setT(v);
    onTime?.(v);
    const it = itemAt(v);
    curClip.current = it?.clip.id || "";
    setTimeout(() => {
      sync(v, true);
      syncMusic(v, true);
    }, 0);
  };

  useImperativeHandle(ref, () => ({
    play: start,
    pause: stop,
    toggle: () => (playRef.current ? stop() : start()),
    seek,
    time: () => tRef.current,
    playing: () => playRef.current,
    visualBox: (id: string) => (vboxRef.current && vboxRef.current.id === id ? { x: vboxRef.current.x, y: vboxRef.current.y, w: vboxRef.current.w } : null),
  }));

  // 프로젝트가 바뀌면 (편집) 지금 화면을 다시 맞춘다
  useEffect(() => {
    if (tRef.current > flat.total) seek(flat.total);
    else setTimeout(() => sync(tRef.current, true), 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flat]);

  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // 자막 — 메인텍스트 키프레임이 있으면 그 시각 자리·크기·회전 (굽기 render.js 와 같은 값, 2026-10-20)
  const lines = clip && item && (!newsOn(project) || newsPlain(project, clip.id)) ? subtitleLines(clip, item.dur, project.settings, W, H) : []; // 뉴스 자막이면 그림(news 레이어)으로
  const lineI = lines.findIndex((l) => local >= l.s && local < l.e + 0.001);
  const line = lineI >= 0 && !lines[lineI].cut ? lines[lineI] : null;
  const st0 = subStyleLine(project.settings, clip, lineI); // 고른 줄만 바꾼 서식이 있으면 그 줄은 그것 (2026-12-24)
  const subK = clip?.subKf?.length ? kfAt(clip.subKf, local, typeof st0.x === "number" && typeof st0.y === "number" ? { x: st0.x, y: st0.y, s: 1, r: Number(st0.rot) || 0, o: 1 } : { s: 1, r: Number(st0.rot) || 0, o: 1 }) : null;
  const st = subK ? { ...st0, x: subK.x, y: subK.y, size: (st0.size || 100) * subK.s, rot: subK.r } : st0;
  const fontPx = Math.min(W, H) * 0.062 * ((st.size || 100) / 100) * k;
  const posStyle: React.CSSProperties =
    st.position === "top" ? { top: H * 0.08 * k } : st.position === "middle-high" ? { top: H * 0.24 * k } : st.position === "middle" ? { top: "50%", transform: "translateY(-50%)" } : st.position === "middle-low" ? { bottom: H * 0.24 * k } : { bottom: H * 0.07 * k };

  // 쓰인 글꼴을 받아 둔다 (처음 한 번)
  useFonts([project.settings.subtitle.font, ...project.scenes.flatMap((sc) => sc.clips.map((c) => c.subStyle?.font)), ...(project.layers || []).filter((l) => l.type === "text").map((l) => l.font)]);
  // 지금 클립에 걸린 사진·화면 글자 애셋 (굽기와 같은 자리·크기)
  // 단어 구간 레이어는 그 단어를 말하는 동안만
  const over = clip ? layersAt(project, clip.id, order).filter((l) => {
    if (l.off) return false;
    const w = layerWindow(l, clip, project.settings);
    return !w || (local >= w.s && local < w.e + 0.001);
  }) : [];
  // 동기화한 화면(B·C) — 다음에 보일 장면을 미리 열어 그 자리에 세워 둔다. 바뀌는 순간 앞 화면이 비치지 않게 (2026-12-25)
  const warmAt = new Map<string, number>();
  if (clip) {
    const got = new Set(over.filter((l) => isMate(project, l)).map((l) => l.asset!)), next = new Map<string, { l: Layer; s: number }>();
    for (const l of project.layers || []) {
      if (l.off || !isMate(project, l) || got.has(l.asset!)) continue;
      const s = layerRange(project, l, flat.items, order)?.s ?? -1;
      if (s > t && s < (next.get(l.asset!)?.s ?? 1e9)) next.set(l.asset!, { l, s });
    }
    for (const [, x] of next) { const w = { ...x.l, id: `warm:${x.l.id}`, kf: undefined, muted: true }; warmAt.set(w.id, Number(x.l.vs) || 0); over.push(w); }
  }
  // 애니메이션 (등장·퇴장·강조·확대) — 굽기와 같은 계산 (timeline.animAt)
  const lookOf = (l: Layer & { kfo?: number }): React.CSSProperties | undefined => {
    const a0 = l.asset && project.assets[l.asset]?.kind === "video" ? null : animOf(project, l); // 올린 영상은 애니메이션 없음 (굽기와 같게)
    const ko = l.type === "text" && typeof l.kfo === "number" ? l.kfo : 1; // 키프레임 글자 진하기
    if (!a0 || !clip) return ko < 1 ? { opacity: ko } : undefined;
    // 멈춰 있을 때는 다 나온 모습 — 클립을 누르면 그 클립 처음(등장 직전)으로 가서 스티커·사진이 안 보이던 것 (2026-10-19)
    const an = playing ? a0 : { ...a0, in: undefined, out: undefined };
    const sp = layerSpan(project, l, flat.items, clip.id, project.settings, order);
    if (!sp) return undefined;
    const r = animAt(an, local, sp.a, sp.b);
    r.op *= ko;
    return animCss(r, boxW, boxH);
  };
  // 키프레임 (2026-10-20) — 레이어마다 그 시각 모습 (자리·크기·회전·진하기를 바꾼 사본). tau = 나타난 때부터 초
  const tauOf = (l: Layer) => {
    if (!clip) return 0;
    const sp = layerSpan(project, l, flat.items, clip.id, project.settings, order);
    return sp ? local - sp.a : 0;
  };
  const lenOf = (l: Layer) => { const r = layerRange(project, l, flat.items); return r ? r.e - r.s : 1e9; };
  const lFade = (l: Layer) => (l.fadeIn || l.fadeOut ? fdOf(l, tauOf(l), lenOf(l)) : 1);
  const resolved = (l: Layer) => (l.kf?.length || (l.type === "text" && (l.opacity ?? 1) < 0.999) ? layerAtTime(l, tauOf(l)) : l);
  // 사진·스티커 + 올린 영상 (타임라인 V2 위, 화면 속 화면 — 2026-10-20)
  const overImages = over.filter((l) => l.type === "image" && l.asset && (project.assets[l.asset]?.kind === "image" || project.assets[l.asset]?.kind === "video"));
  const isVidLayer = (l: Layer) => Boolean(l.asset && project.assets[l.asset]?.kind === "video");
  /** 올린 영상 그 시각 (영상 안 초) */
  const vidTime = (l: Layer) => {
    if (warmAt.has(l.id)) return warmAt.get(l.id)!;
    if (l.sync && clip?.src && (clip.src.asset === l.sync.a || project.assets[clip.src.asset]?.proc?.from === l.sync.a)) return Math.max(0, sourceTimeAt(clip, local) + (Number(l.sync.o) || 0)); // 녹화 레이어 — 메인과 같은 시각
    const rg = layerRange(project, l, flat.items, order);
    return (Number(l.vs) || 0) + Math.max(0, t - (rg?.s ?? 0));
  };
  // 크로마 키·마스크·피부 보정 (2026-12-25) — 굽기 fx.js 와 같은 계산. 필터 정의는 아래 <svg> 에
  const fxDefs: { id: string; html: string }[] = [];
  const fxCss = (id: string, fx: ClipFx | undefined, adj: Clip["adj"], mw: number, ar: number, at?: { left: number; top: number; width: number; height: number }): React.CSSProperties => {
    const o: React.CSSProperties = {}, m = maskOn(fx);
    if (keyOn(fx) || skinOn(fx)) { fxDefs.push({ id: `gsfx-${id}`, html: fxSvg(fx, adj, mw) }); o.filter = `url(#gsfx-${id})`; }
    if (m) { const u = maskUrl(m, ar), sz = at ? `${at.width}px ${at.height}px` : "100% 100%", ps = at ? `${at.left}px ${at.top}px` : "0 0"; Object.assign(o, { maskImage: u, maskSize: sz, maskPosition: ps, maskRepeat: "no-repeat" }); }
    return o;
  };
  const media = (l: Layer, a: { url: string; width?: number; height?: number }, style0: React.CSSProperties) => {
    let style = style0;
    const px = pxOn(l.fx) && !isGif(a); // 칸마다 그리는 효과 — 원래 것은 숨기고 캔버스를 같은 자리에 (2026-12-25)
    if (px) {
      const hide: React.CSSProperties = { ...style0, position: "absolute", inset: 0, opacity: 0 };
      return (
        <div style={{ position: "relative", width: "100%", height: "100%", pointerEvents: "none" }}>
          {isVidLayer(l) ? <LayerVideo cors url={a.url} time={vidTime(l)} playing={playing} rate={previewRate} volume={l.muted ? 0 : Math.max(0, Math.min(1, (l.volKf?.length ? volAt(l.volKf, tauOf(l)) : l.volume ?? 1) * lFade(l)))} style={hide} />
            : <img key="c" src={a.url} crossOrigin="anonymous" alt="" draggable={false} style={hide} />}
          <FxView get={() => fxSrc.current[l.id]?.querySelector<HTMLVideoElement | HTMLImageElement>("video,img")} fx={layFxAt(l.fx, lenOf(l))!} tau={tauOf(l)} w={l.fit === "cover" || l.fit === "contain" ? boxW : Math.max(0.03, l.w ?? 0.35) * boxW} srcAlpha={!isVidLayer(l) || /\.alpha\.webm/i.test(a.url)} style={{ ...style0, position: "absolute", inset: 0 }} />
          <span ref={(el) => { fxSrc.current[l.id] = el?.parentElement || null; }} style={{ display: "none" }} />
        </div>
      );
    }
    if (hasFx(l.fx)) {
      const ar = a.width && a.height ? a.width / a.height : 1;
      const k = l.fit === "cover" ? Math.max(boxW / ar, boxH) : l.fit === "contain" ? Math.min(boxW / ar, boxH) : 0; // 채우기 — 그림이 놓인 자리 (높이)
      style = { ...style0, ...fxCss(l.id, l.fx, undefined, k ? k * ar : Math.max(0.03, l.w ?? 0.35) * boxW, ar, k ? { left: (boxW - k * ar) / 2, top: (boxH - k) / 2, width: k * ar, height: k } : undefined) };
    }
    return isVidLayer(l) ? <LayerVideo url={a.url} time={vidTime(l)} playing={playing && !warmAt.has(l.id)} rate={previewRate} volume={l.muted ? 0 : Math.max(0, Math.min(1, (l.volKf?.length ? volAt(l.volKf, tauOf(l)) : l.volume ?? 1) * lFade(l)))} style={style} />
      : isGif(a) && clip ? <GifMotion url={a.url} t={Math.max(0, local - (layerSpan(project, l, flat.items, clip.id, project.settings, order)?.a ?? 0))} style={style} />
      : <img src={a.url} alt="" draggable={false} style={style} />;
  };
  const overTexts = over.filter((l) => l.type === "text" && String(l.text || "").trim());
  // 겹치는 순서 (뒤 → 앞) — 스티커·사진·화면 글자 함께. 굽기와 같다 (timeline.zLayers)
  const overZ = zLayers(project, over).filter((l) => overImages.includes(l) || overTexts.includes(l));
  const topFrames: React.ReactNode[] = []; // 고른 레이어 손잡이 — 레이어를 다 그린 뒤 맨 위에

  /**
   * 끌기 — move: 자리 / 모서리(nw·ne·sw·se): 크기. 크기는 잡은 모서리의 반대쪽 모서리를 고정하고
   * 가로·세로를 같은 비율로 바꾼다 (인디자인처럼). 거의 안 움직이면 고르기만
   */
  type Corner = "nw" | "ne" | "sw" | "se";
  /** opt.rect — 잡은 그림의 화면 자리 (채우기 그림은 실제 그림 둘레) · opt.pre — 처음 움직일 때 같이 넣을 값 (채우기 → 직접 크기) */
  const startDrag = (l: Layer, mode: "move" | Corner, e: React.PointerEvent, opt?: { rect?: { left: number; top: number; right: number; bottom: number; width: number; height: number }; pre?: Partial<Layer> }) => {
    if (!onLayerMove) return;
    e.preventDefault();
    e.stopPropagation();
    onLayerPick?.(l.id, e.ctrlKey || e.metaKey || e.shiftKey); // Ctrl·Shift = 함께 고르기 (2026-12-24)
    if (!canGrab(l)) return; // 잠긴 것은 이번 누름엔 고르기만
    const box = boxRef.current?.getBoundingClientRect();
    const el = opt?.rect || (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-layer]")?.getBoundingClientRect();
    if (!box || !el) return;
    const sx = e.clientX;
    const sy = e.clientY;
    // 지금 보이는 가운데 자리에서 시작 (글자가 상단·가운데·하단 자리였어도)
    const cx = (el.left + el.width / 2 - box.left) / box.width;
    const cy = (el.top + el.height / 2 - box.top) / box.height;
    const w0 = l.w ?? 0.35;
    const s0 = l.size ?? 100;
    // 고정 모서리와 커지는 방향
    const right = mode === "ne" || mode === "se";
    const down = mode === "sw" || mode === "se";
    // 잘라 쓴 레이어는 보이는 칸의 모서리가 기준 (2026-12-24 사장님 "칸에 딱 맞게")
    const cb = opt?.rect ? null : cropBox(l);
    const vis = cb ? { left: el.left + cb.l * el.width, right: el.right - cb.r * el.width, top: el.top + cb.t * el.height, bottom: el.bottom - cb.b * el.height } : el;
    const vw = vis.right - vis.left, vh = vis.bottom - vis.top;
    const fx = right ? vis.left : vis.right;
    const fy = down ? vis.top : vis.bottom;
    const ocx = el.left + el.width / 2, ocy = el.top + el.height / 2;
    let first = true;
    const move = (ev: PointerEvent) => {
      if (first && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 3) return;
      const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
      let patch: Partial<Layer>;
      if (mode === "move") {
        patch = { x: +clamp(cx + (ev.clientX - sx) / box.width, 0, 1).toFixed(4), y: +clamp(cy + (ev.clientY - sy) / box.height, 0, 1).toFixed(4) };
      } else {
        // 고정 모서리에서 손가락까지 거리로 비율을 정한다 (가로·세로 중 더 많이 끈 쪽)
        const kx = (right ? ev.clientX - fx : fx - ev.clientX) / Math.max(1, vw);
        const ky = (down ? ev.clientY - fy : fy - ev.clientY) / Math.max(1, vh);
        let k = Math.max(kx, ky);
        k = l.type === "image" ? clamp(k, 0.05 / w0, 1 / w0) : clamp(k, 30 / s0, 400 / s0);
        // 고정 모서리를 그대로 두고 k 배 — 가운데도 그 모서리에서 k 배 떨어진 곳
        const ncx = (fx + (ocx - fx) * k - box.left) / box.width;
        const ncy = (fy + (ocy - fy) * k - box.top) / box.height;
        const pos = { x: +ncx.toFixed(4), y: +ncy.toFixed(4) };
        patch = l.type === "image" ? { ...pos, w: +(w0 * k).toFixed(3) } : { ...pos, size: Math.round(s0 * k) };
      }
      onLayerMove(l.id, first && opt?.pre ? { ...opt.pre, ...patch } : patch, first, tauOf(l));
      first = false;
    };
    const up = () => window.removeEventListener("pointermove", move);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  /* ── 클립 화면·자막 고르기 (화면 글자·사진 올리기와 같은 손잡이) ── */
  const [pick, setPick] = useState<"" | "visual" | "sub">("");
  useEffect(() => setPick(""), [clip?.id]);
  // 클립 목록에서 메인 화면 줄을 눌러 잠금을 풀었을 때도 — 바로 테두리·크기 손잡이 (2026-12-24 사장님 "여기서는 다 선택되고 사이즈 조절도")
  useEffect(() => { if (clip && visualOpen === clip.id) setPick("visual"); }, [visualOpen, clip?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 메인 화면 잠금을 풀면 바로 테두리·손잡이 (2026-10-21)
  useEffect(() => { if (visualOpen && clip?.id === visualOpen) setPick("visual"); }, [visualOpen, clip?.id]); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => { if (selLayer) setPick(""); }, [selLayer]);
  // 클립 목록 자막 아이콘으로 고르기 — 그 클립에 왔을 때 (클립이 바뀌어 풀리는 것보다 뒤에)
  useEffect(() => { if (subPick && clip?.id === subPick.clipId) setPick("sub"); }, [subPick, clip?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 타임라인에서 고른 메인텍스트 — 미리보기에도 손잡이 (2026-12-25 사장님 "선택되었을 때 변형 프레임이 보여야지")
  useEffect(() => { if (subOn !== undefined) setPick((q) => (subOn ? "sub" : q === "sub" ? "" : q)); }, [subOn, clip?.id]); // eslint-disable-line react-hooks/set-state-in-effect
  // 타임라인에서 고르기를 풀면 메인 화면 테두리도 (2026-12-25 사장님 "다른 곳 클릭하면 해제가 되어야")
  useEffect(() => { if (subOn !== undefined && visualOpen !== clip?.id) setPick((q) => (q === "visual" ? "" : q)); }, [visualOpen, clip?.id]); // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect
  const newsSel = (l: Layer) => Boolean(selNews && l.news && (selNews !== "line" || /^news-.+-\d+$/.test(l.id)));
  const startBox = (kind: "visual" | "sub", mode: "move" | Corner | "e" | "w" | "n" | "s", e: React.PointerEvent) => {
    const slop = kind === "visual" ? 8 : 3; // 메인 화면은 살짝 밀려도 안 움직이게 (사진 움직임이 풀리던 문제)
    const can = kind === "visual" ? onVisualMove && clip : onSubMove;
    if (!can) return;
    e.preventDefault();
    e.stopPropagation();
    setPick(kind);
    if (clip) onBoxPick?.(kind, clip.id);
    const box = boxRef.current?.getBoundingClientRect();
    const el = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-layer]")?.getBoundingClientRect();
    if (!box || !el) return;
    const sx = e.clientX;
    const sy = e.clientY;
    // 클립 화면 — 아직 직접 크기가 없으면 채우기대로 보이는 실제 그림 자리에서 시작 (잘라서 채우기면 화면보다 큰 그림)
    //  (2026-10-19 사장님: 잘라서 채우기 하고 끌면 그림이 줄어 한쪽이 검게 비었다)
    const r0 = kind === "visual" && !clip?.box ? vRect : null;
    const cx = r0 ? (r0.left + r0.width / 2) / boxW : (el.left + el.width / 2 - box.left) / box.width;
    const cy = r0 ? (r0.top + r0.height / 2) / boxH : (el.top + el.height / 2 - box.top) / box.height;
    const w0 = r0 ? r0.width / boxW : el.width / box.width;
    // 화면을 다 덮는 그림이면 옮겨도 빈 곳이 생기지 않게 (가장자리가 화면 밖에 머물도록) — 작은 그림은 자유롭게
    const h0 = (w0 * boxW) / vAr / boxH;
    //  화면을 위아래·양옆 모두 덮을 때만 (세로 사진처럼 양옆이 빈 그림은 위아래로도 자유롭게, 2026-12-23 사장님 "왜 위아래로 안 움직이지?")
    const covers = w0 >= 0.999 && h0 >= 0.999;
    // 막지 않고 마음대로 — 화면 밖까지도 (2026-12-24 사장님 "아래로 내려도 한계가 있어"). 너무 멀리 사라지지만 않게
    void covers;
    const panX = (x: number) => clamp(x, -1, 2);
    const panY = (y: number) => clamp(y, -1, 2);
    const right = mode === "ne" || mode === "se";
    const down = mode === "sw" || mode === "se";
    const fx = right ? el.left : el.right;
    const fy = down ? el.top : el.bottom;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    let first = true;
    // 끄는 동안 화면을 한 프레임에 한 번만 고친다 — 마우스 움직임마다 편집기 전체를 다시 그려 뚝뚝 끊겼다 (2026-12-24 사장님 "움직임이 자연스럽지 못해")
    let raf = 0;
    let lastEv: PointerEvent | null = null;
    const move = (ev: PointerEvent) => {
      lastEv = ev;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (lastEv) moveNow(lastEv); });
    };
    const moveNow = (ev: PointerEvent) => {
      if (first && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < slop) return;
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (kind === "sub") {
        if (mode !== "move" && mode !== "e" && mode !== "w") {
          const ccx = el.left + el.width / 2;
          const ccy = el.top + el.height / 2;
          const k0x = Math.abs(sx - ccx) / Math.max(1, el.width / 2);
          const k0y = Math.abs(sy - ccy) / Math.max(1, el.height / 2);
          const kx = Math.abs(ev.clientX - ccx) / Math.max(1, el.width / 2) / Math.max(0.01, k0x);
          const ky = Math.abs(ev.clientY - ccy) / Math.max(1, el.height / 2) / Math.max(0.01, k0y);
          const s0 = st.size || 100;
          onSubMove!({ size: Math.round(clamp(s0 * Math.max(kx, ky), 40, subK ? 1200 : 260)) }, first, local, clip!.id);
        } else if (mode === "e" || mode === "w") {
          const nw = el.width + (mode === "e" ? dx : -dx) * 2; // 가운데는 그대로, 양쪽으로
          onSubMove!({ wrap: +clamp(nw / (box.width * 0.88), 0.3, 1).toFixed(3) }, first, local, clip!.id);
        } else onSubMove!({ x: +clamp(cx + dx / box.width, subK ? -0.5 : 0.05, subK ? 1.5 : 0.95).toFixed(4), y: +clamp(cy + dy / box.height, subK ? -0.5 : 0.05, subK ? 1.5 : 0.95).toFixed(4) }, first, local, clip!.id);
      } else if (mode === "move") {
        onVisualMove!(clip!.id, { x: +panX(cx + dx / box.width).toFixed(4), y: +panY(cy + dy / box.height).toFixed(4), w: +w0.toFixed(4) }, first);
      } else if (mode === "n" || mode === "s" || mode === "e" || mode === "w") {
        // 가운데 점 (2026-12-23 사장님) — 반대쪽 변은 그대로, 비율은 그대로 키우기·줄이기
        const kk = clamp(mode === "e" ? (ev.clientX - el.left) / Math.max(1, el.width) : mode === "w" ? (el.right - ev.clientX) / Math.max(1, el.width) : mode === "s" ? (ev.clientY - el.top) / Math.max(1, el.height) : (el.bottom - ev.clientY) / Math.max(1, el.height), 0.1 / w0, 4 / w0);
        const nw = el.width * kk, nh = el.height * kk;
        const ccx = mode === "e" ? el.left + nw / 2 : mode === "w" ? el.right - nw / 2 : el.left + el.width / 2;
        const ccy = mode === "s" ? el.top + nh / 2 : mode === "n" ? el.bottom - nh / 2 : el.top + el.height / 2;
        onVisualMove!(clip!.id, { x: +((ccx - box.left) / box.width).toFixed(4), y: +((ccy - box.top) / box.height).toFixed(4), w: +(w0 * kk).toFixed(4) }, first);
      } else {
        const kx = (right ? ev.clientX - fx : fx - ev.clientX) / Math.max(1, el.width);
        const ky = (down ? ev.clientY - fy : fy - ev.clientY) / Math.max(1, el.height);
        const kk = clamp(Math.max(kx, ky), 0.1 / w0, 4 / w0);
        const nw = el.width * kk;
        const nh = el.height * kk;
        const ncx = (fx + (right ? nw / 2 : -nw / 2) - box.left) / box.width;
        const ncy = (fy + (down ? nh / 2 : -nh / 2) - box.top) / box.height;
        onVisualMove!(clip!.id, { x: +ncx.toFixed(4), y: +ncy.toFixed(4), w: +(w0 * kk).toFixed(4) }, first);
      }
      first = false;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      if (raf) { cancelAnimationFrame(raf); raf = 0; if (lastEv) moveNow(lastEv); } // 마지막 자리까지
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  /**
   * 회전 손잡이 (포토샵처럼 위 가운데 동그라미) — 끌어서 돌리기, Shift = 15도씩, 0·90·180·270 근처는 딱 붙는다
   *  돌리면 자리를 가운데 기준(x·y)으로 바꿔 둔다 (굽기와 같은 축으로 돌게)
   */
  const startRotate = (e: React.PointerEvent, rot0: number, apply: (patch: { rot: number; x?: number; y?: number }, first: boolean) => void, needXY: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    const el = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-rot]")?.getBoundingClientRect();
    const box = boxRef.current?.getBoundingClientRect();
    if (!el || !box) return;
    const cx = el.left + el.width / 2, cy = el.top + el.height / 2;
    const a0 = Math.atan2(e.clientY - cy, e.clientX - cx);
    const xy = needXY ? { x: +((cx - box.left) / box.width).toFixed(4), y: +((cy - box.top) / box.height).toFixed(4) } : {};
    let first = true;
    const move = (ev: PointerEvent) => {
      let r = rot0 + ((Math.atan2(ev.clientY - cy, ev.clientX - cx) - a0) * 180) / Math.PI;
      r = ((r % 360) + 540) % 360 - 180; // -180 ~ 180
      if (ev.shiftKey) r = Math.round(r / 15) * 15;
      else { const k = Math.round(r / 90) * 90; if (Math.abs(r - k) < 3) r = k; }
      apply({ rot: +r.toFixed(1), ...xy }, first);
      first = false;
    };
    const up = () => window.removeEventListener("pointermove", move);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  // 회전 손잡이 — 오른쪽 아래 바깥에 파란 동그라미 + 돌리는 화살표 (2026-10-19 사장님: 위가 아니라 오른쪽 아래)
  // 회전 — 포토샵처럼 (2026-10-20 사장님: 파란 동그라미는 촌스럽다) — 네 모서리 바로 바깥에 마우스를 가져가면 휘어진 화살표 마우스가 되고, 끌면 돌아간다
  const rotHandle = (onDown: (e: React.PointerEvent) => void) => (
    <>
      {(["nw", "ne", "sw", "se"] as const).map((c) => (
        <span key={c} onPointerDown={onDown} title="끌어서 돌리기 (Shift = 15도씩)"
          style={{ position: "absolute", [c[0] === "n" ? "top" : "bottom"]: -30, [c[1] === "w" ? "left" : "right"]: -30, width: 24, height: 24, cursor: ROT_CURSOR, touchAction: "none", pointerEvents: "auto" }} />
      ))}
    </>
  );
  const vInsOf = () => shapeInset(clip?.shape, vRect.width, vRect.height); // vRect 가 아래에 있어 부를 때 잰다
  const boxFrame = (kind: "visual" | "sub") =>
    pick === kind ? (
      <>
        {kind === "sub" && <span style={{ position: "absolute", inset: -3, border: `1px solid ${SEL_LINE}`, pointerEvents: "none" }} />}
        {kind === "sub" && onSubMove && rotHandle((e) => startRotate(e, Number(st.rot) || 0, (pt, first) => clip && onSubMove(pt, first, local, clip.id), !(typeof st.x === "number" && typeof st.y === "number")))}
        {/* 메인 화면 — 브루처럼 손잡이를 테두리 안쪽에 (화면을 꽉 채운 영상이면 바깥 손잡이가 잘려 안 보였다, 2026-12-24 사장님 "메인 동영상 선택하면 사이즈 조절") */}
        {/* 동그라미 등 모양을 쓴 화면은 테두리·손잡이를 보이는 모양에 맞춘다 (2026-12-24 사장님 "끝에 정렬이 되지 않음") */}
        {kind === "visual" && <span style={{ position: "absolute", inset: `${vInsOf().y}px ${vInsOf().x}px`, border: `2px solid ${PICK_LINE}`, pointerEvents: "none" }} />}
        {/* 화면보다 크게 키운 화면 — 손잡이는 보이는 칸 안쪽에 (밖으로 나가 잡을 수 없었다, 2026-12-24 사장님 "사이즈 조절이 안 됨") */}
        {kind === "visual" && (<span style={{ position: "absolute", pointerEvents: "none", left: Math.max(vInsOf().x, -vRect.left), top: Math.max(vInsOf().y, -vRect.top), right: Math.max(vInsOf().x, vRect.left + vRect.width - boxW), bottom: Math.max(vInsOf().y, vRect.top + vRect.height - boxH) }}>
        {(["n", "s", "e", "w"] as const).map((sd) => (
          <span key={sd} onPointerDown={(e) => startBox("visual", sd, e)} title="끌어서 크기 바꾸기 (반대쪽 변은 그대로)"
            style={{ position: "absolute", ...(sd === "n" || sd === "s" ? { left: "50%", marginLeft: -12, width: 24, height: 8, [sd === "n" ? "top" : "bottom"]: 4 } : { top: "50%", marginTop: -12, width: 8, height: 24, [sd === "w" ? "left" : "right"]: 4 }), borderRadius: 4, background: "#fff", border: `1.5px solid ${PICK_LINE}`, boxShadow: "0 1px 3px rgba(0,0,0,.45)", cursor: sd === "n" || sd === "s" ? "ns-resize" : "ew-resize", touchAction: "none", pointerEvents: "auto", zIndex: 2 }} />
        ))}
          {(["nw", "ne", "sw", "se"] as Corner[]).map((c) => (
              <span key={c} onPointerDown={(e) => startBox("visual", c, e)} title="끌어서 크기 바꾸기 (반대쪽 모서리는 그대로)"
                style={{ position: "absolute", [c[0] === "n" ? "top" : "bottom"]: 4, [c[1] === "w" ? "left" : "right"]: 4, width: 12, height: 12, borderRadius: 3, background: "#fff", border: `1.5px solid ${PICK_LINE}`, boxShadow: "0 1px 3px rgba(0,0,0,.45)", cursor: c === "nw" || c === "se" ? "nwse-resize" : "nesw-resize", touchAction: "none", pointerEvents: "auto", zIndex: 2 }} />
            ))}
        </span>)}
        {kind === "visual" ? null : (
            <>
              {(["w", "e"] as const).map((sd) => (
                <span key={sd} onPointerDown={(e) => startBox("sub", sd, e)} title="끌어서 줄 너비 바꾸기"
                  style={{ position: "absolute", top: "50%", [sd === "w" ? "left" : "right"]: -7, width: 8, height: 8, marginTop: -4, background: "#fff", border: `1px solid ${SEL_LINE}`, cursor: "ew-resize", touchAction: "none", pointerEvents: "auto" }} />
              ))}
              {(["nw", "ne", "sw", "se"] as Corner[]).map((c) => (
                <span key={c} onPointerDown={(e) => startBox("sub", c, e)} title="끌어서 글자 크기 바꾸기"
                  style={{ position: "absolute", [c[0] === "n" ? "top" : "bottom"]: -7, [c[1] === "w" ? "left" : "right"]: -7, width: 8, height: 8, background: "#fff", border: `1px solid ${SEL_LINE}`, cursor: c === "nw" || c === "se" ? "nwse-resize" : "nesw-resize", touchAction: "none", pointerEvents: "auto" }} />
              ))}
              {/* [글 고치기] 단추는 없앰 (사장님 2026-10-17) — 자막을 두 번 누르면 고친다 */}
            </>
          )}
      </>
    ) : null;

  /** 고른 애셋 테두리 + 네 모서리 크기 손잡이 */
  // cl — 화면 밖으로 나간 만큼 손잡이를 안쪽으로 (레이어가 화면보다 클 때도 잡을 수 있게, 2026-12-24)
  const frame = (l: Layer, cl: { t: number; r: number; b: number; l: number } = { t: 0, r: 0, b: 0, l: 0 }) =>
    (l.id === selLayer || newsSel(l)) && onLayerMove ? (
      <span style={{ position: "absolute", pointerEvents: "none", ...cropInset(l) }}>
        {/* 브루처럼 — 청록 테두리 + 좌우 가운데 둥근 손잡이 + 아래 가운데 돌리기 동그라미 (2026-12-24 사장님 "선택하면 이렇게") */}
        <span style={{ position: "absolute", inset: -4, border: `2px solid ${PICK_LINE}`, borderRadius: 3, pointerEvents: "none" }} />
        {!l.news && rotHandle((e) => startRotate(e, Number(l.rot) || 0, (pt, first) => onLayerMove!(l.id, pt, first, tauOf(l)), l.type === "text" && !(typeof l.x === "number" && typeof l.y === "number")))}
        {/* 뉴스 자막은 돌리기 없이 옮기기·크기만 (크기는 띠끼리 같은 비율, 2026-12-24 사장님 "뉴스 바 크기 조절이 안되네") */}
        {(["nw", "ne", "sw", "se"] as Corner[]).map((c) => (
          <span key={c} onPointerDown={(e) => startDrag(l, c, e)} title="끌어서 크기 바꾸기 (반대쪽 모서리는 그대로)"
            style={{ position: "absolute", [c[0] === "n" ? "top" : "bottom"]: -7 + (c[0] === "n" ? cl.t : cl.b), [c[1] === "w" ? "left" : "right"]: -7 + (c[1] === "w" ? cl.l : cl.r), width: 12, height: 12, borderRadius: 3, background: "#fff", border: `1.5px solid ${PICK_LINE}`, boxSizing: "border-box", boxShadow: "0 1px 3px rgba(0,0,0,.45)", cursor: c === "nw" || c === "se" ? "nwse-resize" : "nesw-resize", touchAction: "none", pointerEvents: "auto" }} />
        ))}
        {!l.news && (["w", "e"] as const).map((sd) => (
          <span key={sd} onPointerDown={(e) => startDrag(l, sd === "e" ? "se" : "nw", e)} title="끌어서 크기 바꾸기"
            style={{ position: "absolute", top: `calc(${cl.t}px + (100% - ${cl.t + cl.b}px) / 2)`, [sd === "w" ? "left" : "right"]: -8 + (sd === "w" ? cl.l : cl.r), width: 8, height: 22, marginTop: -11, borderRadius: 4, background: "#fff", border: `2px solid ${PICK_LINE}`, boxSizing: "border-box", cursor: "ew-resize", touchAction: "none", pointerEvents: "auto" }} />
        ))}
        {!l.news && (
          <span onPointerDown={(e) => startRotate(e, Number(l.rot) || 0, (pt, first) => onLayerMove!(l.id, pt, first, tauOf(l)), l.type === "text" && !(typeof l.x === "number" && typeof l.y === "number"))} title="끌어서 돌리기 (Shift = 15도씩)"
            style={{ position: "absolute", left: "50%", bottom: cl.b > 0 ? cl.b + 10 : -34, marginLeft: -11, width: 22, height: 22, borderRadius: 11, background: "rgba(255,255,255,.95)", color: "#1a1a1e", display: "flex", alignItems: "center", justifyContent: "center", cursor: ROT_CURSOR, touchAction: "none", pointerEvents: "auto", boxShadow: "0 1px 4px rgba(0,0,0,.45)" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 11-2.34-5.66" /><path d="M20 4v5h-5" /></svg>
          </span>
        )}
      </span>
    ) : selMore?.includes(l.id) ? <span data-more={l.id} style={{ position: "absolute", pointerEvents: "none", ...cropInset(l) }}><span style={{ position: "absolute", inset: -4, border: `2px solid ${PICK_LINE}`, borderRadius: 3 }} /></span> : null;
  /** 보이는 칸 (자르기) — 모양(동그라미 등)이 있으면 자르기는 안 보이므로 없음. 미리보기 clipPath 와 같은 규칙 */
  function cropBox(l: Layer) {
    if (l.type !== "image") return null;
    if (!l.stk && shapeClip(l, 1, 1)) return null;
    const cr = cropOf(l.crop);
    return cr && l.fit !== "cover" && l.fit !== "contain" ? cr : null;
  }
  function cropInset(l: Layer): React.CSSProperties {
    const cr = cropBox(l);
    return cr ? { top: `${cr.t * 100}%`, right: `${cr.r * 100}%`, bottom: `${cr.b * 100}%`, left: `${cr.l * 100}%` } : { inset: 0 };
  }
  // 잠근 것도 클립 목록에서 고르면 끌어 옮길 수 있다 (2026-12-24 사장님 "뉴스자막으로 선택되면 움직일 수 없어")
  const canGrab = (l: Layer) => Boolean(onLayerMove) && (l.news ? !project.settings.subLock || newsSel(l) : !l.lock || l.id === selLayer); // 뉴스 자막(= 메인텍스트)은 메인텍스트 자물쇠를 따른다
  // 잠긴 것도 미리보기에서 누르면 골라진다 (2026-12-24 사장님: "선택해도 되도록 마우스 클릭") — 그 누름으로는 안 움직이고, 골라진 뒤 끌면 옮겨진다
  const dragStyle = (l: Layer): React.CSSProperties => (canGrab(l) ? { pointerEvents: "auto", cursor: "move", touchAction: "none", userSelect: "none" } : onLayerMove ? { pointerEvents: "auto", cursor: "pointer", touchAction: "none", userSelect: "none" } : { pointerEvents: "none" });

  const flipOf = (o?: { flipX?: boolean; flipY?: boolean }) => (o?.flipX || o?.flipY ? `scale(${o.flipX ? -1 : 1}, ${o.flipY ? -1 : 1})` : undefined);
  // 클립 화면이 보이는 네모 — 직접 크기(box)면 그 자리, 아니면 채우기대로 (굽기 render.js 와 같은 계산)
  const vAr = visual && visual.width && visual.height ? visual.width / visual.height : boxW / boxH;
  const vbox = clip?.box;
  const vRect = (() => {
    if (vbox) {
      const w = vbox.w * boxW;
      const h = w / vAr;
      return { left: vbox.x * boxW - w / 2, top: vbox.y * boxH - h / 2, width: w, height: h };
    }
    let w: number;
    let h: number;
    if (vAr > boxW / boxH !== (fill === "cover")) {
      w = boxW;
      h = boxW / vAr;
    } else {
      h = boxH;
      w = boxH * vAr;
    }
    return { left: (boxW - w) / 2, top: (boxH - h) / 2, width: w, height: h };
  })();
  // eslint-disable-next-line react-hooks/refs
  vboxRef.current = clip && visual ? { id: clip.id, x: +((vRect.left + vRect.width / 2) / boxW).toFixed(4), y: +((vRect.top + vRect.height / 2) / boxH).toFixed(4), w: +(vRect.width / boxW).toFixed(4) } : null;
  // 화면 키프레임·돌리기·진하기 (2026-10-20, 캡컷처럼) — 처음 네모(채우기 자리) 가운데를 축으로 옮기기·돌리기·키우기 (굽기 render.js 와 같은 계산)
  const xfOf = (c: Clip | null | undefined, loc: number) => {
    if (!c) return null;
    const keys = clipKeys(project, c, W, H);
    if (!keys) return null;
    const kk = kfAt(keys, loc, clipKeyBase(project, c, W, H))!;
    const br = clipBaseRect(project, c, W, H);
    return { k: kk, br, css: `translate(${((kk.x - br.x) * boxW).toFixed(2)}px, ${((kk.y - br.y) * boxH).toFixed(2)}px) rotate(${kk.r.toFixed(2)}deg) scale(${kk.s.toFixed(4)}, ${(kk.s * syOf(c.fx)).toFixed(4)})`, op: Math.max(0, Math.min(1, kk.o)) };
  };
  const xf = xfOf(clip, local);
  // 색 보정·필터 — SVG 색 행렬 (굽기 colorchannelmixer 와 같은 값)
  const adjF = (c?: Clip | null) => (c && adjMatrix(c.adj) ? `url(#gsadj-${c.id})` : "");
  const joinT = (...xs: (string | undefined)[]) => xs.filter(Boolean).join(" ") || undefined;
  /** 자르기 (프리미어 효과 컨트롤) — 원본 화면 가장자리를 잘라 낸다. 화면 요소 안 좌표로 (굽기 render.js 와 같은 값) */
  const cropClip = (c?: Clip | null): string | undefined => {
    const cr = c ? cropOf(c.crop) : null;
    if (!c || !cr) return undefined;
    const b = clipBaseRect(project, c, W, H);
    b.h /= syOf(c.fx); // 요소 안 좌표 — 세로 배율은 나중에 곱한다
    const rw = b.w * boxW, rh = b.h * boxH;
    if (c.box) return `inset(${(cr.t * rh).toFixed(2)}px ${(cr.r * rw).toFixed(2)}px ${(cr.b * rh).toFixed(2)}px ${(cr.l * rw).toFixed(2)}px)`;
    const L = (b.x - b.w / 2) * boxW, T = (b.y - b.h / 2) * boxH;
    return `inset(${(T + cr.t * rh).toFixed(2)}px ${(boxW - (L + rw) + cr.r * rw).toFixed(2)}px ${(boxH - (T + rh) + cr.b * rh).toFixed(2)}px ${(L + cr.l * rw).toFixed(2)}px)`;
  };
  const cropLayer = (l: Layer): string | undefined => {
    const cr = cropOf(l.crop);
    return cr && l.fit !== "cover" && l.fit !== "contain" ? `inset(${cr.t * 100}% ${cr.r * 100}% ${cr.b * 100}% ${cr.l * 100}%)` : undefined;
  };
  // [빈칸으로 두기] — 화면만 검게 (소리는 그대로, 2026-10-21 사장님)
  const blankHide: React.CSSProperties = clip?.blank ? { visibility: "hidden" } : {};
  const mediaStyle0: React.CSSProperties = vbox
    ? { position: "absolute", ...vRect, objectFit: "fill", transform: joinT(xf?.css, flipOf(clip || undefined)), opacity: xf?.op, filter: adjF(clip) || undefined, clipPath: shapeClip(clip, vRect.width, vRect.height) || cropClip(clip) }
    : { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: fill === "cover" ? "cover" : "contain", transform: joinT(xf?.css, flipOf(clip || undefined)), opacity: xf?.op, filter: adjF(clip) || undefined, clipPath: cropClip(clip) };
  /** 클립 화면 효과 — 채우기로 놓인 그림 자리에 맞춘다 */
  const clipFxCss = (c: Clip | null | undefined, v: { width?: number; height?: number } | null | undefined): React.CSSProperties => {
    if (!c || !v || !hasFx(c.fx) || pxOn(c.fx)) return {};
    const b = clipBaseRect(project, c, W, H), w = b.w * boxW, h = (b.h / syOf(c.fx)) * boxH;
    return fxCss(c.id, c.fx, c.adj, w, v.width && v.height ? v.width / v.height : w / h, c.box ? undefined : { left: b.x * boxW - w / 2, top: b.y * boxH - h / 2, width: w, height: h });
  };
  const mediaStyle: React.CSSProperties = { ...mediaStyle0, ...clipFxCss(clip, visual), ...blankHide };
  const mainPx = Boolean(clip && visual && !clip.blank && pxOn(clip.fx));
  const mainFx = clip && mainPx ? <FxView key={clip.id} get={() => (visual!.kind === "video" ? elOf(visual!.url) : imgRef.current)} fx={clipFxAt(clip, item!.dur)!} adj={clip.adj} tau={local} w={vRect.width * Math.max(0.2, xf?.k.s ?? 1)} srcAlpha={visual!.kind === "image"} style={{ ...mediaStyle0, filter: undefined }} /> : null;
  const blurT = `scale(${clip?.flipX ? -1.15 : 1.15}, ${clip?.flipY ? -1.15 : 1.15})`;
  const blurF = `${adjF(clip)} blur(18px) brightness(0.8)`.trim();
  const vUrl = visual?.url || "";
  // 지금 영상 · 다음 클립 영상을 두 창에 나눠 둔다
  const nextStart = useRef(0);
  {
    const wantV = visual?.kind === "video" ? vUrl : "";
    const i0 = item ? flat.items.indexOf(item) : -1;
    const nxIt = i0 >= 0 ? flat.items[i0 + 1] : undefined;
    const nxVis = nxIt ? visualOf(nxIt.clip) : null;
    const nextV = nxVis?.kind === "video" && nxVis.url !== wantV ? nxVis.url : "";
    if (wantV && slots.current[front.current] !== wantV) {
      if (slots.current[1 - front.current] === wantV) front.current = 1 - front.current; // 미리 열어 둔 창으로 바꾸기
      else slots.current[front.current] = wantV;
    }
    if (nextV && slots.current[1 - front.current] !== nextV) {
      slots.current[1 - front.current] = nextV;
      nextStart.current = Number(nxIt?.clip.visual?.s) || 0;
    }
  }
  React.useLayoutEffect(() => { videoRef.current = (front.current ? vB : vA).current; });

  // 화면전환 — 지금 클립 화면(main)과 상대 클립의 멈춘 장면(other)을 효과대로 섞는다 (굽기 render.js 와 같은 규칙)
  const tr = transAt(flat.items, t);
  const trFid = "gstr" + React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const trLook = tr ? transStyle(tr.type, tr.p, { w: boxW, h: boxH, fid: trFid }) : null;
  const other = tr ? (tr.live === "from" ? tr.to : tr.from) : null;
  const otherVis = other ? visualOf(other.clip) : null;
  const otherT = (() => {
    if (!other || !otherVis || otherVis.kind !== "video") return 0;
    const c = other.clip;
    const loc = tr!.live === "from" ? 0 : Math.max(0, other.dur - 0.04); // 뒤 클립은 첫 장면, 앞 클립은 마지막 장면
    if (c.type !== "voice" && c.src && otherVis.id === c.src.asset) return sourceTimeAt(c, loc);
    const s = Number(c.visual?.s) || 0;
    return otherVis.duration ? Math.min(s + loc, Math.max(0, otherVis.duration - 0.05)) : s + loc;
  })();
  useEffect(() => {
    const v = otherRef.current;
    if (!v || !otherVis || otherVis.kind !== "video") return;
    try {
      if (Math.abs(v.currentTime - otherT) > 0.05) v.currentTime = otherT;
    } catch {}
  }, [otherVis?.url, otherT]); // eslint-disable-line react-hooks/exhaustive-deps
  const mainZ = trLook ? ((tr!.live === "to") === trLook.toOnTop ? 2 : 1) : undefined; // 고급 줌 아웃은 앞 화면이 위
  const otherFit = other ? other.clip.fill || project.settings.fill : "contain";
  const otherXf = other ? xfOf(other.clip, tr!.live === "from" ? 0 : Math.max(0, other.dur - 0.04)) : null;
  const otherMedia: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: otherFit === "cover" ? "cover" : "contain", transform: joinT(otherXf?.css, flipOf(other?.clip)), opacity: otherXf?.op, filter: adjF(other?.clip) || undefined, clipPath: other?.clip.box ? undefined : cropClip(other?.clip), ...(other && other.clip.id !== clip?.id && !other.clip.box ? clipFxCss(other.clip, otherVis) : {}) };
  const otherPx = Boolean(other && otherVis && pxOn(other.clip.fx)), otherTau = other ? (tr!.live === "from" ? 0 : Math.max(0, other.dur - 0.04)) : 0;
  /** 마스크 손잡이·붓이 놓일 자리 (FxEdit) */
  const fxPlace = (id: string) => {
    if (clip && id === clip.id && visual) {
      const s = xf?.k.s ?? 1;
      return { id, cx: xf ? xf.k.x * boxW : vRect.left + vRect.width / 2, cy: xf ? xf.k.y * boxH : vRect.top + vRect.height / 2, w: vRect.width * s, h: vRect.height * s * syOf(clip.fx), r: xf?.k.r || 0, fx: clip.flipX, fy: clip.flipY };
    }
    const l0 = overImages.find((x) => x.id === id);
    if (!l0) return null;
    const l = resolved(l0), a = project.assets[l.asset!], ar = a?.width && a?.height ? a.width / a.height : 1;
    if (l.fit === "cover" || l.fit === "contain") { const h = l.fit === "cover" ? Math.max(boxW / ar, boxH) : Math.min(boxW / ar, boxH); return { id, cx: boxW / 2, cy: boxH / 2, w: h * ar, h, r: 0, fx: l.flipX, fy: l.flipY }; }
    const r = imgRect(l, a, boxW, boxH);
    return { id, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height, r: Number(l.rot) || 0, fx: l.flipX, fy: l.flipY };
  };
  /** 키프레임·돌린 화면 고르기 — 옮기기·모서리(크기)·돌리기 손잡이 → onVisualXf (x·y·s·r) */
  const startXf = (mode: "move" | Corner, e: React.PointerEvent) => {
    if (!onVisualXf || !clip || !xf) return;
    e.preventDefault();
    e.stopPropagation();
    setPick("visual");
    onBoxPick?.("visual", clip.id);
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    const sx = e.clientX, sy = e.clientY;
    const k0 = xf.k;
    const cx = box.left + k0.x * box.width, cy = box.top + k0.y * box.height;
    const d0 = Math.max(4, Math.hypot(sx - cx, sy - cy));
    const tau = local;
    const id = clip.id;
    let first = true;
    const move = (ev: PointerEvent) => {
      if (first && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 8) return; // 메인 화면 — 살짝 밀려도 안 움직이게
      if (mode === "move") onVisualXf(id, { x: +(k0.x + (ev.clientX - sx) / box.width).toFixed(4), y: +(k0.y + (ev.clientY - sy) / box.height).toFixed(4) }, first, tau);
      else onVisualXf(id, { s: +Math.max(0.05, Math.min(6, (k0.s * Math.hypot(ev.clientX - cx, ev.clientY - cy)) / d0)).toFixed(4) }, first, tau);
      first = false;
    };
    const up = () => window.removeEventListener("pointermove", move);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };

  /** 화면 글자 하나 그리기 — 겹치는 순서대로 사진·스티커 사이에 끼워 그린다 (회의 3-26) */
  const textEl = (l: Layer) => {
    const px = Math.min(W, H) * 0.08 * ((l.size || 100) / 100) * k;
    const pos = l.pos || "top";
    const free = typeof l.x === "number" && typeof l.y === "number"; // 끌어서 옮긴 글자
    const ps: React.CSSProperties = free
      ? { left: (l.x as number) * boxW, top: (l.y as number) * boxH, transform: `translate(-50%, -50%)${l.rot ? ` rotate(${l.rot}deg)` : ""}` }
      : { left: W * 0.05 * k, right: W * 0.05 * k, ...(pos === "top" ? { top: H * 0.06 * k } : pos === "middle" ? { top: "50%", transform: "translateY(-50%)" } : { bottom: H * 0.07 * k }) };
    return (
      <div key={l.id} style={{ position: "absolute", zIndex: 4, textAlign: l.align || "center", ...ps, pointerEvents: "none" }}>
        {(() => {
          const look: React.CSSProperties = {
            position: "relative", display: "inline-block",
            whiteSpace: "pre", fontFamily: fontCss(l.font), fontWeight: fontWeight(l.font, l.bold !== false), fontSize: px, lineHeight: 1.25, color: withAlpha(l.color || "#FFFFFF", l.textAlpha ?? 0),
            ...patternCss(l),
            letterSpacing: `${effSpacing(l) * px}px`,
            // 테두리·그림자·빛 — 메인텍스트와 같은 규칙 (없으면 예전대로 테두리 4, 검정/흰색 자동)
            ...subLookCss({ bg: l.box, outline: l.outline || (String(l.color).toUpperCase() === "#111111" ? "#fff" : "#000"), outlineWidth: l.outlineWidth ?? 4, shadow: l.shadow, shadowColor: l.shadowColor, glow: l.glow }, px, k), paintOrder: "stroke fill",
            background: l.box ? rgba(l.boxColor || "#000000", l.boxOpacity ?? 0.62) : undefined, padding: l.box ? `${px * 0.12 * (l.bgPad ?? 1)}px ${px * 0.3 * (l.bgPad ?? 1)}px` : undefined, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
          };
          if (editing === l.id && onLayerText)
            return (
              <span style={l.bubble ? { position: "relative", display: "inline-block", isolation: "isolate" } : undefined}>
                {l.bubble && <BubbleBack id={l.bubble} em={px} />}
                <InlineEdit text={String(l.text).trim()} style={look} onDone={(t) => { setEditing(""); if (t !== null && t.trim() && t.trim() !== String(l.text).trim()) onLayerText(l.id, t.trim()); }} />
              </span>
            );
          // 예능 자막 모양 — 이중 테두리·그라데이션 (메인텍스트와 같은 방식, 굽기 render.js fancySub 와 같은 모양, 2026-10-20)
          const o2 = !l.box && Number(l.outline2Width) > 0 ? Number(l.outline2Width) : 0;
          const grad = !l.box && l.gradTo ? l.gradTo : "";
          const fancy = Boolean(o2 || grad);
          const ow0 = Number(l.outlineWidth ?? 4);
          const lc = subLookCss({ bg: l.box, outline: l.outline || (String(l.color).toUpperCase() === "#111111" ? "#fff" : "#000"), outlineWidth: ow0, shadow: l.shadow, shadowColor: l.shadowColor, glow: l.glow }, px, k);
          const oc = withAlpha(l.outline || (String(l.color).toUpperCase() === "#111111" ? "#FFFFFF" : "#000000"), l.outlineAlpha ?? 0);
          const unders: React.CSSProperties[] = !fancy ? [] : [
            ...(o2 ? [{ color: "transparent", WebkitTextStroke: `${Math.max(1, (ow0 + o2) * k * 2)}px ${l.outline2 || "#FFFFFF"}`, textShadow: lc.textShadow } as React.CSSProperties] : []),
            { color: "transparent", WebkitTextStroke: ow0 > 0 ? `${Math.max(1, ow0 * k * 2)}px ${oc}` : undefined, textShadow: o2 ? undefined : lc.textShadow },
          ];
          const mainCss: React.CSSProperties = fancy ? { textShadow: undefined, WebkitTextStroke: undefined, isolation: "isolate", ...(grad ? { color: "transparent", backgroundImage: gradCss({ color: l.color || "#FFFFFF", gradTo: grad, gradType: l.gradType, gradAngle: l.gradAngle, gradA: l.gradA, gradB: l.gradB } as Parameters<typeof gradCss>[0]), WebkitBackgroundClip: "text", backgroundClip: "text" } : {}) } : {};
          const txt = String(l.text).trim();
          return (
            <span style={{ display: "inline-block", ...lookOf(l) }}>
              <span data-layer={l.id} data-rot="" onPointerDown={(e) => startDrag(l, "move", e)} onDoubleClick={() => onLayerText && setEditing(l.id)}
                title={onLayerText ? "끌어서 옮기기 · 두 번 누르면 글 고치기" : undefined} style={{ ...look, ...dragStyle(l), ...mainCss, ...(l.bubble ? { isolation: "isolate" } : {}) }}>
                {l.bubble && <BubbleBack id={l.bubble} em={px} />}
                {unders.map((u, i) => <span key={i} aria-hidden style={{ ...look, ...u, position: "absolute", left: 0, top: 0, zIndex: -1, pointerEvents: "none", backgroundImage: undefined }}>{txt}</span>)}
                {txt}{frame(l)}
              </span>
            </span>
          );
        })()}
      </div>
    );
  };
  return (
    <div ref={boxRef} data-preview="" style={{ position: "relative", width: boxW, height: boxH, background: "#000", overflow: "hidden", borderRadius: 4, isolation: "isolate" }}
      // 빈 곳(메인 화면 위 포함)을 누르면 — 고른 것 풀기 · 메인 화면 다시 잠금. 두 번 누르면 메인 화면 잠금 풀기 (2026-10-21 사장님)
      // 2026-12-23 사장님: 메인 화면은 한 번 누르면 바로 크기·위치 조절 (두 번 누르기 없이). 화면 밖 검은 곳을 누르면 다시 잠금
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest?.("[data-layer]")) return;
        setPick("");
        const b = boxRef.current?.getBoundingClientRect();
        const px = b ? e.clientX - b.left : -1;
        const py = b ? e.clientY - b.top : -1;
        const onVis = Boolean(clip && visual && !visual.missing && px >= vRect.left && px <= vRect.left + vRect.width && py >= vRect.top && py <= vRect.top + vRect.height);
        const vlocked = false; // 잠근 메인 화면도 누르면 골라진다 (2026-12-24)
        if (onVis && !vlocked && clip && onVisualOpen && (e.ctrlKey || e.metaKey || e.shiftKey)) { setPick("visual"); onVisualOpen(clip.id, true); return; } // Ctrl = 함께 고르기 // 잠근 메인 화면은 미리보기에서 안 잡힌다 (클립 목록에서 고르면 된다)
        if (onVis && !vlocked) setPick("visual"); // 누르자마자 테두리·손잡이가 보이게
        if (onVis && !vlocked && onVisualOpen && clip && visualOpen !== clip.id) onVisualOpen(clip.id);
        else if (!onVis) onVisualLock?.(); // 화면 밖 검은 곳
      }}
      onDoubleClick={(e) => { if (clip && visual && !(e.target as HTMLElement).closest?.("[data-layer]")) onVisualOpen?.(clip.id); }}
      onContextMenu={(e) => { if (!onPreviewMenu || !clip) return; e.preventDefault(); const t = (e.target as HTMLElement).closest?.<HTMLElement>("[data-layer]")?.dataset.layer || ""; onPreviewMenu({ x: e.clientX, y: e.clientY, target: t, clipId: clip.id }); }}>
      {/* 화면보다 크게 키운 사진·영상이 웹 기본 규칙(max-width:100%)에 가로만 눌려 찌그러지던 것 (2026-12-17 사장님: "비율조정을 하면 찌그러지게") */}
      <style>{"[data-preview] img,[data-preview] video{max-width:none!important;max-height:none!important}.gsfx-off [data-preview] img,.gsfx-off [data-preview] video{filter:none!important}.gsfx-off [data-preview] .gsfx-cv{display:none!important}.gsfx-off [data-preview] video[crossorigin],.gsfx-off [data-preview] img[crossorigin]{opacity:1!important}"}</style>
      {busyNote && (
        // 가운데 크게 — 하얀 점 세 개 + 글 (2026-12-24 사장님 "너무 작아 · 하얀색 점점점 크게 · 가운데에")
        <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", zIndex: 50, pointerEvents: "none", padding: "22px 34px", borderRadius: 18, background: "rgba(10,10,12,0.72)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, whiteSpace: "nowrap" }}>
          <style>{"@keyframes gsvDot{0%,80%,100%{opacity:.25;transform:scale(.8)}40%{opacity:1;transform:scale(1)}}"}</style>
          <span style={{ display: "inline-flex", gap: 12 }}>{[0, 1, 2].map((i) => <span key={i} style={{ width: 16, height: 16, borderRadius: 8, background: "#fff", animation: `gsvDot 1s ${i * 0.16}s infinite` }} />)}</span>
          <span style={{ fontSize: 17, fontWeight: 700 }}>{busyNote}</span>
        </div>
      )}
      {/* 지금 클립 화면 — 화면전환 중이면 효과대로 움직인다 */}
      {/* 누름은 받지 않는다 — 메인 화면 뒤 사진도 눌러 고르게. 메인 화면 고르기는 바깥 판이 자리로 계산 (2026-12-24) */}
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", zIndex: mainZ, pointerEvents: "none", mixBlendMode: clip?.fx?.blend && overZ.some((l) => l.under && l.type === "image" && !l.news) ? clip.fx.blend : undefined, ...(trLook ? (tr!.live === "from" ? trLook.from : trLook.to) : {}) }}>
        {visual?.kind === "image" ? (
          // 사진 움직임 — 채운 화면 통째로 (굽기 render.js zoompan 과 같은 계산)
          <div style={{ position: "absolute", inset: 0, transform: motionCss(clip ? motionOf(project, clip) : null, item ? (t - item.start) / Math.max(0.01, item.dur) : 0), transformOrigin: "50% 50%" }}>
            {fill === "blur" && !vbox && <img src={vUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: blurF, transform: blurT, ...blankHide }} />}
            <img key={mainCors ? "c" : "n"} ref={imgRef} src={vUrl} crossOrigin={mainCors ? "anonymous" : undefined} alt="" style={mainPx ? { ...mediaStyle, opacity: 0 } : mediaStyle} onLoad={releaseHold} />
            {mainFx}
          </div>
        ) : visual && fill === "blur" && !vbox && (
          <video ref={bgRef} src={vUrl} muted playsInline preload="auto" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: blurF, transform: blurT, ...blankHide }} />
        )}
        {[0, 1].map((k) => {
          const on = front.current === k && visual?.kind === "video";
          return (
            <video key={`${k}${mainCors ? "c" : ""}`} ref={k ? vB : vA} src={slots.current[k] || undefined} crossOrigin={mainCors ? "anonymous" : undefined} playsInline preload="auto" muted={!on || undefined}
              style={{ ...mediaStyle, display: slots.current[k] ? "block" : "none", opacity: on && !mainPx ? (mediaStyle.opacity ?? 1) : 0, pointerEvents: on ? undefined : "none" }}
              onLoadedData={(e) => { if (on) sync(tRef.current, true); else { const s0 = nextStart.current; try { e.currentTarget.currentTime = s0; } catch {} } }}
              onSeeked={() => on && hold && releaseHold()} onPlaying={() => on && hold && releaseHold()} />
          );
        })}
        {visual?.kind === "video" && mainFx}
        {/* 모양 테두리·그림자 (2026-12-23) */}
        {vbox && clip && visual && !blankHide.visibility && hasShapeDeco(clip) && (
          <div style={{ position: "absolute", left: vRect.left, top: vRect.top, width: vRect.width, height: vRect.height, pointerEvents: "none" }}>
            <ShapeDeco o={clip} w={vRect.width} h={vRect.height} W={boxW} H={boxH} />
          </div>
        )}
        {/* 앞 장면 붙잡기 — 새 화면 파일이 뜰 때까지 (검은 화면 대신) */}
        <canvas ref={holdRef} style={{ ...(hold || {}), display: hold ? "block" : "none", pointerEvents: "none" }} />
      </div>
      {!playing && <FxEdit place={fxPlace} />}
      {/* 다음 클립 화면·목소리 미리 열기 — 경계에서 바로 뜨게 (보이지 않음) */}
      {(() => {
        const i = item ? flat.items.indexOf(item) : -1;
        const nx = i >= 0 ? flat.items[i + 1] : undefined;
        if (!nx) return null;
        const nv = visualOf(nx.clip);
        return (
          <div style={{ display: "none" }} aria-hidden>
            {nv && nv.id !== visual?.id && (nv.kind === "video" ? <video src={nv.url} preload="auto" muted /> : <img src={nv.url} alt="" />)}
          </div>
        );
      })()}
      {/* 화면전환 상대 — 뒤 클립 첫 장면 / 앞 클립 마지막 장면 (멈춘 채) */}
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", zIndex: trLook ? (mainZ === 2 ? 1 : 2) : undefined, pointerEvents: "none", display: trLook && otherVis ? "block" : "none", background: "#000", ...(trLook ? (tr!.live === "from" ? trLook.to : trLook.from) : {}) }}>
        {otherVis?.kind === "image" && (
          <div style={{ position: "absolute", inset: 0, transform: motionCss(other ? motionOf(project, other.clip) : null, tr?.live === "from" ? 0 : 1), transformOrigin: "50% 50%" }}>
            <><img ref={fxOther} src={otherVis.url} crossOrigin={otherPx ? "anonymous" : undefined} alt="" style={otherPx ? { ...otherMedia, opacity: 0 } : otherMedia} />{otherPx && <FxView key={other!.clip.id} get={() => fxOther.current} fx={clipFxAt(other!.clip, other!.dur)!} adj={other!.clip.adj} tau={otherTau} w={boxW} srcAlpha style={{ ...otherMedia, filter: undefined }} />}</>
          </div>
        )}
        <video key={otherPx ? "c" : "n"} ref={otherRef} src={otherVis?.kind === "video" ? otherVis.url : undefined} crossOrigin={otherPx ? "anonymous" : undefined} muted playsInline preload="auto" style={{ ...otherMedia, display: otherVis?.kind === "video" ? "block" : "none", ...(otherPx ? { opacity: 0 } : {}) }} />
        {otherPx && otherVis?.kind === "video" && <FxView key={other!.clip.id} get={() => otherRef.current} fx={clipFxAt(other!.clip, other!.dur)!} adj={other!.clip.adj} tau={otherTau} w={boxW} style={{ ...otherMedia, filter: undefined }} />}
      </div>
      {(trLook?.veils || (trLook?.veil ? [trLook.veil] : [])).map((v, i) => <div key={i} style={{ position: "absolute", inset: 0, zIndex: 3, pointerEvents: "none", ...v }} />)}
      <TransFx fid={trFid} fx={trLook?.fx} />
      {visual?.missing && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: C.sub, fontSize: 14 }}>원본 파일을 찾지 못했어요</div>}
      {/* 색 보정·필터 — 화면에 쓰는 SVG 색 행렬 (굽기와 같은 값) */}
      <svg width="0" height="0" aria-hidden style={{ position: "absolute" }}>
        <defs>
          {[clip, other?.clip].map((c) => {
            const M = c ? adjMatrix(c.adj) : null;
            return c && M ? (
              <filter key={c.id} id={`gsadj-${c.id}`} colorInterpolationFilters="sRGB">
                <feColorMatrix type="matrix" values={adjSvgValues(M)} />
              </filter>
            ) : null;
          })}
        </defs>
      </svg>
      {/* 클립 화면 고르기 — 누르면 테두리, 끌면 옮기기, 모서리로 크기 */}
      {visual && !visual.missing && onVisualMove && clip && !xf && (!onVisualOpen || visualOpen === clip.id) && (
        <div data-layer="__visual" data-rot="" onPointerDown={(e) => startBox("visual", "move", e)} title="끌어서 화면 옮기기 · 모서리로 크기"
          style={{ position: "absolute", ...vRect, cursor: "move", touchAction: "none", userSelect: "none" }} />
      )}
      {/* 테두리·손잡이만 맨 위에 — 누르는 판은 글자·스티커 아래에 두어, 화면을 고른 채로도 위의 것이 바로 골라진다 (2026-12-25 사장님) */}
      {visual && !visual.missing && onVisualMove && clip && !xf && (!onVisualOpen || visualOpen === clip.id) && pick === "visual" && (
        <div data-layer="__visual" data-rot="" style={{ position: "absolute", ...vRect, zIndex: 29, pointerEvents: "none" }}>
          {boxFrame("visual")}
          {onVisualXf && rotHandle((e) => startRotate(e, 0, (pt, first) => onVisualXf(clip.id, { r: pt.rot }, first, local), false))}
        </div>
      )}
      {/* 키프레임·돌린 화면 — 그 시각 자리에 (옮기기·크기·돌리기를 고치면 그 시각 점이 바뀌어요) */}
      {visual && !visual.missing && onVisualXf && clip && xf && (!onVisualOpen || visualOpen === clip.id) && (() => {
        const w = xf.br.w * boxW * xf.k.s, h = xf.br.h * boxH * xf.k.s;
        const at: React.CSSProperties = { position: "absolute", left: xf.k.x * boxW - w / 2, top: xf.k.y * boxH - h / 2, width: w, height: h, transform: `rotate(${xf.k.r}deg)` };
        return (<>
          <div data-layer="__visual" data-rot="" onPointerDown={(e) => startXf("move", e)} title="끌어서 화면 옮기기 · 모서리로 크기 · 파란 손잡이로 돌리기"
            style={{ ...at, cursor: "move", touchAction: "none", userSelect: "none" }} />
            {pick === "visual" && (
              <div data-layer="__visual" data-rot="" style={{ ...at, zIndex: 29, pointerEvents: "none" }}>
                <span style={{ position: "absolute", inset: -3, border: `1px solid ${SEL_LINE}`, pointerEvents: "none" }} />
                {rotHandle((e) => startRotate(e, xf.k.r, (pt, first) => onVisualXf(clip.id, { r: pt.rot }, first, local), false))}
                {(["nw", "ne", "sw", "se"] as Corner[]).map((c) => (
                  <span key={c} onPointerDown={(e) => startXf(c, e)} title="끌어서 크기 바꾸기"
                    style={{ position: "absolute", [c[0] === "n" ? "top" : "bottom"]: -7, [c[1] === "w" ? "left" : "right"]: -7, width: 8, height: 8, background: "#fff", border: `1px solid ${SEL_LINE}`, cursor: c === "nw" || c === "se" ? "nwse-resize" : "nesw-resize", touchAction: "none", pointerEvents: "auto" }} />
                ))}
              </div>
            )}
        </>);
      })()}
      {(() => {
        // 메인 영상 뒤로 보낸 사진 (2026-12-24 사장님: 클립 목록에서 화면 줄 위로 끌기) — 검은 바탕 위·메인 화면 아래 (z -1, 굽기와 같은 순서)
        const layerEl0 = (l0: (typeof overZ)[number]) => {
        const l = resolved(l0);
        if (l.type === "text") return textEl(l);
        const a = project.assets[l.asset!];
        const op = Math.max(0.05, Math.min(1, l.opacity ?? 1));
        // 채우기 — 화면 전체에 (잘라서 / 비율 유지하며). 끌어 옮기기·크기 손잡이는 없다
        if (l.fit === "cover" || l.fit === "contain") {
          // 채우기 그림 — 실제로 보이는 자리 (비율 유지 = 그림 둘레, 잘라서 채우기 = 화면 둘레)
          let fr = { left: 0, top: 0, width: boxW, height: boxH };
          if (l.fit === "contain" && a?.width && a?.height) {
            const k = Math.min(boxW / a.width, boxH / a.height);
            const w = a.width * k, h = a.height * k;
            fr = { left: (boxW - w) / 2, top: (boxH - h) / 2, width: w, height: h };
          }
          // 끌면 그 모습 그대로 [직접 크기]로 바뀌며 옮기기·크기 (2026-10-21 사장님: 채우기면 이동·크기가 안 됨) — 누르기만 하면 채우기 그대로
          const grab = (mode: "move" | Corner, e: React.PointerEvent) => {
            if (!onLayerMove) return;
            const box = boxRef.current?.getBoundingClientRect();
            if (!box) return;
            const sx = box.width / boxW, sy = box.height / boxH;
            const rect = { left: box.left + fr.left * sx, top: box.top + fr.top * sy, width: fr.width * sx, height: fr.height * sy, right: box.left + (fr.left + fr.width) * sx, bottom: box.top + (fr.top + fr.height) * sy };
            const pre: Partial<Layer> = { fit: undefined, x: +((fr.left + fr.width / 2) / boxW).toFixed(4), y: +((fr.top + fr.height / 2) / boxH).toFixed(4), w: +Math.min(1, fr.width / boxW).toFixed(3) };
            startDrag({ ...l, ...pre }, mode, e, { rect, pre });
          };
          const sel = (l.id === selLayer || newsSel(l)) && onLayerMove;
          return (
            <div key={l.id} data-layer={l.id} onPointerDown={(e) => grab("move", e)} title="끌어서 옮기기 · 모서리로 크기 (끌면 [직접 크기]로 바뀌어요)"
              style={{ position: "absolute", zIndex: 4, inset: 0, mixBlendMode: l.fx?.blend, ...dragStyle(l) }}>
              <div style={{ width: "100%", height: "100%", ...lookOf(l) }}>
                {media(l, a, { width: "100%", height: "100%", display: "block", objectFit: l.fit, opacity: op, transform: flipOf(l), pointerEvents: "none" })}
              </div>
              {sel && (
                <span style={{ position: "absolute", left: fr.left, top: fr.top, width: fr.width, height: fr.height, boxSizing: "border-box", border: `2px solid ${SEL_LINE}`, boxShadow: "0 0 0 1px rgba(0,0,0,0.35)", pointerEvents: "none" }}>
                  {(["nw", "ne", "sw", "se"] as Corner[]).map((c) => (
                    <span key={c} onPointerDown={(e) => grab(c, e)} title="끌어서 크기 바꾸기 (끌면 [직접 크기]로 바뀌어요)"
                      style={{ position: "absolute", [c[0] === "n" ? "top" : "bottom"]: 1, [c[1] === "w" ? "left" : "right"]: 1, width: 10, height: 10, background: "#fff", border: `1px solid ${SEL_LINE}`, cursor: c === "nw" || c === "se" ? "nwse-resize" : "nesw-resize", touchAction: "none", pointerEvents: "auto" }} />
                  ))}
                </span>
              )}
            </div>
          );
        }
        // 화면 밖으로 나가지 않게 (키프레임이 있으면 화면 밖으로도) — 굽기 render.js·AnimBake 와 같은 계산 (timeline.imgRect)
        const { left, top, width: pw, height: ph } = imgRect(l, a, boxW, boxH);
        // 고른 레이어의 손잡이는 맨 위 칸에 — 위 레이어(모니터 등)에 덮여 크기를 못 바꾸던 것 (2026-12-24 사장님 "사이즈조절이 안됨")
        const topFr = frame(l);
        const body = (
          <div key={l.id} data-layer={l.id} data-rot="" onPointerDown={(e) => startDrag(l, "move", e)} title="끌어서 옮기기"
            style={{ position: "absolute", zIndex: 4, left, top, width: pw, height: ph, mixBlendMode: l.fx?.blend, ...dragStyle(l), ...(cropBox(l) ? { pointerEvents: "none" } : {}), transform: l.rot ? `rotate(${l.rot}deg)` : undefined }}>
            {/* 잘라 쓴 레이어 — 보이는 칸만 누를 수 있게 (잘려 나간 빈 곳은 아래 레이어가 눌린다) */}
            {cropBox(l) && <span style={{ position: "absolute", zIndex: 1, ...cropInset(l), ...dragStyle(l) }} />}
            <div style={{ width: "100%", height: "100%", ...lookOf(l) }}>
              {l.stk && isStickerMotion(l.stk) ? (() => {
                // 모션 스티커 — 나타난 뒤 지난 시간으로 순간마다 (굽기 AnimBake 와 같은 그림)
                const sp = clip ? layerSpan(project, l, flat.items, clip.id, project.settings, order) : null;
                return <div style={{ width: "100%", height: "100%", clipPath: cropLayer(l) }}><StkMotion spec={l.stk as Sticker} t={Math.max(0, local - (sp?.a ?? 0))} opacity={op} flip={flipOf(l)} /></div>;
              })() : l.stk && isMotionStyle(l.stk.style) ? (() => {
                // 움직이는 템플릿 — 나타난 뒤 지난 시간으로 칸마다 그린다 (굽기 AnimBake 와 같은 그림)
                const sp = clip ? layerSpan(project, l, flat.items, clip.id, project.settings, order) : null;
                return <div style={{ width: "100%", height: "100%", clipPath: cropLayer(l) }}><TplMotion style={l.stk!.style} text={l.stk!.text} color={l.stk!.color} t={Math.max(0, local - (sp?.a ?? 0))} opacity={op} flip={flipOf(l)} /></div>;
              })() : media(l, a, { width: "100%", height: "100%", display: "block", objectFit: "fill", opacity: op, transform: flipOf(l), pointerEvents: "none", clipPath: (!l.stk && shapeClip(l, pw, ph)) || cropLayer(l) })}
              {!l.stk && hasShapeDeco(l) && <ShapeDeco o={l} w={pw} h={ph} W={boxW} H={boxH} />}
            </div>
          </div>
        );
        // 손잡이는 맨 위 칸에 따로 — 뒤로 보낸 레이어도 메인 화면에 깔리지 않게 (2026-12-24 사장님 "레이어 조절이 안됨")
        if (topFr) topFrames.push(
          <div key={"fr" + l.id} data-layer={l.id} onPointerDown={canGrab(l) ? (e) => startDrag(l, "move", e) : undefined} title="끌어서 옮기기" style={{ position: "absolute", zIndex: 30, left, top, width: pw, height: ph, pointerEvents: canGrab(l) ? "auto" : "none", cursor: canGrab(l) ? "move" : undefined, touchAction: "none", transform: l.rot ? `rotate(${l.rot}deg)` : undefined }}>{l.rot ? topFr : frame(l, { t: Math.max(0, -top), l: Math.max(0, -left), r: Math.max(0, left + pw - boxW), b: Math.max(0, top + ph - boxH) })}</div>);
        return body;
        };
        // 녹화 레이어 — 녹화에서 안 보였던 때는 숨긴다 (영상은 그대로 두어 다시 보일 때 검게 깜빡이지 않게)
        const used = new Set<string>();
        const layerEl = (l0: (typeof overZ)[number]) => {
          let el = layerEl0(l0);
          // 같은 영상 조각끼리는 한 요소로 이어서 튼다 — 조각마다 새로 열면 깜빡인다
          if (isMate(project, l0) && !used.has(l0.asset!) && React.isValidElement<{ style?: React.CSSProperties }>(el)) {
            used.add(l0.asset!);
            const warm = warmAt.has(l0.id);
            el = React.cloneElement(el, { key: `mate:${l0.asset}`, ...(warm ? { style: { ...(el.props.style || {}), opacity: 0, pointerEvents: "none" } } : {}) });
            if (warm) return el;
          }
          const sh = l0.sync?.show;
          if (!sh?.length || !clip?.src || clip.src.asset !== l0.sync!.a || !React.isValidElement(el)) return el;
          const kids = el.type === React.Fragment ? React.Children.toArray((el as React.ReactElement<{ children?: React.ReactNode }>).props.children) : null;
          const lt = sourceTimeAt(clip, local) + (Number(l0.sync!.o) || 0);
          if (sh.some(([a0, b0]) => lt >= a0 - 0.001 && lt < b0)) return el;
          // 손잡이를 따로 둔 묶음이면 레이어만 숨기고 손잡이도 뺀다
          const e2 = (kids && React.isValidElement(kids[0]) ? kids[0] : el) as React.ReactElement<{ style?: React.CSSProperties }>;
          return React.cloneElement(e2, { style: { ...(e2.props.style || {}), visibility: "hidden", pointerEvents: "none" } });
        };
        const und = overZ.filter((l) => l.under && l.type === "image" && !l.news); // 메인 자막은 늘 맨 위
        return (<>
          {und.length > 0 && <div style={{ position: "absolute", inset: 0, zIndex: -1 }}>{und.map(layerEl)}</div>}
          {overZ.filter((l) => !und.includes(l)).map(layerEl)}
        </>);
      })()}
      {topFrames}
      {fxDefs.length > 0 && <svg width="0" height="0" aria-hidden style={{ position: "absolute" }}><defs>{fxDefs.map((d) => <filter key={d.id} id={d.id} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB" dangerouslySetInnerHTML={{ __html: d.html }} />)}</defs></svg>}
      {(line || (clip && editing === `sub:${clip.id}`)) && (() => {
        const look: React.CSSProperties = {
          // 직접 쓴 자막에 엔터를 넣었으면 그 줄 그대로 (글자 수로 다시 나누지 않음 — 굽기와 같게)
          // 줄은 편집기가 나눈 그대로 — 미리보기가 따로 접지 않는다 (굽기와 같게, 2026-10-19)
          display: "inline", whiteSpace: "pre", fontFamily: fontCss(st.font), fontWeight: fontWeight(st.font, st.bold !== false),
          fontSize: fontPx, lineHeight: effLeading(st), letterSpacing: `${effSpacing(st) * fontPx}px`, color: withAlpha(st.color || "#FFFFFF", st.textAlpha ?? 0), ...subLookCss(st, fontPx, k), ...patternCss(st),
          paintOrder: "stroke fill", background: st.bg ? rgba(st.bgColor || "#000000", st.bgOpacity ?? 0.62) : undefined, padding: st.bg ? `${fontPx * 0.12 * (st.bgPad ?? 1)}px ${fontPx * 0.3 * (st.bgPad ?? 1)}px` : undefined, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
        };
        // 예능 자막 — 이중 테두리·그라데이션 (굽기 render.js fancySub 와 같은 모양)
        const o2 = !st.bg && Number(st.outline2Width) > 0 ? Number(st.outline2Width) : 0;
        const grad = !st.bg && st.gradTo ? st.gradTo : "";
        const fancy = Boolean(o2 || grad);
        const ow0 = Number(st.outlineWidth ?? 3);
        const lc = subLookCss(st, fontPx, k);
        // 아래 층들: [바깥 테두리(안쪽+바깥 두께) + 그림자·빛] → [안쪽 테두리] · 맨 위: 글자만 (테두리 없음 — 자막 엔진처럼 테두리는 글자 바깥으로만)
        const oc = withAlpha(st.outline || "#000000", st.outlineAlpha ?? 0);
        const unders: React.CSSProperties[] = !fancy ? [] : [
          ...(o2 ? [{ color: "transparent", WebkitTextStroke: `${Math.max(1, (ow0 + o2) * k * 2)}px ${st.outline2 || "#FFFFFF"}`, textShadow: lc.textShadow } as React.CSSProperties] : []),
          { color: "transparent", WebkitTextStroke: ow0 > 0 ? `${Math.max(1, ow0 * k * 2)}px ${oc}` : undefined, textShadow: o2 ? undefined : lc.textShadow },
        ];
        const mainCss: React.CSSProperties = fancy ? { textShadow: undefined, WebkitTextStroke: undefined, ...(grad ? { color: "transparent", backgroundImage: gradCss({ ...st, gradTo: grad }), WebkitBackgroundClip: "text", backgroundClip: "text" } : {}) } : {};
        const full = clip ? (typeof clip.subText === "string" ? clip.subText : clipText(clip)) : "";
        // 줄 너비·옮긴 자리 (굽기와 같은 계산)
        const subW = boxW * 0.88 * Math.max(0.3, Math.min(1, st.wrap ?? 1));
        const free = typeof st.x === "number" && typeof st.y === "number";
        const at: React.CSSProperties = free
          ? { left: (st.x as number) * boxW, top: (st.y as number) * boxH, transform: `translate(-50%, -50%)${st.rot ? ` rotate(${st.rot}deg)` : ""}` }
          : (() => {
              // 칸은 글자에 맞게 (2026-12-24 사장님 "글씨에 맞게 칸이 나와야지") — 가운데·왼쪽·오른쪽 맞춤은 그대로
              const ty = posStyle.transform ? ` ${posStyle.transform}` : "";
              const al = st.align || "center";
              if (al === "left") return { ...posStyle, left: (boxW - subW) / 2 };
              if (al === "right") return { ...posStyle, left: (boxW + subW) / 2, transform: `translateX(-100%)${ty}` };
              return { ...posStyle, left: boxW / 2, transform: `translateX(-50%)${ty}` };
            })();
        return (
          <div data-layer="__sub" data-rot="" onPointerDown={onSubMove && !project.settings.subLock && !(clip && editing === `sub:${clip.id}`) ? (e) => startBox("sub", "move", e) : undefined}
            // 글자 크기·줄 간격을 바깥 칸에도 — 안 그러면 바깥 기본 줄 높이(작은 글자 1.5배)가 줄 간격을 막아 좁혀도 안 좁아진다 (2026-10-19)
            style={{ position: "absolute", zIndex: 4, width: "max-content", maxWidth: subW, textAlign: st.align || "center", fontSize: fontPx, lineHeight: effLeading(st), ...at, opacity: subK ? Math.max(0, Math.min(1, subK.o)) : undefined, pointerEvents: onSubMove && !project.settings.subLock ? "auto" : "none", cursor: onSubMove && !project.settings.subLock ? "move" : undefined, touchAction: "none" }}>
            {boxFrame("sub")}
            {pick !== "sub" && selMore?.includes("__sub") && <span style={{ position: "absolute", inset: -4, border: `2px solid ${PICK_LINE}`, borderRadius: 3, pointerEvents: "none" }} />}
            {clip && editing === `sub:${clip.id}` && onSubText ? (
              <InlineEdit text={full} style={look} onDone={(t) => { setEditing(""); const tidy = (x: string) => x.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n"); if (t !== null && tidy(t) !== tidy(full)) onSubText(clip.id, t); }} />
            ) : ((() => { const subMove = (() => {
                // 메인텍스트 애니메이션 — 지금 보이는 자막 조각(line.s~line.e)마다 나타나고 사라진다
                const sa0 = clip && line ? subAnimOf(project, clip, lineI) : null;
                const wf0 = clip && line ? subWordOf(project, clip, lineI) : null;
                // 한 줄씩 + [인] — 인 효과는 줄마다 (아래), 덩어리에는 아웃·반복만
                const sa = sa0 && wf0?.show === "line" && sa0.in ? { ...sa0, in: undefined } : sa0;
                const lk = sa && line ? animCss(animAt(playing ? sa : { ...sa, in: undefined, out: undefined }, local, line.s, line.e), boxW, boxH) : undefined;
                return lk;
              })();
            const body = (under: React.CSSProperties | null) => (
              <span style={subMove ? { display: "inline-block", ...subMove } : undefined}>
              <span onDoubleClick={under ? undefined : () => clip && onSubText && setEditing(`sub:${clip.id}`)} title={onSubText && !under ? "두 번 누르면 자막 고치기 — 엔터: 줄바꿈, Ctrl+엔터·바깥 누르기: 저장 (목소리는 그대로)" : undefined}
                style={{ ...look, ...(under || mainCss), pointerEvents: onSubText && !under ? "auto" : "none", cursor: onSubText ? "text" : undefined }}>{(() => {
                  // 단어별 효과 (쇼츠식) — 말하는 때에 맞춰 한 단어씩 · 지금 단어 강조 (굽기 render.js 와 같은 계산)
                  const wfx = clip && line ? subWordOf(project, clip, lineI) : null;
                  if (!wfx || !clip || !line) return line?.text;
                  const ws = lineWords(clip, lines, project.settings, wfx)[lines.indexOf(line)] || [];
                  const sa0 = subAnimOf(project, clip, lineI);
                  const lineIn = wfx.show === "line" && sa0?.in ? { in: sa0.in, dur: sa0.dur } : null;
                  let wi = 0;
                  // 줄마다 (한 줄씩 + [인] 이면 그 줄이 나오는 때에 따로 들어온다)
                  return line.text.split("\n").map((ln, li) => {
                    const first = ws[wi];
                    const words = ln.split(/(\s+)/).map((part, j) => {
                      if (!part.trim()) return part;
                      const w = ws[wi++];
                      if (!w) return part;
                      const stt = wordState(wfx, w, local);
                      const col = stt.cur && wfx.hl !== "big", big = stt.cur && wfx.hl !== "color";
                      // 멈춰 있을 때는 모두 보이게 (지금 단어 강조만)
                      return <span key={j} style={{ opacity: playing ? stt.a : 1, color: col ? wfx.color : undefined, fontSize: big ? "1.18em" : undefined }}>{part}</span>;
                    });
                    const lk2 = lineIn && playing && first ? animCss(animAt(lineIn as Parameters<typeof animAt>[0], local, first.ls ?? first.s, 1e6), boxW, boxH) : undefined;
                    return (
                      <React.Fragment key={li}>
                        {li > 0 && "\n"}
                        {lk2 ? <span style={{ display: "inline-block", ...lk2 }}>{words}</span> : words}
                      </React.Fragment>
                    );
                  });
                })()}</span>
              </span>
            );
            // 예능 자막이면 아래 한 벌(바깥 테두리·그림자·빛) 위에 글자 한 벌을 겹친다
            const res0 = fancy ? (
              <>
                {unders.map((u, i) => <div key={i} aria-hidden style={{ position: "absolute", left: 0, top: 0, width: "100%", pointerEvents: "none" }}>{body(u)}</div>)}
                <span style={{ position: "relative" }}>{body(null)}</span>
              </>
            ) : body(null);
            // 말풍선 — 글자 뒤에 같은 움직임으로 (2026-12-25)
            const res = st.bubble ? (
              <span style={{ display: "inline-block", position: "relative", isolation: "isolate" }}>
                <span style={{ position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", ...subMove }}><BubbleBack id={st.bubble} em={fontPx} /></span>
                {res0}
              </span>
            ) : res0;
            // 머리 딱지 (NEWS 등) — 자막 상자 위 왼쪽에 붙어 같이 움직인다 (굽기 render.js 와 같은 모양, 2026-10-22)
            return st.tag ? (
              <span style={{ display: "inline-block", position: "relative", maxWidth: "100%" }}>
                <span style={{ position: "absolute", left: 0, bottom: "100%", marginBottom: fontPx * Math.max(0, (st.bg ? 0.12 * (st.bgPad ?? 1) : 0) - (effLeading(st) - 1.2) / 2) /* 자막 바탕(흰 띠) 위에 딱 붙게 — 바탕 위 여백에서 줄 간격 여유를 뺀다 (2026-10-31 사장님: 틈이 있었다) */, background: st.tagColor || "#1D4ED8", color: "#FFFFFF", fontWeight: 900, fontSize: fontPx * 0.55, lineHeight: 1.45, padding: `0 ${fontPx * 0.3}px`, fontFamily: "Pretendard, 'Malgun Gothic', sans-serif", whiteSpace: "nowrap", pointerEvents: "none" }}>{st.tag}</span>
                {res}
              </span>
            ) : res;
            })())}
          </div>
        );
      })()}
      <audio ref={voiceRef} preload="auto" />
      {musics.map(({ l }) => <audio key={l.id} ref={(el) => { musicEls.current[l.id] = el; }} src={l.url} preload="auto" crossOrigin="anonymous" />)}
      {playing ? null : null}
    </div>
  );
});

export default Player;
