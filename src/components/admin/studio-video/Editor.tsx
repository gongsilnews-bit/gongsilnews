"use client";

// 편집 화면 — 브루와 같은 짜임: 맨 위 탭 + 리본, 왼쪽 미리보기, 가운데 클립 목록, 오른쪽 자료·설정 칸
// 진짜 편집이 되면서 어르신도 쉽게: 모든 기능을 눈에 보이는 단추로, 되돌리기, 자동 저장
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SubFormatBar } from "./SubFormatBar";
import type { Asset, Clip, Keyframe, KfProp, Layer, LibItem, MotionOpts, Project, Ratio, Roll, Scene, StockItem, VolKf, Word } from "./types";
import MotionDialog from "./MotionDialog";
import { CodeTable, CodeTip } from "./CodeTable";
import MotionAutoDialog, { type AutoRun } from "./MotionAutoDialog";
import { STYLE_PACKS, outroOfIntro, packOfIntro } from "./stylePacks";
import { SUB_PRESETS, loadMyPresets, saveMyPresets } from "./SubPresets";
import { MUSIC_PICKABLE as MUSIC_LIBRARY } from "@/lib/reels/music-catalog";
import CamTplPanel from "./CamTplPanel";
import PeekPlayer, { type Peek, type PeekPart } from "./PeekPlayer";
import NewsPick, { NEWS_LIST, NewsBasic } from "./NewsPick";
import { flushSync } from "react-dom";
import { subBack } from "./subBack";
import { bindMates, layMates } from "./mates";
import { alternate, camAt, camsOf, camUntil, setCam } from "./cams";
import SubList, { type SubRow } from "./SubList";
import { STUDIO } from "@/studio/edition";
import { syncNewsAnim, buildNews, capLines, newsFor, newsLineKey, newsLookOf, newsOn, newsRatioOk, newsPxPer100, newsFromRec, newsPlain, newsUpToDate, pieceImg, pieceLook, pieceName, putNews, saveRecNews, type NewsPiece, type PieceLine, NEWS_CLIP_KEYS, type NewsClipSet, type NewsPart, type NewsSet } from "./newsSub";
import { applyCamTpl, layCam } from "./camLayout";
import { DRAG_MEDIA, DRAG_STICKER, RATIO_LABEL, RATIO_PICK, RATIO_SIZE, autoSubPosition, errText, fmtTime, isStopped, stickerDrag, uid, videoBridge } from "./types";
import { IMAGE_STYLES, imagePrompt } from "@/lib/studio-video/imageStyles";
import { AnimTab, TrackTab, AudioTab, CurveTab, PitchRow, SpeedFxTab, SpeedTab, VoiceTab, type FadeUi, type VolUi } from "./ClipProps";
import { animDur, type FxAnim } from "./clipAnim";
import { fxDelta, fxOnly, layDelta, putFx, putLay, type AnimDelta } from "./animMulti";
import type { MaskTrack, ProcUi } from "./VideoProps";
import { volAt } from "./types";
import { animLens, animOf, subAnimOf, noSp, cutLines, chainVisuals, layLeads, tailGap, layRolls, zLayers, gapOf, voiceGap, clipOrder, clipText, flatten, isPhotoClip, layerSpan, keepRanges, layerItems, layersAt, speedOf, splitScript, srcSpeed, hasCurve, avgSpeed, splitExtras, subStyleOf, subStyleLine, wordTimes, layerRange, kfAt, kfUpsert, kfIndexAt, kfSort, kfAny, kfHasAt, kfSetProps, kfToggleProp, kfClearProps, kfMoveProps, cropOf, KF_PROPS, clipKeyBase, clipBaseRect, imgRect, clipDuration, sourceTimeAt, accToLoc } from "./timeline";
import Timeline, { AudioMeter, ToolDrop, type Pick, type TlTool, type TrackOp } from "./TimelineView";
import { EffectControls, type EcGroup } from "./EffectControls";
import { PropsFrame, Transform, TimeBox, KeyBtns, Sec, SlimRow, Chip, Embed } from "./TimelineProps";
import { AdjustBox, Bar as KfBar } from "./Keyframes";
import MediaMenu, { QuickMenu, QuickSlider, QuickText, RatioBox, SoundMenu, quickChip, type MediaFit, type MediaOrder } from "./MediaMenu";
import { NewClipDialog, type NewClipSpec } from "./NewClip";
import { fixByScript, scriptSentences } from "./scriptFix";
import VideoStart from "./VideoStart";
import RollDialog, { newRoll } from "./RollDialog";
import { addExtraVoices, findVoice, setMyVoiceName } from "@/lib/studio-video/voices";
import Player, { type PlayerHandle } from "./Player";
import ClipList, { AllBox, type ClipActions } from "./ClipList";
import { LibraryPanel, MusicPanel, musicCats, RatioPanel, SubtitlePanel, VoicePanel, type LibPickAction } from "./Panels";
import { CAPCUT_VARS, Btn, C, FONT, Hint, Icon, Modal, Working, input, label } from "./ui";
import { TransBin, TransPanel, sfxFor, transSfxOn, type TransDrop } from "./TransPanel";
import { markOf, setMarkScope, type SrcRange } from "./srcMarks";
import { ThumbPanel } from "./ThumbPanel";
import { AiEditPanel } from "./AiEdit";
import { bakeAnim, bakeShapes } from "./AnimBake";
import { ShapePicker } from "./ShapeDeco";
import { SHAPES, shapeInset, shapePath, type ShapeId, type ShapeLook } from "./shapes";
import { focusTextBasic, resetTextTabs } from "./TextTabs";
import { SFX_CATS, SfxInsertPanel, TextInsertPanel } from "./InsertPanels";
import { TEXT_SUBS, TextCapcut, textHeads } from "./TextCapcut";
import { STK_FIRST, STK_SUBS, StickerBin, stkHeads, type PicItem } from "./StickerBin";
import type { Cue } from "./subImport";
/** 뉴스·소제목 처음 글 — 아직 안 쓴 것 */
const NEWS_SAMPLE = new Set(["글자를 써 주세요", "하단 자막을 써 주세요", "제목을 써 주세요\n둘째 줄을 써 주세요"]);
import { BlendSec, KeyTab, MaskTab, MoreSec, ResetBtn, RetouchTab } from "./VideoProps";
import { followPath, moveKeys, pathAt as pathNow, pointPath, thin, trackKeys } from "./procFx";
import { drawStrokes, maskAt, type ClipFx, type FxMask, type ProcSet } from "./clipFx";
import { PlayerMenu, ProjectInfo, PvGuides, PvScopes, RULER_W, StillDialog, loadPvView, savePvView, type PvView, type StillOut } from "./PlayerTools";
import { TlTextBasic, layerToLook, lookToLayer } from "./TlTextProps";
import { CaptionList, GfxText, TextFxGrid, TtsTab } from "./TextPropsCapcut";
import { ChannelMark, PostDialog } from "./PostDialog";
import WebPostDialog from "./WebPostDialog";
import type { TextLook } from "./SubPresets";
import { TemplateFields } from "./Templates";
import { NewsTab } from "./NewsTab";
import { tplOf } from "./newsTpls";
import { loadFont } from "./Pickers";
import { BubbleGrid, bandOf, bakeBubbles, bubblePatch, isSampleText } from "./bubbles";
import { StickerPanel, stickerFileName, stickerPng, stickerSpecOf, warmStickers } from "./Stickers";
import { TemplatePanel, drawTemplate, isTplStyle, tplFonts, tplOptsOf } from "./Templates";
import type { SubLook } from "./SubPresets";
import { SHORTS_THEMES, loadBaseThemes, loadMyThemes, saveMyThemeAt, themeFromProject } from "./webThemes";
import WebEditTools from "./WebEditTools";
import { canEditShortsThemes, saveShortsTheme } from "@/app/actions/shortsThemes";
import { AnimPanel, type AnimBodyProps } from "./Anim";
import { bakeFx, clipSrcTime, layerSrcTime, openVideo, seekTo } from "./aiFx";
import { AdjBasic, AdjCurve, AdjFoot, AdjHsl, AdjWheel, refit, StyleTab, type AdjUi } from "./AdjTab";
import { regLuts, val as gradeVal, withAdj, type Grade } from "./grade";
import { renderWebFrame } from "./webExport";
import { askApp, locked, LockMark, ratioLocked } from "../appOnly";
import { GenPanel } from "./GenPanel";
import { TimelineImport } from "./TimelineImport";
import { TRANS_DEFAULT, TRANS_MAX, TRANS_MIN, TRANSITIONS, transLabel } from "./transitions";
import { isSticker, isVideoLayer, layerIcon, layerName, LANE_W, zCan, zReorder, LayerPanel, LayerPopup, SourcePanel, VisualPanel, computeLanes, layerTitle } from "./Layers";

/** 타임라인 편집 왼쪽 자료 칸에 뜨는 칸 */
const LIB_KINDS: string[] = ["library", "text", "sticker", "tplText", "tplSticker", "sfx", "music", "aiedit", "aimake"];

type PanelKind = "" | "library" | "voice" | "subtitle" | "ratio" | "music" | "layer" | "visual" | "timing" | "source" | "trans" | "anim" | "subanim" | "aiedit" | "aimake" | "sticker" | "text" | "sfx" | "tplText" | "tplSticker" | "thumb" | "camTpl";
type RibbonBtn = { icon: string; label: string; onClick?: () => void; disabled?: boolean; title?: string } | { node: React.ReactNode } | "|";

const TABS = ["파일", "홈", "편집", "자막", "서식", "삽입", "AI 목소리", "효과", "도움말"] as const;

/** 변형(자리·크기·회전·진하기)을 고칠 대상 — 사진·스티커·글자 레이어 / 클립 화면 / 클립 메인텍스트 */
type XfTarget = { kind: "layer" | "clip" | "sub"; id: string };

function findClip(p: Project, id: string): { scene: Scene; idx: number; clip: Clip } | null {
  for (const scene of p.scenes) {
    const idx = scene.clips.findIndex((c) => c.id === id);
    if (idx >= 0) return { scene, idx, clip: scene.clips[idx] };
  }
  return null;
}

/** 예전 프로젝트의 "전체 배경 음악"을 처음~끝 음악 애셋으로 바꾼다 */
function migrate(p0: Project): Project {
  const m = p0.settings.music;
  if (!m?.on || !m.file || (p0.layers || []).some((l) => l.type === "music")) return p0;
  const ids = flatten(p0).items.map((x) => x.clip.id);
  if (!ids.length) return p0;
  const p = structuredClone(p0) as Project;
  p.layers = [...(p.layers || []), { id: uid(), type: "music", from: ids[0], to: ids[ids.length - 1], name: m.name, file: m.file, url: m.url, volume: m.volume ?? 0.15, fadeIn: 0, fadeOut: 2, offset: 0, loop: true }];
  p.settings.music = { ...m, on: false };
  return p;
}

/** 클립을 지우거나 합친 뒤 애셋 범위를 남은 클립으로 맞춘다 (범위 안 클립이 다 사라지면 애셋도 지운다) */
function fixLayers(prev: Project, next: Project) {
  if (!next.layers?.length) return;
  const oldIds = [...clipOrder(prev).keys()];
  const now = clipOrder(next);
  next.layers = next.layers.flatMap((l) => {
    let f = l.from;
    let t = l.to;
    const oi = oldIds.indexOf(l.from);
    const ot = oldIds.indexOf(l.to);
    const span = oi >= 0 && ot >= 0 ? oldIds.slice(Math.min(oi, ot), Math.max(oi, ot) + 1) : [];
    if (!now.has(f)) f = span.find((id) => now.has(id)) || "";
    if (!now.has(t)) t = [...span].reverse().find((id) => now.has(id)) || "";
    if (!f || !t) return [];
    if (now.get(f)! > now.get(t)!) [f, t] = [t, f];
    return [{ ...l, from: f, to: t }];
  });
}


/** 편집 방식 이름 — 새 studio 는 왼쪽 메뉴와 같은 이름 (2026-12-25 사장님) */
const EDIT_NAME = STUDIO ? { text: "텍스트편집", timeline: "컷편집" } : { text: "텍스트 편집", timeline: "타임라인 편집" };

export default function Editor({ initial, startEdit, onHome, onNew, onOpen, onSwitch }: { initial: Project; /** 들어온 메뉴의 편집 방식 — 방식이 안 정해진(새) 작업에만 (2026-12-25) */ startEdit?: "text" | "timeline"; onHome: () => void; onNew: () => void; onOpen: () => void; onSwitch?: (p: Project) => void }) {
  const b = videoBridge()!;
  const [project, setProjectState] = useState<Project>(() => migrate(initial));
  const pref = useRef(project);
  const hist = useRef<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const [, force] = useState(0);
  const [tab, setTab] = useState<(typeof TABS)[number]>("홈");
  const [voiceMe, setVoiceMe] = useState(false); // 목소리 창을 [내 목소리] 탭으로 열기
  useEffect(() => {
    b.typecast?.voices().then((v) => { addExtraVoices(v.map((x) => ({ id: x.id, name: x.name }))); setVoiceNameTick((x) => x + 1); }).catch(() => {});
    b.eleven?.voices().then((v) => { addExtraVoices(v.map((x) => ({ id: x.id, name: x.name, kind: "AI 성우" /* 회사 이름은 감춘다 (2026-11-06) */ }))); setVoiceNameTick((x) => x + 1); }).catch(() => {});
  }, [b]);
  // 내 목소리 이름 (예: 공실뉴스편집장) — 클립 목소리 단추에 "내 목소리" 대신 그 이름
  const [, setVoiceNameTick] = useState(0);
  useEffect(() => {
    b.myVoice?.status().then((st) => { setMyVoiceName(st?.name); setVoiceNameTick((x) => x + 1); }).catch(() => {});
  }, [b]);
  const [panel, setPanel] = useState<PanelKind>("");
  // 텍스트로 만들기 [AI가 다 꾸미기] — 열리자마자 AI 편집(자막 스타일·효과·스티커) 시작
  const [aiAuto] = useState(() => Boolean(initial.settings?.aiAuto));
  useEffect(() => {
    if (aiAuto) setPanel("aiedit");
  }, [aiAuto]);
  // 대본 → [AI 이미지·영상으로 만들기] — 열리자마자 AI 이미지·영상 제작 창 (한 번만, 2026-10-31 사장님)
  const [aiMake] = useState(() => Boolean(initial.settings?.aiMake));
  useEffect(() => {
    if (!aiMake) return;
    setPanel("aimake");
    change((p) => { delete p.settings.aiMake; }, false);
  }, [aiMake]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // 목소리 창을 닫으면 (이름을 바꿨을 수 있어서) 다시 읽는다
    if (panel) return;
    b.myVoice?.status().then((st) => { setMyVoiceName(st?.name); setVoiceNameTick((x) => x + 1); }).catch(() => {});
  }, [b, panel]); // eslint-disable-line react-hooks/exhaustive-deps
  const [animTarget, setAnimTarget] = useState(""); // 애니메이션 칸이 맡은 사진·글자 레이어
  // 애니메이션을 고르면 미리보기에서 그 구간을 잠깐 틀어 보여 준다 (a~b = 영상 전체 시각)
  const demoTimer = useRef(0);
  const demoPlay = (a: number, b: number, part: "in" | "out" | "all", len?: number) => {
    const pl = player.current;
    if (!pl || !(b > a)) return;
    // len = 그 효과가 걸리는 초 — 그만큼 온전히 한 번 (캡컷처럼, 2026-12-25 사장님). 나가는 효과는 다 보고 나가기 직전으로 돌아온다 (빈 화면으로 멈추지 않게)
    const end = b - 0.02, from = part === "out" ? Math.max(a, len ? b - len - 0.3 : b - 1.6) : a;
    const to = part === "out" ? end : Math.min(end, a + (len ? len + 0.3 : part === "in" ? 1.4 : 2.4));
    window.clearInterval(demoTimer.current);
    pl.pause();
    pl.seek(from + 0.001);
    pl.play();
    const until = performance.now() + Math.max(300, (to - from) * 1000) + 4000;
    demoTimer.current = window.setInterval(() => {
      const q = player.current;
      const t = q?.time() ?? 0;
      if (!q || !q.playing() || t < from - 0.2 || t > to + 1) return window.clearInterval(demoTimer.current); // 그사이 멈췄거나 다른 데로 갔다
      if (t < to && performance.now() < until) return;
      window.clearInterval(demoTimer.current);
      q.pause();
      q.seek(part === "out" ? Math.max(a, len ? b - len - 0.02 : from) : to);
    }, 30);
  };
  const [transClip, setTransClip] = useState(""); // 오른쪽 칸에 연 화면전환 (뒤 클립 id)
  // Ctrl+클릭으로 함께 고른 화면전환들 — 전환·길이를 고르면 모두 함께 바뀐다 (2026-12-24 사장님 "ctrl 누르고 누르면 복수 선택")
  const [transSel, setTransSel] = useState<string[]>([]);
  const transTargets = (id: string) => (transSel.length > 1 && transSel.includes(id) ? transSel : [id]);
  const [libTab, setLibTab] = useState("mine");
  const [libOpen, setLibOpenState] = useState(() => {
    try {
      const v = localStorage.getItem("gsv:libOpen");
      if (v === "1" || v === "0") return v === "1";
    } catch {}
    return typeof window === "undefined" || window.innerWidth > 1366;
  });
  const setLibOpen = (v: boolean) => {
    setLibOpenState(v);
    try {
      localStorage.setItem("gsv:libOpen", v ? "1" : "0");
    } catch {}
  };
  const [selected, setSelected] = useState<string[]>([]);
  const [selWord, setSelWord] = useState<{ clip: string; i: number } | null>(null);
  // Ctrl+클릭으로 더 고른 단어들 (selWord 와 같은 클립일 때만 쓴다)
  const [selWordSet, setSelWordSet] = useState<{ clip: string; is: number[] } | null>(null);
  const wordIs = (): number[] => (selWord ? (selWordSet && selWordSet.clip === selWord.clip && selWordSet.is.length ? [...selWordSet.is].sort((a, b) => a - b) : [selWord.i]) : []);
  // 단어 복사 보관함 — 촬영 영상은 그 단어를 말한 구간, AI 목소리는 글자
  const wordClip = useRef<{ kind: "src"; asset: string; runs: { s: number; e: number; words: Word[] }[] } | { kind: "text"; text: string } | null>(null);
  const lastCopy = useRef<"clips" | "words">("clips");
  const keepWordOnPlay = useRef(false); // 상세 편집 [▶ 이 단어 듣기]는 고른 단어를 그대로 둔다
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  // 왼쪽 메뉴 줄이 숨었는지 (관리자 화면이 알려 준다) — 숨었으면 [처음 화면] 옆에 [»]
  const [railHidden, setRailHidden] = useState(false);
  useEffect(() => {
    setRailHidden(Boolean((window as unknown as { __studioRailHidden?: boolean }).__studioRailHidden));
    const on = (e: Event) => setRailHidden(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("studio:rail-state", on);
    // 편집 화면이 열려 있다고 관리자 화면에 알린다 (메뉴 숨기기는 편집 화면에서만)
    window.dispatchEvent(new CustomEvent("studio:editor", { detail: true }));
    return () => {
      window.removeEventListener("studio:rail-state", on);
      window.dispatchEvent(new CustomEvent("studio:editor", { detail: false }));
    };
  }, []);
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [toast, setToast] = useState("");
  const [saved, setSaved] = useState("");
  const view = "detail" as const; // 클립 목록은 늘 상세 (텍스트 편집). 타임라인 편집(캡컷식)은 준비 중
  // 편집 방식 — 텍스트 편집(브루식) / 타임라인 편집(캡컷식). 같은 프로젝트를 두 가지로 본다 (회의 10-19 A안, 2026-10-20). 이 PC 에 기억
  const [mode, setModeState] = useState<"text" | "timeline">(() => {
    if (initial.editMode || startEdit) return (initial.editMode || startEdit)!;
    try {
      return localStorage.getItem("studioVideo.mode") === "timeline" ? "timeline" : "text";
    } catch {
      return "text";
    }
  });
  const setMode = (m: "text" | "timeline", force = false) => {
    // 프로젝트마다 편집 방식 하나 (2026-12-24 사장님 "일관성 있게 끝까지") — 텍스트 → 타임라인 한 번 넘기기만, 되돌아가기 없음
    const em = pref.current.editMode;
    //  넘기기도 없다 (2026-12-24 사장님 확정) — 다른 방식이 필요하면 같은 녹화로 새 프로젝트
    if (!force && em && m !== em) { say(em === "timeline" ? `${EDIT_NAME.timeline} 프로젝트예요 — ${EDIT_NAME.text}이 필요하면 같은 녹화로 새로 만들어 주세요` : `${EDIT_NAME.text} 프로젝트예요 — ${EDIT_NAME.timeline}이 필요하면 같은 녹화로 새로 만들어 주세요`); return; }
    setModeState(m);
    try {
      localStorage.setItem("studioVideo.mode", m);
    } catch {}
    // 미리보기가 새 자리에서 다시 생기므로 — 보던 시각 그대로
    const t = player.current?.time() ?? 0;
    setTimeout(() => player.current?.seek(t), 60);
  };
  // 타임라인에서 고른 것 중 클립·레이어가 아닌 것 — 메인텍스트·AI 목소리·원본(영상) 소리·화면전환 (id = 클립 id)
  const [tlSel, setTlSel] = useState<{ kind: "sub" | "voice" | "src" | "trans"; id: string } | null>(null);
  // 타임라인 편집 — 위(미리보기) 높이, 경계선을 끌어 바꾼다 (이 PC 에 기억)
  const [tlTop, setTlTop] = useState(0);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem("studioVideo.tlTop2"));
      if (v >= 200) setTlTop(v);
    } catch {}
  }, []);
  const [dialog, setDialog] = useState<"" | "export" | "formats" | "addText" | "help" | "codes" | "find" | "saveAs" | "autoSub" | "silence">("");
  const [autoScope, setAutoScope] = useState<"empty" | "selected" | "all">("empty");
  const [photoHintHide, setPhotoHintHide] = useState(false); // 클립 목록 위 "사진 클립에 글 쓰기" 안내 줄 닫기
  const [autoSubHide, setAutoSubHide] = useState(false); // 클립 목록 위 "자동 자막" 안내 줄 닫기
  const [work, setWork] = useState<{ title: string; detail?: string; frac?: number | null } | null>(null);
  const [selLayer, setSelLayer] = useState("");
  // 클립 목록에서 사진 줄 끌기 — 화면 줄 위로 놓으면 메인 영상 뒤로 (2026-12-24 사장님)
  const [rowDrag, setRowDrag] = useState("");
  // Ctrl+클릭으로 함께 고른 애셋 (2026-12-24 사장님) — 2개 이상일 때만 쓴다. 미리보기에서 하나를 옮기거나 크기를 바꾸면 나머지도 같은 만큼
  const [selGroup, setSelGroup] = useState<string[]>([]);
  // 함께 고른 것 — 레이어 id · "__vis:클립id"(메인 화면) · "__sub"(메인텍스트·뉴스 자막). 하나를 옮기면 처음 자리에서 같은 만큼
  type GSnap = { lead: { x: number; y: number; w: number }; layers: Map<string, { x: number; y: number; w: number; size: number; /** 키프레임이 있으면 점들도 같이 옮긴다 */ kf?: Keyframe[] }>; vis: Map<string, { x: number; y: number; w: number }>; news: Map<string, { x: number; y: number }>; shift: { x: number; y: number } };
  const groupSnap = useRef<GSnap | null>(null);
  const newsSizeSnap = useRef<{ w: number; all: Map<string, number>; sc: number } | null>(null);
  const [rowDrop, setRowDrop] = useState(-1); // 끌어 놓을 자리 (클립 목록 줄 사이 번호)
  const visRowRef = React.useRef<HTMLDivElement>(null);
  const [subPick, setSubPick] = useState<{ clipId: string; n: number } | null>(null); // 자막 아이콘으로 미리보기 자막 고르기
  const [newsPart, setNewsPart] = useState<NewsPart>("sub"); // 메인텍스트 [기본] 뉴스 자막 — 배경·글자 모양을 고칠 곳 (2026-12-23)
  const [subGrp, setSubGrp] = useState("cap"); // 자막 속성에서 보던 큰 탭 — 다른 캡션을 골라도 그대로 (2026-12-25)
  const [ttsBusy, setTtsBusy] = useState(false); // [텍스트에서 음성으로] 만드는 중
  const [subLineSel, setSubLineSel] = useState<{ clip: string; i: number; n: number } | null>(null); // 타임라인에서 고른 메인텍스트 한 줄 (2026-12-24 사장님 "선택한 클립만 적용")
  const [subClip, setSubClip] = useState(""); // 오른쪽 메인텍스트 속성이 보여 주는 클립 — 메인텍스트 아이콘을 누른 그 클립 (클립을 옮겨도 따라가지 않는다, 2026-10-25 사장님)
  const [pop, setPop] = useState<{ id: string; x: number; y: number } | null>(null); // 아이콘 옆 작은 메뉴
  const [visualClip, setVisualClip] = useState(""); // 오른쪽 화면 속성 칸의 클립
  const [subModeTx, setSubModeTx] = useState<"all" | "sel">("all"); // 메인텍스트 서식 적용 범위 — 텍스트 편집
  const [subModeTl, setSubModeTl] = useState<"all" | "sel">("sel"); // 타임라인 — 처음엔 고른 것만, [모두 적용]을 켜면 전체 (2026-12-25 사장님 "1클립만 수정해도 다 바뀌네")
  const [soundScope, setSoundScope] = useState<"one" | "sel" | "all">("one"); // 소리 칩 메뉴 적용 범위 — 처음엔 늘 [이 클립에만]
  const [soundPop, setSoundPop] = useState<{ id: string; x: number; y: number; lenOnly?: boolean } | null>(null); // 소리 칩 옆 작은 창 (오른쪽 시간을 누르면 길이만)
  const [startClip, setStartClip] = useState(""); // 비디오 시작점 변경 창의 클립
  const [startLayer, setStartLayer] = useState(""); // 화면 위 영상의 시작점 변경 (2026-10-21 사장님)
  const [rollEdit, setRollEdit] = useState<Roll | null>(null); // 영상 이어 깔기 창 (컷편집처럼)
  const [media, setMedia] = useState<{ kind: "clip" | "layer"; id: string; x: number; y: number } | null>(null); // 사진·영상 메뉴
  // 메인 화면 잠금 — 미리보기에서 기본은 안 잡힘. 이 클립 id 일 때만 옮기기·크기 (2026-10-21 사장님: 다른 요소를 고르다 자꾸 잡히고 사진 움직임이 풀림)
  const [visualOpen, setVisualOpen] = useState("");
  const [previewMenu, setPreviewMenu] = useState<{ x: number; y: number; target: string; clipId: string } | null>(null); // 미리보기 오른쪽 클릭
  const [clipMenu, setClipMenu] = useState<{ pk: Pick; x: number; y: number } | null>(null); // 타임라인 오른쪽 단추 메뉴 (캡컷처럼, 2026-12-24)
  const [ratioMenu, setRatioMenu] = useState<{ x: number; y: number } | null>(null); // 위쪽 화면 비율 단추 (2026-10-21 사장님)
  const [quick, setQuick] = useState<{ kind: "sub" | "trans"; id: string; x: number; y: number } | null>(null); // 메인텍스트·화면전환 아이콘 메뉴 (2026-10-21)
  const [libOverlay, setLibOverlay] = useState(false); // 자료 칸을 "사진 올리기"로 열었는지
  const [overlayTarget, setOverlayTarget] = useState(""); // 사진을 바꿀 애셋
  const [stickerTarget, setStickerTarget] = useState("");
  const [elTip, setElTip] = useState<{ text: string; x: number; y: number } | null>(null); // 오른쪽 위 요소 단추 이름 (마우스를 올리면 바로) // [스티커 바꾸기] — 모양을 바꿀 스티커 (비면 새로 넣기)
  const [musicTarget, setMusicTarget] = useState(""); // 음악을 바꿀 애셋
  const clipboard = useRef<Clip[]>([]);
  const [learn, setLearn] = useState<{ wrong: string; right: string; context: string; on: boolean }[] | null>(null); // 받아쓰기 낱말장에 넣을까
  const player = useRef<PlayerHandle>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [big, setBig] = useState(false);
  const [win, setWin] = useState({ w: 1440, h: 900 });
  const [pvGrid, setPvGridS] = useState(() => { try { return localStorage.getItem("studioVideo.grid") === "1"; } catch { return false; } }); // 미리보기 격자선 (2026-12-24)
  const setPvGrid = (v: boolean) => { setPvGridS(v); try { localStorage.setItem("studioVideo.grid", v ? "1" : "0"); } catch {} };
  // 플레이어 ≡ 메뉴 — 색상 오실로스코프 · 가이드 및 눈금자 · 스틸 프레임 (2026-12-25 사장님 "캡컷과 같이")
  const [pvView, setPvViewS] = useState<PvView>(loadPvView);
  const setPvView = (p: Partial<PvView>) => setPvViewS((v) => { const n = { ...v, ...p }; savePvView(n); return n; });
  const [pvMenu, setPvMenu] = useState<{ x: number; y: number } | null>(null);
  const [still, setStill] = useState<{ cv: HTMLCanvasElement; name: string; dir?: string } | null>(null);
  const [shooting, setShooting] = useState(false); // 스틸을 찍는 짧은 동안 — 테두리·격자·가이드를 숨긴다
  const [infoEdit, setInfoEdit] = useState(false);
  const [newKind, setNewKind] = useState<"ai" | "empty" | "photo" | "video" | "text" | undefined>(undefined); // 클립 사이 [클립 추가]에서 고른 종류
  const [audCtl, setAudCtl] = useState<{ music: string; sfx: string }>(() => ({ music: musicCats()[0].key, sfx: SFX_CATS[0].key })); // 타임라인 왼쪽 오디오 메뉴 — 고른 분류 ("fav" 별표 · "mine" 가져오기, 2026-12-25 사장님)
  const [musCats, setMusCats] = useState(musicCats);
  useEffect(() => {
    const f = () => { const l = musicCats(); setMusCats(l); setAudCtl((v) => (v.music === "fav" || v.music === "mine" || l.some((c) => c.key === v.music) ? v : { ...v, music: l[0].key })); };
    window.addEventListener("gsv:music-cats", f);
    return () => window.removeEventListener("gsv:music-cats", f);
  }, []);
  const [libCtl, setLibCtl] = useState("mine"); // 타임라인 왼쪽 미디어 메뉴 — 내 자료·즐겨찾기·오픈자료 (2026-12-24)
  const rootRef = useRef<HTMLDivElement>(null);
  // 타임라인 편집 — 글 쓰는 칸 밖에서 시작한 선택은 막는다 (숫자 칸까지 파랗게 되지 않게, 2026-12-25)
  useEffect(() => {
    const off = (e: Event) => {
      const t = e.target as Node | null, el = t instanceof HTMLElement ? t : t?.parentElement;
      if (rootRef.current?.dataset.mode === "timeline" && el && rootRef.current.contains(el) && !el.closest("input,textarea,[contenteditable]")) e.preventDefault();
    };
    document.addEventListener("selectstart", off);
    return () => document.removeEventListener("selectstart", off);
  }, []);
  // 왼쪽 미리보기 칸 너비 — 경계선을 끌어 크게·작게 (이 PC에 기억)
  const [leftW, setLeftW] = useState(412);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem("studioVideo.leftW"));
      if (v >= 300) setLeftW(v);
    } catch {}
  }, []);
  // 스티커 칸 미리 준비 (글꼴·첫 분류 그림) — 편집 화면이 뜨고 잠시 뒤 쉬는 틈에
  useEffect(() => {
    const t = setTimeout(warmStickers, 4000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    // 위 머리줄이 보이면 그 높이만큼 뺀다 (메뉴를 완전히 숨기면 머리줄도 숨는다, 2026-10-24)
    const on = () => {
      const head = document.querySelector<HTMLElement>("[data-admin-head]");
      // 너비는 편집 화면 자리 그대로 재서 (+ 왼쪽 메뉴 몫 72) — 앱은 왼쪽 메뉴가 따로 있고 화면 배율도 달라 창 너비로 재면 오른쪽 칸이 밖으로 밀렸다 (2026-12-23 사장님 "한 화면에 다 보여야 함")
      const r = rootRef.current?.getBoundingClientRect().width;
      setWin({ w: r ? Math.round(r) + (railHidden ? 0 : 72) : window.innerWidth, h: window.innerHeight - (head?.offsetHeight || 0) });
    };
    on();
    const raf = requestAnimationFrame(on);
    window.addEventListener("resize", on);
    const ro = typeof ResizeObserver !== "undefined" && rootRef.current ? new ResizeObserver(on) : null;
    if (ro && rootRef.current) ro.observe(rootRef.current);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", on);
      ro?.disconnect();
    };
  }, [railHidden]);

  const setProject = (next: Project, history = true) => {
    if (history) {
      hist.current.past.push(JSON.stringify(pref.current));
      if (hist.current.past.length > 100) hist.current.past.shift();
      hist.current.future = [];
    }
    pref.current = next;
    setProjectState(next);
  };
  // 녹화를 열자마자 뒤에서 자막을 만드는 동안(2026-10-28 사장님) — 보기·듣기만, 고치기는 잠시 막는다 (끝난 자막과 엉키지 않게)
  const subLock = useRef<null | (() => void)>(null);
  /** 녹화 레이어(sync) 시작 클립이 다른 클립으로 옮겨졌으면 — 옮기기 전 처음 보이던 원본 시각을 새 자리에서도 보이게 o 를 고친다 */
  function keepSync(prev: Project, next: Project) {
    const clipsOf = (p: Project) => new Map(p.scenes.flatMap((s) => s.clips).map((c) => [c.id, c] as const));
    const pc = clipsOf(prev), nc = clipsOf(next);
    const pl = new Map((prev.layers || []).map((l) => [l.id, l] as const));
    // 예전 녹화본 — 녹화 레이어에 표시가 없으면 붙인다 (녹화 파일들은 같은 순간에 시작해 원본 초가 같다)
    for (const l of next.layers || []) {
      if (l.sync || !l.recKey || !l.asset || next.assets[l.asset]?.kind !== "video" || !l.from) continue;
      const fc = nc.get(l.from);
      if (fc?.src) l.sync = { a: fc.src.asset, o: 0 };
    }
    for (const l of next.layers || []) {
      const o = pl.get(l.id);
      if (!l.sync || !o?.sync || o.from === l.from || !o.from || !l.from) continue;
      if (!nc.has(o.from)) continue; // 시작 클립을 지운 것 — 자르기라 메인과 그대로 맞춘다
      const a0 = pc.get(o.from), b0 = nc.get(l.from);
      if (!a0?.src || !b0?.src || a0.src.asset !== l.sync.a || b0.src.asset !== l.sync.a) continue;
      const shown = sourceTimeAt(a0, 0) + (Number(o.sync.o) || 0);
      l.sync = { ...l.sync, o: +(shown - sourceTimeAt(b0, 0)).toFixed(3) };
    }
  }
  const change = useCallback((fn: (p: Project) => void, history = true) => {
    if (subLock.current && history) return subLock.current(); // 앱이 스스로 하는 바로잡기(history=false)는 그대로
    const prev = pref.current;
    const next = structuredClone(prev) as Project;
    fn(next);
    keepSync(prev, next); // 녹화 레이어를 끌어 옮기면 보던 화면을 들고 간다 (프리미어처럼) — 지운 클립 때문에 바뀐 것은 아님 (fixLayers 앞)
    const gone = new Set((prev.layers || []).map((l) => l.id)); // 회원이 직접 지운 레이어
    for (const l of next.layers || []) gone.delete(l.id);
    fixLayers(prev, next);
    layMates(prev, next, gone); // [동기화]로 묶은 트랙 — 1번 트랙을 자른 대로 같이
    chainVisuals(next); // 화면 영상 이어 붙이기 — 클립 길이가 바뀌어도 이어지게
    layLeads(next); // 앞 클립 모자란 끝을 이 클립 영상으로 앞당겨 채우기
    layRolls(next); // 영상 이어 깔기 — 클립 길이가 바뀌어도 시간 순서대로 다시 깐다
    layCam(next); // 템플릿 카메라 배치 — 자료를 얹은 구간만 얼굴 작은 화면 (2026-12-23)
    setProject(next, history);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 프로젝트를 열면 한 번 — 이어 붙이기 시작점 바로잡기 (예전에 남은 잘못된 시작점, 2026-10-21). 되돌리기 기록 없이
  useEffect(() => {
    const t = setTimeout(() => change(() => {}, false), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);
  const undo = () => {
    const prev = hist.current.past.pop();
    if (!prev) return;
    hist.current.future.push(JSON.stringify(pref.current));
    const p = JSON.parse(prev);
    pref.current = p;
    setProjectState(p);
    force((x) => x + 1);
  };
  const redo = () => {
    const nx = hist.current.future.pop();
    if (!nx) return;
    hist.current.past.push(JSON.stringify(pref.current));
    const p = JSON.parse(nx);
    pref.current = p;
    setProjectState(p);
    force((x) => x + 1);
  };
  const [themeSave, setThemeSave] = useState(false);
  const [themeAdmin, setThemeAdmin] = useState(false); // 최고관리자 — 기본 테마 5칸도 바꿀 수 있다
  useEffect(() => { if (themeSave) void canEditShortsThemes().then(setThemeAdmin).catch(() => {}); }, [themeSave]);
  const say = (t: string) => {
    setToast(t);
    setTimeout(() => setToast((x) => (x === t ? "" : x)), 3500);
  };

  // 저장 — 워드처럼: .gss 파일은 [저장]할 때만 바뀐다. 자동 저장은 보이지 않는 작업 폴더에만 (갑자기 꺼져도 복구용)
  //  고친 뒤 저장 안 했으면 "● 저장 안 함", 닫을 때 [저장 / 다른 이름으로 저장 / 저장 안 함 / 취소] 를 묻는다
  const gssMode = Boolean(project.file);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  // 처음 열 때의 프로젝트 — 이것과 같으면 고친 게 아니다 (2026-10-20: 예전엔 "첫 번째 실행만 건너뛰기"라서,
  //  개발판(React 엄격 모드)이 효과를 두 번 돌리면 아무것도 안 고쳐도 "저장 안 함"이 떴다)
  const opened = useRef(project);
  // 마지막으로 저장한 내용 — 이것과 내용이 같으면 고친 게 아니다 (2026-10-28 사장님: 고친 게 없는데도 늘 "저장하지 않은 내용"이 떴다.
  //  열자마자 앱이 스스로 채우는 값(길이 재기·미리보기 그림 등)이나 시각만 바뀐 것은 고친 것으로 치지 않는다)
  const snapOf = (p: unknown) => JSON.stringify(p, (k, v) => (k === "updatedAt" || k === "savedAt" ? undefined : v));
  const savedSnap = useRef(snapOf(project));
  const openedAt = useRef(Date.now());
  const markSaved = (p: unknown = pref.current) => { savedSnap.current = snapOf(p); };
  useEffect(() => {
    if (project === opened.current) return;
    const s = snapOf(project);
    if (Date.now() - openedAt.current < 2500 && !dirtyRef.current) savedSnap.current = s; // 열면서 앱이 채운 값
    setDirty(s !== savedSnap.current);
    const t = setTimeout(() => {
      b.project.save(project).catch((e) => setSaved(`저장 실패: ${errText(e)}`));
    }, 800);
    return () => clearTimeout(t);
  }, [project, b]);
  useEffect(() => {
    b.project.setDirty?.(dirty && gssMode, pref.current.dir, pref.current.file).catch(() => {});
  }, [dirty, gssMode, b]);
  // F5·주소 이동 — 앱이 [저장하고 나가기 / 저장 안 함 / 취소] 를 묻는다 (main.js will-prevent-unload)
  // 왼쪽 메뉴로 다른 화면 — 편집 화면의 묻는 창 (realty_admin selectMenu 가 __gsvGuard 를 부른다)
  useEffect(() => {
    if (!(dirty && gssMode)) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    const w = window as unknown as { __gsvGuard?: (next: () => void) => void };
    w.__gsvGuard = (next) => guard(next);
    return () => {
      window.removeEventListener("beforeunload", h);
      delete w.__gsvGuard;
    };
  }, [dirty, gssMode]); // eslint-disable-line react-hooks/exhaustive-deps
  // 자동 저장본 (프리미어처럼) — 고친 게 있으면 5분마다 .gss 옆 "자동 저장\이름\" 에 사본 (원래 .gss 는 그대로, 최근 20개)
  const [lastBackup, setLastBackup] = useState("");
  useEffect(() => {
    if (!gssMode || !b.project.backup) return;
    const t = setInterval(() => {
      if (!dirtyRef.current) return;
      b.project.save(pref.current)
        .then(() => b.project.backup!(pref.current))
        .then(() => setLastBackup(new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })))
        .catch(() => {});
    }, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [gssMode, b]);
  useEffect(() => () => void b.project.setDirty?.(false).catch(() => {}), [b]);

  const flat = useMemo(() => flatten(project), [project]);
  // 클립을 여러 개 고르면 [바꿀 곳]도 따라간다 — 여러 개 = 선택 클립, 모두(Ctrl+A) = 모든 클립, 하나 = 이 클립 (2026-12-23 사장님)
  const xfScope: "one" | "sel" | "all" = selected.length >= 2 ? (selected.length >= flat.items.length ? "all" : "sel") : "one"; // 늘 고른 클립대로 — 단추를 누르면 고르기가 바뀐다
  const lanes = useMemo(() => computeLanes(project, flat.items), [project, flat]);
  const blank = flat.items.filter((x) => x.clip.type === "voice" && !x.clip.visual);
  const cur = flat.items.find((x) => time >= x.start && time < x.start + x.dur) || null;
  const curWord = cur ? (wordTimes(cur.clip, project.settings).find((w) => time - cur.start >= w.s && time - cur.start < w.e)?.i ?? -1) : -1;

  // 재생 중에는 지금 클립이 보이게 목록을 따라 내린다
  useEffect(() => {
    if (!playing || !cur) return;
    document.querySelector(`[data-clip="${cur.clip.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [playing, cur?.clip.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 영상 위에 얹은 AI 목소리 — 영상 구간(fitLen)보다 짧으면 끝에 머물기(pad)로 맞추고, 길면 알린다 */
  const fitVoice = (c: Clip, dur: number, p: Project) => {
    if (!c.fitLen) return;
    const need = c.fitLen - (dur / speedOf(c, p.settings) + voiceGap(c, p.settings));
    c.pad = need > 0.01 ? +need.toFixed(2) : undefined;
    if (need < -0.3) setTimeout(() => say(`글이 영상보다 ${(-need).toFixed(1)}초 길어요 — 글을 줄이거나 목소리를 조금 빠르게 해 주세요`), 0);
  };

  /**
   * 글 없는 AI 목소리 클립인데 화면이 소리 있는 영상이면 — 원본 영상 클립으로 (원본 소리 크기는 그대로 이어서).
   * 원본 영상에 AI 목소리를 얹었다가 글을 다 지운 경우. 바꿨으면 true
   */
  const toSource = (c: Clip, p: Project): boolean => {
    if (c.type !== "voice" || clipText(c).trim() || !c.visual) return false;
    const a = p.assets[c.visual.asset];
    if (!a || a.kind !== "video" || a.hasAudio === false) return false;
    const s0 = c.visual.s || 0;
    const len = c.fitLen || c.hold || Math.max(0.3, (a.duration || s0 + 3) - s0);
    c.type = "source";
    c.src = { asset: c.visual.asset, s: s0, e: +Math.min(a.duration || s0 + len, s0 + len).toFixed(3) };
    c.volume = c.visualVolume && Math.abs(c.visualVolume - 1) > 0.001 ? c.visualVolume : undefined;
    c.muted = c.visualVolume ? undefined : true;
    c.voice = null;
    c.text = "";
    c.words = [];
    delete c.visual;
    delete c.visualVolume;
    delete c.fitLen;
    delete c.pad;
    delete c.hold;
    delete c.voiceId;
    delete c.speed;
    return true;
  };
  // 열려 있는 프로젝트에 이미 그런 클립이 있으면 한 번 고친다
  useEffect(() => {
    const need = flatten(pref.current).items.some((x) => {
      const c = x.clip;
      const a = c.visual ? pref.current.assets[c.visual.asset] : null;
      return c.type === "voice" && !clipText(c).trim() && a?.kind === "video" && a.hasAudio !== false && (c.fitLen || typeof c.visualVolume === "number");
    });
    if (need) change((p) => { for (const sc of p.scenes) for (const c of sc.clips) if (c.fitLen || typeof c.visualVolume === "number") toSource(c, p); }, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project]);
  // 원본 영상 클립에 AI 목소리가 붙어 버린 것 — 목소리를 만드는 사이에 원본 클립으로 바뀌면 생긴다 (2026-12-24 "AI 목소리와 영상 소리가 같이 나오네")
  //  AI 목소리 클립 + 넣은 영상으로 되돌린다: 영상 소리는 영상 소리 크기대로, AI 목소리는 AI 목소리 크기대로 따로 (길이는 영상 구간 그대로)
  useEffect(() => {
    const bad = (c: Clip) => c.type === "source" && Boolean(c.voice?.url) && Boolean(c.src);
    if (!flatten(pref.current).items.some((x) => bad(x.clip))) return;
    change((p) => {
      for (const sc of p.scenes) for (const c of sc.clips) {
        if (!bad(c)) continue;
        const src = c.src!;
        const orig = c.muted ? 0 : c.volume ?? 1;
        const len = clipDuration(c, p.settings);
        c.type = "voice";
        c.visual = { asset: src.asset, s: src.s };
        c.visualVolume = p.assets[src.asset]?.hasAudio === false || orig <= 0 ? undefined : orig;
        c.fitLen = +len.toFixed(2);
        delete c.src; delete c.volume; delete c.muted; delete c.cuts;
        fitVoice(c, c.voice!.duration, p);
      }
    }, false);
    say("AI 목소리와 영상 소리를 따로 나눴어요 — 각자 자기 줄에서 크기를 조절해요");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project]);

  /* ── AI 목소리 만들기 (한 번에 3개씩) ── */
  /** fresh — [목소리 다시 만들기]: 저장해 둔 목소리를 쓰지 않고 새로 만든다 (내 목소리처럼 만들 때마다 다른 것) */
  const revoice = useCallback(async (ids: string[], fresh = false) => {
    const list = ids.filter((id) => findClip(pref.current, id)?.clip.type === "voice");
    let k = 0;
    const one = async () => {
      while (k < list.length) {
        const id = list[k++];
        const f = findClip(pref.current, id);
        if (!f) continue;
        const text = clipText(f.clip).trim();
        if (!text) {
          change((p) => {
            const c = findClip(p, id)?.clip;
            if (!c) return;
            c.voice = null;
            toSource(c, p);
          }, false);
          continue;
        }
        setBusy((x) => ({ ...x, [id]: "목소리 만드는 중…" }));
        const t0 = Date.now();
        try {
          const base = f.clip.voiceId || pref.current.settings.voice.id;
          const edit = Boolean(fresh || f.clip.voice); // 있던 목소리를 고쳐 만들면 포인트 기록에 "수정" (2026-11-06 사장님)
          // 타입캐스트 성우 — 감정(기본 "스마트": 앞뒤 문장에 맞춰 말투), 앞뒤 클립 글을 같이 보낸다
          const its0 = flatten(pref.current).items;
          const k0 = its0.findIndex((x) => x.clip.id === id);
          const tcOpts = { emotion: (pref.current.settings.voice as { emotion?: string }).emotion, prev: k0 > 0 ? clipText(its0[k0 - 1].clip) : "", next: k0 >= 0 && its0[k0 + 1] ? clipText(its0[k0 + 1].clip) : "" };
          // 단어마다 목소리가 다르면 (고른 단어만 목소리 바꾸기) — 같은 목소리끼리 조각으로 만들어 한 파일로 잇는다
          const ws = (f.clip.words || []).filter((w) => !w.del);
          const runs: { v: string; tokens: string[] }[] = [];
          for (const w of ws) {
            const v = w.v || base;
            const last = runs[runs.length - 1];
            if (last && last.v === v) last.tokens.push(w.w);
            else runs.push({ v, tokens: [w.w] });
          }
          if (runs.length > 1 && b.voiceJoin) {
            const parts = [];
            for (const r of runs) parts.push(await b.voice(pref.current.dir, r.tokens.join(" "), r.v, { fresh, ...tcOpts, edit }));
            const j = await b.voiceJoin(pref.current.dir, parts.map((x) => x.file));
            // 단어 시각 — 조각 길이만큼 밀어서 잇고, 다른 목소리 표시는 그대로
            const words: Word[] = [];
            let off = 0;
            parts.forEach((x, k) => {
              for (const w of x.words) words.push({ w: w.w, s: +(w.s + off).toFixed(3), e: +(w.e + off).toFixed(3), ...(runs[k].v !== base ? { v: runs[k].v } : {}) });
              off += x.duration;
            });
            change((p) => {
              const c = findClip(p, id)?.clip;
              if (!c) return;
              c.voice = { file: j.file, url: j.url, duration: j.duration, id: base, text };
              c.words = words;
              c.text = text;
              fitVoice(c, j.duration, p);
            }, false);
          } else {
            const r = await b.voice(pref.current.dir, text, base, { fresh, ...tcOpts, edit });
            change((p) => {
              const c = findClip(p, id)?.clip;
              if (!c) return;
              c.voice = { file: r.file, url: r.url, duration: r.duration, id: r.id, text: r.text };
              c.words = r.words;
              c.text = text;
              fitVoice(c, r.duration, p);
            }, false);
          }
        } catch (e) {
          say(`목소리를 만들지 못했어요: ${errText(e)}`);
        }
        // 전에 만든 목소리(PC에 저장된 것)면 순식간에 끝나 돌아가는 표시가 안 보인다 — 0.8초는 보이게
        const left = 800 - (Date.now() - t0);
        if (left > 0) await new Promise((r) => setTimeout(r, left));
        setBusy((x) => {
          const y = { ...x };
          delete y[id];
          return y;
        });
      }
    };
    // 요청이 몰려 기다리는 동안 만드는 중인 클립 표시를 바꾼다 (2026-10-31)
    const offWait = b.onVoiceWait?.((w) => setBusy((x) => Object.fromEntries(Object.entries(x).map(([id, t]) => [id, /목소리 만드는|기다리는 중/.test(String(t)) ? (w.sec ? `몰려서 ${w.sec}초 기다리는 중…` : "목소리 만드는 중…") : t]))));
    await Promise.all([one(), one()]); // 둘씩 (셋이면 성우 API 분당 한도에 자주 걸렸다, 2026-10-23)
    offWait?.();
  }, [b, change]);
  // 목소리 없는 클립 — 프로젝트를 열면 저절로 다시 만든다 (2026-10-23 사장님: 목소리 없음이 너무 자주). 글이 있고 끄지 않은 클립만, 열 때 한 번
  const autoVoiced = useRef("");
  useEffect(() => {
    const key = project.file || project.dir;
    if (!key || autoVoiced.current === key) return;
    autoVoiced.current = key;
    const ids = flatten(pref.current).items.filter((x) => x.clip.type === "voice" && !x.clip.voice && !x.clip.muted && clipText(x.clip).trim()).map((x) => x.clip.id);
    if (ids.length) void revoice(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.file, project.dir]);

  // 처음 열었을 때 목소리 없는 글 클립이 있으면 만든다
  useEffect(() => {
    const need: string[] = [];
    for (const sc of pref.current.scenes) for (const c of sc.clips) if (c.type === "voice" && !c.voice && clipText(c).trim() && !c.del) need.push(c.id);
    if (need.length) revoice(need);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 클립 편집 ── */
  const seekClip = (id: string, local = 0) => {
    const it = flatten(pref.current).items.find((x) => x.clip.id === id);
    if (it) player.current?.seek(it.start + local + 0.001);
  };
  const insertAfter = (clips: Clip[], afterId?: string) => {
    change((p) => {
      const f = afterId ? findClip(p, afterId) : null;
      if (f) f.scene.clips.splice(f.idx + 1, 0, ...clips);
      else {
        if (!p.scenes.length) p.scenes.push({ id: uid(), clips: [] });
        p.scenes[p.scenes.length - 1].clips.push(...clips);
      }
    });
  };
  const lastSelected = () => selected[selected.length - 1];

  /**
   * AI 목소리 클립 나누기 — 목소리를 다시 만들지 않고 같은 소리 파일을 cut 초(이 클립 구간 안, 빠르기 전)에서 둘로 (2026-10-20 사장님)
   *  앞 조각: 파일 o ~ o+cut, 뒤에 쉼 없음(말이 바로 이어진다) · 뒤 조각: o+cut ~ 끝, 원래 쉼·늘린 길이는 뒤 조각에
   *  단어 시각은 뒤 조각 시작만큼 당긴다. c·second 는 이미 단어를 나눠 둔 사본
   */
  const splitVoice = (c: Clip, second: Clip, cut: number) => {
    const v = c.voice!;
    const o = Number(v.o) || 0;
    const t = Math.max(0.05, Math.min(v.duration - 0.05, cut));
    c.voice = { ...v, o, duration: +t.toFixed(3), ng: true };
    const nv: NonNullable<Clip["voice"]> = { ...v, o: +(o + t).toFixed(3), duration: +(v.duration - t).toFixed(3) };
    if (!v.ng) delete nv.ng;
    second.voice = nv;
    second.words = (second.words || []).map((w) => ({ ...w, s: +Math.max(0, w.s - t).toFixed(3), e: +Math.max(0, w.e - t).toFixed(3) }));
    delete c.pad;
  };

  const actions: ClipActions = {
    selectClip: (id, multi) => {
      setSubLineSel(null); // 줄 고르기는 메인텍스트 막대를 누를 때만 (그 뒤에 다시 정해진다)
      setSelWord(null);
      // 클립을 고르면 고른 요소(글자·스티커·사진)는 놓는다 — 마지막에 고른 것이 Delete 로 지워진다 (2026-10-20 사장님: 클립 고르고 삭제하면 클립이)
      // 텍스트 속성을 보던 중이면 텍스트 첫 페이지로 (2026-10-25)
      if (selLayer) { const wasText = (pref.current.layers || []).find((x) => x.id === selLayer)?.type === "text"; setSelLayer(""); if (panel === "layer" || panel === "anim") setPanel(wasText && panel === "layer" ? "text" : ""); }
      // 메인텍스트 속성을 보던 중 다른 클립 카드를 누르면 — 속성이 따라가지 않고 텍스트 첫 페이지로. 체크칸(여러 개 고르기)은 그대로 두어 [선택 클립 적용]을 쓴다
      if (!multi && subClip && (panel === "subtitle" || panel === "subanim") && id !== subClip) setPanel("text");
      if (multi) setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
      else {
        setSelected([id]);
        // 재생 중에 클립을 누르면 멈추고 그 클립 처음으로 (2026-10-19 사장님)
        if (player.current?.playing()) player.current.pause();
        seekClip(id);
      }
    },
    selectMany: (ids, on) => {
      setSelWord(null);
      if (selLayer) { setSelLayer(""); if (panel === "layer" || panel === "anim") setPanel(""); }
      setSelected((s) => (on ? [...s, ...ids.filter((id) => !s.includes(id))] : s.filter((id) => !ids.includes(id))));
    },
    selectWord: (clipId, i, multi) => {
      if (subClip && (panel === "subtitle" || panel === "subanim") && clipId !== subClip) setPanel("text"); // 다른 클립 단어 — 텍스트 첫 페이지로
      setSelected([clipId]);
      // Ctrl+클릭 — 같은 클립 안에서 단어를 더 고르거나 빼기
      if (multi && selWord && selWord.clip === clipId) {
        const cur = selWordSet && selWordSet.clip === clipId ? selWordSet.is : [selWord.i];
        const is = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
        if (!is.length) {
          setSelWord(null);
          setSelWordSet(null);
          return;
        }
        setSelWordSet({ clip: clipId, is });
        setSelWord({ clip: clipId, i: is.includes(i) ? i : is[is.length - 1] });
        return;
      }
      // 고른 단어를 한 번 더 누르면 — 고르기 풀기 (단추 막대 닫힘)
      if (!multi && selWord && selWord.clip === clipId && selWord.i === i && !(selWordSet && selWordSet.clip === clipId && selWordSet.is.length > 1)) {
        setSelWord(null);
        setSelWordSet(null);
        return;
      }
      setSelWordSet(null);
      setSelWord({ clip: clipId, i });
      const f = findClip(pref.current, clipId);
      if (!f) return;
      const w = wordTimes(f.clip, pref.current.settings).find((x) => x.i === i);
      if (player.current?.playing()) player.current.pause(); // 재생 중이면 멈추고 그 단어로
      seekClip(clipId, w ? w.s : 0);
    },
    toggleWord: (clipId, i) => {
      const f = findClip(pref.current, clipId);
      if (!f || !f.clip.words?.[i]) return;
      change((p) => {
        const c = findClip(p, clipId)!.clip;
        c.words![i].del = !c.words![i].del;
        if (c.type === "voice") {
          c.text = clipText(c);
          c.words = c.words!.filter((w) => !w.del);
          c.voice = null;
        }
      });
      if (f.clip.type === "voice") {
        setSelWord(null);
        revoice([clipId]);
      }
    },
    splitAt: (clipId, i) => {
      const f = findClip(pref.current, clipId);
      if (!f || !f.clip.words || i <= 0) return;
      const newId = uid();
      change((p) => {
        const g = findClip(p, clipId)!;
        const c = g.clip;
        const a = c.words!.slice(0, i);
        const bw = c.words!.slice(i);
        const second: Clip = structuredClone(c);
        second.id = newId;
        delete second.subText; // 따로 고친 자막은 앞 클립에만 — 뒤 클립은 말한 그대로 (둘 다 같은 자막이 되지 않게)
        if (c.type === "voice") {
          c.words = a;
          c.text = a.filter((w) => !w.del).map((w) => w.w).join(" ");
          second.words = bw;
          second.text = bw.filter((w) => !w.del).map((w) => w.w).join(" ");
          // 목소리는 다시 만들지 않고 같은 소리 파일을 나눠 쓴다 (2026-10-20 사장님)
          if (c.voice && a.length && bw.length) splitVoice(c, second, (a[a.length - 1].e + bw[0].s) / 2);
          else {
            c.voice = null;
            second.voice = null;
          }
        } else if (c.src) {
          const t = bw[0].s;
          c.words = a;
          c.text = a.map((w) => w.w).join(" ");
          second.words = bw;
          second.text = bw.map((w) => w.w).join(" ");
          second.src = { ...c.src, s: t };
          c.src = { ...c.src, e: t };
          splitExtras(structuredClone(c), [c, second]);
        }
        g.scene.clips.splice(g.idx + 1, 0, second);
        for (const l of p.layers || []) if (l.to === clipId) l.to = newId;
      });
      setSelWord(null);
      setSelected([clipId, newId]);
      // 목소리는 다시 만들지 않는다 — 같은 소리 파일을 나눠 쓴다 (2026-10-20 사장님). 목소리가 없던 클립만 새로
      if (f.clip.type === "voice" && !findClip(pref.current, clipId)?.clip.voice) revoice([clipId, newId]);
      say("클립을 둘로 나눴어요");
    },
    editText: (clipId, text) => {
      const f = findClip(pref.current, clipId);
      if (!f) return;
      // 촬영한 영상(원본 소리)은 말한 내용을 고치지 않는다 — 원본이라서. 자막은 [자막 고치기](editSub)로
      if (f.clip.type !== "voice") return actions.editSub(clipId, text);
      const t = text.replace(/\s+/g, " ").trim();
      change((p) => {
        const c = findClip(p, clipId)!.clip;
        c.text = t;
        c.words = t.split(/\s+/).filter(Boolean).map((w) => ({ w, s: 0, e: 0 }));
        c.voice = null;
      });
      if (f.clip.type === "voice") revoice([clipId]);
    },
    removeClip: (ids) => {
      change((p) => {
        for (const sc of p.scenes) sc.clips = sc.clips.filter((c) => !ids.includes(c.id));
        p.scenes = p.scenes.filter((sc, i) => sc.clips.length || i === 0);
      });
      setSelected([]);
      setSelWord(null);
      say(ids.length > 1 ? `클립 ${ids.length}개를 지웠어요 (되돌리기로 살릴 수 있어요)` : "클립을 지웠어요 (되돌리기로 살릴 수 있어요)");
    },
    mergeUp: (id) => {
      const f = findClip(pref.current, id);
      if (!f) return;
      let prevId = "";
      if (f.idx > 0) prevId = f.scene.clips[f.idx - 1].id;
      else {
        const si = pref.current.scenes.indexOf(f.scene);
        const ps = pref.current.scenes[si - 1];
        if (ps && ps.clips.length) prevId = ps.clips[ps.clips.length - 1].id;
      }
      if (!prevId) return;
      mergeClips([prevId, id]);
    },
    openSound: (id, x, y) => {
      if (!(selected.length > 1 && selected.includes(id))) setSelected([id]);
      const c = findClip(pref.current, id)?.clip;
      setSoundScope("one");
      // 왼쪽에서 누른 것은 오른쪽 속성 칸에도 (2026-11-07 사장님: "좌측에서 클릭하면 해당하는 것이 우측에 속성값으로") — AI 목소리 칩은 목소리 칸
      if (c) { if (c.type === "voice") setVoiceMe(false); setPanel(c.type === "voice" ? "voice" : "source"); }
      setSoundPop({ id, x, y });
    },
    openVoice: (id) => {
      const c = findClip(pref.current, id)?.clip;
      // 촬영 클립 [원본 소리] → 원본 소리 설정 (고른 클립 중 하나면 고른 클립 모두)
      if (c && c.type !== "voice") {
        if (!(selected.length > 1 && selected.includes(id))) setSelected([id]);
        setPanel("source");
        return;
      }
      setSelected([id]);
      setPanel("voice");
    },
    openVisual: (id) => {
      setSelected([id]);
      openLib("mine");
    },
    // 상세 편집 — 촬영 영상 단어의 시작·끝 (앞뒤 단어와 클립 앞뒤 경계도 따라간다)
    setWordTime: (clipId, i, s, e) => {
      change((p) => {
        const c = findClip(p, clipId)?.clip;
        const w = c?.words?.[i];
        if (!c || !w || !c.src) return;
        if (!w.o) w.o = [w.s, w.e];
        w.s = s;
        w.e = e;
        const prev = c.words![i - 1], next = c.words![i + 1];
        if (prev && prev.e > s) prev.e = s;
        if (next && next.s < e) next.s = e;
        if (i === 0 && s < c.src.s) c.src.s = s;
        if (i === c.words!.length - 1 && e > c.src.e) c.src.e = e;
      });
    },
    resetWordTime: (clipId, i) => {
      change((p) => {
        const w = findClip(p, clipId)?.clip.words?.[i];
        if (!w?.o) return;
        [w.s, w.e] = w.o;
        delete w.o;
      });
      say("처음 받아쓴 자리로 되돌렸어요");
    },
    playWord: (clipId, i) => {
      const f = findClip(pref.current, clipId);
      if (!f) return;
      const t = wordTimes(f.clip, pref.current.settings).find((x) => x.i === i);
      if (!t) return;
      seekClip(clipId, t.s);
      keepWordOnPlay.current = true;
      setTimeout(() => player.current?.play(), 30);
      const ms = ((t.e - t.s) * 1000) / Math.max(0.1, rate || 1);
      setTimeout(() => player.current?.pause(), 30 + ms);
    },
    openLayer: (id) => {
      setSelLayer(id);
      setPanel("layer");
      // 미리보기도 그 자리로 — 단어 구간이면 그 단어 시작, 아니면 시작 클립 처음 (넣은 사진·글자가 바로 보이게)
      const l = (pref.current.layers || []).find((x) => x.id === id);
      const f = l ? findClip(pref.current, l.from) : null;
      if (!l || !f) return;
      player.current?.pause();
      const t = typeof l.w0 === "number" ? wordTimes(f.clip, pref.current.settings).find((x) => x.i === l.w0) : null;
      seekClip(l.from, t ? t.s + 0.02 : 0.02);
    },
    openTiming: (id, x, y) => {
      if (!(selected.length > 1 && selected.includes(id))) setSelected([id]);
      // 오른쪽 '속도·길이' 칸은 없앴다 — 목소리 칩과 같은 메뉴 (볼륨·빠르기·길이)를 시간 자리에
      const r = document.querySelector(`[data-clip="${id}"] [data-cliptime]`)?.getBoundingClientRect();
      setSoundScope("one");
      const tc = findClip(pref.current, id)?.clip; // 시간·빠르기도 오른쪽 속성 칸에 그 클립 목소리·소리 칸 (2026-11-07)
      if (tc) { if (tc.type === "voice") setVoiceMe(false); setPanel(tc.type === "voice" ? "voice" : "source"); }
      setSoundPop({ id, x: x ?? (r ? r.left - 200 : 400), y: y ?? (r ? r.bottom + 6 : 300), lenOnly: true });
    },
    openMedia: (id, x, y) => {
      setSelected([id]);
      setMedia({ kind: "clip", id, x, y });
      setVisualClip(id);
      setPanel("visual");
    },
    setSource: (id, patch, first) => change((p) => {
      const c = findClip(p, id)?.clip;
      if (!c) return;
      if ("muted" in patch) c.muted = patch.muted || undefined;
      if ("volume" in patch) c.volume = patch.volume === undefined || Math.abs(patch.volume - 1) < 0.001 ? undefined : +patch.volume.toFixed(2);
    }, first),
    toggleMute: (id) => change((p) => {
      const c = findClip(p, id)?.clip;
      if (c) c.muted = !c.muted;
    }),
    // 클립 끌어 옮기기 — 옮기는 클립들은 목록 순서대로 붙여서 대상 클립 앞/뒤에 (빈 씬은 지운다, 첫 씬은 남긴다)
    moveClips: (ids, targetId, before) => {
      if (ids.includes(targetId)) return;
      change((p) => {
        const order = flatten(p).items.map((x) => x.clip.id);
        const want = order.filter((id) => ids.includes(id));
        const moved: Clip[] = [];
        for (const id of want) {
          const f = findClip(p, id);
          if (!f) continue;
          moved.push(f.clip);
          f.scene.clips.splice(f.idx, 1);
        }
        const t = findClip(p, targetId);
        if (!t || !moved.length) return;
        t.scene.clips.splice(before ? t.idx : t.idx + 1, 0, ...moved);
        p.scenes = p.scenes.filter((sc, i) => sc.clips.length || i === 0);
      });
      setSelected(ids);
      // 파란 테두리(재생 위치)도 옮긴 클립으로 — 옮긴 클립 중 맨 앞 클립의 처음으로
      const first = flatten(pref.current).items.find((x) => ids.includes(x.clip.id));
      if (first) {
        player.current?.pause();
        seekClip(first.clip.id, 0.01);
      }
      say(ids.length > 1 ? `클립 ${ids.length}개를 옮겼어요` : "클립을 옮겼어요");
    },
    // 클립 사이 [+ 새 클립] — 앞 클립 뒤(= 이 클립 앞)에 글 클립 넣기 창
    newClipBefore: (id, kind) => {
      const it = flatten(pref.current).items;
      const k = it.findIndex((x) => x.clip.id === id);
      if (k > 0) setSelected([it[k - 1].clip.id]);
      setNewKind(kind);
      setDialog("addText");
    },
    sceneBreak: (id) => {
      change((p) => {
        const f = findClip(p, id);
        if (!f || f.idx === 0) return;
        const moved = f.scene.clips.splice(f.idx);
        const si = p.scenes.indexOf(f.scene);
        p.scenes.splice(si + 1, 0, { id: uid(), clips: moved });
      });
      say("새 씬을 만들었어요");
    },
    // 씬 합치기 — 이 씬의 클립을 바로 위(클립이 있는) 씬 끝에 붙인다. 이름은 위 씬 것 (2026-10-19 사장님)
    sceneMergeUp: (sceneId) => {
      let ok = false;
      change((p) => {
        const si = p.scenes.findIndex((x) => x.id === sceneId);
        let ti = si - 1;
        while (ti >= 0 && !p.scenes[ti].clips.length) ti--;
        if (si <= 0 || ti < 0) return;
        p.scenes[ti].clips.push(...p.scenes[si].clips);
        p.scenes.splice(ti + 1, si - ti); // 사이의 빈 씬도 함께 없앤다
        ok = true;
      });
      say(ok ? "위 씬과 합쳤어요 (Ctrl+Z 로 되돌리기)" : "합칠 위 씬이 없어요");
    },
    renameScene: (sceneId, title) => {
      const t = String(title || "").replace(/\s+/g, " ").trim().slice(0, 30);
      const cur = pref.current.scenes.find((x) => x.id === sceneId);
      if (!cur || (cur.title || "") === t) return;
      change((p) => {
        const sc = p.scenes.find((x) => x.id === sceneId);
        if (sc) sc.title = t || undefined;
      });
    },
    play: (id) => {
      seekClip(id);
      setTimeout(() => player.current?.play(), 50);
    },
    stop: () => player.current?.pause(),
    // 단어 단추 막대 ✂ ⧉ 📋 — 고른 단어를 (Ctrl+X·C·V 와 같다). 단어를 안 골랐으면 클립을
    cutClip: (id) => {
      if (selWord?.clip === id) {
        if (copyWords()) deleteWords();
        return;
      }
      const c = findClip(pref.current, id)?.clip;
      if (!c) return;
      clipboard.current = [structuredClone(c)];
      lastCopy.current = "clips";
      actions.removeClip([id]);
    },
    copyClip: (id) => {
      if (selWord?.clip === id) {
        copyWords();
        return;
      }
      const c = findClip(pref.current, id)?.clip;
      if (!c) return;
      clipboard.current = [structuredClone(c)];
      lastCopy.current = "clips";
      say("클립을 복사했어요");
    },
    pasteAfter: (id) => {
      // 마지막에 복사한 것 — 단어면 고른 단어 뒤에, 클립이면 이 클립 뒤에
      if (lastCopy.current === "words" && wordClip.current) return pasteWords();
      if (!clipboard.current.length) return say("먼저 복사하세요");
      insertAfter(clipboard.current.map((x) => ({ ...structuredClone(x), id: uid() })), id);
      say("붙여넣었어요");
    },
    canPaste: () => (lastCopy.current === "words" ? Boolean(wordClip.current) : clipboard.current.length > 0),
    insert: (kind) => {
      // 단어를 골랐으면 그 단어(Ctrl 로 여러 개면 첫 단어~끝 단어) 동안만
      const is = wordIs();
      wordPick.current = selWord && is.length ? { clip: selWord.clip, w0: is[0], w1: is[is.length - 1] } : null;
      if (kind === "title") return addTextLayer();
      if (kind === "sticker") { setStickerTarget(""); return setPanel("sticker"); } // 단어를 골랐으면 그 말 할 때만
      // 이 클립(고른 클립) 화면 위에 사진·영상 올리기 — 자료 칸을 그 탭으로
      setOverlayTarget("");
      openLib(kind, true);
    },
    /**
     * 원본 영상 클립에 AI 목소리 넣기 — 영상은 화면으로, 원본 소리는 그대로 깔리고 ([원본 소리] 칩), 길이는 영상 구간에 맞춘다.
     * (말소리가 있던 클립도 같다. Ctrl+Z 로 원래대로)
     */
    addAiVoice: (clipId, text) => {
      const t = text.replace(/\s+/g, " ").trim();
      if (!t) return;
      change((p) => {
        const c = findClip(p, clipId)?.clip;
        if (!c?.src) return;
        const len = clipDuration(c, p.settings);
        const a = p.assets[c.src.asset];
        const orig = c.muted ? 0 : c.volume ?? 1;
        c.type = "voice";
        c.visual = { asset: c.src.asset, s: c.src.s };
        c.visualVolume = a?.hasAudio === false || orig <= 0 ? undefined : orig;
        c.fitLen = +len.toFixed(2);
        c.text = t;
        c.words = t.split(" ").map((w) => ({ w, s: 0, e: 0 }));
        c.voice = null;
        delete c.src;
        delete c.cuts;
        delete c.speed;
        delete c.curve;
        delete c.volume;
        delete c.muted;
        delete c.subText;
      });
      setSelected([clipId]);
      revoice([clipId]);
      say("AI 목소리를 넣었어요 · 영상 소리 크기는 썸네일을 눌러 [볼륨 조절]에서 바꿔요");
    },
    // 문장 끝 [..] — AI 목소리를 다 읽고 쉬는 시간 (빠르기를 바꿔도 그대로)
    setPad: (ids, sec) => {
      change((p) => {
        for (const id of ids) {
          const c = findClip(p, id)?.clip;
          if (c) c.pad = sec > 0 ? sec : undefined;
        }
      });
      const who = ids.length > 1 ? `클립 ${ids.length}개 모두 ` : "";
      say(sec > 0 ? `${who}다 읽고 ${sec}초 쉬어요` : `${who}쉬지 않고 바로 다음 클립으로 가요`);
    },
    pickSub: (id) => {
      if (!(selected.length > 1 && selected.includes(id))) actions.selectClip(id, false); // 여러 개 체크해 둔 클립 중 하나면 체크 그대로 ([선택 클립 적용])
      setSubClip(id);
      setSelLayer("");
      setSubPick({ clipId: id, n: Date.now() });
      focusTextBasic(); // 자막을 누르면 [속성 › 기본]부터 — 전에 보던 템플릿 칸이 남지 않게 (2026-12-23 사장님 "클릭을 하면 속성이 나와야지")
      setPanel("subtitle");
    },
    toggleVisualLock: (id) => change((p) => { const c = findClip(p, id)?.clip; if (c) { if (c.vlock) delete c.vlock; else c.vlock = true; } }),
    // 메인텍스트 아이콘 — 메뉴는 그대로 띄우고, 오른쪽 칸도 [텍스트](이 클립 메인텍스트 속성)로 (2026-10-25 사장님)
    openSubMenu: (id, x, y) => { setMedia(null); actions.pickSub?.(id); setQuick({ kind: "sub", id, x, y }); },
    // 화면전환 칩 — 메뉴는 그대로 띄우고, 오른쪽 칸도 이 화면전환 속성으로 (2026-11-07 사장님: "화면전환 클릭하면 우측 속성에 화면전환 나와야 함")
    openTransMenu: (id, x, y) => { setMedia(null); setTransSel([]); setTransClip(id); setPanel("trans"); setQuick({ kind: "trans", id, x, y }); },
    toggleTrans: (id) => {
      setMedia(null);
      setQuick(null);
      const base = transSel.length ? transSel : panel === "trans" && transClip ? [transClip] : [];
      const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
      setTransSel(next);
      if (next.length) { setTransClip(next.includes(id) ? id : next[next.length - 1]); setPanel("trans"); }
      if (next.length > 1) say(`화면전환 ${next.length}곳을 골랐어요 — 전환·길이를 고르면 함께 바뀌어요`);
    },
    openTrans: (id, add) => {
      setTransSel([]);
      if (add) change((p) => { const c = findClip(p, id)?.clip; if (c && !c.trans) c.trans = { ...TRANS_DEFAULT }; });
      setTransClip(id);
      setPanel("trans");
    },
    addCut: (id, g) => {
      change((p) => {
        const c = findClip(p, id)?.clip;
        if (!c?.src) return;
        c.cuts = [...(c.cuts || []), g].sort((x, y) => x.s - y.s);
      });
      say(`쉼 ${(g.e - g.s).toFixed(1)}초를 줄였어요 (다시 누르면 원래대로)`);
    },
    restoreCut: (id, i) => {
      change((p) => {
        const c = findClip(p, id)?.clip;
        if (!c?.cuts) return;
        if (i === "all") delete c.cuts;
        else {
          c.cuts = c.cuts.filter((_, k) => k !== i);
          if (!c.cuts.length) delete c.cuts;
        }
      });
      say(i === "all" ? "줄인 무음을 원래대로 돌렸어요" : "무음 한 곳을 원래대로 돌렸어요");
    },
    editSub: (id, text) => {
      change((p) => {
        const c = findClip(p, id)?.clip;
        if (!c) return;
        // 줄 안의 띄어쓰기만 정리하고, 직접 넣은 줄바꿈(엔터)은 남긴다
        const t = text === null ? null : text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
        if (t === null || (c.type !== "silence" && t === clipText(c)) || (c.type === "silence" && !t)) delete c.subText;
        else c.subText = t;
      });
      say(text === null ? "말한 그대로 자막을 보여 줘요" : "자막을 바꿨어요 (목소리는 그대로예요)");
    },
    // 말한 내용 고치기 — 자동 자막이 잘못 알아들었을 때. 단어 칸을 새 글로 바꾸고 단어 시각을 실제 말소리에 다시 맞춘다 (PC에서, 무료)
    editSpoken: async (id, text) => {
      const t = text.replace(/\s+/g, " ").trim();
      const c0 = findClip(pref.current, id)?.clip;
      if (!c0?.src || c0.type !== "source") return;
      if (!t) return say("말한 내용을 적어 주세요");
      if (!b.realign) return say("앱을 껐다 켜 주세요 (말한 내용 고치기 기능을 새로 연결해요)");
      setWork({ title: "단어 시각을 말소리에 맞추는 중… (PC에서)" });
      try {
        const before = (c0.words || []).map((w) => w.w);
        const [r] = await b.realign(pref.current, [{ id, asset: c0.src.asset, s: c0.src.s, e: c0.src.e, text: t }]);
        if (!r?.words?.length) return say("단어 시각을 맞추지 못했어요");
        change((p) => {
          const c = findClip(p, id)?.clip;
          if (!c) return;
          c.words = r.words; // 지운 단어 표시는 새로 시작 (글이 바뀌었으니)
          c.text = t;
          delete c.subText;
        });
        setSelWord(null);
        say("말한 내용을 고쳤어요 — 단어 칸·자막이 함께 바뀌었어요");
        // 받아쓰기 낱말장 — 바뀐 낱말을 찾아 "다음에도 이렇게 고칠까요?" (회의 3-18)
        const pairs = changedWords(before, t.split(" "));
        if (pairs.length && b.sttWords) setLearn(pairs.map((x) => ({ ...x, on: true })));
      } catch (e) {
        say(errText(e));
      } finally {
        setWork(null);
      }
    },
  };

  /** 클립 합치기 — 같은 영상의 이어진 구간이거나 글 클립끼리 */
  const mergeClips = (ids: string[]) => {
    const p0 = pref.current;
    const order = flatten(p0).items.map((x) => x.clip.id).filter((x) => ids.includes(x));
    if (order.length < 2) return say("합칠 클립을 두 개 이상 골라 주세요 (카드 왼쪽 네모 칸)");
    const clips = order.map((id) => findClip(p0, id)!.clip);
    const allVoice = clips.every((c) => c.type === "voice");
    const allSrc = clips.every((c) => c.type !== "voice" && c.src && c.src.asset === clips[0].src!.asset);
    if (!allVoice && !allSrc) return say("글 클립끼리, 또는 같은 영상의 클립끼리만 합칠 수 있어요");
    if (allSrc) {
      for (let i = 1; i < clips.length; i++) if (Math.abs(clips[i].src!.s - clips[i - 1].src!.e) > 0.3) return say("이어진 구간끼리만 합칠 수 있어요");
    }
    // 나눴던 목소리 클립을 다시 합치면 — 같은 소리 파일에서 이어지는 구간이라 다시 만들지 않고 붙인다 (2026-10-20)
    const sameVoice = allVoice && clips.every((c, i) => c.voice && (!i || (c.voice.file === clips[0].voice!.file && Math.abs((Number(c.voice.o) || 0) - (Number(clips[i - 1].voice!.o) || 0) - clips[i - 1].voice!.duration) < 0.002)));
    change((p) => {
      const first = findClip(p, order[0])!;
      const c = first.clip;
      const rest = order.slice(1).map((id) => findClip(p, id)!.clip);
      if (allVoice && sameVoice) {
        let off = c.voice!.duration;
        const words = [...(c.words || [])];
        for (const r of rest) {
          for (const w of r.words || []) words.push({ ...w, s: +(w.s + off).toFixed(3), e: +(w.e + off).toFixed(3) });
          off += r.voice!.duration;
        }
        const last = rest[rest.length - 1];
        c.words = words;
        c.text = words.filter((w) => !w.del).map((w) => w.w).join(" ");
        c.voice = { ...c.voice!, duration: +off.toFixed(3), ng: last.voice!.ng };
        if (!c.voice.ng) delete c.voice.ng;
        if (last.pad) c.pad = last.pad;
        else delete c.pad;
      } else if (allVoice) {
        c.text = [clipText(c), ...rest.map(clipText)].filter(Boolean).join(" ");
        c.words = c.text.split(/\s+/).filter(Boolean).map((w) => ({ w, s: 0, e: 0 }));
        c.voice = null;
      } else {
        c.type = "source";
        c.words = [...(c.words || []), ...rest.flatMap((r) => r.words || [])];
        c.text = (c.words || []).map((w) => w.w).join(" ");
        c.src = { ...c.src!, e: rest[rest.length - 1].src!.e };
      }
      for (const sc of p.scenes) sc.clips = sc.clips.filter((x) => !order.slice(1).includes(x.id));
    });
    setSelected([order[0]]);
    if (allVoice && !sameVoice) revoice([order[0]]);
    say("클립을 합쳤어요");
  };

  /* ── 자동 자막 — 녹화·촬영 영상 클립의 말소리를 글로 (지금 클립은 그대로, 글만 채움). 소리만 서버로, AI 비용 있음 ── */
  const [bgSub, setBgSub] = useState<{ title: string; frac: number | null } | null>(null);
  const bgStop = useRef(false);
  const autoSub = async (ids: string[], bg = false) => {
    if (!b.transcribeClips) return say("앱을 껐다 켜 주세요 (자동 자막 기능을 새로 연결해요)");
    const targets = ids
      .map((id) => findClip(pref.current, id)?.clip)
      .filter((c): c is Clip => Boolean(c && c.type === "source" && c.src))
      .map((c) => ({ id: c.id, asset: c.src!.asset, s: c.src!.s, e: c.src!.e }));
    setDialog("");
    if (!targets.length) return say("받아쓸 클립이 없어요 (녹화·촬영 영상 클립만 돼요)");
    // bg: 화면을 막지 않고 뒤에서 — 영상은 바로 보고, 위쪽 작은 띠에 진행 · [그만]
    if (bg) {
      bgStop.current = false;
      setBgSub({ title: "자막 만드는 중…", frac: null });
      subLock.current = () => say("자막을 만드는 중이에요 — 끝나면 고칠 수 있어요 (필요 없으면 위쪽 [그만])");
    } else setWork({ title: "말소리를 글로 바꾸는 중…" });
    const off = b.onProgress((t, f) => (bg ? setBgSub({ title: t, frac: typeof f === "number" ? f : null }) : setWork({ title: t, frac: typeof f === "number" ? f : null })));
    try {
      const r = await b.transcribeClips(pref.current, targets);
      subLock.current = null;
      if (bg && bgStop.current) return;
      let n = 0;
      let made = 0;
      const whole = mode === "timeline";
      change((p) => {
        // 처음 만드는 자막이면 한 줄씩 짧게
        if (whole && !p.recCaps?.length && !p.scenes.some((s) => s.clips.some((c) => c.words?.length))) { p.settings.subtitle.length = "short"; p.settings.subtitle.maxLines = 1; }
        for (const x of r) {
          const g = x.words.length ? findClip(p, x.id) : null;
          if (!g || !g.clip.src) continue;
          const c = g.clip;
          // 레이어별 녹화 클립 — 말소리가 없는데 받아쓰기가 지어낸 글("한글자막 by …" 등)은 버리고 녹화 자막만 둔다 (2026-12-24)
          if (p.recCaps?.length && (!p.recCam || c.src!.asset === p.recCam.base)) {
            const dur = Math.max(0.5, c.src!.e - c.src!.s);
            if (/한글\s*자막|시청해\s*주셔서\s*감사|구독과\s*좋아요|자막\s*제공|MBC\s*뉴스/.test(x.text) || x.words.length / dur < 0.25) continue;
          }
          n++;
          c.sub = true;
          delete c.subText;
          // 컷편집 — "어·음" 같은 군말은 자막에서만 뺀다
          if (whole && !p.recCaps?.length) {
            const talk = (w: { w: string }) => !/^(어+|음+|으+음+|흠+|에+)[.,…~]*$/.test(w.w);
            x.words = x.words.filter(talk);
            x.sents = x.sents?.map((q) => { const ws = q.words.filter(talk); return { ...q, words: ws, text: ws.map((w) => w.w).join(" ") }; }).filter((q) => q.words.length);
            delete c.subCut;
          }
          const sents = x.sents && x.sents.length ? x.sents : [{ text: x.text, s: c.src!.s, e: c.src!.e, words: x.words }];
          // 문장마다 클립 하나 (브루처럼) — 첫 문장은 원래 클립, 나머지는 새 클립. 구간은 빈틈없이 이어진다
          const { s: S, e: E } = c.src!;
          const cut = sents.map((st, i) => (i === 0 ? S : Math.max(sents[i - 1].e, st.s - 0.08)));
          const pieces = sents.map((st, i) => {
            const s = cut[i], e = i + 1 < sents.length ? cut[i + 1] : E;
            const piece: Clip = i === 0 ? c : { ...structuredClone(c), id: uid() };
            piece.src = { ...c.src!, s, e };
            piece.words = st.words.map((w) => ({ ...w, s: Math.max(s, w.s), e: Math.min(e, w.e) }));
            piece.text = st.text;
            return piece;
          });
          if (pieces.length > 1) splitExtras(structuredClone(c), pieces);
          // 레이어별 녹화 — 녹화 때 메인텍스트에 나온 글을 그 문장 클립의 자막으로 (2026-12-24)
          if (p.recCaps?.length && (!p.recCam || c.src!.asset === p.recCam.base)) for (const pc of pieces) {
            const mid = (pc.src!.s + pc.src!.e) / 2;
            let cap = "";
            for (const x of p.recCaps) if (x.t <= mid) cap = x.text;
            if (cap) pc.subText = cap; else delete pc.subText;
          }
          g.scene.clips.splice(g.idx + 1, 0, ...pieces.slice(1));
          const lastId = pieces[pieces.length - 1].id;
          if (lastId !== c.id) for (const l of p.layers || []) if (l.to === c.id) l.to = lastId;
          made += pieces.length;
        }
        if (whole && !p.recCaps?.length) { const had = new Set(r.map((x) => x.id)); chopByCells(p, p.scenes.flatMap((q) => q.clips).filter((c) => had.has(c.id) || !pref.current.scenes.some((q) => q.clips.some((o) => o.id === c.id))).map((c) => c.id)); }
        if (n) p.settings.subtitle.on = true; // 자동 자막을 만들면 미리보기 아래에 바로 보이게
      });
      setSelected([]);
      setSelWord(null);
      // 녹화 대본(프롬프터)이 있으면 — 받아쓴 낱말 중 대본과 거의 같은 것만 대본 글자로 (따로 되돌릴 수 있게 한 번 더)
      const script = pref.current.recScript;
      let fixedN = 0;
      if (script) {
        const ss = scriptSentences(script);
        change((p) => {
          delete p.recScript;
          for (const sc of p.scenes) for (const c of sc.clips) {
            if (c.type !== "source" || !c.words?.length) continue;
            const r = fixByScript(c.words, ss);
            if (!r.fixed) continue;
            c.words = r.words;
            c.text = r.words.filter((w) => !w.del).map((w) => w.w).join(" ");
            fixedN += r.fixed;
          }
        });
      }
      say(n ? `자막을 만들었어요${whole ? " — 텍스트마다 영상도 나눴어요" : ` — 문장마다 나눠 클립 ${made}개`}${fixedN ? ` · 대본으로 낱말 ${fixedN}개를 고쳤어요 (밑줄, 되돌리기 Ctrl+Z)` : ""}` : "말소리를 찾지 못했어요");
    } catch (e) {
      say(errText(e));
    } finally {
      off();
      subLock.current = null;
      if (bg) setBgSub(null);
      else setWork(null);
    }
  };
  // 오디오로 편집하기·녹화 — 처음 열면 받아쓰기를 바로 (한 번만, 2026-10-20). 2026-10-28: 화면을 막지 않고 뒤에서
  const stopBgSub = () => {
    bgStop.current = true;
    subLock.current = null;
    setBgSub(null);
    say("자막 만들기를 멈췄어요 — 영상은 통째로 한 클립이에요. 필요하면 [자동 자막 만들기]");
  };
  const autoOnce = useRef(false);
  /** 녹화 뒤 — 텍스트 편집(받아쓰기부터) / 타임라인 편집(바로) 고르는 창 (2026-12-24 사장님 "녹화하고 나면 선택할 수 있게") */
  const [afterRec, setAfterRec] = useState(false);
  const [aiScope, setAiScope] = useState<"all" | "sel">("all");
  const [afterRecKeep, setAfterRecKeep] = useState(false);
  const startTextAfterRec = () => {
    const ids = pref.current.scenes.flatMap((s) => s.clips).filter((c) => c.type === "source" && c.src && !c.words?.length).map((c) => c.id);
    if (ids.length) setTimeout(() => void autoSub(ids, true), 300);
  };
  /** 타임라인으로 바로 — 받아쓰기는 안 하고, 레이어별 녹화에서 쓴 메인텍스트가 있으면 그 글이 바뀐 자리마다 클립을 나눠 자막으로 */
  const recCapsToClips = (p: Project) => {
    const caps = (p.recCaps || []).slice().sort((a, b2) => a.t - b2.t);
    if (!caps.length) return;
    for (const sc of p.scenes) {
      for (let i = 0; i < sc.clips.length; i++) {
        const c = sc.clips[i];
        if (c.type !== "source" || !c.src || c.words?.length || (p.recCam && c.src.asset !== p.recCam.base)) continue;
        const { s: S, e: E } = c.src;
        const cuts = [S, ...caps.map((x) => x.t).filter((t) => t > S + 0.3 && t < E - 0.3), E];
        const pieces: Clip[] = [];
        for (let k = 0; k + 1 < cuts.length; k++) {
          const pc: Clip = k === 0 ? c : { ...structuredClone(c), id: uid() };
          pc.src = { ...c.src, s: cuts[k], e: cuts[k + 1] };
          const mid = (cuts[k] + cuts[k + 1]) / 2;
          let cap = "";
          for (const x of caps) if (x.t <= mid) cap = x.text;
          if (cap) { pc.subText = cap; pc.sub = true; } else delete pc.subText;
          pieces.push(pc);
        }
        sc.clips.splice(i + 1, 0, ...pieces.slice(1));
        const lastId = pieces[pieces.length - 1].id;
        if (lastId !== c.id) for (const l of p.layers || []) if (l.to === c.id) l.to = lastId;
        i += pieces.length - 1;
      }
    }
    p.settings.subtitle.on = true;
  };
  // 프로젝트를 열면 — 적어 둔 편집 방식으로. 없는 예전 프로젝트는 지금 보던 방식으로 고정 (녹화 뒤 고르기를 기다리는 중이면 그 뒤에)
  useEffect(() => {
    if (afterRec || project.autoSubOnOpen) return;
    if (project.editMode) { if (mode !== project.editMode) setMode(project.editMode, true); return; }
    change((p) => { p.editMode = mode; }, false);
  }, [project.editMode, project.autoSubOnOpen, afterRec]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickAfterRec = (m: "text" | "timeline") => {
    setAfterRec(false);
    if (afterRecKeep) { try { localStorage.setItem("studioVideo.afterRec", m); } catch {} }
    change((p) => { p.editMode = m; }, false);
    setMode(m, true);
    if (m === "text") startTextAfterRec();
    else if (pref.current.recCaps?.length) { change((p) => recCapsToClips(p), false); say("녹화한 영상을 타임라인으로 가져왔어요"); }
    else startTextAfterRec(); // 일반 녹화(영상 한 개) — 타임라인에서도 바로 말소리를 받아써 자막·문장 나누기 (2026-12-24 사장님 "텍스트 자동분석 해줘야지")
  };
  useEffect(() => {
    if (autoOnce.current || !project.autoSubOnOpen) return;
    autoOnce.current = true;
    change((p) => { delete p.autoSubOnOpen; });
    if (project.method !== "record") return startTextAfterRec(); // 오디오로 편집하기 — 고를 때 이미 정했다
    let keep: string = startEdit || ""; // 컷편집·텍스트편집 메뉴 안에서 녹화했으면 묻지 않고 그 방식으로
    if (!keep) try { keep = localStorage.getItem("studioVideo.afterRec") || ""; } catch {}
    // 녹화하면 먼저 묻는다 — [타임라인 편집] · [텍스트 편집] (2026-12-24 사장님 "먼저 물어봐야지"). [다음부터 바로]를 켰을 때만 묻지 않는다
    if (keep === "text" || keep === "timeline") { setTimeout(() => pickAfterRec(keep as "text" | "timeline"), 0); return; }
    setAfterRec(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── 자막 시각 맞추기 — 글은 그대로, 단어 시각만 실제 말소리에 다시 맞춘다 (PC에서, 무료). 지운 단어는 그대로 ── */
  const realignSubs = async () => {
    if (!b.realign) return say("앱을 껐다 켜 주세요 (자막 시각 맞추기 기능을 새로 연결해요)");
    const items = flatten(pref.current).items
      .filter((x) => x.clip.type === "source" && x.clip.src && x.clip.words?.length)
      .map((x) => ({ id: x.clip.id, asset: x.clip.src!.asset, s: x.clip.src!.s, e: x.clip.src!.e, text: x.clip.words!.map((w) => w.w).join(" ") }));
    if (!items.length) return say("맞출 자막이 없어요 (먼저 자동 자막을 만들어 주세요)");
    setWork({ title: "자막 시각을 맞추는 중… (PC에서)" });
    const off = b.onProgress((t, f) => setWork({ title: t, frac: typeof f === "number" ? f : null }));
    try {
      const r = await b.realign(pref.current, items);
      let n = 0;
      change((p) => {
        for (const x of r) {
          const c = findClip(p, x.id)?.clip;
          if (!c?.words || x.words.length !== c.words.length) continue;
          c.words = x.words.map((w, i) => (c.words![i].del ? { ...w, del: true } : w));
          n++;
        }
      });
      say(n ? `자막 시각을 맞췄어요 (클립 ${n}개)` : "맞출 자막이 없어요");
    } catch (e) {
      say(errText(e));
    } finally {
      off();
      setWork(null);
    }
  };

  /* ── 무음 줄이기 — 클립 안의 쉬는 곳을 건너뛴다 (클립 수는 그대로, 길이만 줄어든다). PC에서 말소리 구간을 찾아서 (무료) ──
     잘린 곳은 clip.cuts 에 적고, 영상·소리·자막 단어 시각이 모두 keepRanges 로 같이 당겨진다 (자막이 흐트러지지 않게) */
  const [runs, setRuns] = useState<Record<string, { s: number; e: number }[]> | null>(null);
  const [silScope, setSilScope] = useState<"all" | "selected">("all");
  const [silMin, setSilMin] = useState(0.5);
  const SIL_PAD = 0.15; // 말 앞뒤로 남기는 여유
  /** "음·어" 같은 군말 — 컷편집 [무음·군말 삭제]에서 같이 뺄 자리. null = 아직 안 찾음 */
  const [ums, setUms] = useState<Record<string, { s: number; e: number }[]> | null>(null);
  const [umPick, setUmPick] = useState<string[]>([]); // 회원이 듣고 고른 것 ("자료:초")
  const umsOf = (c: Clip) => (c.src && ums?.[c.src.asset] ? ums[c.src.asset].filter((u) => umPick.includes(`${c.src!.asset}:${u.s}`) && u.e > c.src!.s && u.s < c.src!.e) : []);
  /** 짧은 소리 들어 보기 — 앞뒤 0.7초 */
  const umTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hearUm = (at: number, len: number) => {
    if (umTimer.current) clearTimeout(umTimer.current);
    player.current?.seek(Math.max(0, at - 0.7));
    setTimeout(() => player.current?.play(), 60);
    umTimer.current = setTimeout(() => player.current?.pause(), 1500 + len * 1000);
  };
  const cutsFor = (c: Clip, min: number): { s: number; e: number }[] => {
    const cs = gapsFor(c, min), mine = umsOf(c).filter((u) => !cs.some((g) => g.s <= u.s + 0.02 && g.e >= u.e - 0.02)); // 짧게 쉰 사이의 군말 — 그 소리만
    return [...cs, ...mine.map((u) => ({ s: +Math.max(c.src!.s, u.s - 0.05).toFixed(3), e: +Math.min(c.src!.e, u.e + 0.05).toFixed(3) }))].sort((x, y) => x.s - y.s);
  };
  const gapsFor = (c: Clip, min: number) => {
    // 군말은 말이 아닌 것으로 — 앞뒤 쉼과 이어져 한 번에 빠진다
    const um = umsOf(c), sp = c.src && runs ? runs[c.src.asset]?.flatMap((r) => { let xs = [r]; for (const u of um) xs = xs.flatMap((x) => (u.e <= x.s || u.s >= x.e ? [x] : [{ s: x.s, e: u.s }, { s: u.e, e: x.e }].filter((q) => q.e - q.s > 0.08))); return xs; }) : null;
    if (!c.src || !sp) return [];
    const { s: S, e: E } = c.src;
    // 쉬는 곳은 영상 전체에서 찾고 클립에 걸친 만큼 자른다 — 클립 경계(녹화 세팅이 바뀐 곳)에 걸친 쉼,
    //  말소리가 하나도 없는 클립도 같이 줄어든다 (2026-12-24 사장님 "무음이 있는데 무음이 줄지 않음")
    const r0 = [...sp].sort((x, y) => x.s - y.s);
    if (!r0.length) return []; // 영상 전체에 말이 없으면 건드리지 않는다
    const gaps = [{ s: -Infinity, e: r0.length ? r0[0].s : Infinity }, ...r0.slice(1).map((r, i) => ({ s: r0[i].e, e: r.s })), ...(r0.length ? [{ s: r0[r0.length - 1].e, e: Infinity }] : [])];
    return gaps
      .filter((g) => g.e - g.s >= min)
      .map((g) => ({ s: g.s + SIL_PAD, e: g.e - SIL_PAD }))
      .map((g) => ({ s: +Math.max(S, g.s).toFixed(3), e: +Math.min(E, g.e).toFixed(3) }))
      .filter((g) => g.e - g.s > 0.05);
  };
  const openSilence = async () => {
    const assets = [...new Set(flatten(pref.current).items.filter((x) => x.clip.type === "source" && x.clip.src).map((x) => x.clip.src!.asset))];
    const hasOld = flatten(pref.current).items.some((x) => x.clip.type === "silence");
    if (!assets.length && !hasOld) return say("무음을 줄일 영상 클립이 없어요 (녹화·촬영 영상 클립만 돼요)");
    if (!b.speech) return say("앱을 껐다 켜 주세요 (무음 줄이기 기능을 새로 연결해요)");
    setWork({ title: "말소리 구간을 찾는 중… (PC에서)" });
    const off = b.onProgress((t, f) => setWork({ title: t, frac: typeof f === "number" ? f : null }));
    try {
      setRuns(await b.speech(pref.current, assets));
      setUms(mode === "timeline" && b.fillers ? await b.fillers(pref.current, assets).catch(() => null) : null);
      setUmPick([]);
      setSilScope(mode !== "timeline" && selected.length ? "selected" : "all");
      setDialog("silence");
    } catch (e) {
      say(errText(e));
    } finally {
      off();
      setWork(null);
    }
  };
  // 무음 원래대로 — 모든 클립에서 줄인 무음을 되돌린다 (되돌리기로 다시 줄일 수도 있다)
  const restoreAllCuts = () => {
    let n = 0;
    change((p) => {
      for (const sc of p.scenes) for (const c of sc.clips) if (c.cuts?.length) { n += c.cuts.length; delete c.cuts; }
    });
    say(n ? `줄인 무음 ${n}곳을 모두 원래대로 돌렸어요` : "줄인 무음이 없어요");
  };
  /* ── 화면전환 모두 넣기·빼기 — 첫 클립 앞은 빼고 모든 클립 사이 ── */
  const allTrans = (t: { type: string; a: number; b: number } | null) => {
    const ids = flatten(pref.current).items.slice(1).map((x) => x.clip.id);
    if (!ids.length) return say("클립이 두 개 이상 있어야 화면전환을 넣을 수 있어요");
    change((p) => {
      for (const id of ids) {
        const c = findClip(p, id)?.clip;
        if (!c) continue;
        if (t) c.trans = { ...t };
        else delete c.trans;
      }
    });
    say(t ? `모든 클립 사이(${ids.length}곳)에 화면전환을 넣었어요` : "화면전환을 모두 뺐어요");
  };
  /** 클립 하나를 남길 구간(keep, 원본 초)들로 조각낸다 — 낱말·키프레임·붙어 있던 레이어도 제 조각으로. 묶은 트랙은 mates.ts 가 이어서 */
  const chopClip = (p: Project, c: Clip, keep: { s: number; e: number }[], keepCuts = false): Clip[] => {
    const from = structuredClone(c), before = keepRanges(from);
    const locOf = (t: number) => { let a = 0; for (const r of before) { if (t >= r.e) a += r.e - r.s; else { a += Math.max(0, t - r.s); break; } } return accToLoc(from, a); };
    const pieces = keep.map((k, i): Clip => {
      const d: Clip = i ? { ...structuredClone(from), id: uid() } : c;
      d.src = { ...from.src!, s: +k.s.toFixed(3), e: +k.e.toFixed(3) };
      if (keepCuts) { const cs = (from.cuts || []).filter((g) => g.e > k.s && g.s < k.e); if (cs.length) d.cuts = cs; else delete d.cuts; } else delete d.cuts;
      // 낱말은 가운데 시각이 든 조각으로 — 빠진 곳에 걸린 낱말은 가까운 조각에
      d.words = (from.words || []).filter((w) => { const m = (w.s + w.e) / 2; let b = 0, bd = Infinity; keep.forEach((q, j) => { const x = m < q.s ? q.s - m : m > q.e ? m - q.e : 0; if (x < bd) { bd = x; b = j; } }); return b === i; })
        .map((w) => { const s = Math.min(k.e - 0.05, Math.max(k.s, w.s)); return { ...w, s, e: Math.max(s + 0.02, Math.min(k.e, w.e)) }; });
      d.text = d.words.filter((w) => !w.del).map((w) => w.w).join(" ");
      if (i) { delete d.trans; delete d.subText; }
      const off = locOf(k.s);
      if (from.kf?.length && off > 0.03) { const a = kfAt(from.kf, off, null); d.kf = [...(a ? [{ ...a, t: 0, only: from.kf[0].only }] : []), ...from.kf.filter((q) => q.t > off + 0.02).map((q) => ({ ...q, t: +(q.t - off).toFixed(3) }))]; }
      return d;
    });
    splitExtras(from, pieces);
    // 이 클립에 붙어 있던 글자·사진·음악 — 나오던 말 자리에 그대로 (묶은 트랙은 mates.ts 가 다시 깐다)
    const find = (loc: number, end: boolean) => { const t = sourceTimeAt(from, loc); let i = keep.findIndex((k) => t <= k.e + (end ? 0.001 : -0.001)); if (i < 0) i = keep.length - 1; return { id: pieces[i].id, t: +((Math.max(keep[i].s, Math.min(keep[i].e, t)) - keep[i].s) / srcSpeed(from)).toFixed(3) }; };
    for (const l of p.layers || []) {
      if (l.mate || typeof l.w0 === "number") continue;
      const F = l.from === from.id && l.ts ? find(l.ts, false) : null, T = l.to === from.id ? (typeof l.te === "number" ? find(l.te, true) : { id: pieces[pieces.length - 1].id, t: -1 }) : null;
      if (F) { l.from = F.id; if (F.t > 0) l.ts = F.t; else delete l.ts; }
      if (T) { l.to = T.id; if (T.t >= 0) l.te = T.t; else delete l.te; }
    }
    return pieces;
  };
  /** 자막 칸마다 영상도 나누기 — 텍스트와 동기화한 두 영상이 같은 자리에서 조각난다 (2026-12-25 사장님) */
  const chopByCells = (p: Project, ids?: string[]) => {
    const its = new Map(flatten(p).items.map((x) => [x.clip.id, x]));
    let n = 0;
    for (const sc of p.scenes) sc.clips = sc.clips.flatMap((c) => {
      const it = its.get(c.id);
      if (!it || (ids && !ids.includes(c.id)) || c.type !== "source" || !c.src || !c.words?.length || typeof c.subText === "string") return [c];
      const { s: S, e: E } = c.src, at = capLines(p, c, it.dur, RATIO_SIZE[p.ratio][0], RATIO_SIZE[p.ratio][1]).slice(1).map((l) => +(sourceTimeAt(c, l.s) - 0.05).toFixed(3));
      const keep: { s: number; e: number }[] = [];
      let from = S;
      for (const t of at) if (t - from > 0.15 && E - t > 0.15) { keep.push({ s: from, e: t }); from = t; }
      keep.push({ s: from, e: E });
      if (keep.length < 2) return [c];
      n += keep.length;
      return chopClip(p, c, keep, true);
    });
    return n;
  };
  /** 컷편집 — 쉰 곳·군말을 빼고 클립을 실제로 조각낸다. 묶은 트랙·자막도 같은 자리에서 (2026-12-25 사장님) */
  const chopSilence = (ids: string[], min: number) => {
    let n = 0, sec = 0;
    change((p) => {
      for (const sc of p.scenes) sc.clips = sc.clips.flatMap((c) => {
        if (c.type === "silence" && ids.includes(c.id) && !c.gap) { n++; return []; }
        if (!ids.includes(c.id) || c.type !== "source" || !c.src) return [c];
        const cuts = cutsFor(c, min);
        if (!cuts.length) return [c];
        const { s: S, e: E } = c.src, keep: { s: number; e: number }[] = [];
        let at = S;
        for (const g of [...cuts, ...(c.cuts || [])].sort((x, y) => x.s - y.s)) { if (g.s - at > 0.12) keep.push({ s: at, e: g.s }); at = Math.max(at, g.e); }
        if (E - at > 0.12) keep.push({ s: at, e: E });
        if (!keep.length) return [c];
        n += cuts.length;
        sec += cuts.reduce((a, g) => a + (g.e - g.s), 0);
        return chopClip(p, c, keep);
      });
    });
    setDialog("");
    setPicks([]);
    say(n ? `${n}곳을 잘라 냈어요 (${sec.toFixed(1)}초 짧아졌어요 · 되돌리기 Ctrl+Z)` : "잘라 낼 곳이 없어요");
  };
  const removeSilence = (ids: string[], min: number) => {
    if (mode === "timeline") return chopSilence(ids, min);
    let n = 0;
    let sec = 0;
    let old = 0;
    change((p) => {
      for (const sc of p.scenes) {
        const before = sc.clips.length;
        sc.clips = sc.clips.filter((c) => !(c.type === "silence" && ids.includes(c.id))); // 예전 "말 없는 구간" 클립
        old += before - sc.clips.length;
        for (const c of sc.clips) {
          if (!ids.includes(c.id) || c.type !== "source") continue;
          const cuts = cutsFor(c, min);
          if (cuts.length) c.cuts = cuts;
          else delete c.cuts;
          n += cuts.length;
          sec += cuts.reduce((a, g) => a + (g.e - g.s), 0);
        }
      }
    });
    setDialog("");
    say(n || old ? `무음 ${n + old}곳을 줄였어요 (${sec.toFixed(1)}초 짧아졌어요)` : "줄일 무음이 없어요");
  };

  /* ── 애셋(음악·사진·화면 글자) ── */
  const openLib = (tabName: string, overlay = false) => {
    setLibOverlay(overlay);
    if (!overlay) setOverlayTarget(""); // 그냥 연 자료 칸의 [삽입하기]는 늘 새로 올리기 (전에 바꾸던 사진이 바뀌지 않게)
    setLibTab(tabName);
    setPanel("library");
  };
  const selRange = () => {
    const ids = flatten(pref.current).items.map((x) => x.clip.id).filter((id) => selected.includes(id));
    return ids.length ? { from: ids[0], to: ids[ids.length - 1], n: ids.length } : null;
  };
  /** 붙일 범위 — 고른 클립들, 없으면 (all) 처음~끝 또는 지금 클립 */
  const rangeFor = (all: boolean) => {
    const items = flatten(pref.current).items;
    if (!items.length) return null;
    const r = selRange();
    if (r) return r;
    if (all) return { from: items[0].clip.id, to: items[items.length - 1].clip.id, n: items.length };
    const id = cur?.clip.id || items[0].clip.id;
    return { from: id, to: id, n: 1 };
  };
  // 단어를 고르고 [삽입]을 눌렀으면 — 다음에 넣는 사진·글자는 그 단어 구간에만 (브루처럼)
  const wordPick = useRef<{ clip: string; w0: number; w1: number } | null>(null);
  /** 끌어 놓은 자리 — 다음 addLayer 한 번만 (글자·말풍선·뉴스, 2026-12-25) */
  const dropAt = useRef<{ t?: number; track?: number; x?: number; y?: number } | null>(null);
  const addLayer = (l: Omit<Layer, "id" | "from" | "to">, all: boolean) => {
    const at = dropAt.current;
    dropAt.current = null;
    const wp = wordPick.current;
    wordPick.current = null;
    if (wp && l.type !== "music" && findClip(pref.current, wp.clip)) {
      const id = uid();
      change((p) => {
        p.layers = [...(p.layers || []), { ...l, id, from: wp.clip, to: wp.clip, w0: wp.w0, w1: wp.w1 } as Layer];
      });
      setSelLayer(id);
      setPanel("layer");
      say(`${l.type === "sfx" ? "효과음을" : l.sticker ? (mode === "timeline" ? "스티커를" : "그래픽을") : l.type === "image" ? "사진을" : "텍스트를"} 고른 단어 ${l.type === "sfx" ? "에" : "동안만"} 넣었어요`);
      return;
    }
    // 타임라인 편집 — 캡컷처럼 재생 막대 자리부터 3초 (효과음은 그 자리 한 번)
    if (mode === "timeline" && !all && l.type !== "music") {
      const its = flatten(pref.current).items;
      if (its.length) {
        const tot = its[its.length - 1].start + its[its.length - 1].dur;
        const s0 = Math.max(0, Math.min(at?.t ?? time, tot - 0.3));
        const sp = spanOfTimes(its, s0, Math.min(tot, s0 + 3));
        const id = uid();
        change((p) => {
          const nl = { ...l, id, from: sp.from, to: sp.to, ...(typeof at?.x === "number" && typeof at.y === "number" ? { x: at.x, y: at.y } : {}) } as Layer;
          if (sp.ts !== undefined) nl.ts = sp.ts;
          if (sp.te !== undefined) nl.te = sp.te;
          p.layers = [...(p.layers || []), nl];
          if (typeof at?.track === "number") settleTracks(p, { [id]: at.track });
        });
        setSelLayer(id);
        setPanel("layer");
        say(`${l.type === "sfx" ? "효과음을" : l.sticker ? (mode === "timeline" ? "스티커를" : "그래픽을") : l.type === "image" ? "사진을" : "텍스트를"} ${at ? "놓은" : "재생 막대"} 자리에 넣었어요 — 타임라인에서 끌어 시각·길이를 바꿀 수 있어요`);
        return;
      }
    }
    const r = rangeFor(all);
    if (!r) return say("클립을 먼저 넣어 주세요");
    const id = uid();
    change((p) => {
      p.layers = [...(p.layers || []), { ...l, id, from: r.from, to: r.to } as Layer];
    });
    setSelLayer(id);
    setPanel("layer");
    say(`${l.type === "music" ? "음악을" : l.type === "sfx" ? "효과음을" : l.sticker ? (mode === "timeline" ? "스티커를" : "그래픽을") : l.type === "image" ? "사진을" : "텍스트를"} 클립 ${r.n}개에 넣었어요`);
    // 웹 — 넣은 그래픽이 바로 보이게: 재생 막대가 클립 맨 앞(나타나기 전)이면 조금 안쪽으로 (2026-11-05 사장님: "그래픽 넣기가 안 되네")
    if ((b as { web?: boolean }).web && l.type !== "music" && l.type !== "sfx") {
      const its = flatten(pref.current).items;
      const a = its.find((x) => x.clip.id === r.from);
      const z = its.find((x) => x.clip.id === r.to) || a;
      if (a && z) {
        const s = a.start, e = z.start + z.dur;
        if (time < s + 0.8 || time >= e) setTimeout(() => player.current?.seek(Math.min(e - 0.05, s + Math.min(1, (e - s) / 2))), 60);
      }
    }
  };
  const updateLayer = (id: string, patch: Partial<Layer>) => change((p) => {
    const l = (p.layers || []).find((x) => x.id === id);
    if (l) Object.assign(l, patch);
  });
  const removeLayer = (id: string) => removeLayers([id]);
  /** 애셋 메뉴 [복사]·[자르기]로 담아 둔 것 — [붙여넣기]는 지금 클립부터 같은 클립 수만큼 (2026-12-24 사장님, 브루처럼) */
  const menuClip = useRef<{ l: Layer; span: number } | null>(null);
  const pasteLayer = (curN: number) => {
    const m = menuClip.current;
    const items = flatten(pref.current).items;
    if (!m || !items.length) return;
    const ia = Math.max(0, Math.min(items.length - 1, curN - 1));
    const ib = Math.min(items.length - 1, ia + m.span - 1);
    const id = uid();
    const nl = { ...structuredClone(m.l), id, from: items[ia].clip.id, to: items[ib].clip.id } as Layer;
    delete nl.w0; delete nl.w1; delete nl.ts; delete nl.te;
    change((p) => { p.layers = [...(p.layers || []), nl]; });
    setSelLayer(id);
    say(`클립 ${ia + 1}번${ib > ia ? `~${ib + 1}번` : ""}에 붙여 넣었어요`);
  };
  /** 여러 개 지우기 — Ctrl+클릭으로 함께 고른 것 모두 (2026-12-24 사장님). 되돌리기 한 번으로 살아난다 */
  const removeLayers = (ids0: string[]) => {
    const ids = ids0.filter((k) => !k.startsWith("__")); // 메인 화면·메인텍스트는 지우지 않는다
    if (!ids.length) return;
    setPop(null);
    change((p) => {
      // 뉴스 자막 그림은 저절로 다시 만들어지니 — 지운 것을 기억해 둔다 (2026-12-24 사장님)
      const nw = (p.layers || []).filter((x) => ids.includes(x.id) && x.news).map((x) => x.id);
      if (nw.length && p.settings.news) p.settings.news = { ...p.settings.news, hidden: [...new Set([...(p.settings.news.hidden || []), ...nw])] };
      // 녹화 카메라 조각도 저절로 다시 깔리니 — 지운 것을 기억 (2026-12-24)
      p.layers = (p.layers || []).filter((x) => !ids.includes(x.id));
    });
    setSelLayer("");
    setSelGroup([]);
    setPanel("");
    say(ids.length > 1 ? `${ids.length}개를 지웠어요 (되돌리기로 살릴 수 있어요)` : "지웠어요 (되돌리기로 살릴 수 있어요)");
  };
  /** Ctrl+클릭 — 함께 고르기에 넣거나 빼기 (카드 칩·클립 목록 줄 같게) */
  const groupToggle = (id: string) => {
    // 지금 고른 것 하나 — 레이어 · 메인 화면 · 메인텍스트
    const cur = selLayer ? selLayer : visualOpen && panel === "visual" ? `__vis:${visualOpen}` : panel === "subtitle" || panel === "subanim" ? "__sub" : "";
    const base = selGroup.length >= 2 ? selGroup : cur && cur !== id ? [cur] : [];
    const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    setSelGroup(next.length >= 2 ? next : []);
    const real = (k: string) => !k.startsWith("__");
    if (next.includes(id) && real(id)) openLayer(id);
    else if (next.includes(id) && id.startsWith("__vis:")) openVisualXf(id.slice(6));
    else if (!next.includes(id) && next.length && real(next[next.length - 1])) setSelLayer(next[next.length - 1]);
    say(next.length >= 2 ? `${next.length}개를 함께 골랐어요 — 미리보기에서 옮기면 같이 움직이고, Delete 키로 함께 지워요` : "함께 고르기를 풀었어요");
  };
  /** 스티커·사진 고르는 칸에서 레이어를 고르면 — 그 칸을 밑에 살려 둔다 (속성 X 면 보던 탭·자리 그대로, 2026-10-20 사장님) */
  const [under, setUnder] = useState<{ kind: string; layer: string } | null>(null);
  useEffect(() => { if (selLayer) setVisualOpen(""); }, [selLayer]);
  useEffect(() => {
    if (!visualOpen) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setVisualOpen(""); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [visualOpen]);
  /** 메인 화면 잠금 풀기 — 그 클립으로 가서 테두리·손잡이 */
  const openVisualXf = (id: string) => {
    setVisualOpen(id);
    setSelLayer("");
    const it = flat.items.find((x) => x.clip.id === id);
    if (it && (time < it.start || time >= it.start + it.dur)) player.current?.seek(it.start + Math.min(0.05, it.dur / 2));
    say("메인 화면 잠금을 풀었어요 — 끌어 옮기기·모서리로 크기 · 다른 곳을 누르거나 Esc 면 다시 잠겨요");
  };
  /** 메인 화면을 처음 옮길 때 — 사진 움직임이 쉰다는 것을 한 줄로 */
  const noteVisualMove = (id: string, first: boolean) => {
    if (!first) return;
    const c = findClip(project, id)?.clip;
    if (c && !c.box && isPhotoClip(project, c) && (c.motion || project.settings.motion) !== "none") say("직접 옮기면 사진 움직임(줌인 등)은 쉬어요 · [채우기]로 돌리면 다시 움직여요");
  };
  /** 화면 비율 바꾸기 — 오른쪽 [화면 비율] 칸 · 위쪽 비율 단추가 같이 쓴다 */
  const setRatio = (r: Ratio) => change((p) => { /* 웹도 모든 비율 (2026-11-11, 예전엔 9:16 고정) */ p.ratio = r; if (p.settings.subtitle.posAuto && typeof p.settings.subtitle.x !== "number") p.settings.subtitle.position = autoSubPosition(r); });
  /** 화면 비율 자동 — 쓴 영상·사진이 가로가 많으면 16:9, 세로가 많으면 9:16 (길이로 무게, 2026-12-24 사장님) */
  const autoRatio = () => {
    let wide = 0, tall = 0;
    for (const x of flat.items) {
      const a = x.clip.src ? project.assets[x.clip.src.asset] : undefined;
      if (!a || !a.width || !a.height) continue;
      if (a.width >= a.height) wide += x.dur; else tall += x.dur;
    }
    for (const l of project.layers || []) {
      const a = l.asset ? project.assets[l.asset] : undefined;
      if (!a || l.news || a.kind === "audio" || !a.width || !a.height || !(l.fit === "cover" || l.fit === "contain")) continue; // 화면 가득 자료만
      if (a.width >= a.height) wide += 1; else tall += 1;
    }
    if (!wide && !tall) return say("비율을 알아볼 영상·사진이 없어요");
    const r: Ratio = wide >= tall ? "16:9" : "9:16";
    if (project.ratio === r) return say(`이미 영상에 맞는 비율이에요 (${r})`);
    if (ratioLocked(r) && askApp("wide")) return;
    setRatio(r);
    say(`영상에 맞춰 화면 비율을 ${r}(으)로 바꿨어요`);
  };
  const openLayer = (id: string) => {
    const lay = (project.layers || []).find((x) => x.id === id);
    // 뉴스 자막(= 메인텍스트) — 사진 올리기 속성 말고 메인텍스트 속성으로 (2026-12-24 사장님 "자막을 선택하면 자막에 대한것이 속성에 나와야")
    if (lay?.news) { if (lay.from) setSubClip(lay.from); setSelLayer(""); setSelGroup([]); focusTextBasic(); setPanel("subtitle"); return; }
    // 그래픽은 무엇을 보다가 골랐든 밑에 그래픽 창 — 속성 X 면 그래픽으로 (2026-10-21 사장님)
    const base = lay && isSticker(lay) ? "sticker" : panel === "sticker" ? "sticker" : !panel && libOpen ? "library" : panel === "library" ? "library" : panel === "layer" && under ? under.kind : "";
    setUnder(base ? { kind: base, layer: id } : null);
    setSelLayer(id);
    setPanel("layer");
  };
  /**
   * 막대 끌기 — 시작(아이콘)·끝(손잡이)을 위아래로 끌어 범위를 바꾼다. 거의 안 움직이면 설정 칸을 연다
   *  아이콘을 좌우로 끌면 겹치는 순서 — 브루처럼 왼쪽 = 앞, 오른쪽(클립 쪽) = 뒤 (한 줄 넘을 때마다 한 칸, 회의 3-26)
   */
  const dragLayer = (id: string, end: "from" | "to", e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const y0 = e.clientY;
    const x0 = e.clientX;
    const r0 = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const isIcon = (e.currentTarget as HTMLElement).tagName === "BUTTON"; // 아이콘(줄 맨 위·카드 안) — 손잡이가 아니라
    const ctrl = e.ctrlKey || e.metaKey; // Ctrl+클릭 = 함께 고르기
    const lt = (pref.current.layers || []).find((x) => x.id === id)?.type;
    const canZ = lt === "image" || lt === "text"; // 좌우로 끌면 겹치는 순서 (왼쪽 줄 아이콘 · 카드 안 아이콘 모두)
    let mode: "" | "range" | "z" = "";
    let zx = x0;
    let zMoved = 0;
    let flipped = false;
    let moved = false;
    let pushed = false;
    const move = (ev: PointerEvent) => {
      if (!mode) {
        const dx = Math.abs(ev.clientX - x0), dy = Math.abs(ev.clientY - y0);
        if (dx < 6 && dy < 6) return;
        mode = canZ && dx > dy ? "z" : "range";
      }
      moved = true;
      // 좌우로 끌다가 다른 클립 카드 위로 들어가면 — 순서 바꾸기 대신 그 클립으로 옮기기
      if (mode === "z" && isIcon) {
        const card = (document.elementsFromPoint(ev.clientX, ev.clientY) as HTMLElement[]).map((el) => el.closest<HTMLElement>("[data-clip]")).find(Boolean);
        const cc = card?.dataset.clip;
        const L0 = (pref.current.layers || []).find((x) => x.id === id);
        if (cc && L0 && !(L0.from === cc && L0.to === cc)) mode = "range";
      }
      if (mode === "z") {
        const step = Math.trunc((ev.clientX - zx) / LANE_W);
        if (!step) return;
        zx += Math.sign(step) * LANE_W;
        let ok = false;
        let flip = 0; // 메인 영상 뒤로(+1)·위로(-1) — 사진을 메인 화면 너머로 끌면 (2026-12-24 사장님)
        // Ctrl+클릭으로 함께 고른 것 — 끄는 것과 같이 앞뒤·메인 영상 뒤로 (2026-12-24 사장님)
        const ids = selGroup.length >= 2 && selGroup.includes(id) ? [id, ...selGroup.filter((x) => x !== id)] : [id];
        change((p) => {
          for (const one of ids) {
            const L = (p.layers || []).find((x) => x.id === one);
            if (L?.type === "image" && L.under && step < 0) { delete L.under; flip = flip || -1; continue; }
            const done = zReorder(p, flatten(p).items, one, step < 0 ? "up" : "down");
            if (done) ok = true;
            else if (L?.type === "image" && !L.under && step > 0) { L.under = true; flip = flip || 1; }
          }
        }, !pushed);
        pushed = true;
        if (flip && ids.length > 1) { flipped = true; say(flip > 0 ? `${ids.length}개를 메인 영상 뒤로 보냈어요` : `${ids.length}개를 메인 영상 위로 올렸어요`); return; }
        if (flip) { flipped = true; say(flip > 0 ? "메인 영상 뒤로 보냈어요 — 카메라를 줄이거나 옮기면 뒤에 보여요" : "메인 영상 위로 올렸어요"); return; }
        if (ok) zMoved += -Math.sign(step); // 왼쪽 = 앞
        return;
      }
      // 목록 위·아래 끝에 가면 목록을 굴린다
      const box = listRef.current?.getBoundingClientRect();
      if (box && listRef.current) {
        if (ev.clientY > box.bottom - 40) listRef.current.scrollBy(0, 24);
        else if (ev.clientY < box.top + 40) listRef.current.scrollBy(0, -24);
      }
      const under = document.elementsFromPoint(ev.clientX, ev.clientY) as HTMLElement[];
      const row = under.map((el) => el.closest<HTMLElement>("[data-row]")).find(Boolean);
      const cid = row?.dataset.row;
      const l = (pref.current.layers || []).find((x) => x.id === id);
      if (!cid || !l) return;
      // 아이콘을 클립 카드 위로 옮기면 — 그 클립 하나로 (카드 안으로 들어간다, 2026-10-19 사장님). 왼쪽 줄 쪽이면 범위 늘이기·줄이기
      const intoCard = isIcon && under.some((el) => el.closest("[data-clip]"));
      if (intoCard ? l.from === cid && l.to === cid : l[end] === cid) return;
      change((p) => {
        const L = (p.layers || []).find((x) => x.id === id);
        if (!L) return;
        if (intoCard) {
          L.from = cid;
          L.to = cid;
          return;
        }
        L[end] = cid;
        const ord = clipOrder(p);
        if ((ord.get(L.from) ?? 0) > (ord.get(L.to) ?? 0)) [L.from, L.to] = [L.to, L.from];
      }, !pushed); // 한 번 끄는 동안은 되돌리기 한 번으로
      pushed = true;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      if (!moved && ctrl) {
        // Ctrl+클릭 — 함께 고르기에 넣거나 빼기 (메뉴는 안 연다)
        groupToggle(id);
        return;
      }
      if (!moved) {
        setSelGroup([]);
        openLayer(id);
        // 브루처럼 아이콘 바로 옆에 — 사진은 사진·영상 메뉴, 음악·글자는 작은 메뉴
        // 모든 애셋(글자·스티커·사진·음악·효과음)이 같은 목록 메뉴 (회의 2026-10-19)
        setMedia({ kind: "layer", id, x: r0.right + 8, y: r0.top - 4 });
      }
      else if (mode === "z") {
        setSelLayer(id);
        if (!flipped || zMoved) say(zMoved > 0 ? "앞으로 가져왔어요 (왼쪽 줄일수록 앞)" : zMoved < 0 ? "뒤로 보냈어요 (클립 쪽 줄일수록 뒤)" : "겹치는 것이 없어 순서가 그대로예요");
      } else {
        setSelLayer(id);
        setPanel("layer");
        say("범위를 바꿨어요");
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  /* ── 사진·영상 메뉴 (채우기·반전·교체·적용 범위·순서·삭제) ── */
  /** 같이 바꿀 클립 — 고른 클립 중 하나면 고른 클립 전부 (전체 선택 → [비율 유지] 한 번에, 2026-12-24 사장님) */
  const fitTargets = (id: string) => {
    const many = mode === "timeline" ? picks.filter((x) => x.kind === "clip" || x.kind === "src").map((x) => x.id) : selected;
    return many.length > 1 && many.includes(id) ? [...new Set(many)] : [id];
  };
  const clipFit = (id: string, f: MediaFit) => {
    const ids = fitTargets(id);
    change((p) => {
      for (const cid of ids) {
        const c = findClip(p, cid)?.clip;
        if (c && f !== "free") {
          c.fill = f;
          delete c.box; // 채우기를 고르면 직접 크기는 풀린다
        }
      }
    });
    if (ids.length > 1) say(`클립 ${ids.length}개를 모두 ${f === "contain" ? "비율 유지" : f === "cover" ? "잘라서 채우기" : "흐린 배경"}로 맞췄어요`);
  };
  const clipFlip = (id: string, axis: "x" | "y") => {
    const ids = fitTargets(id);
    change((p) => {
      const c0 = findClip(p, id)?.clip;
      if (!c0) return;
      const on = !(axis === "x" ? c0.flipX : c0.flipY); // 누른 클립 기준으로 모두 같게
      for (const cid of ids) {
        const c = findClip(p, cid)?.clip;
        if (!c) continue;
        if (axis === "x") c.flipX = on || undefined;
        else c.flipY = on || undefined;
      }
    });
  };
  /** 이 클립 화면을 a~b번 클립에 똑같이 (채우기·반전도) */
  const clipRange = (id: string, a: number, b: number) => {
    const ids = flat.items.slice(a - 1, b).map((x) => x.clip.id);
    change((p) => {
      const c0 = findClip(p, id)?.clip;
      if (!c0) return;
      const vis = c0.visual ? { ...c0.visual } : c0.src ? { asset: c0.src.asset, s: c0.src.s } : null;
      if (!vis) return;
      for (const cid of ids) {
        const c = findClip(p, cid)?.clip;
        if (!c || c === c0) continue;
        c.visual = c.src && c.src.asset === vis.asset ? null : { ...vis };
        c.fill = c0.fill;
        c.box = c0.box ? { ...c0.box } : undefined;
        c.flipX = c0.flipX;
        c.flipY = c0.flipY;
      }
    });
    setSelected(ids);
    say(`클립 ${a}~${b}번 화면을 똑같이 했어요`);
  };
  /** 영상 화면이면 시작점을 고를 수 있다 (촬영 원본 그대로인 클립은 빼고) */
  // 영상 화면 메뉴 — 원본 클립은 [시작·끝 자르기](프리미어·캡컷처럼 앞뒤), 교체한 화면은 [시작점 변경](길이는 원래 클립 그대로)
  //  · 원본 = 녹화·촬영 영상 클립(화면 = 그 영상) · 영상만 넣은 클립(글·목소리 없이 영상 길이만큼)
  const isVid = (id?: string) => Boolean(id && project.assets[id]?.kind === "video");
  const srcTrim = (c: Clip) => c.type === "source" && Boolean(c.src) && isVid(c.src?.asset) && (!c.visual || c.visual.asset === c.src!.asset);
  const holdTrim = (c: Clip) => c.type === "voice" && isVid(c.visual?.asset) && !c.voice && !clipText(c).trim();
  const canTrim = (c: Clip) => srcTrim(c) || holdTrim(c);
  const canStart = (c: Clip) => canTrim(c) || isVid(c.visual?.asset);

  /* ── 키프레임 (2026-10-20, 캡컷처럼) ──
     레이어 점 시각 = 나타난 때부터 초, 클립 화면 점 시각 = 클립 처음부터 초. 점이 하나라도 있으면 끌어 옮기기·크기·회전이 그 시각 점을 고친다 */
  const [RW, RH] = RATIO_SIZE[project.ratio] || RATIO_SIZE["16:9"];
  /** 레이어 지금 모습 (첫 점) — 글자는 미리보기에서 보이는 가운데 자리 (상단·하단 자리였어도), 사진은 화면 안으로 당긴 자리 */
  const layerKeyBase = (p: Project, l: Layer): Keyframe => {
    let x = l.x, y = l.y;
    if (l.type === "image") {
      const r = imgRect(l, l.asset ? p.assets[l.asset] : undefined, RW, RH);
      x = (r.left + r.width / 2) / RW;
      y = (r.top + r.height / 2) / RH;
    } else if (typeof x !== "number" || typeof y !== "number") {
      const el = document.querySelector<HTMLElement>(`[data-layer="${l.id}"]`);
      const box = el?.closest<HTMLElement>("[data-preview]") || null;
      if (el && box) {
        const a = el.getBoundingClientRect(), bb = box.getBoundingClientRect();
        x = +((a.left + a.width / 2 - bb.left) / bb.width).toFixed(4);
        y = +((a.top + a.height / 2 - bb.top) / bb.height).toFixed(4);
      } else {
        x = 0.5;
        y = l.pos === "middle" ? 0.5 : l.pos === "bottom" ? 0.88 : 0.12;
      }
    }
    return { t: 0, x: x ?? 0.5, y: y ?? 0.5, s: 1, r: Number(l.rot) || 0, o: 1 };
  };
  /*
   * 변형 (자리·크기·회전·진하기) 읽기·쓰기 — 대상: 사진·스티커·글자 레이어 / 클립 화면 / 클립 메인텍스트 (2026-10-20 캡컷식 항목마다 ◇)
   *  k 값(점에 저장하는 값): x·y = 가운데 0~1, r = 도, s·o = 배수(레이어·자막 s, 레이어 o) 또는 절대(클립 o)
   *  보이는 값(속성 칸 숫자): 크기 % · 위치 % · 회전 ° · 진하기 %
   *  그 항목에 점이 있으면 그 시각 점을 고치거나 찍고, 없으면 고정 값을 고친다
   */
  type XfShow = Record<KfProp, number>;
  const fillRectOf = (p: Project, c: Clip) => clipBaseRect(p, { ...c, box: undefined }, RW, RH);
  /** 자막 지금 가운데 자리 (옮긴 자리 없으면 미리보기에서 잰다) */
  const subBase = (p: Project, c: Clip): Keyframe => {
    const st = subStyleOf(p.settings, c);
    let x = typeof st.x === "number" ? st.x : 0.5, y = typeof st.y === "number" ? st.y : 0.85;
    if (typeof st.x !== "number") {
      const el = document.querySelector<HTMLElement>('[data-preview] [data-layer="__sub"]');
      const box = el?.closest<HTMLElement>("[data-preview]");
      if (el && box) {
        const a = el.getBoundingClientRect(), bb = box.getBoundingClientRect();
        x = +((a.left + a.width / 2 - bb.left) / bb.width).toFixed(4);
        y = +((a.top + a.height / 2 - bb.top) / bb.height).toFixed(4);
      }
    }
    return { t: 0, x, y, s: 1, r: Number(st.rot) || 0, o: 1 };
  };
  /**
   * 화면에 맞춘 사진·영상(비율 유지·잘라서 채우기)을 보이는 그대로 [직접 크기]로 — 변형·키프레임을 쓸 수 있게 (2026-12-25 사장님 "키프레임이 있어야 함")
   *  맞춤일 때 안 보이던 옛 자리·크기 점은 버리고 불투명도 점만 남긴다
   */
  const unfit = (p: Project, l: Layer): Layer => {
    if (l.type !== "image" || (l.fit !== "cover" && l.fit !== "contain")) return l;
    const a = l.asset ? p.assets[l.asset] : undefined, iw = a?.width || RW, ih = a?.height || RH;
    const k = l.fit === "cover" ? Math.max(RW / iw, RH / ih) : Math.min(RW / iw, RH / ih);
    return { ...l, fit: undefined, x: 0.5, y: 0.5, w: +((iw * k) / RW).toFixed(4), rot: undefined, crop: undefined, kf: kfClearProps(l.kf, ["x", "y", "s", "r"]) };
  };
  const unfitIn = (p: Project, tg: XfTarget) => {
    const i = tg.kind === "layer" ? (p.layers || []).findIndex((x) => x.id === tg.id) : -1;
    if (i >= 0) p.layers![i] = unfit(p, p.layers![i]);
  };
  /** 대상의 키프레임·고정 모습(base, k 값)·보이는 값 바꾸기 규칙 */
  const xfModel = (p: Project, tg: XfTarget) => {
    if (tg.kind === "layer") {
      const l0 = (p.layers || []).find((x) => x.id === tg.id);
      if (!l0) return null;
      const l = unfit(p, l0);
      const base = { ...layerKeyBase(p, l), o: 1 };
      const sz = l.type === "text" ? l.size ?? 100 : (l.w ?? 0.35) * 100; // 크기 % — 글자 크기 / 화면 폭에 대한 %
      const op = l.opacity ?? 1;
      return { kf: l.kf, base, show: { s: (k: number) => sz * k, o: (k: number) => op * k * 100 }, raw: { s: (v: number) => v / Math.max(0.01, sz), o: (v: number) => v / 100 / Math.max(0.01, op) } };
    }
    const c = findClip(p, tg.id)?.clip;
    if (!c) return null;
    if (tg.kind === "clip") {
      const base = clipKeyBase(p, c, RW, RH);
      const sc = c.box ? c.box.w / Math.max(0.0001, fillRectOf(p, c).w) : 1;
      return { kf: c.kf, base, show: { s: (k: number) => sc * k * 100, o: (k: number) => k * 100 }, raw: { s: (v: number) => v / 100 / Math.max(0.0001, sc), o: (v: number) => v / 100 } };
    }
    const sz = subStyleOf(p.settings, c).size || 100;
    return { kf: c.subKf, base: subBase(p, c), show: { s: (k: number) => sz * k, o: (k: number) => k * 100 }, raw: { s: (v: number) => v / sz, o: (v: number) => v / 100 } };
  };
  /** 속성 칸에 보일 값 · 항목마다 점 있음/이 시각 점 있음 */
  const xfRead = (p: Project, tg: XfTarget, tau: number | null) => {
    const m = xfModel(p, tg);
    if (!m) return null;
    const k = (m.kf?.length ? kfAt(m.kf, tau ?? 0, m.base) : m.base)!;
    const show: XfShow = { x: k.x * 100, y: k.y * 100, s: m.show.s(k.s), r: k.r, o: m.show.o(k.o) };
    const any = Object.fromEntries(KF_PROPS.map((q) => [q, kfAny(m.kf, q)])) as Record<KfProp, boolean>;
    const at = Object.fromEntries(KF_PROPS.map((q) => [q, tau !== null && kfHasAt(m.kf, q, tau)])) as Record<KfProp, boolean>;
    return { show, any, at, k, kf: m.kf };
  };
  /** 메인텍스트 고정 값 — 적용 범위(전체 / 고른 클립만)를 따른다 (applySub 와 같은 규칙, p 안에서) */
  const subPatchIn = (p: Project, clipId: string, sp: Partial<Project["settings"]["subtitle"]>) => {
    if (subSel) {
      for (const id of subIds()) { const x = findClip(p, id)?.clip; if (x) editOwn(x, (o) => ({ ...o, ...sp })); }
      if (!selected.includes(clipId)) { const x = findClip(p, clipId)?.clip; if (x) x.subStyle = { ...(x.subStyle || {}), ...sp }; }
    } else p.settings.subtitle = { ...p.settings.subtitle, ...sp };
  };
  /** 보이는 값으로 고치기 (p 안에서) — 점이 있는 항목은 그 시각 점, 없는 항목은 고정 값 */
  const xfApply = (p: Project, tg: XfTarget, tau: number, vals: Partial<XfShow>) => {
    if (tg.kind === "layer" && (["x", "y", "s", "r"].some((q) => q in vals) || (p.layers || []).find((x) => x.id === tg.id)?.kf?.length)) unfitIn(p, tg);
    const m = xfModel(p, tg);
    if (!m) return;
    const cur = (m.kf?.length ? kfAt(m.kf, tau, m.base) : m.base)!;
    const kp: Partial<Record<KfProp, number>> = {};
    if (typeof vals.x === "number") kp.x = +(vals.x / 100).toFixed(4);
    if (typeof vals.y === "number") kp.y = +(vals.y / 100).toFixed(4);
    if (typeof vals.r === "number") kp.r = +vals.r.toFixed(2);
    if (typeof vals.s === "number") kp.s = +m.raw.s(vals.s).toFixed(4);
    if (typeof vals.o === "number") kp.o = +Math.max(0, m.raw.o(vals.o)).toFixed(4);
    // 모션 추적으로 따라다니는 것을 옮기면 점 하나가 아니라 간격이 바뀐다 (계속 따라다니게)
    if (tg.kind !== "clip" && (kp.x !== undefined || kp.y !== undefined) && (tg.kind === "layer" ? (p.layers || []).find((x) => x.id === tg.id)?.trk : findClip(p, tg.id)?.clip.subTrk)) {
      const dx = (kp.x ?? cur.x) - cur.x, dy = (kp.y ?? cur.y) - cur.y;
      m.kf = m.kf?.map((k) => ({ ...k, x: +(k.x + dx).toFixed(4), y: +(k.y + dy).toFixed(4) }));
      delete kp.x; delete kp.y;
    }
    const { kf, rest } = kfSetProps(m.kf, tau, kp, cur);
    if (tg.kind === "layer") {
      const l = (p.layers || []).find((x) => x.id === tg.id)!;
      if (kf) l.kf = kf;
      // 글자를 돌리거나 옮기거나 점을 찍으면 가운데 기준 자리로 (굽기와 같은 축)
      if (l.type === "text" && (typeof l.x !== "number" || typeof l.y !== "number") && (kf?.length || "x" in rest || "y" in rest || "r" in rest)) { l.x = m.base.x; l.y = m.base.y; }
      if (typeof rest.x === "number") l.x = rest.x;
      if (typeof rest.y === "number") l.y = rest.y;
      if (typeof rest.r === "number") l.rot = Math.abs(rest.r) < 0.05 ? undefined : rest.r;
      if (typeof rest.s === "number") { if (l.type === "text") l.size = Math.max(10, Math.round((l.size ?? 100) * rest.s)); else l.w = +Math.max(0.02, Math.min(4, (l.w ?? 0.35) * rest.s)).toFixed(4); }
      if (typeof rest.o === "number") { const o = Math.max(0, Math.min(1, (l.opacity ?? 1) * rest.o)); l.opacity = o >= 0.999 ? undefined : +o.toFixed(3); }
      return;
    }
    const c = findClip(p, tg.id)!.clip;
    if (tg.kind === "clip") {
      if (kf) c.kf = kf;
      if (typeof rest.r === "number") c.rot = Math.abs(rest.r) < 0.05 ? undefined : rest.r;
      if (typeof rest.o === "number") c.opacity = rest.o >= 0.999 ? undefined : +Math.max(0, rest.o).toFixed(3);
      if (typeof rest.x === "number" || typeof rest.y === "number" || typeof rest.s === "number") {
        const br = clipBaseRect(p, c, RW, RH);
        c.box = { x: rest.x ?? br.x, y: rest.y ?? br.y, w: +(br.w * (rest.s ?? 1)).toFixed(4) };
      }
      return;
    }
    if (kf) c.subKf = kf;
    const sp: Partial<Project["settings"]["subtitle"]> = {};
    if (typeof rest.x === "number" || typeof rest.y === "number") { sp.x = rest.x ?? m.base.x; sp.y = rest.y ?? m.base.y; }
    if (typeof rest.r === "number") sp.rot = rest.r;
    if (typeof rest.s === "number") sp.size = Math.round((subStyleOf(p.settings, c).size || 100) * rest.s);
    if (Object.keys(sp).length) subPatchIn(p, c.id, sp);
  };
  const xfSet = (tg: XfTarget, tau: number, vals: Partial<XfShow>, first = true) => change((p) => xfApply(p, tg, tau, vals), first);
  /** ◇ — 이 시각에 이 항목(들) 점을 찍거나 뺀다 (제목 줄 ◇ 는 칸 전체) */
  const xfToggle = (tg: XfTarget, tau: number, q: KfProp | KfProp[]) => ecToggle(tg, tau, Array.isArray(q) ? q : [q]);
  /** 레이어 점 넣기·고치기 (돌리기 단추 등) */
  const setLayerKey = (p: Project, l: Layer, tau: number, patch: Partial<Keyframe>) => {
    const m = xfModel(p, { kind: "layer", id: l.id })!;
    const vals: Partial<XfShow> = {};
    if (typeof patch.x === "number") vals.x = patch.x * 100;
    if (typeof patch.y === "number") vals.y = patch.y * 100;
    if (typeof patch.r === "number") vals.r = patch.r;
    if (typeof patch.s === "number") vals.s = m.show.s(patch.s);
    xfApply(p, { kind: "layer", id: l.id }, tau, vals);
  };
  /** 미리보기에서 끈 값(자리·크기·회전) → 점이 있는 항목은 그 시각 점, 없으면 고정 값 */
  /** 함께 고른 나머지의 처음 자리 */
  /** 미리보기에 지금 보이는 자리 (가운데 0~1) — 처음 자리(상단 등)라 x·y 가 없는 글자·자막도 같이 옮기려고 잰다 (2026-12-25) */
  type Seen = Map<string, { x: number; y: number; w: number }>;
  const seenAt = (): Seen => {
    const m: Seen = new Map();
    document.querySelectorAll<HTMLElement>("[data-preview] [data-layer]").forEach((el) => {
      const b = el.closest<HTMLElement>("[data-preview]")!.getBoundingClientRect(), r = el.getBoundingClientRect(), id = el.dataset.layer || "";
      if (id && !m.has(id) && b.width && b.height && r.width) m.set(id, { x: (r.left + r.width / 2 - b.left) / b.width, y: (r.top + r.height / 2 - b.top) / b.height, w: r.width / b.width });
    });
    return m;
  };
  const followStart = (p: Project, keys: string[], lead: { x: number; y: number; w: number }, at?: Seen | null): GSnap | null => {
    if (!keys.length) return null;
    const layers: GSnap["layers"] = new Map();
    for (const x of p.layers || []) {
      if (!keys.includes(x.id) || x.news || x.fit === "cover" || x.fit === "contain" || (x.type !== "image" && x.type !== "text")) continue;
      let q: { x: number; y: number } | undefined = typeof x.x === "number" && typeof x.y === "number" ? { x: x.x, y: x.y } : at?.get(x.id);
      if (!q && x.type === "image") q = { x: x.x ?? 0.5, y: x.y ?? 0.5 };
      if (!q && (x.align || "center") === "center") {
        // 지금 화면에 안 보이는 글자 — 상단·가운데·하단 자리를 셈으로 (미리보기 textEl 과 같은 값)
        const [rw, rh] = RATIO_SIZE[p.ratio] || RATIO_SIZE["16:9"], h = (Math.min(rw, rh) * 0.08 * ((x.size || 100) / 100) * 1.3 * String(x.text || "").trim().split("\n").length) / rh;
        q = { x: 0.5, y: x.pos === "middle" ? 0.5 : x.pos === "bottom" ? 0.93 - h / 2 : 0.06 + h / 2 };
      }
      if (q) layers.set(x.id, { x: q.x, y: q.y, w: x.w ?? 0.35, size: x.size ?? 100, ...(x.kf?.length ? { kf: structuredClone(x.kf) } : {}) });
    }
    const vis = new Map<string, { x: number; y: number; w: number }>();
    for (const k of keys) if (k.startsWith("__vis:")) { const c = findClip(p, k.slice(6))?.clip; if (c?.box) vis.set(c.id, { ...c.box }); else if (c && !c.kf?.length && c.id === cur?.clip.id && at?.has("__visual")) vis.set(c.id, { ...at.get("__visual")! }); }
    const news = keys.includes("__sub") ? new Map((p.layers || []).filter((x) => x.news).map((x) => [x.id, { x: x.x ?? 0.5, y: x.y ?? 0.5 }])) : new Map<string, { x: number; y: number }>();
    return { lead, layers, vis, news, shift: { ...(p.settings.news?.shift || { x: 0, y: 0 }) } };
  };
  /** 함께 고른 나머지를 옮긴 만큼·키운 비율만큼 */
  const followApply = (p: Project, g: GSnap | null, now: { x?: number; y?: number; w?: number }) => {
    if (!g || (typeof now.x !== "number" && typeof now.y !== "number" && typeof now.w !== "number")) return;
    let dx = typeof now.x === "number" ? now.x - g.lead.x : 0, dy = typeof now.y === "number" ? now.y - g.lead.y : 0;
    // 뉴스 자막은 가운데가 화면 밖으로 나가지 않게 — 옮긴 만큼(shift)을 ±0.5 안에서 (2026-12-24 "뉴스 자막 스타일 바꾸는데 바뀌지가 않데": 화면 밖 멀리 밀려나 안 보였다)
    if (g.news.size) { dx = Math.max(-0.5, Math.min(0.5, g.shift.x + dx)) - g.shift.x; dy = Math.max(-0.5, Math.min(0.5, g.shift.y + dy)) - g.shift.y; }
    const k = typeof now.w === "number" && g.lead.w > 0 ? now.w / g.lead.w : 1;
    for (const x of p.layers || []) {
      const o = g.layers.get(x.id);
      if (o) { x.x = Math.max(0, Math.min(1, o.x + dx)); x.y = Math.max(0, Math.min(1, o.y + dy)); if (k !== 1) { if (x.type === "image") x.w = Math.max(0.03, Math.min(4, o.w * k)); else x.size = Math.max(10, o.size * k); } if (o.kf) x.kf = o.kf.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy })); }
      const nw = g.news.get(x.id);
      if (nw) { x.x = nw.x + dx; x.y = nw.y + dy; }
    }
    for (const [cid, o] of g.vis) { const c = findClip(p, cid)?.clip; if (c) c.box = { x: o.x + dx, y: o.y + dy, w: Math.max(0.05, o.w * k) }; }
    if (g.news.size && p.settings.news) p.settings.news = { ...p.settings.news, shift: { x: g.shift.x + dx, y: g.shift.y + dy } };
  };
  const groupKeys = (self: string) => {
    // 타임라인 편집 — 타임라인·미리보기에서 함께 고른 것 (2026-12-25 사장님 "선택하고 움직이면 함께 움직여지게")
    if (mode === "timeline") {
      const news = new Set((pref.current.layers || []).filter((x) => x.news).map((x) => x.id));
      const ks = [...new Set(picks.map((x) => (x.kind === "layer" ? (news.has(x.id) ? "__sub" : x.id) : x.kind === "sub" ? "__sub" : x.kind === "clip" ? `__vis:${x.id}` : "")).filter(Boolean))];
      return ks.length >= 2 && ks.includes(self) ? ks.filter((k) => k !== self) : [];
    }
    return groupKeysText(self);
  };
  /** 함께 고른 것에 자막(메인텍스트)이 있으면 그것도 — 자막 자리는 서식(applySub)이라 따로 옮긴다 */
  const subLead = useRef<{ x: number; y: number; lx: number; ly: number } | null>(null);
  const subFollow = (self: string, now: { x?: number; y?: number }, first: boolean, lead: { x: number; y: number } | undefined, at: Seen | null) => {
    if (mode !== "timeline") return;
    if (first) { const q = at?.get("__sub"); subLead.current = q && lead && groupKeys(self).includes("__sub") && !newsOn(pref.current) && !pref.current.settings.subLock && !cur?.clip.subKf?.length ? { x: q.x, y: q.y, lx: lead.x, ly: lead.y } : null; }
    const g = subLead.current, cl = (v: number) => +Math.max(0.05, Math.min(0.95, v)).toFixed(4);
    if (g && typeof now.x === "number" && typeof now.y === "number") applySub({ x: cl(g.x + now.x - g.lx), y: cl(g.y + now.y - g.ly) }, false);
  };
  /** 미리보기에서 누르기 — 함께 고른 것 중 하나면 그대로 두고(끌면 같이), 안 움직이고 떼면 그것만. Ctrl·Shift = 더하기·빼기 */
  const lineNow = (it: (typeof flat.items)[number]) => capLines(project, it.clip, it.dur, RATIO_SIZE[project.ratio][0], RATIO_SIZE[project.ratio][1]).findIndex((l) => time - it.start >= l.s && time - it.start < l.e + 0.001);
  const pickPv = (pk0: Pick, multi?: boolean) => {
    // 미리보기의 자막 = 지금 보이는 그 칸 (뉴스 띠 그림도 자막으로, 2026-12-25)
    const nw = pk0.kind === "layer" ? /^news-(.+)-(\d+)$/.exec(pk0.id) : null, it0 = pk0.kind === "sub" ? flat.items.find((x) => x.clip.id === pk0.id) : undefined;
    const li0 = it0 ? lineNow(it0) : -1;
    const pk: Pick = nw ? { kind: "sub", id: nw[1], lines: [Number(nw[2])] } : li0 >= 0 ? { ...pk0, lines: [li0] } : pk0;
    const same = (x: Pick) => x.kind === pk.kind && x.id === pk.id, has = picks.some(same);
    if (multi) { const n = has ? picks.filter((x) => !same(x)) : [...picks, pk]; setPicks(n.length ? n : [pk]); return; }
    if (!has || picks.length < 2) { setPicks([pk]); return; }
    const e0 = window.event as PointerEvent | undefined;
    window.addEventListener("pointerup", (e) => { if (e0 && Math.abs(e.clientX - e0.clientX) + Math.abs(e.clientY - e0.clientY) < 4) setPicks([pk]); }, { once: true });
  };
  const groupKeysText = (self: string) => (selGroup.length >= 2 && selGroup.includes(self) ? selGroup.filter((k) => k !== self) : []);
  const moveLayer = (id: string, patch: Partial<Layer>, first: boolean, tau: number) => {
   const at = first ? seenAt() : null, lead0 = at?.get(id);
   change((p) => {
    const l = (p.layers || []).find((x) => x.id === id);
    if (!l) return;
    // 뉴스 자막 — 하나를 옮기면 모두 같은 만큼, 옮긴 만큼은 기억 (다시 그려도 그 자리, 2026-12-24 사장님). 크기는 그대로
    if (l.news) {
      // 크기 — 띠는 띠끼리, 제목·로고는 따로, 각자 가운데를 두고 같은 비율로 (2026-12-24 사장님 "뉴스 바 크기 조절이 안되네")
      if (typeof patch.w === "number") {
        const top = l.id === "news-top";
        if (first || !newsSizeSnap.current) newsSizeSnap.current = { w: l.w ?? 1, all: new Map((p.layers || []).filter((x) => x.news && (x.id === "news-top") === top).map((x) => [x.id, x.w ?? 1])), sc: (top ? p.settings.news?.scaleTop : p.settings.news?.scale) || 1 };
        const g = newsSizeSnap.current;
        const k = Math.max(0.3, Math.min(3, patch.w / g.w));
        for (const x of p.layers || []) { const w0 = g.all.get(x.id); if (w0 !== undefined) x.w = +(w0 * k).toFixed(4); }
        if (p.settings.news) p.settings.news = { ...p.settings.news, [top ? "scaleTop" : "scale"]: +(g.sc * k).toFixed(4) };
        return;
      }
      if (typeof patch.x !== "number" && typeof patch.y !== "number") return;
      if (first || !groupSnap.current) groupSnap.current = followStart(p, ["__sub", ...groupKeys("__sub")], { x: l.x ?? 0.5, y: l.y ?? 0.5, w: 1 });
      followApply(p, groupSnap.current, { x: patch.x, y: patch.y });
      return;
    }
    if (!l.kf?.length || (l.type === "image" && (l.fit === "cover" || l.fit === "contain"))) {
      // 함께 고른 것 — 옮긴 만큼·키운 비율만큼 같이 (2026-12-24 사장님). 키프레임·꽉 채운 것·자리 없는 글자는 빼고
      if (first || !groupSnap.current) groupSnap.current = followStart(p, groupKeys(id), { x: lead0?.x ?? l.x ?? 0.5, y: lead0?.y ?? l.y ?? 0.5, w: l.type === "image" ? l.w ?? 0.35 : (l.size ?? 100) / 100 }, at);
      if (l.fit && "fit" in patch && l.kf) l.kf = kfClearProps(l.kf, ["x", "y", "s", "r"]); // 맞춤일 때 안 보이던 옛 자리 점은 버린다
      Object.assign(l, patch);
      followApply(p, groupSnap.current, { x: patch.x, y: patch.y, w: l.type === "image" ? patch.w : typeof patch.size === "number" ? patch.size / 100 : undefined });
      return;
    }
    const vals: Partial<XfShow> = {};
    if (typeof patch.x === "number") vals.x = patch.x * 100;
    if (typeof patch.y === "number") vals.y = patch.y * 100;
    if (typeof patch.rot === "number") vals.r = patch.rot;
    if (typeof patch.w === "number") vals.s = patch.w * 100;
    if (typeof patch.size === "number") vals.s = patch.size;
    if (first || !groupSnap.current) groupSnap.current = lead0 ? followStart(p, groupKeys(id), { x: lead0.x, y: lead0.y, w: 1 }, at) : null;
    xfApply(p, { kind: "layer", id }, tau, vals);
    followApply(p, groupSnap.current, { x: patch.x, y: patch.y });
   }, first);
   subFollow(id, patch, first, lead0, at);
  };
  /** 클립 화면 — 미리보기 회전 손잡이·키프레임 화면 옮기기·크기 (s = 지금 모습 배수 k.s) */
  const xfVisual = (id: string, patch: { x?: number; y?: number; s?: number; r?: number }, first: boolean, tau: number) => change((p) => {
    const m = xfModel(p, { kind: "clip", id });
    if (!m) return;
    const vals: Partial<XfShow> = {};
    if (typeof patch.x === "number") vals.x = patch.x * 100;
    if (typeof patch.y === "number") vals.y = patch.y * 100;
    if (typeof patch.r === "number") vals.r = patch.r;
    if (typeof patch.s === "number") vals.s = m.show.s(patch.s);
    xfApply(p, { kind: "clip", id }, tau, vals);
  }, first);
  /** 고른 것의 키프레임 대상·시각 — 레이어(사진·스티커·글자) 또는 클립 화면 */
  const kfTarget = (): { kind: "layer"; l: Layer; tau: number | null; dur: number } | { kind: "clip"; c: Clip; tau: number | null; dur: number } | null => {
    const its = flat.items;
    if (selLayer && (panel === "layer" || panel === "anim" || mode === "timeline")) {
      const l = (project.layers || []).find((x) => x.id === selLayer);
      if (l && (l.type === "text" || l.type === "image")) {
        const r = layerRange(project, l, its);
        if (!r) return null;
        return { kind: "layer", l, tau: time >= r.s - 0.001 && time <= r.e + 0.001 ? Math.max(0, Math.min(r.e - r.s, time - r.s)) : null, dur: r.e - r.s };
      }
      if (l) return null;
    }
    const id = panel === "visual" ? visualClip : selected.length === 1 ? selected[0] : "";
    const it = id ? its.find((x) => x.clip.id === id) : null;
    if (!it) return null;
    const vis = it.clip.visual?.asset || (it.clip.type !== "voice" ? it.clip.src?.asset : "");
    if (!vis || !project.assets[vis]) return null;
    return { kind: "clip", c: it.clip, tau: time >= it.start - 0.001 && time <= it.start + it.dur + 0.001 ? Math.max(0, Math.min(it.dur, time - it.start)) : null, dur: it.dur };
  };
  /** [◆ 키프레임] — 그 시각에 점이 있으면 빼고, 없으면 모든 항목을 지금 모습으로 찍기 */
  const toggleKey = () => {
    const tg = kfTarget();
    if (!tg) return say("키프레임을 넣을 글자·그래픽·사진이나 클립 화면을 먼저 고르세요");
    if (tg.tau === null) return say("재생 막대를 고른 것이 나오는 곳에 두세요");
    const tau = tg.tau;
    const had = kfIndexAt(tg.kind === "layer" ? tg.l.kf : tg.c.kf, tau) >= 0;
    change((p) => {
      const t2: XfTarget = { kind: tg.kind, id: tg.kind === "layer" ? tg.l.id : tg.c.id };
      unfitIn(p, t2);
      const m = xfModel(p, t2);
      if (!m) return;
      const i = kfIndexAt(m.kf, tau);
      let kf: Keyframe[] | undefined;
      if (i >= 0) {
        kf = m.kf!.filter((_, j) => j !== i);
        if (!kf.length) kf = undefined;
      } else {
        const cur = (m.kf?.length ? kfAt(m.kf, tau, m.base) : m.base)!;
        kf = kfSort([...(m.kf || []), { ...cur, t: Math.max(0, +tau.toFixed(3)), e: undefined, only: undefined }]);
      }
      if (tg.kind === "layer") {
        const l = (p.layers || []).find((x) => x.id === tg.l.id)!;
        if (l.type === "text" && (typeof l.x !== "number" || typeof l.y !== "number")) { l.x = m.base.x; l.y = m.base.y; }
        if (kf) l.kf = kf; else delete l.kf;
      } else {
        const c = findClip(p, tg.c.id)!.clip;
        if (kf) c.kf = kf; else delete c.kf;
      }
    });
    say(had ? "이 시각 키프레임을 뺐어요" : "키프레임을 찍었어요 — 재생 막대를 옮겨 모습을 바꾸면 그 사이를 저절로 움직여요");
  };
  /** 고른 것 → 변형 대상·지금 시각 (타임라인의 레이어·클립 화면·자막) */
  const selXf = (): { tg: XfTarget; tau: number | null; dur: number } | null => {
    if (tlSel?.kind === "sub") {
      const it = flat.items.find((x) => x.clip.id === tlSel.id);
      if (!it) return null;
      return { tg: { kind: "sub", id: it.clip.id }, tau: time >= it.start - 0.001 && time <= it.start + it.dur + 0.001 ? Math.max(0, Math.min(it.dur, time - it.start)) : null, dur: it.dur };
    }
    const tg = kfTarget();
    if (!tg) return null;
    return { tg: { kind: tg.kind, id: tg.kind === "layer" ? tg.l.id : tg.c.id }, tau: tg.tau, dur: tg.dur };
  };
  const keyState = (() => {
    const tg = kfTarget();
    if (!tg || tg.tau === null) return { can: false, on: false };
    return { can: true, on: kfIndexAt(tg.kind === "layer" ? tg.l.kf : tg.c.kf, tg.tau) >= 0 };
  })();

  /* ── 타임라인 편집 (캡컷처럼) — 다듬기·나누기·시각 옮기기 ── */
  /** 영상 전체 시각 [s, e] → 레이어 구간 (시작 클립 + 몇 초 뒤, 끝 클립 + 몇 초까지) */
  const spanOfTimes = (its: ReturnType<typeof flatten>["items"], s: number, e: number) => {
    const a = its.find((x) => s >= x.start - 1e-6 && s < x.start + x.dur - 1e-6) || its[its.length - 1];
    const b = its.find((x) => e > x.start + 1e-6 && e <= x.start + x.dur + 1e-6) || its[its.length - 1];
    const ts = s - a.start, te = e - b.start;
    return { from: a.clip.id, to: b.clip.id, ts: ts > 0.005 ? +ts.toFixed(3) : undefined, te: te < b.dur - 0.005 ? +Math.max(0.05, te).toFixed(3) : undefined };
  };
  const layerTimeOrig = useRef<{ id: string; s: number; e: number; kf?: Keyframe[] } | null>(null);
  const setLayerTime = (id: string, s: number, e: number, first: boolean) => {
    const its = flatten(pref.current).items;
    if (!its.length) return;
    const l0 = (pref.current.layers || []).find((x) => x.id === id);
    if (!l0) return;
    if (first || layerTimeOrig.current?.id !== id) {
      const r = layerRange(pref.current, l0, its);
      layerTimeOrig.current = r ? { id, s: r.s, e: r.e, kf: l0.kf } : null;
    }
    const o = layerTimeOrig.current;
    const sp = spanOfTimes(its, s, e);
    change((p) => {
      const l = (p.layers || []).find((x) => x.id === id);
      if (!l) return;
      l.from = sp.from;
      l.to = sp.to;
      if (sp.ts === undefined) delete l.ts; else l.ts = sp.ts;
      if (sp.te === undefined) delete l.te; else l.te = sp.te;
      delete l.w0;
      delete l.w1;
      // 앞 끝을 줄이거나 늘였으면 키프레임은 그 자리 그대로 (나타난 때가 바뀐 만큼 당긴다)
      if (o?.kf?.length && Math.abs(e - s - (o.e - o.s)) > 1e-3 && Math.abs(s - o.s) > 1e-3) l.kf = o.kf.map((k) => ({ ...k, t: +(k.t - (s - o.s)).toFixed(3) }));
    }, first);
  };
  /** 클립 다듬기 — dt: 끈 초 (오른쪽 +). 원본 영상은 쓰는 구간, 사진·글 클립은 길이, AI 목소리 클립은 끝에 머무는 시간 */
  const trimOrig = useRef<Clip | null>(null);
  const applyTrim = (p: Project, c: Clip, o: Clip, side: "l" | "r", dt: number): string => {
    const d0 = clipDuration(o, p.settings);
    const shiftKf = (sh: number) => { if (o.kf?.length) c.kf = o.kf.map((k) => ({ ...k, t: +(k.t - sh).toFixed(3) })); };
    if (o.type !== "voice" && o.src && isVid(o.src.asset) && (!o.visual || o.visual.asset === o.src.asset)) {
      // 원본 영상 — 쓰는 구간 (말 사이 가까운 단어 경계에 붙는다)
      const ss = avgSpeed(o);
      const max = p.assets[o.src.asset]?.duration || o.src.e;
      const wsnap = (t: number) => {
        let best = t, bd = 0.12;
        for (const w of o.words || []) for (const v of [w.s, w.e]) if (Math.abs(v - t) < bd) { bd = Math.abs(v - t); best = v; }
        return best;
      };
      if (side === "r") {
        const e = Math.max(o.src.s + 0.2, Math.min(max, wsnap(o.src.e + dt * ss)));
        c.src = { ...o.src, e: +e.toFixed(3) };
      } else {
        const s = Math.max(0, Math.min(o.src.e - 0.2, wsnap(o.src.s + dt * ss)));
        c.src = { ...o.src, s: +s.toFixed(3) };
        shiftKf((s - o.src.s) / ss);
      }
      if (o.words?.length) {
        c.words = o.words.filter((w) => (w.s + w.e) / 2 >= c.src!.s && (w.s + w.e) / 2 <= c.src!.e).map((w) => ({ ...w, s: Math.max(c.src!.s, w.s), e: Math.min(c.src!.e, w.e) }));
        c.text = c.words.map((w) => w.w).join(" ");
      }
      return "";
    }
    if (o.type === "voice" && o.voice) {
      // AI 목소리 클립 — 다시 만들지 않고 같은 소리 파일에서 잘라 쓴다 (2026-10-20 사장님). 잘린 단어는 글에서도 빠진다
      const v = o.voice;
      const sp = speedOf(o, p.settings);
      const vo = Number(v.o) || 0;
      const keepWords = (a: number, b: number, shift: number) => {
        c.words = (o.words || []).filter((w) => (w.s + w.e) / 2 > a && (w.s + w.e) / 2 < b).map((w) => ({ ...w, s: +Math.max(0, w.s - shift).toFixed(3), e: +Math.max(0, Math.min(b, w.e) - shift).toFixed(3) }));
        c.text = c.words.filter((w) => !w.del).map((w) => w.w).join(" ");
      };
      if (side === "r") {
        const len = Math.max(0.2, d0 + dt);
        const vl = v.duration / sp;
        const gap = voiceGap({ ...c, voice: v } as Clip, p.settings);
        if (len >= vl + gap) { c.voice = { ...v }; c.pad = +(len - vl - gap).toFixed(2) || undefined; c.words = o.words; c.text = o.text; }
        else if (len >= vl) { c.voice = { ...v, ng: true }; delete c.pad; c.words = o.words; c.text = o.text; }
        else {
          const nd = Math.max(0.1, len * sp);
          c.voice = { ...v, duration: +nd.toFixed(3), ng: true };
          delete c.pad;
          keepWords(-1, nd, 0);
        }
        return "";
      }
      // 앞 — 파일 안 시작을 옮긴다 (앞으로 늘리는 것은 이미 잘라 둔 곳까지만)
      const cut = Math.max(-vo, Math.min(v.duration - 0.1, dt * sp));
      c.voice = { ...v, o: +(vo + cut).toFixed(3), duration: +(v.duration - cut).toFixed(3) };
      if (cut < 0) {
        // 잘라 둔 앞을 되살리면 그 말은 글로 되돌리지 못한다 (소리만) — 단어 시각은 뒤로 민다
        c.words = (o.words || []).map((w) => ({ ...w, s: +(w.s - cut).toFixed(3), e: +(w.e - cut).toFixed(3) }));
        c.text = o.text;
      } else keepWords(cut, v.duration + 1, cut);
      shiftKf(cut / sp);
      return "";
    }
    // 사진·영상만 넣은 클립·말 없는 구간 — 길이 (영상이면 앞을 자르면 시작점도)
    const hold0 = Number(o.hold) || d0;
    if (side === "r") c.hold = Math.max(0.3, +(hold0 + dt).toFixed(2));
    else {
      const cut = Math.min(hold0 - 0.3, dt);
      if (o.visual && isVid(o.visual.asset)) c.visual = { ...o.visual, s: Math.max(0, +(o.visual.s + cut).toFixed(3)) };
      c.hold = Math.max(0.3, +(hold0 - cut).toFixed(2));
      shiftKf(cut);
    }
    return "";
  };
  const trimClip = (id: string, side: "l" | "r", dt: number, first: boolean) => {
    if (first || trimOrig.current?.id !== id) trimOrig.current = structuredClone(findClip(pref.current, id)?.clip ?? null);
    const o = trimOrig.current;
    if (!o) return;
    let msg = "";
    change((p) => {
      const c = findClip(p, id)?.clip;
      if (c) msg = applyTrim(p, c, o, side, dt);
    }, first);
    if (msg && first) say(msg);
  };
  /** 재생 막대 앞(l)·뒤(r) 지우기 — 지금 클립 안에서 */
  const trimHere = (side: "l" | "r") => {
    const it = flatten(pref.current).items.find((x) => time > x.start + 0.02 && time < x.start + x.dur - 0.02);
    if (!it) return say("재생 막대를 클립 가운데에 두세요");
    const loc = time - it.start;
    const o = structuredClone(it.clip);
    let msg = "";
    change((p) => {
      const c = findClip(p, it.clip.id)?.clip;
      if (c) msg = applyTrim(p, c, o, side, side === "l" ? loc : -(it.dur - loc));
    });
    if (msg) say(msg);
    else {
      say(side === "l" ? "재생 막대 앞을 잘라 냈어요" : "재생 막대 뒤를 잘라 냈어요");
      if (side === "l") setTimeout(() => seekClip(it.clip.id, 0.01), 30);
    }
  };
  /** 재생 막대 자리에서 나누기 (Ctrl+B) — 원본 영상은 그 시각, AI 목소리는 가장 가까운 말 사이, 사진·말 없는 구간은 길이로 */
  const splitHere = (at = time) => {
    const its = flatten(pref.current).items;
    const it = its.find((x) => at > x.start + 0.05 && at < x.start + x.dur - 0.05);
    if (!it) return say("나눌 클립 안에 재생 막대를 두세요 (클립 끝과 너무 가까우면 안 돼요)");
    const c0 = it.clip;
    const loc = at - it.start;
    // 나눈 자리 앞뒤 끝에 점을 이어 둔다 — 점이 있던 항목만 (항목마다 ◇)
    const cutKeys = (keys: Keyframe[] | undefined, a: number, b: number, shift: number, base: Keyframe) => {
      if (!keys?.length) return undefined;
      const props = KF_PROPS.filter((q) => kfAny(keys, q));
      const only = props.length === KF_PROPS.length ? undefined : props;
      const inside = keys.filter((k) => k.t > a + 1e-3 && k.t < b - 1e-3).map((k) => ({ ...k, t: +(k.t - shift).toFixed(3) }));
      const ka = kfAt(keys, a, base)!, kb = kfAt(keys, b, base)!;
      return kfSort([{ ...ka, t: +(a - shift).toFixed(3), e: (keys.filter((k) => k.t <= a).pop() || keys[0]).e, only }, ...inside, { ...kb, t: +(b - shift).toFixed(3), e: undefined, only }]);
    };
    if (c0.type === "voice" && c0.voice) {
      // AI 목소리 — 재생 막대 자리에서 정확히, 다시 만들지 않고 같은 소리 파일을 나눈다 (2026-10-20 사장님)
      const sp = speedOf(c0, pref.current.settings);
      const cutF = loc * sp;
      if (cutF >= c0.voice.duration - 0.05) return say("말이 끝난 뒤라 나눌 수 없어요 — [뒤 지우기]로 줄여 주세요");
      const id2 = uid();
      change((p) => {
        const g = findClip(p, c0.id);
        if (!g) return;
        const c = g.clip;
        const second: Clip = structuredClone(c);
        second.id = id2;
        delete second.subText;
        delete second.trans;
        const ws = c.words || [];
        c.words = ws.filter((w) => (w.s + w.e) / 2 < cutF);
        second.words = ws.filter((w) => (w.s + w.e) / 2 >= cutF);
        c.text = c.words.filter((w) => !w.del).map((w) => w.w).join(" ");
        second.text = second.words.filter((w) => !w.del).map((w) => w.w).join(" ");
        splitVoice(c, second, cutF);
        splitLook(c, second, loc);
        const cb = clipKeyBase(p, c, RW, RH);
        const k1 = cutKeys(c.kf, 0, loc, 0, cb), k2 = cutKeys(c.kf, loc, it.dur, loc, cb);
        if (k1) c.kf = k1;
        if (k2) second.kf = k2;
        g.scene.clips.splice(g.idx + 1, 0, second);
        for (const l of p.layers || []) {
          if (typeof l.w0 === "number") { if (l.from === c.id && l.w0 >= c.words.length) { l.from = id2; if (l.to === c.id) l.to = id2; l.w0 -= c.words.length; if (typeof l.w1 === "number") l.w1 -= c.words.length; } continue; }
          if (l.from === c.id && (Number(l.ts) || 0) >= loc) { l.from = id2; l.ts = +((Number(l.ts) || 0) - loc).toFixed(3) || undefined; }
          if (l.to === c.id && !(typeof l.te === "number" && l.te <= loc)) { l.to = id2; if (typeof l.te === "number") l.te = +(l.te - loc).toFixed(3); }
        }
      });
      if (mode === "timeline") setPicks([{ kind: "clip", id: c0.id }, { kind: "clip", id: id2 }]);
      else setSelected([c0.id, id2]);
      return say("재생 막대 자리에서 나눴어요 (목소리는 그대로)");
    }
    const newId = uid();
    change((p) => {
      const g = findClip(p, c0.id);
      if (!g) return;
      const c = g.clip;
      const second: Clip = structuredClone(c);
      second.id = newId;
      delete second.subText; // 따로 고친 자막은 앞 클립에만
      delete second.trans; // 앞에서 들어오는 화면전환은 앞 클립 것
      if (c.type !== "voice" && c.src) {
        const ts = sourceTimeAt(c, loc);
        const nA = (c.words || []).filter((w) => (w.s + w.e) / 2 < ts).length;
        second.words = (c.words || []).slice(nA);
        second.text = second.words.map((w) => w.w).join(" ");
        c.words = (c.words || []).slice(0, nA);
        c.text = c.words.map((w) => w.w).join(" ");
        second.src = { ...c.src, s: +ts.toFixed(3) };
        c.src = { ...c.src, e: +ts.toFixed(3) };
        splitExtras(structuredClone(c), [c, second]);
        // 단어 구간 레이어 — 뒤로 간 단어면 뒤 클립으로
        for (const l of p.layers || []) if (l.from === c.id && typeof l.w0 === "number" && l.w0 >= nA) { l.from = newId; l.to = l.to === c.id ? newId : l.to; l.w0 -= nA; if (typeof l.w1 === "number") l.w1 -= nA; }
      } else {
        const hold = it.dur;
        c.hold = +loc.toFixed(2);
        second.hold = +(hold - loc).toFixed(2);
        if (second.visual && isVid(second.visual.asset)) second.visual = { ...second.visual, s: +(second.visual.s + loc).toFixed(3) };
        if (c.type === "voice") { delete second.pad; delete c.pad; }
      }
      splitLook(c, second, loc);
      const cb = clipKeyBase(p, c, RW, RH);
      const k1 = cutKeys(c.kf, 0, loc, 0, cb), k2 = cutKeys(c.kf, loc, it.dur, loc, cb);
      if (k1) c.kf = k1;
      if (k2) second.kf = k2;
      g.scene.clips.splice(g.idx + 1, 0, second);
      // 초 단위 구간 레이어 — 나눈 자리 뒤에서 시작·끝나면 뒤 클립 기준으로
      for (const l of p.layers || []) {
        if (typeof l.w0 === "number") continue;
        if (l.from === c.id && (Number(l.ts) || 0) >= loc) { l.from = newId; l.ts = +((Number(l.ts) || 0) - loc).toFixed(3) || undefined; }
        if (l.to === c.id && !(typeof l.te === "number" && l.te <= loc)) { l.to = newId; if (typeof l.te === "number") l.te = +(l.te - loc).toFixed(3); }
      }
    });
    if (mode === "timeline") setPicks([{ kind: "clip", id: c0.id }, { kind: "clip", id: newId }]);
    else setSelected([c0.id, newId]);
    say("재생 막대 자리에서 클립을 나눴어요");
  };
  /* ── 타임라인에서 고른 것 (프리미어처럼 모든 것) ── */
  const [picks, setPicksState] = useState<Pick[]>([]);
  // 타임라인에서 고른 클립 = 텍스트 편집에서 고른 클립 — 자막 옮기기·꾸미기(선택 클립)가 고른 클립에 들어가게 (2026-12-24 "하단 메인자막 선택하고 움직여도")
  useEffect(() => {
    if (mode !== "timeline") return;
    const ids = [...new Set(picks.filter((x) => x.kind === "clip" || x.kind === "sub" || x.kind === "src" || x.kind === "voice").map((x) => x.id))];
    if (ids.length) setSelected((cur) => (cur.length === ids.length && cur.every((x, i) => x === ids[i]) ? cur : ids));
  }, [picks, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const [magnet, setMagnet] = useState(true);
  // 자동 맞춤 · 미리보기 축 — 캡컷 도구 줄처럼 따로 켜고 끈다 (2026-12-24), 켠 상태는 기억
  const [snapOn, setSnapOn] = useState(() => { try { return localStorage.getItem("studioVideo.snap") !== "0"; } catch { return true; } });
  const [axisOn, setAxisOn] = useState(() => { try { return localStorage.getItem("studioVideo.axis") === "1"; } catch { return false; } });
  const togSnap = () => { const n = !snapOn; setSnapOn(n); try { localStorage.setItem("studioVideo.snap", n ? "1" : "0"); } catch {} };
  const togAxis = () => { const n = !axisOn; setAxisOn(n); try { localStorage.setItem("studioVideo.axis", n ? "1" : "0"); } catch {} };
  const hoverBase = useRef<number | null>(null); // 미리보기 축으로 보는 중 — 원래 재생 막대 시각
  const [hoverOn, setHoverOn] = useState(false);
  const onAxisHover = (t: number | null) => {
    if (t === null) { if (hoverBase.current !== null) { const b0 = hoverBase.current; hoverBase.current = null; setHoverOn(false); player.current?.seek(b0); } return; }
    if (hoverBase.current === null) { hoverBase.current = time; setHoverOn(true); }
    player.current?.seek(t);
  };
  const layerClip = useRef<{ l: Layer; ds: number; len: number }[]>([]); // 타임라인 복사한 레이어 (첫 것 시작에서 떨어진 초 · 길이)
  /** 고르기 — 미리보기 손잡이·오른쪽 속성 칸이 따라오게 예전 상태(selLayer·selected·visualClip·transClip·tlSel)도 맞춘다 */
  const setPicks = (list: Pick[]) => {
    setPicksState(list);
    const f = list[0];
    const sb = list.find((x) => x.kind === "sub");
    setSubLineSel(sb?.lines?.length ? { clip: sb.id, i: sb.lines[0], n: 0 } : null); // 고른 자막 칸 (여럿이면 첫 칸이 오른쪽 칸에 보인다)
    setSelWord(null);
    const lay = list.find((x) => x.kind === "layer");
    setSelLayer(lay ? lay.id : "");
    if (lay) setAnimTarget(lay.id);
    setSelected([...new Set(list.filter((x) => x.kind !== "layer").map((x) => x.id))]);
    setTlSel(f && f.kind !== "clip" && f.kind !== "layer" ? { kind: f.kind, id: f.id } : null);
    if (f?.kind === "clip") setVisualClip(f.id);
    if (f?.kind === "trans") {
      const c = findClip(pref.current, f.id)?.clip;
      if (c && !c.trans) actions.openTrans(f.id, true);
      setTransClip(f.id);
    }
    // 오른쪽 속성 칸은 고른 것을 따라간다 — 덮어 띄운 칸(애니메이션·목소리…)은 닫는다
    if (panel && !LIB_KINDS.includes(panel)) setPanel("");
  };
  // 넣기·미리보기에서 고른 레이어 → 타임라인도 그것을 고른다
  useEffect(() => {
    if (mode !== "timeline" || !selLayer || picks.some((x) => x.kind === "layer" && x.id === selLayer)) return;
    setPicksState([{ kind: "layer", id: selLayer }]);
  }, [selLayer, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * V·A 트랙 정하기 — 정해 둔 트랙(track) 그대로, 없으면 TimelineView 와 같은 규칙으로 쌓은 자리를 굳힌다.
   *  V 트랙 순서 = 겹치는 순서 (위가 앞) → layers 배열도 트랙 순서로 다시 놓는다 (layerZ = 1, 텍스트 편집·굽기는 배열 순서 그대로)
   *  want: 옮길 레이어 → 트랙. 그 트랙 그 시간에 다른 것이 있으면 위(V)·아래(A) 빈 트랙으로
   */
  /** 순서를 바꾼 뒤 — 트랙을 그 순서대로 다시 쌓는다 (트랙 순서 = 겹치는 순서, 2026-12-24) */
  const retrack = (p: Project) => {
    for (const x of p.layers || []) if ((x.type === "image" || x.type === "text") && !x.news) delete x.track;
    settleTracks(p);
  };
  // 타임라인 편집 — 트랙이 없는 레이어(새로 넣은 것·옛 프로젝트)는 지금 보이는 자리로 트랙을 굳힌다. 그래야 타임라인 줄 = 화면 겹침 순서
  useEffect(() => {
    if (mode !== "timeline") return;
    const its = flatten(project).items;
    if (!(project.layers || []).some((l) => (l.type === "image" || l.type === "text") && !l.news && !l.lead && typeof l.track !== "number" && layerRange(project, l, its))) return;
    change((p) => settleTracks(p), false);
  }, [project, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const settleTracks = (p: Project, want: Record<string, number> = {}) => {
    const its = flatten(p).items;
    const rg = new Map<string, { s: number; e: number }>();
    for (const l of p.layers || []) { const r = layerRange(p, l, its); if (r) rg.set(l.id, r); }
    const overlap = (a: string, b: string) => { const x = rg.get(a), y2 = rg.get(b); return Boolean(x && y2 && x.s < y2.e - 0.001 && y2.s < x.e - 0.001); };
    // 지금 자리 (TimelineView vPlace·aPlace 와 같은 규칙)
    const vis = zLayers(p, p.layers || []).filter((l) => rg.has(l.id));
    const vt = new Map<string, number>();
    for (const l of vis) {
      let t = typeof l.track === "number" && l.track >= 2 ? l.track : 2;
      if (!(typeof l.track === "number" && l.track >= 2)) for (const [id, tr] of vt) if (overlap(id, l.id)) t = Math.max(t, tr + 1);
      vt.set(l.id, t);
    }
    const aud = (p.layers || []).filter((l) => (l.type === "music" || l.type === "sfx") && rg.has(l.id));
    const at = new Map<string, number>();
    for (const l of aud.filter((x) => typeof x.track === "number" && x.track >= 3)) at.set(l.id, l.track!);
    for (const l of [...aud.filter((x) => !(typeof x.track === "number" && x.track >= 3) && x.type === "music"), ...aud.filter((x) => !(typeof x.track === "number" && x.track >= 3) && x.type === "sfx")]) {
      let t = 3;
      while ([...at].some(([id, tr]) => tr === t && overlap(id, l.id))) t++;
      at.set(l.id, t);
    }
    // 옮기기 — 겹치면 빈 트랙으로
    for (const [id, t0] of Object.entries(want)) {
      const isA = at.has(id);
      const m = isA ? at : vt;
      m.delete(id);
      let t = Math.max(isA ? 3 : 2, t0);
      while ([...m].some(([o, tr]) => tr === t && overlap(o, id))) t++;
      m.set(id, t);
    }
    for (const l of p.layers || []) {
      if (vt.has(l.id)) l.track = vt.get(l.id);
      else if (at.has(l.id)) l.track = at.get(l.id);
    }
    // 겹치는 순서 = 트랙 순서 (같은 트랙 안은 예전 순서)
    const zi = new Map(vis.map((l, i) => [l.id, i]));
    const visSorted = [...vis].sort((a, b) => (vt.get(a.id)! - vt.get(b.id)!) || (zi.get(a.id)! - zi.get(b.id)!));
    const visIds = new Set(visSorted.map((l) => l.id));
    p.layers = [...(p.layers || []).filter((l) => !visIds.has(l.id)), ...visSorted];
    p.layerZ = 1;
    const nv = Math.max(1, ...[...vt.values()]), na = Math.max(2, ...[...at.values()]);
    p.tl = { ...(p.tl || {}), v: Math.max(p.tl?.v ?? 1, nv), a: Math.max(p.tl?.a ?? 2, na) };
  };

  /** 레이어 끌기 — 시각 [s, e] (영상 전체 초) · 트랙. 앞 끝을 바꾸면 키프레임은 그 자리 그대로 */
  const moveOrig = useRef<Map<string, { s: number; e: number; kf?: Keyframe[]; vs?: number; offset?: number }>>(new Map());
  const layersMove = (moves: { id: string; s: number; e: number; track?: number; /** 앞을 이만큼(초) 잘라 내고 놓기 — [동기화] */ cut?: number }[], first: boolean) => {
    const its = flatten(pref.current).items;
    if (!its.length) return;
    if (first) {
      moveOrig.current = new Map();
      for (const m of moves) {
        const l0 = (pref.current.layers || []).find((x) => x.id === m.id);
        const r = l0 ? layerRange(pref.current, l0, its) : null;
        if (l0 && r) moveOrig.current.set(m.id, { s: r.s, e: r.e, kf: l0.kf, vs: l0.vs, offset: l0.offset });
      }
    }
    change((p) => {
      const want: Record<string, number> = {};
      // 메인 클립 끝 너머로 끌면 — 캡컷처럼 영상이 그만큼 길어진다 (끝에 빈 공간 클립, 2026-12-24 사장님 "밖으로 움직여지지가 않아")
      let its = flatten(p).items;
      const tot = its.length ? its[its.length - 1].start + its[its.length - 1].dur : 0;
      const maxE = Math.max(...moves.map((m) => m.e));
      if (maxE > tot + 0.01) {
        const sc = p.scenes[p.scenes.length - 1];
        const last = sc.clips[sc.clips.length - 1];
        const more = +(maxE - tot).toFixed(3);
        if (last?.gap && last.type === "silence") last.hold = +((Number(last.hold) || 0) + more).toFixed(3);
        else sc.clips.push({ id: uid(), type: "silence", text: "", words: [], hold: more, gap: true, blank: true, sub: false } as Clip);
        its = flatten(p).items;
      }
      for (const m of moves) {
        const l = (p.layers || []).find((x) => x.id === m.id);
        const o = moveOrig.current.get(m.id);
        if (!l || !o) continue;
        const sp = spanOfTimes(its, m.s, m.e);
        l.from = sp.from;
        l.to = sp.to;
        if (sp.ts === undefined) delete l.ts; else l.ts = sp.ts;
        if (sp.te === undefined) delete l.te; else l.te = sp.te;
        delete l.w0;
        delete l.w1;
        // 앞 끝 다듬기 (길이가 바뀜) — 키프레임·영상 시작·음악 시작이 그 자리에 머물게
        const resized = !m.cut && Math.abs(m.e - m.s - (o.e - o.s)) > 1e-3;
        const dS = m.s - o.s;
        if (resized && Math.abs(dS) > 1e-3) {
          if (o.kf?.length) l.kf = o.kf.map((k) => ({ ...k, t: +(k.t - dS).toFixed(3) }));
          if (l.asset && p.assets[l.asset]?.kind === "video") l.vs = Math.max(0, +((o.vs || 0) + dS).toFixed(3));
          if (l.type === "music") l.offset = Math.max(0, +((o.offset || 0) + dS).toFixed(3));
        }
        if (m.cut) {
          if (o.kf?.length) l.kf = o.kf.map((k) => ({ ...k, t: +(k.t - m.cut!).toFixed(3) }));
          if (l.type === "music") l.offset = +((o.offset || 0) + m.cut).toFixed(3); else l.vs = +((o.vs || 0) + m.cut).toFixed(3);
        }
        if (typeof m.track === "number") want[m.id] = m.track;
      }
      if (Object.keys(want).length || mode === "timeline") settleTracks(p, want);
    }, first);
  };

  /** 트랙 단추·메뉴 */
  const trackOp = (op: TrackOp, track: string, arg?: string) => change((p) => {
    settleTracks(p);
    const tl = { ...(p.tl || {}) };
    const nm = /^([VA])(\d+)$/.exec(track);
    // 지금 보이는 줄 수(레이어가 차지한 줄 포함) 위에 하나 더 — 정해 둔 수(tl.v)가 쓰는 줄보다 작으면 늘지 않았다 (2026-12-24 사장님 "영상트랙추가해도 추가가 안되네")
    const used = (vis: boolean) => Math.max(0, ...(p.layers || []).filter((l) => (vis ? l.type === "image" || l.type === "text" : l.type === "music" || l.type === "sfx")).map((l) => Number(l.track) || 0));
    //  빈 트랙은 캡컷처럼 숨기므로, 추가한 트랙은 extraV·extraA 에 적어 비어 있어도 보이게
    if (op === "addV") { const n = Math.max(1, used(true), ...(tl.extraV || [])) + 1; tl.extraV = [...(tl.extraV || []), n]; tl.v = Math.max(tl.v ?? 1, n); }
    else if (op === "addA") { const n = Math.max(2, used(false), ...(tl.extraA || [])) + 1; tl.extraA = [...(tl.extraA || []), n]; tl.a = Math.max(tl.a ?? 2, n); }
    else if (op === "rename") tl.names = { ...(tl.names || {}), [track]: String(arg || "").trim() || undefined } as Record<string, string>;
    else if (op === "lock") tl.lock = tl.lock?.includes(track) ? tl.lock.filter((x) => x !== track) : [...(tl.lock || []), track];
    else if (op === "hide") {
      if (track === "V1") p.settings.off = { ...(p.settings.off || {}), visual: !p.settings.off?.visual || undefined };
      else if (track === "A1") p.settings.off = { ...(p.settings.off || {}), source: !p.settings.off?.source || undefined };
      else if (track === "A2") p.settings.off = { ...(p.settings.off || {}), voice: !p.settings.off?.voice || undefined };
      else if (track === "SUB") p.settings.subtitle.on = !p.settings.subtitle.on;
      else if (nm) {
        const isA = nm[1] === "A";
        const ls = (p.layers || []).filter((l) => l.track === Number(nm[2]) && (isA ? l.type === "music" || l.type === "sfx" : l.type === "image" || l.type === "text"));
        const allOff = ls.length > 0 && ls.every((l) => l.off);
        for (const l of ls) l.off = allOff ? undefined : true;
      }
    } else if (op === "del" && (track === "A1" || track === "A2")) {
      // A1 영상 소리 · A2 AI 목소리 — 줄은 고정이라 안의 소리를 모두 끈다 (클립 속성 [오디오]에서 다시 켤 수 있다)
      for (const sc of p.scenes) for (const c of sc.clips) {
        if (track === "A2") { if (c.type === "voice" && c.voice) c.muted = true; }
        else if (c.type === "voice") delete c.visualVolume;
        else if (c.src) c.muted = true;
      }
    } else if (op === "del" && nm) {
      const n = Number(nm[2]);
      const isA = nm[1] === "A";
      const on = (l: Layer) => (isA ? l.type === "music" || l.type === "sfx" : l.type === "image" || l.type === "text");
      p.layers = (p.layers || []).filter((l) => !(on(l) && l.track === n));
      for (const l of p.layers) if (on(l) && typeof l.track === "number" && l.track > n) l.track -= 1;
      if (isA) tl.a = Math.max(2, (tl.a ?? 2) - 1);
      else tl.v = Math.max(1, (tl.v ?? 1) - 1);
      const shift = (xs?: number[]) => { const o = (xs || []).filter((x) => x !== n).map((x) => (x > n ? x - 1 : x)); return o.length ? o : undefined; };
      if (isA) tl.extraA = shift(tl.extraA); else tl.extraV = shift(tl.extraV);
      if (tl.names) delete tl.names[track];
    }
    p.tl = tl;
  });

  /** 오른쪽 위 트랙에 사진·영상·소리 놓기 — 놓은 시각부터 (사진 3초, 영상은 그 길이) */
  const dropOver = async (t: number, track: number, raw: string) => {
    const item = await dropItem(raw);
    if (!item) return;
    const a = await ensureAsset(item);
    const rg = rangeOf(raw), part = partOf(raw); // 미리보기에서 찍은 시작·끝 · 화면만/소리만
    const snd = a.kind === "audio" || part === "a"; // 영상에서 소리만도 소리 줄로
    if (part === "a" && a.kind === "video" && a.hasAudio === false) return say("이 영상에는 소리가 없어요");
    const full = a.duration || (snd ? 5 : 3);
    const aLen = rg ? Math.max(0.1, Math.min(rg.e, full) - rg.s) : full;
    let its = flatten(pref.current).items;
    if (!its.length) {
      if (!snd) return;
      // 빈 타임라인에 소리부터 — 그 길이만큼 빈 화면을 깔고 (2026-12-25)
      insertAt([{ id: uid(), type: "voice", text: "", words: [], voice: null, visual: null, hold: Math.max(0.5, aLen) }], undefined, false);
      its = flatten(pref.current).items;
      if (!its.length) return;
    }
    const tot = its[its.length - 1].start + its[its.length - 1].dur;
    const s0 = Math.max(0, Math.min(t, tot - 0.3));
    const len = snd || a.kind === "video" ? Math.max(0.1, aLen) : 3;
    const sp = spanOfTimes(its, s0, Math.min(tot, s0 + len));
    const id = uid();
    change((p) => {
      const l = (snd
        ? { id, type: "music", name: a.name, file: a.path, url: a.url, volume: 0.6, fadeIn: 0, fadeOut: 0, offset: rg ? +rg.s.toFixed(3) : 0, loop: false, from: sp.from, to: sp.to }
        : { id, type: "image", asset: a.id, name: a.name, x: 0.5, y: 0.5, w: a.kind === "video" ? 0.5 : 0.35, opacity: 1, from: sp.from, to: sp.to, ...(a.kind === "video" ? { vs: rg ? +rg.s.toFixed(3) : 0, volume: part === "v" ? 0 : 1 } : {}) }) as Layer;
      if (sp.ts !== undefined) l.ts = sp.ts;
      if (sp.te !== undefined) l.te = sp.te;
      p.layers = [...(p.layers || []), l];
      settleTracks(p, { [id]: snd ? Math.max(3, track) : track });
    });
    setPicks([{ kind: "layer", id }]);
    say(snd ? "소리를 넣었어요" : a.kind === "video" ? "영상을 위 트랙에 올렸어요 (화면 속 화면) — 미리보기에서 끌어 옮기고 크기를 바꿔요" : "사진을 위 트랙에 올렸어요");
  };

  /** 고른 것 기준 시각 — 레이어 [s, e] / 클립 */
  const pickRange = (pk: Pick) => {
    const its = flatten(pref.current).items;
    if (pk.kind === "layer") {
      const l = (pref.current.layers || []).find((x) => x.id === pk.id);
      return l ? layerRange(pref.current, l, its) : null;
    }
    const it = its.find((x) => x.clip.id === pk.id);
    return it ? { s: it.start, e: it.start + it.dur } : null;
  };
  /** 레이어를 재생 막대 자리에서 둘로 (키프레임·영상 시작·음악 시작 이어서) */
  const splitLayer = (p: Project, id: string, t: number) => {
    const its = flatten(p).items;
    const l = (p.layers || []).find((x) => x.id === id);
    const r = l ? layerRange(p, l, its) : null;
    if (!l || !r || t <= r.s + 0.05 || t >= r.e - 0.05) return false;
    const cut = t - r.s;
    const b: Layer = structuredClone(l);
    b.id = uid();
    const s1 = spanOfTimes(its, r.s, t), s2 = spanOfTimes(its, t, r.e);
    const put = (x: Layer, sp: ReturnType<typeof spanOfTimes>) => {
      x.from = sp.from;
      x.to = sp.to;
      if (sp.ts === undefined) delete x.ts; else x.ts = sp.ts;
      if (sp.te === undefined) delete x.te; else x.te = sp.te;
      delete x.w0;
      delete x.w1;
    };
    put(l, s1);
    put(b, s2);
    if (l.kf?.length) {
      const base = { x: l.x ?? 0.5, y: l.y ?? 0.5, s: 1, r: Number(l.rot) || 0, o: 1, t: 0 };
      const props = KF_PROPS.filter((q) => kfAny(l.kf, q));
      const only = props.length === KF_PROPS.length ? undefined : props;
      const ka = kfAt(l.kf, cut, base)!;
      const k1 = l.kf.filter((k) => k.t < cut - 1e-3), k2 = l.kf.filter((k) => k.t > cut + 1e-3).map((k) => ({ ...k, t: +(k.t - cut).toFixed(3) }));
      l.kf = kfSort([...k1, { ...ka, t: +cut.toFixed(3), e: undefined, only }]);
      b.kf = kfSort([{ ...ka, t: 0, e: (l.kf.filter((k) => k.t <= cut).pop() || ka).e, only }, ...k2]);
    }
    if (l.asset && p.assets[l.asset]?.kind === "video") b.vs = +((l.vs || 0) + cut).toFixed(3);
    if (l.type === "sfx") b.offset = +((l.offset || 0) + cut).toFixed(3); // 효과음 — 뒤 조각은 소리 중간부터
    if (l.type === "music") { b.offset = +((l.offset || 0) + cut).toFixed(3); l.fadeOut = 0; b.fadeIn = 0; }
    if (l.anim) { l.anim = { ...l.anim, out: undefined }; b.anim = { ...b.anim, in: undefined }; } // 이어지는 곳에서 사라졌다 나타나지 않게
    const i = p.layers!.findIndex((x) => x.id === id);
    p.layers!.splice(i + 1, 0, b);
    return true;
  };

  /** 재생 막대 자리에서 나누기 (Ctrl+B) — 고른 것 (레이어들 / 클립), 아무것도 안 골랐으면 메인 클립 */
  /** 나눈 두 클립 — 인 애니메이션·페이드 인은 앞에만, 아웃은 뒤에만, 볼륨 점은 제 자리로 */
  const splitLook = (c: Clip, d: Clip, loc: number) => {
    // 색 조정 키프레임·마스크 키프레임 — 자른 자리 값으로 이어지게 나눈다
    for (const [x, back] of [[c, false], [d, true]] as const) {
      const cutK = (m: FxMask): FxMask => { if (!m.k?.length) return m; const e = maskAt(m, loc), at = { t: back ? 0 : +loc.toFixed(3), x: e.x, y: e.y, w: e.w, h: e.h, r: e.r || 0, f: e.f || 0, c: e.c || 0 }; return { ...m, k: back ? [at, ...m.k.filter((z) => z.t > loc + 0.03).map((z) => ({ ...z, t: +(z.t - loc).toFixed(3) }))] : [...m.k.filter((z) => z.t < loc - 0.03), at] }; };
      const f = x.fx; if (!f) continue;
      if (f.mask) f.mask = cutK(f.mask); if (f.more) f.more = f.more.map(cutK);
      const g = f.grade; if (!g) continue;
      if (g.mask) g.mask = cutK(g.mask); if (g.more) g.more = g.more.map(cutK);
      if (g.kf) g.kf = Object.fromEntries(Object.entries(g.kf).map(([k, q]) => { const e: [number, number] = [back ? 0 : +loc.toFixed(3), +gradeVal(g, k, loc).toFixed(2)]; return [k, back ? [e, ...q.filter((z) => z[0] > loc + 0.03).map((z) => [+(z[0] - loc).toFixed(3), z[1]] as [number, number])] : [...q.filter((z) => z[0] < loc - 0.03), e]]; }));
    }
    delete c.fadeOut; delete d.fadeIn;
    if (c.volKf?.length) { const g = volAt(c.volKf, loc), a = c.volKf.filter((k) => k.t < loc), z = c.volKf.filter((k) => k.t >= loc).map((k) => ({ ...k, t: +(k.t - loc).toFixed(3) })); c.volKf = [...a, { t: +loc.toFixed(3), g }]; d.volKf = [{ t: 0, g }, ...z.filter((k) => k.t > 0.01)]; }
    if (c.fx?.anim && !c.fx.anim.mix) { const { in: i, out: o } = c.fx.anim; if (i) c.fx.anim = { in: i }; else delete c.fx.anim; if (d.fx) { if (o) d.fx.anim = { out: o }; else delete d.fx.anim; } }
  };
  /** 1번 트랙 클립과 같이 고른 것 가운데 [동기화]로 묶인 것은 뺀다 — 클립을 자르면 저절로 같이 잘린다 */
  const loneLays = () => {
    const withClip = picks.some((x) => x.kind === "clip" || x.kind === "src");
    return { withClip, lays: picks.filter((x) => x.kind === "layer").map((x) => x.id).filter((id) => !(withClip && (project.layers || []).find((l) => l.id === id)?.mate)) };
  };
  /** 여러 번 고친 것을 되돌리기 한 번으로 */
  const asOne = (fn: () => void) => {
    const was = JSON.stringify(pref.current), past = hist.current.past.slice();
    fn();
    if (JSON.stringify(pref.current) !== was) hist.current.past = [...past, was].slice(-100);
  };
  /* ── 화면 바꾸기 A·B·C (2026-12-25 사장님) — 동기화한 영상 가운데 어느 것을 보일지 ── */
  const cams = useMemo(() => (mode === "timeline" ? camsOf(project) : []), [project, mode]);
  /** 바꿀 자리 — 고른 조각들, 없으면 재생 막대가 있는 조각 */
  const camSpots = () => {
    const rs = picks.filter((x) => x.kind === "clip" || x.kind === "src" || (x.kind === "layer" && (project.layers || []).find((l) => l.id === x.id)?.mate)).map((x) => pickRange(x)).filter((r): r is { s: number; e: number } => Boolean(r));
    if (rs.length) return rs;
    const it = flat.items.find((x) => time >= x.start && time < x.start + x.dur) || flat.items[flat.items.length - 1];
    return it ? [{ s: it.start, e: it.start + it.dur }] : [];
  };
  const camNow = useMemo(() => { if (!cams.length) return 0; const r = playing ? null : camSpots()[0]; return camAt(project, r && (time < r.s || time >= r.e) ? (r.s + r.e) / 2 : time, cams, flat.items); }, [cams, project, picks, time, playing, flat]); // eslint-disable-line react-hooks/exhaustive-deps
  const liveEnd = useRef(0); // 재생하며 바꾸는 동안 처음 정한 끝 — 연달아 눌러도 다음 화면까지 덮지 않게
  useEffect(() => { liveEnd.current = 0; }, [playing]);
  const camPick = (k: number) => {
    if (!cams[k]) return;
    let ok = false;
    if (playing) { // 재생하면서 — 누른 때부터 지금 화면이 끝나는 데까지
      const t = player.current?.time() ?? time, p0 = pref.current;
      if (camAt(p0, t + 0.02, cams) === k) return;
      const e = t < liveEnd.current - 0.1 ? liveEnd.current : camUntil(p0, t, cams);
      liveEnd.current = e;
      change((p) => { ok = setCam(p, t, e, k, splitLayer); });
    } else {
      const at = camSpots();
      change((p) => { for (const r of at) if (setCam(p, r.s, r.e, k, splitLayer)) ok = true; });
    }
    if (!ok) say(`${cams[k].letter} 영상은 이 자리에 없어요`);
  };
  const camAuto = () => {
    if (cams.length < 2) return say("두 영상을 고르고 오른쪽 클릭 → [동기화]를 먼저 해 주세요");
    if (flat.items.length < 2 && !flat.items.some((x) => x.clip.words?.length)) return say("[AI 음성 분석]을 먼저 해 주세요 — 문장이 끝나는 곳에서 화면을 바꿔요");
    let n = 0;
    asOne(() => { change((p) => { chopByCells(p); }); change((p) => { n = alternate(p); }); });
    setPicks([]);
    say(n ? `화면을 ${n}번 바꿨어요 (되돌리기 Ctrl+Z)` : "번갈아 넣을 자리가 없어요");
  };
  const splitPicked = () => {
    const { withClip, lays } = loneLays();
    if (mode === "timeline" && withClip) return asOne(() => { if (lays.length) change((p) => { for (const id of lays) splitLayer(p, id, time); }); splitHere(); });
    if (mode === "timeline" && lays.length) {
      let n = 0;
      change((p) => { for (const id of lays) if (splitLayer(p, id, time)) n++; });
      return say(n ? `재생 막대 자리에서 ${n}개를 나눴어요` : "고른 것이 재생 막대 자리에 없어요");
    }
    splitHere();
  };
  /** 재생 막대 앞(l)·뒤(r) 지우기 — 고른 레이어, 아니면 지금 클립 */
  const trimPicked = (side: "l" | "r") => {
    const { lays } = loneLays();
    if (mode === "timeline" && lays.length) {
      const moves = lays.map((id) => {
        const r = pickRange({ kind: "layer", id });
        if (!r || time <= r.s + 0.05 || time >= r.e - 0.05) return null;
        return side === "l" ? { id, s: time, e: r.e } : { id, s: r.s, e: time };
      }).filter(Boolean) as { id: string; s: number; e: number }[];
      if (!moves.length) return say("고른 것이 재생 막대 자리에 없어요");
      layersMove(moves, true);
      return say(side === "l" ? "재생 막대 앞을 잘라 냈어요" : "재생 막대 뒤를 잘라 냈어요");
    }
    trimHere(side);
  };
  /** [전환] 탭에서 끌어 클립 사이에 놓기 (2026-10-25 사장님) — 비디오: 화면전환 · 오디오: 크로스페이드 1초 */
  const dropTrans = (clipId: string, d: TransDrop) => {
    change((p) => {
      const c = findClip(p, clipId)?.clip;
      if (!c) return;
      if (d.kind === "audio") c.xfade = c.xfade || 1;
      else c.trans = { ...(c.trans || {}), type: d.type, a: c.trans?.a ?? 0.5, b: c.trans?.b ?? 0.5, sfx: transSfxOn() ? sfxFor(d.type) : undefined };
    });
    setPicks([{ kind: "trans", id: d.kind === "audio" ? clipId + ":a" : clipId }]);
    say(d.kind === "audio" ? "크로스페이드를 넣었어요 — 막대 끝을 끌면 길이가 바뀌어요" : `${transLabel(d.type)} 전환을 넣었어요 — 막대 끝을 끌면 길이가 바뀌어요`);
  };
  /** 소리 크기 선 (타임라인 소리 트랙을 넓혔을 때) — 전체 크기 또는 볼륨 키프레임 (2026-10-25) */
  const volSet = (tg: { kind: "clip" | "layer"; id: string }, pt: { volume?: number; volKf?: VolKf[] | null }, first: boolean) => {
    change((p) => {
      const x = tg.kind === "clip" ? findClip(p, tg.id)?.clip : (p.layers || []).find((l) => l.id === tg.id);
      if (!x) return;
      if (typeof pt.volume === "number") {
        const v = +Math.max(0, Math.min(2, pt.volume)).toFixed(3);
        x.volume = tg.kind === "clip" && Math.abs(v - 1) < 0.01 ? undefined : v;
        x.muted = v <= 0.0101 || undefined;
      }
      if (pt.volKf === null) delete x.volKf;
      else if (pt.volKf) { x.volKf = pt.volKf; x.muted = undefined; }
    }, first);
  };
  /** 전환 막대 끝 끌기 — 경계 앞뒤 같은 길이 */
  const transLen = (clipId: string, half: number, audio: boolean, first: boolean) => {
    change((p) => {
      const c = findClip(p, clipId)?.clip;
      if (!c) return;
      if (audio) c.xfade = +Math.max(0.1, Math.min(4, half * 2)).toFixed(2);
      else if (c.trans) { const h = +Math.max(TRANS_MIN / 2, Math.min(TRANS_MAX, half)).toFixed(2); c.trans.a = h; c.trans.b = h; }
    }, first);
  };
  /** 올린 영상의 소리를 음악 레이어로 떼어 낸다 (서로 pair) */
  const splitSound = (p: Project, l: Layer): Layer | null => {
    const a = l.asset ? p.assets[l.asset] : null;
    if (!a) return null;
    const au: Layer = { id: uid(), type: "music", name: a.name, file: a.path, url: a.url, volume: l.muted ? 0 : l.volume ?? 1, fadeIn: 0, fadeOut: 0, offset: l.vs || 0, loop: false,
      from: l.from, to: l.to, ts: l.ts, te: l.te, w0: l.w0, w1: l.w1, pair: l.id, ...(l.mate && l.sync ? { mate: true, sync: { ...l.sync } } : {}) };
    l.muted = true;
    l.pair = au.id;
    p.layers = [...(p.layers || []), au];
    return au;
  };
  /** [동기화] 할 것 — 기준(1번 트랙 클립)과 맞출 위 영상·소리들. 고른 것이 둘 이상일 때만 (2026-12-25 사장님, 프리미어 동기화처럼) */
  const syncPick = () => {
    const ls = project.layers || [], has = (id?: string) => Boolean(id && project.assets[id]?.hasAudio !== false && project.assets[id]?.kind !== "image");
    let mv = picks.filter((x) => x.kind === "layer").map((x) => ls.find((l) => l.id === x.id)).filter((l): l is Layer => Boolean(l && !l.news && ((l.type === "image" && project.assets[l.asset || ""]?.kind === "video" && has(l.asset)) || (l.type === "music" && l.file))));
    mv = mv.filter((l) => !(l.type === "music" && l.pair && mv.some((q) => q.id === l.pair))); // 영상과 그 소리를 같이 골랐으면 영상 하나로
    const its = flat.items.filter((x) => picks.some((q) => (q.kind === "clip" || q.kind === "src") && q.id === x.clip.id));
    // 소리가 나는 쪽 — 촬영 영상, 없으면 화면으로 올린 영상
    const base = its.map((it) => ({ it, src: it.clip.type !== "voice" && it.clip.src && has(it.clip.src.asset) ? it.clip.src.asset : "", vis: it.clip.visual && project.assets[it.clip.visual.asset]?.kind === "video" && has(it.clip.visual.asset) ? it.clip.visual.asset : "" })).find((x) => x.src || x.vis);
    return base && mv.length ? { ...base, mv } : null;
  };
  const syncing = useRef(false);
  const syncSound = async () => {
    const t = syncPick();
    if (!t || syncing.current) return;
    if (!b.soundSync) return say((b as { web?: boolean }).web ? "동기화는 앱에서 할 수 있어요" : "앱을 껐다 켜면 동기화를 쓸 수 있어요");
    const { clip, start } = t.it;
    if (t.src && Math.abs(srcSpeed(clip) - 1) > 0.001 || t.src && hasCurve(clip)) return say("1번 트랙 클립의 속도를 1배로 돌린 뒤 동기화해 주세요");
    const p0 = pref.current;
    syncing.current = true;
    say("동기화하는 중… 두 소리를 맞춰 보고 있어요");
    // 맞춰 보는 동안 두 클립이 반짝이고, 찾으면 위 클립이 제자리로 미끄러져 간다 (2026-12-25 사장님 "동기화 되는 모습 보여줘")
    const barOf = (k: string) => document.querySelector<HTMLElement>(`[data-pk="${k}"]`);
    const blink = [`clip:${clip.id}`, ...t.mv.map((l) => `layer:${l.id}`)].map((k) => barOf(k)?.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.9)" }, { filter: "brightness(1)" }], { duration: 700, iterations: Infinity }));
    const t0 = performance.now();
    try {
      const got: { l: Layer; offset: number }[] = [], miss: string[] = [];
      for (const l of t.mv) {
        const r = await b.soundSync(p0, t.src || t.vis, l.type === "music" ? l.id : l.asset!);
        if (r) got.push({ l, offset: r.offset }); else miss.push(l.name || "클립");
      }
      await new Promise((q) => setTimeout(q, Math.max(0, 1000 - (performance.now() - t0)))); // 너무 빨리 끝나도 맞추는 모습이 보이게
      const cur = pref.current;
      if (cur.dir !== p0.dir) return;
      if (!got.length) return say("두 소리에서 같은 부분을 찾지 못했어요 — 클립은 그대로 두었어요");
      const its = flatten(cur).items, now = its.find((x) => x.clip.id === clip.id);
      if (!now) return;
      const keep = t.src ? keepRanges(now.clip) : [], first = t.src ? keep[0]?.s ?? now.clip.src!.s : now.clip.visual!.s, last = t.src ? keep[keep.length - 1]?.e ?? now.clip.src!.e : first + now.dur;
      const moves: Parameters<typeof layersMove>[0] = [], done: string[] = [], bind: Parameters<typeof bindMates>[1] = [];
      for (const g of got) {
        const l = (cur.layers || []).find((x) => x.id === g.l.id), r = l && layerRange(cur, l, its);
        if (!l || !r) continue;
        // 이 클립 첫 장면이 기준 영상의 몇 초인지 → 그 초가 나오는 자리. 중간을 잘라 낸 기준 클립은 그 안에 걸리는 곳으로
        const at = (l.type === "music" ? l.offset || 0 : l.vs || 0) + g.offset, x = Math.max(first, Math.min(last, at));
        let acc = 0;
        if (t.src) for (const k of keep) { if (x >= k.e) acc += k.e - k.s; else { acc += Math.max(0, x - k.s); break; } } else acc = x - first;
        const s = now.start + acc + (at - x), cut = Math.max(0, -s), len = r.e - r.s;
        if (len - cut < 0.1) { miss.push(l.name || "클립"); continue; }
        const mv = { s: s + cut, e: s + len, cut: cut || undefined };
        moves.push({ id: l.id, ...mv });
        if (l.pair && (cur.layers || []).some((q) => q.id === l.pair)) moves.push({ id: l.pair, ...mv });
        done.push(l.id);
        if (t.src) bind.push({ id: l.id, a: t.src, off: g.offset });
      }
      if (!moves.length) return say("겹치는 부분이 없어서 맞추지 못했어요 — 클립은 그대로 두었어요");
      const was = done.map((id) => ({ id, el: barOf(`layer:${id}`) })).map((x) => ({ id: x.id, left: x.el?.offsetLeft, width: x.el?.offsetWidth }));
      flushSync(() => { // 바로 그리고 이어서 움직인다 — 도착 자리가 먼저 비치지 않게
      layersMove(moves, true);
      // 소리는 1번 트랙 것 하나만 — 위 영상 소리는 따로 떼어 꺼 둔다 (되돌리기는 한 번에)
      change((p) => {
        for (const id of done) {
          const l = (p.layers || []).find((x) => x.id === id);
          if (!l || l.type !== "image") continue;
          const au = l.pair ? (p.layers || []).find((x) => x.id === l.pair) : splitSound(p, l);
          if (au) { au.off = true; if (!au.volume) au.volume = 1; }
        }
        settleTracks(p);
        // 한 몸으로 묶기 — 앞으로 1번 트랙을 자르면 같이 잘린다 (떼어 둔 소리도)
        bindMates(p, bind.flatMap((g) => { const m = (p.layers || []).find((x) => x.id === g.id)?.pair; return m ? [g, { ...g, id: m }] : [g]; }));
        settleTracks(p);
      }, false);
      });
        for (const w of was) {
          const el = barOf(`layer:${w.id}`);
          if (!el || w.left === undefined) continue;
          el.animate([{ left: `${w.left}px`, width: `${w.width}px` }, { left: `${el.offsetLeft}px`, width: `${el.offsetWidth}px` }], { duration: 900, easing: "cubic-bezier(.3,0,.1,1)" })
            .finished.then(() => [el, barOf(`clip:${clip.id}`)].forEach((x) => x?.animate([{ filter: "brightness(1.9)" }, { filter: "brightness(1)" }], { duration: 600 }))).catch(() => {});
        }
      say(miss.length ? `동기화했어요 — ${miss.join(", ")}은(는) 맞는 소리를 찾지 못해 그대로 두었어요` : t.mv.some((l) => l.type === "image") ? "동기화했어요 — 소리는 1번 트랙 것만 나와요" : "동기화했어요");
    } catch (e) { say(errText(e)); } finally { syncing.current = false; blink.forEach((x) => x?.cancel()); }
  };
  /** [연결 해제] · [연결] (타임라인 오른쪽 클릭, 2026-10-25 사장님 — 프리미어처럼)
   *  메인 클립 = 화면·소리를 따로 고르게 (unlink 표시만). 올린 영상 = 소리를 음악 레이어로 떼어 따로 옮기게 (영상은 소리 끔), 연결하면 다시 하나로 */
  const linkPick = (pk: Pick, link: boolean) => {
    change((p) => {
      if (pk.kind !== "layer") {
        const c = findClip(p, pk.id)?.clip;
        if (c) c.unlink = link ? undefined : true;
        return;
      }
      const ls = p.layers || [];
      const l = ls.find((x) => x.id === pk.id);
      if (!l) return;
      if (link) {
        // 짝을 찾아 하나로 — 영상 쪽에 소리 크기를 돌려주고 소리 레이어는 지운다
        const v = l.type === "music" ? ls.find((x) => x.id === l.pair) : l;
        const au = l.type === "music" ? l : ls.find((x) => x.id === l.pair);
        if (v) { v.muted = au && !au.off && (au.volume ?? 1) > 0 ? undefined : v.muted; if (au) v.volume = au.volume; delete v.pair; }
        if (au && v) p.layers = ls.filter((x) => x.id !== au.id);
        else if (au) delete au.pair; // 영상을 지운 뒤라면 소리만 남긴다
        return;
      }
      splitSound(p, l);
    });
    setPicks([pk]);
    say(link ? "화면과 소리를 다시 연결했어요" : "연결을 풀었어요 — 화면과 소리를 따로 고르고 옮길 수 있어요");
  };
  /** 클립 교체 — PC에서 사진·영상을 골라 그 자리·그 길이 그대로 화면만 바꾼다 (캡컷 [클립 교체], 2026-12-24 사장님)
   *  말소리·자막·효과·키프레임은 그대로. 고른 클립이 여럿이면 모두. 화면 위 사진·영상 레이어도 */
  const replacePicked = async (pk: Pick) => {
    const added = await b.lib.pick({ kinds: "media" });
    const item = added.find((x) => x.kind === "video" || x.kind === "image");
    if (!item) return;
    const a = await ensureAsset(item);
    if (pk.kind === "layer") {
      const lays = picks.some((x) => x.kind === "layer" && x.id === pk.id) ? picks.filter((x) => x.kind === "layer").map((x) => x.id) : [pk.id];
      change((p) => {
        for (const id of lays) {
          const l = (p.layers || []).find((x) => x.id === id);
          if (!l || l.news || !(l.type === "image")) continue;
          l.asset = a.id; l.name = a.name;
          if (a.kind === "video") { l.vs = 0; if (l.volume === undefined) l.volume = 0; } else delete l.vs;
        }
      });
      return say(lays.length > 1 ? `레이어 ${lays.length}개를 바꿨어요` : "이 레이어를 바꿨어요");
    }
    const clipIds = picks.filter((x) => x.kind === "clip" || x.kind === "src").map((x) => x.id);
    const ids = clipIds.includes(pk.id) ? clipIds : [pk.id];
    change((p) => {
      const order = flatten(p).items.map((x) => x.clip.id).filter((x) => ids.includes(x));
      order.forEach((id, k) => {
        const c = findClip(p, id)?.clip;
        if (!c) return;
        c.visual = c.src && c.src.asset === a.id ? null : { asset: a.id, s: 0 };
        if (a.kind === "video" && k > 0 && c.visual) { c.visualCont = true; c.visualHold = true; } else delete c.visualCont;
      });
    });
    say((ids.length > 1 ? `고른 클립 ${ids.length}개 화면을 바꿨어요` : "클립 화면을 바꿨어요") + " · 길이·말소리·자막은 그대로예요");
  };
  /** 고른 것 지우기 — 레이어는 지우고, 클립은 지우고, 자막은 끄고, 소리는 무음, 화면전환은 빼기 */
  const removePicked = () => {
    if (mode !== "timeline" || !picks.length) return removeSel();
    const clips = picks.filter((x) => x.kind === "clip").map((x) => x.id);
    // 자석을 끄면 지운 클립 자리를 빈 공간(검은 화면)으로 남긴다 — 뒤 클립이 당겨지지 않게 (프리미어처럼, 2026-10-25 사장님)
    const durOf = new Map(flat.items.map((x) => [x.clip.id, x.dur]));
    change((p) => {
      const lays = new Set(picks.filter((x) => x.kind === "layer").map((x) => x.id));
      for (const l of p.layers || []) if (lays.has(l.id) && l.mate && l.type === "image" && l.pair && (p.layers || []).find((x) => x.id === l.pair)?.off) lays.add(l.pair); // 묶은 영상 — 꺼 둔 소리도 같이
      p.layers = (p.layers || []).filter((l) => !lays.has(l.id));
      for (const pk of picks) {
        if (pk.kind === "trans" && pk.id.endsWith(":s")) { const sc = findClip(p, pk.id.slice(0, -2))?.clip; if (sc?.trans) delete sc.trans.sfx; continue; } // 화면전환 효과음만 빼기
        if (pk.kind === "trans" && pk.id.endsWith(":a")) { const xc = findClip(p, pk.id.slice(0, -2))?.clip; if (xc) delete xc.xfade; continue; } // 오디오 크로스페이드 빼기
        const c = findClip(p, pk.id)?.clip;
        if (!c) continue;
        if (pk.kind === "sub") { // 고른 칸만 (2026-12-25)
          const it = flat.items.find((x) => x.clip.id === pk.id), ls = it && pk.lines ? capLines(p, c, it.dur, RATIO_SIZE[p.ratio][0], RATIO_SIZE[p.ratio][1]) : [];
          const ix = pk.lines && ls.length > 1 ? pk.lines.map((q) => Math.min(q, ls.length - 1)) : null, part = Boolean(ix && cutLines(c, ls, ix));
          if (!part) c.sub = false;
          dropNewsBars(p, c.id, part ? ix! : Array.from({ length: 200 }, (_, i) => i));
        }
        else if (pk.kind === "voice" || pk.kind === "src") c.muted = true;
        else if (pk.kind === "trans") delete c.trans;
      }
      if (clips.length && !magnet) {
        for (const sc of p.scenes) for (const c of sc.clips) {
          if (!clips.includes(c.id)) continue;
          const hold = +(durOf.get(c.id) || 1).toFixed(3);
          for (const k of Object.keys(c)) if (k !== "id") delete (c as Record<string, unknown>)[k]; // 같은 id 그대로 — 그 자리에 붙은 사진·글자도 제자리에
          Object.assign(c, { type: "silence", text: "", hold, gap: true, blank: true, sub: false });
        }
      } else if (clips.length) {
        for (const sc of p.scenes) sc.clips = sc.clips.filter((c) => !clips.includes(c.id));
        p.scenes = p.scenes.filter((sc, i) => sc.clips.length || i === 0);
      }
    });
    setPicks([]);
    say(clips.length && !magnet ? "지웠어요 — 자석이 꺼져 있어 그 자리는 빈 공간으로 남겨요" : "지웠어요 (되돌리기로 살릴 수 있어요)");
  };
  /** 고른 것 좌우 반전 */
  const flipPicked = () => {
    if (mode !== "timeline" || !picks.length) return flipSel();
    change((p) => {
      for (const pk of picks) {
        if (pk.kind === "layer") { const l = (p.layers || []).find((x) => x.id === pk.id); if (l && l.type === "image") l.flipX = !l.flipX || undefined; }
        else if (pk.kind === "clip") { const c = findClip(p, pk.id)?.clip; if (c) c.flipX = !c.flipX || undefined; }
      }
    });
  };
  /** 자르기 도구 (C) — 누른 것을 누른 자리에서 나누기 */
  const razorAt = (pk: Pick, t: number) => {
    if (pk.kind === "layer") {
      let ok = false;
      change((p) => { ok = splitLayer(p, pk.id, t); });
      return say(ok ? "누른 자리에서 나눴어요" : "끝과 너무 가까워서 나눌 수 없어요");
    }
    splitHere(t);
  };
  /** 문자 도구 (T) — 누른 트랙·시각에 글자 (3초) */
  const addTextAt = (t: number, track: number) => {
    const its = flatten(pref.current).items;
    if (!its.length) return say("클립을 먼저 넣어 주세요");
    const tot = its[its.length - 1].start + its[its.length - 1].dur;
    const s0 = Math.max(0, Math.min(t, tot - 0.3));
    const sp = spanOfTimes(its, s0, Math.min(tot, s0 + 3));
    const id = uid();
    change((p) => {
      const l = { id, type: "text", text: "글자를 써 주세요", size: 100, color: "#FFFFFF", font: "Pretendard", x: 0.5, y: 0.5, from: sp.from, to: sp.to } as Layer;
      if (sp.ts !== undefined) l.ts = sp.ts;
      if (sp.te !== undefined) l.te = sp.te;
      p.layers = [...(p.layers || []), l];
      settleTracks(p, { [id]: Math.max(2, track) });
    });
    setPicks([{ kind: "layer", id }]);
    setTool("v");
    say("글자를 넣었어요 — 미리보기에서 두 번 누르면 글을 고쳐요");
  };
  /** 고른 것 지우기 (타임라인) */
  const removeSel = () => {
    if (selLayer && (panel === "layer" || panel === "anim" || mode === "timeline")) return removeLayer(selLayer);
    if (selected.length) actions.removeClip(selected);
  };
  /** 고른 것 좌우 반전 */
  const flipSel = () => {
    const l = selLayer ? (project.layers || []).find((x) => x.id === selLayer) : null;
    if (l && l.type === "image") return updateLayer(l.id, { flipX: !l.flipX || undefined });
    if (l) return say("글자는 반전할 수 없어요");
    if (selected.length) clipFlip(selected[0], "x"); // 고른 클립 모두 같이 (clipFlip 이 고른 클립 전부를 바꾼다)
  };
  /** 고른 것 90도 돌리기 — 점이 있으면 지금 시각 점을 */
  const rotateSel = () => {
    const tg = selXf();
    if (!tg) return say("돌릴 화면·글자·그래픽을 먼저 고르세요");
    const norm = (r: number) => (((r % 360) + 540) % 360) - 180;
    change((p) => {
      const rd = xfRead(p, tg.tg, tg.tau);
      if (rd) xfApply(p, tg.tg, tg.tau ?? 0, { r: norm(rd.show.r + 90) });
    });
  };
  /** 클립 소리 — 원본 소리가 있는 영상 클립 (촬영·불러온 영상) */
  /* ── 원본 소리 설정 (촬영 클립) — 고른 클립 / 모든 클립 ── */
  const isSrc = (c?: Clip | null) => Boolean(c && c.type !== "voice" && c.src);
  /**
   * 썸네일 메뉴의 볼륨 — 영상이 보이면 늘 있다.
   *  넣은 영상: 그 영상 소리만 (클립 볼륨과 곱해진다) · 녹화·촬영 영상 자체: 원본 소리 칩과 같은 값 · 소리 없는 영상: 흐리게
   */
  const soundOf = (c: Clip) => {
    const own = !c.visual && c.src ? project.assets[c.src.asset] : c.visual && c.src && c.src.asset === c.visual.asset ? project.assets[c.src.asset] : null;
    const a = own || (c.visual ? project.assets[c.visual.asset] : null);
    if (!a || a.kind !== "video") return undefined;
    const set = (fn: (x: Clip) => void, first = true) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) fn(x); }, first);
    if (own) {
      return {
        none: a.hasAudio === false,
        note: "이 클립의 원본 소리예요 (위 [원본 소리] 칩과 같은 값)",
        muted: Boolean(c.muted),
        value: c.volume ?? 1,
        onMute: (v: boolean) => set((x) => { x.muted = v || undefined; }),
        onVolume: (v: number, first: boolean) => set((x) => { x.volume = Math.abs(v - 1) < 0.001 ? undefined : +v.toFixed(2); }, first),
      };
    }
    return {
      none: a.hasAudio === false,
      note: "화면 영상의 소리예요 (AI 목소리 크기와는 따로)",
      muted: !(c.visualVolume && c.visualVolume > 0),
      value: c.visualVolume && c.visualVolume > 0 ? c.visualVolume : 1,
      onMute: (v: boolean) => set((x) => { x.visualVolume = v ? undefined : x.visualVolume || 1; }),
      onVolume: (v: number, first: boolean) => set((x) => { x.visualVolume = v > 0 ? +v.toFixed(2) : undefined; }, first),
    };
  };
  /**
   * 클립 길이 (소리 칩 메뉴) — AI 목소리: 다 읽는 시간보다 짧게는 안 되고, 길면 끝에 쉼(pad). 빠르기는 그대로.
   * 촬영 영상: 시작점은 그대로 끝만 (빠르기 그대로), 원본 영상 끝까지만
   */
  const setClipLength = (id: string, T: number, first = true) => change((p) => {
    const c = findClip(p, id)?.clip;
    if (!c) return;
    if (c.type === "voice") {
      if (c.voice?.duration) {
        const nat = c.voice.duration / speedOf(c, p.settings) + voiceGap(c, p.settings);
        const extra = Math.max(0, T - nat);
        c.pad = extra > 0.01 ? +extra.toFixed(2) : undefined;
      } else c.hold = +Math.max(0.5, T).toFixed(2);
      return;
    }
    if (c.src) {
      const sp = avgSpeed(c);
      const end = p.assets[c.src.asset]?.duration ?? c.src.e;
      c.src.e = +Math.min(end, Math.max(c.src.s + 0.3, c.src.s + T * sp)).toFixed(3);
    }
  }, first);

  /* ── 메인텍스트 서식 — 전체 / 고른 클립만 ── */
  const subMode = mode === "timeline" ? subModeTl : subModeTx, setSubMode = mode === "timeline" ? setSubModeTl : setSubModeTx;
  const subSel = subMode === "sel" && selected.length > 0;
  /** 고른 클립 적용 + 타임라인에서 막대 하나(한 줄)를 골랐으면 그 줄만 — 줄 나누기(줄 수·길이)는 클립 서식대로 */
  /** 서식을 바꿀 자막들 — 타임라인은 고른 자막만 (같이 고른 화면 클립은 빼고) */
  /** 지금 미리보기에 보이는 자막 칸이 골라져 있나 — 변형 틀(테두리·손잡이)을 보일지 */
  const subShown = (() => {
    if (mode !== "timeline") return false;
    const pk = picks.find((x) => x.kind === "sub" && x.id === cur?.clip.id), it = pk && flat.items.find((x) => x.clip.id === pk.id);
    if (!pk || !it) return false;
    const i = lineNow(it);
    return i >= 0 && !capLines(project, it.clip, it.dur, RATIO_SIZE[project.ratio][0], RATIO_SIZE[project.ratio][1])[i].cut && (!pk.lines || pk.lines.includes(i));
  })();
  const subIds = () => { const s = mode === "timeline" ? picks.filter((x) => x.kind === "sub").map((x) => x.id) : []; return s.length ? s : selected; };
  /** 그 클립에서 고른 자막 칸들 — null = 클립 통째로 */
  const barLines = (id: string): number[] | null => {
    const pk = mode === "timeline" && subSel ? picks.find((x) => x.kind === "sub" && x.id === id) : undefined, it = pk?.lines ? flat.items.find((x) => x.clip.id === id) : undefined;
    if (!pk?.lines || !it) return null;
    const n = capLines(project, it.clip, it.dur, RATIO_SIZE[project.ratio][0], RATIO_SIZE[project.ratio][1]).length;
    const ls = [...new Set(pk.lines.map((i) => Math.min(i, n - 1)))].filter((i) => i >= 0);
    return n > 1 && ls.length < n ? ls : null;
  };
  /** 오른쪽 칸에 보이는 칸 — 고른 첫 자막의 첫 칸 */
  const lineSel = () => {
    if (!subSel || !subLineSel || subLineSel.clip !== subIds()[0] || !barLines(subLineSel.clip)) return null;
    const it = flat.items.find((x) => x.clip.id === subLineSel.clip);
    const n = it ? capLines(project, it.clip, it.dur, RATIO_SIZE[project.ratio][0], RATIO_SIZE[project.ratio][1]).length : 0; // 지금 막대 수로 (줄 수를 바꾸면 달라진다)
    return n > 1 ? { clip: subLineSel.clip, i: Math.min(subLineSel.i, n - 1), n } : null;
  };
  const LINE_SKIP = new Set(["maxLines", "length", "on"]);
  /** 클립(또는 고른 줄) 서식 고치기 — fn 이 바꾼 항목 사본을 돌려준다 */
  const editOwn = (c: Clip, fn: (o: Record<string, unknown>) => Record<string, unknown>) => {
    const bars = barLines(c.id);
    if (bars) for (const i of bars) {
      const ls = { i };
      const lineKeys = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => !LINE_SKIP.has(k)));
      const before = { ...(c.lineStyle?.[ls.i] || {}) } as Record<string, unknown>;
      const after = fn({ ...before });
      // 줄 나누기에 걸린 항목은 클립에 (줄 번호가 바뀌지 않게)
      const cl: Record<string, unknown> = { ...(c.subStyle || {}) };
      let clCh = false;
      for (const k of LINE_SKIP) if (k in after && after[k] !== before[k]) { cl[k] = after[k]; clCh = true; }
      if (clCh) c.subStyle = cl as Clip["subStyle"];
      const o = lineKeys(after);
      const m = { ...(c.lineStyle || {}) };
      if (Object.keys(o).length) m[ls.i] = o as Partial<Project["settings"]["subtitle"]>; else delete m[ls.i];
      c.lineStyle = Object.keys(m).length ? m : undefined;
    }
    if (bars) return;
    const o0 = (c.subStyle || {}) as Record<string, unknown>, o = fn({ ...o0 });
    if (mode === "timeline") clearLineKeys(c, Object.keys({ ...o0, ...o }).filter((k) => JSON.stringify(o0[k]) !== JSON.stringify(o[k]))); // 칸마다 따로 둔 것도 같이 바뀌게
    c.subStyle = Object.keys(o).length ? (o as Clip["subStyle"]) : undefined;
  };
  /** 전체 적용 — 줄마다 따로 바꾼 그 항목도 지운다 */
  const clearLineKeys = (c: Clip, keys: string[]) => {
    if (!c.lineStyle) return;
    const m: Record<string, Partial<Project["settings"]["subtitle"]>> = {};
    for (const [i, o0] of Object.entries(c.lineStyle)) { const o: Record<string, unknown> = { ...o0 }; for (const k of keys) delete o[k]; if (Object.keys(o).length) m[i] = o as Partial<Project["settings"]["subtitle"]>; }
    c.lineStyle = Object.keys(m).length ? m : undefined;
  };
  /** 서식 바꾸기 — 고른 클립만이면 그 클립들에 바꾼 항목만 따로 (값이 undefined 면 그 항목을 지운다) */
  /** 뉴스 자막 켜기·바꾸기·끄기 — 메인텍스트 [기본]·[디자인] 칸 하나로 (녹화 창에도 같은 모양을 남긴다, 2026-12-23) */
  const setNews = (n: NewsSet | null, quiet = false) => {
    const was = Boolean(project.settings.news?.on);
    change((p) => { if (n) p.settings.news = n; else if (p.settings.news) p.settings.news = { ...p.settings.news, on: false }; });
    if (n) saveRecNews(n);
    if (!quiet && was !== Boolean(n)) say(n ? "뉴스 자막으로 바꿨어요 — 녹화와 같은 모양이에요" : "뉴스 자막을 껐어요");
  };
  /** 메인텍스트 칸에서 보이는 뉴스 자막 모양 — [선택 클립 적용]이면 고른 첫 클립 것 */
  const newsView = (): NewsSet | undefined => { const n = project.settings.news; return n && subSel ? newsFor(n, subIds()[0], lineSel()?.i) : n; };
  /** 뉴스 자막 바꾸기 — 띠·글자 모양은 적용 범위를 따른다 (2026-12-24 사장님 "메인텍스트에서 선택클립 적용 안된다")
   *  고른 클립만 = 그 클립들에만 따로 · 전체 = 모든 클립 (클립마다 따로 바꾼 그 항목도 지워 실제로 다 바뀌게) */
  const setNewsScoped = (nn: NewsSet | null, quiet = false) => {
    const n = project.settings.news;
    if (!nn || !n?.on || !nn.on) return setNews(nn, quiet);
    const view = newsView() || n;
    const changed = NEWS_CLIP_KEYS.filter((k) => JSON.stringify(nn[k] ?? null) !== JSON.stringify(view[k] ?? null));
    const out: NewsSet = { ...nn };
    for (const k of NEWS_CLIP_KEYS) (out as Record<string, unknown>)[k] = n[k]; // 띠·모양은 아래에서 범위대로
    const cs: Record<string, NewsClipSet> = { ...(n.clipSet || {}) };
    if (subSel) {
      for (const id of subIds()) {
        const o: NewsClipSet = { ...(cs[id] || {}) }, bars = barLines(id);
        // 고른 칸만 (줄 수는 나누는 기준이라 클립에)
        const lk = Boolean(bars);
        for (const k of changed) if (!lk || k === "lines") (o as Record<string, unknown>)[k] = nn[k];
        for (const i of bars || []) {
          const lo: NewsClipSet = { ...(cs[newsLineKey(id, i)] || {}) };
          for (const k of changed) if (k !== "lines") (lo as Record<string, unknown>)[k] = nn[k];
          if (Object.keys(lo).length) cs[newsLineKey(id, i)] = lo;
        }
        if (changed.length) delete o.plain; // 뉴스 띠를 다시 고르면 그 클립은 다시 뉴스 자막
        // 클립 전체에 바꾼 것 — 막대마다 따로 둔 그 항목은 지운다
        if (!lk) for (const q of Object.keys(cs)) if (q.startsWith(`${id}#`)) { const x: NewsClipSet = { ...cs[q] }; for (const k of changed) delete x[k]; if (Object.keys(x).length) cs[q] = x; else delete cs[q]; }
        if (Object.keys(o).length) cs[id] = o; else delete cs[id];
      }
    } else {
      for (const k of changed) (out as Record<string, unknown>)[k] = nn[k];
      for (const id of Object.keys(cs)) {
        const o: NewsClipSet = { ...cs[id] };
        for (const k of changed) delete o[k];
        if (Object.keys(o).length) cs[id] = o; else delete cs[id];
      }
    }
    if (Object.keys(cs).length) out.clipSet = cs; else delete out.clipSet;
    setNews(out, quiet);
    // 전체로 바꾼 항목은 녹화 때 클립마다 다르던 디자인(newsRec)도 지워 실제로 다 바뀌게
    if (!subSel && changed.length) change((p) => {
      for (const it of flatten(p).items) {
        const r = it.clip.newsRec;
        if (!r) continue;
        for (const k of changed) delete (r as Record<string, unknown>)[k];
        if (!Object.keys(r).length) delete it.clip.newsRec;
      }
    }, false);
  };
  const applySub = (patch: Partial<Project["settings"]["subtitle"]>, history = true, all = false) => change((p) => {
    if (!subSel || all) {
      p.settings.subtitle = { ...p.settings.subtitle, ...patch };
      // 전체 클립 적용 — 그 항목을 클립마다 따로 바꿔 둔 것도 지워 모든 클립에 실제로 들어가게 (2026-10-19 사장님: 글자 크기가 안 바뀐다)
      //  끌어 옮기기(x·y)는 위치(position)와 한 묶음으로 본다
      const keys = Object.keys(patch);
      if ("x" in patch || "y" in patch || "position" in patch) keys.push("x", "y", "position");
      for (const c of p.scenes.flatMap((sc) => sc.clips)) {
        clearLineKeys(c, keys);
        if (!c.subStyle) continue;
        const o: Record<string, unknown> = { ...c.subStyle };
        for (const k of keys) delete o[k];
        c.subStyle = Object.keys(o).length ? (o as Clip["subStyle"]) : undefined;
      }
      return;
    }
    for (const id of subIds()) {
      const c = findClip(p, id)?.clip;
      if (!c) continue;
      editOwn(c, (o) => {
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined) delete o[k];
          else o[k] = v;
        }
        return o;
      });
    }
  }, history);
  /**
   * 사전 설정 스타일 — 그 모양 그대로 (2026-10-19 사장님: 예전 색·글꼴이 섞이면 안 된다)
   *  전체: 전체 서식을 바꾸고, 클립마다 따로 넣어 둔 모양 항목(AI 편집 강조 노랑 등)은 지운다 (자리·크기·글은 그대로)
   *  고른 클립만: 그 클립들에 모양 항목을 모두 덮어쓴다
   */
  const applyPreset = (look: SubLook) => change((p) => {
    const keys = Object.keys(look) as (keyof SubLook)[];
    if (!subSel) {
      p.settings.subtitle = { ...p.settings.subtitle, ...look, on: true };
      for (const c of p.scenes.flatMap((s) => s.clips)) {
        clearLineKeys(c, keys as string[]);
        if (!c.subStyle) continue;
        const o: Record<string, unknown> = { ...c.subStyle };
        for (const k of keys) delete o[k];
        c.subStyle = Object.keys(o).length ? (o as Clip["subStyle"]) : undefined;
      }
      return;
    }
    for (const id of subIds()) {
      const c = findClip(p, id)?.clip;
      if (c) editOwn(c, (o) => ({ ...o, ...look }));
    }
  });
  /** 여러 개를 골랐으면 — 바꾼 효과·길이를 나머지에도 (저마다 갖고 있던 다른 쪽 효과는 그대로, 2026-12-25 사장님) */
  const animOthers = (me: Pick) => (mode === "timeline" && picks.length > 1 && picks.some((x) => x.kind === me.kind && x.id === me.id)
    ? picks.filter((x) => (x.kind === "clip" || x.kind === "layer" || (x.kind === "sub" && me.kind !== "sub")) && !(x.kind === me.kind && x.id === me.id)) : []);
  const spreadAnim = (p: Project, me: Pick, d: AnimDelta) => {
    for (const x of animOthers(me)) {
      if (x.kind === "layer") {
        const o = (p.layers || []).find((q) => q.id === x.id);
        if (!o || o.news || (o.type !== "image" && o.type !== "text")) continue;
        if (o.asset && p.assets[o.asset]?.kind === "video") { putFx(o, d); continue; }
        const { a } = putLay(o.anim, d);
        if (a) o.anim = a; else delete o.anim;
        continue;
      }
      const c = findClip(p, x.id)?.clip;
      if (!c) continue;
      if (x.kind === "clip") { if (c.visual?.asset || c.src?.asset) putFx(c, d); continue; }
      putSubAnim(p, c, d);
    }
    syncNewsAnim(p);
  };
  /** 자막 — 고른 칸마다 저마다 갖고 있던 다른 쪽 효과는 그대로 두고 */
  const putSubAnim = (p: Project, c: Clip, d: AnimDelta) => {
    const bars = barLines(c.id);
    if (!bars) { const { a } = putLay(subStyleOf(p.settings, c).anim, d); clearLineKeys(c, ["anim"]); c.subStyle = { ...(c.subStyle || {}), anim: a || {} }; return; }
    const m = { ...(c.lineStyle || {}) };
    for (const i of bars) m[i] = { ...(m[i] || {}), anim: putLay(subStyleLine(p.settings, c, i).anim, d).a || {} };
    c.lineStyle = m;
  };
  /** 사진·스티커·화면 글자 애니메이션 (따로 칸 · 화면 글자 칸 [애니메이션] 탭 같이 씀) */
  const layerAnimProps = (l: Layer): AnimBodyProps => ({
    value: l.anim, what: isSticker(l) ? "그래픽" : l.type === "image" ? "사진" : "글자",
    thumb: l.type === "image" && l.asset ? project.assets[l.asset]?.url : undefined, text: l.type === "text" ? String(l.text || "가").trim().slice(0, 4) : undefined,
    count: (project.layers || []).filter((x) => x.type === l.type).length,
    onPreview: (part) => {
      const cov = layerItems(project, l, flat.items);
      if (!cov.length) return;
      const sp = layerSpan(project, l, flat.items, cov[0].clip.id, project.settings);
      const an = animOf(pref.current, (pref.current.layers || []).find((x) => x.id === l.id) || l), L = an && sp ? animLens(an, sp.b - sp.a) : null;
      if (sp) demoPlay(cov[0].start + sp.a, cov[0].start + sp.b, part, L ? (part === "in" ? L.i : part === "out" ? L.o : undefined) || undefined : undefined);
    },
    len: (() => { const r = layerRange(project, l, flat.items); return r ? r.e - r.s : undefined; })(),
    onChange: (fn, all, first = true) => { const d = layDelta(l.anim || {}, fn({ ...(l.anim || {}) }), fn); change((p) => {
      if (!all) spreadAnim(p, { kind: "layer", id: l.id }, d);
      for (const x of p.layers || []) {
        if (all ? x.type !== l.type : x.id !== l.id) continue;
        const n = fn({ ...(x.anim || {}) });
        const clean = Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined));
        if (Object.keys(clean).length) x.anim = clean; else delete x.anim;
      }
    }, first); },
  });
  /** 메인텍스트 애니메이션 — 메인텍스트 칸의 적용 범위(전체 / 고른 클립만)를 따른다 */
  const subAnimProps = (): AnimBodyProps => ({
    what: "자막", text: "자막", sfxDefault: "none", value: subNow().anim,
    onPreview: (part) => {
      // 고른 클립(없으면 지금 클립)의 첫 자막 조각
      const it = flat.items.find((x) => x.clip.id === subIds()[0]) || cur || flat.items[0];
      if (!it) return;
      // 자막 칸 하나를 골랐으면 그 칸을 (클립 첫 칸이 아니라, 2026-12-25 사장님 "엉뚱한 것에 나오네")
      const lns = capLines(project, it.clip, it.dur, RATIO_SIZE[project.ratio][0], RATIO_SIZE[project.ratio][1]), li = subLineSel?.clip === it.clip.id ? Math.min(subLineSel.i, lns.length - 1) : 0, ln = lns[li];
      if (!ln) return;
      const c = findClip(pref.current, it.clip.id)?.clip, an = c ? subAnimOf(pref.current, c, li) : null, L = an ? animLens(an, ln.e - ln.s) : null;
      demoPlay(it.start + ln.s, it.start + ln.e, part, L ? (part === "in" ? L.i : part === "out" ? L.o : undefined) || undefined : undefined);
    },
    scopeNote: subSel ? `고른 클립 ${selected.length}개에만 ([텍스트] 탭 맨 위에서 바꿔요)` : "전체 클립 ([텍스트] 탭 맨 위에서 바꿔요)",
    len: (() => { // 고른 자막 한 칸의 길이
      const it = flat.items.find((x) => x.clip.id === subIds()[0]) || cur;
      const ls = it ? capLines(project, it.clip, it.dur, RATIO_SIZE[project.ratio][0], RATIO_SIZE[project.ratio][1]) : [], q = ls[subLineSel && it && subLineSel.clip === it.clip.id ? Math.min(subLineSel.i, ls.length - 1) : 0];
      return q ? q.e - q.s : undefined;
    })(),
    onChange: (fn, _all, first = true) => {
      const n = fn({ ...(subNow().anim || {}) });
      const clean = Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined));
      const a0 = subNow().anim || {}, me: Pick = { kind: "sub", id: subIds()[0] || "" }, others = animOthers(me);
      if (mode === "timeline" && subSel) change((p) => { for (const id of subIds()) { const c = findClip(p, id)?.clip; if (c) putSubAnim(p, c, layDelta(a0, n, fn)); } }, first); else applySub({ anim: Object.keys(clean).length ? clean : subSel ? {} : undefined }, first);
      change((p) => { if (others.length) spreadAnim(p, me, layDelta(a0, n, fn)); else syncNewsAnim(p); }, false);
    },
  });
  /** 줄 수 1·2 — 뉴스 자막도 적용 범위대로 (고른 클립만 / 전체, 2026-12-25 사장님 "2줄도 선택할 수 있어야"). 되돌리기는 한 번 */
  const setSubLines = (n: 1 | 2) => {
    const v = project.settings.news?.on ? newsView() : undefined;
    if (v) setNewsScoped({ ...v, lines: n }, true);
    applySub({ maxLines: n }, !v);
    // 전체 — 클립마다 따로 골라 둔 줄 수도 지운다 (이미 같은 줄 수였어도)
    if (v && !subSel) change((p) => { for (const o of Object.values(p.settings.news?.clipSet || {})) delete o.lines; }, false);
  };
  /** 지금 서식 (고른 클립만이면 처음 고른 클립 것) */
  const subNow = () => { const ls = lineSel(); const id0 = subIds()[0]; return subSel ? (ls ? subStyleLine(project.settings, findClip(project, id0)?.clip, ls.i) : subStyleOf(project.settings, findClip(project, id0)?.clip)) : project.settings.subtitle; };
  const clipRemoveVisual = (id: string) => {
    change((p) => {
      const c = findClip(p, id)?.clip;
      if (c) c.visual = null;
    });
    say("화면을 지웠어요 (되돌리기로 살릴 수 있어요)");
  };
  /**
   * 스티커 글자 고치기 — 같은 모양으로 다시 그려 그림만 바꾼다 (자리·움직임·순서·범위 그대로)
   *  글자 길이가 바뀌어도 글자 크기가 그대로 보이게, 높이를 맞춰 너비를 다시 잡는다
   */
  const stickerText = async (id: string, text: string) => {
    const l = (pref.current.layers || []).find((x) => x.id === id);
    const spec = l && stickerSpecOf(l);
    if (!l || !spec || !b.lib.saveImage) return say("앱을 껐다 켜 주세요 (그래픽 기능을 새로 연결해요)");
    try {
      const s = { ...spec, text };
      const item = await b.lib.saveImage(pref.current.dir, await stickerPng(s), stickerFileName(text));
      const a = await ensureAsset(item);
      const a0 = l.asset ? pref.current.assets[l.asset] : undefined;
      const r0 = a0?.width && a0?.height ? a0.width / a0.height : 0;
      const r1 = a.width && a.height ? a.width / a.height : 0;
      const w = r0 && r1 ? Math.max(0.05, Math.min(1, (l.w ?? 0.35) * (r1 / r0))) : l.w;
      updateLayer(id, { asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), stk: { style: s.style, text: s.text, icon: s.icon, color: s.color, ...(s.mo ? { mo: s.mo } : {}) }, sticker: true, w });
      say("그래픽 글자를 바꿨어요");
    } catch (e) {
      say(errText(e));
    }
  };
  /** 템플릿 글·색 고치기 — 같은 모양으로 다시 그려 그림만 바꾼다 (자리·움직임·범위 그대로, 높이를 맞춰 너비를 다시 잡는다) */
  const templateText = async (id: string, text: string, color?: string) => {
    const l = (pref.current.layers || []).find((x) => x.id === id);
    if (!l?.stk || !isTplStyle(l.stk.style) || !b.lib.saveImage) return say("앱을 껐다 켜 주세요 (템플릿 기능을 새로 연결해요)");
    try {
      await tplFonts();
      const item = await b.lib.saveImage(pref.current.dir, drawTemplate(l.stk.style, text, color).toDataURL("image/png"), l.name || "템플릿");
      const a = await ensureAsset(item);
      const a0 = l.asset ? pref.current.assets[l.asset] : undefined;
      const r0 = a0?.width && a0?.height ? a0.width / a0.height : 0;
      const r1 = a.width && a.height ? a.width / a.height : 0;
      // 글꼴·글자 크기를 바꾸면 그림 크기만큼 (글자가 실제로 커지고 작아지게), 글만 바꾸면 높이를 맞춘다
      const optChanged = JSON.stringify(tplOptsOf(text)) !== JSON.stringify(tplOptsOf(l.stk.text));
      const w = optChanged && a0?.width && a.width ? Math.max(0.05, Math.min(1, (l.w ?? 0.35) * (a.width / a0.width)))
        : r0 && r1 ? Math.max(0.05, Math.min(1, (l.w ?? 0.35) * (r1 / r0))) : l.w;
      updateLayer(id, { asset: a.id, stk: { ...l.stk, text, color }, w });
      say("템플릿 글을 바꿨어요");
    } catch (e) {
      say(errText(e));
    }
  };
  /** 화면 글자 → 그 글자가 든 말풍선 스티커로 (회의 3-28 ④) — 자리·범위·애니메이션·겹치는 순서 그대로 */
  const textToBubble = async (id: string, st: { text: string; style: string; icon?: string; color?: string }) => {
    const l = (pref.current.layers || []).find((x) => x.id === id);
    if (!l || !b.lib.saveImage) return say("앱을 껐다 켜 주세요 (그래픽 기능을 새로 연결해요)");
    try {
      const spec = { text: st.text, style: st.style as Parameters<typeof stickerPng>[0]["style"], icon: st.icon, color: st.color };
      const item = await b.lib.saveImage(pref.current.dir, await stickerPng(spec), stickerFileName(st.text));
      const a = await ensureAsset(item);
      const free = typeof l.x === "number" && typeof l.y === "number";
      const y = free ? (l.y as number) : l.pos === "middle" ? 0.5 : l.pos === "bottom" ? 0.85 : 0.14;
      change((p) => {
        // 예전 순서(사진 먼저·글자 위)였으면 지금 보이는 순서를 배열에 옮겨 적고 — 그 자리에서 바꾼다 (보이는 앞뒤 그대로)
        if (!p.layerZ) {
          p.layers = [...(p.layers || []).filter((x) => x.type !== "image" && x.type !== "text"), ...zLayers(p, p.layers || [])];
          p.layerZ = 1;
        }
        p.layers = (p.layers || []).map((x) => x.id !== id ? x : ({
          id: x.id, type: "image", from: x.from, to: x.to, w0: x.w0, w1: x.w1, anim: x.anim, off: x.off,
          asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), sticker: true, stk: spec,
          x: free ? (x.x as number) : 0.5, y, w: Math.max(0.25, Math.min(0.8, 0.12 + st.text.length * 0.045)), opacity: 1,
        } as Layer));
      });
      openLayer(id);
      say("말풍선으로 바꿨어요 — 글자는 [그래픽 글자]에서 고쳐요 (되돌리기 가능)");
    } catch (e) {
      say(errText(e));
    }
  };
  /** 겹치는 순서 — 스티커·사진·화면 글자 함께, 시간이 겹치는 것끼리만 (회의 3-26) */
  const layerOrder = (id: string, o: MediaOrder) => {
    stackMove([id], o); // 단축키와 같은 규칙 — 메인 화면 앞뒤까지 (2026-12-24)
  };
  /** 포토샵식 겹치는 순서 (2026-12-24 사장님) — 이 클립의 [뒤 사진 … 메인 화면 … 앞 사진·글자] 한 줄에서 옮긴다.
   *  Ctrl+] 앞으로 · Ctrl+[ 뒤로 · Ctrl+Shift+] 맨 앞 · Ctrl+Shift+[ 맨 뒤. 사진이 메인 화면을 넘으면 메인 화면 뒤/앞이 바뀐다 (글자·영상은 늘 메인 화면 앞) */
  const stackMove = (keys: string[], o: MediaOrder) => {
    const p0 = pref.current;
    const visKey = keys.find((k) => k.startsWith("__vis:"));
    const lead = (p0.layers || []).find((x) => keys.includes(x.id));
    const clipId = visKey ? visKey.slice(6) : !lead ? "" : cur && layersAt(p0, cur.clip.id).some((x) => x.id === lead.id) ? cur.clip.id : lead.from;
    if (!clipId) return;
    const M = "__main";
    let msg = "";
    change((p) => {
      if (!p.layerZ) {
        p.layers = [...(p.layers || []).filter((x) => x.type !== "image" && x.type !== "text"), ...zLayers(p, p.layers || [])];
        p.layerZ = 1;
      }
      const here = zLayers(p, layersAt(p, clipId)).filter((l) => !l.news);
      const byId = new Map(here.map((l) => [l.id, l]));
      const canBack = (k: string) => { const l = byId.get(k); return Boolean(l && l.type === "image" && !isVideoLayer(l)); };
      const seq = [...here.filter((l) => l.under && canBack(l.id)).map((l) => l.id), M, ...here.filter((l) => !(l.under && canBack(l.id))).map((l) => l.id)];
      const S = new Set(keys.map((k) => (k.startsWith("__vis:") ? M : k)).filter((k) => seq.includes(k)));
      if (!S.size) { msg = "순서를 바꿀 것을 먼저 골라 주세요"; return; }
      let next = [...seq];
      if (o === "top") next = [...seq.filter((k) => !S.has(k)), ...seq.filter((k) => S.has(k))];
      else if (o === "bottom") next = [...seq.filter((k) => S.has(k)), ...seq.filter((k) => !S.has(k))];
      else if (o === "up") { for (let i = next.length - 2; i >= 0; i--) if (S.has(next[i]) && !S.has(next[i + 1])) [next[i], next[i + 1]] = [next[i + 1], next[i]]; }
      else { for (let i = 1; i < next.length; i++) if (S.has(next[i]) && !S.has(next[i - 1])) [next[i - 1], next[i]] = [next[i], next[i - 1]]; }
      const mi = next.indexOf(M);
      const before = next.slice(0, mi);
      const back = before.filter(canBack);
      const fin = [...back, M, ...before.filter((k) => !canBack(k)), ...next.slice(mi + 1)];
      if (fin.join() === seq.join()) { msg = o === "up" || o === "top" ? "이미 맨 앞이에요" : "이미 맨 뒤예요"; return; }
      const order = fin.filter((k) => k !== M);
      const ids = new Set(order);
      const backSet = new Set(back);
      const list = [...(p.layers || [])];
      const slots: number[] = [];
      list.forEach((l, i) => { if (ids.has(l.id)) slots.push(i); });
      const objs = order.map((id) => list.find((l) => l.id === id)!);
      slots.forEach((at, k) => {
        const l = { ...objs[k] };
        if (backSet.has(l.id)) l.under = true; else delete l.under;
        list[at] = l;
      });
      p.layers = list;
      retrack(p);
      msg = o === "top" ? "맨 앞으로 가져왔어요" : o === "up" ? "앞으로 가져왔어요" : o === "down" ? "뒤로 보냈어요" : "맨 뒤로 보냈어요";
    });
    if (msg) say(msg);
  };
  /** 클립 목록에서 끌어 바꾼 순서 (위가 앞) — "__sub" 메인텍스트(뉴스 자막 그림 전부) · "__cam" 녹화 카메라 조각 전부 · "__vis" 메인 화면 (2026-12-24 사장님)
   *  메인 화면 아래로 간 사진은 메인 화면 뒤로, 글자·영상·카메라·자막은 메인 화면 뒤로 못 가서 바로 위에 둔다 */
  const rowOrder = (keysTop: string[]) => {
    let msg = "순서를 바꿨어요";
    change((p) => {
      if (!p.layerZ) {
        p.layers = [...(p.layers || []).filter((x) => x.type !== "image" && x.type !== "text"), ...zLayers(p, p.layers || [])];
        p.layerZ = 1;
      }
      const list = [...(p.layers || [])];
      const byId = new Map(list.map((l) => [l.id, l]));
      const expand = (k: string): string[] => k === "__sub" ? list.filter((l) => l.news).map((l) => l.id) : k === "__cam" ? list.filter((l) => l.recCam !== undefined).map((l) => l.id) : k === "__vis" ? [] : byId.has(k) ? [k] : [];
      const canBack = (k: string) => { const l = byId.get(k); return Boolean(l && l.type === "image" && !isVideoLayer(l) && !l.news); };
      const b2f = [...keysTop].reverse();
      const mi = b2f.indexOf("__vis");
      const before = mi >= 0 ? b2f.slice(0, mi) : [];
      const after = mi >= 0 ? b2f.slice(mi + 1) : b2f;
      const back = before.filter(canBack);
      const bump = before.filter((k) => !canBack(k));
      if (bump.length) msg = "글자·영상·카메라·자막은 메인 화면 뒤로 못 가서 메인 화면 바로 위에 뒀어요";
      const order = [...back, ...bump, ...after].flatMap(expand);
      const ids = new Set(order);
      const backSet = new Set(back);
      const slots: number[] = [];
      list.forEach((l, i) => { if (ids.has(l.id)) slots.push(i); });
      slots.forEach((at, k) => {
        const l = { ...byId.get(order[k])! };
        if (backSet.has(l.id)) l.under = true; else delete l.under;
        list[at] = l;
      });
      p.layers = list;
      retrack(p);
    });
    say(msg);
  };
  const addTextLayer = () => { resetTextTabs(); addLayer({ type: "text", text: "글자를 써 주세요", pos: "top", size: 100, color: "#FFFFFF", font: "Pretendard", box: false }, false); }; // 넣으면 글자 칸 [텍스트 › 기본]부터
  /** [텍스트] 칸 — 고른 모양(꾸민 글자·내 사전설정) 그대로 화면 글자 넣기 */
  /* ── 메인텍스트 ↔ 텍스트 (2026-10-25 사장님) ── */
  /** 메인자막 모양 → 같은 자리·모양의 텍스트 */
  const subAsText = (st: ReturnType<typeof subStyleOf>) => {
    const look: Record<string, unknown> = {};
    const KEYS = ["bubble", "bubbleWas", "font", "color", "outline", "outlineWidth", "bold", "shadow", "shadowColor", "glow", "outline2", "outline2Width", "gradTo", "gradType", "gradAngle", "gradA", "gradB", "spacing", "italic", "underline", "textCase", "align", "textAlpha", "outlineAlpha", "bgPad", "shadowAlpha", "glowSize", "glowAlpha"] as const;
    for (const k of KEYS) if (st[k] !== undefined) look[k] = st[k];
    look.box = Boolean(st.bg);
    if (st.bg) { look.boxColor = st.bgColor; look.boxOpacity = st.bgOpacity; }
    // 자리 — 끌어 옮긴 자리면 그대로, 아니면 위치(상단~하단)의 가운데쯤 (Player 자막 자리와 같게)
    const Y: Record<string, number> = { top: 0.12, "middle-high": 0.28, middle: 0.5, "middle-low": 0.72, bottom: 0.88 };
    const x = typeof st.x === "number" ? st.x : 0.5;
    const y = typeof st.y === "number" ? st.y : Y[st.position] ?? 0.88;
    return { x, y, rot: st.rot, size: Math.round((st.size || 100) * 0.775), look };
  };
  /** [로컬 자막] — SRT·LRC·ASS 를 시각 그대로 텍스트 줄에. 모양·자리는 지금 메인자막 모양 (2026-12-25 사장님, 캡컷처럼) */
  const importSubs = (cues: Cue[], name: string) => {
    const its = flatten(pref.current).items;
    if (!its.length) return say("영상이나 사진을 타임라인에 먼저 넣어 주세요 — 자막은 그 위에 올라가요");
    const tot = its[its.length - 1].start + its[its.length - 1].dur;
    const use = cues.filter((c) => c.s < tot - 0.1);
    if (!use.length) return say("자막 시각이 모두 영상 길이보다 뒤예요 — 영상을 먼저 넣어 주세요");
    const t = subAsText(subStyleOf(pref.current.settings));
    const want: Record<string, number> = {};
    change((p) => {
      const top = Math.max(1, ...(p.layers || []).filter((l) => l.type !== "music" && l.type !== "sfx").map((l) => l.track || 2)) + 1; // 있던 것 위 새 줄에 나란히
      const add = use.map((c) => {
        const sp = spanOfTimes(its, c.s, Math.min(tot, c.e)), id = uid();
        want[id] = top;
        const l = { id, type: "text", text: c.text, size: t.size, x: t.x, y: t.y, ...(t.rot ? { rot: t.rot } : {}), ...t.look, from: sp.from, to: sp.to } as Layer;
        if (sp.ts !== undefined) l.ts = sp.ts;
        if (sp.te !== undefined) l.te = sp.te;
        return l;
      });
      p.layers = [...(p.layers || []), ...add];
      settleTracks(p, want);
    });
    const cut = cues.length - use.length;
    say(`"${name}" 자막 ${use.length}개를 넣었어요${cut ? ` · 영상보다 뒤에 있는 ${cut}개는 뺐어요` : ""}`);
  };
  /** 떼어 내거나 지운 자막 칸의 뉴스 띠 그림 — 다시 그릴 때까지 기다리지 않고 바로 뺀다 */
  const dropNewsBars = (p: Project, clipId: string, idx: number[]) => { const ids = idx.map((i) => `news-${clipId}-${i}`); p.layers = (p.layers || []).filter((l) => !(l.news && ids.includes(l.id))); };
  /** 이 클립 메인텍스트를 같은 자리·모양의 텍스트로 떼어 낸다 — 타임라인은 고른 칸만(only), 나머지 칸은 제자리에 (2026-12-25 사장님 "우르르 빠져") */
  const detachSub = (clipId: string, track?: number, only?: number[]) => {
    const p0 = pref.current;
    const c = findClip(p0, clipId)?.clip, it = flatten(p0).items.find((x) => x.clip.id === clipId);
    if (!c || !it) return;
    const text = (typeof c.subText === "string" ? c.subText : clipText(c)).trim();
    if (!text) return say("떼어 낼 자막이 없어요");
    const lns = capLines(p0, c, it.dur, RATIO_SIZE[p0.ratio][0], RATIO_SIZE[p0.ratio][1]);
    const by = Boolean(only || c.subCut?.length) && lns.length > 1, idx = by ? lns.map((_, i) => i).filter((i) => !lns[i].cut && (!only || only.includes(i))) : [];
    if (by && !idx.length) return say("떼어 낼 자막이 없어요");
    const mk = (i: number): Layer => {
      const { x, y, rot, size, look } = subAsText(i < 0 ? subStyleOf(p0.settings, c) : subStyleLine(p0.settings, c, i)), ln = i < 0 ? null : lns[i];
      // 글자 크기 100% — 자막은 짧은 변 × 0.062, 텍스트는 × 0.08 이라 같은 크기로 맞춘다
      const cutOf = { clip: clipId, a: noSp(lns.slice(0, Math.max(0, i)).map((q) => q.text).join("")).length, t: noSp(ln ? ln.text : text) };
      return { id: uid(), type: "text", text: ln ? ln.text : text, cutOf, size, x, y, ...(rot ? { rot } : {}), ...look, from: clipId, to: clipId, ...(ln && ln.s > 0.005 ? { ts: +ln.s.toFixed(3) } : {}), ...(ln && ln.e < it.dur - 0.005 ? { te: +ln.e.toFixed(3) } : {}), ...(track ? { track } : {}) } as Layer;
    };
    const made = by ? idx.map(mk) : [mk(-1)];
    change((p) => {
      const cc = findClip(p, clipId)?.clip;
      if (cc && !(by && cutLines(cc, lns, idx))) { cc.subText = ""; delete cc.subCut; }
      dropNewsBars(p, clipId, lns.map((_, i) => i).filter((i) => !by || idx.includes(i)));
      p.layers = [...(p.layers || []), ...made];
      if (track) settleTracks(p, Object.fromEntries(made.map((l) => [l.id, track]))); // 타임라인에서 끌어 내린 트랙에 (그 시간에 다른 것이 있으면 위 빈 트랙)
    });
    setSelLayer(made[0].id);
    if (mode === "timeline") setPicks(made.map((l) => ({ kind: "layer", id: l.id })));
    else setPanel("layer");
    say("자막을 텍스트로 떼어 냈어요 — 미리보기에서 끌어 옮기고 마음대로 꾸며요");
  };
  /** 텍스트들이 돌아갈 자막 자리 — 하나라도 자리가 없으면 null */
  const backAt = (p: Project, ids: string[], at?: number) => {
    const its = flatten(p).items, [w, h] = RATIO_SIZE[p.ratio] || RATIO_SIZE["16:9"];
    const out = ids.map((id) => { const l = (p.layers || []).find((x) => x.id === id); return l ? subBack(p, its, l, w, h, ids.length === 1 ? at : undefined) : null; });
    return out.length && out.every(Boolean) ? (out as NonNullable<(typeof out)[number]>[]) : null;
  };
  /** 떼어 낸 텍스트를 메인텍스트로 다시 넣기 — 텍스트는 지우고 자막 칸이 살아난다 (2026-12-25 사장님) */
  const attachSub = (ids: string[], at?: number) => {
    const rs = backAt(pref.current, ids, at);
    if (!rs) return say(pref.current.settings.subtitle.on ? "이 자리에는 이미 자막이 있어요 — 자막이 빠진 자리에 놓아 주세요" : "메인텍스트가 꺼져 있어요 — 눈 단추로 켜 주세요");
    change((p) => {
      for (const r of rs) { const c = findClip(p, r.clip)?.clip; if (c) r.apply(c); }
      p.layers = (p.layers || []).filter((x) => !ids.includes(x.id));
    });
    setSelLayer("");
    if (mode === "timeline") { const m = new Map<string, number[]>(); for (const r of rs) m.set(r.clip, [...(m.get(r.clip) || []), ...r.lines].sort((a, b) => a - b)); setPicks([...m].map(([id, lines]) => ({ kind: "sub", id, lines }))); }
    say("메인텍스트로 다시 넣었어요 (모양은 메인텍스트 모양을 따라요)");
  };
  /** 텍스트를 그 텍스트가 시작하는 클립의 메인텍스트로 — 텍스트는 지운다 (모양은 메인텍스트 서식을 따름) */
  const textToSub = (layerId: string) => {
    const l = (pref.current.layers || []).find((x) => x.id === layerId);
    const text = (l?.text || "").trim();
    if (!l || !text) return say("바꿀 글이 없어요");
    if (backAt(pref.current, [layerId])) return attachSub([layerId]); // 떼어 낸 글이면 제자리로
    const tc = findClip(pref.current, l.from)?.clip;
    if (!tc) return say("텍스트가 걸친 클립을 찾지 못했어요");
    // 그 클립에 메인텍스트가 이미 있으면 — 바뀐다고 먼저 알린다 (2026-10-25 사장님)
    const old = (typeof tc.subText === "string" ? tc.subText : clipText(tc)).trim();
    if (old && tc.sub !== false) {
      const n = flatten(pref.current).items.findIndex((x) => x.clip.id === tc.id) + 1;
      if (!window.confirm(`클립 ${n}에 이미 메인텍스트가 있어요.\n\n지금 메인텍스트: "${old.length > 40 ? old.slice(0, 40) + "…" : old}"\n\n지금 있는 메인텍스트는 없어지고 이 글로 바뀝니다. 바꿀까요?`)) return;
    }
    change((p) => {
      const c = findClip(p, l.from)?.clip;
      if (c) { c.subText = text; delete c.sub; delete c.subCut; }
      p.layers = (p.layers || []).filter((x) => x.id !== layerId);
    });
    setSelLayer("");
    setSelected([l.from]);
    setSubClip(l.from);
    setPanel("subtitle");
    say(pref.current.settings.subtitle.on ? "메인텍스트로 바꿨어요" : "메인텍스트로 바꿨어요 — 지금 메인텍스트가 꺼져 있어요 (자막 보이기를 켜 주세요)");
  };
  /** 오른쪽 칸 제목 — 메인텍스트·텍스트 모두 "텍스트" 하나, 옆에 지금 고치는 것만 회색 글로 (2026-10-25 사장님: 보이는 것은 텍스트 하나) */
  const textHead = (note: string, back = false) => (
    <span style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
      {back ? (
        // ‹ 텍스트 — 속성에서 첫 페이지(새로 넣기·디자인)로
        <button type="button" onClick={() => { setSelLayer(""); setPanel("text"); }} title="텍스트 첫 페이지로 (새로 넣기·디자인)"
          style={{ display: "flex", alignItems: "baseline", gap: 4, padding: 0, border: 0, background: "transparent", color: C.text, fontSize: 17, fontWeight: 800, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>
          <span style={{ fontSize: 20, color: C.sub }}>‹</span>텍스트
        </button>
      ) : <span style={{ fontSize: 17, fontWeight: 800, whiteSpace: "nowrap" }}>텍스트</span>}
      {/* 앞말(메인텍스트)은 흰 글로 — 지금 무엇을 고치는지 (2026-10-25 사장님), 뒤(· 클립 3)는 회색 */}
      {note && (() => {
        const [head, ...rest] = note.split(" · ");
        return (
          <span style={{ fontSize: 13, color: C.dim, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            <span style={{ color: C.text, fontWeight: 800 }}>{head}</span>
            {rest.length > 0 && ` · ${rest.join(" · ")}`}
          </span>
        );
      })()}
    </span>
  );
  const addStyledText = (look: TextLook, anim?: Layer["anim"]) => {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(look)) {
      if (v === undefined || k === "leading") continue;
      o[k === "bg" ? "box" : k === "bgColor" ? "boxColor" : k === "bgOpacity" ? "boxOpacity" : k] = v;
    }
    addLayer({ type: "text", text: "글자를 써 주세요", pos: "top", size: 100, color: "#FFFFFF", font: "Pretendard", box: false, ...o, ...(anim && Object.keys(anim).length ? { anim } : {}) } as Omit<Layer, "id" | "from" | "to">, false);
  };
  /** [텍스트 추가 › 말풍선] — 그 디자인에 쓰인 글씨 그대로 텍스트로 넣는다. 글은 속성 [기본] 글씨란에서 고친다 (2026-12-25 사장님) */
  const addBubble = (id: string, sample: string) => addLayer({ type: "text", x: 0.5, y: 0.3, size: 100, ...bubblePatch({}, id, 4), text: sample } as Omit<Layer, "id" | "from" | "to">, false);
  /** [효과음] 칸 — 고른 클립(단어를 골랐으면 그 단어) 시작에 한 번 */
  const addSfx = (id: string, label: string, volume: number, mine?: { file: string; url: string }) => {
    const wp = wordPick.current;
    wordPick.current = null;
    const nid = uid();
    if (wp && findClip(pref.current, wp.clip)) {
      change((p) => { p.layers = [...(p.layers || []), { id: nid, type: "sfx", sfx: id, name: label, volume, ...(mine || {}), from: wp.clip, to: wp.clip, w0: wp.w0, w1: wp.w1 } as Layer]; });
    } else if (mode === "timeline" && flatten(pref.current).items.length) {
      // 타임라인 편집 — 캡컷처럼 재생 막대 자리에, 막대 길이 = 실제 소리 길이 (2026-12-24 사장님: "효과음이 너무 길어")
      const its = flatten(pref.current).items;
      const tot = its[its.length - 1].start + its[its.length - 1].dur;
      const s0 = Math.max(0, Math.min(time, tot - 0.1));
      const put = (len: number) => {
        const sp = spanOfTimes(its, s0, Math.min(tot, s0 + Math.max(0.1, len)));
        change((p) => {
          const nl = { id: nid, type: "sfx", sfx: id, name: label, volume, ...(mine || {}), from: sp.from, to: sp.to } as Layer;
          if (sp.ts !== undefined) nl.ts = sp.ts;
          if (sp.te !== undefined) nl.te = sp.te;
          p.layers = [...(p.layers || []), nl];
        });
        setSelLayer(nid);
      };
      const au = new Audio(mine?.url || `/studio-sfx/${id}.mp3`);
      let done = false;
      const fin = (len: number) => { if (done) return; done = true; put(len); };
      au.addEventListener("loadedmetadata", () => fin(Number.isFinite(au.duration) && au.duration > 0 ? au.duration : 1));
      au.addEventListener("error", () => fin(1));
      setTimeout(() => fin(1), 3000);
    } else {
      const r = rangeFor(false);
      if (!r) return say("클립을 먼저 넣어 주세요");
      change((p) => { p.layers = [...(p.layers || []), { id: nid, type: "sfx", sfx: id, name: label, volume, ...(mine || {}), from: r.from, to: r.from } as Layer]; });
    }
    say(`효과음 "${label}"을 넣었어요`);
  };
  const openMusic = (target = "") => {
    setMusicTarget(target);
    setPanel("music");
  };
  /** 벤사운드 곡을 넣으면 영상에 출처 글자 "Music: bensound.com"을 저절로 넣는다 (2026-11-02 사장님 — 무료 곡은 출처 표기 조건).
   *  영상 처음부터 끝까지 오른쪽 아래 작게. 이미 있으면 다시 넣지 않는다. 회원이 지우거나 옮길 수 있다 */
  const addMusicCredit = (m: { file: string; name: string }) => {
    if (!/bensound/i.test(`${m.name} ${m.file}`)) return;
    change((p) => {
      if ((p.layers || []).some((l) => l.type === "text" && /bensound\.com/i.test(String((l as { text?: string }).text || "")))) return;
      const its = flatten(p).items;
      if (!its.length) return;
      p.layers = [...(p.layers || []), {
        id: uid(), type: "text", name: "음악 출처", from: its[0].clip.id, to: its[its.length - 1].clip.id,
        text: "Music: bensound.com", pos: "bottom", align: "right", size: 32, color: "#FFFFFF", bold: false, box: false, outline: "#000000", outlineWidth: 2,
      } as Layer];
    });
  };
  /** 타임라인 편집 — 음악도 재생 막대 자리부터, 실제 곡 길이만큼 (반복 없이, 영상 끝까지만). 2026-12-25 사장님 "음악 넣기 하면 타임라인부터 시작" */
  const putMusicAt = async (m: { file: string; url: string; name: string }, range?: SrcRange | null) => {
    const t0 = time, dir = pref.current.dir;
    const len = range ? Math.max(0.5, range.e - range.s) : await new Promise<number>((ok) => {
      const au = new Audio();
      au.preload = "metadata";
      au.onloadedmetadata = () => ok(Number.isFinite(au.duration) && au.duration > 0 ? au.duration : 0);
      au.onerror = () => ok(0);
      setTimeout(() => ok(0), 5000);
      au.src = m.url;
    });
    if (pref.current.dir !== dir) return; // 그 사이 다른 프로젝트를 열었으면 넣지 않는다
    if (!len) return say("이 음악의 길이를 읽지 못해 넣지 않았어요 — 파일을 확인하고 다시 해 주세요");
    let its = flatten(pref.current).items;
    if (!its.length) {
      // 빈 타임라인 — 그 길이만큼 빈 화면을 깔고 (미디어에서 소리를 넣을 때와 같게)
      insertAt([{ id: uid(), type: "voice", text: "", words: [], voice: null, visual: null, hold: Math.max(0.5, len) }], undefined, false);
      its = flatten(pref.current).items;
      if (!its.length) return;
    }
    const tot = its[its.length - 1].start + its[its.length - 1].dur;
    if (t0 > 0.3 && t0 >= tot - 0.3) return say("재생 막대가 영상 끝에 있어요 — 음악을 시작할 자리로 옮기고 다시 넣어 주세요");
    const s0 = Math.max(0, t0);
    const e0 = Math.min(tot, s0 + len);
    const sp = spanOfTimes(its, s0, e0);
    const id = uid();
    change((p) => {
      const l = { id, type: "music", ...m, volume: 0.5, fadeIn: 0, fadeOut: Math.min(2, +((e0 - s0) / 4).toFixed(2)), offset: range ? +range.s.toFixed(2) : 0, loop: false, from: sp.from, to: sp.to } as Layer;
      if (sp.ts !== undefined) l.ts = sp.ts;
      if (sp.te !== undefined) l.te = sp.te;
      p.layers = [...(p.layers || []), l];
      settleTracks(p, { [id]: 3 });
    });
    addMusicCredit(m);
    setPicks([{ kind: "layer", id }]);
    say(`음악을 재생 막대 자리(${fmtTime(s0, false)})부터 넣었어요`);
  };
  const onMusic = (m: { file: string; url: string; name: string }, range?: SrcRange | null) => {
    if (mode === "timeline" && !musicTarget) return void putMusicAt(m, range);
    addMusicCredit(m);
    if (range && !musicTarget) {
      // 쓸 부분만 (2026-10-25 사장님) — 고른 클립 처음(없으면 영상 처음)부터 구간 길이만큼, 그 구간 소리만 (반복 없이)
      const its = flatten(pref.current).items;
      if (!its.length) return say("클립을 먼저 넣어 주세요");
      const tot = its[its.length - 1].start + its[its.length - 1].dur;
      const first = its.find((x) => selected.includes(x.clip.id));
      const s0 = first ? first.start : 0;
      const len = Math.max(0.5, range.e - range.s);
      const sp = spanOfTimes(its, s0, Math.min(tot, s0 + len));
      const id = uid();
      change((p) => {
        const l = { id, type: "music", ...m, volume: 0.5, fadeIn: 0, fadeOut: Math.min(2, +(len / 4).toFixed(2)), offset: +range.s.toFixed(2), loop: false, from: sp.from, to: sp.to } as Layer;
        if (sp.ts !== undefined) l.ts = sp.ts;
        if (sp.te !== undefined) l.te = sp.te;
        p.layers = [...(p.layers || []), l];
      });
      setSelLayer(id);
      setPanel("layer");
      say(`음악 ${fmtTime(range.s, false)}~${fmtTime(range.e, false)} 부분만 ${first ? "고른 클립부터" : "영상 처음부터"} 넣었어요`);
      return;
    }
    if (musicTarget) {
      updateLayer(musicTarget, m);
      openLayer(musicTarget);
      say("음악을 바꿨어요");
    } else addLayer({ type: "music", ...m, volume: 0.5, fadeIn: 0, fadeOut: 2, offset: 0, loop: true }, true); // 편집에서 직접 넣는 음악은 50 (BGM 자동으로 깔 때만 5 — 2026-10-23 사장님)
  };

  /* 클립 화면 → AI 이미지 (2026-10-31 사장님) — 고른 스타일로, 글 AI 가 이 클립 대사로 장면 설명 → 이미지 AI 가 그림 → 이 클립 화면으로.
     클립 화면 왼쪽 클릭 메뉴 [교체] 아래 [AI 이미지 생성하기]. 스타일은 [사진·영상 고르기 › AI 그림] 탭과 같이 기억한다 ("○○ 스타일로 다시 만들기") */
  const AI_STYLE_KEY = "gsv:aiImgStyle";
  const lastAiStyle = () => { try { return localStorage.getItem(AI_STYLE_KEY) || ""; } catch { return ""; } };
  const aiVisual = async (id: string, styleId: string) => {
    const st = IMAGE_STYLES.find((x) => x.id === styleId) || IMAGE_STYLES[0];
    try { localStorage.setItem(AI_STYLE_KEY, st.id); } catch {}
    const f = findClip(pref.current, id);
    const text = f ? clipText(f.clip).trim() : "";
    if (!text) return say("대사가 없는 클립이라 그림을 만들 수 없어요");
    if (!b.ai.imagePrompts) return say("앱을 껐다 켜 주세요 (AI 이미지 기능을 새로 연결해요)");
    setBusy((x) => ({ ...x, [id]: "AI가 장면 설명을 쓰는 중…" }));
    try {
      const [prompt] = await b.ai.imagePrompts([text], { kinds: ["auto"], style: st.label, character: st.character });
      // 수동(내 계정)에서 AI 가 설명 대신 그림을 바로 줬으면 그 그림을 그대로 쓴다 (2026-10-31)
      const given = /^data:image\//.test(prompt || "");
      if (!given) setBusy((x) => ({ ...x, [id]: `${st.label} 그림을 그리는 중… (30초~1분)` }));
      const it = await b.ai.image(pref.current.dir, given ? prompt : imagePrompt(prompt || text, st), { ratio: pref.current.ratio });
      const a = await ensureAsset(it);
      change((p) => {
        const c = findClip(p, id)?.clip;
        if (c) { c.visual = { asset: a.id, s: 0 }; delete c.box; }
      });
      say(`${st.label} 그림으로 바꿨어요 (Ctrl+Z 로 되돌리기)`);
    } catch (e) {
      if (!isStopped(e)) say(`그림을 만들지 못했어요: ${errText(e)}`);
    } finally {
      setBusy((x) => { const y = { ...x }; delete y[id]; return y; });
    }
  };

  /* ── 자료 넣기 ── */
  const ensureAsset = async (item: LibItem): Promise<Asset> => {
    if (pref.current.assets[item.id] && !pref.current.assets[item.id].missing) return pref.current.assets[item.id];
    setWork({ title: "자료를 준비하는 중…", detail: item.name });
    const off = b.onProgress((t, f) => setWork({ title: t, detail: item.name, frac: typeof f === "number" ? f : null }));
    try {
      const a = await b.project.addAsset(item.id);
      change((p) => {
        p.assets[a.id] = a;
      }, false);
      return a;
    } finally {
      off();
      setWork(null);
    }
  };
  // 뉴스 자막 — 글·디자인이 바뀌면 그림을 다시 그려 얹는다 (녹화와 같은 그림, 2026-12-23). 한 번에 하나씩, 끝나면 다시 맞는지 본다
  // 메인텍스트 말머리 없앰 (2026-12-23 사장님 "말머리 없애줘") — 켜 두었던 프로젝트도 열 때 지운다 (끌 칸이 없어지므로)
  useEffect(() => {
    const has = (o?: { tag?: string }) => Boolean(o?.tag);
    if (!has(project.settings.subtitle as { tag?: string }) && !flatten(project).items.some((x) => has(x.clip.subStyle as { tag?: string }))) return;
    change((p) => {
      delete (p.settings.subtitle as { tag?: string }).tag;
      for (const it of flatten(p).items) if (it.clip.subStyle) delete (it.clip.subStyle as { tag?: string }).tag;
    }, false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 화면 밖 멀리 밀려난 뉴스 자막 되돌리기 — 옮긴 만큼이 ±0.5 를 넘으면 그만큼 빼서 원래 자리로 (2026-12-24)
  useEffect(() => {
    const sh = project.settings.news?.shift;
    if (!sh || (Math.abs(sh.x) <= 0.5 && Math.abs(sh.y) <= 0.5)) return;
    change((p) => {
      const s0 = p.settings.news?.shift;
      if (!s0 || !p.settings.news) return;
      const nx = Math.max(-0.5, Math.min(0.5, s0.x)), ny = Math.max(-0.5, Math.min(0.5, s0.y));
      const ox = Math.abs(s0.x) > 0.5 ? s0.x : 0, oy = Math.abs(s0.y) > 0.5 ? s0.y : 0; // 넘은 쪽은 처음 자리로
      for (const l of p.layers || []) if (l.news) { if (ox) l.x = (l.x ?? 0.5) - ox; if (oy) l.y = (l.y ?? 0.5) - oy; }
      p.settings.news = { ...p.settings.news, shift: { x: ox ? 0 : nx, y: oy ? 0 : ny } };
    }, false);
  }, [project.settings.news?.shift?.x, project.settings.news?.shift?.y]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 뉴스 자막을 다시 그리는 중 — 미리보기 위에 "바꾸는 중 ···" (2026-12-24 사장님 "바꾸면 시간이 걸려 · 점점점 변환중") */
  const newsPending = newsOn(project) && !newsUpToDate(project);
  const [pieceLine, setPieceLine] = useState<PieceLine>("h1"); // 소제목 [기본] — 고치는 줄
  const pieceTimer = useRef<Record<string, number>>({});
  const newsBusy = useRef(false);
  const curClip = useRef("");
  curClip.current = cur?.clip.id || "";
  const [newsTick, setNewsTick] = useState(0);
  useEffect(() => {
    if (newsBusy.current || newsUpToDate(project)) return;
    const t = setTimeout(async () => {
      newsBusy.current = true;
      try {
        const p0 = pref.current, nb = b as unknown as Parameters<typeof buildNews>[1], look = JSON.stringify(p0.settings.news), stale = () => JSON.stringify(pref.current.settings.news) !== look;
        // 보고 있는 화면 것부터 바로, 나머지는 이어서 (2026-12-25 사장님 "로딩이 오래 걸려")
        const at = curClip.current && (p0.layers || []).some((l) => l.news) ? await buildNews(p0, nb, curClip.current, stale) : null;
        if (at) change((p) => putNews(p, at), false);
        const r = stale() ? null : await buildNews(pref.current, nb, undefined, stale);
        if (r) change((p) => putNews(p, r), false);
        newsBusy.current = false;
        setNewsTick((x) => x + 1); // 그리는 동안 바뀐 것이 있으면 한 번 더
      } catch (e) {
        newsBusy.current = false; // 실패하면 다음에 고칠 때 다시 (되풀이하지 않게)
        say(errText(e));
      }
    }, 120);
    return () => clearTimeout(t);
  }, [project, newsTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const insertAnchor = useRef(""); // 자료 칸에서 방금 넣은 클립 — 다음 넣기는 그 뒤에
  useEffect(() => { if (selected.length) insertAnchor.current = ""; }, [selected]); // 클립을 직접 고르면 그 클립 기준
  const onPick = async (item: LibItem, action: LibPickAction, opt?: { range?: SrcRange | null; hold?: number }) => {
    const a = await ensureAsset(item);
    const rg = a.kind === "video" && opt?.range ? opt.range : null; // 두 번 눌러 고른 쓸 부분 (2026-10-25)
    if (action === "overlay") {
      // 영상도 화면 위에 (2026-10-21 사장님) — 영상 소리는 처음엔 무음 (목소리와 겹치지 않게, 속성에서 키운다)
      if (a.kind !== "image" && a.kind !== "video") return say("사진·영상만 화면 위에 올릴 수 있어요");
      if (overlayTarget) {
        updateLayer(overlayTarget, { asset: a.id, name: a.name, ...(a.kind === "video" ? { vs: 0, volume: 0 } : {}) });
        openLayer(overlayTarget);
        say(a.kind === "video" ? "영상으로 바꿨어요" : "사진을 바꿨어요");
      } else addLayer({ type: "image", asset: a.id, name: a.name, x: 0.8, y: 0.18, w: 0.3, opacity: 1, ...(a.kind === "video" ? { vs: 0, volume: 0 } : {}) }, false);
      return;
    }
    if (action === "replace" && selected.length) {
      change((p) => {
        const order = flatten(p).items.map((x) => x.clip.id).filter((x) => selected.includes(x));
        order.forEach((id, k) => {
          const c = findClip(p, id)?.clip;
          if (!c) return;
          c.visual = c.src && c.src.asset === a.id ? null : rg ? { asset: a.id, s: rg.s, e: rg.e } : { asset: a.id, s: 0 };
          if (a.kind === "video" && k > 0 && c.visual && !rg) { c.visualCont = true; c.visualHold = true; } else delete c.visualCont;
        });
      });
      say(`화면을 바꿨어요 (클립 ${selected.length}개)${a.kind === "video" && !rg ? " · 영상 시작점은 썸네일을 눌러 고를 수 있어요" : ""}`);
      return;
    }
    // 계속 이어 붙이기 (2026-11-09 사장님: "끝에 넣기를 2개 하면 더 추가가 안 되네") — 넣은 클립을 골라 두면 자료 칸이
    //  [교체할 이미지]로 바뀌어 다음 것이 화면 바꾸기가 됐다. 이제 고르지 않고, 다음 넣기는 방금 넣은 클립 뒤에
    const anchor = insertAnchor.current && findClip(pref.current, insertAnchor.current) ? insertAnchor.current : undefined;
    const id = await placeMedia(a, lastSelected() || anchor, false, rg, opt?.hold);
    if (id) { insertAnchor.current = id; setSelected([]); }
  };

  /** 사진·영상 칸 그림 [⋯] › 삽입 범위 (브루처럼, 2026-12-24 사장님) — 선택된 클립 · 현재 클립 · 현재 씬 · 전체 클립 화면으로, 새로운 클립은 지금처럼 넣기 */
  const rangePick = async (item: LibItem, scope: "sel" | "cur" | "scene" | "all" | "new") => {
    if (scope === "new") return onPick(item, "insert");
    const a = await ensureAsset(item);
    if (a.kind !== "image" && a.kind !== "video") return say("사진·영상만 화면으로 넣을 수 있어요");
    const its = flatten(pref.current).items;
    const curId = cur?.clip.id || its[0]?.clip.id;
    const sid = its.find((x) => x.clip.id === curId)?.sceneId;
    const ids = scope === "sel" ? selected : scope === "cur" ? (curId ? [curId] : []) : scope === "scene" ? its.filter((x) => x.sceneId === sid).map((x) => x.clip.id) : its.map((x) => x.clip.id);
    if (!ids.length) return;
    change((p) => {
      const order = flatten(p).items.map((x) => x.clip.id).filter((x) => ids.includes(x));
      order.forEach((id, k) => {
        const c = findClip(p, id)?.clip;
        if (!c) return;
        c.visual = c.src && c.src.asset === a.id ? null : { asset: a.id, s: 0 };
        if (a.kind === "video" && k > 0 && c.visual) { c.visualCont = true; c.visualHold = true; } else delete c.visualCont;
      });
    });
    say(`화면을 바꿨어요 (클립 ${ids.length}개)`);
  };
  /** 모션그래픽 틀 (2026-10-28 사장님) — 이 영상 공실 정보로 구워 맨 앞에 넣는다 */
  const [motionAsk, setMotionAsk] = useState<"" | "intro" | "outro">(""); // 인트로·끝 화면 고르기 창
  const openMotion = (kind: "intro" | "outro" = "intro") => {
    const p = pref.current;
    if (!b.project.motionRender) return say("앱을 새 버전으로 다시 켜 주세요");
    // 공실이 없어도 된다 — 글자를 직접 쓰거나 공실을 불러온다 (2026-10-28 사장님)
    if (!b.project.motionOptions) return p.vacancyId ? void insertMotion({ template: "intro", vacancyId: p.vacancyId, ratio: p.ratio }) : say("앱을 새 버전으로 다시 켜 주세요");
    setMotionAsk(kind);
  };
  /* ── 모션 자동 입히기 (2026-10-28 사장님) — 장면마다 문장을 읽어 고른 모션을, 그 장면 화면을 배경으로 구워 화면을 바꾼다 ── */
  const [autoMotion, setAutoMotion] = useState(false);
  const runAutoMotion = async (r: AutoRun) => {
    setAutoMotion(false);
    const p0 = pref.current;
    const P = STYLE_PACKS.find((x) => x.id === r.packId) || STYLE_PACKS[0];
    const font = SUB_PRESETS.flatMap((g) => g.items).find((x) => x.id === P.sub)?.look.font || "Pretendard";
    const accent = P.swatch[1];
    let done = 0;
    for (const { clipId, plan } of r.plans) {
      const it = flatten(pref.current).items.find((x) => x.clip.id === clipId);
      if (!it) continue;
      const c = it.clip;
      const vis = c.visual || (c.src ? { asset: c.src.asset, s: c.src.s } : null);
      const a = vis ? pref.current.assets[vis.asset] : null;
      setWork({ title: `장면 ${++done}/${r.plans.length} — ${plan.label} 입히는 중…`, detail: clipText(c).slice(0, 40), frac: done / (r.plans.length + 1) });
      try {
        const item = await b.project.motionScene!({ template: plan.template, data: plan.data, ratio: p0.ratio, seconds: it.dur, bg: a ? a.edit || a.path : "", bgStart: vis?.s || 0, font, accent, dir: p0.dir });
        setWork(null);
        const na = await ensureAsset(item);
        change((p) => { const cc = findClip(p, clipId)?.clip; if (!cc) return; cc.mg = { template: plan.template, data: plan.data, prev: cc.mg?.prev ?? (cc.visual ? { ...cc.visual } : null) }; cc.visual = { asset: na.id, s: 0 }; cc.visualHold = true; });
      } catch (e) {
        say(`장면 ${done} 모션을 못 입혔어요: ${errText(e)}`);
      }
    }
    setWork(null);
    say(`장면 ${done}개에 모션을 입혔어요`);
    // 인트로 · 끝 화면 · 자막·전환·음악까지 같은 스타일로
    if (r.intro && b.project.motionRender) await insertMotion({ template: r.intro, vacancyId: p0.vacancyId || "", ratio: p0.ratio, font, accent }, true);
  };
  /** 모션 빼기 — 입히기 전 화면으로 */
  const removeMotion = (ids: string[]) => change((p) => { for (const id of ids) { const c = findClip(p, id)?.clip; if (!c?.mg) continue; c.visual = c.mg.prev || null; delete c.mg; delete c.visualHold; } });
  /** 인트로와 짝인 편집 스타일을 영상 전체에 (2026-10-28 사장님) — 자막 모양·나타나기 · 클립 사이 전환 · 배경음악(없을 때) */
  const applyIntroPack = async (template: string, font?: string) => {
    const P = packOfIntro(template);
    const base = SUB_PRESETS.flatMap((g) => g.items).find((x) => x.id === P.sub)?.look;
    // 인트로에서 고른 글씨를 자막·화면 글자에도 (2026-10-28 사장님: 폰트부터 전체가 맞아야)
    const look = base ? { ...base, ...(font ? { font } : {}) } : font ? { font } : undefined;
    let music: { file: string; url: string; name: string } | null = null;
    if (!(pref.current.layers || []).some((l) => l.type === "music")) {
      const track = MUSIC_LIBRARY.find((t) => t.mood === P.music) || MUSIC_LIBRARY[0];
      if (track) { const r = await b.musicGet(pref.current.dir, `bgm/lib/${track.id.slice(4)}.mp3`).catch(() => null); if (r) music = { file: r.file, url: r.url, name: track.label }; }
    }
    change((p) => {
      for (const l of p.layers || []) if (l.type === "text" && font) l.font = font; // 화면 글자도 같은 글씨
      if (look) p.settings.subtitle = { ...p.settings.subtitle, ...look, anim: { ...(p.settings.subtitle.anim || {}), in: P.subIn, ...(P.word ? { wshow: "word" as const, whl: "color" as const } : {}) } };
      const items = flatten(p).items;
      items.forEach((x, i) => { if (i === 0) return; const c = findClip(p, x.clip.id)?.clip; if (c) c.trans = { type: P.trans[(i - 1) % P.trans.length], a: 0.3, b: 0.3 }; });
      if (music && items.length) p.layers = [...(p.layers || []), { id: uid(), type: "music", from: items[0].clip.id, to: items[items.length - 1].clip.id, name: music.name, file: music.file, url: music.url, volume: 0.15, fadeIn: 0, fadeOut: 2, offset: 0, loop: true } as Layer];
    });
    say(`영상 전체를 "${P.label}" 스타일로 맞췄어요 (글씨·자막·전환${music ? "·배경음악" : ""})`);
  };
  const insertMotion = async (o: MotionOpts, styleAll = false, at: "start" | "end" = "start") => {
    const p = pref.current;
    if (!b.project.motionRender) return;
    setMotionAsk("");
    const what = at === "end" ? "끝 화면" : "인트로";
    setWork({ title: `모션그래픽 ${what}을 굽는 중…`, detail: "3초 장면을 만들어요" });
    const off = b.onProgress((t) => setWork({ title: t, detail: `${what} 장면을 만들어요` }));
    let item: LibItem;
    try {
      item = await b.project.motionRender({ ...o, ratio: p.ratio, dir: p.dir });
    } catch (e) {
      off();
      setWork(null);
      return say(errText(e));
    }
    off();
    setWork(null);
    const a = await ensureAsset(item);
    const its = flatten(pref.current).items;
    if (at === "end") await placeMedia(a, its[its.length - 1]?.clip.id, false);
    else await placeMedia(a, its[0]?.clip.id, true);
    say(`${what}을 맨 ${at === "end" ? "끝" : "앞"}에 넣었어요`);
    if (styleAll && at === "start") {
      await applyIntroPack(o.template, o.font).catch((e) => say(errText(e)));
      // 짝 끝 화면도 맨 끝에 (같은 글씨·색·글자) — 이미 끝 화면을 넣었으면 그대로
      await insertMotion({ ...o, template: outroOfIntro(o.template) }, false, "end");
    }
  };
  /** 자료를 클립으로 넣기 — 말소리 있는 영상은 받아써서 클립으로, 사진·소리 없는 영상은 화면 클립으로 (refId 앞/뒤, 없으면 끝) */
  const insertAt = (clips: Clip[], refId: string | undefined, before: boolean) => {
    if (!before) return insertAfter(clips, refId);
    change((p) => {
      const f = refId ? findClip(p, refId) : null;
      if (f) f.scene.clips.splice(f.idx, 0, ...clips);
      else p.scenes[p.scenes.length - 1].clips.push(...clips);
    });
  };
  const placeMedia = async (a: Asset, refId: string | undefined, before: boolean, range?: SrcRange | null, photoHold?: number): Promise<string | undefined> => {
    // range = 소스 모니터에서 찍은 시작·끝 (2026-10-25) — 그 구간만
    const rs = a.kind === "video" && range ? Math.max(0, range.s) : 0;
    const re = a.kind === "video" && range ? Math.min(a.duration || range.e, range.e) : a.duration;
    if (a.kind === "video" && a.hasAudio) {
      // 영상 통째로 한 클립 (전체 구간) — 앞뒤는 화면 메뉴 [시작·끝 자르기], 문장 나누기는 [자동 자막 만들기]
      const clip: Clip = { id: uid(), type: "source", text: "", words: [], src: { asset: a.id, s: rs, e: re } };
      insertAt([clip], refId, before);
      setSelected([clip.id]);
      say("영상을 넣었어요. 화면을 누르면 앞뒤를 자를 수 있어요");
      return clip.id;
    }
    const clip: Clip = { id: uid(), type: "voice", text: "", words: [], voice: null, visual: { asset: a.id, s: rs, ...(range && a.kind === "video" ? { e: re } : {}) }, hold: a.kind === "video" ? (range ? Math.max(0.1, re - rs) : a.duration || 5) : photoHold || 3 }; // 영상은 원본 길이 그대로 (앞뒤는 화면 메뉴 [시작·끝 자르기]로)
    insertAt([clip], refId, before);
    setSelected([clip.id]);
    say("화면 클립을 넣었어요. 글을 쓰면 AI 목소리로 읽어요");
    return clip.id;
  };

  /** 사진 넣기 창에서 끌어 온 보여 줄 시간 */
  const holdOf = (raw: string): number | undefined => {
    try {
      const h = Number((JSON.parse(raw) as { hold?: number }).hold);
      return h > 0 ? h : undefined;
    } catch {
      return undefined;
    }
  };
  /** 끌어 온 것에 소스 모니터 구간이 있으면 */
  setMarkScope(project.dir);
  const rangeOf = (raw: string): SrcRange | null => {
    try {
      const d = JSON.parse(raw) as { range?: SrcRange; lib?: LibItem; stock?: StockItem };
      // 타임라인 편집 — 미리보기에서 찍어 둔 시작·끝은 어디서 끌어도 똑같이 (2026-12-25 사장님)
      const r = d.range || (mode === "timeline" ? markOf(d.lib?.id || d.stock?.id || "") : null);
      return r && r.e > r.s ? r : null;
    } catch {
      return null;
    }
  };
  /** 미리보기 [화면만]·[소리만] 으로 끌어 온 것 */
  const partOf = (raw: string): PeekPart | undefined => { try { return (JSON.parse(raw) as { part?: PeekPart }).part; } catch { return undefined; } };
  /** 화면만 넣은 영상 — 그 클립 소리 끄기 (소리는 클립 메뉴에서 다시 켤 수 있다) */
  const muteClip = (id?: string) => { if (id) change((p) => { const c = findClip(p, id)?.clip; if (c?.type === "source") c.muted = true; }, false); };
  /* ── 오른쪽 자료 칸에서 끌어 놓기 ── */
  const dropItem = async (raw: string): Promise<LibItem | null> => {
    try {
      const d = JSON.parse(raw) as { lib?: LibItem; stock?: StockItem };
      if (d.lib) return d.lib;
      if (d.stock) {
        setWork({ title: "무료 자료를 PC로 받는 중…" });
        try {
          return await b.stock.get(pref.current.dir, d.stock);
        } finally {
          setWork(null);
        }
      }
    } catch (e) {
      say(errText(e));
    }
    return null;
  };
  /** 클립 화면을 끌어서 다른 클립으로 (2026-10-21 사장님) — 받는 클립에 화면이 있으면 서로 바꾼다. 촬영 클립 원본 화면은 옮길 수 없어 복사 */
  const moveVisual = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const KEYS = ["visual", "visualHold", "fillFrom", "fill", "box", "flipX", "flipY", "rot", "opacity"] as const;
    let msg = "";
    change((p) => {
      const a = findClip(p, fromId)?.clip, t = findClip(p, toId)?.clip;
      if (!a || !t) return;
      const take = (c: Clip) => Object.fromEntries(KEYS.map((k) => [k, structuredClone(c[k])])) as Partial<Clip>;
      const put = (c: Clip, v: Partial<Clip>) => { for (const k of KEYS) { if (v[k] === undefined || v[k] === null && k !== "visual") delete c[k]; else (c as Record<string, unknown>)[k] = v[k]; } };
      if (!a.visual && a.src) { // 촬영 원본 화면 — 그 영상을 받는 클립 화면으로 (원본은 그대로)
        t.visual = { asset: a.src.asset, s: a.src.s };
        msg = "촬영 화면을 이 클립에 넣었어요";
        return;
      }
      const va = take(a), vt = take(t);
      // 이어 붙인 구간(앞 클립에 이어서)이던 화면은 옮기면 처음(0초)부터 — 다른 자리에선 그 시작점이 맞지 않는다
      const fresh = (v: Partial<Clip>, wasCont?: boolean) => (wasCont && v.visual ? { ...v, visual: { asset: v.visual.asset, s: 0 } } : v);
      const ca = a.visualCont, ct = t.visualCont;
      delete a.visualCont; delete t.visualCont;
      put(t, fresh(va, ca));
      if (vt.visual) { put(a, fresh(vt, ct)); msg = "두 클립 화면을 서로 바꿨어요"; }
      else { put(a, { visual: null }); msg = "화면을 옮겼어요"; }
    });
    setSelected([toId]);
    if (msg) say(msg);
  };
  const onDropMedia = async (clipId: string, where: "before" | "after" | "replace" | "cut", raw: string) => {
    try {
      const d = JSON.parse(raw) as { fromClip?: string };
      if (d.fromClip) return moveVisual(d.fromClip, clipId);
    } catch {}
    const item = await dropItem(raw);
    if (!item) return;
    const a = await ensureAsset(item);
    const rg = a.kind === "video" ? rangeOf(raw) : null; // 쓸 부분 고르기 창에서 끌어 온 구간
    if (where === "cut") return insertAtHead(a, rg, partOf(raw));
    if (where === "replace") {
      // 고른 클립 중 하나에 놓으면 고른 클립 전부
      const ids = selected.length > 1 && selected.includes(clipId) ? selected : [clipId];
      change((p) => {
        const order = flatten(p).items.map((x) => x.clip.id).filter((x) => ids.includes(x));
        order.forEach((id, k) => {
          const c = findClip(p, id)?.clip;
          if (!c) return;
          c.visual = c.src && c.src.asset === a.id ? null : rg ? { asset: a.id, s: rg.s, e: rg.e } : { asset: a.id, s: 0 };
          // 영상을 여러 클립에 — 이어서 (붙어 있는 클립끼리, chainVisuals 가 시작점을 맞춘다)
          if (a.kind === "video" && k > 0 && c.visual && !rg) { c.visualCont = true; c.visualHold = true; } else delete c.visualCont;
        });
      });
      setSelected(ids);
      say((ids.length > 1 ? `고른 클립 ${ids.length}개 화면을 바꿨어요` : "이 클립 화면을 바꿨어요") + (a.kind === "video" && !rg ? " · 영상 시작점은 썸네일을 눌러 고를 수 있어요" : ""));
    } else {
      // 끌어 놓아 새 클립 — 골라 두지 않는다 (자료 칸이 [교체할 이미지]로 바뀌지 않게, 2026-11-09)
      const id = await placeMedia(a, clipId, where === "before", rg, holdOf(raw));
      if (partOf(raw) === "v") muteClip(id);
      if (id) { insertAnchor.current = id; setSelected([]); }
    }
  };
  /**
   * 스티커·템플릿 끌어 놓기 (2026-10-20 사장님) — 클립 카드 = 그 클립에, 미리보기 = 지금 클립 그 자리에, 타임라인 = 놓은 시각부터 3초
   *  그림은 놓는 순간 그린다 (스티커 칸이 끌기 시작할 때 stickerDrag.make 를 채워 둔다)
   */
  const onDropSticker = async (to: { clipId?: string; t?: number; x?: number; y?: number; track?: number }) => {
    const put = stickerDrag.put;
    if (put) { stickerDrag.put = null; dropAt.current = { t: to.t, track: to.track, x: to.x, y: to.y }; put(); dropAt.current = null; return; }
    const make = stickerDrag.make;
    stickerDrag.make = null;
    if (!make) return;
    say(`${mode === "timeline" ? "스티커를" : "그래픽을"} 넣는 중…`);
    try {
      const { item, o } = await make();
      const a = await ensureAsset(item);
      const its = flatten(pref.current).items;
      if (!its.length) return say("클립을 먼저 넣어 주세요");
      let span: { from: string; to: string; ts?: number; te?: number };
      if (typeof to.t === "number") {
        const tot = its[its.length - 1].start + its[its.length - 1].dur;
        const s0 = Math.max(0, Math.min(to.t, tot - 0.3));
        span = spanOfTimes(its, s0, Math.min(tot, s0 + 3));
      } else {
        const id = to.clipId && its.some((x) => x.clip.id === to.clipId) ? to.clipId : its[0].clip.id;
        span = { from: id, to: id };
      }
      const id = uid();
      change((p) => {
        const l = { id, type: "image", asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), x: to.x ?? 0.5, y: to.y ?? o.y ?? 0.32, w: o.w, opacity: 1, anim: o.anim, sticker: true, stk: o.spec, ...(o.pic ? { pic: true } : {}), from: span.from, to: span.to } as Layer;
        if (!o.spec) delete l.stk;
        if (span.ts !== undefined) l.ts = span.ts;
        if (span.te !== undefined) l.te = span.te;
        p.layers = [...(p.layers || []), l];
        if (mode === "timeline") settleTracks(p, typeof to.track === "number" ? { [id]: to.track } : {});
      });
      setSelLayer(id);
      const n = its.findIndex((x) => x.clip.id === span.from) + 1;
      say(typeof to.t === "number" ? "스티커를 놓은 시각에 넣었어요 — 미리보기에서 끌어 옮기고 크기를 바꿔요" : `클립 ${n}에 그래픽을 넣었어요 — 미리보기에서 끌어 옮기고 크기를 바꿔요`);
      if (typeof to.t !== "number") seekClip(span.from, 0.05);
    } catch (e) {
      say(`그래픽을 넣지 못했어요: ${errText(e)}`);
    }
  };
  /** 왼쪽 애셋 줄에 놓으면 사진 올리기 — 그 클립부터 끝까지 (고른 클립 중 하나에 놓으면 고른 범위) */
  const onDropLayer = async (clipId: string, raw: string) => {
    const item = await dropItem(raw);
    if (!item) return;
    if (item.kind !== "image" && item.kind !== "video") return say("왼쪽 줄에는 사진·영상만 올릴 수 있어요");
    const a = await ensureAsset(item);
    const items = flatten(pref.current).items;
    const sel = selected.length > 1 && selected.includes(clipId) ? selRange() : null;
    const r = sel || (items.length ? { from: clipId, to: items[items.length - 1].clip.id, n: items.length - items.findIndex((x) => x.clip.id === clipId) } : null);
    if (!r) return;
    const id = uid();
    change((p) => {
      p.layers = [...(p.layers || []), { id, type: "image", asset: a.id, name: a.name, x: 0.8, y: 0.18, w: 0.3, opacity: 1, from: r.from, to: r.to, ...(a.kind === "video" ? { vs: 0, volume: 0 } : {}) } as Layer];
    });
    setSelLayer(id);
    setPanel("layer");
    say(`사진을 클립 ${r.n}개 위에 올렸어요`);
  };
  /** 미리보기에 놓으면 그 자리에 사진 올리기 */
  /** 메인 줄에 클립을 넣기 전 레이어 길이 — 넣은 뒤 걸쳐 있던 레이어가 늘어나지 않게 (캡컷처럼 시작은 붙은 클립 따라, 길이는 그대로) */
  const layerLens = () => {
    const its = flatten(pref.current).items;
    const m = new Map<string, number>();
    for (const l of pref.current.layers || []) { const r = layerRange(pref.current, l, its); if (r && typeof l.w0 !== "number") m.set(l.id, r.e - r.s); }
    return m;
  };
  const keepLayerLens = (m: Map<string, number>) => {
    if (mode !== "timeline" || !m.size) return;
    change((p) => {
      const its = flatten(p).items;
      if (!its.length) return;
      const tot = its[its.length - 1].start + its[its.length - 1].dur;
      for (const l of p.layers || []) {
        const len = m.get(l.id);
        const r = len === undefined ? null : layerRange(p, l, its);
        if (!r || len === undefined || Math.abs(r.e - r.s - len) < 0.01) continue;
        const sp = spanOfTimes(its, r.s, Math.min(tot, r.s + len));
        l.to = sp.to;
        if (sp.te === undefined) delete l.te; else l.te = sp.te;
      }
    }, false);
  };
  /** 타임라인 자료 칸 ＋ (캡컷처럼) — 사진·영상은 메인(V1) 재생 막대 자리(그 클립 뒤)에, 소리는 A 트랙 재생 막대 자리에. 넣은 것을 고른다 */
  const plusAdd = async (item: LibItem, srcId?: string, part?: PeekPart) => {
    const a = await ensureAsset(item);
    const range = markOf(srcId || item.id); // 미리보기에서 찍어 둔 쓸 부분
    if (a.kind === "audio" || part === "a") return void (await dropOver(time, 3, JSON.stringify({ lib: item, ...(range ? { range } : {}), ...(part ? { part } : {}) })));
    await insertAtHead(a, range, part);
  };
  /** 재생 막대 바로 뒤에 끼워 넣기 — 클립 중간이면 그 자리에서 나누고 사이에 (프리미어 삽입처럼, 2026-12-25 사장님). 되돌리기 한 번에.
   *  넣은 뒤 막대는 넣은 클립 끝으로 — 이어서 또 넣으면 그 뒤에 차례로 붙는다 */
  const insertAtHead = async (a: Asset, range?: SrcRange | null, part?: PeekPart) => {
    const t = time, lens = layerLens();
    const find = () => {
      const its = flatten(pref.current).items;
      const it = its.find((x) => t >= x.start - 1e-6 && t < x.start + x.dur) || its[its.length - 1];
      return it ? { it, head: t - it.start <= 0.05, tail: it.start + it.dur - t <= 0.05 } : null;
    };
    let f = find(), cut = false;
    if (f && !f.head && !f.tail) {
      const n = flatten(pref.current).items.length;
      splitHere(t);
      cut = flatten(pref.current).items.length > n;
      f = find();
    }
    const id = await placeMedia(a, f?.it.clip.id, Boolean(f?.head), range);
    if (cut && id) hist.current.past.pop(); // 나누기 + 넣기를 되돌리기 한 번으로
    if (part === "v") muteClip(id);
    keepLayerLens(lens);
    if (!id) return;
    setPicks([{ kind: "clip", id }]);
    say(f && !cut && !f.head && !f.tail ? "이 자리는 나눌 수 없어 클립 뒤에 넣었어요" : "재생 막대 뒤에 넣었어요");
    setTimeout(() => { const x = flatten(pref.current).items.find((q) => q.clip.id === id); if (x) seekClip(id, Math.max(0.01, x.dur - 0.02)); }, 60);
  };
  /** 빈 타임라인에 사진·영상 놓기 — 첫 클립으로 */
  const onDropPreview2 = async (raw: string) => {
    const item = await dropItem(raw);
    if (!item) return;
    const a = await ensureAsset(item);
    const id = await placeMedia(a, undefined, false, rangeOf(raw));
    if (partOf(raw) === "v") muteClip(id);
  };
  const onDropPreview = async (e: React.DragEvent<HTMLDivElement>) => {
    const raw = e.dataTransfer.getData(DRAG_MEDIA);
    if (!raw) return;
    e.preventDefault();
    const box = (e.currentTarget.firstElementChild as HTMLElement | null)?.getBoundingClientRect();
    const x = box ? Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) : 0.5;
    const y = box ? Math.max(0, Math.min(1, (e.clientY - box.top) / box.height)) : 0.5;
    const item = await dropItem(raw);
    if (!item) return;
    if (item.kind !== "image" && item.kind !== "video") return say("화면 위에는 사진·영상만 올릴 수 있어요");
    const a = await ensureAsset(item);
    addLayer({ type: "image", asset: a.id, name: a.name, x: +x.toFixed(4), y: +y.toFixed(4), w: 0.3, opacity: 1, ...(a.kind === "video" ? { vs: 0, volume: 0 } : {}) }, false);
  };

  /* ── 다른 이름으로 저장 ── */
  const [saveAsName, setSaveAsName] = useState("");
  const [saveAsDir, setSaveAsDir] = useState(""); // 저장할 폴더 (처음엔 지금 프로젝트가 있는 폴더)
  const pickSaveAsDir = async () => {
    if (!b.project.pickFolder) return say("앱을 새 버전으로 업데이트하면 쓸 수 있어요");
    const d = await b.project.pickFolder("새 프로젝트를 저장할 폴더", saveAsDir);
    if (d) setSaveAsDir(d);
  };
  /* ── .gss 파일 — 저장·위치·패키지·예전 폴더 바꾸기·원본 다시 연결 ── */
  const saveNow = async (): Promise<boolean> => {
    try {
      await b.project.save(pref.current);
      const r = await b.project.flush?.(pref.current);
      if (r?.savedAt) pref.current.savedAt = r.savedAt;
      markSaved();
      setDirty(false);
      setSaved(new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }));
      say(pref.current.file ? `저장했어요 (${pref.current.name}.gss)` : "저장했어요");
      return true;
    } catch (e) {
      say(errText(e));
      return false;
    }
  };
  // 닫기 전에 — 저장 안 한 내용이 있으면 묻고, 고른 대로 한 뒤 next (처음 화면·새로 만들기·열기·앱 창 X)
  const [closeAsk, setCloseAsk] = useState(false);
  const pendingNext = useRef<(() => void) | null>(null);
  const guard = (next: () => void) => {
    // 지금 내용이 저장한 것과 같으면 묻지 않는다 (고쳤다가 되돌린 경우 포함)
    if (!gssMode || snapOf(pref.current) === savedSnap.current) { if (dirty) setDirty(false); return next(); }
    pendingNext.current = next;
    setCloseAsk(true);
  };
  const runNext = () => {
    const n = pendingNext.current;
    pendingNext.current = null;
    setCloseAsk(false);
    n?.();
  };
  const askSave = async () => {
    if (await saveNow()) runNext();
  };
  const askDiscard = async () => {
    await b.project.discard?.(pref.current).catch(() => {});
    setDirty(false);
    runNext();
  };
  const askSaveAs = () => {
    setCloseAsk(false);
    setSaveAsName(`${pref.current.name}_사본`);
    setSaveAsDir((pref.current.file || pref.current.dir).replace(/[\\/][^\\/]+[\\/]?$/, ""));
    setDialog("saveAs");
  };
  useEffect(() => b.project.onWantClose?.(() => guard(() => void b.project.closeNow?.())), [b, dirty, gssMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const goHome = () => guard(onHome);
  const goNew = () => guard(onNew);
  const goOpen = () => guard(onOpen);
  const openWhere = () => (pref.current.file ? b.showFile(pref.current.file) : b.openPath(pref.current.dir));
  const [pkg, setPkg] = useState<{ count: number; bytes: number; missing: string[] } | null>(null);
  const [backups, setBackups] = useState<{ file: string; at: string; size: number }[] | null>(null);
  const openBackups = async () => {
    try {
      setBackups((await b.project.backups?.(pref.current)) || []);
    } catch (e) {
      say(errText(e));
    }
  };
  // 자동 저장본 열기 — 지금 프로젝트를 닫고(저장 묻기) 그 사본을 연다
  const openBackup = (f: string) => {
    setBackups(null);
    guard(() => {
      b.project.open(f, "file").then((r) => onSwitch?.(r as Project)).catch((e) => say(errText(e)));
    });
  };
  const openPackage = async () => {
    if (!b.project.packageInfo) return say("앱을 껐다 켜 주세요 (프로젝트 패키지 기능을 새로 연결해요)");
    try {
      setPkg(await b.project.packageInfo(pref.current));
    } catch (e) {
      say(errText(e));
    }
  };
  const makePackage = async () => {
    setPkg(null);
    setWork({ title: "프로젝트 패키지를 만드는 중…" });
    const off = b.onProgress((t, f) => setWork({ title: t, frac: typeof f === "number" ? f : null }));
    try {
      const r = await b.project.makePackage!(pref.current);
      if (r) say(`패키지를 만들었어요 — 원본 ${r.count}개를 모았어요 (탐색기에서 열렸어요)`);
    } catch (e) {
      say(errText(e));
    } finally {
      off();
      setWork(null);
    }
  };
  const convertGss = async () => {
    if (!b.project.convert) return;
    setWork({ title: "프로젝트 파일(.gss)로 바꾸는 중…" });
    try {
      const np = await b.project.convert(pref.current);
      say(`${np.name}.gss 파일로 바꿨어요 (예전 폴더는 휴지통에 있어요)`);
      onSwitch?.(np);
    } catch (e) {
      say(errText(e));
    } finally {
      setWork(null);
    }
  };
  const missingAssets = Object.entries(project.assets || {}).filter(([, a]) => a.missing);
  const relinkAll = async () => {
    if (!b.project.relink) return;
    let n = 0;
    for (const [id] of missingAssets) {
      const r = await b.project.relink(pref.current, id).catch((e) => (say(errText(e)), null));
      if (!r) break; // 그만두면 멈춘다
      change((p) => { if (p.assets[id]) Object.assign(p.assets[id], r); });
      n++;
    }
    if (n) say(`원본 ${n}개를 다시 연결했어요`);
  };

  const doSaveAs = async () => {
    const name = saveAsName.trim();
    if (!name) return;
    if (!b.project.saveAs) return say("앱을 새 버전으로 업데이트하면 쓸 수 있어요");
    setDialog("");
    setWork({ title: "다른 이름으로 저장하는 중…", detail: name });
    try {
      const orig = pref.current;
      const np = await b.project.saveAs(orig, name, saveAsDir || undefined);
      await b.project.flush?.(np).catch(() => {}); // 새 파일은 저장된 상태로
      if (orig.file) await b.project.discard?.({ ...orig, savedAt: orig.savedAt ?? "x" }).catch(() => {});
      setWork(null);
      markSaved(np);
      setDirty(false);
      if (pendingNext.current) runNext(); // 닫으려다 [다른 이름으로 저장]을 골랐으면 이어서 닫기
      else onSwitch?.(np);
    } catch (e) {
      setWork(null);
      say(errText(e));
    }
  };

  /* ── 글 클립 넣기 ── */

  /** 새 클립 넣기 — AI 목소리 글 / 빈 클립 / 사진 / 영상(앞뒤·소리) / 텍스트. 고른 클립 뒤에 (없으면 맨 끝) */
  const addNewClip = (sp: NewClipSpec) => {
    const after = lastSelected();
    const prev = after ? findClip(pref.current, after) : null;
    const words = (t: string) => t.split(/\s+/).filter(Boolean).map((w) => ({ w, s: 0, e: 0 }));
    setDialog("");
    if (sp.kind === "ai") {
      const clips: Clip[] = splitScript(sp.text).flat().map((t) => ({ id: uid(), type: "voice", text: t, words: words(t), voice: null, visual: prev?.clip.visual || null }));
      if (!clips.length) return;
      insertAfter(clips, after);
      setSelected([clips[clips.length - 1].id]);
      revoice(clips.map((c) => c.id));
      return say(`AI 목소리 클립 ${clips.length}개를 넣었어요`);
    }
    if (sp.kind === "empty") {
      const clip: Clip = { id: uid(), type: "voice", text: "", words: [], voice: null, visual: null, hold: sp.sec }; // 빈 클립 = 검은 화면 (2026-10-20 사장님)
      insertAfter([clip], after);
      setSelected([clip.id]);
      return say("빈 클립을 넣었어요 · 연필을 눌러 글을 쓰면 AI 목소리로 읽어요");
    }
    if (sp.kind === "photo") {
      const clip: Clip = { id: uid(), type: "voice", text: "", words: [], voice: null, visual: { asset: sp.asset.id, s: 0 }, hold: sp.sec };
      insertAfter([clip], after);
      setSelected([clip.id]);
      return say("사진 클립을 넣었어요 · 글을 쓰면 AI 목소리로 읽어요");
    }
    if (sp.kind === "video") {
      const len = Math.max(0.3, sp.e - sp.s);
      let clip: Clip;
      if (sp.sound === "orig" && sp.asset.hasAudio) clip = { id: uid(), type: "source", text: "", words: [], src: { asset: sp.asset.id, s: sp.s, e: sp.e } };
      else if (sp.sound === "ai" && sp.text.trim()) {
        const t = sp.text.replace(/\s+/g, " ").trim();
        clip = { id: uid(), type: "voice", text: t, words: words(t), voice: null, visual: { asset: sp.asset.id, s: sp.s }, visualVolume: sp.asset.hasAudio && sp.vol > 0 ? sp.vol : undefined, fitLen: len };
      } else clip = { id: uid(), type: "voice", text: "", words: [], voice: null, visual: { asset: sp.asset.id, s: sp.s }, hold: len };
      insertAfter([clip], after);
      setSelected([clip.id]);
      if (clip.type === "voice" && clip.text) revoice([clip.id]);
      return say(sp.sound === "ai" ? "영상 위에 AI 목소리를 얹어 넣었어요" : `영상 ${len.toFixed(1)}초를 넣었어요`);
    }
    // 텍스트 화면 — 글 없는 클립 + 그 클립에만 큰 화면 글자
    const clip: Clip = { id: uid(), type: "voice", text: "", words: [], voice: null, visual: sp.bg === "prev" ? prev?.clip.visual || null : null, hold: sp.sec };
    const lid = uid();
    insertAfter([clip], after);
    change((p) => {
      p.layers = [...(p.layers || []), { id: lid, type: "text", from: clip.id, to: clip.id, text: sp.text.trim(), pos: "middle", size: 160, color: "#FFFFFF", font: "Pretendard", box: false } as Layer];
    });
    setSelected([clip.id]);
    setSelLayer(lid);
    setPanel("layer");
    say("텍스트 화면을 넣었어요 · 오른쪽에서 글자 모양을 바꿀 수 있어요");
  };

  /* ── 목소리 바꾸기 ── */
  const applyVoice = async (o: { id: string; speed: number; volume: number; scope: "all" | "selected" | "words"; emotion?: string }) => {
    if (o.scope === "words") return voiceForWords(o);
    const ids: string[] = [];
    change((p) => {
      // 타입캐스트 감정(말투) — 바뀌면 그 성우 클립은 새로 만든다
      const emoWas = (p.settings.voice as { emotion?: string }).emotion;
      const emoChanged = o.emotion !== undefined && o.emotion !== emoWas;
      if (o.emotion !== undefined) (p.settings.voice as { emotion?: string }).emotion = o.emotion;
      if (o.scope === "all") {
        const changed = p.settings.voice.id !== o.id || (emoChanged && /^(tc|el)_/.test(o.id));
        p.settings.voice = { ...p.settings.voice, id: o.id, speed: o.speed, volume: o.volume };
        for (const sc of p.scenes) for (const c of sc.clips) {
          if (c.type !== "voice") continue;
          delete c.speed;
          if (changed || c.voiceId) {
            delete c.voiceId;
            c.voice = null;
            ids.push(c.id);
          }
        }
      } else {
        for (const id of selected) {
          const c = findClip(p, id)?.clip;
          // 촬영한 영상(원본 소리) 클립은 목소리를 바꾸지 않는다 — 원본이라서 (사장님 원칙). AI 목소리 클립만
          if (!c || c.type !== "voice") continue;
          const was = c.voiceId || p.settings.voice.id;
          c.voiceId = o.id;
          c.speed = o.speed;
          if (was !== o.id || (emoChanged && /^(tc|el)_/.test(o.id))) {
            c.voice = null;
            ids.push(c.id);
          }
        }
      }
    });
    setPanel("");
    if (ids.length) {
      say(`목소리를 새로 만들어요 (클립 ${ids.length}개)`);
      await revoice(ids);
    } else say("목소리 설정을 바꿨어요");
  };

  /** 고른 단어만 목소리 바꾸기 — 클립은 그대로 하나, 고른 단어에 목소리 표시만 하고 소리 안에서 조각을 잇는다 (되돌리기 한 번) */
  const voiceForWords = async (o: { id: string; speed: number }) => {
    if (!selWord) return;
    const f = findClip(pref.current, selWord.clip);
    if (!f || f.clip.type !== "voice" || !f.clip.words?.length) return say("AI 목소리 클립의 단어를 골라 주세요");
    if (!b.voiceJoin) return say("앱을 새 버전으로 다시 켜 주세요 (단어 목소리 잇기)");
    const is = wordIs();
    const id = f.clip.id;
    change((p) => {
      const c = findClip(p, id)?.clip;
      if (!c?.words) return;
      const base = c.voiceId || p.settings.voice.id;
      for (const i of is) if (c.words[i]) c.words[i].v = o.id === base ? undefined : o.id;
      c.voice = null;
    });
    setPanel("");
    say(`고른 단어 ${is.length}개만 새 목소리로 만들어요 (클립은 그대로)`);
    await revoice([id]);
  };

  /* ── 단어 복사·붙여넣기·지우기 (Ctrl+클릭으로 여러 단어) ── */
  const deleteWords = () => {
    if (!selWord) return;
    const is = wordIs();
    const f = findClip(pref.current, selWord.clip);
    if (!f?.clip.words) return;
    change((p) => {
      const c = findClip(p, selWord.clip)!.clip;
      // 모두 지운 단어면 되살리고, 아니면 모두 지운다
      const allDel = is.every((i) => c.words![i]?.del);
      for (const i of is) if (c.words![i]) c.words![i].del = !allDel;
      if (c.type === "voice") {
        c.text = clipText(c);
        c.words = c.words!.filter((w) => !w.del);
        c.voice = null;
      }
    });
    setSelWord(null);
    setSelWordSet(null);
    if (f.clip.type === "voice") revoice([f.clip.id]);
  };
  /** 고른 단어 복사 — 복사했으면 true. 녹화·촬영(원본 소리) 클립은 단어를 옮기지 않는다 (2026-10-18 회의: 떼어 붙이면 어색하고 클립이 쪼개짐) */
  const copyWords = (): boolean => {
    if (!selWord) return false;
    const c = findClip(pref.current, selWord.clip)?.clip;
    if (!c?.words) return false;
    const is = wordIs().filter((i) => c.words![i]);
    if (!is.length) return false;
    if (c.type !== "voice" && c.src) {
      say("녹화한 말은 단어를 옮길 수 없어요 — 지우려면 단어의 ⓧ, 문장째 옮기려면 클립을 옮겨 주세요");
      return false;
    }
    if (c.type === "voice" || !c.src) wordClip.current = { kind: "text", text: is.map((i) => c.words![i].w).join(" ") };
    else {
      // 이어진 단어끼리 한 구간 (떨어져 있으면 구간 여러 개)
      const runs: { s: number; e: number; words: Word[] }[] = [];
      let prev = -2;
      for (const i of is) {
        const w = { ...c.words[i], del: undefined };
        const last = runs[runs.length - 1];
        if (last && i === prev + 1) {
          last.e = w.e;
          last.words.push(w);
        } else runs.push({ s: w.s, e: w.e, words: [w] });
        prev = i;
      }
      wordClip.current = { kind: "src", asset: c.src.asset, runs };
    }
    lastCopy.current = "words";
    say(is.length > 1 ? `단어 ${is.length}개를 복사했어요 (단어를 고르고 Ctrl+V)` : "단어를 복사했어요 (단어를 고르고 Ctrl+V)");
    return true;
  };
  /** 고른 단어 바로 뒤에 붙여넣기 — AI 목소리에 글자면 그 자리에 글을 넣고, 아니면 그 자리에서 클립을 나눠 사이에 새 클립 */
  const pasteWords = () => {
    const wc = wordClip.current;
    if (!wc) return;
    const target = selWord ? findClip(pref.current, selWord.clip) : null;
    const t = selWord ? Math.max(...wordIs()) : -1;
    if (wc.kind === "text" && target?.clip.type === "voice") {
      const ws = (target.clip.words || []).map((w) => w.w);
      ws.splice(t + 1, 0, ...wc.text.split(/\s+/).filter(Boolean));
      actions.editText(target.clip.id, ws.join(" "));
      say("글을 넣었어요 · 목소리를 새로 만들어요");
      return;
    }
    const made: Clip[] = wc.kind === "src"
      ? wc.runs.map((r) => ({ id: uid(), type: "source", text: r.words.map((w) => w.w).join(" "), words: r.words.map((w) => ({ ...w })), src: { asset: wc.asset, s: r.s, e: r.e } }) as Clip)
      : [{ id: uid(), type: "voice", text: wc.text, words: wc.text.split(/\s+/).filter(Boolean).map((w) => ({ w, s: 0, e: 0 })), voice: null, visual: target?.clip.visual || null } as Clip];
    let tail = "";
    change((p) => {
      const g = target ? findClip(p, target.clip.id) : null;
      if (!g) {
        if (!p.scenes.length) p.scenes.push({ id: uid(), clips: [] });
        p.scenes[p.scenes.length - 1].clips.push(...made);
        return;
      }
      const c = g.clip;
      // 고른 단어가 끝 단어가 아니면 그 뒤에서 나눈다 (splitAt 과 같은 방식) — AI 목소리 클립만. 녹화 클립은 쪼개지 않고 클립 뒤에 붙인다
      if (c.type === "voice" && c.words && t >= 0 && t < c.words.length - 1) {
        const a = c.words.slice(0, t + 1), bw = c.words.slice(t + 1);
        const second: Clip = structuredClone(c);
        second.id = tail = uid();
        delete second.subText;
        if (c.type === "voice") {
          c.words = a;
          c.text = a.filter((w) => !w.del).map((w) => w.w).join(" ");
          second.words = bw;
          second.text = bw.filter((w) => !w.del).map((w) => w.w).join(" ");
          // 목소리는 다시 만들지 않고 같은 소리 파일을 나눠 쓴다 (2026-10-20 사장님)
          if (c.voice && a.length && bw.length) splitVoice(c, second, (a[a.length - 1].e + bw[0].s) / 2);
          else {
            c.voice = null;
            second.voice = null;
          }
        } else if (c.src) {
          const at = bw[0].s;
          c.words = a;
          c.text = a.map((w) => w.w).join(" ");
          second.words = bw;
          second.text = bw.map((w) => w.w).join(" ");
          second.src = { ...c.src, s: at };
          c.src = { ...c.src, e: at };
          splitExtras(structuredClone(c), [c, second]);
        }
        g.scene.clips.splice(g.idx + 1, 0, second);
        for (const l of p.layers || []) if (l.to === c.id) l.to = second.id;
      }
      g.scene.clips.splice(g.idx + 1, 0, ...made);
    });
    setSelWord(null);
    setSelWordSet(null);
    setSelected(made.map((x) => x.id));
    const re = [...made.filter((x) => x.type === "voice").map((x) => x.id), ...(tail && target?.clip.type === "voice" && !findClip(pref.current, target.clip.id)?.clip.voice ? [target.clip.id, tail] : [])];
    if (re.length) revoice(re);
    say(made.length > 1 ? `구간 ${made.length}개를 붙여넣었어요` : "붙여넣었어요");
  };

  // 다른 곳을 누르면 고른 단어를 푼다 — 단어·단추 막대·오른쪽 설정 칸(목소리 바꾸기 등)·창은 빼고
  useEffect(() => {
    if (!selWord) return;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("[data-keepword], aside, [data-gsv-modal]")) return;
      setSelWord(null);
      setSelWordSet(null);
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [selWord]);
  // 재생을 시작하면(스페이스바·▶) 고른 단어를 푼다 — 단추 막대가 재생 화면을 가리지 않게
  useEffect(() => {
    if (!playing) return;
    if (keepWordOnPlay.current) {
      keepWordOnPlay.current = false;
      return;
    }
    setSelWord(null);
    setSelWordSet(null);
  }, [playing]);

  /* ── 키보드 ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return; // 화면 위 글 고치기 칸 등에서 이미 처리한 키 (Esc 로 고치기만 취소)
      const tg = e.target as HTMLElement;
      // 글을 치는 칸에서만 무시 — 체크칸·막대·단추에 초점이 있어도 Del·스페이스바는 된다 (클립 체크 후 Del 이 안 먹던 문제)
      const typing = tg && (tg.tagName === "TEXTAREA" || tg.tagName === "SELECT" || tg.isContentEditable || (tg.tagName === "INPUT" && !/^(checkbox|radio|range|button|submit|color)$/i.test((tg as HTMLInputElement).type)));
      if (typing) return;
      // 체크칸·단추에서 스페이스바는 그 칸을 누르는 대신 재생·멈춤으로
      if (e.code === "Space" && tg && (tg.tagName === "INPUT" || tg.tagName === "BUTTON")) tg.blur();
      const ctrl = e.ctrlKey || e.metaKey;
      // 한글 입력 상태면 e.key 가 "ㅋ"(z)·"ㅛ"(y)로 와서 Ctrl+Z 가 안 먹었다 — 자판 자리(e.code)로 읽는다 (2026-12-18)
      const lk = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
      if (e.key === "Escape" && big) {
        setBig(false);
        return;
      }
      // 타임라인 편집 단축키 (프리미어·캡컷처럼) — 고른 것 기준
      if (mode === "timeline" && !e.code.startsWith("Space")) {
        const key = lk;
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removePicked(); return; }
        if (!ctrl && !e.altKey && ["v", "a", "c", "h", "t"].includes(key)) { e.preventDefault(); setTool(key as TlTool); return; } // 도구 (프리미어와 같은 글쇠)
        const cam = !ctrl && !e.altKey && !e.shiftKey ? /^(?:Digit|Numpad)([1-9])$/.exec(e.code) : null; // 1·2·3 = A·B·C 화면
        if (cam && cams[Number(cam[1]) - 1]) { e.preventDefault(); camPick(Number(cam[1]) - 1); return; }
        if (!ctrl && key === "q") { e.preventDefault(); trimPicked("l"); return; }
        if (!ctrl && key === "w") { e.preventDefault(); trimPicked("r"); return; }
        if (ctrl && key === "b") { e.preventDefault(); splitPicked(); return; }
        if (ctrl && key === "a") { e.preventDefault(); setPicks([...flat.items.map((x) => ({ kind: "clip" as const, id: x.clip.id })), ...(project.layers || []).map((l) => ({ kind: "layer" as const, id: l.id }))]); return; }
        const lays = picks.filter((x) => x.kind === "layer");
        if (ctrl && (key === "c" || key === "x") && lays.length) {
          e.preventDefault();
          const its = flatten(pref.current).items;
          const list = lays.map((x) => (pref.current.layers || []).find((l) => l.id === x.id)).filter(Boolean) as Layer[];
          const rgs = list.map((l) => layerRange(pref.current, l, its)).filter(Boolean) as { s: number; e: number }[];
          const s0 = Math.min(...rgs.map((r) => r.s));
          layerClip.current = list.map((l, i) => ({ l: structuredClone(l), ds: rgs[i] ? rgs[i].s - s0 : 0, len: rgs[i] ? rgs[i].e - rgs[i].s : 1 }));
          if (key === "x") removePicked();
          else say(`${list.length}개를 복사했어요 (Ctrl+V 로 재생 막대 자리에 붙여넣기)`);
          return;
        }
        if (ctrl && key === "v" && layerClip.current.length) {
          e.preventDefault();
          const its = flatten(pref.current).items;
          if (!its.length) return;
          const tot = its[its.length - 1].start + its[its.length - 1].dur;
          const ids: string[] = [];
          change((p) => {
            const want: Record<string, number> = {};
            for (const q of layerClip.current) {
              const s1 = Math.min(tot - 0.1, time + q.ds), e1 = Math.min(tot, s1 + q.len);
              const sp = spanOfTimes(its, s1, e1);
              const l = { ...structuredClone(q.l), id: uid(), from: sp.from, to: sp.to } as Layer;
              delete l.ts; delete l.te; delete l.w0; delete l.w1;
              if (sp.ts !== undefined) l.ts = sp.ts;
              if (sp.te !== undefined) l.te = sp.te;
              p.layers = [...(p.layers || []), l];
              if (typeof q.l.track === "number") want[l.id] = q.l.track;
              ids.push(l.id);
            }
            settleTracks(p, want);
          });
          setPicks(ids.map((id) => ({ kind: "layer", id })));
          say("붙여넣었어요");
          return;
        }
      }
      if (ctrl && (e.code === "BracketRight" || e.code === "BracketLeft")) {
        // 포토샵 단축키 — 겹치는 순서 (2026-12-24 사장님)
        const keys = selGroup.length >= 2 ? selGroup : selLayer ? [selLayer] : visualOpen && panel === "visual" ? [`__vis:${visualOpen}`] : [];
        e.preventDefault();
        if (!keys.length) { say("순서를 바꿀 사진·그래픽·글자를 먼저 골라 주세요"); return; }
        stackMove(keys, e.code === "BracketRight" ? (e.shiftKey ? "top" : "up") : (e.shiftKey ? "bottom" : "down"));
      } else if (e.code === "Space") {
        e.preventDefault();
        player.current?.toggle();
      } else if (ctrl && lk === "a" && mode === "text") {
        // Ctrl+A — 모든 클립 고르기 (2026-12-24 사장님)
        e.preventDefault();
        setSelWord(null);
        setSelected(flat.items.map((x) => x.clip.id));
        say(`클립 ${flat.items.length}개를 모두 골랐어요`);
      } else if (ctrl && lk === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (ctrl && (lk === "y" || (lk === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && panel === "layer" && selLayer) {
        // 고른 요소(스티커·화면 글자·사진·효과음·음악)가 먼저 — 클립 체크가 남아 있어도 클립을 지우지 않게 (2026-10-19 사장님). Ctrl+Z 로 되돌리기
        e.preventDefault();
        removeLayers(selGroup.length >= 2 && selGroup.includes(selLayer) ? selGroup : [selLayer]);
      } else if ((e.key === "Delete" || e.key === "Backspace") && visualOpen && panel === "visual" && !selWord) {
        // 클립 목록에서 메인 화면 줄을 고른 채 — 클립이 통째로 지워지지 않게 (2026-12-24)
        e.preventDefault();
        say("메인 화면은 지울 수 없어요 — 바꾸려면 클립 카드의 화면 썸네일을 눌러 [교체], 클립을 지우려면 클립 카드를 고르고 Delete");
      } else if (e.key === "Delete" || (e.key === "Backspace" && !selWord && selected.length)) {
        // Delete · Backspace — 고른 단어, 아니면 고른 클립 전부 (여러 개 고르면 다)
        e.preventDefault();
        if (selWord) deleteWords();
        else if (selected.length) actions.removeClip(selected);
      } else if (ctrl && (e.key.toLowerCase() === "c" || e.key.toLowerCase() === "x") && selWord) {
        // 단어를 골랐으면 — 고른 단어만 복사 (Ctrl+X 는 복사하고 지우기)
        e.preventDefault();
        if (copyWords() && e.key.toLowerCase() === "x") deleteWords();
      } else if (ctrl && e.key.toLowerCase() === "v" && lastCopy.current === "words" && wordClip.current) {
        e.preventDefault();
        pasteWords();
      } else if (ctrl && (e.key.toLowerCase() === "c" || e.key.toLowerCase() === "x") && selected.length) {
        // Ctrl+C 복사 · Ctrl+X 잘라내기 — 고른 클립 (리본 [복사하기][잘라내기]와 같다)
        e.preventDefault();
        clipboard.current = selected.map((id) => structuredClone(findClip(pref.current, id)!.clip)).filter(Boolean);
        lastCopy.current = "clips";
        if (e.key.toLowerCase() === "x") actions.removeClip(selected);
        else say(`클립 ${selected.length}개를 복사했어요 (Ctrl+V 로 붙여넣기)`);
      } else if (ctrl && e.key.toLowerCase() === "v" && clipboard.current.length) {
        // Ctrl+V 붙여넣기 — 고른 클립 뒤에 (없으면 맨 끝)
        e.preventDefault();
        insertAfter(clipboard.current.map((c) => ({ ...structuredClone(c), id: uid() })), lastSelected());
        say(clipboard.current.length > 1 ? `클립 ${clipboard.current.length}개를 붙여넣었어요` : "붙여넣었어요");
      } else if (ctrl && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveNow(); // .gss 파일로 바로 묶기
      } else if (ctrl && e.key.toLowerCase() === "b") {
        // 캡컷처럼 — 재생 막대 자리에서 나누기
        e.preventDefault();
        splitPicked();
      } else if (!ctrl && mode === "timeline" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        // 타임라인 — ←→ 한 칸(1/30초)씩, Shift 와 함께 1초씩
        e.preventDefault();
        const d = (e.shiftKey ? 1 : 1 / 30) * (e.key === "ArrowLeft" ? -1 : 1);
        player.current?.pause();
        player.current?.seek(Math.max(0, (player.current?.time() ?? time) + d));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ── 리본 ── */
  const sel1 = selected.length === 1 ? findClip(project, selected[0]) : null;
  // 고른 클립이 들어 있는 씬들 (씬 합치기)
  const selScenes = project.scenes.map((sc, i) => (sc.clips.some((c) => selected.includes(c.id)) ? i : -1)).filter((i) => i >= 0);
  const mergeScenes = () => {
    if (selScenes.length < 2) return say("합칠 씬들의 체크박스를 먼저 고르세요");
    // 붙어 있는 씬끼리만 (사이에 클립이 있는 씬이 끼면 순서가 바뀌어서 막는다)
    const a = selScenes[0], b = selScenes[selScenes.length - 1];
    const gap = project.scenes.slice(a, b + 1).some((sc, k) => !selScenes.includes(a + k) && sc.clips.length > 0);
    if (gap) return say("붙어 있는 씬끼리만 합칠 수 있어요 (사이에 다른 씬이 있어요)");
    change((p) => {
      const into = p.scenes[a];
      for (let i = a + 1; i <= b; i++) into.clips.push(...p.scenes[i].clips);
      p.scenes.splice(a + 1, b - a);
    });
    say(`씬 ${b - a + 1}개를 하나로 합쳤어요 (Ctrl+Z 로 되돌리기)`);
  };
  // 자동 자막 대상 — 녹화·촬영 영상 클립 중 글이 없는 것 / 고른 것
  const srcItems = flat.items.filter((x) => x.clip.type === "source" && x.clip.src);
  const noTextIds = srcItems.filter((x) => !clipText(x.clip)).map((x) => x.clip.id);
  // 사진·화면만 있고 글이 없는 클립 — 소리 없이 넘어간다 (사진·영상으로 편집하기로 시작하면 처음엔 전부 이렇다)
  const silentShots = flat.items.filter((x) => x.clip.type === "voice" && x.clip.visual && !clipText(x.clip).trim());
  const selSrcIds = srcItems.filter((x) => selected.includes(x.clip.id)).map((x) => x.clip.id);
  const hasCuts = flat.items.some((x) => x.clip.cuts?.length);
  const secOf = (ids: string[]) => srcItems.filter((x) => ids.includes(x.clip.id)).reduce((a, x) => a + (x.clip.src!.e - x.clip.src!.s), 0);
  const ribbon: Record<string, RibbonBtn[]> = {
    파일: [
      { icon: "plus", label: "새로 만들기", onClick: goNew },
      { icon: "open", label: "프로젝트 열기", onClick: goOpen },
      "|",
      { icon: "ratio", label: "화면 비율", onClick: () => setPanel("ratio") }, // [영상 추가하기]는 뺐다 — 사진·영상은 [삽입]·오른쪽 위 사진·영상 단추로 (2026-10-19 사장님)
      "|",
      { icon: "save", label: "프로젝트 저장하기", onClick: () => void saveNow(), title: "Ctrl+S · 프로젝트 파일(.gss) 하나로 저장해요" },
      { icon: "copy", label: "다른 이름으로 저장", onClick: () => { setSaveAsName(`${pref.current.name}_사본`); setSaveAsDir((pref.current.file || pref.current.dir).replace(/[\\/][^\\/]+[\\/]?$/, "")); setDialog("saveAs"); } },
      // 웹에서는 폴더 열기·자동 저장본·패키지 단추를 뺀다 (2026-11-08 사장님)
      ...((b as { web?: boolean }).web ? [] : [
        { icon: "folder", label: project.file ? "파일 위치 열기" : "프로젝트 폴더 열기", onClick: openWhere },
        { icon: "undo", label: "자동 저장본 보기", onClick: openBackups, disabled: !project.file || !b.project.backups, title: "5분마다 따로 저장해 둔 사본 — 골라서 열 수 있어요" },
        { icon: "layers", label: "프로젝트 패키지 만들기", onClick: openPackage, title: "원본 영상·사진·음악을 한 폴더에 모아요 — 그 폴더만 옮기면 다른 PC에서도 열려요" },
      ] as RibbonBtn[]),
      "|",
      { icon: "export", label: "영상으로 내보내기", onClick: () => setDialog("export") },
      { icon: "file", label: "다른 형식으로 내보내기", onClick: () => setDialog("formats") },
    ],
    홈: [
      { icon: "save", label: "저장", onClick: () => void saveNow(), title: "Ctrl+S · 프로젝트 파일(.gss)에 저장해요" },
      "|",
      { icon: "plus", label: "새로 만들기", onClick: goNew },
      { icon: "open", label: "프로젝트 열기", onClick: goOpen },
      "|",
      { icon: playing ? "pause" : "play", label: playing ? "멈춤" : "재생", onClick: () => player.current?.toggle() },
      "|",
      { icon: "undo", label: "되돌리기", onClick: undo, disabled: !hist.current.past.length },
      { icon: "redo", label: "다시실행", onClick: redo, disabled: !hist.current.future.length },
      "|",
      { icon: "cut", label: "잘라내기", disabled: !selected.length, onClick: () => { clipboard.current = selected.map((id) => structuredClone(findClip(pref.current, id)!.clip)); actions.removeClip(selected); } },
      { icon: "copy", label: "복사하기", disabled: !selected.length, onClick: () => { clipboard.current = selected.map((id) => structuredClone(findClip(pref.current, id)!.clip)); say(`클립 ${selected.length}개를 복사했어요`); } },
      { icon: "paste", label: "붙여넣기", disabled: !clipboard.current.length, onClick: () => { insertAfter(clipboard.current.map((c) => ({ ...structuredClone(c), id: uid() })), lastSelected()); say("붙여넣었어요"); } },
      "|",
      { icon: "merge", label: "클립 합치기", onClick: () => mergeClips(selected), disabled: selected.length < 2, title: "왼쪽 네모 칸으로 두 개 이상 고르세요" },
      { icon: "split", label: "클립 나누기", onClick: () => (selWord ? actions.splitAt(selWord.clip, selWord.i) : say("나눌 자리의 단어를 먼저 누르세요")) },
      // [홈]의 무음 줄이기·무음 원래대로·메인텍스트 칸은 뺐다 — 무음은 [편집] 탭, 메인텍스트는 [서식] 탭에 있다 (2026-10-19 사장님)
    ],
    편집: [
      { icon: "undo", label: "되돌리기", onClick: undo, disabled: !hist.current.past.length },
      { icon: "redo", label: "다시실행", onClick: redo, disabled: !hist.current.future.length },
      "|",
      { icon: "check", label: "모든 클립 고르기", onClick: () => setSelected(flat.items.map((x) => x.clip.id)) },
      { icon: "close", label: "고르기 풀기", onClick: () => { setSelected([]); setSelWord(null); } },
      "|",
      { icon: "speed", label: "길이", disabled: !lastSelected(), onClick: () => lastSelected() && actions.openTiming(lastSelected()), title: "고른 클립의 길이 (클립 시간을 눌러도 열려요)" },
      "|",
      { icon: "trash", label: selWord ? "단어 지우기/되살리기" : "단어 지우기", onClick: () => (selWord ? actions.toggleWord(selWord.clip, selWord.i) : say("지울 단어를 먼저 누르세요")) },
      { icon: "trash", label: "클립 지우기", onClick: () => actions.removeClip(selected), disabled: !selected.length },
      "|",
      { icon: "merge", label: "클립 합치기", onClick: () => mergeClips(selected), disabled: selected.length < 2 },
      { icon: "split", label: "클립 나누기", onClick: () => (selWord ? actions.splitAt(selWord.clip, selWord.i) : say("나눌 자리의 단어를 먼저 누르세요")) },
      { icon: "scene", label: "씬 나누기", onClick: () => sel1 && actions.sceneBreak(sel1.clip.id), disabled: !sel1 },
      { icon: "merge", label: "씬 합치기", onClick: mergeScenes, disabled: selScenes.length < 2, title: "고른 클립이 들어 있는 씬들을 하나로 (씬 체크박스로 고르기 · 붙어 있는 씬끼리만)" },
      "|",
      { icon: "silence", label: "무음 줄이기", onClick: openSilence, title: "말 사이 쉬는 곳을 줄여요 (클립은 그대로, 길이만 짧아져요)" },
      { icon: "undo", label: "무음 원래대로", onClick: restoreAllCuts, disabled: !hasCuts, title: "줄인 무음을 모든 클립에서 원래대로 돌려요" },
      "|",
      { icon: "merge", label: "화면전환 모두 넣기", onClick: () => allTrans({ ...TRANS_DEFAULT }), disabled: flat.items.length < 2, title: "모든 클립 사이에 디졸브 0.6초 (클립 사이 칩을 누르면 바꿀 수 있어요)" },
      { icon: "close", label: "화면전환 모두 빼기", onClick: () => allTrans(null), disabled: !flat.items.slice(1).some((x) => x.clip.trans) },
      "|",
      { icon: "search", label: "찾아서 편집하기", onClick: () => setDialog("find") },
    ],
    자막: [
      { icon: "mic", label: "자동 자막 만들기", onClick: () => { setAutoScope(noTextIds.length ? "empty" : selSrcIds.length ? "selected" : "all"); setDialog("autoSub"); }, title: "녹화·촬영 영상의 말소리를 글로 바꿔 자막을 만들어요 (지금 클립은 그대로)" },
      { icon: "speed", label: "자막 시각 맞추기", onClick: realignSubs, disabled: !srcItems.some((x) => x.clip.words?.length), title: "글은 그대로 두고 단어 시각만 실제 말소리에 다시 맞춰요 (PC에서, 무료)" },
      "|",
      { icon: "sub", label: project.settings.subtitle.on ? "자막 숨기기" : "자막 보이기", onClick: () => change((p) => { p.settings.subtitle.on = !p.settings.subtitle.on; }) },
      { icon: "font", label: "메인텍스트 서식", onClick: () => { setSubClip(""); setPanel("subtitle"); } },
      "|",
      { icon: "copy", label: "전체 자막 복사하기", onClick: () => { navigator.clipboard.writeText(flat.items.map((x) => (typeof x.clip.subText === "string" ? x.clip.subText : clipText(x.clip))).filter(Boolean).join("\n")); say("전체 자막을 복사했어요"); } },
      // 저장할 폴더·이름을 먼저 고른다 (취소하면 안 만든다, 2026-10-19 사장님)
      { icon: "file", label: "자막 파일 내보내기", onClick: async () => {
        const f = b.exportPick ? await b.exportPick(pref.current, "srt") : undefined;
        if (f === null) return;
        await b.project.exportText(pref.current, "srt", f);
        say("자막 파일(.srt)을 저장했어요");
      } },
      "|",
      { icon: "undo", label: "고친 자막 모두 되돌리기", disabled: !flat.items.some((x) => x.clip.type !== "silence" && typeof x.clip.subText === "string"), title: "자막만 따로 고친 클립을 모두 말한 그대로 되돌려요",
        onClick: () => { change((p) => { for (const sc of p.scenes) for (const c of sc.clips) if (c.type !== "silence") delete c.subText; }); say("모든 자막을 말한 그대로 되돌렸어요"); } },
      { icon: "pen", label: "자막만 고치기", onClick: () => say("클립 아래 파란 자막 글자를 누르면 자막만 고칠 수 있어요 (목소리는 그대로)") },
      { icon: "font", label: "텍스트 넣기", onClick: addTextLayer },
      "|",
      { icon: "sub", label: "고른 클립 자막 끄기/켜기", disabled: !selected.length, onClick: () => change((p) => { for (const id of selected) { const c = findClip(p, id)?.clip; if (c) c.sub = c.sub === false; } }) },
    ],
    // 서식 — 브루처럼 메인텍스트 서식만 한 줄에 (2026-10-19 사장님)
    서식: [
      { node: <SubFormatBar key="subfmt" sub={project.settings.subtitle} ratio={project.ratio} pxPer100={Math.round(Math.min(...RATIO_SIZE[project.ratio]) * 0.062)}
        onPatch={(patch, first = true) => applySub(patch, first, true)} onMore={() => setPanel("subtitle")} onAnim={() => setPanel("subanim")} onPresets={() => setPanel("subtitle")} /> },
    ],
    삽입: [
      { icon: "plus", label: "새 클립 넣기", onClick: () => setDialog("addText"), title: "AI 목소리 글 · 빈 클립 · 사진 · 영상 · 텍스트" },
      "|",
      { icon: "font", label: "텍스트", onClick: addTextLayer, title: "고른 클립(없으면 지금 클립)에 글자를 올려요" },
      { icon: "image", label: "사진·영상 올리기", onClick: () => { setOverlayTarget(""); openLib("mine", true); }, title: "고른 클립(없으면 지금 클립) 화면 위에 사진이나 영상을 올려요" },
      { icon: "star", label: "그래픽", onClick: () => { setStickerTarget(""); setPanel(panel === "sticker" ? "" : "sticker"); }, title: "가격대비 짱! · 역 1분! · 초품아! — 부동산 그래픽 (반짝이·움직임·효과음 자동)" },
      ...(b.project.motionScene ? [{ icon: "ai", label: "모션 자동 입히기", onClick: () => setAutoMotion(true), title: "장면마다 성우 문장을 읽어 어울리는 모션(가격·정보 카드·위치 핀·장점 체크·키네틱)을 한 번에 입혀요" }] : []),
      ...(b.project.motionRender ? [{ icon: "ai", label: "끝 화면 (모션)", onClick: () => openMotion("outro"), title: "맨 끝에 사무소·대표·등록번호·전화·QR 이 나오는 끝 화면을 넣어요" }] : []),
      ...(b.project.motionRender ? [{ icon: "ai", label: "인트로 (모션)", onClick: () => openMotion("intro"), title: "이 영상 공실의 동네·종류·가격·면적이 튀어나오는 3초 인트로를 맨 앞에 넣어요" }] : []),
      { icon: "music", label: "배경 음악", onClick: () => openMusic(""), title: "고른 클립(없으면 영상 전체)에 음악을 깔아요" },
      "|",
      { icon: "image", label: "내 이미지·비디오", onClick: () => { openLib("mine"); } },
      { icon: "image", label: "공실 사진", onClick: () => { openLib("vacancy"); } },
      { icon: "search", label: "무료 이미지·비디오", onClick: () => { openLib("free"); } },
      { icon: "video", label: "영상 이어 깔기", title: "고른 클립 구간에 영상 여러 개를 시간 순서로 꽉 채워 깔아요 — 영상이 끝나는 순간 다음 영상 (컷편집처럼)", onClick: () => { const sr = selRange(); const its = flatten(pref.current).items; if (!its.length) return; setRollEdit(newRoll(sr?.from || its[0].clip.id, sr?.to || its[its.length - 1].clip.id)); } },
      { icon: "ai", label: "AI 이미지·영상 제작", title: "클립마다 이미지 스타일·캐릭터로 프롬프트·이미지·동영상을 만들어요 (Flow TXT · 한 번에 올리기)", onClick: () => { setPanel("aimake"); } },
    ],
    "AI 목소리": [
      { icon: "voice", label: "AI 목소리", title: "AI 목소리 고르기·바꾸기 (성우 · 빠르기 · 볼륨)", onClick: () => { setVoiceMe(false); setPanel("voice"); } },
      // 내 목소리·다시 만들기는 앱 전용 — 웹에서는 뺀다 (2026-11-08 사장님)
      ...((b as { web?: boolean }).web ? [] : [
        { icon: "mic", label: "AI 내 목소리 만들기", title: "내 목소리를 녹음해 두면 대본을 내 목소리로 읽어요 (이 PC에서, 무료)", onClick: () => { setVoiceMe(true); setPanel("voice"); } },
        { icon: "redo", label: "목소리 다시 만들기", disabled: !selected.length, title: "고른 클립 목소리를 새로 만들어요 (전에 만든 것을 다시 쓰지 않아요)", onClick: () => revoice(selected, true) },
      ] as RibbonBtn[]),
    ], // [새 클립 넣기]는 뺐다 — [삽입] 탭에 있다 (2026-10-19 사장님)
    효과: [
      { icon: "merge", label: "화면전환 모두 넣기", onClick: () => allTrans({ ...TRANS_DEFAULT }), disabled: flat.items.length < 2, title: "모든 클립 사이에 디졸브 0.6초 (클립 사이 칩을 누르면 바꿀 수 있어요)" },
      { icon: "close", label: "화면전환 모두 빼기", onClick: () => allTrans(null), disabled: !flat.items.slice(1).some((x) => x.clip.trans) },
      "|",
      { icon: "fill", label: "꽉 채우기", onClick: () => change((p) => { if (selected.length) for (const id of selected) { const c = findClip(p, id)?.clip; if (c) c.fill = "cover"; } else p.settings.fill = "cover"; }) },
      { icon: "fill", label: "맞추기", onClick: () => change((p) => { if (selected.length) for (const id of selected) { const c = findClip(p, id)?.clip; if (c) c.fill = "contain"; } else p.settings.fill = "contain"; }) },
      { icon: "fill", label: "흐린 배경", onClick: () => change((p) => { if (selected.length) for (const id of selected) { const c = findClip(p, id)?.clip; if (c) c.fill = "blur"; } else p.settings.fill = "blur"; }) },
      "|",
      { icon: "mute", label: "소리 끄기/켜기", disabled: !selected.length, onClick: () => change((p) => { for (const id of selected) { const c = findClip(p, id)?.clip; if (c) c.muted = !c.muted; } }) },
      { icon: "volume", label: "원본 소리 크게", onClick: () => change((p) => { p.settings.sourceVolume = Math.min(3, (p.settings.sourceVolume || 1) + 0.25); }) },
      { icon: "volume", label: "원본 소리 작게", onClick: () => change((p) => { p.settings.sourceVolume = Math.max(0, (p.settings.sourceVolume || 1) - 0.25); }) },
      "|",
      { icon: "speed", label: "글 클립 빠르기", onClick: () => setPanel("voice") },
    ],
    도움말: [
      { icon: "help", label: "쉬운 사용법", onClick: () => setDialog("help") },
      { icon: "key", label: "단축키", onClick: () => setDialog("help") },
      { icon: "range", label: "번호표", onClick: () => setDialog("codes") },
      { icon: "folder", label: project.file ? "파일 위치 열기" : "저장 폴더 열기", onClick: openWhere },
    ],
  };

  /* ── 오른쪽 속성 칸의 키프레임·돌리기·진하기·필터 (2026-10-20) ── */
  /** 클립 화면 — 돌리기·진하기 / 키프레임 / 필터·색 보정 */
  const visualExtra = (c: Clip, it?: { start: number; dur: number }) => {
    if (mode === "timeline") return null; // 타임라인 편집은 속성 칸 [기본]·[필터] 탭에서
    const aid = c.visual?.asset || (c.type !== "voice" ? c.src?.asset : "");
    const a = aid ? project.assets[aid] : null;
    if (!a || !it) return null;
    const tau = time >= it.start - 0.001 && time <= it.start + it.dur + 0.001 ? Math.max(0, Math.min(it.dur, time - it.start)) : null;
    const norm = (r: number) => (((r % 360) + 540) % 360) - 180;
    // 크기·위치 — 미리보기에서 끄는 것과 같은 값(box), 적용 범위대로 (2026-12-23 사장님)
    const box0 = c.box || player.current?.visualBox?.(c.id) || { x: 0.5, y: 0.5, w: 1 };
    const xfIds = (p: Project) => {
      const items = flatten(p).items.filter((x) => x.clip.visual || (x.clip.type !== "voice" && x.clip.src));
      if (xfScope === "all") return items.map((x) => x.clip.id);
      if (xfScope === "sel" && selected.length > 1) return items.map((x) => x.clip.id).filter((id) => selected.includes(id) || id === c.id);
      return [c.id];
    };
    const setBox = (patch: Partial<{ x: number; y: number; w: number }>, first = true) => change((p) => {
      const nb = { ...box0, ...patch };
      for (const id of xfIds(p)) { const x = findClip(p, id)?.clip; if (x) x.box = { ...nb }; }
    }, first);
    // 모양 (2026-12-23) — 같은 적용 범위. 직접 크기가 없던 클립은 지금 보이는 크기로 먼저 잡는다 (모양은 그 네모 안에)
    const setShape = (patch: ShapeLook) => change((p) => {
      for (const id of xfIds(p)) {
        const x = findClip(p, id)?.clip;
        if (!x) continue;
        if (!x.box) x.box = { ...box0 };
        Object.assign(x, patch);
        for (const k of ["shape", "shapeLine", "shapeColor", "shapeShadow"] as const) if (x[k] === undefined) delete x[k];
      }
    });
    const resetBox = () => { change((p) => { for (const id of xfIds(p)) { const x = findClip(p, id)?.clip; if (x) delete x.box; } }); say("채우기대로 돌렸어요"); };
    const scopeChip = (k: "one" | "sel" | "all", l: string, dis = false) => (
      <button key={k} type="button" disabled={dis} onClick={() => { if (k === "one") setSelected([c.id]); else if (k === "all") setSelected(flat.items.map((x) => x.clip.id)); }}
        style={{ flex: 1, height: 30, borderRadius: 7, border: 0, background: xfScope === k ? "#3a3a40" : "transparent", color: dis ? C.dim : xfScope === k ? C.text : C.sub, fontSize: 13, fontWeight: xfScope === k ? 800 : 600, fontFamily: FONT, cursor: dis ? "default" : "pointer" }}>{l}</button>
    );
    // 2026-12-23 사장님: 화면 속성은 기능별 탭 [기본][모양][보정][소리] — 적용 범위는 탭 위에 한 번만
    const kfNote = <div style={{ padding: "14px 16px", fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>키프레임을 쓴 화면이에요. 크기·위치·돌리기는 타임라인 편집의 키프레임에서 바꿔요.</div>;
    const speedEl = c.type !== "voice" && c.src && project.assets[c.src.asset]?.kind === "video" ? (
      <KfBar title="속도" value={Math.round(srcSpeed(c) * 100)} min={25} max={400} step={5} show={`${+srcSpeed(c).toFixed(2)}배`}
        onChange={(v) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.speed = Math.abs(v / 100 - 1) < 0.001 ? undefined : v / 100; })}
        onReset={() => change((p) => { const x = findClip(p, c.id)?.clip; if (x) delete x.speed; })} />
    ) : null;
    return {
      scope: (
        <div style={{ display: "flex", gap: 2, padding: 3, borderRadius: 9, background: "#1c1c20", border: "1px solid #2a2a2f" }}>
          {scopeChip("one", "이 클립")}
          {scopeChip("sel", selected.length > 1 ? `선택 클립 ${selected.length}` : "선택 클립", selected.length < 2)}
          {scopeChip("all", "모든 클립")}
        </div>
      ),
      basic: c.kf?.length ? kfNote : (
        <div style={{ padding: "12px 16px 14px", borderBottom: `1px solid ${C.line}`, display: "flex", flexDirection: "column", gap: 4 }}>
          <KfBar title="크기" value={Math.round(box0.w * 100)} min={10} max={300} step={1} show={`${Math.round(box0.w * 100)}%`}
            onChange={(v, first) => setBox({ w: v / 100 }, first)} onReset={resetBox} />
          <KfBar title="가로 위치" value={Math.round(box0.x * 100)} min={-100} max={200} step={1} show={`${Math.round(box0.x * 100)}`}
            onChange={(v, first) => setBox({ x: v / 100 }, first)} onReset={() => setBox({ x: 0.5 })} />
          <KfBar title="세로 위치" value={Math.round(box0.y * 100)} min={-100} max={200} step={1} show={`${Math.round(box0.y * 100)}`}
            onChange={(v, first) => setBox({ y: v / 100 }, first)} onReset={() => setBox({ y: 0.5 })} />
          <KfBar title="돌리기" value={Math.round(Number(c.rot) || 0)} min={-180} max={180} step={1} show={`${Math.round(Number(c.rot) || 0)}°`}
            onChange={(v, first) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.rot = v ? v : undefined; }, first)}
            onReset={() => change((p) => { const x = findClip(p, c.id)?.clip; if (x) delete x.rot; })} />
          <KfBar title="진하기" value={Math.round((c.opacity ?? 1) * 100)} min={0} max={100} step={1} show={`${Math.round((c.opacity ?? 1) * 100)}%`}
            onChange={(v, first) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.opacity = v >= 100 ? undefined : v / 100; }, first)}
            onReset={() => change((p) => { const x = findClip(p, c.id)?.clip; if (x) delete x.opacity; })} />
          {/* 작은 단추 한 줄 — 가운데로 · 원래대로 · 왼쪽·오른쪽 90° */}
          <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
            {([["가운데로", () => setBox({ x: 0.5, y: 0.5 })], ["원래대로", resetBox], ["↺ 90°", () => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.rot = norm((Number(x.rot) || 0) - 90) || undefined; })], ["↻ 90°", () => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.rot = norm((Number(x.rot) || 0) + 90) || undefined; })]] as [string, () => void][]).map(([t, f]) => (
              <button key={t} type="button" onClick={f} title={t === "원래대로" ? "크기·자리를 채우기대로" : t.includes("↺") ? "왼쪽으로 90도" : t.includes("↻") ? "오른쪽으로 90도" : "화면 가운데로"}
                style={{ flex: 1, height: 30, borderRadius: 7, border: "1px solid #2e2e33", background: "transparent", color: C.text, fontSize: 12.5, fontWeight: 600, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
            ))}
          </div>
          {speedEl}
        </div>
      ),
      shape: c.kf?.length ? kfNote : (
        <div style={{ padding: "14px 16px", borderBottom: `1px solid ${C.line}` }}>
          <ShapePicker value={c} onChange={setShape} C={C as unknown as Record<string, string>} FONT={FONT} />
        </div>
      ),
      adjust: (
        <AdjustBox adj={c.adj} thumb={a.thumb || (a.kind === "image" ? a.url : "")}
          onChange={(adj, first) => change((p) => { const x = findClip(p, c.id)?.clip; if (!x) return; if (adj) x.adj = adj; else delete x.adj; }, first)}
          onAll={() => {
            let n = 0;
            change((p) => {
              for (const sc of p.scenes) for (const x of sc.clips) {
                const vid = x.visual?.asset || (x.type !== "voice" ? x.src?.asset : "");
                if (!vid || !p.assets[vid]) continue;
                if (c.adj) x.adj = structuredClone(c.adj); else delete x.adj;
                n++;
              }
            });
            say(`필터·색 보정을 클립 ${n}개에 똑같이 넣었어요`);
          }} />
      ),
    };
  };

  /* ── 레이아웃 ── */
  const [W, H] = project.ratio === "9:16" ? [9, 16] : project.ratio === "4:5" ? [4, 5] : project.ratio === "1:1" ? [1, 1] : project.ratio === "4:3" ? [4, 3] : [16, 9];
  // 오른쪽 칸 — 다른 속성 창이 없으면 사진·영상 고르기(자료 칸)가 기본으로 떠 있다
  const side = panel || (libOpen ? "library" : "");
  const sideW0 = side ? 380 : 0;
  const leftMax = Math.max(300, win.w - sideW0 - 72 - 520); // 클립 목록은 520 은 남긴다
  const leftNow = Math.max(300, Math.min(leftMax, leftW));
  const previewW = Math.round(Math.min(leftNow - 32, ((win.h - 330) * W) / H));
  /** 경계선 끌기 — 두 번 누르면 처음 너비로 */
  const dragSplit = (e: React.PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX;
    const w0 = leftNow;
    let last = w0;
    const move = (ev: PointerEvent) => {
      last = Math.max(300, Math.min(leftMax, w0 + ev.clientX - x0));
      setLeftW(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      document.body.style.cursor = "";
      try {
        localStorage.setItem("studioVideo.leftW", String(Math.round(last)));
      } catch {}
    };
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  // 크게 보기 — 미리보기만 화면 가운데에 크게 (클립 목록 위에 겹쳐서)
  // 오른쪽 설정 칸(속성값)은 가리지 않고 그 왼쪽 자리에 크게
  const sideW = side ? 380 : 0;
  const bigW = Math.round(Math.min(win.w - sideW - 160, ((win.h - 230) * W) / H, 1600));
  // 타임라인 편집 — 위: 미리보기 (가운데), 아래: 타임라인 (캡컷처럼). 경계선을 끌어 위아래 크기
  const centerW = win.w - (railHidden ? 0 : 72) - sideW;
  const tlTopH = Math.max(240, Math.min(win.h - 330, tlTop || Math.round((win.h - 90) * 0.44))); // 위 칸 — 캡컷처럼 플레이어를 조금 작게 (2026-12-24 사장님 "플레이어도 너무 크다")
  const tlPreviewW = Math.max(200, Math.round(Math.min(centerW - 48, ((tlTopH - 112) * W) / H)));
  const dragTl = (e: React.PointerEvent) => {
    e.preventDefault();
    const y0 = e.clientY;
    const h0 = tlTopH;
    let last = h0;
    const move = (ev: PointerEvent) => {
      last = Math.max(240, Math.min(win.h - 330, h0 + ev.clientY - y0));
      setTlTop(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      document.body.style.cursor = "";
      try {
        localStorage.setItem("studioVideo.tlTop2", String(Math.round(last)));
      } catch {}
    };
    document.body.style.cursor = "row-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };

  /** 옆 칸 (자료·설정) — kind 에 따라. 텍스트 편집은 오른쪽 칸(side) 그대로, 타임라인 편집은 왼쪽 자료 칸·오른쪽 속성 칸에서 같은 것을 쓴다 */
  /** 자막 글 — 타임라인에서 막대 하나(한 줄)를 골랐으면 그 막대 글만 (고치면 그 부분만) */
  const subTextOf = (it?: (typeof flat.items)[number] | null) => {
    const sc0 = it ? { id: it.clip.id, n: flat.items.indexOf(it) + 1, text: typeof it.clip.subText === "string" ? it.clip.subText : clipText(it.clip), custom: typeof it.clip.subText === "string" } : null;
    // 타임라인에서 자막 막대 하나(한 줄)를 골랐으면 그 막대 글만 보이고, 고치면 그 부분만 바꾼다 (2026-12-25 사장님 "클릭별로 텍스트만큼")
    return (() => {
    if (!sc0 || !it || !subLineSel || subLineSel.clip !== it.clip.id) return sc0;
    const lns = capLines(project, it.clip, it.dur, RATIO_SIZE[project.ratio][0], RATIO_SIZE[project.ratio][1]);
    const li = subLineSel.i;
    if (lns.length < 2 || !lns[li]) return sc0;
    const wc = (t: string) => t.split(/\s+/).filter(Boolean).length;
    const words = sc0.text.split(/\s+/).filter(Boolean);
    if (lns.reduce((a, l) => a + wc(l.text), 0) !== words.length) return sc0; // 글과 막대가 안 맞으면 클립 글 전체
    const a = lns.slice(0, li).reduce((x, l) => x + wc(l.text), 0), e = a + wc(lns[li].text);
    return { ...sc0, text: words.slice(a, e).join(" "), lineNo: li + 1, merge: (t: string) => [...words.slice(0, a), ...t.split(/\s+/).filter(Boolean), ...words.slice(e)].join(" ") };
    })();
  };
  /** 왼쪽 [스티커]·[글자 카드]에서 누른 것 — 재생 막대 자리에 (pic = 안의 글을 고치는 칸이 없는 그림) */
  const addPic = async (it: PicItem) => {
    const a = await ensureAsset(it.item);
    addLayer({ type: "image", asset: a.id, name: it.name, x: 0.5, y: it.y ?? 0.5, w: it.w, opacity: 1, ...(it.anim ? { anim: it.anim } : {}), sticker: true, ...(it.pic ? { pic: true } : {}), ...(it.spec ? { stk: it.spec } : {}), ...(it.clicks?.length ? { clicks: it.clicks } : {}) }, false);
  };
  const sidePanels = (kind: string) => (
      <>
        {kind === "sticker" && <StickerPanel capcut={mode === "timeline"} project={project} onClose={() => { setStickerTarget(""); setPanel(""); }}
          tplInsert={async (item, o) => {
            // 템플릿 (반응·움직이는·글자) — 스티커 분류 안에서 (2026-10-20 사장님)
            const a = await ensureAsset(item);
            // [그래픽 바꾸기]로 열었으면 — 그 그래픽을 이 템플릿으로 (자리·크기(높이 맞춤)·순서·범위·움직임 그대로, 2026-10-21 사장님)
            const old = stickerTarget ? (pref.current.layers || []).find((x) => x.id === stickerTarget) : undefined;
            if (old) {
              const a0 = old.asset ? pref.current.assets[old.asset] : undefined;
              const r0 = a0?.width && a0?.height ? a0.width / a0.height : 0;
              const r1 = a.width && a.height ? a.width / a.height : 0;
              const w = r0 && r1 ? Math.max(0.05, Math.min(1, (old.w ?? 0.35) * (r1 / r0))) : old.w;
              updateLayer(old.id, { asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), stk: o.spec, sticker: true, w, clicks: o.clicks?.length ? o.clicks : undefined });
              setStickerTarget("");
              openLayer(old.id);
              say("그래픽을 바꿨어요");
              return;
            }
            addLayer({ type: "image", asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), x: 0.5, y: o.y ?? 0.5, w: o.w, opacity: 1, anim: o.anim, sticker: true, stk: o.spec, ...(o.clicks?.length ? { clicks: o.clicks } : {}) }, false);
            setPanel("sticker"); // 이어서 더 넣을 수 있게
          }}
          replacing={Boolean(stickerTarget && (project.layers || []).some((x) => x.id === stickerTarget))}
          onInsert={async (item, o) => {
            const a = await ensureAsset(item);
            const old = stickerTarget ? (pref.current.layers || []).find((x) => x.id === stickerTarget) : undefined;
            if (old) {
              // 모양만 바꾸기 — 자리·크기(높이 맞춤)·순서·범위·움직임 그대로
              const a0 = old.asset ? pref.current.assets[old.asset] : undefined;
              const r0 = a0?.width && a0?.height ? a0.width / a0.height : 0;
              const r1 = a.width && a.height ? a.width / a.height : 0;
              const w = r0 && r1 ? Math.max(0.05, Math.min(1, (old.w ?? 0.35) * (r1 / r0))) : old.w;
              updateLayer(old.id, { asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), stk: o.spec, sticker: true, w });
              setStickerTarget("");
              openLayer(old.id);
              say("그래픽을 바꿨어요");
              return;
            }
            addLayer({ type: "image", asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), x: 0.5, y: 0.32, w: o.w, opacity: 1, anim: o.anim, sticker: true, stk: o.spec }, false);
            setPanel("sticker"); // 이어서 더 넣을 수 있게 스티커 칸 그대로
          }} />}
        {kind === "text" && <TextInsertPanel onAdd={addStyledText} onClose={() => setPanel("")} kindTabs={textHead("새로 넣기")} />}
        {/* 템플릿 127종 (론박 견본을 보고 새로 그림, 2026-10-19 사장님) — 글자 템플릿 / 가리키기·반응·움직이는 */}
        {(kind === "tplText" || kind === "tplSticker") && <TemplatePanel key={kind} project={project} kind={kind === "tplText" ? "text" : "sticker"} onClose={() => setPanel("")}
          onInsert={async (item, o) => {
            const a = await ensureAsset(item);
            const keep = kind;
            addLayer({ type: "image", asset: a.id, name: item.name.replace(/_\d+(\.\w+)?$/, ""), x: 0.5, y: o.y ?? 0.5, w: o.w, opacity: 1, anim: o.anim, sticker: true, stk: o.spec, ...(o.clicks?.length ? { clicks: o.clicks } : {}) }, false);
            setPanel(keep); // 이어서 더 넣을 수 있게
          }} />}
        {kind === "thumb" && <ThumbPanel project={project} onClose={() => setPanel("")} say={say} />}
        {kind === "camTpl" && <CamTplPanel cur={project.camTpl || null} ratio={project.ratio} onClose={() => setPanel("")} onPick={(id, def) => { change((p) => applyCamTpl(p, id, def)); say(id ? "템플릿을 넣었어요 — 화면 가득 사진·영상을 얹으면 그 구간만 얼굴이 작은 화면으로 나와요" : "템플릿을 뺐어요"); }} />}
        {kind === "sfx" && <SfxInsertPanel tabCtl={mode === "timeline" ? audCtl.sfx : undefined} dir={project.dir} onAdd={addSfx} onClose={() => setPanel("")} />}
        {kind === "aiedit" && <AiEditPanel mode="auto" onSwitch={(to) => setPanel(to === "make" ? "aimake" : "aiedit")} project={project} selected={selected} ensureAsset={ensureAsset} apply={(fn) => change(fn)} keep={(fn) => change(fn, false)} onUndo={undo} onClose={() => setPanel("")} autoStart={aiAuto && Boolean(project.settings.aiAuto)} />}
        {kind === "aimake" && <AiEditPanel mode="make" onSwitch={(to) => setPanel(to === "make" ? "aimake" : "aiedit")} project={project} selected={selected} ensureAsset={ensureAsset} apply={(fn) => change(fn)} keep={(fn) => change(fn, false)} onUndo={undo} onClose={() => setPanel("")} />}
        {kind === "library" && <LibraryPanel onRange={mode === "text" && !(panel && libOverlay) ? { hasSel: selected.length > 0, hasScene: project.scenes.length > 1, run: (it, sc) => void rangePick(it, sc) } : undefined} tabCtl={mode === "timeline" ? libCtl : undefined} only="all" key={panel ? `${libTab}${libOverlay}` : "default"} onAiMake={() => setPanel("aimake")} project={project} onBins={(nb) => change((p) => { p.bins = nb; }, true)} canReplace={selected.length > 0} onPick={onPick} pro={mode === "timeline" ? { onPlus: plusAdd, onPeek: openPeek, peek: peek && peekPos ? { url: peek.url, ...peekPos } : null, onPeekSeek: (t) => setPeekSeek({ t, n: Date.now() }) } : undefined} onTrim={mode === "timeline" || (panel && libOverlay) ? undefined : (it) => void openTrim(it)} initialTab={panel ? libTab : "mine"} overlay={panel ? libOverlay : false}
          aiClips={{ selected, ensureAsset, apply: (fn) => change(fn) }}
          target={(() => {
            // 무료 자료 [교체할 이미지]·찾기 낱말 — 마지막으로 고른 클립
            const c = selected.length ? findClip(project, selected[selected.length - 1])?.clip : null;
            if (!c) return null;
            const a = project.assets[c.visual?.asset || c.src?.asset || ""];
            return { thumb: a ? a.thumb || (a.kind === "image" ? a.url : "") : "", text: clipText(c) };
          })()}
          onClose={() => {
            if (panel && libOverlay && overlayTarget && (project.layers || []).some((l) => l.id === overlayTarget)) return openLayer(overlayTarget);
            // 자료 칸 X = 닫기 ([개요·상세] 옆 [사진·영상]으로 다시 연다)
            setPanel("");
            setLibOpen(false);
          }} />}
        {kind === "voice" && <VoicePanel key={voiceMe ? "me" : "all"} startMe={voiceMe} project={project}
          web={(b as { web?: boolean }).web} gap={gapOf(project.settings)} onGap={(g) => change((p) => { p.settings.voice = { ...p.settings.voice, gap: g }; })} wordCount={selWord && findClip(project, selWord.clip)?.clip.type === "voice" ? wordIs().length : 0} targetCount={selected.filter((id) => { const c = findClip(project, id)?.clip; return c && (c.type === "voice" || c.src); }).length} onApply={applyVoice} onClose={() => { setPanel(""); if (leftKind === "voice") setLeftKind("music"); /* 타임라인 왼쪽 [AI 목소리]로 연 창 — 닫으면 음악으로 (안 그러면 다시 뜸, 2026-12-24) */ }} />}
        {(kind === "subtitle" || kind === "subtitleTx") && (() => {
          // 이 클립 자막 — 고른 클립(하나)이 있으면 그것, 없으면 지금 재생 위치 클립
          const it = flat.items.find((x) => x.clip.id === subClip) || (selected.length === 1 && flat.items.find((x) => x.clip.id === selected[0])) || cur;
          const sc = subTextOf(it);
          const own = flat.items.filter((x) => (x.clip.subStyle && Object.keys(x.clip.subStyle).length) || (x.clip.lineStyle && Object.keys(x.clip.lineStyle).length)).length;
          return <SubtitlePanel only={kind === "subtitleTx" ? "text" : undefined} kindTabs={textHead(sc ? `메인텍스트 · 클립 ${sc.n}` : "메인텍스트", true)} onDetach={detachSub} settings={project.settings} onChange={(patch) => applySub(patch)} onClose={() => setPanel("")}
            onPreset={(lk) => {
              if (project.settings.news?.on) {
                if (subSel) {
                  // 고른 클립만 — 그 클립들만 뉴스 띠 없이 이 모양 (나머지 클립은 뉴스 자막 그대로, 2026-12-24 사장님 "선택 클립 변환인데 전체클립 변환으로")
                  const ids = [...selected];
                  change((p) => { const ns = p.settings.news; if (!ns) return; const cs = { ...(ns.clipSet || {}) }; for (const id of ids) cs[id] = { ...(cs[id] || {}), plain: true }; p.settings.news = { ...ns, clipSet: cs }; });
                  say(`고른 클립 ${ids.length}개만 뉴스 띠 없이 이 모양으로 바꿨어요`);
                } else { change((p) => { if (p.settings.news) p.settings.news.on = false; }); say("뉴스 자막을 끄고 이 모양으로 바꿨어요"); }
              }
              applyPreset(lk);
            }}
            newsCount={NEWS_LIST.length}
            newsEl={<NewsPick busy={newsPending} news={newsView()} ratio={project.ratio} part={newsPart} onPart={setNewsPart} onChange={(n) => setNewsScoped(n)} />}
            lines={{
              v: project.settings.news?.on && newsRatioOk(project.ratio) ? newsView()!.lines : subNow().maxLines === 1 || (!subNow().maxLines && subNow().length === "short") ? 1 : 2,
              set: setSubLines,
            }}
            newsTop={<NewsBasic busy={newsPending} news={newsView()} ratio={project.ratio} part={newsPart} onPart={setNewsPart} onChange={(n) => setNewsScoped(n)} />}
            newsLook={(() => {
              const n = newsView();
              if (!n?.on || !newsRatioOk(project.ratio)) return undefined;
              const k: NewsPart = newsPart === "name" && n.name ? "name" : "sub";
              const put = (lk: Record<string, unknown> | undefined) => { const l = { ...(n.looks || {}) }; if (lk) l[k] = lk; else delete l[k]; setNewsScoped({ ...n, looks: l }, true); };
              return { look: newsLookOf(n, k), pxPer100: newsPxPer100(n, k), onLook: (patch) => put({ ...(n.looks?.[k] || {}), ...patch }), onPreset: (lk) => put({ ...lk, size: n.looks?.[k]?.size }) };
            })()}
            kfEl={mode === "timeline" && it && !newsOn(project) ? xfSec({ kind: "sub", id: it.clip.id }, it.start, it.start + it.dur, { sizeLabel: "글자 크기" }) : undefined}
            clip={sc} onSubText={(id, t) => actions.editSub(id, sc && "merge" in sc && t !== null ? sc.merge(t) : t)} anim={subAnimProps()} pxPer100={Math.round(Math.min(...RATIO_SIZE[project.ratio]) * 0.062)} ratio={project.ratio}
            range={{ mode: subSel ? "sel" : "all", selCount: selected.length, lineNo: lineSel() ? lineSel()!.i + 1 : undefined, own, style: subNow(), onMode: setSubMode,
              onReset: () => { change((p) => { for (const id of selected) { const c = findClip(p, id)?.clip; if (c) { const ls = lineSel(); if (ls && ls.clip === id && c.lineStyle) { const m = { ...c.lineStyle }; delete m[ls.i]; c.lineStyle = Object.keys(m).length ? m : undefined; continue; } delete c.subStyle; delete c.lineStyle; } } const ns = p.settings.news; if (ns?.clipSet) { const cs = { ...ns.clipSet }; for (const id of selected) delete cs[id]; p.settings.news = { ...ns, clipSet: Object.keys(cs).length ? cs : undefined }; } }); say("고른 클립 자막을 전체 서식으로 되돌렸어요"); } }} />;
        })()}
        {kind === "ratio" && <RatioPanel ratio={project.ratio} fill={project.settings.fill} onRatio={setRatio} onFill={(f) => change((p) => { p.settings.fill = f; })} onClose={() => setPanel("")} />}
        {kind === "music" && (
          <MusicPanel tabCtl={mode === "timeline" ? audCtl.music : undefined} project={project} current={(project.layers || []).find((l) => l.id === musicTarget) || null}
            rangeText={selected.length ? `고른 클립 ${selected.length}개` : "영상 처음부터 끝까지"} onPick={onMusic} onTrim={musicTarget ? undefined : (m) => void openMusicTrim(m)}
            onClose={() => (musicTarget && (project.layers || []).some((l) => l.id === musicTarget) ? openLayer(musicTarget) : setPanel(""))} />
        )}
        {kind === "anim" && (() => {
          const l = (project.layers || []).find((x) => x.id === animTarget);
          if (!l) return null;
          return <AnimPanel key={l.id} {...layerAnimProps(l)} look={mode === "timeline" && l.type === "text" ? (layerToLook(l) as TextLook) : undefined} tl={mode === "timeline"} onClose={() => setPanel("")} />;
        })()}
        {kind === "subanim" && (
          // 메인텍스트 애니메이션 — 메인텍스트 칸의 적용 범위(전체 / 고른 클립만)를 따른다
          <AnimPanel {...subAnimProps()} look={mode === "timeline" ? (subNow() as unknown as TextLook) : undefined} tl={mode === "timeline"} onClose={() => setPanel("")} onBack={mode === "timeline" ? undefined : () => setPanel("subtitle")} />
        )}
        {kind === "source" && (() => {
          const sel = selected.filter((id) => isSrc(findClip(project, id)?.clip));
          const all = flat.items.map((x) => x.clip).filter(isSrc).map((c) => c.id);
          const c0 = findClip(project, sel[0] || all[0] || "")?.clip;
          if (!c0) return null;
          return (
            <SourcePanel selCount={sel.length} allCount={all.length} muted={Boolean(c0.muted)} value={c0.volume ?? 1} speed={srcSpeed(c0)}
              onApply={(o, scope) => {
                const ids = scope === "all" ? all : sel;
                change((p) => {
                  for (const id of ids) {
                    const c = findClip(p, id)?.clip;
                    if (!c) continue;
                    c.muted = o.muted || undefined;
                    c.volume = Math.abs(o.volume - 1) < 0.001 ? undefined : +o.volume.toFixed(2);
                    c.speed = Math.abs(o.speed - 1) < 0.001 ? undefined : +o.speed.toFixed(2);
                  }
                });
                say(`원본 소리를 바꿨어요 (클립 ${ids.length}개)`);
              }}
              onToVoice={() => { if (!sel.length) setSelected(all); setPanel("voice"); }} onClose={() => setPanel("")} />
          );
        })()}
        {kind === "trans" && (() => {
          const i = flat.items.findIndex((x) => x.clip.id === transClip);
          const it = flat.items[i];
          // 다음 클립이 없으면 안내만 (칸은 열린다)
          if (i <= 0 || !it) return (
            <div style={{ padding: 18, color: C.sub, fontSize: 14, lineHeight: 1.7 }}>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}><b style={{ color: C.text, fontSize: 15 }}>화면전환</b>
                <button type="button" onClick={() => setPanel("")} style={{ marginLeft: "auto", border: 0, background: "transparent", color: C.sub, fontSize: 20, cursor: "pointer" }}>×</button></div>
              화면전환은 클립과 클립 사이에 넣어요. 클립이 두 개 이상이면 클립 사이의 ↔ 표시를 누르거나, 클립을 고른 뒤 다시 눌러 주세요.
            </div>
          );
          const prev = flat.items[i - 1];
          const tr = it.clip.trans || null;
          return (
            <TransPanel key={transClip} sfxCheck={mode === "timeline"} trans={tr} from={i} to={i + 1} maxA={prev.dur * 0.45} maxB={it.dur * 0.45}
              fromThumb={(() => { const c = prev.clip, a = project.assets[c.visual?.asset || (c.type !== "voice" && c.src ? c.src.asset : "")]; return a ? a.thumb || (a.kind === "image" ? a.url : "") : ""; })()}
              toThumb={(() => { const c = it.clip, a = project.assets[c.visual?.asset || (c.type !== "voice" && c.src ? c.src.asset : "")]; return a ? a.thumb || (a.kind === "image" ? a.url : "") : ""; })()}
              onChange={(patch, first) => change((p) => { for (const id of transTargets(transClip)) { const c = findClip(p, id)?.clip; if (c) c.trans = { ...(c.trans || TRANS_DEFAULT), ...patch } as NonNullable<Clip["trans"]>; } }, first)}
              onRemove={() => { const ids = transTargets(transClip); change((p) => { for (const id of ids) { const c = findClip(p, id)?.clip; if (c) delete c.trans; } }); setTransSel([]); say(ids.length > 1 ? `화면전환 ${ids.length}곳을 없앴어요` : "화면전환 없음으로 바꿨어요"); }}
              onAll={() => { allTrans(tr ? { ...tr } : null); }}
              onPreview={() => { player.current?.seek(Math.max(0, it.start - Math.min(tr?.a ?? 0, prev.dur * 0.45) - 0.8)); setTimeout(() => player.current?.play(), 50); }}
              onClose={() => setPanel("")} />
          );
        })()}
        {kind === "visual" && (() => {
          const i = flat.items.findIndex((x) => x.clip.id === visualClip);
          if (i < 0) return null;
          const c = flat.items[i].clip;
          const r = selected.length > 1 ? selRange() : null;
          const pos = (id: string) => flat.items.findIndex((x) => x.clip.id === id) + 1;
          return (
            <VisualPanel key={c.id} project={project} clip={c} n={i + 1} total={flat.items.length} cur={i + 1}
              many={r ? { a: pos(r.from), b: pos(r.to), n: r.n } : null}
              onFit={(f) => clipFit(c.id, f)} onFlip={(ax) => clipFlip(c.id, ax)} onReplace={() => actions.openVisual(c.id)}
              onStart={canStart(c) ? () => setStartClip(c.id) : undefined} sound={soundOf(c)}
              trim={srcTrim(c) ? { s: c.src!.s, e: c.src!.e } : holdTrim(c) ? { s: c.visual!.s, e: c.visual!.s + (Number(c.hold) || flat.items[i].dur) } : null}
              onRange={(a, b) => clipRange(c.id, a, b)} onRemove={() => clipRemoveVisual(c.id)} onClose={() => openLib("mine")}
              parts={visualExtra(c, flat.items[i])} />
          );
        })()}
        {kind === "layer" && (() => {
          const l = (project.layers || []).find((x) => x.id === selLayer);
          if (!l) return null;
          return (
            <LayerPanel key={l.id} project={project} layer={l} items={flat.items} selRange={selRange()}
              onChange={(patch) => updateLayer(l.id, patch)} onRemove={() => removeLayer(l.id)} onZ={(o) => layerOrder(l.id, o)}
              textAnim={l.type === "text" ? layerAnimProps(l) : undefined} imgAnim={l.type === "image" ? layerAnimProps(l) : undefined} curClip={cur?.clip.id}
              onBubble={l.type === "text" ? (st) => textToBubble(l.id, st) : undefined}
              kindTabs={l.type === "text" ? textHead("", true) : undefined} onToSub={l.type === "text" ? () => textToSub(l.id) : undefined}
              template={l.stk && isTplStyle(l.stk.style) ? { style: l.stk.style, text: l.stk.text, color: l.stk.color, onSave: (t: string, c?: string) => templateText(l.id, t, c) } : undefined}
              sticker={isSticker(l) && !(l.stk && isTplStyle(l.stk.style)) ? (() => {
                const spec = stickerSpecOf(l);
                return { text: spec?.text || "", ok: Boolean(spec), onText: (t: string) => stickerText(l.id, t) };
              })() : undefined}
              onReplace={() => (l.type === "music" ? openMusic(l.id) : isSticker(l) ? (setStickerTarget(l.id), setPanel("sticker")) : l.type === "image" ? (setOverlayTarget(l.id), openLib("mine", true)) : undefined)}
              onClose={() => {
                // 닫으면 그 종류를 고르는 창으로 (회의 3-27) — 스티커 → 스티커 창, 사진 → 사진·영상 고르기, 음악 → 배경 음악, 글자 → 닫기
                setSelLayer("");
                if (under && under.layer === l.id) { setStickerTarget(""); setPanel(under.kind as PanelKind); } // 밑에 살려 둔 칸 그대로 (탭·자리)
                else if (isSticker(l)) { setStickerTarget(""); setPanel("sticker"); }
                else if (l.type === "image") { setOverlayTarget(""); openLib("mine", true); }
                else if (l.type === "music") openMusic("");
                else setPanel("");
              }} />
          );
        })()}
      </>
  );
  // 미리보기 (텍스트 편집 = 왼쪽 칸, 타임라인 편집 = 위 가운데) — 같은 미리보기를 두 자리에서 쓴다
  const pvW = mode === "timeline" ? tlPreviewW : previewW;
  const previewEl = (
        <>
          {big && (
            <>
              <div onClick={() => setBig(false)} style={{ position: "fixed", top: 0, bottom: 0, left: 0, right: sideW, background: "rgba(0,0,0,0.65)", zIndex: 60 }} />
              <div style={{ height: Math.round((pvW * H) / W), display: "flex", alignItems: "center", justifyContent: "center", background: "#000", borderRadius: 4, color: C.sub, fontSize: 14 }}>크게 보는 중</div>
            </>
          )}
          <div style={big ? { position: "fixed", left: `calc((100vw - ${sideW}px) / 2)`, top: "50%", transform: "translate(-50%, -50%)", zIndex: 61, width: bigW + 32, padding: 16, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 10, background: C.panel, border: `1px solid ${C.line2}`, borderRadius: 8, boxShadow: "0 20px 60px rgba(0,0,0,0.5)" } : { display: "flex", flexDirection: "column", gap: 10 }}>
          {big && (
            <div style={{ display: "flex", alignItems: "center" }}>
              <span style={{ flex: 1, fontSize: 16, fontWeight: 800 }}>크게 보기 <span style={{ fontSize: 13.5, color: C.sub, fontWeight: 600 }}>· 글자·사진을 끌어 옮길 수 있어요 · Esc 로 닫기</span></span>
              <button type="button" onClick={() => setBig(false)} title="작게 보기 (Esc)" style={{ border: 0, background: "transparent", color: C.sub, cursor: "pointer" }}><Icon name="close" size={22} /></button>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "center", background: "#000", borderRadius: 4 }}
            onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_MEDIA) || e.dataTransfer.types.includes(DRAG_STICKER)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } }}
            onDrop={(e) => {
              // 스티커 — 지금 보이는 클립의 놓은 자리에
              if (e.dataTransfer.types.includes(DRAG_STICKER)) {
                e.preventDefault();
                const box = (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-preview]")?.getBoundingClientRect();
                const x = box ? Math.max(0.05, Math.min(0.95, (e.clientX - box.left) / box.width)) : undefined;
                const y = box ? Math.max(0.05, Math.min(0.95, (e.clientY - box.top) / box.height)) : undefined;
                void onDropSticker({ clipId: cur?.clip.id, x, y });
                return;
              }
              void onDropPreview(e);
            }}>
            <div style={{ position: "relative" }}>
            <Player ref={player} busyNote={bgSub ? "말소리 분석 중" : newsPending ? "뉴스자막을 바꾸고 있습니다" : undefined} project={project} width={big ? bigW : pvW} onTime={setTime} onPlaying={setPlaying} previewRate={rate}
              selLayer={panel === "layer" ? selLayer : ""} selNews={((panel === "subtitle" || panel === "subanim") || selGroup.includes("__sub") || (mode === "timeline" && picks[0]?.kind === "sub")) && newsOn(project)} onLayerPick={(id, multi) => { const pl = project.layers?.find((l) => l.id === id); if (multi) { const key = pl?.news ? "__sub" : id; if (!(selGroup.length >= 2 && selGroup.includes(key))) groupToggle(key); return; } if (pl?.news && selGroup.includes("__sub")) return; if (pl?.news) { setSelLayer(""); setSelGroup([]); focusTextBasic(); setPanel("subtitle"); return; } if (!selGroup.includes(id)) setSelGroup([]); if (pl?.type === "text") focusTextBasic(); openLayer(id); }}
              onBoxPick={(kind, id) => {
                setSelLayer("");
                if (kind === "sub") { focusTextBasic(); setPanel("subtitle"); } // 미리보기에서 글자를 누르면 [텍스트 › 기본] — 크기 등 바로 고치게 (2026-10-21 사장님)
                else { setVisualClip(id); setPanel("visual"); }
              }}
              onVisualMove={(id, box, first) => { noteVisualMove(id, first); change((p) => {
                const c = findClip(p, id)?.clip;
                if (!c) return;
                if (first || !groupSnap.current) groupSnap.current = followStart(p, groupKeys(`__vis:${id}`), c.box ? { ...c.box } : { ...box });
                c.box = box;
                followApply(p, groupSnap.current, box);
              }, first); }}
              visualOpen={visualOpen} onVisualOpen={(id, multi) => { if (multi) { if (!(selGroup.length >= 2 && selGroup.includes(`__vis:${id}`))) groupToggle(`__vis:${id}`); return; } if (!selGroup.includes(`__vis:${id}`)) setSelGroup([]); openVisualXf(id); setVisualClip(id); setPanel("visual"); }} onVisualLock={() => setVisualOpen("")} onPreviewMenu={setPreviewMenu}
              onSubMove={(patch, first, tau, clipId) => {
                // 이 클립 메인텍스트에 키프레임이 있으면 — 점이 있는 항목은 그 시각 점으로 (줄 너비는 서식 그대로)
                const c0 = findClip(pref.current, clipId)?.clip;
                if (!c0?.subKf?.length) return applySub(patch, first);
                const { wrap, ...rest } = patch;
                const vals: Partial<Record<KfProp, number>> = {};
                if (typeof rest.x === "number") vals.x = rest.x * 100;
                if (typeof rest.y === "number") vals.y = rest.y * 100;
                if (typeof rest.size === "number") vals.s = rest.size;
                if (typeof rest.rot === "number") vals.r = rest.rot;
                if (Object.keys(vals).length) xfSet({ kind: "sub", id: clipId }, tau, vals, first);
                if (typeof wrap === "number") applySub({ wrap }, first);
              }}
              onLayerMove={moveLayer}
              onVisualXf={xfVisual}
              onLayerText={(id, text) => { updateLayer(id, { text }); say("글자를 바꿨어요"); }}
              onSubText={(clipId, text) => actions.editSub(clipId, text)} subPick={subPick} />
            {/* 격자선 — 자리 맞추기용, 미리보기에만 (영상에는 안 들어감, 2026-12-24 사장님) */}
            {pvGrid && <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 5, boxShadow: "inset 0 0 0 1px rgba(34,197,94,.75)", backgroundImage: "linear-gradient(to right, rgba(34,197,94,.75) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,197,94,.75) 1px, transparent 1px)", backgroundSize: `${100 / 16}% ${100 / 9}%` }} />}
            </div>
          </div>
          <input type="range" min={0} max={Math.max(0.1, flat.total)} step={0.01} value={Math.min(time, flat.total)} onChange={(e) => player.current?.seek(Number(e.target.value))} style={{ width: "100%", accentColor: C.accent }} />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button type="button" onClick={() => player.current?.toggle()} title="재생 (스페이스)" style={{ width: 48, height: 48, borderRadius: 24, border: 0, background: C.text, color: C.bg, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={playing ? "pause" : "play"} size={22} stroke={2.2} />
            </button>
            <span style={{ fontSize: 16, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmtTime(time)} <span style={{ color: C.dim }}>/ {fmtTime(flat.total)}</span></span>
            <span style={{ flex: 1 }} />
<button type="button" onClick={() => setPvGrid(!pvGrid)} title={pvGrid ? "격자선 끄기" : "격자선 켜기 — 자리 맞추기용 (영상에는 안 들어가요)"}
              style={{ width: 34, height: 34, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 5, border: 0, background: pvGrid ? C.accentDim : "transparent", color: pvGrid ? C.sel : C.text, cursor: "pointer", flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>
            </button>
            <select value={rate} onChange={(e) => setRate(Number(e.target.value))} title="미리보기만 빠르게·느리게 봐요 (만든 영상의 빠르기는 그대로)" style={{ height: 34, borderRadius: 5, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 14, fontFamily: FONT }}>
              {[0.75, 1, 1.25, 1.5, 2].map((r) => <option key={r} value={r}>미리보기 {r}배</option>)}
            </select>
            <button type="button" onClick={() => { if (!big && !panel && selLayer) setPanel("layer"); setBig(!big); }} title={big ? "작게 보기 (Esc)" : "미리보기를 크게 보기"}
              style={{ height: 34, padding: "0 10px", display: "flex", alignItems: "center", gap: 5, borderRadius: 5, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>
              <Icon name="zoom" size={16} />{big ? "작게" : "크게"}
            </button>
          </div>
          </div>
        </>
  );
  /* ════ 타임라인 편집 화면 (프리미어·캡컷처럼, 2026-10-20 사장님 — 텍스트 편집과 따로) ════ */
  // 소스 모니터 (2026-10-25 사장님) — 왼쪽 위 [소스] 탭. 프로젝트 칸에서 두 번 누른 자료 · 시작·끝
  // 텍스트 편집 — 자료 고르기·배경 음악에서 두 번 누르면 쓸 부분(사진은 길이) 고르는 창 (2026-10-25 사장님)
  const [trimPick, setTrimPick] = useState<{ item: LibItem; music?: { file: string; url: string; name: string } } | null>(null);
  const probeDur = (url: string, audio: boolean) => new Promise<number>((res) => {
    const m = document.createElement(audio ? "audio" : "video");
    m.preload = "metadata";
    m.onloadedmetadata = () => res(isFinite(m.duration) ? m.duration : 0);
    m.onerror = () => res(0);
    m.src = url;
  });
  const openTrim = async (item: LibItem) => {
    if (item.kind !== "image" && !item.duration) item = { ...item, duration: await probeDur(item.url, item.kind === "audio") };
    if (item.kind !== "image" && !item.duration) return say("길이를 읽지 못했어요 — 한 번 눌러 바로 넣어 주세요");
    setTrimPick({ item });
  };
  const openMusicTrim = async (m: { file: string; url: string; name: string }) => {
    const d = await probeDur(m.url, true);
    if (!d) return say("음악 길이를 읽지 못했어요 — [고르기]로 넣어 주세요");
    setTrimPick({ item: { id: "music:" + m.file, name: m.name, kind: "audio", source: "", fav: false, duration: d, width: 0, height: 0, url: m.url, thumb: "", ready: true }, music: m });
  };
  const [ecTab, setEcTab] = useState<"pr" | "ec">("pr"); // 오른쪽 칸 탭 — 속성 · 효과 컨트롤 (캡컷식 배치, 2026-12-24)
  // 자료 미리 보기 — 자료 칸 그림을 누르면 가운데 플레이어에 (캡컷처럼, 2026-12-24). 타임라인을 누르거나 재생하면 닫힌다
  const [peek, setPeek] = useState<Peek | null>(null);
  const [peekPos, setPeekPos] = useState<{ t: number; dur: number; playing: boolean } | null>(null);
  const [peekSeek, setPeekSeek] = useState<{ t: number; n: number } | null>(null);
  const keepPeek = useRef(false);
  useEffect(() => { if (keepPeek.current) { keepPeek.current = false; return; } setPeek(null); }, [picks, playing, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 자료 미리 보기 열기 — 타임라인이 재생 중이면 멈추고 */
  const openPeek = (m: Peek) => {
    if (playing) { keepPeek.current = true; player.current?.toggle(); }
    setPeekPos(null);
    setPeek(m);
  };
  /** 미리보기 [타임라인에 넣기]·[화면만]·[소리만] — 재생 막대 자리에, 찍은 구간만 */
  const peekInsert = async (part?: PeekPart) => {
    if (!peek) return;
    const src = peek.src;
    const item = await dropItem(JSON.stringify(src));
    if (!item) return;
    await plusAdd(item, "lib" in src ? src.lib.id : src.stock.id, part);
    setPeek(null);
  };
  const [leftKind, setLeftKind] = useState("library");
  const [leftFold, setLeftFold] = useState<Record<string, boolean>>({ "text:내 보관함": true, "text:텍스트 효과": true, "text:텍스트 템플릿": true }); // 왼쪽 분류 묶음 접힘 (true = 접음)
  const [stkCtl, setStkCtl] = useState(STK_FIRST); // 왼쪽 [스티커] 분류
  const [txtCtl, setTxtCtl] = useState("add"); // 타임라인 왼쪽 텍스트 메뉴 (캡컷처럼, 2026-12-25 사장님)
  useEffect(() => {
    if (mode === "timeline" && LIB_KINDS.includes(panel) && panel !== "aiedit") setLeftKind(panel);
  }, [panel, mode]);
  const [tlMenu, setTlMenu] = useState("");
  useEffect(() => {
    if (!tlMenu) return;
    const close = () => setTlMenu("");
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [tlMenu]);
  // 칸 켜고 끄기 ([창] 메뉴, 이 PC 에 기억) — 효과 컨트롤 · 속성 · 프로젝트 · 오디오 미터
  const [tlWin, setTlWinState] = useState<{ ec: boolean; props: boolean; proj: boolean; meter: boolean }>(() => {
    try {
      return { ec: true, props: true, proj: true, meter: true, ...JSON.parse(localStorage.getItem("studioVideo.tlWin") || "{}") };
    } catch {
      return { ec: true, props: true, proj: true, meter: true };
    }
  });
  const setTlWin = (k: keyof typeof tlWin) => {
    const n = { ...tlWin, [k]: !tlWin[k] };
    setTlWinState(n);
    try { localStorage.setItem("studioVideo.tlWin", JSON.stringify(n)); } catch {}
  };
  /** 창 배치 처음대로 ([창] 메뉴, 2026-12-24 사장님 "원래 세팅대로 리셋하는 것은 어디에") — 칸 켜기·너비·타임라인 높이 */
  const resetTlLayout = () => {
    const w0 = { ec: true, props: true, proj: true, meter: true };
    setTlWinState(w0); setTlSideW({}); setTlTop(0);
    try { localStorage.removeItem("studioVideo.tlWin"); localStorage.removeItem("studioVideo.tlSideW"); localStorage.removeItem("studioVideo.tlTop2"); } catch {}
    say("창 배치를 처음대로 되돌렸어요");
  };
  const [tool, setTool] = useState<TlTool>("v");
  // 캡컷식 배치 (2026-12-24 사장님 "캡컷과 같이 싹 다") — 위: 왼쪽 자료 · 가운데 미리보기 · 오른쪽 속성(효과 컨트롤·소스는 탭), 아래: 타임라인 화면 너비 전체
  // 끌어서 바꾼 너비 (2026-12-24 사장님 "조절가능하게") — 없으면 캡컷 비율
  const [tlSideW, setTlSideW] = useState<{ pj?: number; pr?: number }>(() => { try { return JSON.parse(localStorage.getItem("studioVideo.tlSideW") || "{}"); } catch { return {}; } });
  const TL_PR = Math.round(Math.max(280, Math.min(win.w * 0.4, tlSideW.pr ?? Math.max(320, Math.min(420, win.w * 0.2))))), TL_PJ = Math.round(Math.max(300, Math.min(win.w * 0.55, tlSideW.pj ?? Math.max(420, Math.min(700, win.w * 0.34)))));
  /** 칸 사이 경계 끌기 — 왼쪽 자료 칸(pj)·오른쪽 속성 칸(pr) 너비 */
  const sideGrip = (which: "pj" | "pr") => (
    <div title="끌어서 너비 바꾸기 · 두 번 누르면 처음 너비"
      onDoubleClick={() => setTlSideW((v) => { const n = { ...v, [which]: undefined }; try { localStorage.setItem("studioVideo.tlSideW", JSON.stringify(n)); } catch {} return n; })}
      onPointerDown={(e) => {
        e.preventDefault();
        const x0 = e.clientX, w0 = which === "pj" ? TL_PJ : TL_PR;
        let last = w0;
        const mv = (ev: PointerEvent) => { last = Math.round(w0 + (which === "pj" ? 1 : -1) * (ev.clientX - x0)); setTlSideW((v) => ({ ...v, [which]: last })); };
        const up = () => { window.removeEventListener("pointermove", mv); setTlSideW((v) => { try { localStorage.setItem("studioVideo.tlSideW", JSON.stringify(v)); } catch {} return v; }); };
        window.addEventListener("pointermove", mv);
        window.addEventListener("pointerup", up, { once: true });
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = C.accent)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
      style={{ width: 4, flexShrink: 0, cursor: "col-resize", borderRadius: 2, touchAction: "none" }} />
  ); // 속성 · 자료 너비 — 캡컷 비율(왼쪽 34% · 오른쪽 20%)로 플레이어가 너무 커지지 않게 (2026-12-24 "플레이어 너무 커")
  const tlCenterW = win.w - (railHidden ? 0 : 72) - (tlWin.proj ? TL_PJ : 0) - (tlWin.props ? TL_PR : 0) - 2;
  const scopeOn = pvView.scope && !(b as { web?: boolean }).web, scopeH = scopeOn ? Math.max(76, Math.min(180, Math.round((tlTopH - 100) * 0.34))) : 0;
  const tlPrevW = Math.max(scopeOn || pvView.ruler ? 80 : 200, Math.round(Math.min(tlCenterW - 60, ((tlTopH - 100 - (scopeOn ? scopeH + 6 : 0) - (pvView.ruler ? RULER_W : 0)) * W) / H))); // 플레이어 둘레에 여유 (캡컷처럼)
  /** 정렬 — 미리보기에서 고른 것의 크기를 재서 화면 가장자리·가운데로 */
  const alignPick = (tg: XfTarget, tau: number, a: "l" | "ch" | "r" | "t" | "cv" | "b") => {
    const sel = tg.kind === "clip" ? '[data-preview] [data-layer="__visual"]' : tg.kind === "sub" ? '[data-preview] [data-layer="__sub"]' : `[data-preview] [data-layer="${tg.id}"]`;
    const el = document.querySelector<HTMLElement>(sel);
    const box = el?.closest<HTMLElement>("[data-preview]");
    if (!el || !box) return say("미리보기에 보이는 곳에 재생 막대를 두세요");
    const r = el.getBoundingClientRect(), bb = box.getBoundingClientRect();
    // 동그라미 등 모양을 쓴 화면은 보이는 모양 끝으로 맞춘다 (2026-12-24 사장님 "끝에 정렬이 되지 않음")
    const shp = tg.kind === "clip" ? findClip(project, tg.id)?.clip?.shape : undefined;
    const ins = shapeInset(shp, r.width, r.height);
    const hw = ((r.width - ins.x * 2) / bb.width / 2) * 100, hh = ((r.height - ins.y * 2) / bb.height / 2) * 100;
    const v: Partial<Record<KfProp, number>> = a === "l" ? { x: hw } : a === "ch" ? { x: 50 } : a === "r" ? { x: 100 - hw } : a === "t" ? { y: hh } : a === "cv" ? { y: 50 } : { y: 100 - hh };
    xfSet(tg, tau, v);
  };
  /** 항목 키프레임으로 재생 막대 옮기기 */
  const seekKey = (tg: XfTarget, start: number, tau: number | null, q: KfProp | KfProp[], dir: -1 | 1) => {
    const m = xfModel(project, tg), qs = Array.isArray(q) ? q : [q];
    const ts = (m?.kf || []).filter((k) => qs.some((z) => kfHasAt([k], z, k.t))).map((k) => k.t).sort((a, b) => a - b);
    const now = tau ?? 0;
    const t = dir < 0 ? [...ts].reverse().find((x) => x < now - 0.02) : ts.find((x) => x > now + 0.02);
    if (t === undefined) return;
    player.current?.pause();
    player.current?.seek(start + t + 0.0005);
  };
  const [procBusy, setProcBusy] = useState<{ id: string; f: number } | null>(null), [trackBusy, setTrackBusy] = useState<{ id: string; f: number } | null>(null);
  /** 화면 효과 (크로마 키·마스크·피부·혼합) — 클립은 함께 고른 것 모두에 */
  const fxOf = (tg: XfTarget): ClipFx | undefined => tg.kind === "layer" ? (project.layers || []).find((x) => x.id === tg.id)?.fx : tg.kind === "clip" ? findClip(project, tg.id)?.clip.fx : undefined;
  const fxPut = (p: Project, tg: XfTarget, pt: Partial<ClipFx>) => {
    for (const id of tg.kind === "clip" ? fitTargets(tg.id) : [tg.id]) {
      const o = tg.kind === "layer" ? (p.layers || []).find((x) => x.id === id) : findClip(p, id)?.clip;
      if (!o) continue;
      const n = Object.fromEntries(Object.entries({ ...(o.fx || {}), ...pt }).filter(([, v]) => v !== undefined)) as ClipFx;
      if (Object.keys(n).length) o.fx = n; else delete o.fx;
    }
  };
  const fxSet = (tg: XfTarget, pt: Partial<ClipFx>, first = true) => change((p) => fxPut(p, tg, pt), first);
  /** 고른 화면의 파일과 "나타난 때부터 초 → 파일 안의 초" */
  const srcOf = (p: Project, tg: XfTarget, s0: number) => {
    if (tg.kind === "layer") { const l = (p.layers || []).find((x) => x.id === tg.id), a = l?.asset ? p.assets[l.asset] : undefined; return l && a ? { a, at: (t: number) => layerSrcTime(p, l, s0, flat.items, t).t } : null; }
    const c = findClip(p, tg.id)?.clip, a = p.assets[c?.visual?.asset || c?.src?.asset || ""];
    return c && a ? { a, at: (t: number) => clipSrcTime(p, c, t) } : null;
  };
  /** 원본 화면을 작게 읽기 (색 재기·스포이트) */
  const readPx = async (p: Project, tg: XfTarget, s0: number, ts: number[], w: number): Promise<{ d: Uint8ClampedArray; w: number; h: number }> => {
    const q = srcOf(p, tg, s0);
    if (!q) throw new Error("화면을 찾지 못했어요");
    const v = q.a.kind === "video" ? await openVideo(q.a.url) : null, im = v ? null : await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error("사진을 열지 못했어요")); i.src = q.a.url; });
    const iw = v ? v.videoWidth : im!.naturalWidth, ih = v ? v.videoHeight : im!.naturalHeight, h = Math.max(2, Math.round((w * ih) / iw)), cv = document.createElement("canvas"), n = v ? ts.length : 1; cv.width = w; cv.height = h * n;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    for (let i = 0; i < n; i++) { if (v) await seekTo(v, q.at(ts[i])); g.drawImage((v || im)!, 0, h * i, w, h); }
    if (v) { v.removeAttribute("src"); v.load(); }
    return { d: g.getImageData(0, 0, w, h * n).data, w, h };
  };
  const [maskBusy, setMaskBusy] = useState<{ id: string; f: number } | null>(null);
  /** 마스크 트랙 — 마스크 가운데에 있는 것을 따라 마스크를 옮긴다 */
  const maskTrk = (tg: XfTarget, s0: number, e0: number): MaskTrack | undefined => {
    const q = srcOf(project, tg, s0);
    if (q?.a.kind !== "video") return undefined;
    return { busy: maskBusy?.id === tg.id ? maskBusy.f : null, run: (m, dir, done) => {
      const t = Math.max(0, Math.min(e0 - s0, (player.current?.time() ?? time) - s0)), a = dir === "fwd" ? t : 0, z = dir === "back" ? t : e0 - s0, g = maskAt(m, t);
      if (maskBusy || z - a < 0.1) return;
      setMaskBusy({ id: tg.id, f: 0 });
      void pointPath({ url: q.a.url, at: q.at }, a, z, [Math.max(0, Math.min(1, 0.5 + g.x)), Math.max(0, Math.min(1, 0.5 + g.y))], t, (f) => setMaskBusy({ id: tg.id, f })).then((ps) => {
        const o = pathNow(ps, t), base = { w: g.w, h: g.h, r: g.r || 0, f: g.f || 0, c: g.c || 0 };
        const ks = thin(ps.map((x) => ({ t: x.t, x: x.u - o[0], y: x.v - o[1] }))).map((x) => ({ t: +x.t.toFixed(3), x: +(g.x + x.x).toFixed(4), y: +(g.y + x.y).toFixed(4), ...base }));
        done([...(m.k || []).filter((x) => x.t < a - 0.03 || x.t > z + 0.03), ...ks].sort((x, y) => x.t - y.t));
      }, (e) => say(errText(e))).finally(() => setMaskBusy(null));
    } };
  };
  regLuts(project.luts);
  /** [조정] 기본 · HSL · 곡선 · 컬러 휠 · 마스크 (2026-12-25, 캡컷) — 값은 fx.grade 한 곳. 예전 필터·색 보정 값은 여는 순간 이어받는다 */
  const adjGrp = (tg: XfTarget, a: { width?: number; height?: number }, s0: number, e0: number) => {
    const adjOf = (p: Project) => (tg.kind === "clip" ? findClip(p, tg.id)?.clip.adj : undefined), g = withAdj(fxOf(tg)?.grade, adjOf(project)), tau = time >= s0 - 0.001 && time <= e0 + 0.001 ? Math.max(0, time - s0) : null;
    const tidy = (x: Grade) => { const n = Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined && !(v && typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length))) as Grade; return Object.keys(n).length ? n : undefined; };
    const put = (n: Grade, first = true) => change((p) => { fxPut(p, tg, { grade: tidy(n) }); if (tg.kind === "clip") for (const id of fitTargets(tg.id)) { const x = findClip(p, id)?.clip; if (x) delete x.adj; } }, first);
    const L = e0 - s0, grab = async () => (await readPx(project, tg, s0, [0.1, 0.5, 0.9].map((k) => k * L), 120)).d;
    const u: AdjUi = {
      id: tg.id, g, set: put, tau, onSeek: (t) => { player.current?.pause(); player.current?.seek(s0 + t + 0.0005); }, grab, say, total: flat.total, now: time, luts: project.luts || {},
      colorAt: async (x, y) => { const q = await readPx(project, tg, s0, [tau ?? 0], 320), cx = Math.round(x * (q.w - 1)), cy = Math.round(y * (q.h - 1)), o = [0, 0, 0]; let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (Math.max(0, Math.min(q.h - 1, cy + j)) * q.w + Math.max(0, Math.min(q.w - 1, cx + i))) * 4; for (let c = 0; c < 3; c++) o[c] += q.d[k + c] / 255; n++; } return o.map((v) => v / n); },
      frame: (t) => renderWebFrame(project, t),
      addLut: (l) => { const id = `lut_${uid()}`; change((p) => { p.luts = { ...(p.luts || {}), [id]: l }; }); return id; },
      onAll: () => { void (async () => {
        const { mask: _m, more: _o, kf: _k, ...base } = g; void _m; void _o; void _k;
        const its = flat.items.filter((x) => x.clip.id !== tg.id && (x.clip.visual?.asset || (x.clip.type !== "voice" && x.clip.src))), lays = (project.layers || []).filter((l) => l.id !== tg.id && l.asset && project.assets[l.asset]?.kind === "video" && !l.stk);
        const out = new Map<string, Grade | undefined>();
        try {
          if (base.auto || base.cc || base.match) say("클립마다 색을 재는 중이에요");
          for (const x of its) out.set(x.clip.id, tidy(await refit(base, async () => (await readPx(project, { kind: "clip", id: x.clip.id }, x.start, [0.1, 0.5, 0.9].map((k) => k * x.dur), 120)).d)));
          for (const l of lays) { const r = layerRange(project, l, flat.items); if (r) out.set(l.id, tidy(await refit(base, async () => (await readPx(project, { kind: "layer", id: l.id }, r.s, [0.1, 0.5, 0.9].map((k) => k * (r.e - r.s)), 120)).d))); }
        } catch (e) { return say(errText(e)); }
        change((p) => { for (const [id, n] of out) { const o = findClip(p, id)?.clip || (p.layers || []).find((l) => l.id === id); if (!o) continue; const f = { ...(o.fx || {}) } as ClipFx; if (n) f.grade = n; else delete f.grade; if (Object.keys(f).length) o.fx = f; else delete o.fx; if ("adj" in o) delete (o as Clip).adj; } });
        say(`${out.size + 1}곳에 똑같이 넣었어요`);
      })(); },
    };
    const mfx = { mask: g.mask, more: g.more } as ClipFx;
    return { id: "adj", label: "조정", tabs: [
      { id: "basic", label: "기본", node: <AdjBasic key={tg.id} u={u} /> }, { id: "hsl", label: "HSL", node: <AdjHsl key={tg.id} u={u} /> }, { id: "curve", label: "곡선", node: <AdjCurve key={tg.id} u={u} /> }, { id: "wheel", label: "컬러 휠", node: <AdjWheel key={tg.id} u={u} /> },
      { id: "gmask", label: "마스크", node: <><MaskTab key={"g" + tg.id} id={tg.id} fx={mfx} set={(pt, first = true) => put({ ...g, ...("mask" in pt ? { mask: pt.mask } : {}), ...("more" in pt ? { more: pt.more } : {}) }, first)} src={[a.width || RW, a.height || RH]} tau={tau} track={maskTrk(tg, s0, e0)} /><AdjFoot u={u} /></> },
    ] };
  };
  const styleGrp = (tg: XfTarget, thumb: string) => ({ id: "style", label: "AI 스타일", tabs: [{ id: "s", label: "스타일", node: <StyleTab key={tg.id} fx={fxOf(tg)} set={(pt, first = true) => fxSet(tg, pt, first)} thumb={thumb} /> }] });
  /** [배경 제거 | 마스크 | 보정] 탭 (캡컷 차례) */
  const fxTabs = (tg: XfTarget, a: { width?: number; height?: number } | undefined, start: number, end: number, extra?: React.ReactNode) => {
    const fx = fxOf(tg), set = (pt: Partial<ClipFx>, first = true) => fxSet(tg, pt, first), tau = time >= start - 0.001 && time <= end + 0.001 ? Math.max(0, time - start) : null;
    return [
      { id: "key", label: "배경 제거", node: <KeyTab key={tg.id} id={tg.id} fx={fx} set={set} /> },
      { id: "mask", label: "마스크", node: <MaskTab key={tg.id} id={tg.id} fx={fx} set={set} src={[a?.width || RW, a?.height || RH]} tau={tau} extra={extra} track={maskTrk(tg, start, end)} /> },
      { id: "skin", label: "보정", node: <RetouchTab key={tg.id} fx={fx} set={set} /> },
    ];
  };
  /** 영상 파일 처리 (손떨림 보정·노이즈 감소 …) — 원본은 두고 처리한 사본으로 바꿔 끼운다. 다 끄면 원본으로 (2026-12-25) */
  const swapAsset = (p: Project, tg: XfTarget, from: string, to: string, all: boolean) => {
    const root = (id?: string) => (id ? p.assets[id]?.proc?.from || id : ""), r = root(from);
    const hit = (id: string | undefined, me: boolean) => Boolean(id && (me ? id === from : all && root(id) === r));
    for (const sc of p.scenes) for (const c of sc.clips) { const me = tg.kind === "clip" && c.id === tg.id; if (c.visual) { if (hit(c.visual.asset, me)) c.visual.asset = to; } else if (c.src && hit(c.src.asset, me)) c.src.asset = to; }
    for (const l of p.layers || []) if (l.asset && hit(l.asset, tg.kind === "layer" && l.id === tg.id)) l.asset = to;
  };
  const runProc = async (tg: XfTarget, aid: string, set: ProcSet) => {
    if ((b as { web?: boolean }).web) return void askApp("fxproc");
    if (!b.proc) return say("앱을 껐다 켜면 쓸 수 있어요");
    const p0 = pref.current, from = p0.assets[aid]?.proc?.from || aid, o = p0.assets[from];
    if (!o) return say("원본 영상을 찾지 못했어요");
    if (!Object.keys(set).length) return change((p) => swapAsset(p, tg, aid, from, false));
    const made = Object.values(p0.assets).find((x) => x.proc?.from === from && JSON.stringify(x.proc.set) === JSON.stringify(set) && !x.missing);
    if (made) return change((p) => swapAsset(p, tg, aid, made.id, false));
    setProcBusy({ id: tg.id, f: 0 });
    const off = b.onProc?.((f) => setProcBusy({ id: tg.id, f }));
    try {
      let mask: ArrayBuffer | undefined;
      if (set.erase?.length) { // 지울 곳 — 원본 크기의 흑백 그림
        const cv = document.createElement("canvas"); cv.width = o.width; cv.height = o.height;
        const g = cv.getContext("2d")!, t = document.createElement("canvas"); t.width = o.width; t.height = o.height; drawStrokes(t.getContext("2d")!, set.erase, o.width, o.height);
        g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(t, 0, 0);
        mask = await new Promise<Blob>((res) => cv.toBlob((x) => res(x!), "image/png")).then((x) => x.arrayBuffer());
      }
      const r = await b.proc(p0.dir, { asset: { path: o.path, edit: o.edit }, set, mask });
      const id = `pr_${Date.now().toString(36)}`;
      change((p) => { p.assets[id] = { ...p.assets[from], id, path: r.path, edit: "", url: r.url, width: r.width, height: r.height, hasAudio: r.hasAudio, proc: { from, set } }; swapAsset(p, tg, aid, id, false); });
    } catch (e) { say(/멈췄어요/.test(errText(e)) ? "멈췄어요" : errText(e)); } finally { off?.(); setProcBusy(null); }
  };
  /** 소리 처리·음성 변조 — AI 목소리 클립·음악 레이어 (파일을 바꿔 끼우고 원본은 proc 에) */
  const runSound = async (tg: { kind: "clip" | "layer"; id: string }, ids: string[], set: ProcSet) => {
    if ((b as { web?: boolean }).web) return void askApp("fxproc");
    if (!b.proc) return say("앱을 껐다 켜면 쓸 수 있어요");
    if (procBusy) return say("다른 소리를 처리하는 중이에요");
    const get = (p: Project, id: string) => (tg.kind === "clip" ? findClip(p, id)?.clip.voice : (p.layers || []).find((l) => l.id === id)) as { file?: string; url?: string; proc?: { file: string; url?: string; set: ProcSet } } | null | undefined;
    const off0 = !Object.keys(set).length, done = new Map<string, { path: string; url: string }>(); // 같은 파일을 나눠 쓰는 클립은 한 번만
    let k = 0;
    setProcBusy({ id: tg.id, f: 0 });
    const off = b.onProc?.((f) => setProcBusy({ id: tg.id, f: (k + f) / ids.length }));
    try {
      for (const id of ids) {
        const o = get(pref.current, id), src = o?.proc?.file || o?.file;
        if (src && !off0 && !done.has(src)) { const r = await b.proc(pref.current.dir, { asset: { path: src }, set }); done.set(src, { path: r.path, url: r.url }); }
        k++;
      }
      change((p) => { for (const id of ids) { const o = get(p, id); if (!o?.file) continue; const file = o.proc?.file || o.file, url = o.proc ? o.proc.url : o.url, r = done.get(file); if (off0) { o.file = file; o.url = url; delete o.proc; } else if (r) { o.file = r.path; o.url = r.url; o.proc = { file, url, set }; } } });
      if (ids.length > 1) say(`${ids.length}개에 모두 적용했어요`);
    } catch (e) { say(/멈췄어요/.test(errText(e)) ? "멈췄어요" : errText(e)); } finally { off?.(); setProcBusy(null); }
  };
  const procUi = (tg: XfTarget, aid: string): ProcUi => { const a = project.assets[aid]; return { set: a?.proc?.set || {}, busy: procBusy?.id === tg.id ? procBusy.f : null, web: Boolean((b as { web?: boolean }).web), onSet: (s2) => { if (procBusy) return say("다른 영상을 처리하는 중이에요"); void runProc(tg, aid, s2); }, onCancel: () => void b.procCancel?.(), onAll: a?.proc ? () => { change((p) => swapAsset(p, tg, aid, aid, true)); say("같은 영상에 모두 적용했어요"); } : undefined }; };
  const soundUi = (tg: { kind: "clip" | "layer"; id: string }, set: ProcSet, all?: string[]): ProcUi => ({ set, busy: procBusy?.id === tg.id ? procBusy.f : null, web: Boolean((b as { web?: boolean }).web), onSet: (s2) => void runSound(tg, [tg.id], s2), onCancel: () => void b.procCancel?.(), onAll: all && all.length > 1 && Object.keys(set).length ? () => void runSound(tg, all, set) : undefined });
  /** 볼륨 줄 — 클립·레이어 (dB, 키프레임) */
  const volUi = (tg: { kind: "clip" | "layer"; id: string }, o: { volume?: number; volKf?: VolKf[]; muted?: boolean }, s0: number, e0: number, base = 1): VolUi => ({
    v: o.muted ? 0 : o.volume ?? base, kf: o.volKf, tau: time >= s0 - 0.001 && time <= e0 + 0.001 ? Math.max(0, time - s0) : null,
    onV: (v, first) => volSet(tg, { volume: v }, first), onKf: (kf, first) => volSet(tg, { volKf: kf }, first), onSeek: (t) => { player.current?.pause(); player.current?.seek(s0 + t + 0.0005); },
  });
  const fadeUi = (tg: { kind: "clip" | "layer"; id: string }, o: { fadeIn?: number; fadeOut?: number }, dur: number): FadeUi => ({
    i: o.fadeIn || 0, o: o.fadeOut || 0, max: +Math.max(0.2, Math.min(10, dur / 2)).toFixed(1),
    set: (k, v, first) => change((p) => { const x = tg.kind === "clip" ? findClip(p, tg.id)?.clip : (p.layers || []).find((l) => l.id === tg.id); if (x) { if (v > 0.04 || (tg.kind === "layer" && (x as Layer).type === "music")) x[k] = v; else delete x[k]; } }, first),
  });
  /** [애니메이션] 인 · 아웃 · 조합 */
  const animGrp = (tg: XfTarget, dur: number, thumb: string) => {
    const fx = fxOf(tg), me: Pick = { kind: tg.kind === "layer" ? "layer" : "clip", id: tg.id };
    const set = (an: FxAnim | undefined, first = true) => {
      const d = fxDelta(fx?.anim, an);
      change((p) => {
        const o = tg.kind === "layer" ? (p.layers || []).find((x) => x.id === tg.id) : findClip(p, tg.id)?.clip;
        if (!o) return;
        const n = { ...(o.fx || {}) } as ClipFx;
        if (an) n.anim = an; else delete n.anim;
        if (Object.keys(n).length) o.fx = n; else delete o.fx;
        spreadAnim(p, me, d);
      }, first);
      const miss = first && fxOnly(d) ? animOthers(me).filter((x) => { const l = x.kind === "layer" ? (project.layers || []).find((q) => q.id === x.id) : null; return x.kind === "sub" || (l && (l.type === "text" || (l.type === "image" && project.assets[l.asset || ""]?.kind !== "video"))); }).length : 0;
      if (miss) say(`위에 올린 사진·글자 ${miss}개에는 이 효과가 없어 그대로 두었어요`);
    };
    /** 고른 효과 부분만 한 번 틀기 */
    const play = (k: "in" | "out" | "mix") => window.setTimeout(() => {
      const p = pref.current, l = tg.kind === "layer" ? (p.layers || []).find((x) => x.id === tg.id) : null, it = flat.items.find((x) => x.clip.id === tg.id), r = l ? layerRange(p, l, flat.items) : it ? { s: it.start, e: it.start + it.dur } : null;
      const a = l ? l.fx?.anim : findClip(p, tg.id)?.clip.fx?.anim;
      if (!r || !a) return;
      const L = animDur(a, r.e - r.s);
      demoPlay(r.s, r.e, k === "mix" ? "all" : k, k === "in" ? L.i : k === "out" ? L.o : Math.min(4, a.mix?.d || 2));
    }, 60);
    return { id: "canim", label: "애니메이션", tabs: ([["in", "인"], ["out", "아웃"], ["mix", "조합"]] as const).map(([k, label]) => ({ id: k, label, node: <AnimTab key={tg.id + k} k={k} a={fx?.anim} dur={dur} thumb={thumb} set={set} play={play} /> })) };
  };
  /** 움직임·트래킹 — 클립 화면 키프레임으로 넣는다. 손으로 찍은 키프레임은 덮지 않는다 */
  const putKeys = (id: string, kf: Keyframe[] | null, mark: { move?: string; track?: string }) => change((p) => {
    const c = findClip(p, id)?.clip;
    if (!c) return;
    if (kf) c.kf = kf; else if (c.fx?.move || c.fx?.track) delete c.kf;
    c.fx = { ...(c.fx || {}), move: mark.move, track: mark.track };
    for (const k of ["move", "track"] as const) if (!c.fx[k]) delete c.fx[k];
    if (!Object.keys(c.fx).length) delete c.fx;
  });
  const ownKeys = (c: Clip) => { if (c.kf?.length && !c.fx?.move && !c.fx?.track) { say("직접 찍은 키프레임이 있어요. 지우면 쓸 수 있어요"); return true; } return false; };
  const moreSec = (tg: XfTarget, aid: string | undefined, dur: number) => {
    const a = aid ? project.assets[aid] : undefined;
    if (!a || !aid || a.kind === "audio") return null;
    const c = tg.kind === "clip" ? findClip(project, tg.id)?.clip : undefined;
    return <MoreSec key={tg.id} id={tg.id} fx={fxOf(tg)} set={(pt, first = true) => fxSet(tg, pt, first)} video={a.kind === "video"}
      proc={procUi(tg, aid)}
      onMove={c ? (m) => { if (m && ownKeys(c)) return; if (m || c.fx?.move) putKeys(c.id, m ? moveKeys(project, c, m, dur) : null, { move: m || undefined }); } : undefined}
      track={c ? { busy: trackBusy?.id === c.id ? trackBusy.f : null, clear: () => putKeys(c.id, null, {}), run: (o, name) => {
        if (trackBusy || ownKeys(c)) return;
        setTrackBusy({ id: c.id, f: 0 });
        const st = flat.items.find((x) => x.clip.id === c.id)?.start || 0;
        void trackKeys(project, { ...c, kf: undefined }, dur, { ...o, at: Math.max(0, time - st) }, (f) => setTrackBusy({ id: c.id, f })).then((kf) => putKeys(c.id, kf, { track: name }), (e) => say(errText(e))).finally(() => setTrackBusy(null));
      } } : undefined} />;
  };
  /** 변형 칸 — 대상·나오는 구간(영상 전체 초) */
  const xfSec = (tg: XfTarget, start: number, end: number, opts: { noOpacity?: boolean; onlyOpacity?: boolean; noScale?: boolean; onlyScale?: boolean; title?: string; sizeLabel?: string; /** 균일한 크기 조정 줄 (사진·영상) */ uni?: boolean; /** 혼합 모드 줄 */ blend?: boolean } = {}) => {
    const tau = time >= start - 0.001 && time <= end + 0.001 ? Math.max(0, Math.min(end - start, time - start)) : null;
    const rd = xfRead(project, tg, tau);
    const m = xfModel(project, tg);
    if (!rd || !m) return null;
    const base = tg.kind === "sub" ? { x: m.base.x * 100, y: m.base.y * 100, s: m.show.s(1), r: 0, o: 100 } : { x: 50, y: 50, s: tg.kind === "clip" ? 100 : m.show.s(1), r: 0, o: 100 };
    /** 제목 줄 ‹◇› — 칸 전체 항목에 한 번에 (캡컷) */
    const headKeys = (qs: KfProp[]) => <span data-headkeys={qs.join("")} style={{ display: "inline-flex" }}><KeyBtns noReset any={qs.some((q) => rd.any[q])} at={qs.every((q) => rd.at[q])} can={tau !== null} onReset={() => {}}
      onPrev={() => seekKey(tg, start, tau, qs, -1)} onNext={() => seekKey(tg, start, tau, qs, 1)} onToggle={() => tau !== null && xfToggle(tg, tau, qs)} /></span>;
    const px: [number, number] = [RW, RH], fx = fxOf(tg), setFx = (pt: Partial<ClipFx>, first = true) => fxSet(tg, pt, first);
    // 균일한 크기 조정 — 끄면 너비·높이 따로 (2026-12-25)
    const sy = fx?.sy || 1, uni = !opts.uni ? undefined : { on: !fx?.free, sy, onToggle: () => setFx(fx?.free ? { free: undefined, sy: undefined } : { free: true }), onSy: (v: number, f: boolean) => setFx({ sy: Math.abs(v - 1) < 0.001 ? undefined : +Math.max(0.02, Math.min(20, v)).toFixed(4) }, f),
      onWidth: (v: number, f: boolean) => change((p) => { xfApply(p, tg, tau ?? 0, { s: v }); fxPut(p, tg, { sy: +Math.max(0.02, Math.min(20, (rd.show.s * sy) / Math.max(0.1, v))).toFixed(4) }); }, f) };
    // 한 줄만 (텍스트 [기본] 글꼴 크기 — 키프레임 ◆ 같이, 2026-12-24 사장님 "키프레임 있어야지")
    if (opts.onlyScale) return <Transform px={px} rd={rd} can={tau !== null} base={base} onlyScale sizeLabel={opts.sizeLabel}
      onSet={(v, first) => xfSet(tg, tau ?? 0, v, first)} onToggle={(q) => tau !== null && xfToggle(tg, tau, q)} onSeekKey={(q, dir) => seekKey(tg, start, tau, q, dir)} />;
    if (opts.blend) return <BlendSec fx={fx} set={setFx} keys={headKeys(["o"])} onReset={() => { setFx({ blend: undefined }); xfSet(tg, tau ?? 0, { o: 100 }, false); }}><Transform px={px} rd={rd} can={tau !== null} base={base} onlyOpacity onSet={(v, first) => xfSet(tg, tau ?? 0, v, first)} onToggle={(q) => tau !== null && xfToggle(tg, tau, q)} onSeekKey={(q, dir) => seekKey(tg, start, tau, q, dir)} /></BlendSec>;
    return (
      <Sec title={opts.title || "변형"} right={<><ResetBtn onClick={() => { const q = opts.onlyOpacity ? { o: base.o } : { x: base.x, y: base.y, r: base.r, ...(opts.noScale ? {} : { s: base.s }) }; change((p) => { xfApply(p, tg, tau ?? 0, q); if (opts.uni) fxPut(p, tg, { sy: undefined, free: undefined }); }); }} />{headKeys(opts.onlyOpacity ? ["o"] : opts.noScale ? ["x", "y", "r"] : ["s", "x", "y", "r"])}</>}>
        <Transform px={px} uni={uni} rd={rd} can={tau !== null} base={base} noOpacity={opts.noOpacity} onlyOpacity={opts.onlyOpacity} noScale={opts.noScale} sizeLabel={opts.sizeLabel}
          onSet={(v, first) => xfSet(tg, tau ?? 0, v, first)} onToggle={(q) => tau !== null && xfToggle(tg, tau, q)}
          onSeekKey={(q, dir) => seekKey(tg, start, tau, q, dir)} onAlign={(a) => alignPick(tg, tau ?? 0, a)} />
      </Sec>
    );
  };
  // 타임라인에서 뉴스 자막 막대를 고르면 메인텍스트 속성이 그 클립 것을 보여 주게
  useEffect(() => {
    const pk = picks[0];
    if (pk?.kind === "sub") { if (newsOn(project) && pk.id !== subClip) setSubClip(pk.id); return; }
    if (pk?.kind !== "layer") return;
    const l = (project.layers || []).find((x) => x.id === pk.id);
    if (l?.news && l.from && l.from !== subClip) setSubClip(l.from);
  });
  const embed = (kind: string, noHead = false) => <Embed noHead={noHead}>{sidePanels(kind)}</Embed>;
  /** 오른쪽 속성 칸 — 고른 것에 따라 탭 */
  /** 오른쪽 [전체 편집] — 고른 것이 없을 때. 누르면 바로 하거나 왼쪽 [AI편집]의 그 칸을 연다 */
  const pvRect = () => { const r = document.querySelector<HTMLElement>("[data-preview]")?.getBoundingClientRect(); return r && r.width > 4 ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; };
  /** 스틸 프레임 — 지금 화면을 찍어 창을 연다 */
  const openStill = async () => {
    if (!flat.items.length) return say("클립을 먼저 넣어 주세요");
    if (playing) player.current?.pause();
    setPeek(null);
    const name = `${project.name}_${fmtTime(time).replace(/[:.]/g, "-")}`;
    if ((b as { web?: boolean }).web) {
      setWork({ title: "화면을 그리는 중…" });
      try { const { renderWebFrame } = await import("./webExport"); setStill({ cv: await renderWebFrame(pref.current, time), name }); } catch (e) { say(errText(e)); } finally { setWork(null); }
      return;
    }
    if (!b.stillShot) return say("앱을 껐다 켜 주세요 (스틸 프레임 기능을 새로 연결해요)");
    const keep = picks, [PW, PH] = RATIO_SIZE[project.ratio] || RATIO_SIZE["16:9"];
    setPicks([]);
    setShooting(true);
    try {
      await new Promise((r) => setTimeout(r, 250)); // 테두리가 사라지고 멈춘 화면이 그려질 때까지
      const r = pvRect();
      if (!r) throw new Error("플레이어 화면을 찾지 못했어요");
      const im = new Image();
      im.src = await b.stillShot(r, (PW * 2) / r.width / (window.devicePixelRatio || 1));
      await im.decode();
      const cv = document.createElement("canvas");
      cv.width = PW * 2; cv.height = PH * 2; // 짧은 쪽 2160 (4K)
      const g = cv.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      g.drawImage(im, 0, 0, cv.width, cv.height);
      setStill({ cv, name, dir: await b.stillDir?.() });
    } catch (e) { say(errText(e)); } finally { setShooting(false); setPicks(keep); }
  };
  const saveStill = async (o: StillOut) => {
    let item: LibItem | null = null, file = "";
    if (b.stillSave) { const r = await b.stillSave({ dir: o.dir, name: o.name, dataUrl: o.dataUrl, add: o.add }); item = r.item; file = r.file; }
    else {
      const a = document.createElement("a");
      a.href = o.dataUrl; a.download = `${o.name}.${o.ext}`; a.click();
      if (o.add && b.lib.saveImage) item = await b.lib.saveImage(pref.current.dir, o.dataUrl, o.name);
    }
    if (item) { const id = item.id; await ensureAsset(item); change((p) => { const q = p.bins || { folders: [], of: {} }; p.bins = { ...q, of: { ...q.of, [id]: "" } }; }, false); window.dispatchEvent(new Event("gsv:lib-changed")); }
    say(`스틸 프레임을 저장했어요${file ? ` — ${file}` : ""}${item ? " · 미디어에도 넣었어요" : ""}`);
  };
  const pvWide = (full: boolean) => (full ? Math.round(Math.max(200, Math.min(win.w - 80, ((win.h - 90) * W) / H))) : tlPrevW);
  /** 속성 [세부 정보] — 실제 값만 */
  const infoEl = () => (
    <ProjectInfo onEdit={() => setInfoEdit(true)} rows={[
      ["이름", project.name],
      ["경로", (b as { web?: boolean }).web ? "이 브라우저" : project.file || project.dir],
      ["마지막 저장", project.savedAt ? new Date(project.savedAt).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) : "아직 저장 안 함"],
      ["가져온 미디어", (b as { web?: boolean }).web ? "이 브라우저에 보관" : "원래 위치에 그대로"],
      null,
      ["가로 세로 비율", `${project.ratio} (${RATIO_LABEL[project.ratio]})`],
      ["해상도", (RATIO_SIZE[project.ratio] || RATIO_SIZE["16:9"]).join(" × ")],
      ["프레임 속도", "30.00fps"],
      ["화면 채우기", { cover: "꽉 채우기", contain: "맞추기", blur: "맞추고 흐린 배경" }[project.settings.fill]],
      ["길이", `${fmtTime(flat.total)} · 클립 ${flat.items.length}개`],
    ]} />
  );
  const infoEditEl = () => {
    const f: React.CSSProperties = { flex: 1, minWidth: 0, height: 34, padding: "0 10px", border: 0, borderRadius: 6, background: "#2a2a2e", color: C.text, fontSize: 13.5, fontFamily: FONT };
    const row = (l: string, el: React.ReactNode) => <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44 }}><span style={{ width: 120, flexShrink: 0, fontSize: 13.5, color: C.sub }}>{l}</span>{el}</div>;
    return (
      <Modal title="프로젝트 세부 정보" width={520} onClose={() => setInfoEdit(false)} footer={<Btn small primary onClick={() => setInfoEdit(false)}>완료</Btn>}>
        <div style={{ padding: "14px 20px" }}>
        {row("이름", <><span style={{ flex: 1, minWidth: 0, fontSize: 13.5, color: C.text, overflowWrap: "anywhere" }}>{project.name}</span>{!(b as { web?: boolean }).web && <Btn small onClick={() => { setInfoEdit(false); askSaveAs(); }}>다른 이름으로 저장</Btn>}</>)}
        {row("가로 세로 비율", <select data-info-ratio="" value={project.ratio} onChange={(e) => { const r = e.target.value as Ratio; if (ratioLocked(r) && askApp("wide")) return; setRatio(r); }} style={f}>{[...new Set([...RATIO_PICK, project.ratio])].map((r) => <option key={r} value={r}>{`${r} (${RATIO_LABEL[r]})`}</option>)}</select>)}
        {row("화면 채우기", <select value={project.settings.fill} onChange={(e) => { const v = e.target.value as Project["settings"]["fill"]; change((p) => { p.settings.fill = v; }); }} style={f}><option value="cover">꽉 채우기</option><option value="contain">맞추기</option><option value="blur">맞추고 흐린 배경</option></select>)}
        </div>
      </Modal>
    );
  };
  const wholeEditEl = () => {
    const hasSrc = flat.items.some((x) => x.clip.type === "source" && x.clip.src);
    const hasWords = flat.items.some((x) => x.clip.words?.length);
    const rows: { icon: string; label: string; desc: string; ok: boolean; run: () => void }[] = [
      { icon: "sub", label: "AI 음성 분석으로 자막 만들기", desc: "말소리를 듣고 문장마다 자막", ok: hasSrc && !bgSub, run: () => { if (!tlWin.proj) setTlWin("proj"); setLeftKind("aisub"); } },
      { icon: "text", label: "텍스트 자동 분석", desc: "자막 시각을 말소리에 다시 맞추기", ok: hasWords, run: () => void realignSubs() },
      { icon: "silence", label: "무음 삭제", desc: "말 사이 쉬는 곳 줄이기", ok: hasSrc, run: () => void openSilence() },
      { icon: "ratio", label: `화면 비율 자동 (지금 ${project.ratio})`, desc: "영상에 맞춰 16:9 · 9:16", ok: true, run: autoRatio },
    ];
    return (
      <div style={{ flex: 1, overflowY: "auto", padding: "6px 14px 14px", display: "flex", flexDirection: "column", gap: 6, fontFamily: FONT }}>
        <div style={{ fontSize: 12, color: C.sub, fontWeight: 600, margin: "4px 2px 4px" }}>전체 편집</div>
        {rows.map((r) => (
          <button key={r.label} type="button" disabled={!r.ok} onClick={r.run} title={r.desc}
            style={{ display: "flex", alignItems: "center", gap: 10, height: 40, padding: "0 12px", borderRadius: 8, border: "1px solid #2a2a2f", background: "#1c1c20", color: r.ok ? C.text : C.dim, fontSize: 12.5, fontWeight: 600, fontFamily: FONT, cursor: r.ok ? "pointer" : "default", textAlign: "left" }}>
            <span style={{ display: "flex", color: r.ok ? C.sub : C.dim }}><Icon name={r.icon} size={16} /></span>
            <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</span>
          </button>
        ))}
      </div>
    );
  };
  /** [사전 설정으로 저장] — 왼쪽 [텍스트 › 내 보관함 › 내 설정]에 */
  const saveTextLook = (look: Record<string, unknown>) => {
    const lk: Record<string, unknown> = {};
    for (const k of ["font", "color", "outline", "outlineWidth", "bg", "bgColor", "bgOpacity", "bold", "shadow", "shadowColor", "glow", "glowSize", "spacing", "italic", "underline", "textCase", "align", "outline2", "outline2Width", "gradTo", "gradType", "gradAngle", "gradA", "gradB", "bubble", "bubbleWas"]) if (look[k] !== undefined) lk[k] = look[k];
    const my = loadMyPresets();
    saveMyPresets([{ id: uid(), name: `내 설정 ${my.filter((x) => !x.anim).length + 1}`, look: lk as TextLook, at: Date.now() }, ...my]);
    say("왼쪽 [텍스트 › 내 보관함 › 내 설정]에 저장했어요");
  };
  /**
   * [텍스트에서 음성으로] (2026-12-25, 캡컷처럼) — AI 보이스 캡션: 지금 캡션 글을 고른 성우로 다시 읽는다 (그 클립 목소리가 바뀐다)
   *  보통 글자·영상 자막: 글이 나오는 때부터 들리는 소리를 소리 줄에 새로 넣는다
   */
  const ttsMake = async (o: { id: string; emotion?: string }) => {
    if (ttsBusy) return;
    const dir = pref.current.dir, its = flatten(pref.current).items;
    const caps: string[] = [], texts: { text: string; at: number }[] = [];
    for (const pk of picks) {
      if (pk.kind === "layer") {
        const l = (pref.current.layers || []).find((x) => x.id === pk.id);
        const r = l && (l.type === "text" || l.nt) ? layerRange(pref.current, l, its) : null;
        const lt = l?.nt ? newsMain(l.nt) || l.nt.text || "" : l?.text || ""; // 뉴스·소제목은 하단 자막·두 줄 글
        if (lt.trim() && r) texts.push({ text: lt.replace(/\s+/g, " ").trim(), at: r.s });
      } else if (pk.kind === "sub") {
        const it = its.find((x) => x.clip.id === pk.id);
        const t = it ? (typeof it.clip.subText === "string" ? it.clip.subText : clipText(it.clip)).replace(/\s+/g, " ").trim() : "";
        if (it && t) { if (it.clip.type === "voice" && clipText(it.clip).trim()) caps.push(it.clip.id); else texts.push({ text: t, at: it.start }); }
      }
    }
    if (!caps.length && !texts.length) return say("읽을 글이 없어요 — 글자를 먼저 써 주세요");
    setTtsBusy(true);
    try {
      if (caps.length) {
        change((p) => {
          if (o.emotion !== undefined) (p.settings.voice as { emotion?: string }).emotion = o.emotion;
          for (const id of caps) {
            const c = findClip(p, id)?.clip;
            if (!c) continue;
            const t = (typeof c.subText === "string" ? c.subText : clipText(c)).replace(/\s+/g, " ").trim();
            if (t !== clipText(c)) { c.text = t; c.words = t.split(" ").map((w) => ({ w, s: 0, e: 0 })); }
            else c.words = (c.words || []).map((w) => { const n = { ...w }; delete n.v; return n; });
            delete c.subText;
            c.voiceId = o.id;
            c.voice = null;
          }
        });
        await revoice(caps);
        if (caps.every((id) => findClip(pref.current, id)?.clip.voice)) say(`캡션 ${caps.length}개를 고른 성우로 다시 읽었어요`);
      }
      let made = 0, cut = 0;
      for (const t of texts) {
        const r = await b.voice(dir, t.text, o.id, { emotion: o.emotion });
        if (pref.current.dir !== dir) return; // 그 사이 다른 프로젝트를 열었으면 넣지 않는다
        const now = flatten(pref.current).items;
        if (!now.length) return;
        const tot = now[now.length - 1].start + now[now.length - 1].dur;
        const s0 = Math.min(t.at, tot - 0.1), e0 = Math.min(tot, s0 + r.duration);
        if (s0 + r.duration > tot + 0.05) cut++;
        const sp = spanOfTimes(now, s0, e0);
        const first = !made;
        change((p) => {
          const l = { id: uid(), type: "sfx", sfx: "voice", name: `음성 · ${t.text.slice(0, 20)}`, volume: 1, file: r.file, url: r.url, from: sp.from, to: sp.to } as Layer;
          if (sp.ts !== undefined) l.ts = sp.ts;
          if (sp.te !== undefined) l.te = sp.te;
          p.layers = [...(p.layers || []), l];
          settleTracks(p);
        }, first);
        made++;
      }
      if (made) say(`음성 ${made}개를 글자 자리에 넣었어요${cut ? " · 영상보다 길어서 끝이 잘린 것이 있어요" : ""}`);
    } catch (e) {
      say(`음성을 만들지 못했어요: ${errText(e)}`);
    } finally {
      setTtsBusy(false);
    }
  };
  /** 캡션 — AI 보이스로 만든 클립의 자막 (2026-12-25 사장님 "AI 보이스로 만든 경우 캡션이 있어야 함, 그게 아닌 경우는 그냥 텍스트") */
  const isCaption = (c?: Clip | null) => Boolean(c && c.type === "voice" && clipText(c).trim());
  /** [트래킹] 모션 추적 — 글자·스티커·사진·자막은 누른 것을 따라다니고, 영상 클립은 화면이 그것을 따라간다 (2026-12-25) */
  const trackGrp = (tg: XfTarget, s0: number, e0: number) => {
    const l = tg.kind === "layer" ? (project.layers || []).find((x) => x.id === tg.id) : undefined, c = tg.kind === "layer" ? undefined : findClip(project, tg.id)?.clip;
    const on = tg.kind === "clip" ? Boolean(c?.fx?.track && c.fx.track !== "frame") : tg.kind === "layer" ? Boolean(l?.trk) : Boolean(c?.subTrk);
    const now = () => { const t = player.current?.time() ?? time; return flat.items.find((x) => t >= x.start - 0.001 && t < x.start + x.dur - 0.001) || flat.items[flat.items.length - 1]; };
    const start = () => {
      if (trackBusy) return null;
      if (tg.kind === "clip" ? c && ownKeys(c) : !on && ["x", "y"].some((q) => kfAny(tg.kind === "layer" ? l?.kf : c?.subKf, q as KfProp))) { if (tg.kind !== "clip") say("직접 찍은 위치 키프레임이 있어요. 지우면 쓸 수 있어요"); return null; }
      if (tg.kind === "sub" && newsOn(project) && !newsPlain(project, tg.id)) { say("뉴스 자막은 자리가 정해져 있어 따라다닐 수 없어요"); return null; }
      player.current?.pause();
      const t = player.current?.time() ?? time;
      let it = now();
      if (t < s0 - 0.001 || t > e0 - 0.02) { player.current?.seek(s0 + 0.01); it = flat.items.find((x) => s0 + 0.01 >= x.start && s0 + 0.01 < x.start + x.dur) || it; }
      const aid = it?.clip.visual?.asset || it?.clip.src?.asset || "";
      if (project.assets[aid]?.kind !== "video") { say("이 자리에는 따라갈 영상이 없어요"); return null; }
      return it.clip.id;
    };
    const run = (point: [number, number]) => {
      const it = now(), t = player.current?.time() ?? time;
      if (!it || trackBusy) return;
      setTrackBusy({ id: tg.id, f: 0 });
      const prog = (f: number) => setTrackBusy({ id: tg.id, f }), fin = () => setTrackBusy(null), fail = (e: unknown) => say(errText(e));
      if (tg.kind === "clip") return void trackKeys(project, { ...it.clip, kf: undefined }, it.dur, { target: "point", point, at: Math.max(0, t - it.start), zoom: 1.35, slow: 0 }, prog).then((kf) => putKeys(tg.id, kf, { track: "point" }), fail).finally(fin);
      const m = xfModel(project, tg)!, cur = (m.kf?.length ? kfAt(m.kf, Math.max(0, t - s0), m.base) : m.base)!;
      const a = Math.max(0, s0 - it.start), z = Math.min(it.dur, e0 - it.start);
      void followPath(project, it.clip, a, z, point, Math.max(a, Math.min(z, t - it.start)), prog).then((ps) => change((p) => {
        const m2 = xfModel(p, tg);
        if (!m2) return;
        const kf = kfClearProps(m2.kf, ["x", "y"]) || [];
        for (const q of ps) {
          const tt = Math.max(0, +(q.t + it.start - s0).toFixed(3)), x = +(cur.x + q.x).toFixed(4), y = +(cur.y + q.y).toFixed(4), same = kf.find((k) => Math.abs(k.t - tt) < 0.5 / 30);
          if (same) { same.x = x; same.y = y; if (same.only) same.only = [...new Set([...same.only, "x", "y"] as KfProp[])]; } else kf.push({ ...m2.base, t: tt, x, y, only: ["x", "y"] });
        }
        setKfOf(p, tg, kfSort(kf), m2.base);
        if (tg.kind === "layer") (p.layers || []).find((x) => x.id === tg.id)!.trk = true; else findClip(p, tg.id)!.clip.subTrk = true;
      }), fail).finally(fin);
    };
    const clear = () => {
      if (tg.kind === "clip") return putKeys(tg.id, null, {});
      change((p) => { const m = xfModel(p, tg); if (!m) return; setKfOf(p, tg, kfClearProps(m.kf, ["x", "y"]), m.base); if (tg.kind === "layer") delete (p.layers || []).find((x) => x.id === tg.id)!.trk; else delete findClip(p, tg.id)!.clip.subTrk; });
    };
    return { id: "track", label: "트래킹", tabs: [{ id: "t", label: "트래킹", node: <TrackTab key={tg.id} t={{ on, busy: trackBusy?.id === tg.id ? trackBusy.f : null, start, run, clear }} /> }] };
  };
  const ttsGrp = (cap: boolean, can: boolean, voiceId?: string) => ({
    id: "tts", label: "텍스트에서 음성으로", tabs: [{ id: "t", label: "음성", node: (
      <TtsTab key={cap ? "cap" : "txt"} web={(b as { web?: boolean }).web} voiceId={voiceId || project.settings.voice.id} can={can} busy={ttsBusy} onMake={(o) => void ttsMake(o)}
        note={cap ? "지금 캡션 글을 고른 성우로 다시 읽어요. 이 클립 목소리가 바뀌어요." : "글자가 나오는 때부터 들리게 소리 줄에 넣어요."} />
    ) }],
  });
  /** 하단 뉴스 자막 넣기·고치기 (타임라인 [뉴스 자막] 칸) — 고른 캡션만이면 나머지는 보통 자막 그대로. null = 끄기 */
  const putNewsSub = (patch: Partial<NewsSet> | null) => {
    if (!patch) return leaveNews();
    const n = project.settings.news, ids = subSel ? [...subIds()] : flat.items.map((x) => x.clip.id);
    if (n?.on) setNewsScoped({ ...(newsView() || n), ...patch }, true);
    else {
      const base: NewsSet = { ...(n || newsFromRec()), ...patch, on: true };
      if (subSel) base.clipSet = Object.fromEntries(flat.items.filter((x) => !ids.includes(x.clip.id)).map((x) => [x.clip.id, { plain: true }])); else delete base.clipSet;
      setNews(base, true);
    }
    change((p) => {
      p.settings.subtitle.on = true;
      const ns = p.settings.news;
      if (!ns) return;
      const cs = { ...(ns.clipSet || {}) };
      for (const id of ids) if (cs[id]?.plain) { const o = { ...cs[id] }; delete o.plain; if (Object.keys(o).length) cs[id] = o; else delete cs[id]; }
      p.settings.news = { ...ns, clipSet: Object.keys(cs).length ? cs : undefined, hidden: (ns.hidden || []).filter((h) => !ids.some((id) => h.startsWith(`news-${id}-`))) };
    }, false);
  };
  /** 하단 뉴스 자막을 끄고 보통 자막으로 — 고른 캡션만이면 그것만 */
  const leaveNews = (history = true) => {
    if (!project.settings.news?.on) return;
    const ids = subSel ? [...subIds()] : null;
    change((p) => {
      const ns = p.settings.news;
      if (!ns) return;
      if (!ids) { p.settings.news = { ...ns, on: false }; return; }
      const cs = { ...(ns.clipSet || {}) };
      for (const id of ids) cs[id] = { ...(cs[id] || {}), plain: true };
      p.settings.news = { ...ns, clipSet: cs };
    }, history);
  };
  /** 소제목·이름표 넣기 — 재생 막대 자리부터. 이름표는 하단 뉴스 자막이 있으면 그 띠 바로 위에 */
  /** 종류를 바꿔도 지키는 것 — 때·줄·잠금 (모양은 바뀐다) */
  const KEEP_KIND = ["id", "from", "to", "w0", "w1", "ts", "te", "track", "off", "lock", "under"] as const;
  const keptOf = (l: Layer) => Object.fromEntries(KEEP_KIND.filter((k) => l[k] !== undefined).map((k) => [k, l[k]])) as { id: string; from: string; to: string };
  const newsMain = (nt: NewsPiece) => (nt.part === "top" ? [nt.h1, nt.h2] : [nt.body]).map((x) => (x || "").trim()).filter(Boolean).join("\n");
  /** 뉴스·소제목 → 글자·말풍선. 글은 그대로, 이름표 글은 기억해 둔다 (2026-12-25 사장님) */
  const pieceToText = (l: Layer, bubble: string, sample: string) => {
    const nt = l.nt!, main = newsMain(nt) || nt.text || "";
    window.clearTimeout(pieceTimer.current[l.id]);
    const base = (nt.was || { x: l.x ?? 0.5, y: l.y ?? 0.5, size: 100, color: "#FFFFFF", font: "Pretendard", box: false }) as Partial<Layer>;
    const nl = { ...base, ...bubblePatch(base, bubble, 4), ...keptOf(l), type: "text", text: bubble && NEWS_SAMPLE.has(main) ? sample : main, ...(nt.text !== undefined ? { ntName: nt.text } : {}) } as Layer;
    change((p) => { p.layers = (p.layers || []).map((x) => (x.id === l.id ? nl : x)); });
  };
  /** into = 이 글자(또는 뉴스·소제목)를 새로 넣지 않고 그 자리에서 바꾼다 */
  const addPiece = async (kind: "top" | "name" | "bar", band: string, tpl?: string, into?: string) => {
    const part: NewsPiece["part"] = kind === "top" ? "top" : "name", at = into ? null : dropAt.current;
    if (!b.lib.saveImage) return say("앱을 껐다 켜 주세요 (뉴스 자막 기능을 새로 연결해요)");
    if (!flat.items.length) return say("클립을 먼저 넣어 주세요");
    const p = pref.current, n = p.settings.news;
    const nt: NewsPiece = part === "top" ? { part, band, h1: "제목을 써 주세요", h2: "둘째 줄을 써 주세요" } : kind === "bar" ? { part, band: "", sub: band, text: n?.nameText?.trim() || "이름", body: "글자를 써 주세요" } : { part, band, text: n?.nameText?.trim() || "이름", sub: newsOn(p) ? n?.band || "" : "" };
    const tp = tplOf(tpl);
    if (tp) { nt.tpl = tpl; if (tp.a) nt[part === "top" ? "h1" : "text"] = tp.a; }
    const src = into ? (p.layers || []).find((x) => x.id === into) : undefined;
    if (into && !src) return;
    if (src) {
      const main = (src.nt ? newsMain(src.nt) : isSampleText(src.text) ? "" : src.text || "").trim(), nm = src.nt ? src.nt.text : src.ntName;
      if (main && !NEWS_SAMPLE.has(main)) { const ls = main.split("\n").map((x) => x.trim()).filter(Boolean); if (part === "top") { nt.h1 = ls[0]; nt.h2 = ls.slice(1).join(" "); } else nt.body = ls.length > 2 ? [ls[0], ls.slice(1).join(" ")].join("\n") : ls.join("\n"); }
      if (nm !== undefined) nt.text = nm;
      if (src.nt) { if (src.nt.was) nt.was = src.nt.was; }
      else { const was = { ...src } as Record<string, unknown>; for (const k of [...KEEP_KIND, "ntName"]) delete was[k]; nt.was = was as Partial<Layer>; }
      window.clearTimeout(pieceTimer.current[src.id]);
    }
    try {
      if (tp) await Promise.all([tp.r1.look.font, tp.r2.look.font].map((x) => Promise.resolve(loadFont(x)).catch(() => {})));
      const im = await pieceImg(nt, p.ratio);
      if (!im) return;
      const a = await ensureAsset(await b.lib.saveImage(p.dir, im.url, "뉴스자막_" + (part === "top" ? "소제목" : "이름표")));
      const [W, H] = RATIO_SIZE[p.ratio] || RATIO_SIZE["16:9"], w = im.box.w, h = (w * W * im.h) / im.cw / H;
      let x = im.box.x, y = im.box.y;
      if (p.ratio !== "16:9") y = part === "top" ? 0.1 + h / 2 : 0.66 - h / 2;
      if (kind === "bar") { // 보통 자막이 나오는 자리면 그 위로
        const on = (typeof at?.t === "number" && flat.items.find((q) => at.t! >= q.start && at.t! < q.start + q.dur)) || cur; // 넣는 때의 클립
        const busy = p.settings.subtitle.on && Boolean(on && subTextOf(on)?.text.trim());
        const cap = busy ? layersAt(p, on!.clip.id).find((l) => l.news && !l.off) : undefined, ca = cap?.asset ? p.assets[cap.asset] : undefined;
        // 캡션이 뉴스 띠면 그 띠 바로 위에 — 겹치지 않게
        if (cap && ca?.width && ca.height) y = (cap.y ?? 0.5) - ((cap.w ?? 1) * W * ca.height) / ca.width / H / 2 - 0.012 - h / 2;
        else if (p.ratio !== "16:9") y = (busy ? 0.68 : 0.8) - h / 2; else if (busy) y = 0.8 - h / 2;
      }
      setPieceLine(kind === "bar" ? "sub" : kind === "name" ? "name" : "h1");
      if (kind === "name") {
        const bar = layersAt(p, cur?.clip.id || "").find((l) => l.news) || (p.layers || []).find((l) => l.news), ba = bar?.asset ? p.assets[bar.asset] : undefined;
        if (bar && ba?.width && ba.height) { const bw = bar.w ?? 1, bh = (bw * W * ba.height) / ba.width / H; x = (bar.x ?? 0.5) - bw / 2 + w / 2; y = (bar.y ?? 0.5) - bh / 2 - h / 2; }
      }
      nt.at = im.box.x;
      if (src) {
        const nl = { ...keptOf(src), type: "image", sticker: true, nt, asset: a.id, name: pieceName(nt), x, y, w, fit: "free", opacity: 1 } as Layer;
        return change((q) => { q.layers = (q.layers || []).map((l) => (l.id === src.id ? nl : l)); });
      }
      if (typeof at?.y === "number") y = Math.max(h / 2, Math.min(1 - h / 2, at.y)); // 미리보기에 놓으면 그 높이
      dropAt.current = at && { t: at.t, track: at.track };
      addLayer({ type: "image", sticker: true, nt, asset: a.id, name: pieceName(nt), x, y, w, fit: "free", opacity: 1 } as Omit<Layer, "id" | "from" | "to">, false);
      say(`${kind === "top" ? "소제목을" : kind === "bar" ? "뉴스 자막을" : "이름표를"} ${at ? "놓은" : "재생 막대"} 자리에 넣었어요`);
    } catch (e) { say(errText(e)); }
  };
  /** 소제목·이름표 고치기 — 글자 크기는 그대로, 왼쪽 끝을 지킨다 */
  const editPiece = (id: string, patch: Partial<NewsPiece>, first = true) => {
    const l0 = (pref.current.layers || []).find((x) => x.id === id);
    if (!l0?.nt || !b.lib.saveImage) return;
    const nt = { ...l0.nt, ...patch };
    // 템플릿을 바꾸면 그 디자인의 글꼴·색으로 (글자 크기만 지킨다) — 말풍선 고르기와 같다
    if ("tpl" in patch && patch.tpl !== l0.nt.tpl) nt.looks = Object.fromEntries(Object.entries(l0.nt.looks || {}).filter(([, v]) => v?.size).map(([x, v]) => [x, { size: v!.size }]));
    if (!(nt.part === "top" ? `${nt.h1 || ""}${nt.h2 || ""}` : `${nt.text || ""}${nt.body || ""}`).trim()) return say("글자를 한 글자 이상 써 주세요");
    change((p) => { const l = (p.layers || []).find((x) => x.id === id); if (l) { l.nt = nt; l.name = pieceName(nt); } }, first);
    window.clearTimeout(pieceTimer.current[id]); // 막대를 끄는 동안은 멈췄을 때 한 번만 그린다
    pieceTimer.current[id] = window.setTimeout(() => void drawPiece(id), 150);
  };
  const drawPiece = async (id: string) => {
    const nt = (pref.current.layers || []).find((x) => x.id === id)?.nt, key = JSON.stringify(nt);
    if (!nt) return;
    try {
      await Promise.all([tplOf(nt.tpl)?.r1.look.font, tplOf(nt.tpl)?.r2.look.font, ...Object.values(nt.looks || {}).map((k) => k?.font)].map((x) => Promise.resolve(loadFont(x)).catch(() => {})));
      const im = await pieceImg(nt, pref.current.ratio);
      if (!im) return;
      const a = await ensureAsset(await b.lib.saveImage!(pref.current.dir, im.url, "뉴스자막_" + (nt.part === "top" ? "소제목" : "이름표")));
      change((p) => {
        const l = (p.layers || []).find((x) => x.id === id), a0 = l?.asset ? p.assets[l.asset] : undefined;
        if (!l || JSON.stringify(l.nt) !== key) return; // 그리는 동안 또 바꿨다
        const [W, H] = RATIO_SIZE[p.ratio] || RATIO_SIZE["16:9"], w0 = l.w ?? 0.35;
        const w = a0?.width ? w0 * (im.cw / a0.width) : w0, hOf = (ww: number, aw: number, ah: number) => (ww * W * ah) / aw / H;
        if (!l.kf?.length) {
          l.x = (l.x ?? 0.5) + (typeof nt.at === "number" ? (im.box.x - nt.at) * (w / im.box.w) : (w - w0) / 2);
          if (a0?.width && a0.height) l.y = (l.y ?? 0.5) + ((hOf(w, im.cw, im.h) - hOf(w0, a0.width, a0.height)) / 2) * (nt.part === "top" ? 1 : -1);
        }
        l.nt = { ...nt, at: im.box.x }; l.w = w; l.asset = a.id;
      }, false);
    } catch (e) { say(errText(e)); }
  };
  /** 소제목·이름표 [기본] — 말풍선처럼 글·글꼴·크기·색 (2026-12-25 사장님 "뉴스 소제목도 그렇게 기본이 나오고 조절되게") */
  const pieceBasicEl = (l: Layer, transform: React.ReactNode) => {
    const nt = l.nt!, top2 = nt.part === "top", k: PieceLine = top2 ? (pieceLine === "h2" ? "h2" : "h1") : pieceLine === "name" || pieceLine === "sub" ? pieceLine : nt.body?.trim() ? "sub" : "name", lk = pieceLook(nt, k);
    const put = (pt: Record<string, unknown>, first = true) => { const now = (pref.current.layers || []).find((x) => x.id === l.id)?.nt || nt; editPiece(l.id, { looks: { ...(now.looks || {}), [k]: { ...(now.looks?.[k] || {}), ...pt } } }, first); };
    const val = (x: PieceLine) => (x === "name" ? nt.text : x === "sub" ? nt.body : nt[x]) || "";
    const fake = { ...lookToLayer(lk as Partial<SubLook>), id: `${l.id}:${k}`, type: "text", text: val(k) } as Layer;
    const fields = (top2 ? (["h1", "h2"] as const) : (["name", "sub"] as const)).map((x) => ({
      id: x, label: { h1: "윗줄", h2: "아랫줄", name: "이름표", sub: "글자" }[x], value: val(x), rows: x === "sub" ? 2 : 1, on: k === x, focus: () => setPieceLine(x),
      set: (t: string) => { if (x === "sub") return editPiece(l.id, { body: t.trim() }); const v = t.replace(/\s*\n\s*/g, " ").trim(); editPiece(l.id, x === "name" ? { text: v } : { [x]: v }); },
    }));
    return <TlTextBasic key={l.id} l={fake} fields={fields} patch={(pt, f = true) => put(layerToLook(pt), f)} transform={transform}
      onLook={(x) => { const { size: _s, ...rest } = x as Record<string, unknown>; void _s; put(rest); }} onSave={() => saveTextLook(lk as unknown as Record<string, unknown>)}
      sizeRow={<SlimRow label="글꼴 크기" value={lk.size ?? 100} min={40} max={260} step={5} unit="%" onChange={(v, f) => put({ size: v }, f)} />} />;
  };
  /** 캡션 [뉴스] 칸 — 이름표도 한 벌로 (이름표 글을 일부러 비웠으면 그대로) */
  const newsTabEl = (on: boolean) => {
    const v = newsView();
    return <NewsTab sub={{ on, band: v?.band || "", ok: newsRatioOk(project.ratio), set: (x) => putNewsSub(x === null ? null : { band: x, ...(v?.nameOff ? {} : { name: true, nameText: v?.nameText?.trim() || "이름" }) }) }} />;
  };
  const padBox = (el: React.ReactNode, top?: React.ReactNode) => <div style={{ padding: "4px 16px 16px" }}>{top}{el}</div>;
  /** 자막 막대 속성 — [캡션(AI 보이스만) · 텍스트 · 애니메이션 · 트래킹 · 텍스트에서 음성으로] */
  const subPropsEl = (it: (typeof flat.items)[number], key: string, many: string, close: () => void) => {
    const c = it.clip, cap = isCaption(c), news = newsOn(project) && !newsPlain(project, c.id), st = subNow();
    const sc = subTextOf(it);
    const look = lookToLayer(st as Partial<SubLook>);
    const plainL = { ...look, id: c.id, type: "text", text: sc?.text || "", outlineWidth: st.outlineWidth ?? 3, bold: st.bold ?? true } as Layer;
    // 하단 뉴스 자막 — 같은 칸에서 띠 안 글자 모양을 고친다 (2026-12-25)
    const nv = news ? newsView() : undefined, np: "name" | "sub" = pieceLine === "name" ? "name" : "sub", nk = nv ? newsLookOf(nv, np) : undefined;
    const fake = nk ? { align: "left", ...lookToLayer(nk as Partial<SubLook>), id: c.id, type: "text", text: (np === "name" ? nv?.name && nv.nameText : sc?.text) || "" } as Layer : plainL;
    const newsLook = (pt: Record<string, unknown>) => { if (nv) setNewsScoped({ ...nv, looks: { ...(nv.looks || {}), [np]: { ...(nv.looks?.[np] || {}), ...pt } as TextLook } }, true); };
    const capText = (t: string) => actions.editSub(c.id, sc && "merge" in sc && sc.merge ? sc.merge(t) : t);
    const capFields = nv ? [
      { id: "name", label: "이름표", value: (nv.name && nv.nameText) || "", rows: 1, on: np === "name", focus: () => setPieceLine("name"), set: (t: string) => { const v = t.replace(/\s*\n\s*/g, " ").trim(); setNewsScoped({ ...nv, name: Boolean(v), nameText: v, nameOff: !v }, true); } },
      { id: "sub", label: "글자", value: sc?.text || "", rows: 2, on: np === "sub", focus: () => setPieceLine("sub"), set: capText },
    ] : undefined;
    const rows = cap ? flat.items.filter((x) => isCaption(x.clip)).map((x, i) => ({ id: x.clip.id, n: i + 1, text: typeof x.clip.subText === "string" ? x.clip.subText : clipText(x.clip) })) : [];
    const applyAll = (
      <label style={{ display: "flex", alignItems: "center", gap: 7, minHeight: 32, marginBottom: 6, paddingBottom: 6, borderBottom: `1px solid ${C.line}`, fontSize: 12.5, fontWeight: 600, color: C.text, cursor: "pointer" }}>
        <input type="checkbox" checked={!subSel} onChange={(e) => setSubMode(e.target.checked ? "all" : "sel")} style={{ width: 15, height: 15, margin: 0, accentColor: C.sel, cursor: "pointer" }} />
        {cap ? "모든 주요 캡션에 적용" : "모든 메인 자막에 적용"}
      </label>
    );
    const groups = [
      ...(cap ? [{ id: "cap", label: "캡션", tabs: [{ id: "c", label: "캡션", node: (
        <CaptionList rows={rows} cur={c.id} onText={(id, t) => actions.editSub(id, t)}
          onPick={(id) => { const x = flat.items.find((y) => y.clip.id === id); setSubLineSel(null); setPicks([{ kind: "sub", id }]); if (x) player.current?.seek(x.start + 0.01); }} />
      ) }] }] : []),
      { id: "text", label: "텍스트", tabs: [
        { id: "basic", label: "기본", node: (
          <TlTextBasic l={fake} fields={capFields} lines={{ v: nv ? nv.lines : st.maxLines === 1 || (!st.maxLines && st.length === "short") ? 1 : 2, set: setSubLines }} patch={(pt, f = true) => nv ? newsLook(layerToLook(pt)) : applySub(layerToLook(pt) as Partial<Project["settings"]["subtitle"]>, f)}
            onText={capText} onLook={(lk) => { if (nv && np === "name") { const { size: _s, ...rest } = lk as Record<string, unknown>; void _s; return newsLook(rest); } applyPreset(lk); leaveNews(false); }}
            leading={nv ? undefined : { v: st.leading ?? 1.25, set: (v, f) => applySub({ leading: v }, f) }} onSave={() => saveTextLook((nk || st) as unknown as Record<string, unknown>)}
            top={applyAll}
            sizeRow={nv ? <SlimRow label="글꼴 크기" value={nk?.size ?? 100} min={40} max={260} step={5} unit="%" onChange={(v) => newsLook({ size: v })} /> : xfSec({ kind: "sub", id: c.id }, it.start, it.start + it.dur, { onlyScale: true, sizeLabel: "글꼴 크기" })}
            transform={nv ? null : <>{xfSec({ kind: "sub", id: c.id }, it.start, it.start + it.dur, { sizeLabel: "확대", noOpacity: true })}{xfSec({ kind: "sub", id: c.id }, it.start, it.start + it.dur, { title: "혼합", onlyOpacity: true })}</>} />
        ) },
        { id: "bubble", label: "말풍선", node: <BubbleGrid top={applyAll} value={news ? undefined : st.bubble} onPick={(id) => { applySub(layerToLook(bubblePatch(plainL, id, 3)) as Partial<Project["settings"]["subtitle"]>, true); leaveNews(false); }} onSave={() => saveTextLook(st as unknown as Record<string, unknown>)} /> },
        { id: "news", label: "뉴스", node: padBox(newsTabEl(news), applyAll) },
        { id: "head", label: "소제목", node: padBox(<NewsTab show="head" onAdd={(part, band, tpl) => void addPiece(part, band, tpl)} />) },
      ] },
      { id: "anim", label: "애니메이션", tabs: [{ id: "a", label: "애니메이션", node: embed("subanim", true), embed: true }] },
      trackGrp({ kind: "sub", id: c.id }, it.start, it.start + it.dur),
      ttsGrp(cap, Boolean(sc?.text.trim()), c.voiceId),
    ];
    return <PropsFrame key={key} title={`${cap ? "캡션" : "메인텍스트"} · 클립 ${flat.items.indexOf(it) + 1}${many}`} icon="sub" onClose={close} tabs={[]} groups={groups} initGroup={groups.some((g) => g.id === subGrp) ? subGrp : groups[0].id} onGroup={setSubGrp} />;
  };
  const tlPropsEl = () => {
    const pk = picks[0];
    const its = flat.items;
    const many = picks.length > 1 ? ` 외 ${picks.length - 1}개` : "";
    if (!pk) return <PropsFrame key="proj" title="프로젝트" icon="adjust" tabs={[]} initGroup="proj" groups={[{ id: "proj", label: "프로젝트", tabs: [{ id: "all", label: "전체 편집", node: wholeEditEl(), embed: true }] }, { id: "info", label: "세부 정보", tabs: [{ id: "i", label: "세부 정보", node: infoEl(), embed: true }] }]} />; // 아무것도 안 골랐을 때 — 캡컷 [프로젝트 · 전체 편집]처럼 (2026-12-24 사장님)
    const close = () => setPicks([]);
    if (pk.kind === "layer") {
      const l = (project.layers || []).find((x) => x.id === pk.id);
      const r = l ? layerRange(project, l, its) : null;
      if (!l || !r) return <PropsFrame key="none" title="속성" icon="adjust" tabs={[]} empty />;
      // 뉴스 자막 막대 = 메인텍스트 — 사진 올리기 속성 말고 메인텍스트 속성 (2026-12-24 사장님 "자막을 선택하면 자막에 대한것이 속성에 나와야")
      if (l.news) {
        const nit = its.find((x) => x.clip.id === l.from);
        if (!nit) return <PropsFrame key="none" title="속성" icon="adjust" tabs={[]} empty />;
        return subPropsEl(nit, "n" + l.id, many, close);
      }
      const vid = Boolean(l.asset && project.assets[l.asset]?.kind === "video");
      const full = l.fit === "cover" || l.fit === "contain";
      const timeSec = (
        <Sec title="시간">
          <TimeBox s={r.s} e={r.e} total={flat.total} onChange={(s, e, f) => layersMove([{ id: l.id, s, e }], f)} />
        </Sec>
      );
      if (l.type === "music" || l.type === "sfx") {
        const basic = (
          <>
            <AudioTab vol={volUi({ kind: "layer", id: l.id }, l, r.s, r.e, l.type === "music" ? 0.15 : 0.8)} on={!l.muted} onToggle={() => updateLayer(l.id, { muted: !l.muted || undefined })}
              onReset={() => change((p) => { const x = (p.layers || []).find((y2) => y2.id === l.id); if (x) { delete x.volume; delete x.volKf; delete x.muted; delete x.fadeIn; delete x.fadeOut; } })}
              fade={l.type === "music" ? fadeUi({ kind: "layer", id: l.id }, l, r.e - r.s) : undefined} proc={l.type === "music" && l.file ? soundUi({ kind: "layer", id: l.id }, l.proc?.set || {}) : undefined} />
            {l.type === "music" && <Sec title="시작 지점"><SlimRow label="시작" value={l.offset ?? 0} min={0} max={Math.max(60, Math.ceil(l.offset ?? 0))} step={0.5} digits={1} unit="초" onChange={(v, f) => change((p) => { const x = (p.layers || []).find((y2) => y2.id === l.id); if (x) x.offset = v; }, f)} /></Sec>}
            {l.type === "music" && (
              <Sec title="목소리 나올 때 줄이기">
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
                  {([["off", "끄기"], ["low", "조금"], ["mid", "반쯤"], ["high", "많이"]] as const).map(([v, t]) => <Chip key={v} on={(l.duck || "mid") === v} onClick={() => updateLayer(l.id, { duck: v, duckVol: undefined })}>{t}</Chip>)}
                </div>
              </Sec>
            )}
            {l.type === "music" && (
              <Sec title="음악이 짧으면 반복">
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
                  <Chip on={l.loop !== false} onClick={() => updateLayer(l.id, { loop: true })}>반복</Chip>
                  <Chip on={l.loop === false} onClick={() => updateLayer(l.id, { loop: false })}>한 번만</Chip>
                </div>
              </Sec>
            )}
            {timeSec}
          </>
        );
        return <PropsFrame key={l.id} title={`${l.type === "music" ? "배경 음악" : "효과음"} · ${layerTitle(l)}${many}`} icon={l.type === "music" ? "music" : "bell"} onClose={close} tabs={[]} initGroup="audio"
          groups={[{ id: "audio", label: "오디오", tabs: [{ id: "basic", label: "기본", node: basic }, ...(l.type === "music" && l.file ? [{ id: "vfx", label: "음성 변조기", node: <VoiceTab proc={soundUi({ kind: "layer", id: l.id }, l.proc?.set || {})} /> }] : [])] }]} />;
      }
      // 텍스트 — 캡컷처럼 글·글꼴·패턴·색·정렬·스타일·변형·획·배경·글로우·그림자를 한 칸에 (2026-12-24 사장님)
      const textBasic = l.type === "text" ? (
        <>
          <TlTextBasic l={l} patch={(pt, f = true) => change((p) => { const x = (p.layers || []).find((y2) => y2.id === l.id); if (x) Object.assign(x, pt); }, f)}
            onSave={() => saveTextLook(layerToLook(l))}
            sizeRow={xfSec({ kind: "layer", id: l.id }, r.s, r.e, { onlyScale: true, sizeLabel: "글꼴 크기" })}
            transform={<>{xfSec({ kind: "layer", id: l.id }, r.s, r.e, { sizeLabel: "확대", noOpacity: true })}{xfSec({ kind: "layer", id: l.id }, r.s, r.e, { title: "혼합", onlyOpacity: true })}</>} />
          {timeSec}
        </>
      ) : null;
      // 뉴스 소제목·이름표 (2026-12-25)
      if (l.nt) return <PropsFrame key={l.id} title={`${layerName(l)} · ${layerTitle(l)}${many}`} icon="text" onClose={close} tabs={[]} initGroup="text"
        groups={[
          { id: "text", label: "텍스트", tabs: [
            { id: "basic", label: "기본", node: <>{pieceBasicEl(l, <>{xfSec({ kind: "layer", id: l.id }, r.s, r.e, { sizeLabel: "확대", noOpacity: true })}{xfSec({ kind: "layer", id: l.id }, r.s, r.e, { title: "혼합", onlyOpacity: true })}</>)}{timeSec}</> },
            { id: "bubble", label: "말풍선", node: <BubbleGrid onPick={(id, sample) => pieceToText(l, id, sample)} /> },
            { id: "news", label: "뉴스", node: padBox(l.nt.part === "name" ? <NewsTab piece={{ nt: l.nt, set: (x) => editPiece(l.id, x) }} /> : <NewsTab onAdd={(part, band, tpl) => void addPiece(part, band, tpl, l.id)} />) },
            { id: "head", label: "소제목", node: padBox(l.nt.part === "top" ? <NewsTab piece={{ nt: l.nt, set: (x) => editPiece(l.id, x) }} /> : <NewsTab show="head" onAdd={(part, band, tpl) => void addPiece(part, band, tpl, l.id)} />) },
          ] },
          { id: "anim", label: "애니메이션", tabs: [{ id: "a", label: "애니메이션", node: embed("anim", true), embed: true }] },
          trackGrp({ kind: "layer", id: l.id }, r.s, r.e),
          ttsGrp(false, Boolean(newsMain(l.nt) || l.nt.text?.trim())),
        ]} />;
      const gspec = isSticker(l) && !(l.stk && isTplStyle(l.stk.style)) ? stickerSpecOf(l) : null;
      const basic = textBasic || (
        <>
          {gspec && !l.pic && <GfxText key={"g" + l.id} text={gspec.text || ""} ok onText={(t) => stickerText(l.id, t)} />}
          {l.stk && !l.pic && isTplStyle(l.stk.style) && <div style={{ zoom: 0.84 } as React.CSSProperties}><TemplateFields key={l.id + l.stk.text + (l.stk.color || "")} style={l.stk.style} text={l.stk.text} color={l.stk.color} onSave={(t: string, c?: string) => templateText(l.id, t, c)} /></div>}
          {xfSec({ kind: "layer", id: l.id }, r.s, r.e, { sizeLabel: "확대", noOpacity: true, uni: l.type === "image" && !l.stk })}
          {xfSec({ kind: "layer", id: l.id }, r.s, r.e, { blend: true })}
          {l.type === "image" && (
            <Sec title="화면">
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {([["free", "직접 크기"], ["contain", "비율 유지"], ["cover", "잘라서 채우기"]] as const).map(([v, t]) => <Chip key={v} on={(l.fit || "free") === v} onClick={() => change((p) => {
                  const i = (p.layers || []).findIndex((y2) => y2.id === l.id), x = p.layers?.[i];
                  if (!x) return;
                  if (v === "free") { p.layers![i] = unfit(p, x); return; }
                  const kf = kfClearProps(x.kf, ["x", "y", "s", "r"]), nx: Layer = { ...x, fit: v, kf, trk: undefined };
                  p.layers![i] = kf?.length ? unfit(p, nx) : nx; // 불투명도 점이 있으면 그 크기 그대로 직접 크기로 (점이 살아 있게)
                })}>{t}</Chip>)}
              </div>
              <div style={{ display: "flex", gap: 4, marginTop: 5 }}>
                <Chip on={Boolean(l.flipX)} onClick={() => updateLayer(l.id, { flipX: !l.flipX || undefined })}><Icon name="flipH" size={13} />좌우 반전</Chip>
                <Chip on={Boolean(l.flipY)} onClick={() => updateLayer(l.id, { flipY: !l.flipY || undefined })}><Icon name="flipV" size={13} />상하 반전</Chip>
              </div>
            </Sec>
          )}
          {l.type === "image" && !l.stk && moreSec({ kind: "layer", id: l.id }, l.asset, r.e - r.s)}
          {timeSec}
        </>
      );
      // 텍스트 — 캡컷처럼 큰 분류 [텍스트 | 애니메이션], 텍스트 안에 [기본 | 더 보기] (2026-12-24 사장님 "카테고리를 똑같이")
      if (l.type === "text") return <PropsFrame key={l.id} title={`${layerName(l)} · ${layerTitle(l)}${many}`} icon={layerIcon(l)} onClose={close} tabs={[]} initGroup="text"
        groups={[
          { id: "text", label: "텍스트", tabs: [{ id: "basic", label: "기본", node: basic }, { id: "bubble", label: "말풍선", node: <BubbleGrid value={l.bubble} onPick={(id, sample) => updateLayer(l.id, { ...bubblePatch(l, id, 4), ...(id && isSampleText(l.text) ? { text: sample } : {}) })} onSave={() => saveTextLook(layerToLook(l))} /> }, { id: "news", label: "뉴스", node: padBox(<NewsTab onAdd={(part, band, tpl) => void addPiece(part, band, tpl, l.id)} />) }, { id: "head", label: "소제목", node: padBox(<NewsTab show="head" onAdd={(part, band, tpl) => void addPiece(part, band, tpl, l.id)} />) }] },
          { id: "anim", label: "애니메이션", tabs: [{ id: "a", label: "애니메이션", node: embed("anim", true), embed: true }] },
          trackGrp({ kind: "layer", id: l.id }, r.s, r.e),
          ttsGrp(false, Boolean((l.text || "").trim())),
        ]} />;
      // 그래픽·사진·올린 영상도 캡컷처럼 큰 분류로 — 텍스트 편집(브루식) 칸은 쓰지 않는다 (2026-12-25 사장님 "그래픽 적용범위 이런거 필요 없어 · 이런 것은 브루버전이야")
      const gfx = isSticker(l);
      const shapeTab = { id: "shape", label: "모양", node: <div>{full ? <div style={{ fontSize: 12.5, color: C.dim }}>[기본 › 화면]에서 [직접 크기]로 두면 모양을 고를 수 있어요.</div> : <ShapePicker value={l} onChange={(pt) => updateLayer(l.id, pt)} C={C as unknown as Record<string, string>} FONT={FONT} />}</div> };
      return <PropsFrame key={l.id} title={vid ? `영상 올리기 · ${project.assets[l.asset!]?.name || "영상"}${many}` : `${gfx ? (l.pic || !l.stk ? "스티커" : "글자 카드") : layerName(l)} · ${layerTitle(l)}${many}`} icon={vid ? "video" : layerIcon(l)} onClose={close} tabs={[]} initGroup="main"
        groups={[
          { id: "main", label: gfx ? (l.pic || !l.stk ? "스티커" : "글자 카드") : vid ? "동영상" : "사진", tabs: [{ id: "basic", label: "기본", node: basic }, ...(l.stk ? [] : fxTabs({ kind: "layer", id: l.id }, project.assets[l.asset!], r.s, r.e, <Sec title="모양·테두리" open={Boolean(l.shape || l.shapeLine)}>{shapeTab.node}</Sec>))] },
          ...(vid ? [{ id: "audio", label: "오디오", tabs: [{ id: "basic", label: "기본", node: (
            <AudioTab vol={volUi({ kind: "layer", id: l.id }, l, r.s, r.e)} on={!l.muted} onToggle={() => updateLayer(l.id, { muted: !l.muted || undefined })}
              onReset={() => change((p) => { const x = (p.layers || []).find((y2) => y2.id === l.id); if (x) { delete x.volume; delete x.volKf; delete x.muted; delete x.fadeIn; delete x.fadeOut; } })}
              fade={fadeUi({ kind: "layer", id: l.id }, l, r.e - r.s)} proc={project.assets[l.asset!]?.hasAudio ? procUi({ kind: "layer", id: l.id }, l.asset!) : undefined}>
              <Sec title="영상 시작"><SlimRow label="시작" value={l.vs || 0} min={0} max={Math.max(1, project.assets[l.asset!]?.duration || 1)} step={0.1} digits={1} unit="초" onChange={(v, f) => change((p) => { const x = (p.layers || []).find((y2) => y2.id === l.id); if (x) x.vs = v || undefined; }, f)} /></Sec>
            </AudioTab>
          ) }, ...(project.assets[l.asset!]?.hasAudio ? [{ id: "vfx", label: "음성 변조기", node: <VoiceTab proc={procUi({ kind: "layer", id: l.id }, l.asset!)} /> }] : [])] }, animGrp({ kind: "layer", id: l.id }, r.e - r.s, project.assets[l.asset!]?.thumb || "")] : [{ id: "anim", label: "애니메이션", tabs: [{ id: "a", label: "애니메이션", node: embed("anim", true), embed: true }] }]),
          trackGrp({ kind: "layer", id: l.id }, r.s, r.e),
          ...(l.stk || gfx || /\.gif$/i.test(project.assets[l.asset!]?.path || "") ? [] : [adjGrp({ kind: "layer", id: l.id }, project.assets[l.asset!] || {}, r.s, r.e), styleGrp({ kind: "layer", id: l.id }, project.assets[l.asset!]?.thumb || project.assets[l.asset!]?.url || "")]),
        ]} />;
    }
    const it = its.find((x) => x.clip.id === pk.id);
    if (!it) return <PropsFrame key="none" title="속성" icon="adjust" tabs={[]} empty />;
    const c = it.clip;
    const n = its.indexOf(it) + 1;
    if (pk.kind === "trans") return <PropsFrame key={"t" + c.id} title={`화면전환 · 클립 ${n - 1} → ${n}`} icon="transition" onClose={close} tabs={[{ id: "t", label: "효과", node: embed("trans", true), embed: true }]} />; // 안쪽 머리는 뺀다 (제목이 두 번 보였다)
    if (pk.kind === "sub") return subPropsEl(it, "s" + c.id, many, close);
    // 클립 — 캡컷처럼 큰 탭 [동영상 · 오디오 · 속도 · 조정] 한 칸 (2026-12-24 사장님 "동영상 오디오 같이 넣어줘", 소리 줄을 눌러도 같은 칸의 [오디오])
    const a = project.assets[c.visual?.asset || (c.type !== "voice" ? c.src?.asset || "" : "")];
    const hasVoice = c.type === "voice" || Boolean(c.voice);
    const srcVid = c.type !== "voice" ? Boolean(c.src && isVid(c.src.asset)) : Boolean(c.visual?.asset && isVid(c.visual.asset));
    const videoBasic = (
      <>
        {a && xfSec({ kind: "clip", id: c.id }, it.start, it.start + it.dur, { sizeLabel: "확대", noOpacity: true, uni: true })}
        {a && xfSec({ kind: "clip", id: c.id }, it.start, it.start + it.dur, { blend: true })}
        {a && (
          <Sec title="화면">
            {/* 같은 폭 3칸 — 단추 크기가 들쭉날쭉하지 않게 (2026-12-24 "언발란스") */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5 }}>
              {([["contain", "비율 유지"], ["cover", "잘라서 채우기"], ["blur", "흐린 배경"]] as const).map(([v, t]) => <Chip key={v} on={!c.box && (c.fill || project.settings.fill) === v} onClick={() => clipFit(c.id, v)}>{t}</Chip>)}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5, marginTop: 5 }}>
              <Chip on={Boolean(c.flipX)} onClick={() => clipFlip(c.id, "x")}><Icon name="flipH" size={13} />좌우 반전</Chip>
              <Chip on={Boolean(c.flipY)} onClick={() => clipFlip(c.id, "y")}><Icon name="flipV" size={13} />상하 반전</Chip>
            </div>
          </Sec>
        )}
        {a && moreSec({ kind: "clip", id: c.id }, c.visual?.asset || c.src?.asset, it.dur)}
        {!a && <div style={{ padding: 16, fontSize: 12, color: C.dim }}>화면이 없는 클립이에요. 왼쪽 사진·영상을 이 클립에 끌어 놓으세요.</div>}
      </>
    );
    // 영상은 영상 클립, AI 목소리는 AI 목소리 클립 — 속성도 따로 (2026-12-24 사장님 "영상은 영상클립", AI 목소리 칸 X 표시)
    const vidOff = c.type === "voice" ? !(c.visualVolume || 0) : Boolean(c.muted);
    const ctg = { kind: "clip" as const, id: c.id }, aid = c.visual?.asset || c.src?.asset || "", own = c.type !== "voice", said = own && c.src ? c.src.asset : aid;
    const procOk = Boolean(project.assets[said]?.hasAudio) && said === aid; // 화면을 바꾼 클립의 원본 소리는 파일을 바꿔 끼울 수 없다
    const clearSnd = () => change((p) => { const x = findClip(p, c.id)?.clip; if (x) { delete x.volume; delete x.volKf; delete x.muted; delete x.fadeIn; delete x.fadeOut; } });
    const audioBasic = (
      <AudioTab vol={own ? volUi(ctg, c, it.start, it.start + it.dur) : { v: c.visualVolume || 0, tau: null, onV: (v, first) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.visualVolume = v || undefined; }, first) }}
        on={!vidOff} onToggle={() => change((p) => { const x = findClip(p, c.id)?.clip; if (!x) return; if (x.type === "voice") x.visualVolume = x.visualVolume ? undefined : 1; else x.muted = !x.muted || undefined; })}
        onReset={own ? clearSnd : () => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.visualVolume = 1; })} fade={own ? fadeUi(ctg, c, it.dur) : undefined} proc={procOk ? procUi(ctg, aid) : undefined} />
    );
    const voiceIds = its.filter((x) => x.clip.type === "voice" && x.clip.voice?.file).map((x) => x.clip.id), voiceProc = soundUi(ctg, c.voice?.proc?.set || {}, voiceIds);
    const voiceBasic = (
      <AudioTab vol={volUi(ctg, c, it.start, it.start + it.dur)} on={!c.muted} onToggle={() => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.muted = !x.muted || undefined; })} onReset={clearSnd} fade={fadeUi(ctg, c, it.dur)} proc={c.voice?.file ? voiceProc : undefined}>
        {/* 목소리 바꾸기는 탭 대신 단추 — 설정 창이 떠서 탭 안에 두면 닫아도 다시 떴다 (2026-12-24 "목소리바꾸기도 이상해") */}
        {Boolean(c.voice) && <div style={{ padding: "14px 16px" }}><Chip onClick={() => { setSelected([c.id]); setPanel("voice"); }}><Icon name="voice" size={13} />목소리 바꾸기</Chip></div>}
      </AudioTab>
    );
    const setSpd = (fn: (x: Clip) => void, first = true) => change((p) => { for (const id of fitTargets(c.id)) { const x = findClip(p, id)?.clip; if (x && x.type !== "voice" && x.src) fn(x); } }, first);
    if (pk.kind === "voice" && hasVoice) {
      const vGroups = [
        { id: "audio", label: "오디오", tabs: [{ id: "basic", label: "기본", node: voiceBasic }, ...(c.voice?.file ? [{ id: "vfx", label: "음성 변조기", node: <VoiceTab proc={voiceProc} /> }] : [])] },
        ...(c.voice ? [{ id: "speed", label: "속도", tabs: [{ id: "basic", label: "표준", node: <Sec title="속도"><SlimRow label="AI 목소리" value={speedOf(c, project.settings)} min={0.5} max={2} step={0.05} digits={2} unit="배" onChange={(v, f) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.speed = +v.toFixed(2); }, f)} /><PitchRow c={c} set={(fn, f = true) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) fn(x); }, f)} /></Sec> }] }] : []),
      ];
      return <PropsFrame key={"v" + c.id} title={`AI 목소리 · 클립 ${n}${many}`} icon="voice" onClose={close} tabs={[]} groups={vGroups} initGroup="audio" />;
    }
    const speedBasic = (
      <Sec title="길이">
        <div style={{ marginTop: 4 }}><TimeBox s={it.start} e={it.start + it.dur} total={flat.total} lenOnly onChange={(s2, e2, f) => setClipLength(c.id, e2 - s2, f)} /></div>
      </Sec>
    );
    // 모양 (동그라미·둥근 네모 등) — 캡컷 마스크처럼. 고른 클립 모두에 (2026-12-24 사장님 "카메라에서 모양은 수정이 안되나?")
    const setShapeTl = (patch: ShapeLook) => change((p) => {
      for (const id of fitTargets(c.id)) {
        const x = findClip(p, id)?.clip;
        if (!x) continue;
        if (!x.box) x.box = { ...(player.current?.visualBox?.(id) || { x: 0.5, y: 0.5, w: 1 }) };
        Object.assign(x, patch);
        for (const k of ["shape", "shapeLine", "shapeColor", "shapeShadow"] as const) if (x[k] === undefined) delete x[k];
      }
    });
    const shapeBasic = c.kf?.length
      ? <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>키프레임을 쓴 화면이에요. 키프레임을 지우면 모양을 고를 수 있어요.</div>
      : <div><ShapePicker value={c} onChange={setShapeTl} C={C as unknown as Record<string, string>} FONT={FONT} /></div>;
    const groups = [
      { id: "video", label: a?.kind === "image" ? "사진" : "동영상", tabs: [{ id: "basic", label: "기본", node: videoBasic }, ...(a ? fxTabs({ kind: "clip", id: c.id }, a, it.start, it.start + it.dur, <Sec title="모양·테두리" open={Boolean(c.shape || c.shapeLine)}>{shapeBasic}</Sec>) : [])] },
      ...(srcVid ? [{ id: "audio", label: "오디오", tabs: [{ id: "basic", label: "기본", node: audioBasic }, ...(procOk ? [{ id: "vfx", label: "음성 변조기", node: <VoiceTab proc={procUi(ctg, aid)} /> }] : [])] }] : []),
      ...(own && c.src && isVid(c.src.asset) ? [{ id: "speed", label: "속도", tabs: [
        { id: "basic", label: "표준", node: <SpeedTab c={c} set={setSpd} /> },
        { id: "curve", label: "곡선", node: <CurveTab c={c} set={setSpd} tau={time >= it.start && time <= it.start + it.dur ? time - it.start : null} /> },
        ...(srcVid ? [{ id: "sfx", label: "속도 효과", node: <SpeedFxTab fx={c.fx} set={(pt) => fxSet(ctg, pt)} thumb={a?.thumb || ""} /> }] : []),
      ] }] : [{ id: "speed", label: "길이", tabs: [{ id: "basic", label: "길이", node: speedBasic }] }]),
      ...(a ? [animGrp(ctg, it.dur, a.thumb || (a.kind === "image" ? a.url : ""))] : []),
      ...(a?.kind === "video" ? [trackGrp(ctg, it.start, it.start + it.dur)] : []),
      ...(a ? [adjGrp(ctg, a, it.start, it.start + it.dur), styleGrp(ctg, a.thumb || (a.kind === "image" ? a.url : ""))] : []),
    ];
    const audioPick = pk.kind === "voice" || pk.kind === "src";
    return <PropsFrame key={(audioPick ? "a" : "c") + c.id} title={`클립 ${n} · ${a?.name || "화면"}${many}`} icon={audioPick ? (pk.kind === "voice" ? "voice" : "mic") : a?.kind === "image" ? "image" : "video"} onClose={close}
      tabs={[]} groups={groups} initGroup={audioPick && srcVid ? "audio" : "video"} />;
  };
  /** 위 메뉴 (파일·편집·클립·트랙·보기) */
  const TL_MENUS: { id: string; label: string; items: ([string, string, () => void] | "|")[] }[] = [
    { id: "file", label: "파일", items: [["새로 만들기", "", goNew], ["프로젝트 열기", "", goOpen], "|", ["저장", "Ctrl+S", () => void saveNow()], ["다른 이름으로 저장", "", askSaveAs], "|", ["내보내기", "", () => setDialog("export")]] },
    { id: "edit", label: "편집", items: [["되돌리기", "Ctrl+Z", undo], ["다시 하기", "Ctrl+Y", redo], "|", ["지우기", "Delete", removePicked], ["모두 고르기", "Ctrl+A", () => setPicks([...flat.items.map((x) => ({ kind: "clip" as const, id: x.clip.id })), ...(project.layers || []).map((l) => ({ kind: "layer" as const, id: l.id }))])]] },
    { id: "clip", label: "클립", items: [["재생 막대 자리에서 나누기", "Ctrl+B", splitPicked], ["앞 지우기", "Q", () => trimPicked("l")], ["뒤 지우기", "W", () => trimPicked("r")], "|", ["좌우 반전", "", flipPicked], ["90도 돌리기", "", rotateSel], ["키프레임 찍기·빼기", "", toggleKey]] },
    { id: "track", label: "트랙", items: [["영상 트랙 추가", "", () => trackOp("addV", "")], ["소리 트랙 추가", "", () => trackOp("addA", "")], "|", [magnet ? "자석 끄기" : "자석 켜기", "", () => setMagnet(!magnet)]] },
    { id: "view", label: "보기", items: [...(project.editMode ? [] : [["텍스트 편집으로", "", () => setMode("text")] as [string, string, () => void]]), ["미리보기 크게", "", () => setBig(true)], ["번호표", "", () => setDialog("codes")], ["녹화 뒤 편집 방식 다시 묻기", "", () => { try { localStorage.removeItem("studioVideo.afterRec"); } catch {} say("다음 녹화부터 타임라인 편집·텍스트 편집을 다시 물어요"); }]] },
    { id: "win", label: "창", items: [[`${tlWin.props ? "✓ " : "　"}속성`, "", () => setTlWin("props")], [`${tlWin.proj ? "✓ " : "　"}자료`, "", () => setTlWin("proj")], [`${tlWin.meter ? "✓ " : "　"}오디오 미터`, "", () => setTlWin("meter")], ["　창 배치 처음대로", "", resetTlLayout]] },
  ];
  const tlTopBar = (
    <div style={{ display: "flex", alignItems: "center", gap: 2, height: 42, padding: "0 10px", background: C.panel, borderBottom: `1px solid ${C.line}`, flexShrink: 0, fontFamily: FONT }}>
      {railHidden && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("studio:rail", { detail: false }))} title="왼쪽 메뉴 보이기" style={{ width: 26, height: 24, border: `1px solid ${C.line2}`, borderRadius: 4, background: "transparent", color: C.text, fontSize: 14, fontWeight: 800, cursor: "pointer", marginRight: 4 }}>»</button>}
      <button type="button" onClick={goHome} title="처음 화면" style={{ height: 26, padding: "0 8px", border: 0, borderRadius: 4, background: "transparent", color: C.sub, fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 3 }}>
        <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}><Icon name="chevron" size={12} /></span>처음
      </button>
      <span style={{ width: 1, height: 16, background: C.line, margin: "0 4px" }} />
      {/* 메뉴는 하나로 (캡컷처럼, 2026-12-24 사장님 "캡컷처럼 단순하게") — 예전 파일·편집·클립·트랙·보기·창 항목은 그 안에 묶음으로 */}
      <div style={{ position: "relative" }} onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => setTlMenu(tlMenu ? "" : "all")}
          style={{ height: 28, padding: "0 10px", border: 0, borderRadius: 6, background: tlMenu ? C.cardHover : "transparent", color: C.text, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}>
          메뉴<Icon name="down" size={12} />
        </button>
        {tlMenu && (
          <div style={{ position: "absolute", left: 0, top: 32, zIndex: 90, width: 520, maxHeight: "70vh", overflowY: "auto", padding: 8, borderRadius: 10, background: C.card, border: `1px solid ${C.line2}`, boxShadow: "0 12px 32px rgba(0,0,0,.55)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {TL_MENUS.map((m) => (
              <div key={m.id} style={{ padding: 4 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: C.dim, padding: "2px 8px 4px" }}>{m.label}</div>
                {m.items.map((x, i) => x === "|" ? <div key={i} style={{ height: 1, background: C.line, margin: "4px 2px" }} /> : (
                  <button key={x[0]} type="button" onClick={() => { setTlMenu(""); x[2](); }}
                    style={{ width: "100%", display: "flex", alignItems: "center", padding: "5px 8px", border: 0, borderRadius: 5, background: "transparent", color: C.text, fontSize: 12, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = C.cardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                    <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x[0]}</span><span style={{ color: C.dim, fontSize: 11 }}>{x[1]}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      <span style={{ flex: 1 }} />
      {toast && <span style={{ fontSize: 11.5, color: C.text, background: C.card, border: `1px solid ${C.line2}`, padding: "3px 9px", borderRadius: 4, marginRight: 8, maxWidth: 520, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{toast}</span>}
      <span onClick={() => b.showFile(project.file || project.dir)} title={`${project.file || project.dir}\n누르면 저장된 폴더를 열어요`} style={{ fontSize: 13, fontWeight: 700, color: C.text, marginRight: "auto", maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "pointer" }}>
        {project.name}{gssMode ? ".gss" : ""}{gssMode && dirty ? <span style={{ color: "#facc15", fontWeight: 700 }}> · ● 저장 안 함</span> : ""}
      </span>
      {/* 화면 비율 단추는 플레이어 아래로 옮김 (캡컷처럼, 2026-12-24 사장님 "여기로 캡컷과 같이") */}
      <div style={{ display: "flex", border: `1px solid ${C.line2}`, borderRadius: 4, overflow: "hidden", marginRight: 8 }}>
        {([["text", EDIT_NAME.text], ["timeline", EDIT_NAME.timeline]] as const).map(([v, t]) => (
          (!project.editMode || project.editMode === v) && <button key={v} type="button" onClick={() => setMode(v)} style={{ height: 24, padding: "0 9px", border: 0, background: mode === v ? C.accent : "transparent", color: mode === v ? "#fff" : C.sub, fontSize: 11.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
        ))}

      </div>
      <button type="button" onClick={() => void saveNow()} title="저장 (Ctrl+S)" style={{ width: 28, height: 24, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line2}`, borderRadius: 4, background: "transparent", color: C.text, cursor: "pointer", marginRight: 6 }}><Icon name="save" size={14} /></button>
      <button type="button" onClick={() => setDialog("export")} style={{ height: 30, padding: "0 16px", display: "flex", alignItems: "center", gap: 5, border: 0, borderRadius: 7, background: C.accent, color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}><Icon name="export" size={13} />내보내기</button>
    </div>
  );
  /* ── 효과 컨트롤 (프리미어처럼) — 고른 것의 fx 묶음 ── */
  const setKfOf = (p: Project, tg: XfTarget, kf: Keyframe[] | undefined, base: Keyframe) => {
    if (kf?.length) unfitIn(p, tg);
    if (tg.kind === "layer") {
      const l = (p.layers || []).find((x) => x.id === tg.id);
      if (!l) return;
      if (l.type === "text" && (typeof l.x !== "number" || typeof l.y !== "number")) { l.x = base.x; l.y = base.y; }
      if (kf?.length) l.kf = kf; else delete l.kf;
      return;
    }
    const c = findClip(p, tg.id)?.clip;
    if (!c) return;
    if (tg.kind === "clip") { if (kf?.length) c.kf = kf; else delete c.kf; }
    else { if (kf?.length) c.subKf = kf; else delete c.subKf; }
  };
  const ecWatch = (tg: XfTarget, tau: number | null, props: KfProp[]) => change((p) => {
    const m = xfModel(p, tg);
    if (!m) return;
    if (props.some((q) => kfAny(m.kf, q))) return setKfOf(p, tg, kfClearProps(m.kf, props), m.base);
    if (tau === null) return;
    const cur = (m.kf?.length ? kfAt(m.kf, tau, m.base) : m.base)!;
    let kf = m.kf;
    for (const q of props) kf = kfToggleProp(kf, tau, q, cur);
    setKfOf(p, tg, kf, m.base);
  });
  const ecToggle = (tg: XfTarget, tau: number | null, props: KfProp[]) => {
    if (tau === null) return;
    change((p) => {
      const m = xfModel(p, tg);
      if (!m) return;
      const cur = (m.kf?.length ? kfAt(m.kf, tau, m.base) : m.base)!;
      const allAt = props.every((q) => kfHasAt(m.kf, q, tau));
      let kf = m.kf;
      for (const q of props) if (allAt || !kfHasAt(kf, q, tau)) kf = kfToggleProp(kf, tau, q, cur);
      setKfOf(p, tg, kf, m.base);
    });
  };
  const ecMove = (tg: XfTarget, props: KfProp[], from: number, to: number, first: boolean) => change((p) => {
    const m = xfModel(p, tg);
    if (m) setKfOf(p, tg, kfMoveProps(m.kf, props, from, to), m.base);
  }, first);
  const ecDel = (tg: XfTarget, props: KfProp[], t: number) => change((p) => {
    const m = xfModel(p, tg);
    if (!m) return;
    const cur = (m.kf?.length ? kfAt(m.kf, t, m.base) : m.base)!;
    let kf = m.kf;
    for (const q of props) if (kfHasAt(kf, q, t)) kf = kfToggleProp(kf, t, q, cur);
    setKfOf(p, tg, kf, m.base);
  });
  const cropGroup = (cr: { l?: number; t?: number; r?: number; b?: number } | undefined, set: (k: "l" | "t" | "r" | "b", v: number, first: boolean) => void, reset: () => void): EcGroup => ({
    title: "자르기", reset, open: false,
    rows: ([["l", "왼쪽 자르기"], ["t", "위쪽 자르기"], ["r", "오른쪽 자르기"], ["b", "아래쪽 자르기"]] as const).map(([k2, lb]) => ({
      label: lb, values: [{ v: (cr?.[k2] || 0) * 100, unit: "%", digits: 1, step: 0.2, min: 0, max: 95, set: (v: number, f: boolean) => set(k2, v / 100, f) }], reset: () => set(k2, 0, true),
    })),
  });
  const ecEl = () => {
    const pk = picks[0];
    const its = flat.items;
    const none = <EffectControls name="" groups={[]} tau={null} dur={1} onSeek={() => {}} onWatch={() => {}} onToggle={() => {}} onMoveKey={() => {}} onDelKey={() => {}} empty />;
    if (!pk) return none;
    let tg: XfTarget | null = null, start = 0, end = 1, name = "";
    let crop: EcGroup | null = null;
    const extra: EcGroup[] = [];
    let noOp = false;
    if (pk.kind === "layer") {
      const l = (project.layers || []).find((x) => x.id === pk.id);
      const r = l ? layerRange(project, l, its) : null;
      if (!l || !r) return none;
      start = r.s; end = r.e;
      const vid = Boolean(l.asset && project.assets[l.asset]?.kind === "video");
      name = vid ? project.assets[l.asset!]?.name || "영상" : `${layerName(l)} · ${layerTitle(l)}`;
      const full = l.fit === "cover" || l.fit === "contain";
      if (l.type === "image" || l.type === "text") tg = { kind: "layer", id: l.id };
      if (l.type === "image" && !full) {
        const setC = (k2: "l" | "t" | "r" | "b", v: number, f: boolean) => change((p) => { const x = (p.layers || []).find((y2) => y2.id === l.id); if (!x) return; x.crop = { ...(x.crop || {}), [k2]: v || undefined }; if (!cropOf(x.crop)) delete x.crop; }, f);
        crop = cropGroup(l.crop, setC, () => updateLayer(l.id, { crop: undefined }));
      }
      if (vid || l.type === "music" || l.type === "sfx") {
        const dv = l.type === "music" ? 0.15 : l.type === "sfx" ? 0.8 : 1;
        extra.push({ title: "볼륨", rows: [{ label: "레벨", values: [{ v: (l.muted ? 0 : l.volume ?? dv) * 100, unit: "%", digits: 0, step: 1, min: 0, max: 200, set: (v, f) => change((p) => { const x = (p.layers || []).find((y2) => y2.id === l.id); if (x) { x.volume = v / 100; x.muted = v <= 0 || undefined; } }, f) }], reset: () => updateLayer(l.id, { volume: dv, muted: undefined }) }] });
      }
    } else {
      const it = its.find((x) => x.clip.id === pk.id);
      if (!it) return none;
      const c = it.clip;
      start = it.start; end = it.start + it.dur;
      const a = project.assets[c.visual?.asset || (c.type !== "voice" ? c.src?.asset || "" : "")];
      const n = its.indexOf(it) + 1;
      if (pk.kind === "clip") {
        name = `클립 ${n} · ${a?.name || "화면"}`;
        if (a) {
          tg = { kind: "clip", id: c.id };
          const setC = (k2: "l" | "t" | "r" | "b", v: number, f: boolean) => change((p) => { const x = findClip(p, c.id)?.clip; if (!x) return; x.crop = { ...(x.crop || {}), [k2]: v || undefined }; if (!cropOf(x.crop)) delete x.crop; }, f);
          crop = cropGroup(c.crop, setC, () => change((p) => { const x = findClip(p, c.id)?.clip; if (x) delete x.crop; }));
          const adj = c.adj || {};
          const setA = (k2: "b" | "c" | "s" | "t", v: number, f: boolean) => change((p) => { const x = findClip(p, c.id)?.clip; if (!x) return; const nx = { ...(x.adj || {}), [k2]: v || undefined }; for (const kk of Object.keys(nx) as (keyof typeof nx)[]) if (nx[kk] === undefined) delete nx[kk]; if (Object.keys(nx).length) x.adj = nx; else delete x.adj; }, f);
          extra.push({ title: "색 보정", open: false, reset: () => change((p) => { const x = findClip(p, c.id)?.clip; if (x) delete x.adj; }), rows: ([["b", "밝기"], ["c", "대비"], ["s", "채도"], ["t", "색온도"]] as const).map(([k2, lb]) => ({ label: lb, values: [{ v: (adj[k2] || 0) * 100, digits: 0, step: 1, min: -100, max: 100, set: (v: number, f: boolean) => setA(k2, v / 100, f) }], reset: () => setA(k2, 0, true) })) });
        }
      } else if (pk.kind === "sub") {
        name = `메인텍스트 · 클립 ${n}`;
        tg = { kind: "sub", id: c.id };
        noOp = true;
      } else name = `${pk.kind === "voice" ? "AI 목소리" : pk.kind === "src" ? "영상 소리" : "화면전환"} · 클립 ${n}`;
      if (pk.kind === "clip" || pk.kind === "voice" || pk.kind === "src") {
        const hasSnd = c.type === "voice" ? Boolean(c.voice) || (c.visualVolume || 0) > 0 : Boolean(c.src && project.assets[c.src.asset]?.hasAudio);
        if (hasSnd) extra.push({ title: "볼륨", rows: [{ label: "레벨", values: [{ v: (c.muted ? 0 : c.volume ?? 1) * 100, unit: "%", digits: 0, step: 1, min: 0, max: 200, set: (v, f) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) { x.volume = Math.abs(v - 100) < 0.5 ? undefined : v / 100; x.muted = v <= 0 || undefined; } }, f) }], reset: () => change((p) => { const x = findClip(p, c.id)?.clip; if (x) { delete x.volume; delete x.muted; } }) }] });
      }
    }
    const tau = time >= start - 0.001 && time <= end + 0.001 ? Math.max(0, Math.min(end - start, time - start)) : null;
    const groups: EcGroup[] = [];
    let kf: Keyframe[] | undefined;
    if (tg) {
      const rd = xfRead(project, tg, tau);
      const m = xfModel(project, tg);
      if (rd && m) {
        kf = rd.kf;
        const t2 = tg;
        const at = tau ?? 0;
        const sv = (v: Partial<Record<KfProp, number>>, f: boolean) => xfSet(t2, at, v, f);
        const base = { x: m.base.x * 100, y: m.base.y * 100, s: m.show.s(1), o: 100 };
        groups.push({
          title: "모션",
          reset: () => change((p) => { xfApply(p, t2, at, { x: base.x, y: base.y, s: base.s, r: 0 }); }),
          rows: [
            { label: "위치", props: ["x", "y"], values: [
              { v: (rd.show.x / 100) * RW, digits: 1, step: 1, set: (v, f) => sv({ x: (v / RW) * 100 }, f) },
              { v: (rd.show.y / 100) * RH, digits: 1, step: 1, set: (v, f) => sv({ y: (v / RH) * 100 }, f) },
            ], reset: () => sv({ x: base.x, y: base.y }, true) },
            { label: t2.kind === "layer" && (project.layers || []).find((x) => x.id === t2.id)?.type === "text" || t2.kind === "sub" ? "글자 크기" : "비율 조정", props: ["s"], values: [{ v: rd.show.s, digits: 1, step: 0.5, min: 1, max: 2000, set: (v, f) => sv({ s: v }, f) }], reset: () => sv({ s: base.s }, true) },
            { label: "", note: "☑ 균일 비율" },
            { label: "회전", props: ["r"], values: [{ v: rd.show.r, unit: "°", digits: 1, step: 0.5, set: (v, f) => sv({ r: v }, f) }], reset: () => sv({ r: 0 }, true) },
          ],
        });
        if (!noOp) groups.push({ title: "불투명도", reset: () => sv({ o: 100 }, true), rows: [{ label: "불투명도", props: ["o"], values: [{ v: rd.show.o, unit: "%", digits: 1, step: 0.5, min: 0, max: 100, set: (v, f) => sv({ o: v }, f) }], reset: () => sv({ o: 100 }, true) }] });
      }
    }
    if (crop) groups.push(crop);
    groups.push(...extra);
    if (!groups.length) groups.push({ title: "효과", rows: [{ label: "", note: "이 항목은 효과 컨트롤 값이 없어요 — 오른쪽 속성 칸에서 고쳐요" }] });
    const t3 = tg;
    return (
      <EffectControls key={pk.kind + pk.id} name={name} groups={groups} kf={kf} tau={tau} dur={Math.max(0.1, end - start)}
        onSeek={(t) => { player.current?.pause(); player.current?.seek(start + t + 0.0005); }}
        onWatch={(ps) => t3 && ecWatch(t3, tau, ps)} onToggle={(ps) => t3 && ecToggle(t3, tau, ps)}
        onMoveKey={(ps, from, to, f) => t3 && ecMove(t3, ps, from, to, f)} onDelKey={(ps, t) => t3 && ecDel(t3, ps, t)} />
    );
  };

  /* ── 칸 머리 (프리미어처럼 글자 탭 + ≡) ── */
  const PanelHead = ({ tabs, active, onTab, right }: { tabs: [string, string][]; active: string; onTab?: (k: string) => void; right?: React.ReactNode }) => (
    <div style={{ display: "flex", alignItems: "center", height: 26, padding: "0 4px", borderBottom: `1px solid ${C.line}`, background: C.panel, flexShrink: 0, overflowX: "auto", overflowY: "hidden" }}>
      {tabs.map(([k2, t]) => (
        <button key={k2} type="button" onClick={() => onTab?.(k2)}
          style={{ height: 26, padding: "0 9px", border: 0, borderBottom: `2px solid ${active === k2 ? C.sel : "transparent"}`, background: "transparent", color: active === k2 ? C.text : C.sub, fontSize: 11.5, fontWeight: active === k2 ? 700 : 500, fontFamily: FONT, cursor: onTab ? "pointer" : "default", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 5 }}>
          {t}
        </button>
      ))}
      <span style={{ flex: 1 }} />
      {right}
    </div>
  );
  // 템플릿은 스티커 분류 안에 (2026-10-20) · AI 자동 편집은 타임라인 편집에서 뺌, 대신 [전환] (2026-10-25 사장님)
  // 웹은 [프로젝트] 칸 없음 (2026-11-08 사장님)
  // 캡컷식 묶음 — 미디어 · 오디오 · 텍스트 · 그래픽 · 전환 · 캡션. 안쪽 분류는 예전 칸 그대로
  /** 받아쓴 문장 목록 — 자막 줄의 칸 그대로 */
  const subRows = useMemo<SubRow[]>(() => mode !== "timeline" ? [] : flat.items.filter((x) => x.clip.type === "source" && x.clip.words?.length).flatMap((x) =>
    capLines(project, x.clip, x.dur, RW, RH).map((ln, i) => ({ key: `${x.clip.id}:${i}`, clip: x.clip.id, i, t: x.start + ln.s, e: x.start + ln.e, text: ln.cut ? "" : ln.text.replace(/\n/g, " ") })).filter((r) => r.text)), [project, flat, mode, RW, RH]);
  /** 문장 글 고치기 — 그 칸 낱말만 바꾸고, 시각은 그 칸 안에서 글자 수대로 */
  const editRow = (r: SubRow, text: string) => {
    change((p) => {
      const c = findClip(p, r.clip)?.clip, it = flat.items.find((x) => x.clip.id === r.clip);
      if (!c || !it) return;
      const lines = capLines(project, it.clip, it.dur, RW, RH), n = (t: string) => t.split(/\s+/).filter(Boolean).length;
      if (typeof c.subText === "string") { c.subText = lines.map((l, i) => (i === r.i ? text : l.text.replace(/\n/g, " "))).join(" "); return; }
      const from = lines.slice(0, r.i).reduce((a, l) => a + n(l.text), 0), cnt = n(lines[r.i].text);
      const live = (c.words || []).filter((w) => !w.del), old = live.slice(from, from + cnt);
      if (!old.length) return;
      // 문장 끝 부호를 빠뜨려도 살린다 — 없으면 다음 문장과 한 칸으로 붙는다
      const end = /[.?!…]+$/.exec(old[old.length - 1].w)?.[0], full = end && !/[.?!…]$/.test(text) ? text + end : text;
      const ws = full.split(/\s+/).filter(Boolean), s = old[0].s, e = old[old.length - 1].e, sum = ws.reduce((a, w) => a + w.length, 0);
      let at = 0;
      const put = ws.length === old.length ? old.map((w, i) => ({ ...w, w: ws[i] })) : ws.map((w) => { const a = s + ((e - s) * at) / sum; at += w.length; return { w, s: +a.toFixed(3), e: +(s + ((e - s) * at) / sum).toFixed(3) }; });
      const i0 = c.words!.indexOf(old[0]), i1 = c.words!.indexOf(old[old.length - 1]);
      c.words = [...c.words!.slice(0, i0), ...put, ...c.words!.slice(i1 + 1)];
      c.text = c.words.filter((w) => !w.del).map((w) => w.w).join(" ");
    });
  };
  /** 문장 잘라 내기 — 그 말이 나오는 동안을 영상에서 뺀다. 묶은 트랙·자막도 같이 (되돌리기 한 번) */
  const cutRow = (r: SubRow) => {
    const it = flat.items.find((x) => x.clip.id === r.clip);
    if (!it) return;
    const a = Math.max(it.start, r.t - (r.i ? 0.05 : 0)), z = r.e > it.start + it.dur - 0.12 ? it.start + it.dur : r.e - 0.05;
    asOne(() => {
      if (a > it.start + 0.06) splitHere(a);
      if (z < it.start + it.dur - 0.06) splitHere(z);
      const mid = flatten(pref.current).items.find((x) => (a + z) / 2 >= x.start && (a + z) / 2 < x.start + x.dur);
      if (!mid || flatten(pref.current).items.length < 2) return;
      change((p) => { for (const sc of p.scenes) sc.clips = sc.clips.filter((c) => c.id !== mid.clip.id); p.scenes = p.scenes.filter((sc, i) => sc.clips.length || i === 0); });
    });
    setPicks([]);
    say("그 말을 잘라 냈어요 (되돌리기 Ctrl+Z)");
  };
  /** 왼쪽 [AI편집] — AI 음성 분석 · 텍스트 자동 분석 · 무음 삭제 (2026-12-24 사장님 "캡션이 아니라 AI편집으로", 크기는 작게) */
  const aiSubEl = (kind: string) => {
    const srcAll = flat.items.filter((x) => x.clip.type === "source" && x.clip.src).map((x) => x.clip.id);
    const selIds = (mode === "timeline" ? picks.filter((x) => x.kind === "clip" || x.kind === "src").map((x) => x.id) : selected).filter((id, i, a) => a.indexOf(id) === i && srcAll.includes(id));
    const useSel = aiScope === "sel" && selIds.length > 0;
    const hasWords = flat.items.some((x) => x.clip.words?.length);
    const seg = (on: boolean): React.CSSProperties => ({ flex: 1, height: 28, borderRadius: 6, border: `1px solid ${on ? "#14b8c9" : "#34343a"}`, background: on ? "rgba(20,184,201,0.14)" : "transparent", color: on ? "#14b8c9" : C.text, fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: "pointer" });
    const main = (ok: boolean): React.CSSProperties => ({ height: 34, borderRadius: 8, border: 0, background: ok ? "#14b8c9" : "#2a2a2f", color: ok ? "#fff" : C.dim, fontSize: 13, fontWeight: 800, fontFamily: FONT, cursor: ok ? "pointer" : "default" });
    const sub = (ok: boolean): React.CSSProperties => ({ height: 30, borderRadius: 7, border: "1px solid #34343a", background: "transparent", color: ok ? C.text : C.dim, fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: ok ? "pointer" : "default" });
    const card: React.CSSProperties = { background: "#1c1c20", border: "1px solid #2a2a2f", borderRadius: 10, padding: 12, display: "flex", flexDirection: "column", gap: 10 };
    const head = (t: string, d: string) => (<div><div style={{ fontSize: 13.5, fontWeight: 800 }}>{t}</div><div style={{ fontSize: 11.5, color: C.sub, marginTop: 3, lineHeight: 1.55 }}>{d}</div></div>);
    const scope = (
      <div style={{ display: "flex", gap: 6 }}>
        <button type="button" onClick={() => setAiScope("all")} style={seg(!useSel)}>전체 영상</button>
        <button type="button" onClick={() => setAiScope("sel")} disabled={!selIds.length} style={{ ...seg(useSel), opacity: selIds.length ? 1 : 0.45, cursor: selIds.length ? "pointer" : "default" }}>고른 클립 {selIds.length}개</button>
      </div>
    );
    const noSrc = !srcAll.length && <div style={{ fontSize: 11.5, color: C.dim }}>녹화·촬영한 영상 클립이 있어야 해요.</div>;
    return (
      <div style={{ flex: 1, overflowY: "auto", padding: 10, display: "flex", flexDirection: "column", gap: 10, fontFamily: FONT, color: C.text }}>
        {kind === "aisub" && (
          <div style={card}>
            {head("AI 음성 분석", mode === "timeline" ? "말소리를 듣고 자막을 만들어요. 텍스트마다 영상도 같은 자리에서 나뉘어요." : "말소리를 듣고 자막을 만들어요. 문장마다 클립이 나뉘고, 맨 위 자막 줄이 채워져요.")}
            {scope}
            <input key={project.id} defaultValue={project.settings.sttHint || ""} placeholder="자주 나오는 말 (예: 유류분, 상속세)" onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }}
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== (project.settings.sttHint || "")) change((p) => { p.settings.sttHint = v || undefined; }); }}
              style={{ height: 30, padding: "0 10px", borderRadius: 7, border: "1px solid #34343a", background: "#141417", color: C.text, fontSize: 12, fontFamily: FONT, outline: "none" }} />
            <button type="button" disabled={!srcAll.length || Boolean(bgSub)} onClick={() => void autoSub(useSel ? selIds : srcAll, true)} style={main(Boolean(srcAll.length) && !bgSub)}>
              {bgSub ? "분석하는 중…" : "자막 만들기 시작"}
            </button>
            {noSrc}
          </div>
        )}
        {kind === "aisub" && mode === "timeline" && subRows.length > 0 && (
          <div style={{ ...card, padding: "10px 6px", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", fontSize: 12, fontWeight: 800, padding: "0 6px" }}><span style={{ flex: 1 }}>문장 {subRows.length}개</span>
              {subRows.some((r) => r.i > 0) && <button type="button" onClick={() => { let n = 0; change((p) => { n = chopByCells(p); }); setPicks([]); say(n ? "텍스트마다 영상을 나눴어요 (되돌리기 Ctrl+Z)" : "나눌 곳이 없어요"); }} style={{ ...sub(true), height: 26, padding: "0 10px", marginRight: 6 }}>텍스트대로 나누기</button>}<button type="button" onClick={() => void openSilence()} style={{ ...sub(true), height: 26, padding: "0 10px" }}>무음·군말 삭제</button></div>
            <SubList rows={subRows} time={time} go={(r) => player.current?.seek(r.t + 0.02)} edit={editRow} del={cutRow} />
          </div>
        )}
        {kind === "aitext" && (
          <div style={card}>
            {head("텍스트 자동 분석", "자막 글은 그대로 두고, 글자마다 실제 말소리 시각에 다시 맞춰요. 자막을 고친 뒤 박자가 어긋날 때 써요.")}
            <button type="button" onClick={() => void realignSubs()} disabled={!hasWords} style={main(hasWords)}>시각 다시 맞추기</button>
            {!hasWords && <div style={{ fontSize: 11.5, color: C.dim }}>먼저 [AI 음성 분석]으로 자막을 만들어 주세요.</div>}
          </div>
        )}
        {kind === "aicam" && (
          <div style={card}>
            {head("A·B 화면 바꾸기", cams.length > 1 ? "문장이 끝나는 곳에서 화면을 번갈아 보여 줘요. 소리는 A 것만 나와요." : "두 영상을 고르고 오른쪽 클릭 → [동기화]를 먼저 해 주세요.")}
            <button type="button" disabled={cams.length < 2} onClick={camAuto} style={main(cams.length > 1)}>{cams.length > 2 ? cams.map((c) => c.letter).join("·") : "A·B"} 번갈아 넣기</button>
            {cams.length > 1 && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 11.5, color: C.sub }}>고른 조각만 바꾸기</div>
              {cams.map((c, k) => (
                <button key={c.asset} type="button" data-cam={c.letter} onClick={() => camPick(k)} style={{ ...seg(camNow === k), flex: "none", display: "flex", alignItems: "center", gap: 8, padding: "0 10px", textAlign: "left" }}>
                  <span style={{ width: 12, fontWeight: 800 }}>{c.letter}</span><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                </button>
              ))}
            </div>}
          </div>
        )}
        {kind === "aisilence" && (
          <div style={card}>
            {mode === "timeline" ? head("무음·군말 삭제", "말 사이 쉬는 곳과 “음·어”를 잘라 내요. 영상과 자막이 그 자리에서 조각으로 나뉘어요.") : head("무음 삭제", "말 사이 쉬는 곳을 줄여요. 클립은 그대로 두고 길이만 짧아져요.")}
            <button type="button" onClick={() => openSilence()} disabled={!srcAll.length} style={main(Boolean(srcAll.length))}>무음 찾아서 줄이기</button>
            {(mode !== "timeline" || hasCuts) && <button type="button" onClick={() => restoreAllCuts()} disabled={!hasCuts} style={sub(hasCuts)}>줄인 무음 원래대로</button>}
            {noSrc}
          </div>
        )}
        {kind === "airatio" && (
          <div style={card}>
            {head("화면 비율 자동", `쓴 영상·사진을 살펴 가로가 많으면 16:9, 세로가 많으면 9:16 으로 맞춰요. 지금 ${project.ratio}`)}
            <button type="button" onClick={autoRatio} style={main(true)}>비율 알아서 맞추기</button>
          </div>
        )}
        <div style={{ fontSize: 11.5, color: C.dim, lineHeight: 1.55, padding: "0 2px" }}>자막 모양(뉴스 띠·글꼴·색)은 맨 위 자막 줄 막대를 누르면 오른쪽 속성에서 고쳐요.</div>
      </div>
    );
  };
  const TL_GROUPS: { id: string; label: string; icon: string; subs: [string, string][] }[] = [
    { id: "media", label: "미디어", icon: "image", subs: [["library", "미디어"], ["tlimport", "타임라인"], ["library:fav", "즐겨찾기"], ["genimg", "AI 이미지"], ["genvid", "AI 동영상"], ["library:free:photo", "이미지"], ["library:free:video", "비디오"], ["library:free:drone", "공실뉴스 드론"], ["library:free:gphoto", "공실뉴스 사진"]] }, // [생성] AI 이미지·AI 동영상 — 회원 API 키 (2026-12-25 사장님, 캡컷처럼) · [프로젝트] 칸 뺌 — [미디어]가 이 영상 자료만 보여 줘 겹침 (2026-12-25 사장님 "프로젝트 필요없어")
    { id: "audio", label: "오디오", icon: "music", subs: [...musCats.map((c): [string, string] => [`music:${c.key}`, c.label]), ["music:fav", "내 음악"], ["music:mine", "음악 가져오기"], ["genmusic", "AI 음악 만들기"], ...SFX_CATS.map((c): [string, string] => [`sfx:${c.key}`, c.key]), ["sfx:fav", "내 효과음"], ["sfx:mine", "효과음 가져오기"]] }, // AI 목소리는 뺌 (2026-12-25 사장님) — 목소리 클립의 [목소리 바꾸기]로
    { id: "text", label: "텍스트", icon: "text", subs: TEXT_SUBS },
    { id: "sticker", label: "스티커", icon: "sticker", subs: STK_SUBS } /* 캡컷처럼 이미지·GIF 만 (2026-12-25 사장님 "그래픽은 없고 스티커는 말 그대로 이미지 또는 GIF"). 글을 고쳐 쓰는 것은 [텍스트 › 글자 카드] */,
    { id: "trans", label: "전환", icon: "transition", subs: [["trans", "전환"]] },
    { id: "aiedit", label: "AI편집", icon: "sub", subs: [["aisub", "AI 음성 분석"], ["aitext", "텍스트 자동 분석"], ["aisilence", "무음·군말 삭제"], ["aicam", "A·B 화면 바꾸기"], ["airatio", "화면 비율 자동"]] }, // 자막 만들기 — 꾸미기는 자막 줄 막대 → 오른쪽 속성 (2026-12-24 사장님 "좌측 캡션은 이거 아니야")
  ];
  const tlRightOverride = ["anim", "subanim", "voice", "source", "ratio"].includes(panel) ? panel : "";
  const TOOLS: [TlTool, string, string][] = [["v", "선택 도구 (V)", "M5 3l13 8-6 1.5L9 19z"], ["a", "앞으로 트랙 선택 도구 (A) — 누른 곳부터 뒤에 있는 것 모두", "M4 5v14M8 12h12M15 7l5 5-5 5"], ["c", "자르기 도구 · 면도칼 (C) — 누른 자리에서 나누기", "M15.5 2.5l6 6L8.5 21.5l-6-6zM10 11.5l2.5 2.5M3 21l2.5-2.5"], ["h", "손 도구 (H) — 타임라인 끌어 보기", "M8 12V6a1.5 1.5 0 013 0v5V4.5a1.5 1.5 0 013 0V11V6a1.5 1.5 0 013 0v8c0 4-2.5 6-6 6s-5-2-7-5l-2-3a1.5 1.5 0 012.5-1.5L8 14"], ["t", "문자 도구 (T) — 누른 트랙·시각에 글자 넣기", "M5 6V4h14v2M12 4v16M9 20h6"]];
  const CARD: React.CSSProperties = { borderRadius: 8, overflow: "hidden", background: C.panel }; // 캡컷처럼 칸 = 둥근 판
  const tlLayout = (
    <div style={{ ...CAPCUT_VARS, flex: 1, minHeight: 0, display: "flex", flexDirection: "column", background: C.bg, color: C.text }}>
      {tlTopBar}
      {still && <StillDialog shot={still.cv} name={still.name} dir={still.dir} pickDir={b.stillSave && b.project.pickFolder ? (d) => b.project.pickFolder!("스틸 프레임을 저장할 폴더", d) : undefined} onSave={saveStill} onClose={() => setStill(null)} />}
      {infoEdit && infoEditEl()}
      <div style={{ height: tlTopH, flexShrink: 0, display: "flex", minHeight: 0, gap: 0, padding: "4px 4px 0" }}>
        {/* 왼쪽 위 — 자료 (사진·영상·텍스트·그래픽·전환·효과음·음악), 캡컷처럼 */}
        {tlWin.proj && (
          <div style={{ ...CARD, width: TL_PJ, flexShrink: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
            {/* 캡컷처럼 — 위에 묶음 탭(아이콘 + 이름), 안쪽 왼편에 분류 목록 (2026-12-24 사장님 "미디어 오디오 텍스트 등등 캡컷에 맞춰줘") */}
            {(() => {
              const base = (k: string) => k.split(":")[0];
              const grp = TL_GROUPS.find((g) => g.subs.some(([k]) => base(k) === (leftKind === "aiedit" ? "library" : leftKind))) || TL_GROUPS[0];
              const curKey = leftKind === "library" ? (libCtl === "mine" ? "library" : `library:${libCtl}`) : leftKind === "music" || leftKind === "sfx" ? `${leftKind}:${audCtl[leftKind]}` : leftKind === "text" ? `text:${txtCtl}` : leftKind === "sticker" ? `sticker:${stkCtl}` : leftKind;
              const cur = grp.subs.some(([k]) => base(k) === leftKind) ? leftKind : base(grp.subs[0][0]);
              const pick = (k2: string) => { const [k, ...rest] = k2.split(":"), t = rest.join(":"); if ((k === "genimg" || k === "genvid" || k === "genmusic") && askApp("aiMedia")) return; if (k === "tlimport" && askApp("videoImport")) return; setLeftKind(k); if (k === "music" || k === "sfx") setAudCtl((v) => ({ ...v, [k]: t })); if (k === "text") setTxtCtl(t || "add"); if (k === "sticker") setStkCtl(t || STK_FIRST); if (k === "library") { setLibOpen(true); setLibCtl(t || "mine"); } };
              return (<>
                <div style={{ display: "flex", gap: 2, padding: "6px 6px 4px", borderBottom: `1px solid ${C.line}`, flexShrink: 0, overflowX: "auto" }}>
                  {TL_GROUPS.map((g) => {
                    const on = g.id === grp.id;
                    return (
                      <button key={g.id} type="button" onClick={() => pick(g.id === "sticker" ? `sticker:${stkCtl}` : g.subs[0][0])}
                        style={{ flex: 1, minWidth: 44, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "6px 2px 5px", border: 0, borderRadius: 7, background: "transparent", color: on ? C.sel : C.sub, fontSize: 11.5, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>
                        <Icon name={g.icon} size={20} />{g.label}
                      </button>
                    );
                  })}
                </div>
                <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
                  {grp.subs.length > 1 && (() => {
                    // 캡컷처럼 — 접고 펴는 묶음 (둥근 회색 머리 + ▾), 고른 것은 청록 글자 (2026-12-24 사장님 "캡컷과 같이")
                    const heads: [string, [string, string][]][] = grp.id === "media"
                      ? ([["가져오기", grp.subs.filter(([k]) => k === "library" || k === "tlimport")], ["내 보관함", grp.subs.filter(([k]) => k === "library:fav")], ["생성", grp.subs.filter(([k]) => k === "genimg" || k === "genvid")], ["라이브러리", grp.subs.filter(([k]) => k.startsWith("library:free"))]] as [string, [string, string][]][]).filter(([, xs]) => xs.length)
                      : grp.id === "audio" ? [["가져오기", grp.subs.filter(([k]) => /^(music|sfx):mine$/.test(k))], ["내 보관함", grp.subs.filter(([k]) => /^(music|sfx):fav$/.test(k))], ["생성", grp.subs.filter(([k]) => k === "genmusic")], ["음악", grp.subs.filter(([k]) => base(k) === "music" && !/:(mine|fav)$/.test(k))], ["효과음", grp.subs.filter(([k]) => base(k) === "sfx" && !/:(mine|fav)$/.test(k))]] // 캡컷처럼 — [음악]·[효과음]은 원래 있는 것을 분류로, [내 보관함]은 별표한 것 (2026-12-25 사장님)
                      : grp.id === "text" ? textHeads(grp.subs)
                      : grp.id === "sticker" ? stkHeads(grp.subs)
                      : [[grp.label, grp.subs]];
                    return (
                      <div style={{ width: 118, flexShrink: 0, padding: "10px 8px", borderRight: `1px solid ${C.line}`, display: "flex", flexDirection: "column", gap: 6, overflowY: "auto" }}>
                        {heads.map(([h, xs]) => {
                          const hk = `${grp.id}:${h}`;
                          const flat1 = grp.id === "text" && xs.length === 1 && xs[0][1] === h; // [텍스트 추가]·[자동 캡션]·[로컬 자막] — 접는 묶음이 아니라 바로 여는 단추 (캡컷처럼)
                          const open = !flat1 && !leftFold[hk]; // 지금 보는 것이 든 묶음도 접힌다 — 머리 글자가 청록이라 어디 있는지 보인다 (2026-12-25 사장님)
                          return (
                            <div key={hk} style={{ display: "flex", flexDirection: "column", gap: 2, flexShrink: 0 }}>
                              <button type="button" onClick={() => { if (flat1) return pick(xs[0][0]); setLeftFold((f) => ({ ...f, [hk]: open })); if (grp.id === "text" && !open && !xs.some(([k2]) => k2 === curKey)) pick(xs[0][0]); }}
                                style={{ display: "flex", alignItems: "center", height: 28, padding: "0 8px 0 10px", border: 0, borderRadius: 5, background: "#2f2f34", color: xs.some(([k2]) => k2 === curKey) ? C.sel : C.text, fontSize: 12, fontWeight: 600, fontFamily: FONT, cursor: "pointer", textAlign: "left", whiteSpace: "nowrap" }}>
                                <span style={{ flex: 1 }}>{h}</span>
                                {!flat1 && <svg width="10" height="10" viewBox="0 0 10 10" style={{ transform: open ? "rotate(180deg)" : "none", opacity: 0.7 }}><path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" /></svg>}
                              </button>
                              {open && xs.map(([k2, t]) => {
                                const on = k2 === curKey;
                                return <button key={k2} type="button" onClick={() => pick(k2)}
                                  style={{ height: 28, padding: "0 10px", border: 0, borderRadius: 5, background: on ? "#26262a" : "transparent", color: on ? C.sel : C.text, fontSize: 12, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer", textAlign: "left", whiteSpace: "nowrap" }}>{t}{(k2 === "genimg" || k2 === "genvid" || k2 === "genmusic") && <LockMark k="aiMedia" size={11} />}{k2 === "tlimport" && <LockMark k="videoImport" size={11} />}</button>;
                              })}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                  <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex" }}>{cur === "trans" ? <TransBin /> : cur === "tlimport" ? <TimelineImport onWork={(t) => setWork(t ? { title: t } : null)} onOpen={(np) => guard(() => onSwitch?.(np))} /> : cur === "genimg" || cur === "genvid" || cur === "genmusic" ? (
                    <GenPanel key={`${cur}:${project.dir}`} kind={cur === "genmusic" ? "music" : cur === "genvid" ? "video" : "image"} project={project} onPlus={plusAdd}
                      onMade={(dir, it) => { if (pref.current.dir !== dir) return; change((p) => { const bn = p.bins || { folders: [], of: {} }; p.bins = { ...bn, of: { ...bn.of, [it.id]: bn.of[it.id] || "" } }; }, false); }}
                      peek={peek && peekPos ? { url: peek.url, ...peekPos } : null} onPeek={(it) => openPeek({ src: { lib: it }, kind: it.kind, url: it.url, thumb: it.thumb, name: it.name, t: 0, n: Date.now() })} />
                  ) : ["aisub", "aitext", "aisilence", "aicam", "airatio"].includes(cur) ? aiSubEl(cur) : cur === "sticker" || (cur === "text" && txtCtl.startsWith("g:")) ? <StickerBin key={cur} cat={cur === "sticker" ? stkCtl : txtCtl} project={project} onAdd={addPic} /> : cur === "text" ? (() => {
                    const ids = flat.items.filter((x) => x.clip.type === "source" && x.clip.src).map((x) => x.clip.id);
                    const sel = [...new Set(picks.filter((x) => x.kind === "clip" || x.kind === "src").map((x) => x.id))].filter((x) => ids.includes(x));
                    return <TextCapcut cat={txtCtl} onAdd={addStyledText} onBubble={addBubble} newsEl={(show) => <NewsTab key={show} drag show={show} onAdd={(part, band, tpl) => void addPiece(part, band, tpl)} />} caption={{ all: ids.length, sel: sel.length, busy: Boolean(bgSub), run: (only) => void autoSub(only ? sel : ids, true) }} onImport={importSubs} />;
                  })() : embed(cur, true)}</div>
                </div>
              </>);
            })()}
          </div>
        )}
        {tlWin.proj && sideGrip("pj")}
        {/* 가운데 위 — 프로그램 */}
        <div style={{ ...CARD, flex: 1, minWidth: 0, display: "flex", flexDirection: "column", background: C.panel, position: "relative" }}>
          <PanelHead tabs={[["pg", peek ? `미리 보기 — ${peek.kind === "video" ? "동영상" : peek.kind === "audio" ? "소리" : "사진"}` : "플레이어"]]} active="pg"
            right={!peek && <button type="button" data-pvmenu="" title="플레이어 메뉴" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPvMenu({ x: r.right, y: r.bottom + 4 }); }} style={{ width: 28, height: 24, marginRight: 4, padding: 0, border: 0, borderRadius: 5, background: pvMenu ? "#3a3a40" : "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M2 4h12M2 8h12M2 12h12" /></svg></button>} />
          {pvMenu && <PlayerMenu x={pvMenu.x} y={pvMenu.y} view={pvView} onClose={() => setPvMenu(null)} onStill={() => void openStill()} onView={(p) => { if (p.scope && askApp("scope")) return; setPvView(p); }} />}
          {shooting && <style>{"[data-preview]{border-radius:0!important}"}</style>}
          {peek && <div style={{ position: "absolute", left: 0, right: 0, top: 27, bottom: 0, zIndex: 20 }}><PeekPlayer peek={peek} onClose={() => setPeek(null)} onPos={setPeekPos} seekTo={peekSeek} onInsert={(part) => void peekInsert(part)} /></div>}
          {/* 크게 보기 — 화면 전체를 덮는 창 (캡컷처럼), Esc·같은 단추로 돌아오기 (2026-12-24 "줌인했는데 원복이 안됨") */}
          <div style={big ? { position: "fixed", inset: 0, zIndex: 120, background: "#0b0b0d", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "20px 30px 10px", gap: 5 } : { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", alignItems: "center", padding: "6px 10px 4px", gap: 5 }}
            // 미리보기 바깥 빈 곳을 누르면 고른 것 풀기 (2026-12-25 사장님)
            onPointerDown={(e) => { if (!e.button && picks.length && !(e.target as HTMLElement).closest("button, select, input, [data-pvwrap], [data-scopes]")) setPicks([]); }}>
            <div style={{ display: "flex", justifyContent: "center", background: "#000", ...(pvView.ruler ? { marginTop: RULER_W } : {}) }}
              onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_MEDIA) || e.dataTransfer.types.includes(DRAG_STICKER)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } }}
              onDrop={(e) => {
                if (e.dataTransfer.types.includes(DRAG_STICKER)) {
                  e.preventDefault();
                  const box = (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-preview]")?.getBoundingClientRect();
                  void onDropSticker({ clipId: cur?.clip.id, x: box ? Math.max(0.05, Math.min(0.95, (e.clientX - box.left) / box.width)) : undefined, y: box ? Math.max(0.05, Math.min(0.95, (e.clientY - box.top) / box.height)) : undefined });
                  return;
                }
                const raw = e.dataTransfer.getData(DRAG_MEDIA);
                if (raw) { e.preventDefault(); void dropOver(time, 0, raw); }
              }}>
              <div data-pvwrap="" style={{ position: "relative" }}>
              <Player ref={player} busyNote={bgSub ? "말소리 분석 중" : newsPending ? "뉴스자막을 바꾸고 있습니다" : undefined} project={project} width={pvWide(big)} onTime={setTime} onPlaying={setPlaying} previewRate={rate}
                selLayer={selLayer} subOn={subShown} selNews={subShown && newsOn(project) && "line"} selMore={picks.length > 1 ? picks.map((x) => (x.kind === "layer" ? x.id : x.kind === "sub" ? "__sub" : "")).filter(Boolean) : undefined} onLayerPick={(id, multi) => pickPv({ kind: "layer", id }, multi)}
                onBoxPick={(kind, id) => pickPv({ kind: kind === "sub" ? "sub" : "clip", id })}
                onVisualMove={(id, box2, first) => {
                  noteVisualMove(id, first);
                  const at = first ? seenAt() : null, self = `__vis:${id}`, lead = at?.get("__visual");
                  change((p) => { const c = findClip(p, id)?.clip; if (!c) return; if (first || !groupSnap.current) groupSnap.current = followStart(p, groupKeys(self), lead || c.box || box2, at); c.box = box2; followApply(p, groupSnap.current, box2); }, first);
                  subFollow(self, box2, first, lead, at);
                }}
                visualOpen={picks.some((x) => x.kind === "clip" && x.id === cur?.clip.id) ? cur!.clip.id : ""} onVisualOpen={(id, multi) => pickPv({ kind: "clip", id }, multi)} onVisualLock={() => { if (picks.length) setPicks([]); }} onPreviewMenu={setPreviewMenu}
                onSubMove={(patch, first, tau, clipId) => {
                  const c0 = findClip(pref.current, clipId)?.clip;
                  const at = first ? seenAt() : null, lead = at?.get("__sub");
                  if (!c0?.subKf?.length) {
                    applySub(patch, first);
                    if (typeof patch.x === "number" || typeof patch.y === "number") change((p) => { if (first || !groupSnap.current) groupSnap.current = lead ? followStart(p, groupKeys("__sub"), { ...lead, w: 1 }, at) : null; followApply(p, groupSnap.current, { x: patch.x, y: patch.y }); }, false);
                    return;
                  }
                  const { wrap, ...rest } = patch;
                  const vals: Partial<Record<KfProp, number>> = {};
                  if (typeof rest.x === "number") vals.x = rest.x * 100;
                  if (typeof rest.y === "number") vals.y = rest.y * 100;
                  if (typeof rest.size === "number") vals.s = rest.size;
                  if (typeof rest.rot === "number") vals.r = rest.rot;
                  if (Object.keys(vals).length) xfSet({ kind: "sub", id: clipId }, tau, vals, first);
                  if (typeof wrap === "number") applySub({ wrap }, first);
                }}
                onLayerMove={moveLayer} onVisualXf={xfVisual}
                onLayerText={(id, text) => { updateLayer(id, { text }); say("글자를 바꿨어요"); }}
                onSubText={(clipId, text) => actions.editSub(clipId, text)} />
              {(pvView.guide || pvView.ruler) && !shooting && <PvGuides view={pvView} onView={setPvView} w={big ? pvWide(true) : pvWide(false)} h={(big ? pvWide(true) : pvWide(false)) * H / W} W={(RATIO_SIZE[project.ratio] || RATIO_SIZE["16:9"])[0]} H={(RATIO_SIZE[project.ratio] || RATIO_SIZE["16:9"])[1]} />}
              {pvGrid && !shooting && <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 5, boxShadow: "inset 0 0 0 1px rgba(34,197,94,.75)", backgroundImage: "linear-gradient(to right, rgba(34,197,94,.75) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,197,94,.75) 1px, transparent 1px)", backgroundSize: `${100 / 16}% ${100 / 9}%` }} />}
              </div>
            </div>
            {scopeOn && !big && !peek && !b.previewShot && <div data-scopes="" style={{ height: scopeH, flexShrink: 0, borderRadius: 4, background: "#000", color: C.text, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>앱을 껐다 켜면 색상 그래프가 나와요</div>}
            {scopeOn && !big && !peek && b.previewShot && <PvScopes height={scopeH} view={pvView} grid={pvGrid} playing={playing} shot={async () => { const r = pvRect(); return r && b.previewShot ? b.previewShot(r) : null; }} />}
            {/* 캡컷처럼 — 왼쪽 지금 시각(청록) / 전체, 가운데 재생, 오른쪽 빠르기·크게 보기 (2026-12-24 사장님 "캡컷과 똑같이") */}
            <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 8, alignSelf: "stretch", height: 34, padding: "0 6px", marginTop: "auto" }}>
              <span style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}><span style={{ color: C.sel }}>{fmtTime(time)}</span><span style={{ color: C.dim }}> / </span><span style={{ color: C.text }}>{fmtTime(flat.total)}</span></span>
              <span style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", display: "flex", alignItems: "center", gap: 6 }}>
                <button type="button" onClick={() => player.current?.seek(Math.max(0, time - 1 / 30))} title="한 프레임 뒤로 (←)" style={{ width: 24, height: 24, border: 0, background: "transparent", color: C.sub, cursor: "pointer", fontSize: 10 }}>◀|</button>
                <button type="button" onClick={() => player.current?.toggle()} title="재생·정지 (스페이스)" style={{ width: 32, height: 32, border: 0, background: "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name={playing ? "pause" : "play"} size={20} stroke={2} /></button>
                <button type="button" onClick={() => player.current?.seek(Math.min(flat.total, time + 1 / 30))} title="한 프레임 앞으로 (→)" style={{ width: 24, height: 24, border: 0, background: "transparent", color: C.sub, cursor: "pointer", fontSize: 10, padding: 0, whiteSpace: "nowrap" }}>|▶</button>
              </span>
              <span style={{ flex: 1 }} />
<button type="button" onClick={() => setPvGrid(!pvGrid)} title={pvGrid ? "격자선 끄기" : "격자선 켜기 — 자리 맞추기용 (영상에는 안 들어가요)"}
              style={{ width: 26, height: 26, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 5, border: 0, background: pvGrid ? C.accentDim : "transparent", color: pvGrid ? C.sel : C.text, cursor: "pointer", flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>
            </button>
            <select value={rate} onChange={(e) => setRate(Number(e.target.value))} title="미리보기만 빠르게·느리게" style={{ height: 22, padding: "0 4px", borderRadius: 4, border: 0, background: "#2a2a2e", color: C.text, fontSize: 11.5, fontFamily: FONT }}>
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => <option key={r} value={r}>{r}배</option>)}
              </select>
              <button type="button" title="화면 비율 — 눌러서 바로 고르기" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setRatioMenu(ratioMenu ? null : { x: r.right - 250, y: r.top - 290 }); }}
                style={{ height: 22, padding: "0 7px", border: `1px solid ${ratioMenu ? C.sel : C.line2}`, borderRadius: 4, background: ratioMenu ? C.accentDim : "transparent", color: ratioMenu ? C.sel : C.text, fontSize: 11.5, fontWeight: 600, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", flexShrink: 0 }}>
                <RatioBox ratio={project.ratio} size={13} />{project.ratio}
              </button>
              <button type="button" onClick={() => setBig(!big)} title={big ? "작게 보기 (Esc)" : "크게 보기"} style={{ width: 26, height: 26, border: 0, background: "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name={big ? "close" : "zoom"} size={16} /></button>
            </div>
          </div>
        </div>
        {tlWin.props && sideGrip("pr")}
        {/* 오른쪽 위 — 속성 · 효과 컨트롤(키프레임) · 소스 */}
        {tlWin.props && (
          <div style={{ ...CARD, width: TL_PR, flexShrink: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
            {/* 캡컷처럼 — 위에 큰 탭 (속성 · 키프레임 · 소스) */}
            {/* 캡컷처럼 — [속성·키프레임] 줄 없이 속성 칸의 큰 분류(텍스트·애니메이션 …)가 맨 위 (2026-12-24 사장님 "키프레임 없애고 위로"). 키프레임은 칸마다 ◆, 소스를 열었을 때만 [속성 | 소스] */}
            <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
              {ecTab === "ec" && false ? ecEl() /* 키프레임 목록 화면 — 탭은 뺐다 (코드는 남겨 둠) */
                : <div style={{ flex: 1, minHeight: 0, display: "flex" }}>{tlRightOverride ? embed(tlRightOverride) : tlPropsEl()}</div>}
            </div>
          </div>
        )}
      </div>
      {/* 경계선 — 끌어서 위아래 크기 */}
      <div onPointerDown={dragTl} onDoubleClick={() => { setTlTop(0); try { localStorage.removeItem("studioVideo.tlTop2"); } catch {} }} title="끌어서 위·아래 크기 (두 번 누르면 처음 크기)"
        style={{ height: 4, flexShrink: 0, cursor: "row-resize", background: "transparent", touchAction: "none" }}
        onMouseEnter={(e) => (e.currentTarget.style.background = C.accent)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")} />
      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 4, padding: "0 4px 4px" }}>
        {/* 타임라인 */}
        <div style={{ ...CARD, flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <Timeline lead={<ToolDrop tools={TOOLS} value={tool} onChange={(k2) => setTool(k2 as TlTool)} />} project={project} items={flat.items} total={flat.total} time={hoverOn && hoverBase.current !== null ? hoverBase.current : time} playing={playing} picks={picks} tool={tool}
            tools={{ cams, camNow, onCam: camPick, undo, redo, split: splitPicked, trimHere: trimPicked, remove: removePicked, flip: flipPicked, rotate: rotateSel, key: toggleKey, keyState, magnet, onMagnet: () => setMagnet(!magnet), snap: snapOn, onSnap: togSnap, axis: axisOn, onAxis: togAxis }}
            onSeek={(t) => { hoverBase.current = null; setHoverOn(false); player.current?.seek(t); }}
            onHover={onAxisHover}
            onPicks={(list) => setPicks(list)}
            onTrimClip={trimClip}
            onMoveClip={(id, target, before) => actions.moveClips([id], target, before)}
            onLayersMove={layersMove}
            onTrack={trackOp}
            subBackAt={(ids, at) => backAt(project, ids, at)} onSubBack={attachSub}
            onSubDetach={(cid, tr, i) => detachSub(cid, tr, [i])}
            onKfEase={(pk, t, e) => { if (pk.kind === "layer" || pk.kind === "clip" || pk.kind === "sub") { const tg: XfTarget = { kind: pk.kind, id: pk.id }; change((p) => { const m = xfModel(p, tg); if (m?.kf) setKfOf(p, tg, m.kf.map((k) => (Math.abs(k.t - t) < 0.5 / 30 ? { ...k, e: e === "linear" ? undefined : e } : k)), m.base); }); } }}
            onKfDel={(pk, t) => { if (pk.kind === "layer" || pk.kind === "clip" || pk.kind === "sub") ecDel({ kind: pk.kind, id: pk.id }, [...KF_PROPS], t); }}
            onKfMove={(pk, a, z) => { if (pk.kind === "layer" || pk.kind === "clip" || pk.kind === "sub") ecMove({ kind: pk.kind, id: pk.id }, [...KF_PROPS], a, z, true); }}
            onInsertTrack={(ids, kind, n) => change((p) => {
              // 트랙 사이에 놓기 — n 번 이상 트랙을 한 칸씩 올리고 옮긴 것을 n 번에 (2026-12-24 사장님 "트랙 사이에 드레그 이동이 가능해야지")
              settleTracks(p);
              const on = (l: Layer) => (kind === "a" ? l.type === "music" || l.type === "sfx" : l.type === "image" || l.type === "text");
              const set = new Set(ids);
              for (const l of p.layers || []) {
                if (!on(l)) continue;
                if (set.has(l.id)) l.track = n;
                else if (typeof l.track === "number" && l.track >= n) l.track += 1;
              }
              const tl = { ...(p.tl || {}) };
              const up = (xs?: number[]) => (xs?.length ? xs.map((x) => (x >= n ? x + 1 : x)) : xs);
              if (kind === "a") { tl.extraA = up(tl.extraA); tl.a = (tl.a ?? 2) + 1; } else { tl.extraV = up(tl.extraV); tl.v = (tl.v ?? 1) + 1; }
              if (!ids.length) { if (kind === "a") tl.extraA = [...(tl.extraA || []), n]; else tl.extraV = [...(tl.extraV || []), n]; } // 빈 트랙 끼워 넣기 (트랙 메뉴 [위에·아래에 추가]) — 비어도 보이게
              if (tl.names) { const nm: Record<string, string> = {}; const P = kind === "a" ? "A" : "V"; for (const [k2, v] of Object.entries(tl.names)) { const m = new RegExp(`^${P}(\\d+)$`).exec(k2); nm[m && Number(m[1]) >= n ? `${P}${Number(m[1]) + 1}` : k2] = v; } tl.names = nm; }
              p.tl = tl;
              settleTracks(p);
            })}
            onDropMedia={(id, where, raw) => void (async () => { const lens = layerLens(); if (id) await onDropMedia(id, where, raw); else await onDropPreview2(raw); if (where !== "replace" && where !== "cut") keepLayerLens(lens); setPeek(null); })()}
            onDropOver={(t, track, raw) => void dropOver(t, track, raw).then(() => setPeek(null))}
            onDropSticker={(t, track) => void onDropSticker({ t, track })}
            onRazor={razorAt}
            onLink={linkPick}
            onMenu={(pk, x, y) => setClipMenu({ pk, x, y })}
            onDropTrans={dropTrans}
            onTransLen={transLen}
            onTrackH={(id, h, first) => change((p) => { p.tl = { ...(p.tl || {}), h: { ...(p.tl?.h || {}), [id]: h } }; }, first)}
            onVol={volSet}
            onAddText={addTextAt}
            onOpenText={(id) => { setMode("text"); setSelected([id]); setTimeout(() => document.querySelector(`[data-clip="${id}"]`)?.scrollIntoView({ block: "center" }), 200); }} />
        </div>
        {/* 오디오 미터 */}
        {tlWin.meter && <AudioMeter project={project} items={flat.items} time={time} playing={playing} />}
      </div>
    </div>
  );
  return (
    <div ref={rootRef} className="sv-dark" data-mode={mode} style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0, overflowX: "hidden", background: C.bg, color: C.text, fontFamily: FONT }}>
      {/* 다크 모드 스크롤바 — 진한 회색 (편집 화면 안과 그 위에 뜨는 창들) */}
      <style>{`
        .sv-dark[data-mode="timeline"] { user-select: none; } /* 끌 때·Ctrl+A 에 화면 글자가 파랗게 선택되지 않게 (2026-12-25) */
        .sv-dark[data-mode="timeline"] :is(input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"], [contenteditable=""]) { user-select: text; }
        .sv-dark ::-webkit-scrollbar, body:has(.sv-dark) ::-webkit-scrollbar { width: 10px; height: 10px; }
        .sv-dark ::-webkit-scrollbar-track, body:has(.sv-dark) ::-webkit-scrollbar-track { background: ${C.bg}; }
        .sv-dark ::-webkit-scrollbar-thumb, body:has(.sv-dark) ::-webkit-scrollbar-thumb { background: ${C.line2}; border-radius: 6px; border: 2px solid ${C.bg}; }
        .sv-dark ::-webkit-scrollbar-thumb:hover, body:has(.sv-dark) ::-webkit-scrollbar-thumb:hover { background: ${C.dim}; }
        .sv-dark ::-webkit-scrollbar-thumb:active, body:has(.sv-dark) ::-webkit-scrollbar-thumb:active { background: ${C.accent}; }
        .sv-dark ::-webkit-scrollbar-corner, body:has(.sv-dark) ::-webkit-scrollbar-corner { background: ${C.bg}; }
        .sv-dark ::-webkit-scrollbar-button, body:has(.sv-dark) ::-webkit-scrollbar-button { display: none; }
      `}</style>
      {mode === "text" && (<>
      {/* 맨 위 탭 — 브루처럼 낮고 가볍게 (2026-12-24 사장님 "일단 상단을 깔끔하게") */}
      <div style={{ display: "flex", alignItems: "center", gap: 2, height: 40, padding: "0 12px", background: C.panel }}>
        {railHidden && (
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("studio:rail", { detail: false }))} title="왼쪽 메뉴 보이기"
            style={{ width: 32, height: 32, border: `1px solid ${C.line2}`, borderRadius: 5, background: "transparent", color: C.text, fontSize: 17, fontWeight: 800, cursor: "pointer", marginRight: 4 }}>»</button>
        )}
        <button type="button" onClick={goHome} title="처음 화면" style={{ display: "flex", alignItems: "center", gap: 4, height: 28, padding: "0 8px", border: 0, borderRadius: 4, background: "transparent", color: C.sub, fontSize: 13, fontWeight: 600, fontFamily: FONT, cursor: "pointer" }}>
          <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}><Icon name="chevron" size={13} /></span>처음
        </button>
        <span style={{ width: 1, height: 20, background: C.line, margin: "0 6px" }} />
        {TABS.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            style={{ height: 40, padding: "0 10px", border: 0, borderBottom: `2px solid ${tab === t ? C.text : "transparent"}`, background: "transparent", color: tab === t ? C.text : C.sub, fontSize: 14, fontWeight: tab === t ? 800 : 500, fontFamily: FONT, cursor: "pointer" }}>
            {t}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        {/* 파일 이름 — 누르면 저장된 폴더를 연다 (그 파일을 골라 둔 채로, 2026-10-19 사장님) */}
        <span onClick={() => b.showFile(project.file || project.dir)} title={`${project.file || project.dir}\n누르면 저장된 폴더를 열어요`}
          onMouseEnter={(e) => { e.currentTarget.style.color = C.text; }} onMouseLeave={(e) => { e.currentTarget.style.color = C.dim; }}
          style={{ fontSize: 12.5, color: C.dim, marginRight: 8, maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "pointer" }}>
          {project.name}{gssMode ? ".gss" : ""}
          {gssMode && dirty ? <span style={{ color: "#facc15", fontWeight: 700 }}> · ● 저장 안 함</span> : saved ? ` · 저장됨 ${saved}` : ""}
          {gssMode && lastBackup ? ` · 자동 저장본 ${lastBackup}` : ""}
        </span>
        {/* 저장 — 단색 아이콘 (Ctrl+S) */}
        <button type="button" onClick={() => void saveNow()} title="저장 (Ctrl+S)" aria-label="저장"
          style={{ width: 30, height: 28, marginRight: 4, display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 5, background: "transparent", color: dirty && gssMode ? C.text : C.sub, cursor: "pointer" }}>
          <Icon name="save" size={18} />
        </button>
        {/* 웹 — [빈 장면 채우기] · [AI편집] (2026-11-11 사장님) */}
        {(b as { web?: boolean }).web && <WebEditTools get={() => pref.current} change={(fn) => change(fn)} undo={undo} say={say} />}
        {/* 웹 — 편집한 모양(자막·제목 상자·음악·성우)을 내 테마로 (2026-11-05 사장님) */}
        {(b as { web?: boolean }).web && (
          <span style={{ position: "relative", marginRight: 8 }}>
            <Btn small onClick={() => setThemeSave((v) => !v)} title="지금 영상의 자막·제목 상자·음악·성우를 내 템플릿으로 저장해요 — 다음 [쇼츠 만들기]에서 그 템플릿을 누르면 같은 모양으로 만들어져요"><Icon name="star" size={15} />내 템플릿으로 저장</Btn>
            {themeSave && (
              <div style={{ position: "absolute", right: 0, top: 38, zIndex: 80, width: 240, padding: 10, borderRadius: 8, border: `1px solid ${C.line2}`, background: C.panel, boxShadow: "0 10px 30px rgba(0,0,0,0.45)", fontFamily: FONT }}>
                <div style={{ fontSize: 13, color: C.sub, marginBottom: 8, lineHeight: 1.5 }}>어느 칸에 저장할까요?</div>
                {loadMyThemes().map((m, i) => (
                  <button key={i} type="button" onClick={() => {
                    if (m && !window.confirm(`내 템플릿 ${i + 1}을(를) 지금 영상 모양으로 바꿀까요?`)) return;
                    saveMyThemeAt(i, themeFromProject(pref.current as never));
                    setThemeSave(false);
                    say(`내 템플릿 ${i + 1}에 저장했어요 — [쇼츠 만들기]에서 고르면 이 모양으로 만들어져요`);
                  }} style={{ display: "block", width: "100%", textAlign: "left", height: 36, marginBottom: 6, padding: "0 10px", borderRadius: 6, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
                    내 템플릿 {i + 1} <span style={{ color: C.dim, fontWeight: 600, fontSize: 12.5 }}>{m ? "· 저장됨 (바꾸기)" : "· 비어 있음"}</span>
                  </button>
                ))}
                {themeAdmin && (<>
                  <div style={{ fontSize: 12.5, color: C.dim, margin: "10px 0 6px", lineHeight: 1.5 }}>기본 템플릿 (모든 회원) — 이 영상 모양으로 바꾸기</div>
                  {SHORTS_THEMES.map((t, i) => (
                    <button key={t.id} type="button" onClick={async () => {
                      if (!window.confirm(`기본 템플릿 ${i + 1} "${t.name}"을(를) 지금 영상 모양으로 바꿀까요? 모든 회원에게 바로 바뀌어요.`)) return;
                      const th = themeFromProject(pref.current as never, t);
                      const r = await saveShortsTheme(i, { ...th, id: t.id, name: t.name, mine: false } as never);
                      setThemeSave(false);
                      if (!r.success) return say(r.error);
                      void loadBaseThemes(true);
                      say(`기본 템플릿 ${i + 1} "${t.name}"을(를) 이 영상 모양으로 바꿨어요`);
                    }} style={{ display: "block", width: "100%", textAlign: "left", height: 34, marginBottom: 5, padding: "0 10px", borderRadius: 6, border: `1px solid ${C.accent}`, background: "transparent", color: C.text, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
                      기본 템플릿 {i + 1} · {t.name}
                    </button>
                  ))}
                </>)}
              </div>
            )}
          </span>
        )}
        {/* 내보내기 — 맨 위 줄 오른쪽 끝, 파일 이름·저장 옆 (2026-12-24 사장님 "내보내기 위로") */}
        <button type="button" onClick={() => setDialog("export")}
          style={{ height: 30, padding: "0 14px", marginLeft: 4, border: 0, borderRadius: 6, background: C.accent, color: "#fff", fontSize: 13, fontWeight: 800, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, flexShrink: 0, whiteSpace: "nowrap" }}>
          <Icon name="export" size={15} />내보내기
        </button>
      </div>
      </>)}
      {elTip && (
        <div style={{ position: "fixed", left: elTip.x, top: elTip.y, transform: "translateX(-50%)", zIndex: 90, padding: "5px 10px", borderRadius: 6, background: C.text, color: C.bg, fontSize: 13, fontWeight: 800, fontFamily: FONT, whiteSpace: "nowrap", pointerEvents: "none", boxShadow: "0 6px 18px rgba(0,0,0,0.4)" }}>
          {elTip.text}
        </div>
      )}
      {mode === "text" && (<>
      {/* 리본 */}
      <div style={{ display: "flex", alignItems: "stretch", gap: 2, minHeight: 78, padding: "2px 10px 4px", background: C.panel, borderBottom: `1px solid ${C.line}`, overflowX: "auto" }}>
        {ribbon[tab].map((btn, i) =>
          btn === "|" ? (
            <span key={i} style={{ width: 1, margin: "12px 5px", background: C.line, flexShrink: 0 }} />
          ) : "node" in btn ? (
            <React.Fragment key={i}>{btn.node}</React.Fragment>
          ) : (
            <button key={i} type="button" onClick={btn.onClick} disabled={btn.disabled || !btn.onClick} title={btn.title || btn.label}
              style={{ minWidth: 58, maxWidth: 84, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", gap: 6, padding: "7px 6px 5px", border: 0, borderRadius: 5, background: "transparent", color: C.text, opacity: btn.disabled || !btn.onClick ? 0.35 : 1, fontSize: 12, fontWeight: 600, fontFamily: FONT, cursor: btn.disabled ? "default" : "pointer", lineHeight: 1.2, textAlign: "center", flexShrink: 0, wordBreak: "keep-all" }}
              onMouseEnter={(e) => !btn.disabled && (e.currentTarget.style.background = C.card)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
              <Icon name={btn.icon} size={23} stroke={1.6} />
              {/* 긴 이름은 브루처럼 두 줄로 (2026-12-24 사장님 "메뉴도 깔끔하게") */}
              <span>{btn.label}</span>
            </button>
          )
        )}
        {/* 요소 단추 — 리본과 같은 모양(아이콘 + 이름), 오른쪽 내보내기 옆으로 (2026-12-24 사장님 "오른쪽 정렬") */}
        <span style={{ flex: 1, minWidth: 12 }} />
        <div style={{ display: "flex", alignItems: "stretch", gap: 2, flexShrink: 0 }}>
          {(() => {
            const selL = panel === "layer" ? (project.layers || []).find((x) => x.id === selLayer) : undefined;
            const el: { icon: string; label: string; on: boolean; off?: boolean; title: string; go: () => void; txt?: string }[] = [
              // [AI 자동 편집] · [AI 이미지·영상 제작] 단추는 오른쪽 줄에서 뺐다 (2026-11-02 사장님)
              // [프로젝트] — 이 영상에 넣은 사진·영상과 프로젝트 폴더만 따로 (프리미어 프로젝트 창처럼, 2026-11-02 사장님)
              // 웹에서는 [프로젝트] 칸을 뺀다 (2026-11-08 사장님)
              // 텍스트 편집에서는 [프로젝트] 뺌 — [사진·영상] 안 '이 프로젝트'와 겹침 (2026-12-24 사장님), 타임라인에서도 뺌 (12-25)
              { icon: "image", label: "사진·영상", on: side === "library", title: "사진·영상 고르기", go: () => { if (side === "library") { setPanel(""); setLibOpen(false); } else { setPanel(""); setLibOpen(true); } } },
              // 메인텍스트 + 텍스트 = [텍스트] 하나 — 칸 위 [메인텍스트][텍스트] 탭 (2026-10-25 사장님)
              { icon: "font", label: "텍스트", on: panel === "subtitle" || panel === "subanim" || panel === "text" || selL?.type === "text", title: "텍스트 — [메인텍스트] 모양·애니메이션 · [텍스트] 넣기·꾸미기",
                go: () => {
                  if (panel === "subtitle" || panel === "subanim" || panel === "text" || selL?.type === "text") return setPanel("");
                  setSelLayer(""); // 늘 첫 페이지 (새로 넣기·디자인) — 속성은 메인텍스트·T 아이콘을 누를 때만 (2026-10-25 사장님)
                  setPanel("text");
                } },
              { icon: "sticker", label: "그래픽", on: panel === "sticker" || Boolean(selL && isSticker(selL)), title: "가격대비 짱! · 역 1분! · 초품아! — 부동산 그래픽", go: () => { setStickerTarget(""); setPanel(panel === "sticker" ? "" : "sticker"); } },
              // 화면전환 — 고른(또는 지금) 클립과 다음 클립 사이 (2026-10-19 사장님)
              { icon: "transition", label: "화면전환", on: panel === "trans", title: "화면전환 — 고른 클립과 다음 클립 사이", go: () => {
                if (panel === "trans") return setPanel("");
                const its = flat.items;
                const from = selected.length ? its.findIndex((x) => x.clip.id === selected[0]) : its.findIndex((x) => x.clip.id === cur?.clip.id);
                const next = its[Math.max(0, from) + 1];
                // 누르면 칸만 연다 — 전환은 칸에서 고를 때만 들어간다 (2026-10-30 사장님: 화면전환은 안 해도 칸은 그냥 나타나야)
                if (!next) { setTransClip(""); setPanel("trans"); return; }
                actions.openTrans(next.clip.id, false);
              } },
              { icon: "bell", label: "효과음", on: panel === "sfx" || selL?.type === "sfx", title: "효과음 — 클립(단어) 시작에 한 번", go: () => setPanel(panel === "sfx" ? "" : "sfx") },
              // [썸] 칸은 뺐다 (2026-10-30 사장님) — 썸네일은 포토studio 에서. 칸 그리기(ThumbPanel)는 남겨 둔다
              { icon: "music", label: "배경음악", on: panel === "music" || selL?.type === "music", title: "배경 음악", go: () => (panel === "music" ? setPanel("") : openMusic("")) },
              { icon: "palette", label: "템플릿", on: panel === "camTpl", title: "템플릿 — 메인 클립(카메라) 위에 자료를 얹으면 얼굴이 작은 화면으로 저절로", go: () => setPanel(panel === "camTpl" ? "" : "camTpl") },
            ];
            return el.map((x) => (
              <button key={x.label} type="button" onClick={x.go} disabled={x.off} aria-label={x.label}
                style={{ minWidth: 58, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", gap: 6, padding: "7px 6px 5px", border: 0, borderRadius: 5, background: x.on ? C.accentDim : "transparent", color: x.on ? C.text : x.off ? C.dim : C.text, opacity: x.off ? 0.45 : 1, cursor: x.off ? "default" : "pointer", fontSize: 12, fontWeight: 600, fontFamily: FONT, whiteSpace: "nowrap", flexShrink: 0 }}
                onMouseEnter={(e) => { if (!x.on && !x.off) e.currentTarget.style.background = C.card; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = x.on ? C.accentDim : "transparent"; }}>
                {x.txt ? <span style={{ fontSize: 14, fontWeight: 900, letterSpacing: -0.5 }}>{x.txt}</span> : <Icon name={x.icon} size={23} stroke={1.6} />}
                <span>{x.label}</span>
              </button>
            ));
          })()}
        </div>

      </div>

      </>)}
      {mode === "timeline" ? tlLayout : (
      <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
        {mode === "text" && (<>
        {/* 왼쪽: 미리보기 */}
        <div style={{ width: leftNow, flexShrink: 0, display: "flex", flexDirection: "column", gap: 10, padding: 16, background: C.panel, overflowY: "auto" }}>
          {previewEl}
          {/* 지금 클립 정보 */}
          {cur && (
            // 브루처럼 깔끔하게 — 둥근 카드, 가벼운 글씨 (2026-12-24 사장님 "여기도 이렇게 깔끔하게 · 폰트부터")
            <div style={{ background: "#17171a", border: "1px solid #2a2a2f", borderRadius: 12, padding: "12px 10px 8px" }}>
              {(() => {
                // 잠긴 것 [모두 풀기] — 2개 이상일 때만 (배경 화면은 빼고 늘 잠금, 2026-10-21 사장님)
                const ls = layersAt(project, cur.clip.id).filter((x) => x.lock);
                const n = ls.length + (project.settings.subLock ? 1 : 0);
                return (
                  <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 700, paddingLeft: 4, letterSpacing: -0.2 }}>클립 {cur.index + 1}</span>
                    {n >= 2 && <button type="button" onClick={() => change((p) => { for (const x of p.layers || []) if (ls.some((y) => y.id === x.id)) delete x.lock; delete p.settings.subLock; })} title="이 클립의 잠긴 것을 모두 풀어요 (배경 화면은 그대로 잠금)"
                      style={{ height: 26, padding: "0 10px", borderRadius: 5, border: `1px solid ${C.line2}`, background: "transparent", color: "#FACC15", fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>🔓 모두 풀기 ({n})</button>}
                  </div>
                );
              })()}
              {(() => {
                const c = cur.clip;
                const vis = c.visual ? project.assets[c.visual.asset] : c.src ? project.assets[c.src.asset] : null;
                const off = project.settings.off || {};
                const setOff = (k: "visual" | "source" | "voice", v: boolean) => change((p) => { p.settings.off = { ...(p.settings.off || {}), [k]: v || undefined }; });
                const silent = c.muted || c.volume === 0;
                const here0 = layersAt(project, c.id).filter((l) => !l.news); // 뉴스 자막은 메인텍스트 줄 하나로 (2026-12-24 사장님)
                // 녹화 카메라 조각은 줄 하나로 — 지금 재생 위치의 조각 (없으면 첫 조각). 옮기면 같은 구간이 함께 (2026-12-24 사장님 "카메라 부분이 이상해")
                const here = here0; // 녹화 카메라도 보통 레이어 (2026-12-24 사장님 "일반적인 레이어와 같아야")
                const isUnder = (l: Layer) => Boolean(l.under) && l.type === "image";
                // 줄 열쇠 — 녹화 카메라 조각은 "__cam" 하나, 메인텍스트(뉴스 자막 그림들)은 "__sub", 메인 화면은 "__vis"
                const keyOf = (l: Layer) => l.id;
                const audio = (l: Layer) => l.type === "music" || l.type === "sfx";
                const overs = zLayers(project, here.filter((l) => !isUnder(l))).reverse();
                const unders = zLayers(project, here.filter(isUnder)).reverse();
                const hasNews = (project.layers || []).some((l) => l.news);
                // 포토샵처럼 위가 앞 — 끌어서 순서를 바꾸는 줄들 (소리 줄은 빼고)
                // 메인텍스트 줄 자리 — 실제 층 그대로 (뉴스 자막 그림이 있는 층, 2026-12-24 사장님 "레이어가 자막 위에 카메라인데")
                const allLs = project.layers || [];
                const newsIdx = allLs.findIndex((l) => l.news);
                const below = overs.findIndex((l) => allLs.indexOf(l) < newsIdx); // 뉴스 자막보다 아래 층인 첫 줄
                const subAt = !hasNews ? 0 : below < 0 ? overs.length : below;
                const oversTop = overs.slice(0, subAt), oversBelow = overs.slice(subAt);
                const rowKeys = [...oversTop.map(keyOf), ...(hasNews ? ["__sub"] : []), ...oversBelow.map(keyOf), "__vis", ...unders.map(keyOf)];
                const dragOf = (k: string) => ({ on: rowDrag === k, start: () => setRowDrag(k), end: () => { setRowDrag(""); setRowDrop(-1); } });
                const layerRow = (l: Layer) => (
                  <div key={l.id} data-rk={audio(l) ? undefined : keyOf(l)}>
                  <TrackRow kind={l.type === "music" ? "ear" : "eye"} on={!l.off} icon={layerIcon(l)} name={layerTitle(l)} active={l.id === selLayer || (selGroup.length >= 2 && selGroup.includes(l.id))} hint="이 애셋 전체"
                    onToggle={() => {
                      if (l.news) change((p) => { const n = p.settings.news; if (n) { const s0 = new Set(n.offIds || []); if (l.off) s0.delete(l.id); else s0.add(l.id); p.settings.news = { ...n, offIds: [...s0] }; } }); // 뉴스 자막 — 다시 만들어도 꺼진 채로
                      updateLayer(l.id, { off: !l.off || undefined });
                    }}
                    onOpen={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return groupToggle(l.id); setSelGroup([]); openLayer(l.id); }}
                    // 잠금 — 모든 레이어 줄에 (휴지통 대신, 2026-12-24 사장님 "잠금이지"). 지우기는 고른 뒤 Delete 키
                    lock={audio(l) ? undefined : { locked: Boolean(l.lock), onToggle: () => updateLayer(l.id, { lock: l.lock ? undefined : true }) }}
                    drag={audio(l) ? undefined : dragOf(keyOf(l))} />
                  </div>
                );
                const dropLine = <div style={{ height: 2, margin: "1px 0", borderRadius: 1, background: C.accent }} />;
                const lineAt = (i: number) => (rowDrag && rowDrop === i ? dropLine : null);
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, color: C.sub }}
                    onDragOver={(e) => {
                      if (!rowDrag) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      // 줄 가운데보다 위면 그 줄 앞, 아래면 그 뒤 (2026-12-24 사장님 "왜 레이어 드레그가 안되나")
                      const els = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-rk]")];
                      let i = els.length;
                      for (let k = 0; k < els.length; k++) { const r = els[k].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { i = k; break; } }
                      if (i !== rowDrop) setRowDrop(i);
                    }}
                    onDrop={(e) => {
                      if (!rowDrag) return;
                      e.preventDefault();
                      const k0 = rowDrag, at = rowDrop;
                      setRowDrag(""); setRowDrop(-1);
                      const from = rowKeys.indexOf(k0);
                      if (from < 0 || at < 0 || at === from || at === from + 1) return;
                      const next = rowKeys.filter((k) => k !== k0);
                      next.splice(at > from ? at - 1 : at, 0, k0);
                      rowOrder(next);
                    }}>
                    {/* 포토샵처럼 위가 앞 (2026-12-24 사장님) — 메인텍스트 · 앞 사진·글자·카메라 · 메인 화면 · 뒤 사진 · 소리 */}
                    {oversTop.map((l, i) => <React.Fragment key={l.id}>{lineAt(i)}{layerRow(l)}</React.Fragment>)}
                    {lineAt(oversTop.length)}
                    <div data-rk={hasNews ? "__sub" : undefined}>
                    <TrackRow kind="eye" on={project.settings.subtitle.on} icon="sub" name={newsOn(project) ? "메인텍스트 · 뉴스" : "메인텍스트"} hint="메인텍스트 — 모든 클립" active={panel === "subtitle" || panel === "subanim" || selGroup.includes("__sub")}
                      onToggle={() => change((p) => { p.settings.subtitle.on = !p.settings.subtitle.on; })}
                      onOpen={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return groupToggle("__sub"); setSelLayer(""); setSelGroup([]); focusTextBasic(); setPanel("subtitle"); }}
                      // 자물쇠 늘 보이게 — 잠그면 미리보기에서 안 잡힌다 (목록에서 고르면 옮기기는 된다, 2026-12-24 사장님)
                      lock={{ locked: Boolean(project.settings.subLock), onToggle: () => change((p) => { if (p.settings.subLock) delete p.settings.subLock; else p.settings.subLock = true; }) }}
                      drag={hasNews ? dragOf("__sub") : undefined} />
                    </div>
                    {oversBelow.map((l, i) => <React.Fragment key={l.id}>{i ? lineAt(oversTop.length + (hasNews ? 1 : 0) + i) : hasNews ? lineAt(oversTop.length + 1) : null}{layerRow(l)}</React.Fragment>)}
                    {lineAt(overs.length + (hasNews ? 1 : 0))}
                    <div ref={visRowRef} data-rk="__vis">
                    <TrackRow kind="eye" on={!off.visual} icon={vis?.kind === "image" ? "image" : "video"} name={vis ? vis.name : "화면 없음 (검은 화면)"} hint="화면 레이어 — 모든 클립" active={Boolean(vis) && (visualOpen === c.id || selGroup.includes(`__vis:${c.id}`))}
                      onToggle={() => setOff("visual", !off.visual)}
                      // 누르면 고르기만 — 미리보기에서 바로 옮기기·크기 + 오른쪽 속성 칸 (메뉴는 안 띄운다, 2026-12-24 사장님)
                      onOpen={(e) => { if (!vis) return actions.openVisual(c.id); if (e.ctrlKey || e.metaKey || e.shiftKey) return groupToggle(`__vis:${c.id}`); setSelLayer(""); setSelGroup([]); openVisualXf(c.id); setVisualClip(c.id); setPanel("visual"); }}
                      lock={vis ? { locked: Boolean(c.vlock), onToggle: () => actions.toggleVisualLock?.(c.id) } : undefined} />
                    </div>
                    {unders.map((l, i) => <React.Fragment key={l.id}>{lineAt(overs.length + (hasNews ? 1 : 0) + 1 + i)}{layerRow(l)}</React.Fragment>)}
                    {lineAt(rowKeys.length)}
                    {here.filter(audio).map(layerRow)}
                    {c.type === "voice" ? (
                      <TrackRow kind="ear" on={!off.voice} icon="voice" name={c.voice ? `AI 목소리 ${(c.voice.duration || 0).toFixed(1)}초${silent ? " · 이 클립 무음" : ""}` : "목소리 없음"} danger={silent} hint="AI 목소리 레이어 — 모든 클립"
                        onToggle={() => setOff("voice", !off.voice)} onOpen={() => { setSelected([c.id]); setPanel("voice"); }} />
                    ) : (
                      <TrackRow kind="ear" on={!off.source} icon={silent ? "mute" : "mic"} name={silent ? "원본 소리 무음" : `원본 소리${c.volume && c.volume !== 1 ? ` ${Math.round(c.volume * 100)}%` : ""}`} danger={silent} hint="원본 소리 레이어 — 모든 클립"
                        onToggle={() => setOff("source", !off.source)} onOpen={() => { setSelected([c.id]); setPanel("source"); }} />
                    )}
                  </div>
                );
              })()}
            </div>
          )}
          <Hint>단어를 누르면 그 자리로 가요. 단어에 마우스를 올려 오른쪽 위 ⓧ를 누르면 그 부분이 영상에서 잘려요.</Hint>
        </div>

        {/* 경계선 — 끌어서 미리보기 크게·작게 */}
        {/* 브루처럼 보이는 선은 1px, 잡는 자리는 양옆으로 넉넉히 (2026-12-24 사장님 "경계선도 얇게") */}
        <div style={{ width: 1, flexShrink: 0, background: C.line, position: "relative", zIndex: 4 }}>
          <div onPointerDown={dragSplit} onDoubleClick={() => { setLeftW(412); try { localStorage.removeItem("studioVideo.leftW"); } catch {} }}
            title="끌어서 미리보기 크게·작게 (두 번 누르면 처음 크기)"
            onMouseEnter={(e) => { (e.currentTarget.parentElement as HTMLElement).style.background = C.accent; }} onMouseLeave={(e) => { (e.currentTarget.parentElement as HTMLElement).style.background = C.line; }}
            style={{ position: "absolute", top: 0, bottom: 0, left: -4, width: 9, cursor: "col-resize", touchAction: "none" }} />
        </div>
        </>)}

        {/* 가운데: 클립 목록 */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 24px", borderBottom: `1px solid ${C.line}` }}>
            {flat.items.length > 0 && <AllBox ids={flat.items.map((x) => x.clip.id)} selected={selected} onChange={actions.selectMany} title="클립 모두 고르기 / 풀기" label="전체" />}
            <span style={{ fontSize: 14, color: C.sub }}>클립 {flat.items.length}개 · {fmtTime(flat.total, false)}{selected.length ? ` · ${selected.length}개 고름` : ""}</span>
            <span style={{ flex: 1 }} />
            {toast && <span style={{ fontSize: 14, color: C.text, background: C.card, border: `1px solid ${C.line2}`, padding: "5px 12px", borderRadius: 5 }}>{toast}</span>}
            <button type="button" title="화면 비율 — 눌러서 바로 고르기" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setRatioMenu(ratioMenu ? null : { x: r.left, y: r.bottom + 6 }); }}
                style={{ height: 32, padding: "0 10px", border: `1px solid ${C.line2}`, borderRadius: 5, background: ratioMenu ? C.accentDim : "transparent", color: C.text, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, marginRight: 8, whiteSpace: "nowrap" }}>
                <RatioBox ratio={project.ratio} size={15} />{RATIO_LABEL[project.ratio]} {project.ratio}<Icon name="down" size={12} />
              </button>
            <div style={{ display: "flex", border: `1px solid ${C.line2}`, borderRadius: 5, overflow: "hidden" }}>
              {([["text", EDIT_NAME.text, "text"], ["timeline", EDIT_NAME.timeline, "timeline"]] as const).filter(([v]) => !project.editMode || project.editMode === v).map(([v, t, ic]) => (
                <button key={v} type="button" title={v === "timeline" ? "캡컷처럼 시간 막대에서 편집해요" : "글(단어)을 보며 편집해요"}
                  onClick={() => { setMode(v); if (v === "timeline") setSelWord(null); }}
                  style={{ height: 32, padding: "0 12px", border: 0, background: mode === v ? C.accent : "transparent", color: mode === v ? "#fff" : C.sub, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Icon name={ic} size={15} />{t}
                </button>
              ))}
            </div>
          </div>
          {(<>
          {!project.file && b.project.convert && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderBottom: `1px solid ${C.line}`, background: C.panel, fontSize: 14.5 }}>
              <Icon name="file" size={18} />
              <span style={{ flex: 1 }}>예전 폴더 방식 프로젝트예요. 파일 하나(.gss)로 바꾸면 옮기고 관리하기 쉬워요. 예전 폴더는 휴지통으로 옮겨 둬요.</span>
              <Btn small primary onClick={convertGss}>.gss 파일로 바꾸기</Btn>
            </div>
          )}
          {missingAssets.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderBottom: `1px solid ${C.line}`, background: "rgba(239,68,68,0.10)", fontSize: 14.5 }}>
              <Icon name="video" size={18} color={C.danger} />
              <span style={{ flex: 1 }}>원본 파일 {missingAssets.length}개를 찾지 못했어요: {missingAssets.slice(0, 3).map(([, a]) => a.name).join(", ")}{missingAssets.length > 3 ? " …" : ""}. 옮겼다면 다시 연결해 주세요.</span>
              {b.project.relink && <Btn small primary onClick={relinkAll}>찾아서 연결</Btn>}
            </div>
          )}
          {blank.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderBottom: `1px solid ${C.line}`, background: C.panel, fontSize: 14.5 }}>
              <Icon name="image" size={18} />
              <span style={{ flex: 1 }}>화면이 비어 있는 클립이 {blank.length}개 있어요 (검은 화면으로 나와요). 사진이나 영상을 넣어 주세요.</span>
              <Btn small primary onClick={() => { setSelected(blank.map((x) => x.clip.id)); openLib("mine"); }}>빈 클립에 화면 넣기</Btn>
            </div>
          )}
          {!photoHintHide && silentShots.length > 0 && !(b as { web?: boolean }).web && ( /* 웹은 AI 목소리가 없어 안내하지 않는다 (2026-11-05) */
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderBottom: `1px solid ${C.line}`, background: C.panel, fontSize: 14.5 }}>
              <Icon name="text" size={18} />
              <span style={{ flex: 1 }}>글이 없는 사진 클립이 {silentShots.length}개 있어요 (소리 없이 넘어가요). 클립에 글을 쓰면 AI 목소리로 읽어 줘요.</span>
              <Btn small primary onClick={() => setSelected([silentShots[0].clip.id])}>첫 클립 고르기</Btn>
              <button type="button" onClick={() => setPhotoHintHide(true)} title="닫기" style={{ border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex" }}><Icon name="close" size={18} /></button>
            </div>
          )}
          {/* 글은 있는데 AI 목소리가 없는 클립 — 한 번에 만들기 (2026-10-28 사장님: 목소리 없으면 자동 생성 요청) */}
          {(() => {
            const need = flat.items.filter((x) => x.clip.type === "voice" && !x.clip.voice && !x.clip.muted && clipText(x.clip).trim() && !busy[x.clip.id]).map((x) => x.clip.id);
            const making = Object.keys(busy).length > 0;
            if (!need.length && !making) return null;
            return (
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderBottom: `1px solid ${C.line}`, background: C.panel, fontSize: 14.5 }}>
                <Icon name="voice" size={18} />
                <span style={{ flex: 1 }}>{making ? `AI 목소리를 만드는 중… (${Object.keys(busy).length}개 남음)` : (b as { web?: boolean }).web
                  ? `목소리가 없는 장면이 ${need.length}개 있어요. AI 성우가 글을 읽게 할 수 있어요 (포인트).`
                  : `AI 목소리가 없는 클립이 ${need.length}개 있어요. 글을 그대로 성우가 읽어요.`}</span>
                {!making && <Btn small primary onClick={() => void revoice(need)}>AI 목소리 모두 만들기</Btn>}
              </div>
            );
          })()}
          {/* 녹화·촬영 영상에 글이 하나도 없을 때만 — 자동 자막 안내 */}
          {!autoSubHide && noTextIds.length > 0 && noTextIds.length === srcItems.length && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderBottom: `1px solid ${C.line}`, background: C.panel, fontSize: 14.5 }}>
              <Icon name="mic" size={18} />
              <span style={{ flex: 1 }}>말소리를 글로 바꿔 자막을 만들까요? 문장마다 클립이 나뉘어요. 앞뒤를 먼저 자르면 그만큼 빨라지고 비용도 줄어요.</span>
              <Btn small primary onClick={() => { setAutoScope("empty"); setDialog("autoSub"); }}>자동 자막 만들기</Btn>
              <button type="button" onClick={() => setAutoSubHide(true)} title="닫기" style={{ border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex" }}><Icon name="close" size={18} /></button>
            </div>
          )}
          <div ref={listRef} style={{ flex: 1, overflowY: "auto", minHeight: 0 }}
            // 애셋(글자·스티커·사진·효과음·음악)을 고른 뒤 목록의 다른 곳을 누르면 — 고르기 풀기 (2026-10-19 사장님)
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("[data-layer-ui]")) return;
              if (panel === "layer" || panel === "anim") { setPanel(""); setSelLayer(""); }
            }}
            onClick={(e) => { if (e.target === e.currentTarget) { setSelected([]); setSelWord(null); } }}>
            <ClipList visSel={media?.kind === "clip" ? media.id : panel === "visual" ? visualOpen : ""} subSel={quick?.kind === "sub" ? quick.id : (panel === "subtitle" || panel === "subanim" || selGroup.includes("__sub")) ? (selected.length === 1 ? selected[0] : cur?.clip.id || "") : ""} project={project} items={flat.items} selected={selected} selWord={selWord} curClip={cur?.clip.id || ""} curWord={curWord} selWordIs={wordIs()} playing={playing} busy={busy} actions={actions} view={view} lanes={lanes} selLayer={media?.kind === "layer" ? media.id : panel === "layer" || panel === "anim" ? selLayer : ""} selGroup={panel === "layer" || panel === "anim" || media?.kind === "layer" ? selGroup : undefined} onLayerDrag={dragLayer} onDropMedia={onDropMedia} onDropLayer={onDropLayer} onDropSticker={(id) => void onDropSticker({ clipId: id })} transClip={panel === "trans" ? transClip : ""} transSel={panel === "trans" && transSel.length > 1 ? transSel : undefined} visualOpen={visualOpen} />
          </div>
          </>)}
        </div>

        {/* 오른쪽 칸 */}
        {mode === "text" && (() => {
          const keep = side === "layer" && under && under.layer === selLayer ? under.kind : "";
          return (
            <div style={{ position: "relative", display: "flex", flexShrink: 0 }}>
              {sidePanels(keep || side)}
              {keep && <div style={{ position: "absolute", inset: 0, display: "flex", zIndex: 5 }}>{sidePanels("layer")}</div>}
            </div>
          );
        })()}
      </div>
      )}

      {trimPick && (() => {
        const it = trimPick.item;
        const close = () => setTrimPick(null);
        // 사진도 같은 창 — 막대 0~30초, 끝 손잡이로 보여 줄 시간 (처음 3초)
        const still = it.kind === "image";
        const D = still ? 30 : it.duration;
        const holdOf2 = (s0: number, e0: number) => +Math.max(0.5, e0 - s0).toFixed(1);
        const asset: Asset = { id: it.id, path: it.path || "", url: it.url, kind: it.kind, name: it.name, duration: D, width: it.width, height: it.height };
        return <VideoStart key={it.id} trim asset={asset} dur={D} start={0} end={still ? 3 : D} onClose={close} onApply={() => {}}
          place={{ canReplace: selected.length > 0,
            drag: it.kind === "video" ? (s0, e0) => JSON.stringify({ lib: it, range: { s: s0, e: e0 } }) : still ? (s0, e0) => JSON.stringify({ lib: it, hold: holdOf2(s0, e0) }) : undefined,
            onPlace: (s0, e0, action) => {
            if (still) return void onPick(it, action, { hold: holdOf2(s0, e0) }).catch((e) => say(errText(e)));
            const range = { s: s0, e: e0 };
            if (it.kind === "audio") {
              if (trimPick.music) return onMusic(trimPick.music, range);
              void b.musicUse(project.dir, it.id).then((m) => onMusic(m, range)).catch((e) => say(errText(e)));
              return;
            }
            void onPick(it, action, { range }).catch((e) => say(errText(e)));
          } }} />;
      })()}
      {startClip && (() => {
        const it = flat.items.find((x) => x.clip.id === startClip);
        if (it && holdTrim(it.clip)) {
          // 영상만 넣은 클립 — 시작점(visual.s)과 길이(hold)를 자른다
          const v = it.clip.visual!;
          const hold = Number(it.clip.hold) || it.dur;
          return <VideoStart key={startClip} trim asset={project.assets[v.asset]} dur={it.dur} start={v.s} end={v.s + hold} onClose={() => setStartClip("")}
            onApply={(s, e) => {
              change((p) => {
                const c = findClip(p, startClip)?.clip;
                if (!c?.visual) return;
                c.visual = { ...c.visual, s };
                c.hold = +(e - s).toFixed(2);
              });
              say(`앞뒤를 잘랐어요 (${fmtTime(e - s, false)})`);
            }} />;
        }
        if (it && srcTrim(it.clip)) {
          const src = it.clip.src!;
          return <VideoStart key={startClip} trim asset={project.assets[src.asset]} dur={it.dur} start={src.s} end={src.e} onClose={() => setStartClip("")}
            onApply={(s, e) => {
              change((p) => {
                const c = findClip(p, startClip)?.clip;
                if (!c?.src) return;
                c.src = { ...c.src, s, e };
                // 잘라낸 곳의 단어는 빼고, 남은 단어 시각은 구간 안으로
                if (c.words?.length) {
                  c.words = c.words.filter((w) => (w.s + w.e) / 2 >= s && (w.s + w.e) / 2 <= e).map((w) => ({ ...w, s: Math.max(s, w.s), e: Math.min(e, w.e) }));
                  c.text = c.words.map((w) => w.w).join(" ");
                }
              });
              say(`앞뒤를 잘랐어요 (${fmtTime(e - s, false)})`);
            }} />;
        }
        const a = it?.clip.visual ? project.assets[it.clip.visual.asset] : null;
        if (!it || !a || a.kind !== "video") return null;
        // 목소리 클립에 넣은 영상 — 앞뒤 자르기 (2026-10-21 사장님: 시작·끝을 잘라 쓸 부분만). 짧으면 끝 장면에서 멈춤
        const v0 = it.clip.visual!;
        // 이어 붙일 수 있는 다음 클립 — 같은 씬에서 바로 뒤로 (목소리 클립만, 최대 12개). 지금 이어진 수 = 같은 영상 + visualCont 가 이어지는 만큼
        const k0 = flat.items.indexOf(it);
        const nexts: { id: string; label: string; dur: number; on: boolean }[] = [];
        for (let k = k0 + 1; k < flat.items.length && nexts.length < 12; k++) {
          const x = flat.items[k];
          if (x.sceneId !== it.sceneId || x.clip.type !== "voice" || x.clip.card) break;
          nexts.push({ id: x.clip.id, label: `${k + 1}번`, dur: x.dur, on: Boolean(x.clip.visualCont && x.clip.visual?.asset === v0.asset) });
        }
        let had = 0;
        while (had < nexts.length && nexts[had].on) had++;
        // 앞쪽 빈칸 클립 — 같은 씬에서 바로 앞으로, 화면이 없는 목소리 클립만 (가까운 것부터, 최대 12개)
        const prevs: { id: string; label: string; dur: number }[] = [];
        for (let k = k0 - 1; k >= 0 && prevs.length < 12; k--) {
          const x = flat.items[k];
          if (x.sceneId !== it.sceneId || x.clip.type !== "voice" || x.clip.card || x.clip.visual) break;
          prevs.push({ id: x.clip.id, label: `${k + 1}번`, dur: x.dur });
        }
        const lead0 = Number(it.clip.visualLead) || 0;
        return <VideoStart key={startClip} trim need={it.dur} asset={a} dur={it.dur} start={Math.max(0, (v0.s || 0) - lead0)} end={v0.e ?? Math.min(a.duration || it.dur, (v0.s || 0) + it.dur)} onClose={() => setStartClip("")}
          chain={{ self: `${k0 + 1}번`, next: nexts, count: had, prev: prevs }}
          lead={k0 > 0 && !prevs.length ? (() => { const pv = flat.items[k0 - 1]; const g = Math.max(tailGap(project, pv), Number(it.clip.visualLead) || 0); return g > 0.05 ? { label: `${k0}번 끝`, gap: g, on: (Number(it.clip.visualLead) || 0) > 0.05 } : undefined; })() : undefined}
          onApply={(s, e, n = 0, m = 0, lead = 0) => {
            change((p) => {
              const c = findClip(p, startClip)?.clip;
              if (!c?.visual) return;
              // 앞 클립 모자란 끝 채우기 — 창 시작(s)은 앞 클립 끝부분부터, 이 클립 자기 부분은 s + lead 부터
              if (lead > 0.05) { c.visualLead = +lead.toFixed(3); s = +(s + lead).toFixed(3); } else delete c.visualLead;
              // 앞 빈칸부터 — 맨 앞 클립이 시작점, 그 뒤(이 클립 포함)는 이어서
              const front = prevs.slice(0, m).reverse();
              if (front.length) {
                front.forEach((x, k) => {
                  const d = findClip(p, x.id)?.clip;
                  if (!d) return;
                  d.visual = { asset: v0.asset, s: k === 0 ? s : 0 };
                  d.visualHold = true;
                  if (k === 0) delete d.visualCont; else d.visualCont = true;
                });
                c.visual = { asset: c.visual.asset, s: 0 };
                c.visualCont = true;
              } else c.visual = n > 0 ? { asset: c.visual.asset, s } : { ...c.visual, s, e };
              c.visualHold = true;
              nexts.forEach((x, k) => {
                const d = findClip(p, x.id)?.clip;
                if (!d) return;
                if (k < n) { d.visual = { asset: v0.asset, s: 0 }; d.visualCont = true; d.visualHold = true; }
                else if (x.on) { d.visual = null; delete d.visualCont; delete d.visualHold; } // 이어 붙이기를 줄였으면 — 그 클립은 빈칸으로
              });
            });
            say(n + m > 0 ? `영상 하나를 ${n + m + 1}개 클립에 이어 붙였어요` : `앞뒤를 잘랐어요 (${fmtTime(e - s, false)})`);
          }} />;
      })()}
      {/* 영상 이어 깔기 (컷편집처럼, 2026-10-21 사장님) */}
      {rollEdit && (
        <RollDialog project={project} roll={rollEdit} ensureAsset={ensureAsset} onClose={() => setRollEdit(null)}
          onSave={(r) => { change((p) => { p.rolls = [...(p.rolls || []).filter((x) => x.id !== r.id), r]; }); say(`영상 ${r.items.length}개를 이어 깔았어요`); }}
          onRemove={(project.rolls || []).some((x) => x.id === rollEdit.id) ? () => { change((p) => { p.rolls = (p.rolls || []).filter((x) => x.id !== rollEdit.id); }); say("영상 이어 깔기를 지웠어요"); } : undefined} />
      )}
      {/* 화면 위 영상 — 비디오 시작점 변경 (영상 안 어디부터 쓸지 · 적용 범위 길이만큼 파란 창) */}
      {startLayer && (() => {
        const l = (project.layers || []).find((x) => x.id === startLayer);
        const a = l?.asset ? project.assets[l.asset] : null;
        if (!l || !a || a.kind !== "video") return null;
        const ids = flat.items.map((x) => x.clip.id);
        const i0 = ids.indexOf(l.from), i1 = ids.indexOf(l.to);
        const span = i0 >= 0 && i1 >= i0 ? flat.items.slice(i0, i1 + 1).reduce((t, x) => t + x.dur, 0) : 3;
        return <VideoStart key={startLayer} asset={a} dur={span} start={Number(l.vs) || 0} onClose={() => setStartLayer("")}
          onApply={(s0) => { updateLayer(l.id, { vs: +s0.toFixed(2) }); say(`영상 시작점을 ${fmtTime(s0, false)}로 바꿨어요`); }} />;
      })()}
      {soundPop && (() => {
        const c = findClip(project, soundPop.id)?.clip;
        if (!c) return null;
        const isVoice = c.type === "voice";
        // 모든 클립 = 같은 종류(AI 목소리 / 원본 소리) 클립 모두
        const same = flat.items.map((x) => x.clip).filter((x) => (isVoice ? x.type === "voice" : isSrc(x))).map((x) => x.id);
        // 적용 범위 — 이 클립에만(처음) / 선택 클립(고른 클립) / 모든 클립(같은 종류)
        const sel = selected.length > 1 && selected.includes(c.id) ? selected : [c.id];
        // 바꾸는 동안은 이 클립만 — 위 [이 클립에만][선택 클립][모든 클립]을 누르면 그 클립들에 넣고 닫는다
        const ids = [c.id];
        const applyScope = (sc: "one" | "sel" | "all") => {
          const targets = (sc === "all" ? same : sc === "sel" ? sel : []).filter((x) => x !== c.id);
          if (targets.length) {
            change((p) => {
              const src = findClip(p, c.id)?.clip;
              if (!src) return;
              for (const id of targets) {
                const x = findClip(p, id)?.clip;
                if (!x) continue;
                x.volume = src.volume;
                x.muted = src.muted;
                if (x.type === "voice" ? x.voice?.duration || src.speed : x.src) x.speed = src.speed;
              }
            });
            say(`볼륨·빠르기를 클립 ${targets.length + 1}개에 넣었어요`);
          }
          setSoundPop(null);
        };
        const each = (fn: (x: Clip) => void, first = true) => change((p) => { for (const id of ids) { const x = findClip(p, id)?.clip; if (x) fn(x); } }, first);
        const sp = isVoice ? speedOf(c, project.settings) : srcSpeed(c);
        return <SoundMenu title={isVoice ? `AI 목소리 · ${findVoice(c.voiceId || project.settings.voice.id)?.name || ""}` : "원본 소리"} x={soundPop.x} y={soundPop.y} lenOnly={soundPop.lenOnly} count={ids.length} scope={soundScope} selCount={sel.length} allCount={same.length} onScope={applyScope}
          muted={Boolean(c.muted)} value={c.volume ?? 1} speed={sp}
          onMute={(v) => each((x) => { x.muted = v || undefined; })}
          onVolume={(v, first) => each((x) => { x.volume = Math.abs(v - 1) < 0.001 ? undefined : +v.toFixed(2); }, first)}
          onSpeed={(v) => each((x) => { if (x.type === "voice" ? x.voice?.duration : x.src) x.speed = x.type !== "voice" && Math.abs(v - 1) < 0.001 ? undefined : v; })}
          onVoice={isVoice ? () => setPanel("voice") : undefined} onRedo={isVoice ? () => revoice(ids, true) : undefined} onClose={() => setSoundPop(null)}
          len={flat.items.find((x) => x.clip.id === c.id)?.dur}
          base={isVoice ? (c.voice?.duration ? c.voice.duration / speedOf(c, project.settings) + voiceGap(c, project.settings) : undefined) : c.src ? clipDuration(c, project.settings) : undefined}
          pad={isVoice ? Number(c.pad) || 0 : 0}
          onLength={(T) => setClipLength(c.id, T)}
          lenMin={isVoice ? (c.voice?.duration ? c.voice.duration / speedOf(c, project.settings) + voiceGap(c, project.settings) : 0.5) : 0.3}
          lenMax={isVoice ? undefined : c.src ? (project.assets[c.src.asset]?.duration ?? c.src.e) - c.src.s : undefined} />;
      })()}
      {/* 미리보기 오른쪽 클릭 — 잠그기 · 잠긴 것 풀기 (클립 메뉴와 같은 모양, 2026-10-21 사장님) */}
      {previewMenu && (() => {
        const close = () => setPreviewMenu(null);
        const t = previewMenu.target;
        const l = t && !t.startsWith("__") ? (project.layers || []).find((x) => x.id === t) : null;
        if (l) return <QuickMenu key={"pm" + l.id} title={`${layerName(l)} · ${layerTitle(l)}`} what="미리보기" x={previewMenu.x} y={previewMenu.y} onClose={close} items={[
          { icon: "lock", label: "잠그기", desc: "미리보기에서 눌러도 안 잡혀요. 왼쪽 목록의 노란 자물쇠나 빈 곳 오른쪽 클릭으로 풀어요", run: () => { updateLayer(l.id, { lock: true }); setSelLayer(""); setPanel(""); say(`"${layerTitle(l)}"을 잠갔어요`); } },
          { icon: "gear", label: "속성", desc: "오른쪽 칸에서 고쳐요", run: () => openLayer(l.id) },
        ]} />;
        if (t === "__sub") return <QuickMenu key="pmsub" title="메인텍스트" what="미리보기" x={previewMenu.x} y={previewMenu.y} onClose={close} items={[
          { icon: "lock", label: "잠그기", desc: "메인텍스트가 미리보기에서 안 잡혀요 (모든 클립)", run: () => { change((p) => { p.settings.subLock = true; }); say("메인텍스트를 잠갔어요"); } },
          { icon: "gear", label: "속성", desc: "오른쪽 메인텍스트 칸", run: () => actions.pickSub?.(previewMenu.clipId) },
        ]} />;
        if (t === "__visual") {
          // 화면 크기·위치 맞추기에 바로 쓰는 것만 (2026-12-23 사장님) — 볼륨·속도·AI 그림·삭제는 클립 화면 메뉴에
          const vid = previewMenu.clipId;
          const vc = findClip(project, vid)?.clip;
          const b0 = () => vc?.box || player.current?.visualBox?.(vid) || { x: 0.5, y: 0.5, w: 1 };
          const norm = (r: number) => (((r % 360) + 540) % 360) - 180;
          const rotBy = (d: number) => change((p) => { const x = findClip(p, vid)?.clip; if (x) x.rot = norm((Number(x.rot) || 0) + d) || undefined; });
          const shapeTo = (sh: ShapeId) => change((p) => { const x = findClip(p, vid)?.clip; if (!x) return; if (!x.box) x.box = { ...b0() }; if (sh === "rect") delete x.shape; else x.shape = sh; });
          return <QuickMenu key="pmvis" title="배경 화면" what="미리보기" x={previewMenu.x} y={previewMenu.y} onClose={close} items={[
            { icon: "ratio", label: "화면에 꽉 채우기", desc: "빈 곳 없이 잘라서 화면을 채워요", run: () => clipFit(vid, "cover") },
            { icon: "image", label: "화면 안에 다 보이게", desc: "잘리지 않게 줄여서 사진 전체를 보여 줘요 (위아래나 양옆이 비어요)", run: () => clipFit(vid, "contain") },
            { icon: "ratio", label: "가운데로", desc: "크기는 그대로, 자리만 가운데로", run: () => change((p) => { const x = findClip(p, vid)?.clip; if (x) x.box = { ...b0(), x: 0.5, y: 0.5 }; }) },
            { icon: "undo", label: "원래대로", desc: "직접 바꾼 크기·위치를 지우고 채우기대로 돌려요", run: () => change((p) => { const x = findClip(p, vid)?.clip; if (x) delete x.box; }) },
            { icon: "image", label: "모양", desc: "동그라미·별·방사형 … (테두리·그림자는 오른쪽 칸)", page: () => (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
                {SHAPES.map((x) => (
                  <button key={x.id} type="button" title={x.label} onClick={() => shapeTo(x.id)} style={{ ...quickChip((vc?.shape || "rect") === x.id), height: 44, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, padding: 0 }}>
                    <svg width={24} height={16} viewBox="0 0 24 16"><path d={shapePath(x.id, 24, 16)} fill="currentColor" /></svg>
                    <span style={{ fontSize: 10.5 }}>{x.label}</span>
                  </button>
                ))}
              </div>
            ) },
            { icon: "flipH", label: "반전", desc: "거울처럼 뒤집어요", page: () => (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
                <button type="button" onClick={() => clipFlip(vid, "x")} style={quickChip(Boolean(vc?.flipX))}>좌우 반전</button>
                <button type="button" onClick={() => clipFlip(vid, "y")} style={quickChip(Boolean(vc?.flipY))}>상하 반전</button>
              </div>
            ) },
            { icon: "undo", label: "돌리기", desc: "90도씩 돌려요 (자세히는 오른쪽 칸)", page: () => (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
                <button type="button" onClick={() => rotBy(-90)} style={quickChip(false)}>↺ 왼쪽 90°</button>
                <button type="button" onClick={() => rotBy(90)} style={quickChip(false)}>↻ 오른쪽 90°</button>
              </div>
            ) },
            { icon: "copy", label: "이 크기·위치를 모든 클립에", desc: "지금 맞춘 크기·위치·모양을 다른 클립 화면에도 똑같이 넣어요 (되돌리기 Ctrl+Z)", run: () => {
              const nb = { ...b0() };
              const look = { shape: vc?.shape, shapeLine: vc?.shapeLine, shapeColor: vc?.shapeColor, shapeShadow: vc?.shapeShadow };
              let k = 0;
              change((p) => { for (const sc of p.scenes) for (const x of sc.clips) { if (!(x.visual || (x.type !== "voice" && x.src))) continue; x.box = { ...nb }; Object.assign(x, look); for (const kk of ["shape", "shapeLine", "shapeColor", "shapeShadow"] as const) if (x[kk] === undefined) delete x[kk]; k++; } });
              say(`클립 ${k}개에 똑같이 넣었어요`);
            } },
            { icon: "swap", label: "교체", desc: "다른 사진·영상으로 바꿔요. 자리·크기는 그대로예요", run: () => actions.openVisual(vid) },
            { icon: "lock", label: "다시 잠그기", desc: "배경 화면은 기본으로 잠겨 있어요", run: () => setVisualOpen("") },
          ]} />;
        }
        // 빈 곳 — 이 화면에서 잠긴 것 풀기
        const locked = [
          ...layersAt(project, previewMenu.clipId).filter((x) => x.lock && x.type !== "music" && x.type !== "sfx").map((x) => ({ key: x.id, name: layerTitle(x), icon: layerIcon(x), go: () => updateLayer(x.id, { lock: undefined }) })),
          ...(project.settings.subLock ? [{ key: "__sub", name: "메인텍스트", icon: "sub", go: () => change((p) => { delete p.settings.subLock; }) }] : []),
        ];
        const it = flat.items.find((x) => x.clip.id === previewMenu.clipId);
        const hasBg = Boolean(it && (it.clip.visual || (it.clip.type !== "voice" && it.clip.src)));
        return <QuickMenu key="pmempty" title={locked.length ? `잠긴 것 ${locked.length}개 — 누르면 풀려요` : "이 화면에 잠긴 것이 없어요"} what="미리보기" x={previewMenu.x} y={previewMenu.y} onClose={close} items={[
          // 잠긴 것을 바로 — 누르면 풀림 (2026-10-21 사장님: 두 번 들어가지 않게)
          ...locked.map((x) => ({ icon: x.icon, label: `${x.name} 풀기`, desc: "잠금을 풀어 미리보기에서 다시 잡히게 해요", run: x.go })),
          ...(hasBg ? [{ icon: "screen", label: "배경 화면 옮기기·크기", desc: "배경 화면은 기본으로 잠겨 있어요. 누르면 이 클립만 풀려요", run: () => openVisualXf(previewMenu.clipId) }] : []),
        ]} />;
      })()}
      {clipMenu && (() => {
        // 타임라인 클립·레이어 오른쪽 단추 메뉴 — 캡컷처럼 고른 것에 바로 할 수 있는 것 모두 (2026-12-24 사장님)
        const pk = clipMenu.pk;
        const close = () => setClipMenu(null);
        const press = (key: string, ctrl = false) => window.dispatchEvent(new KeyboardEvent("keydown", { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, ctrlKey: ctrl }));
        const clipIds = picks.filter((x) => x.kind === "clip").map((x) => x.id);
        const viaKeys = (...keys: string[]) => { if (clipIds.length) setSelected(clipIds); let d = 0; for (const k of keys) { setTimeout(() => press(k, true), d); d += 30; } }; // 단축키와 똑같이 (고른 클립을 먼저 맞춘다)
        const clip = pk.kind !== "layer" && pk.kind !== "trans" ? flat.items.find((x) => x.clip.id === pk.id)?.clip : undefined;
        const lay = pk.kind === "layer" ? (project.layers || []).find((x) => x.id === pk.id) : undefined;
        const asset = lay?.asset ? project.assets[lay.asset] : clip?.src ? project.assets[clip.src.asset] : undefined;
        let link: boolean | null = null; // true = 다시 연결, false = 연결 해제, null = 없음
        if (lay) link = lay.pair ? true : asset?.kind === "video" && asset.hasAudio ? false : null;
        else if (clip && (clip.src || (clip.type === "voice" && clip.voice))) link = Boolean(clip.unlink);
        const srcIds = [...new Set(picks.filter((x) => x.kind === "clip" || x.kind === "src").map((x) => x.id))].filter((id) => flat.items.some((x) => x.clip.id === id && x.clip.type === "source" && x.clip.src));
        const canPaste = clipboard.current.length > 0 || layerClip.current.length > 0;
        type It = { t: string; k?: string; run: () => void; off?: boolean; danger?: boolean } | "-";
        const items: It[] = [
          { t: "복사", k: "Ctrl C", run: () => viaKeys("c") },
          { t: "잘라내기", k: "Ctrl X", run: () => viaKeys("x") },
          { t: "붙여넣기", k: "Ctrl V", run: () => viaKeys("v"), off: !canPaste },
          { t: "복제", run: () => viaKeys("c", "v") },
          { t: "삭제", k: "Del", run: removePicked, danger: true },
          "-",
          { t: "재생 막대에서 분할", k: "Ctrl B", run: splitPicked },
          { t: "재생 막대 앞 지우기", k: "Q", run: () => trimPicked("l") },
          { t: "재생 막대 뒤 지우기", k: "W", run: () => trimPicked("r") },
          "-",
          ...(((lay && !lay.news && (lay.type === "music" || asset?.kind === "video")) || clip) && pk.kind !== "sub" ? [((ok) => ({ t: "동기화", k: ok ? undefined : "두 개 선택", off: !ok, run: () => void syncSound() }))(Boolean(syncPick())) as It, "-" as It] : []),
          { t: "클립 교체", run: () => void replacePicked(pk), off: !(clip || (lay && lay.type === "image" && !lay.news)) },
          "-",
          ...(lay?.type === "text" ? [{ t: "메인텍스트로 다시 넣기", run: () => attachSub([lay.id]), off: !backAt(project, [lay.id]) } as It] : []),
          ...(pk.kind === "sub" ? [{ t: "텍스트로 떼어 내기", run: () => detachSub(pk.id, undefined, picks.find((x) => x.kind === "sub" && x.id === pk.id)?.lines) } as It] : []),
          { t: "좌우 반전", run: flipPicked, off: !(clip || lay?.type === "image") },
          ...(link !== null ? [{ t: link ? "화면과 소리 다시 연결" : "화면과 소리 연결 해제", run: () => linkPick(pk, link as boolean) } as It] : []),
          "-",
          { t: srcIds.length > 1 ? `AI 음성 분석 — 고른 클립 ${srcIds.length}개` : "AI 음성 분석 — 이 클립", run: () => void autoSub(srcIds, true), off: !srcIds.length || Boolean(bgSub) },
          { t: mode === "timeline" ? "무음·군말 삭제" : "무음 삭제", run: () => void openSilence(), off: !srcIds.length },
          ...(clip && project.editMode !== "timeline" ? [{ t: "텍스트 편집에서 보기", run: () => { setMode("text"); setSelected([clip.id]); setTimeout(() => document.querySelector(`[data-clip="${clip.id}"]`)?.scrollIntoView({ block: "center" }), 200); } } as It] : []),
          ...(asset?.path && !(b as { web?: boolean }).web ? ["-" as It, { t: "파일 위치 열기", run: () => void b.showFile(asset.path) } as It] : []),
        ];
        const H = items.reduce((n, x) => n + (x === "-" ? 9 : 30), 10);
        const top = Math.max(8, Math.min(clipMenu.y, window.innerHeight - H - 8));
        const left = Math.min(clipMenu.x, window.innerWidth - 248);
        return (
          <div style={{ position: "fixed", inset: 0, zIndex: 300 }} onPointerDown={close} onContextMenu={(e) => { e.preventDefault(); close(); }}>
            <div onPointerDown={(e) => e.stopPropagation()} style={{ position: "fixed", left, top, width: 240, padding: 5, borderRadius: 9, background: "#26262b", border: "1px solid #38383e", boxShadow: "0 12px 32px rgba(0,0,0,.55)", fontFamily: FONT }}>
              {items.map((x, i) => x === "-" ? <div key={i} style={{ height: 1, background: "#38383e", margin: "4px 6px" }} /> : (
                <button key={i} type="button" disabled={x.off} onClick={() => { close(); x.run(); }}
                  onMouseEnter={(e) => { if (!x.off) e.currentTarget.style.background = "#34343a"; }} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  style={{ display: "flex", alignItems: "center", width: "100%", height: 30, padding: "0 10px", border: 0, borderRadius: 5, background: "transparent", color: x.off ? "#5c5c63" : x.danger ? "#ff6b6b" : "#e8e8ea", fontSize: 12.5, fontWeight: 500, fontFamily: FONT, cursor: x.off ? "default" : "pointer", textAlign: "left" }}>
                  <span style={{ flex: 1 }}>{x.t}</span>
                  {x.k && <span style={{ fontSize: 11, color: "#8a8a92" }}>{x.k}</span>}
                </button>
              ))}
            </div>
          </div>
        );
      })()}
      {ratioMenu && <QuickMenu title="화면 비율 — 누르면 바로 바뀌어요" what="화면 비율" x={ratioMenu.x} y={ratioMenu.y} onClose={() => setRatioMenu(null)}
        items={[...RATIO_PICK.map((r) => ({ icon: "ratio", iconEl: <RatioBox ratio={r} />, label: `${RATIO_LABEL[r]} (${r})${ratioLocked(r) ? " · 앱" : ""}`, desc: r === "9:16" ? "세로 영상 — 쇼츠·릴스·틱톡" : r === "16:9" ? "가로 영상 — 유튜브" : r === "1:1" ? "정사각형 — 피드" : r === "4:5" ? "인스타그램 피드 세로" : "예전 TV 화면 비율", on: project.ratio === r, run: () => { if (ratioLocked(r) && askApp("wide")) return; setRatio(r); } })),
          { icon: "gear", label: "채우기·자세히", desc: "사진·영상을 화면에 어떻게 채울지 (오른쪽 칸)", run: () => setPanel("ratio") }]} />}
      {/* 클립 아이콘 메뉴 — 메인텍스트 · 화면전환 (사진·글자·효과음 메뉴와 같은 생김새, 2026-10-21 사장님) */}
      {quick && (() => {
        const items = flat.items;
        const i = items.findIndex((x) => x.clip.id === quick.id);
        const it = items[i];
        if (!it) return null;
        const close = () => setQuick(null);
        const n = i + 1;
        if (quick.kind === "sub") {
          const s = subNow();
          const px = Math.round(Math.min(...RATIO_SIZE[project.ratio]) * 0.062);
          const subText = typeof it.clip.subText === "string" ? it.clip.subText : clipText(it.clip);
          const scope = subSel ? `고른 클립 ${selected.length}개에 적용` : "전체 클립에 적용";
          const COLORS = ["#FFFFFF", "#FFE000", "#FF8A00", "#FF3B30", "#3DFF7A", "#38D9FF", "#FF4FA3", "#111111"];
          const auto = s.posAuto === true && typeof s.x !== "number";
          return <QuickMenu key={"qs" + it.clip.id} title={`메인텍스트 · 클립 ${n} · ${scope}`} what="메인텍스트" x={quick.x} y={quick.y} onClose={close} items={[
            { icon: "pen", label: "글 고치기", desc: "이 클립 자막 글만 고쳐요 (목소리는 그대로)", page: () => <QuickText value={subText} onSave={(t) => { actions.editSub(it.clip.id, t); close(); }} /> },
            { icon: "text", label: "글자 크기", desc: `${scope} — 끌면 바로 바뀌어요`, page: () => <QuickSlider label="글자 크기" value={s.size ?? 100} min={40} max={260} step={5} show={`${Math.round(((s.size ?? 100) / 100) * px)}`} onChange={(v) => applySub({ size: v })} /> },
            { icon: "palette", label: "색·테두리", desc: `${scope} — 글자 색과 테두리`, page: () => (
              <>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>글자 색</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 4, marginBottom: 10 }}>
                  {COLORS.map((c) => <button key={c} type="button" onClick={() => applySub({ color: c })} title={c} style={{ height: 22, borderRadius: 4, border: `2px solid ${(s.color || "#FFFFFF").toUpperCase() === c ? C.accent : C.line2}`, background: c, cursor: "pointer", padding: 0 }} />)}
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, padding: "3px 0", cursor: "pointer" }}>
                  <input type="checkbox" checked={Number(s.outlineWidth ?? 3) > 0} onChange={(e) => applySub({ outlineWidth: e.target.checked ? 3 : 0 })} style={{ width: 16, height: 16, accentColor: C.accent }} />테두리
                </label>
              </>
            ) },
            { icon: "screen", label: "위치", desc: `${scope} — 화면 위아래 어디에 둘지`, page: () => (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5 }}>
                <button type="button" onClick={() => applySub({ posAuto: true, position: autoSubPosition(project.ratio), x: undefined, y: undefined })} style={quickChip(auto)}>자동</button>
                {([["top", "상단"], ["middle-high", "중상단"], ["middle", "중단"], ["middle-low", "중하단"], ["bottom", "하단"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => applySub({ position: k, x: undefined, y: undefined, posAuto: false })} style={quickChip(!auto && typeof s.x !== "number" && s.position === k)}>{l}</button>
                ))}
              </div>
            ) },
            { icon: "transition", label: "애니메이션", desc: "나타날 때·사라질 때 움직임을 넣어요 (오른쪽 칸)", run: () => { actions.selectClip(it.clip.id, false); setPanel("subanim"); } },
            // 숨기기 — [이 클립에서만] / [전체] 두 갈래 (2026-10-21 사장님)
            ...(() => {
              const clipOn = subStyleOf(project.settings, it.clip).on !== false;
              const allOn = project.settings.subtitle.on !== false;
              const setClip = (on: boolean) => change((p) => {
                const c = findClip(p, it.clip.id)?.clip;
                if (!c) return;
                const o: Record<string, unknown> = { ...(c.subStyle || {}) };
                if (on === allOn) delete o.on; else o.on = on;
                c.subStyle = Object.keys(o).length ? (o as Clip["subStyle"]) : undefined;
              });
              const row = (on: boolean, label: string, go: () => void) => <button key={label} type="button" onClick={() => { go(); close(); }} style={{ ...quickChip(on), width: "100%", height: 34, marginBottom: 5, fontSize: 13 }}>{label}</button>;
              return [{ icon: "eye", label: clipOn ? "자막 숨기기" : "자막 보이기", desc: "이 클립에서만 또는 영상 전체에서 자막을 끄거나 켜요", page: () => (
                <>
                  {clipOn ? row(false, "이 클립에서만 숨기기", () => setClip(false)) : row(false, "이 클립 다시 보이기", () => setClip(true))}
                  {allOn ? row(false, "전체 숨기기", () => applySub({ on: false }, true, true)) : row(false, "전체 보이기", () => applySub({ on: true }, true, true))}
                </>
              ) }];
            })(),
            { icon: "font", label: "텍스트로 떼어 내기", desc: "이 클립 자막을 같은 자리·모양의 텍스트로 떼어 내요. 텍스트는 마음대로 옮기고 꾸밀 수 있어요", run: () => detachSub(it.clip.id) },
            { icon: "gear", label: "자세히 (오른쪽 칸)", desc: "글꼴·디자인·템플릿까지 오른쪽 메인텍스트 칸에서", run: () => actions.pickSub?.(it.clip.id) },
          ]} />;
        }
        const tr = it.clip.trans;
        const prev = items[i - 1];
        if (!tr || !prev) return null;
        const setTr = (patch: Partial<NonNullable<Clip["trans"]>>) => change((p) => { for (const id of transTargets(it.clip.id)) { const c = findClip(p, id)?.clip; if (c?.trans) c.trans = { ...c.trans, ...patch }; } });
        const len = Number(tr.a) + Number(tr.b);
        return <QuickMenu key={"qt" + it.clip.id} title={`화면전환 · 클립 ${n - 1} → ${n} · ${transLabel(tr.type)}`} what="화면전환" x={quick.x} y={quick.y} onClose={close} items={[
          { icon: "transition", label: "전환 바꾸기", desc: "자주 쓰는 전환 — 전체 목록은 [더 보기]", page: () => (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5 }}>
                {TRANSITIONS.filter((x) => x.tier === "basic").map((x) => <button key={x.id} type="button" onClick={() => setTr({ type: x.id })} style={quickChip(tr.type === x.id)}>{x.label}</button>)}
              </div>
              <button type="button" onClick={() => { close(); actions.openTrans(it.clip.id, false); }} style={{ ...quickChip(false), width: "100%", marginTop: 8 }}>더 보기 (오른쪽 칸)</button>
            </>
          ) },
          { icon: "speed", label: "길이", desc: `지금 ${len.toFixed(1)}초 — 앞뒤 클립이 섞이는 시간`, page: () => (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
              {[0.3, 0.6, 1, 1.5].map((v) => <button key={v} type="button" onClick={() => setTr({ a: v / 2, b: v / 2 })} style={quickChip(Math.abs(len - v) < 0.01)}>{v}초</button>)}
            </div>
          ) },
          { icon: "play", label: "이 부분 보기", desc: "미리보기에서 전환 앞뒤를 틀어 봐요", run: () => { player.current?.seek(Math.max(0, it.start - Math.min(tr.a, prev.dur * 0.45) - 0.8)); setTimeout(() => player.current?.play(), 50); } },
          { icon: "copy", label: "모든 클립 사이에 똑같이", desc: "이 전환을 모든 클립 사이에 넣어요", run: () => allTrans({ ...tr }) },
          { icon: "close", label: "화면전환 없음", desc: "전환을 빼요 — 오른쪽 칸에 [없음]으로 보여요", danger: true, run: () => { change((p) => { const c = findClip(p, it.clip.id)?.clip; if (c) delete c.trans; }); setTransClip(it.clip.id); setPanel("trans"); say("화면전환 없음으로 바꿨어요"); } },
          // 한 번에 모두 빼기 — 칩 메뉴에서 바로 (2026-11-02 사장님: [없음]+[모두 똑같이]를 찾기 어려움)
          { icon: "close", label: "모든 화면전환 없애기", desc: "모든 클립 사이의 화면전환을 한 번에 빼요 (되돌리기 Ctrl+Z)", danger: true, run: () => allTrans(null) },
        ]} />;
      })()}
      {media && (() => {
        const items = flat.items;
        const total = items.length;
        const pos = new Map(items.map((x, i) => [x.clip.id, i + 1]));
        const close = () => setMedia(null);
        if (media.kind === "clip") {
          const c = items.find((x) => x.clip.id === media.id)?.clip;
          if (!c) return null;
          const n = pos.get(c.id) || 1;
          const a = c.visual ? project.assets[c.visual.asset] : c.src ? project.assets[c.src.asset] : null;
          return <MediaMenu key={"c" + c.id} title={`클립 ${n} · ${a?.name || "화면"}`} x={media.x} y={media.y} kind="clip"
            extra={c.visual || c.src ? [{ icon: "lock", label: "크기·위치 조절", desc: "미리보기에서 끌어 옮기고 모서리로 크기를 바꿔요. 오른쪽 칸에서 숫자로 맞추고 적용 범위도 골라요 (미리보기에서 화면을 눌러도 돼요)", run: () => { openVisualXf(c.id); setVisualClip(c.id); setPanel("visual"); } }] : undefined}
            fit={c.fill || project.settings.fill} fits={["contain", "cover", "blur"]} flipX={c.flipX} flipY={c.flipY}
            range={{ a: n, b: n, cur: n, total }} canRemove={Boolean(c.visual)}
            onFit={(f) => clipFit(c.id, f)} onFlip={(ax) => clipFlip(c.id, ax)} onReplace={() => actions.openVisual(c.id)}
            ai={{ last: IMAGE_STYLES.find((x) => x.id === lastAiStyle()), styles: IMAGE_STYLES, onPick: (sid) => void aiVisual(c.id, sid) }}
            onStart={canStart(c) ? () => setStartClip(c.id) : undefined} trim={canTrim(c)} sound={soundOf(c)}
            // 영상 속도 — 촬영·녹화 영상 클립 (2026-10-19 사장님). 원본 소리 칩의 빠르기와 같은 값
            speedCtl={c.type !== "voice" && c.src && project.assets[c.src.asset]?.kind === "video" ? { value: srcSpeed(c), onChange: (v) => change((p) => { const x = findClip(p, c.id)?.clip; if (x) x.speed = Math.abs(v - 1) < 0.001 ? undefined : v; }) } : undefined}
            onRange={(x, y) => clipRange(c.id, x, y)} onRemove={() => clipRemoveVisual(c.id)} onClose={close}
            motion={isPhotoClip(project, c) ? (() => {
              const photos = items.map((x) => x.clip).filter((x) => isPhotoClip(project, x)).map((x) => x.id);
              const sel = selected.filter((id) => photos.includes(id));
              const ids = (sc: "one" | "sel" | "all") => (sc === "all" ? photos : sc === "sel" && sel.length > 1 ? sel : [c.id]);
              return {
                value: c.motion || "auto", power: c.motionPower || "mid", selCount: sel.length, allCount: photos.length,
                // 사진 움직임 — 모든 사진에 [자동]이면 클립 값을 지워 전체 설정(자동)을 따르게
                onPick: (m, sc) => change((p) => { for (const id of ids(sc)) { const x = findClip(p, id)?.clip; if (x) x.motion = m === "auto" ? undefined : (m as Clip["motion"]); } if (sc === "all") p.settings.motion = m === "none" ? "none" : "auto"; }),
                onPower: (pw, sc) => change((p) => { for (const id of ids(sc)) { const x = findClip(p, id)?.clip; if (x) x.motionPower = pw === "mid" ? undefined : (pw as Clip["motionPower"]); } }),
              };
            })() : undefined} />;
        }
        const l = (project.layers || []).find((x) => x.id === media.id);
        if (!l) return null;
        const cov = layerItems(project, l, items);
        const a = cov.length ? pos.get(cov[0].clip.id) || 1 : 1;
        const b = cov.length ? pos.get(cov[cov.length - 1].clip.id) || a : a;
        const curN = cur ? pos.get(cur.clip.id) || a : a;
        const zc = zCan(project, items, l.id);
        const sr = selRange();
        const sel = sr ? { a: pos.get(sr.from) || 1, b: pos.get(sr.to) || 1, n: sr.n } : null;
        const panelOpen = () => { setSelLayer(l.id); setPanel("layer"); };
        const anim = () => { setAnimTarget(l.id); setSelLayer(l.id); setPanel("anim"); };
        // 지금 클립이 든 씬 — 적용 범위 [현재 씬의 모든 클립]·[처음부터·끝까지] (브루처럼)
        const sid = items[curN - 1]?.sceneId;
        const sIdx = items.map((x, i) => (x.sceneId === sid ? i + 1 : 0)).filter(Boolean);
        const scene = sid && sIdx.length && project.scenes.length > 1 ? { a: sIdx[0], b: sIdx[sIdx.length - 1] } : undefined;
        const copyIt = () => { menuClip.current = { l: structuredClone(l), span: Math.max(1, b - a + 1) }; };
        const tools = {
          onCopy: () => { copyIt(); say("복사했어요 — 넣을 클립을 고르고 [붙여넣기]"); },
          onCut: () => { copyIt(); removeLayer(l.id); say("잘라 냈어요 — 넣을 클립을 고르고 [붙여넣기]"); },
          onPaste: menuClip.current ? () => pasteLayer(curN) : undefined,
        };
        const common = {
          tools, scene,
          title: `${layerName(l)} · ${layerTitle(l)}`, x: media.x, y: media.y, kind: "layer" as const, range: { a, b, cur: curN, total }, sel, canRemove: true,
          onRange: (x: number, y: number) => { if (total) updateLayer(l.id, { from: items[x - 1].clip.id, to: items[y - 1].clip.id }); },
          onRemove: () => removeLayer(l.id), onClose: close,
        };
        // 글자 — 글 고치기 · 글자 크기 · 애니메이션 · 적용 범위 · 순서 · 삭제
        if (l.type === "text")
          return <MediaMenu key={"l" + l.id} {...common} what="글자" order={zc} onOrder={(o) => layerOrder(l.id, o)} onAnim={anim}
            extra={[{ icon: "pen", label: "글 고치기", desc: "오른쪽 칸에서 글·글꼴·색·테두리를 고쳐요 (미리보기에서 화면을 눌러도 돼요)", run: panelOpen }]}
            extraEnd={[{ icon: "sub", label: "메인텍스트로 바꾸기", desc: "이 글을 텍스트가 시작하는 클립의 메인텍스트로 넣고 텍스트는 지워요", run: () => textToSub(l.id) }]}
            sliders={[{ label: "글자 크기", value: l.size ?? 100, min: 40, max: 260, step: 5, show: `${l.size ?? 100}%`, onChange: (v) => updateLayer(l.id, { size: v }) }]} />;
        // 음악 — 음악 바꾸기 · 소리 크기·페이드 · 적용 범위 · 삭제
        if (l.type === "music")
          return <MediaMenu key={"l" + l.id} {...common} what="음악"
            extra={[
              // 음악 바꾸기 — 다른 곡을 고르면 이 음악 자리(범위·볼륨)는 그대로 곡만 바뀐다 (2026-11-02 사장님)
              { icon: "music", label: "음악 바꾸기", desc: "다른 곡을 골라요 — 적용 범위·소리 크기는 그대로", run: () => { close(); openMusic(l.id); } },
              { icon: "gear", label: "음악 설정", desc: "오른쪽 칸에서 시작 지점·반복 등을 바꿔요", run: panelOpen },
            ]}
            sliders={[{ label: "볼륨", value: l.volume ?? 0.15, min: 0, max: 2, step: 0.01, show: `${Math.round((l.volume ?? 0.15) * 100)}%`, onChange: (v) => updateLayer(l.id, { volume: v }) }]}
            toggles={[
              { label: "페이드인 (점점 커지며 시작)", on: (l.fadeIn ?? 0) > 0, set: (v) => updateLayer(l.id, { fadeIn: v ? 2 : 0 }) },
              { label: "페이드아웃 (점점 작아지며 끝)", on: (l.fadeOut ?? 0) > 0, set: (v) => updateLayer(l.id, { fadeOut: v ? 2 : 0 }) },
              { label: "반복 (루프)", on: l.loop !== false, set: (v) => updateLayer(l.id, { loop: v }) },
              // 음악 메뉴에서도 켜고 끈다 — 세기는 오른쪽 음악 칸에서 (2026-11-02 사장님)
              { label: "자동 음악 조절 (목소리 나올 때 음악 줄이기)", on: (l.duck || "mid") !== "off", set: (v) => updateLayer(l.id, { duck: v ? "mid" : "off" }) },
            ]} />;
        // 효과음 — 효과음 바꾸기 · 소리 크기 · 적용 범위 · 삭제
        if (l.type === "sfx")
          return <MediaMenu key={"l" + l.id} {...common} what="효과음"
            extra={[{ icon: "bell", label: "효과음 바꾸기", desc: "오른쪽 칸에서 다른 소리를 골라 들어 봐요", run: panelOpen }]}
            sliders={[{ label: "소리 크기", value: l.volume ?? 0.8, min: 0.1, max: 1, step: 0.05, show: `${Math.round((l.volume ?? 0.8) * 100)}%`, onChange: (v) => updateLayer(l.id, { volume: v }) }]} />;
        // 영상 이어 깔기 조각 — 묶음에서 저절로 만들어지니 묶음을 고친다
        if (l.roll) {
          const r = (project.rolls || []).find((x) => x.id === l.roll);
          return <QuickMenu key={"r" + l.id} title={`영상 이어 깔기 · ${l.name || ""}`} what="이어 깔기" x={media.x} y={media.y} onClose={close} items={[
            { icon: "video", label: "이어 깔기 편집", desc: "영상 차례·자르기·구간·소리를 고쳐요", run: () => { close(); if (r) setRollEdit(structuredClone(r)); } },
            { icon: "trash", label: "이어 깔기 지우기", desc: "이 묶음의 영상 조각을 모두 지워요 (클립 화면은 그대로)", danger: true, run: () => { close(); change((p) => { p.rolls = (p.rolls || []).filter((x) => x.id !== l.roll); }); say("영상 이어 깔기를 지웠어요"); } },
          ]} />;
        }
        // 사진 올리기 · 스티커
        const stk = isSticker(l);
        const vidL = isVideoLayer(l);
        const la = l.asset ? project.assets[l.asset] : null;
        return <MediaMenu key={"l" + l.id} {...common} what={stk ? (mode === "timeline" ? "스티커" : "그래픽") : vidL ? "영상" : "사진"}
          // 화면 위 영상 — [볼륨 조절] 맨 위 줄 (클립 화면 영상과 같은 칸, 처음엔 무음 · 2026-10-21 사장님)
          onStart={vidL ? () => setStartLayer(l.id) : undefined}
          sound={vidL ? { none: la?.hasAudio === false, note: "화면 위 영상의 소리예요 (AI 목소리 크기와는 따로)", muted: !((l.volume ?? 0) > 0), value: (l.volume ?? 0) > 0 ? l.volume! : 1, onMute: (v: boolean) => updateLayer(l.id, { volume: v ? 0 : (l.volume || 1) }), onVolume: (v: number) => updateLayer(l.id, { volume: v > 0 ? +v.toFixed(2) : 0 }) } : undefined}
          extra={stk && !l.pic && l.stk ? [{ icon: "pen", label: mode === "timeline" ? "글자 바꾸기" : "그래픽 글자 바꾸기", desc: "오른쪽 칸에서 그래픽 안 글자를 바꿔요 (모양·움직임은 그대로)", run: panelOpen }] : []}
          sliders={[
            { label: "크기", value: l.w ?? 0.35, min: 0.1, max: 1, step: 0.01, show: `${Math.round((l.w ?? 0.35) * 100)}%`, onChange: (v) => updateLayer(l.id, { w: v }) },
            { label: "진하기", value: l.opacity ?? 1, min: 0.2, max: 1, step: 0.05, show: `${Math.round((l.opacity ?? 1) * 100)}%`, onChange: (v) => updateLayer(l.id, { opacity: v }) },
          ]}
          fit={l.fit || "free"} fits={["free", "contain", "cover"]} flipX={l.flipX} flipY={l.flipY} order={zc}
          onFit={(f) => updateLayer(l.id, { fit: f === "blur" ? "contain" : f })}
          onFlip={(ax) => updateLayer(l.id, ax === "x" ? { flipX: !l.flipX || undefined } : { flipY: !l.flipY || undefined })}
          onReplace={() => { if (stk && mode === "timeline") { setLeftKind("sticker"); say("왼쪽 [스티커]에서 새로 고른 뒤 이것은 지우세요"); } else if (stk) { setStickerTarget(l.id); setPanel("sticker"); } else { setOverlayTarget(l.id); openLib("mine", true); } }}
          onOrder={(o) => layerOrder(l.id, o)} onAnim={anim} />;
      })()}
      {pop && (() => {
        const l = (project.layers || []).find((x) => x.id === pop.id);
        if (!l) return null;
        return <LayerPopup key={l.id} project={project} layer={l} items={flat.items} selRange={selRange()} x={pop.x} y={pop.y}
          onChange={(patch) => updateLayer(l.id, patch)} onRemove={() => removeLayer(l.id)} onClose={() => setPop(null)} onZ={(o) => layerOrder(l.id, o)}
          onAnim={l.type === "text" ? () => { setAnimTarget(l.id); setSelLayer(l.id); setPanel("anim"); setPop(null); } : undefined} />;
      })()}
      {work && <Modal title=""><Working title={work.title} detail={work.detail} frac={work.frac} /></Modal>}
      {bgSub && (
        <div style={{ position: "fixed", top: 76, left: "50%", transform: "translateX(-50%)", zIndex: 900, display: "flex", alignItems: "center", gap: 12, padding: "9px 12px 9px 16px", borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card, boxShadow: "0 6px 24px rgba(0,0,0,.45)", fontFamily: FONT }}>
          <span style={{ fontSize: 13.5, fontWeight: 800, color: C.text, whiteSpace: "nowrap" }}>{bgSub.title}{typeof bgSub.frac === "number" ? ` ${Math.round(bgSub.frac * 100)}%` : ""}</span>
          <div style={{ width: 140, height: 5, borderRadius: 3, background: C.line2, overflow: "hidden" }}>
            <div style={{ width: `${typeof bgSub.frac === "number" ? Math.round(bgSub.frac * 100) : 30}%`, height: "100%", background: C.accent, transition: "width .3s" }} />
          </div>
          <span style={{ fontSize: 12.5, color: C.sub, whiteSpace: "nowrap" }}>영상은 지금 볼 수 있어요 · 고치기는 끝난 뒤에</span>
          <Btn small onClick={stopBgSub}>그만</Btn>
        </div>
      )}
      {learn && (
        <Modal title="다음에도 이렇게 고칠까요?" onClose={() => setLearn(null)} width={560}
          footer={<><Btn onClick={() => setLearn(null)}>아니요</Btn><Btn primary onClick={async () => {
            const on = learn.filter((x) => x.on).map(({ wrong, right, context }) => ({ wrong, right, context }));
            setLearn(null);
            if (!on.length || !b.sttWords) return;
            const n = await b.sttWords.add(on).catch(() => 0);
            say(n ? `낱말 ${n}개를 기억했어요 — 다음 자동 자막부터 저절로 고쳐요` : "기억하지 못했어요");
          }}><Icon name="check" size={16} />네, 기억하기</Btn></>}>
          <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 10, fontSize: 15.5 }}>
            {learn.map((x, i) => (
              <label key={i} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                <input type="checkbox" checked={x.on} onChange={() => setLearn(learn.map((y, j) => (j === i ? { ...y, on: !y.on } : y)))} style={{ width: 18, height: 18, accentColor: C.accent }} />
                <span style={{ color: C.sub, textDecoration: "line-through" }}>{x.wrong}</span> → <b>{x.right}</b>
              </label>
            ))}
            <div style={{ fontSize: 13.5, color: C.sub, lineHeight: 1.6, marginTop: 6 }}>
              이 PC 의 자동 자막에 바로 쓰여요. 다른 대표님들 받아쓰기도 좋아지도록 공실뉴스에 낱말만 모아요 (녹음·대본은 보내지 않아요).
            </div>
          </div>
        </Modal>
      )}
      {dialog === "export" && <ExportDialog project={project} selected={selected} sceneOf={sel1?.scene.id} onClose={() => setDialog("")} />}
      {dialog === "formats" && <FormatsDialog project={project} onClose={() => setDialog("")} />}
      {autoMotion && <MotionAutoDialog items={flat.items} onClose={() => setAutoMotion(false)} onRun={(r) => void runAutoMotion(r)} />}
      {selected.some((id) => flat.items.find((x) => x.clip.id === id)?.clip.mg) && (
        <div style={{ position: "fixed", right: 24, bottom: 24, zIndex: 50 }}>
          <Btn onClick={() => { removeMotion(selected); say("고른 장면의 모션을 뺐어요"); }}>고른 장면 모션 빼기</Btn>
        </div>
      )}
      {motionAsk && <MotionDialog key={motionAsk} kind={motionAsk} vacancyId={project.vacancyId || ""} ratio={project.ratio} onClose={() => setMotionAsk("")} onInsert={(o, all) => void insertMotion(o, all, motionAsk === "outro" ? "end" : "start")} />}
      {dialog === "saveAs" && (
        <Modal title="다른 이름으로 저장" onClose={() => setDialog("")} width={520}
          footer={<><Btn onClick={() => setDialog("")}>취소</Btn><Btn primary onClick={doSaveAs} disabled={!saveAsName.trim()}>저장</Btn></>}>
          <div style={{ padding: 20 }}>
            <div style={{ ...label, marginBottom: 8 }}>새 프로젝트 이름</div>
            <input value={saveAsName} onChange={(e) => setSaveAsName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doSaveAs()} autoFocus
              onFocus={(e) => e.currentTarget.select()} style={{ ...input, border: `2px solid ${C.accent}`, boxShadow: "0 0 0 3px rgba(59,130,246,0.18)" }} />
            <div style={{ ...label, margin: "16px 0 8px" }}>저장할 위치</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div title={saveAsDir} style={{ flex: 1, minWidth: 0, height: 40, display: "flex", alignItems: "center", gap: 8, padding: "0 12px", border: `1px solid ${C.line2}`, borderRadius: 6, background: C.card, fontSize: 13.5, color: C.text }}>
                <Icon name="folder" size={17} color={C.sub} />
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}>{"\u200e" + saveAsDir}</span>
              </div>
              <Btn onClick={pickSaveAsDir}><Icon name="open" size={16} />위치 바꾸기</Btn>
            </div>
            <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>이 폴더 안에 「{saveAsName.trim() || "새 이름"}」 폴더가 만들어져요.</div>
            <div style={{ fontSize: 13.5, color: C.sub, marginTop: 10, lineHeight: 1.6 }}>
              지금 편집한 내용 그대로 새 프로젝트로 복사하고, 새 프로젝트를 열어요.<br />
              원래 프로젝트 「{project.name}」는 그대로 남아요.
            </div>
          </div>
        </Modal>
      )}
      {dialog === "addText" && (
        <NewClipDialog initKind={newKind} where={selected.length ? "고른 클립 뒤에" : "맨 끝에"} ensureAsset={ensureAsset} onAdd={addNewClip} onClose={() => { setDialog(""); setNewKind(undefined); }} />
      )}
      {backups && (
        <Modal title="자동 저장본" onClose={() => setBackups(null)} width={600} footer={<><Btn onClick={() => backups[0] && b.showFile(backups[0].file)}><Icon name="folder" size={15} />폴더 열기</Btn><Btn primary onClick={() => setBackups(null)}>닫기</Btn></>}>
          <div style={{ padding: "14px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
            <Hint>고친 내용이 있으면 5분마다 따로 저장해 둔 사본이에요 (최근 20개). 열면 그 사본이 하나의 프로젝트로 열려요 — 계속 쓰려면 [다른 이름으로 저장] 해 주세요.</Hint>
            {backups.length === 0 ? <div style={{ color: C.sub, padding: 12 }}>아직 자동 저장본이 없어요.</div> : backups.map((x) => (
              <div key={x.file} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 6, border: `1px solid ${C.line}`, background: C.card }}>
                <Icon name="file" size={16} />
                <span style={{ flex: 1, fontSize: 14.5, fontWeight: 700 }}>{new Date(x.at).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                <span style={{ fontSize: 13, color: C.dim }}>{Math.max(1, Math.round(x.size / 1024))}KB</span>
                <Btn small onClick={() => openBackup(x.file)}>열기</Btn>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {closeAsk && (
        <Modal title="저장하지 않은 내용이 있어요" onClose={() => { pendingNext.current = null; setCloseAsk(false); }} width={560}
          footer={<><Btn primary onClick={askSave}><Icon name="save" size={16} />저장</Btn><Btn onClick={askSaveAs}>다른 이름으로 저장</Btn><Btn onClick={askDiscard} style={{ color: C.danger }}>저장 안 함</Btn><Btn onClick={() => { pendingNext.current = null; setCloseAsk(false); }}>취소</Btn></>}>
          <div style={{ padding: 20, fontSize: 15, lineHeight: 1.7 }}>
            <b>{project.name}</b>을(를) 고친 뒤 아직 저장하지 않았어요. 저장할까요?
            <div style={{ fontSize: 13.5, color: C.sub, marginTop: 6 }}>{project.savedAt === "" ? "[저장 안 함]을 누르면 한 번도 저장하지 않은 이 새 프로젝트는 지워져요." : "[저장 안 함]을 누르면 마지막으로 저장한 상태로 돌아가요."}</div>
          </div>
        </Modal>
      )}
      {pkg && (
        <Modal title="프로젝트 패키지 만들기" onClose={() => setPkg(null)} width={560}
          footer={<><Btn onClick={() => setPkg(null)}>취소</Btn><Btn primary onClick={makePackage}><Icon name="folder" size={16} />만들 곳 고르기</Btn></>}>
          <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12, fontSize: 15 }}>
            <div>이 프로젝트가 쓰는 원본 <b>{pkg.count}개 · {pkg.bytes >= 1e9 ? `${(pkg.bytes / 1e9).toFixed(1)}GB` : `${Math.max(1, Math.round(pkg.bytes / 1e6))}MB`}</b>를 한 폴더에 복사해 모아요.</div>
            <pre style={{ margin: 0, padding: "10px 12px", borderRadius: 6, background: C.bg, color: C.sub, fontSize: 13.5, lineHeight: 1.6, fontFamily: "Consolas, monospace" }}>{`${project.name}_패키지/\n├ ${project.name}.gss\n└ 미디어/  (원본 영상·사진·음악)`}</pre>
            {pkg.missing.length > 0 && <div style={{ color: C.danger, fontSize: 14 }}>원본을 찾지 못한 {pkg.missing.length}개는 빠져요: {pkg.missing.slice(0, 3).join(", ")}{pkg.missing.length > 3 ? " …" : ""}</div>}
            <Hint>그 폴더만 USB·다른 PC로 옮기면 그대로 열려요. 원본은 복사만 하고 지우지 않아요.</Hint>
          </div>
        </Modal>
      )}
      {dialog === "silence" && (() => {
        const srcIds = srcItems.map((x) => x.clip.id);
        const oldIds = flat.items.filter((x) => x.clip.type === "silence").map((x) => x.clip.id);
        const scopeIds = silScope === "selected" ? [...selSrcIds, ...oldIds.filter((id) => selected.includes(id))] : [...srcIds, ...oldIds];
        const sum = (min: number) => {
          let n = 0;
          let sec = 0;
          for (const x of srcItems) {
            if (!scopeIds.includes(x.clip.id)) continue;
            const cs = cutsFor(x.clip, min);
            n += cs.length;
            // 이미 잘라 둔 곳은 빼고 더 줄어드는 만큼
            sec += cs.reduce((a, g) => a + (g.e - g.s), 0) - (x.clip.cuts || []).reduce((a, g) => a + (g.e - g.s), 0);
          }
          for (const x of flat.items) if (x.clip.type === "silence" && scopeIds.includes(x.clip.id)) { n += 1; sec += x.dur; }
          return { n, sec };
        };
        const now = sum(silMin);
        const chipS = (on: boolean): React.CSSProperties => ({ flex: 1, padding: "10px 8px", borderRadius: 6, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: C.text, fontFamily: FONT, cursor: "pointer", textAlign: "center" });
        return (
          <Modal title={mode === "timeline" ? "무음·군말 삭제" : "무음 줄이기"} onClose={() => setDialog("")} width={560}
            footer={<><Btn onClick={() => setDialog("")}>취소</Btn><Btn primary disabled={!now.n} onClick={() => removeSilence(scopeIds, silMin)}><Icon name="silence" size={16} />{now.n ? `${now.n}곳 ${mode === "timeline" ? "잘라 내기" : "줄이기"}` : mode === "timeline" ? "잘라 낼 곳 없음" : "줄일 곳 없음"}</Btn></>}>
            <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <div style={{ ...label, marginBottom: 8 }}>범위</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" onClick={() => setSilScope("all")} style={chipS(silScope === "all")}><b>모든 클립</b><div style={{ fontSize: 12.5, color: C.sub, marginTop: 3 }}>영상 클립 {srcIds.length}개</div></button>
                  <button type="button" disabled={!selSrcIds.length} onClick={() => setSilScope("selected")} style={{ ...chipS(silScope === "selected"), opacity: selSrcIds.length ? 1 : 0.45 }}><b>고른 클립만</b><div style={{ fontSize: 12.5, color: C.sub, marginTop: 3 }}>{selSrcIds.length}개</div></button>
                </div>
              </div>
              <div>
                <div style={{ ...label, marginBottom: 8 }}>얼마나 쉬면 지울까요?</div>
                <div style={{ display: "flex", gap: 8 }}>
                  {([[0.3, "짧게", "0.3초 이상"], [0.5, "보통", "0.5초 이상"], [1, "길게", "1초 이상"]] as const).map(([v, t, d]) => {
                    const r = sum(v);
                    return (
                      <button key={v} type="button" onClick={() => setSilMin(v)} style={chipS(silMin === v)}>
                        <b>{t}</b><div style={{ fontSize: 12.5, color: C.sub, marginTop: 3 }}>{d}</div>
                        <div style={{ fontSize: 12.5, color: C.text, marginTop: 4 }}>{r.n}곳 · {r.sec.toFixed(1)}초</div>
                      </button>
                    );
                  })}
                </div>
              </div>
              {mode === "timeline" && ums && (() => {
                const list = srcItems.filter((x) => scopeIds.includes(x.clip.id)).flatMap((x) => (ums[x.clip.src!.asset] || []).filter((u) => u.s >= x.clip.src!.s - 0.02 && u.e <= x.clip.src!.e + 0.02).flatMap((u) => {
                  let acc = 0, live = false;
                  for (const r of keepRanges(x.clip)) { if (u.s >= r.e) acc += r.e - r.s; else { live = u.s >= r.s - 0.02; acc += Math.max(0, u.s - r.s); break; } }
                  return live ? [{ key: `${x.clip.src!.asset}:${u.s}`, at: x.start + accToLoc(x.clip, acc), len: u.e - u.s }] : [];
                }));
                const all = list.length > 0 && list.every((u) => umPick.includes(u.key));
                return (
                  <div>
                    <div style={{ ...label, marginBottom: 8, display: "flex", alignItems: "center" }}><span style={{ flex: 1 }}>“음·어”일 수 있는 짧은 소리 {list.length}개</span>
                      {list.length > 0 && <button type="button" onClick={() => setUmPick(all ? [] : list.map((u) => u.key))} style={{ border: 0, background: "transparent", color: C.accent, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{all ? "모두 빼기" : "모두 고르기"}</button>}</div>
                    {list.length > 0 && <div data-umlist="" style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 132, overflowY: "auto" }}>
                      {list.map((u) => { const on = umPick.includes(u.key); return (
                        <div key={u.key} style={{ display: "flex", alignItems: "center", height: 32, borderRadius: 6, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent" }}>
                          <button type="button" title="들어 보기" onClick={() => hearUm(u.at, u.len)} style={{ width: 30, height: 30, border: 0, background: "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="play" size={13} /></button>
                          <button type="button" onClick={() => setUmPick((x) => (on ? x.filter((k) => k !== u.key) : [...x, u.key]))} style={{ height: 30, padding: "0 10px 0 2px", border: 0, background: "transparent", color: C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{Math.floor(u.at / 60)}:{String(Math.floor(u.at % 60)).padStart(2, "0")}</button>
                        </div>); })}
                    </div>}
                    {list.length > 0 && <div style={{ fontSize: 12.5, color: C.sub, marginTop: 6 }}>▶로 들어 보고, 뺄 것만 시간을 눌러 고르세요.</div>}
                  </div>
                );
              })()}
              <div style={{ fontSize: 15, fontWeight: 700 }}>{mode === "timeline" ? "모두" : "무음"} {now.n}곳 · {now.sec.toFixed(1)}초가 줄어요 <span style={{ color: C.sub, fontWeight: 600 }}>({fmtTime(flat.total, false)} → {fmtTime(Math.max(0, flat.total - now.sec), false)})</span></div>
              <Hint>{mode === "timeline" ? "쉬는 곳에서 영상과 자막이 조각으로 나뉘어요. 동기화한 트랙도 같은 자리에서 잘려요." : <>클립은 그대로 두고 쉬는 곳만 건너뛰어요. 말 앞뒤로 0.15초씩 남겨 말이 끊기지 않게 하고, 자막도 같이 당겨져요. 줄인 곳은 클립에서 ⏸ 표시를 누르면 원래대로 돌아가요. [무음 원래대로]로 한 번에 되돌릴 수도 있어요.</>}</Hint>
            </div>
          </Modal>
        );
      })()}
      {afterRec && (
        <div style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT }}>
          <div style={{ width: 640, maxWidth: "92vw", background: "#17171a", border: "1px solid #2a2a2f", borderRadius: 16, padding: 26, color: C.text, boxShadow: "0 20px 60px rgba(0,0,0,.5)" }}>
            <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 6 }}>어떻게 편집할까요?</div>
            <div style={{ fontSize: 13.5, color: C.sub, marginBottom: 18 }}>녹화를 마쳤어요. 편집을 시작할 방식을 골라 주세요.</div>
            <div style={{ display: "flex", gap: 14 }}>
              {([
                ["timeline", EDIT_NAME.timeline, "캡컷식", "영상 그대로 바로 열어요. 자르기·트랙·효과 위주로 편집해요.", "자막은 필요할 때 왼쪽 위 [캡션]에서 AI 음성 분석"],
                ["text", EDIT_NAME.text, "글로 편집", "말소리를 글로 받아 쓰고, 글을 지우면 영상도 잘려요.", "AI 음성 분석을 바로 시작해요 (조금 걸려요)"],
              ] as const).map(([m, t, tag, d, note]) => (
                <button key={m} type="button" onClick={() => pickAfterRec(m)}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#14b8c9"; }} onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#2f2f35"; }}
                  style={{ flex: 1, textAlign: "left", padding: 18, borderRadius: 12, border: "1.5px solid #2f2f35", background: "#1c1c20", color: C.text, cursor: "pointer", fontFamily: FONT, display: "flex", flexDirection: "column", gap: 8 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Icon name={m === "timeline" ? "layers" : "text"} size={22} />
                    <span style={{ fontSize: 17, fontWeight: 800 }}>{t}</span>
                    <span style={{ fontSize: 11.5, color: "#14b8c9", border: "1px solid #14b8c9", borderRadius: 10, padding: "1px 8px" }}>{tag}</span>
                  </span>
                  <span style={{ fontSize: 13.5, lineHeight: 1.6, color: "#d6d6dc" }}>{d}</span>
                  <span style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.5 }}>{note}</span>
                </button>
              ))}
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16, fontSize: 13, color: C.sub, cursor: "pointer" }}>
              <input type="checkbox" checked={afterRecKeep} onChange={(e) => setAfterRecKeep(e.target.checked)} />
              다음부터 이것으로 바로 열기 ([메뉴 › 보기]에서 다시 묻게 할 수 있어요)
            </label>
          </div>
        </div>
      )}
      {dialog === "autoSub" && (() => {
        const allIds = srcItems.map((x) => x.clip.id);
        const ids = autoScope === "empty" ? noTextIds : autoScope === "all" ? allIds : selSrcIds;
        const opt = (v: "empty" | "selected" | "all", title: string, n: number, sec: number, note?: string) => (
          <label style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 14px", borderRadius: 6, border: `1px solid ${autoScope === v ? C.accent : C.line2}`, cursor: n ? "pointer" : "default", opacity: n ? 1 : 0.45 }}>
            <input type="radio" checked={autoScope === v} disabled={!n} onChange={() => setAutoScope(v)} style={{ marginTop: 3, accentColor: C.accent }} />
            <span>
              <span style={{ fontSize: 15, fontWeight: 700 }}>{title}</span>
              <span style={{ display: "block", fontSize: 13.5, color: C.sub, marginTop: 3 }}>클립 {n}개 · 길이 {fmtTime(sec, false)}{note ? ` · ${note}` : ""}</span>
            </span>
          </label>
        );
        return (
          <Modal title="자동 자막 만들기" onClose={() => setDialog("")} width={560}
            footer={<><Btn onClick={() => setDialog("")}>취소</Btn><Btn primary disabled={!ids.length} onClick={() => autoSub(ids)}><Icon name="mic" size={16} />만들기</Btn></>}>
            <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
              {opt("all", "모든 클립 다시 받아쓰기", allIds.length, secOf(allIds), "이미 만든 자막도 새로 · 지운 단어도 되살아나요")}
              {opt("selected", "고른 클립만 다시 받아쓰기", selSrcIds.length, secOf(selSrcIds), "지운 단어도 되살아나요")}
              {opt("empty", "글이 없는 클립 모두", noTextIds.length, secOf(noTextIds))}
              <Hint>받아쓴 문장마다 클립이 나뉘고 자막이 켜져요. 영상은 보내지 않고 소리만 공실뉴스 서버로 보내 글로 바꾸며, 말소리 길이만큼 AI 비용이 들어요.</Hint>
            </div>
          </Modal>
        );
      })()}
      {dialog === "find" && <FindDialog project={project} onJump={(id) => { setDialog(""); actions.selectClip(id, false); document.querySelector(`[data-clip="${id}"]`)?.scrollIntoView({ block: "center" }); }} onClose={() => setDialog("")} />}
      <CodeTip />
      {dialog === "codes" && <CodeTable onClose={() => setDialog("")} />}
      {dialog === "help" && (
        <Modal title="쉬운 사용법" onClose={() => setDialog("")} width={640}>
          <div style={{ padding: 22, fontSize: 15.5, lineHeight: 1.9, color: C.text }}>
            <div>1. <b>단어를 누르면</b> 그 자리로 가요. 단어에 마우스를 올려 오른쪽 위 ⓧ를 누르면 그 부분이 영상에서 잘려요 (Del 키도 돼요).</div>
            <div>2. <b>클립을 누르면</b> 아래에 [글 고치기] [화면 바꾸기] [목소리] [클립 지우기] 단추가 나와요.</div>
            <div>3. 실수했으면 위 [홈] 탭의 <b>[되돌리기]</b>를 누르세요. 몇 번이든 돼요.</div>
            <div>4. 다 됐으면 오른쪽 위 <b>[내보내기]</b>를 누르면 영상 파일이 만들어져요.</div>
            <div>5. 자동으로 저장돼요. 껐다 켜도 [프로젝트 열기]에서 이어서 할 수 있어요.</div>
            <div>6. <b>음악·사진·텍스트</b>는 클립을 고르고 [삽입] 탭에서 넣어요. 클립 왼쪽 아이콘을 누르면 설정이 열리고, 아이콘이나 막대 끝 손잡이를 위아래로 끌면 범위가 바뀌어요.</div>
            <div>7. 클립 아래 <b>파란 자막 글자</b>를 누르면 목소리는 두고 자막만 고칠 수 있어요.</div>
            <div style={{ marginTop: 14, ...label }}>단축키</div>
            <div style={{ color: C.sub }}>스페이스: 재생/멈춤 · Ctrl+Z: 되돌리기 · Ctrl+Y: 다시실행 · Delete: 고른 단어(또는 클립) 지우기 · Ctrl+S: 저장</div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ── 내보내기 ── */
/** 레이어 줄 — 앞 단추로 보이기(눈)·듣기(스피커) 켜고 끄기, 이름을 누르면 설정. 끄기는 설정과 따로라 다시 켜면 그대로 */
function TrackRow({ kind, on, icon, name, hint, danger, active, onToggle, onOpen, onDelete, lock, drag }: { kind: "eye" | "ear"; on: boolean; icon: string; name: string; hint: string; danger?: boolean; active?: boolean; onToggle: () => void; onOpen: (e: React.MouseEvent) => void; /** 휴지통 — 레이어 지우기 (2026-12-24) */ onDelete?: () => void; /** 메인 화면 잠금 (2026-10-21) — locked 면 🔒, 누르면 풀기·잠그기 */ lock?: { locked: boolean; onToggle: () => void }; /** 끌어서 순서 (사진 — 화면 줄 위·아래, 2026-12-24) */ drag?: { on: boolean; start: () => void; end: () => void } }) {
  return (
    <div draggable={drag ? true : undefined} onDragStart={drag ? (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", name); drag.start(); } : undefined} onDragEnd={drag?.end}
      title={drag ? "끌어서 순서 바꾸기 — 화면 줄 위로 놓으면 메인 영상 뒤로" : undefined}
      style={{ display: "flex", alignItems: "center", gap: 2, minHeight: 36, opacity: drag?.on ? 0.35 : on ? 1 : 0.45, cursor: drag ? "grab" : undefined }}>
      <button type="button" onClick={onToggle} title={`${on ? (kind === "eye" ? "숨기기" : "소리 끄기") : kind === "eye" ? "보이기" : "소리 켜기"} · ${hint}`}
        style={{ width: 28, height: 28, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 6, background: on ? "transparent" : "rgba(239,68,68,0.12)", color: on ? "#8b8b93" : C.danger, cursor: "pointer", padding: 0 }}>
        {kind === "eye" ? (
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{!on && <path d="M3 3l18 18" />}</svg>
        ) : (
          <Icon name={on ? "volume" : "mute"} size={16} />
        )}
      </button>
      <button type="button" onClick={onOpen} title="눌러서 고르기·설정 · Ctrl+클릭으로 여러 개 · Delete 키로 지우기"
        style={{ flex: 1, minWidth: 0, display: "flex", gap: 10, alignItems: "center", padding: "6px 8px", border: 0, borderRadius: 8, background: active ? "rgba(20,184,201,0.16)" : "transparent", color: danger ? C.danger : C.text, fontSize: 14, fontWeight: 600, letterSpacing: -0.2, fontFamily: FONT, cursor: "pointer", textAlign: "left", textDecoration: on ? undefined : "line-through" }}>
        <span style={{ color: danger ? C.danger : "#14b8c9", display: "flex", flexShrink: 0 }}><Icon name={icon} size={18} stroke={2} /></span><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
      </button>
      {onDelete && (
        <button type="button" onClick={onDelete} title={active ? "지우기 (고른 것 모두 · 되돌리기로 살릴 수 있어요)" : "지우기 (되돌리기로 살릴 수 있어요)"}
          style={{ width: 28, height: 26, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line2}`, borderRadius: 5, background: "transparent", color: C.sub, cursor: "pointer", padding: 0 }}>
          <Icon name="trash" size={14} />
        </button>
      )}
      {lock && (
        <button type="button" onClick={lock.onToggle} title={lock.locked ? "잠김 — 미리보기에서 안 잡혀요. 누르면 풀려서 끌어 옮기기·크기" : "풀림 — 미리보기에서 옮기기·크기. 누르면 다시 잠가요"}
          style={{ width: 28, height: 28, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 6, background: "transparent", color: lock.locked ? "#FACC15" : "#6b6b73", cursor: "pointer", padding: 0 }}>
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d={lock.locked ? "M8 11V8a4 4 0 0 1 8 0v3" : "M8 11V8a4 4 0 0 1 7.5-2"} /></svg>
        </button>
      )}
    </div>
  );
}

/** 꺼 둔 레이어 이름들 (내보내기 전에 알려 주기) */
function offNames(p: Project) {
  const o = p.settings.off || {};
  const n: string[] = [];
  if (o.visual) n.push("화면");
  if (o.source) n.push("원본 소리");
  if (o.voice) n.push("AI 목소리");
  if (!p.settings.subtitle.on) n.push("메인텍스트");
  for (const l of p.layers || []) if (l.off) n.push(layerTitle(l));
  return n;
}

/** 받아쓰기 낱말장 — 고치기 전·후 단어를 맞대어 바뀐 낱말 쌍 (글자 순서 맞추기, 짧은 것만) */
function changedWords(a: string[], b: string[]) {
  const strip = (w: string) => w.replace(/[.,?!~…"']+$/g, "");
  const A = a.map(strip), B = b.map(strip);
  const n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: { wrong: string; right: string; context: string }[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { i++; j++; continue; }
    const i0 = i, j0 = j;
    while ((i < n || j < m) && !(i < n && j < m && A[i] === B[j])) {
      if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) i++;
      else j++;
    }
    const wrong = A.slice(i0, i).join(" "), right = B.slice(j0, j).join(" ");
    if (wrong.length >= 2 && right && wrong !== right && wrong.length <= 20 && right.length <= 20 && i - i0 <= 3 && j - j0 <= 3)
      out.push({ wrong, right, context: [A[i0 - 1], wrong, A[i]].filter(Boolean).join(" ") });
  }
  return out;
}

function ExportDialog({ project, selected, sceneOf, onClose }: { project: Project; selected: string[]; sceneOf?: string; onClose: () => void }) {
  const b = videoBridge()!;
  const [scope, setScope] = useState<"all" | "scene" | "selected">("all");
  const [height, setHeight] = useState(0);
  const [kind, setKind] = useState<"mp4" | "mp3">(project.method === "audio" ? "mp3" : "mp4"); // 영상 / 소리만(MP3) — 오디오로 편집하기는 소리만이 기본
  const [state, setState] = useState<{ text: string; frac: number } | null>(null);
  const [job, setJob] = useState("");
  const [done, setDone] = useState<{ file: string; seconds: number; took: number; url?: string } | null>(null);
  const [post, setPost] = useState<"" | "youtube" | "instagram" | "threads" | "facebook">(""); // 완성 영상 SNS 올리기 (2026-10-21) · 웹은 네 채널 따로 (2026-11-06)
  // 웹 — 도우미(크롬 확장) 연결 상태 · 이 영상을 채워 둔 채널 ✓ (2026-11-06 사장님: "네 곳이면 충분해", 버튼 정리)
  const postedKey = `gs-posted:${project.id || project.name}`;
  const [posted, setPosted] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(postedKey) || "[]"); } catch { return []; } });
  const markPosted = (ch: string) => setPosted((l) => { const n = l.includes(ch) ? l : [...l, ch]; try { localStorage.setItem(postedKey, JSON.stringify(n)); } catch { /* */ } return n; });
  const [helper, setHelper] = useState<boolean | null>(null);
  useEffect(() => {
    if (!(b as { web?: boolean }).web) return;
    void import("@/components/admin/studio-web/core").then((m) => m.helperOn()).then(setHelper).catch(() => setHelper(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 만드는 중 — 다 만든 클립을 바로 틀어 보여 준다 (2026-10-22 사장님: 실시간으로 영상 보여 주기)
  const [made, setMade] = useState<{ url: string; i: number; n: number }[]>([]);
  const [watch, setWatch] = useState(-1); // 크게 보는 클립 (-1 = 늘 방금 만든 것)
  const [t0, setT0] = useState(0);
  const [err, setErr] = useState("");
  const [W0, H0] = project.ratio === "16:9" ? [1920, 1080] : project.ratio === "9:16" ? [1080, 1920] : project.ratio === "4:5" ? [1080, 1350] : project.ratio === "4:3" ? [1440, 1080] : [1080, 1080];
  const go = async () => {
    setErr("");
    // 저장할 곳·파일 이름 고르기 (윈도우 저장 창) — 취소하면 내보내지 않는다. 옛 앱은 저장 폴더 설정대로
    let outFile: string | undefined;
    if (b.exportPick) {
      const f = await b.exportPick(project, kind);
      if (!f) return;
      outFile = f;
    }
    setState({ text: "준비하는 중…", frac: 0 });
    setMade([]);
    setWatch(-1);
    setT0(Date.now());
    const off = b.onRender((text, frac, id, x) => {
      if (id) setJob(id);
      else {
        setState({ text, frac });
        if (x?.clip) { const c = { url: x.clip, i: x.i ?? 0, n: x.n ?? 0 }; setMade((m) => [...m, c]); }
      }
    });
    try {
      const o = { scope, sceneId: sceneOf, clipIds: selected, outFile };
      if (kind === "mp3") {
        const r = await b.exportAudio(project, "mp3", o);
        setDone(typeof r === "string" ? { file: r, seconds: 0, took: 0 } : r);
      } else {
        // 스티커·사진 움직임을 칸마다 그려 두고 굽는다 (완성 영상 = 미리보기)
        const p2 = await bakeAnim(await bakeShapes(await bakeFx(await bakeBubbles(project, b), b, scope === "all" ? null : { sceneId: sceneOf, clipIds: selected, scope }, (text, frac) => setState({ text, frac })), b), o, b, (text, frac) => setState({ text, frac })); // 모양 가림 그림도 (2026-12-23)
        setDone(await b.render(p2, { ...o, height: height || undefined }));
      }
    } catch (e) {
      setErr(errText(e));
    } finally {
      off();
      setState(null);
    }
  };
  // 웹 — 유튜브 쇼츠는 도우미 확장이 유튜브 스튜디오에 채운다 (2026-11-05)
  if (done && post && (b as { web?: boolean }).web && done.url) return <WebPostDialog project={project} url={done.url} channel={post === "instagram" ? "instagram" : "youtube"} onClose={() => setPost("")} />;
  if (done && post) return <PostDialog project={project} file={done.file} seconds={done.seconds} channel={post} onClose={() => setPost("")} onFilled={(ch) => markPosted(ch)} />;
  if (done) {
    const web = Boolean((b as { web?: boolean }).web);
    // 웹 — [내 SNS에 올리기]는 창 맨 아래, [폴더에서 보기]는 "길이 …" 줄 옆으로 (2026-11-06 사장님)
    const snsWeb = kind === "mp4" ? (
      <div style={{ width: "100%" }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>내 SNS에 올리기</span>
          <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: helper ? "#34d399" : helper === false ? "#f59e0b" : C.dim }}>
            {helper === null ? "도우미 확인 중…" : helper ? "● 도우미 연결됨" : "○ 도우미가 없어요"}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", opacity: helper === false ? 0.45 : 1 }}>
          {([["youtube", "유튜브 쇼츠"], ["instagram", "인스타 릴스"], ["facebook", "페이스북"], ["threads", "스레드"]] as const).map(([ch, label]) => (
            <Btn key={ch} onClick={() => setPost(ch)} title={posted.includes(ch) ? "이 채널에 영상과 글을 채워 뒀어요 (다시 채울 수 있어요)" : undefined}>
              <ChannelMark ch={ch} />{label}{posted.includes(ch) && <span style={{ color: "#34d399", fontWeight: 900, marginLeft: 2 }}>✓</span>}
            </Btn>
          ))}
        </div>
        <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>
          {helper === false
            ? <>채우기는 공실뉴스 도우미(크롬 확장)가 해요. <a href="https://chromewebstore.google.com/detail/opoimbbagnpmhlblgbpophbigakilofc" target="_blank" rel="noreferrer" style={{ color: "#60a5fa", fontWeight: 700 }}>도우미 설치하기</a> 뒤 이 화면을 새로 고쳐 주세요.</>
            : "누르면 그 채널 올리기 화면이 열리고 영상·글이 채워져요. 마지막 [게시]는 직접 눌러요."}
        </div>
      </div>
    ) : undefined;
    return (
      <Modal title={kind === "mp3" ? "소리 파일이 완성됐어요" : "영상이 완성됐어요"} onClose={onClose} width={kind === "mp4" && done.url ? 760 : 560} footer={web
        // 웹 — [영상 열어 보기]는 뺐다 (2026-11-06 사장님: "그냥 없애자" — 위 재생 화면으로 본다, 웹은 PC 재생 프로그램을 못 연다)
        ? snsWeb
        : <><Btn onClick={() => b.showFile(done.file)}><Icon name="folder" size={16} />폴더에서 보기</Btn><Btn primary onClick={() => b.openPath(done.file)}><Icon name="play" size={16} />{kind === "mp3" ? "소리 들어 보기" : "영상 열어 보기"}</Btn></>}>
        <div style={{ padding: 22, fontSize: 15.5, lineHeight: 1.8 }}>
          {/* 완성본 바로 재생 (2026-10-22 사장님) */}
          {kind === "mp4" && done.url && (
            <video key={done.url} src={done.url} controls autoPlay playsInline
              style={{ width: "100%", maxHeight: 420, background: "#000", borderRadius: 8, display: "block", marginBottom: 12, aspectRatio: project.ratio.replace(":", " / ") }} />
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {done.seconds > 0 && <div>길이 {fmtTime(done.seconds, false)} · 만드는 데 {Math.round(done.took)}초 걸렸어요.</div>}
              <div style={{ color: C.sub, fontSize: 14, wordBreak: "break-all" }}>{done.file}</div>
            </div>
            {web && <Btn primary onClick={() => b.showFile(done.file)}><Icon name="folder" size={16} />폴더에서 보기</Btn>}
          </div>
          {/* SNS 올리기 — 반자동: 크롬에서 파일·글을 채우고 [게시]는 직접 (2026-10-21 사장님) · 웹은 창 맨 아래(snsWeb) */}
          {kind === "mp4" && !web && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${C.line}` }}>
              {(<>
              <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>내 SNS에 올리기</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Btn onClick={() => setPost("youtube")}><ChannelMark ch="youtube" />유튜브에 올리기</Btn>
                <Btn onClick={() => setPost("instagram")}><ChannelMark ch="instagram" />인스타그램에 올리기</Btn>
              </div>
              <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>AI가 제목·설명을 쓰고, 크롬에서 영상과 글을 채워 둬요. 마지막 [게시]는 직접 눌러요.</div>
              </>)}
            </div>
          )}
        </div>
      </Modal>
    );
  }
  if (state) {
    const big = watch >= 0 ? made[watch] : made[made.length - 1];
    const el = t0 ? (Date.now() - t0) / 1000 : 0;
    // 남은 시간 — 클립 만드는 단계(90% 까지)만. 잇기·전환·음악 섞기는 진행률이 멈춰 있어 맞지 않는다
    const left = state.frac > 0.05 && state.frac < 0.9 ? Math.max(1, Math.round((el / state.frac) * 0.9 - el) + 5) : 0;
    return (
      <Modal title="영상 내보내기" width={kind === "mp4" ? 760 : 560} footer={<Btn onClick={() => job && b.renderCancel(job)}>멈추기</Btn>}>
        {kind === "mp4" && (
          <div style={{ padding: "16px 20px 0" }}>
            {/* 방금 만든 클립을 틀어 보여 준다 — 자막·그래픽이 들어간 실제 영상 */}
            <div style={{ position: "relative", width: "100%", aspectRatio: project.ratio.replace(":", " / "), maxHeight: 400, margin: "0 auto", background: "#000", borderRadius: 8, overflow: "hidden" }}>
              {big ? (
                <video key={big.url} src={big.url} autoPlay muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
              ) : (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: C.sub, fontSize: 14 }}>첫 클립을 만드는 중…</div>
              )}
              {big && <span style={{ position: "absolute", left: 10, top: 10, padding: "3px 9px", borderRadius: 4, background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: 12.5, fontWeight: 700 }}>클립 {big.i + 1} / {big.n}{watch < 0 ? " · 방금 완성" : ""}</span>}
            </div>
            {made.length > 0 && (
              <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "10px 0 2px" }}>
                {made.map((m, k) => (
                  <button key={m.url} type="button" onClick={() => setWatch(watch === k ? -1 : k)} title={`클립 ${m.i + 1}`}
                    style={{ flex: "0 0 auto", width: 96, padding: 0, borderRadius: 4, overflow: "hidden", border: `2px solid ${(watch < 0 ? k === made.length - 1 : watch === k) ? C.accent : "transparent"}`, background: "#000", cursor: "pointer", aspectRatio: project.ratio.replace(":", " / "), maxHeight: 96 }}>
                    <video src={`${m.url}#t=0.3`} muted preload="metadata" playsInline style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none" }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <Working title={state.text} frac={state.frac} detail={left > 0 ? `남은 시간 약 ${left >= 60 ? `${Math.floor(left / 60)}분 ` : ""}${left % 60}초 · 이 창을 닫지 마세요.` : "PC에서 만들고 있어요. 이 창을 닫지 마세요."} />
      </Modal>
    );
  }
  const radio = (on: boolean, text: string, pick: () => void, disabled = false) => (
    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15.5, color: disabled ? C.dim : C.text, cursor: disabled ? "default" : "pointer" }}>
      <input type="radio" checked={on} onChange={pick} disabled={disabled} style={{ width: 18, height: 18, accentColor: C.accent }} />
      {text}
    </label>
  );
  return (
    <Modal title="영상 내보내기" onClose={onClose} width={560} footer={<><Btn onClick={onClose}>취소</Btn><Btn primary onClick={go}><Icon name="export" size={16} />내보내기</Btn></>}>
      <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 18 }}>
        {kind === "mp4" && (() => {
          // 이 앱이 키프레임·색 보정을 못 그리면 (옛 앱) — 미리 알린다
          const clips = project.scenes.flatMap((s) => s.clips);
          // 웹 내보내기(webExport)는 그래픽 시간 범위(ts·te)·나타나기 움직임·고급 화면전환은 넣는다 — 실제로 못 넣는 것만 알린다 (2026-11-06 사장님 회의: 옛 앱 경고가 웹에 잘못 뜨던 것)
          const web = Boolean((b as { web?: boolean }).web);
          const usesKf = (!web && clips.some((c) => c.kf?.length || c.rot || (c.opacity ?? 1) < 1)) || (project.layers || []).some((l) => l.kf?.length || (!web && (typeof l.ts === "number" || typeof l.te === "number")));
          const usesAdj = clips.some((c) => c.adj);
          const usesFx = clips.some((c) => c.fx) || (project.layers || []).some((l) => l.fx);
          const f = web ? ["trx", "adj", "fx"] : b.features || [];
          const usesTrx = clips.some((c) => String(c.trans?.type || "").startsWith("x_"));
          const miss = [usesFx && !f.includes("fx") ? "크로마 키·마스크·보정·혼합" : "", usesKf && !f.includes("kf") ? "키프레임·화면 돌리기·진하기" : "", usesAdj && !f.includes("adj") ? "필터·색 보정" : "", usesTrx && !f.includes("trx") ? "고급 화면전환" : ""].filter(Boolean);
          return miss.length ? (
            <div style={{ padding: "10px 12px", borderRadius: 6, border: `1px solid ${C.danger}`, background: "rgba(239,68,68,0.1)", fontSize: 14, lineHeight: 1.6 }}>
              {web ? (<>
                <b style={{ color: C.danger }}>웹 내보내기에서는 {miss.join("·")}이(가) 아직 영상에 들어가지 않아요.</b><br />
                <span style={{ color: C.sub }}>그 부분은 움직이지 않은 채로 나와요. 나머지(글자·그래픽·화면전환·목소리·음악)는 그대로 들어가요.</span>
              </>) : (<>
              <b style={{ color: C.danger }}>이 앱은 {miss.join("·")}을(를) 영상에 넣지 못해요.</b><br />
              <span style={{ color: C.sub }}>앱을 최신 버전으로 업데이트한 뒤 내보내 주세요. (지금 내보내면 그 부분은 움직이지 않아요)</span>
              </>)}
            </div>
          ) : null;
        })()}
        {/* 웹은 브라우저 안에서 굽는다 — 3분이 넘으면 안내만 (막지 않는다, 2026-11-11 사장님: "3분 넘으면 안내") */}
        {kind === "mp4" && (b as { web?: boolean }).web && (() => {
          const sec = project.scenes.flatMap((s) => s.clips).reduce((t, c) => t + (clipDuration(c, project.settings) || 0), 0);
          if (sec <= 180) return null;
          const mm = `${Math.floor(sec / 60)}분${Math.round(sec % 60) ? ` ${Math.round(sec % 60)}초` : ""}`;
          return (
            <div style={{ padding: "10px 12px", borderRadius: 6, border: "1px solid #f59f00", background: "rgba(245,159,0,0.1)", fontSize: 14, lineHeight: 1.6 }}>
              <b style={{ color: "#f59f00" }}>영상이 {mm}로 길어요.</b><br />
              <span style={{ color: C.sub }}>웹은 브라우저 안에서 영상을 만들어서, 길면 PC 성능에 따라 느리거나 실패할 수 있어요. 만드는 동안 이 창을 닫지 마세요. 10분이 넘는 영상은 앱을 권해요.</span>
            </div>
          );
        })()}
        {offNames(project).length > 0 && (
          <div style={{ padding: "10px 12px", borderRadius: 6, border: `1px solid ${C.danger}`, background: "rgba(239,68,68,0.1)", fontSize: 14, lineHeight: 1.6 }}>
            <b style={{ color: C.danger }}>꺼 둔 레이어가 있어요:</b> {offNames(project).join(", ")}<br />
            <span style={{ color: C.sub }}>꺼 둔 것은 영상에 들어가지 않아요. 넣으려면 미리보기 아래에서 다시 켜 주세요.</span>
          </div>
        )}
        <div>
          <div style={{ ...label, marginBottom: 10 }}>내보낼 형식</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {radio(kind === "mp4", "영상 (MP4)", () => setKind("mp4"))}
            {radio(kind === "mp3", `소리만 (MP3) — 목소리·음악 소리만${locked("exportAudio") ? " 🔒" : ""}`, () => { if (!askApp("exportAudio")) setKind("mp3"); })}
          </div>
        </div>
        <div>
          <div style={{ ...label, marginBottom: 10 }}>내보낼 클립</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {radio(scope === "all", "모든 씬, 모든 클립", () => setScope("all"))}
            {radio(scope === "scene", "지금 씬만", () => setScope("scene"), !sceneOf)}
            {radio(scope === "selected", `고른 클립만 (${selected.length}개)`, () => setScope("selected"), !selected.length)}
          </div>
        </div>
        {kind === "mp4" && <div>
          <div style={{ ...label, marginBottom: 10 }}>해상도</div>
          <select value={height} onChange={(e) => setHeight(Number(e.target.value))} style={{ ...input }}>
            <option value={0}>원본 ({W0} × {H0})</option>
            <option value={720}>720p (파일이 작아요)</option>
            <option value={480}>480p (카톡으로 보내기 좋아요)</option>
          </select>
        </div>}
        <div style={{ fontSize: 14, color: C.sub }}>{(b as { web?: boolean }).web ? "저장 위치: 공실뉴스\\06 완성영상 (저장 폴더를 정하지 않았으면 다운로드 폴더)" : b.exportPick ? "[내보내기]를 누르면 저장할 폴더와 파일 이름을 고르는 창이 떠요." : "저장 위치: 저장 폴더 설정의 내보내기 폴더 (앱을 업데이트하면 직접 고를 수 있어요)"}</div>
        {err && <div style={{ fontSize: 14.5, color: C.danger, lineHeight: 1.6 }}>{err}</div>}
      </div>
    </Modal>
  );
}

function FormatsDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const b = videoBridge()!;
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  // 저장할 폴더·파일 이름을 먼저 고른다 (취소하면 만들지 않는다). 옛 앱은 저장 폴더 설정대로
  const pick = async (kind: "mp3" | "wav" | "srt" | "txt" | "xml"): Promise<string | undefined | null> => (b.exportPick ? b.exportPick(project, kind) : undefined);
  const run = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    setMsg("");
    try {
      const r = await fn();
      if (r === null) { setBusy(false); return; } // 저장 창에서 취소
      setMsg(okMsg);
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy(false);
  };
  const row = (icon: string, title: string, desc: string, fn: () => void) => (
    <button type="button" onClick={fn} disabled={busy} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "12px 14px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, cursor: "pointer", fontFamily: FONT, textAlign: "left" }}>
      <Icon name={icon} size={22} />
      <span style={{ flex: 1 }}>
        <span style={{ display: "block", fontSize: 15.5, fontWeight: 800 }}>{title}</span>
        <span style={{ display: "block", fontSize: 13, color: C.sub, marginTop: 2 }}>{desc}</span>
      </span>
    </button>
  );
  return (
    <Modal title="다른 형식으로 내보내기" onClose={onClose} width={560}>
      <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 8 }}>
        {b.project.exportXml && b.exportPick && row("video", "프리미어·다빈치 (.xml)", "클립·자르기·목소리·음악을 그대로 옮겨요 — 폴더에 자막(.srt)·자료도 같이", () => run(async () => {
          const f = await pick("xml");
          if (!f) return null;
          const r = await b.project.exportXml!(project, f);
          if (r.skipped.length) alert(`프리미어·다빈치용 폴더를 만들었어요.\n\n옮기지 못한 것 (프리미어에서 다시 넣어 주세요):\n· ${r.skipped.join("\n· ")}\n\n자막은 같은 폴더의 .srt 를 프리미어로 가져오면 캡션으로 들어가요.`);
          return r;
        }, "프리미어·다빈치용 폴더를 만들었어요 (XML · 자막 · 자료)"))}
        {row("sub", `자막 (.srt)${locked("exportText") ? " 🔒" : ""}`, "유튜브에 자막으로 올릴 수 있어요", () => askApp("exportText") || run(async () => { const f = await pick("srt"); return f === null ? null : b.project.exportText(project, "srt", f); }, "자막 파일을 저장했어요"))}
        {row("file", `텍스트 (.txt)${locked("exportText") ? " 🔒" : ""}`, "대본 글만", () => askApp("exportText") || run(async () => { const f = await pick("txt"); return f === null ? null : b.project.exportText(project, "txt", f); }, "텍스트 파일을 저장했어요"))}
        {row("music", `소리 (.mp3)${locked("exportAudio") ? " 🔒" : ""}`, "목소리·음악 소리만", () => askApp("exportAudio") || run(async () => { const f = await pick("mp3"); if (f === null) return null; const r = await b.exportAudio(project, "mp3", { outFile: f }); return b.showFile(typeof r === "string" ? r : r.file); }, "소리 파일을 저장했어요"))}
        {row("music", `소리 (.wav)${locked("exportAudio") ? " 🔒" : ""}`, "편집용 고음질 소리", () => askApp("exportAudio") || run(async () => { const f = await pick("wav"); if (f === null) return null; const r = await b.exportAudio(project, "wav", { outFile: f }); return b.showFile(typeof r === "string" ? r : r.file); }, "소리 파일을 저장했어요"))}
        {busy && <Working title="만드는 중…" />}
        {msg && <div style={{ fontSize: 14.5, color: C.sub, marginTop: 6 }}>{msg}</div>}
      </div>
    </Modal>
  );
}

function FindDialog({ project, onJump, onClose }: { project: Project; onJump: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const hits = useMemo(() => {
    if (!q.trim()) return [];
    const out: { id: string; n: number; text: string }[] = [];
    let n = 0;
    for (const sc of project.scenes) for (const c of sc.clips) {
      n++;
      // 말 + 따로 고친 자막 둘 다 (웹 쇼츠는 말이 비고 자막만 있음 — 2026-11-08 사장님: "전용"이 안 찾아짐)
      const said = clipText(c), sub = typeof c.subText === "string" ? c.subText : "";
      const t = [sub, said].filter(Boolean).find((x) => x.includes(q.trim()));
      if (t) out.push({ id: c.id, n, text: t });
    }
    return out;
  }, [q, project]);
  return (
    <Modal title="찾아서 편집하기" onClose={onClose} width={620}>
      <div style={{ padding: 20 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder="찾을 말 (예: 전세)" style={input} />
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6, maxHeight: 380, overflowY: "auto" }}>
          {hits.map((h) => (
            <button key={h.id} type="button" onClick={() => onJump(h.id)} style={{ textAlign: "left", padding: "10px 12px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 15, fontFamily: FONT, cursor: "pointer" }}>
              <b style={{ marginRight: 8 }}>클립 {h.n}</b>{h.text}
            </button>
          ))}
          {q.trim() && !hits.length && <div style={{ color: C.sub, fontSize: 14 }}>찾은 클립이 없어요.</div>}
        </div>
      </div>
    </Modal>
  );
}
