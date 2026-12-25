"use client";

// 오른쪽 칸 — 자료 고르기(즐겨찾기·내 자료(공실 사진 포함)·오픈자료·AI 사진, 2026-10-20 사장님) · AI 목소리 · 자막 서식 · 화면 비율 · 배경 음악
import { VoiceAvatar, koVoice } from "./voiceKo";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { loadMine } from "./stickerFiles";
import type { LibTag, Asset, Layer, LibItem, Project, ProjBins, Ratio, Fill, StockItem, Settings } from "./types";
import { AiImagesTab } from "./AiImages";
import { AudioTile } from "./AudioTile";
import type { Peek } from "./PeekPlayer";
import { markLen, markOf, useMarks } from "./srcMarks";
import { DRAG_MEDIA, thumbDragImage, mediaDrag, RATIO_LABEL, RATIO_PICK, autoSubPosition, errText, videoBridge, fmtTime } from "./types";
import { STUDIO_VOICES, VOICE_MOODS, voicePhoto, findVoice, MY_VOICE_ID, isTypecast, isEleven } from "@/lib/studio-video/voices";
import { ElevenMark, ElevenTab, FavStar, TypecastMark, TypecastTab, useVoiceFavs } from "./TypecastVoices";
import { MyVoicePane } from "./MyVoice";
import { MUSIC_MOODS, MUSIC_PICKABLE } from "@/lib/reels/music-catalog";
import { listMyStudioVacancies } from "@/app/actions/studio";
import { useStudioImager } from "@/components/admin/sections/useStudioWriter";
import { Btn, C, FONT, Hint, Icon, Toggle, input, label } from "./ui";
import { type SubLook, type TextLook } from "./SubPresets";
import { TextTabs } from "./TextTabs";
import type { AnimBodyProps } from "./Anim";
import { askApp, ratioLocked } from "../appOnly"; // 웹은 9:16 만 (2026-12-23)

// 성우 얼굴 동그라미 — public/studio-voices/{id}.webp, 없으면 이름 첫 글자
export function VoiceFace({ id, name, size = 52 }: { id: string; name: string; size?: number }) {
  const [bad, setBad] = useState(false);
  const [big, setBig] = useState(false); // 누르면 크게 (2026-10-30 사장님)
  return (
    <>
      <div title={bad ? undefined : "누르면 크게 보여요"} onClick={(e) => { if (bad) return; e.stopPropagation(); setBig(true); }}
        style={{ width: size, height: size, borderRadius: "50%", flexShrink: 0, overflow: "hidden", background: C.line, border: `1px solid ${C.line2}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, fontWeight: 800, color: C.sub, cursor: bad ? undefined : "zoom-in" }}>
        {bad ? name.slice(0, 1) : <img src={voicePhoto(id)} alt={name} onError={() => setBad(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
      </div>
      {big && (
        <div onClick={(e) => { e.stopPropagation(); setBig(false); }} style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(0,0,0,0.62)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "zoom-out" }}>
          <div style={{ textAlign: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={voicePhoto(id).replace("/studio-voices/", "/studio-voices/big/")} onError={(e) => { (e.currentTarget as HTMLImageElement).src = voicePhoto(id); }} alt={name}
              style={{ width: "min(420px, 80vw)", height: "min(420px, 80vw)", borderRadius: 24, objectFit: "cover", boxShadow: "0 20px 60px rgba(0,0,0,0.5)", display: "block" }} />
            <div style={{ marginTop: 14, color: "#fff", fontSize: 20, fontWeight: 800 }}>{name}</div>
            <div style={{ marginTop: 6, color: "rgba(255,255,255,0.7)", fontSize: 13 }}>아무 곳이나 누르면 닫혀요</div>
          </div>
        </div>
      )}
    </>
  );
}

export function Side({ title, onClose, children, footer, titleExtra, tabs }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; /** 제목 오른쪽 작은 단추들 */ titleExtra?: React.ReactNode; /** 제목 자리에 따로 그린 제목 — 있으면 제목 글 대신 (텍스트 칸: "텍스트 · 메인텍스트 · 클립 3", 2026-10-25 사장님) */ tabs?: React.ReactNode }) {
  // 넓히기 단추 — 브루처럼 제목 오른쪽 단추로 칸을 넓게/원래대로 (모든 칸 같이 기억, 2026-12-24 사장님)
  const [wide, setWide] = useState(() => { try { return localStorage.getItem("studioVideo.sideWide") === "1"; } catch { return false; } });
  const flip = () => setWide((w) => { const n = !w; try { localStorage.setItem("studioVideo.sideWide", n ? "1" : "0"); } catch { /* */ } return n; });
  return (
    <aside style={{ position: "relative", width: wide ? "min(680px, 46vw)" : 380, flexShrink: 0, display: "flex", flexDirection: "column", background: C.panel, borderLeft: `1px solid ${C.line}`, fontFamily: FONT, color: C.text, minHeight: 0 }}>
      <div style={{ display: "flex", alignItems: "center", padding: "14px 16px", borderBottom: `1px solid ${C.line}` }}>
        {tabs ? <span style={{ flex: titleExtra ? undefined : 1, minWidth: 0, display: "flex" }}>{tabs}</span> : <span style={{ flex: titleExtra ? undefined : 1, fontSize: 17, fontWeight: 800, whiteSpace: "nowrap" }}>{title}</span>}
        {titleExtra && <span style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end", gap: 4, marginRight: 8 }}>{titleExtra}</span>}
        <button type="button" className="gsv-wide" onClick={flip} title={wide ? "원래 너비로" : "넓게 보기"} style={{ width: 30, height: 30, marginRight: 6, border: 0, borderRadius: 6, background: C.card, color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {wide ? <><path d="M4 4v16" /><path d="M8 12h12" /><path d="M15 7l5 5-5 5" /></> : <><path d="M20 4v16" /><path d="M16 12H4" /><path d="M9 7l-5 5 5 5" /></>}
          </svg>
        </button>
        <button type="button" onClick={onClose} title="닫기" style={{ border: 0, background: "transparent", color: C.sub, cursor: "pointer" }}>
          <Icon name="close" size={22} />
        </button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>{children}</div>
      {footer && <div style={{ padding: 12, borderTop: `1px solid ${C.line}`, display: "flex", gap: 8, flexWrap: "wrap" }}>{footer}</div>}
    </aside>
  );
}

// 내 자료 폴더 — 큰 칩 줄은 빼고, 목록 맨 위에 작은 줄로 (프리미어 프로젝트 칸처럼, 2026-10-25 사장님)
const FOLDERS = true;
// 브루처럼 깔끔하게 (2026-12-24 사장님 "디자인 전체적으로 이렇게 깔끔하게") — 탭: 흰 밑줄 · 칩: 고르면 회색 알약, 아니면 얇은 테두리
const tabBtn = (on: boolean): React.CSSProperties => ({ flex: 1, height: 46, border: 0, borderBottom: `2px solid ${on ? C.text : "transparent"}`, background: "transparent", color: on ? C.text : C.sub, fontSize: 15, fontWeight: on ? 800 : 600, fontFamily: FONT, cursor: "pointer" });
const chipBase = (on: boolean): React.CSSProperties => ({ height: 34, padding: "0 12px", borderRadius: 8, border: `1px solid ${on ? "#38383e" : "#2e2e33"}`, background: on ? "#38383e" : "transparent", color: on ? C.text : C.sub, fontSize: 13.5, fontWeight: on ? 800 : 600, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });
const chip = chipBase;
/** 선 탭 — 칸 없이 글자와 밑줄만 (2026-12-24 사장님 "선으로 깔끔하게") */
// 브루처럼 칸을 고르게 나눠 크게 — 고른 탭은 흰 글씨·굵은 밑줄 (2026-12-24 사장님 "가독성 있게 클릭하면 체크되게")
const lineTab = (on: boolean): React.CSSProperties => ({ flex: 1, height: 44, padding: "0 4px", marginBottom: -1, border: 0, borderBottom: `2.5px solid ${on ? C.text : "transparent"}`, background: "transparent", color: on ? C.text : "#8b8b93", fontSize: 15.5, fontWeight: on ? 800 : 500, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });

/** 캡컷식 작은 펼침 메뉴 — 단추를 누르면 아래에 목록 (✓ = 지금 것) */
type DropItem = { label: string; on?: boolean; danger?: boolean; onClick: () => void } | "|";
function Drop({ trigger, items, title, align = "right" }: { trigger: React.ReactNode; items: DropItem[]; title?: string; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const off = () => setOpen(false);
    window.addEventListener("pointerdown", off);
    return () => window.removeEventListener("pointerdown", off);
  }, [open]);
  return (
    <span style={{ position: "relative", display: "inline-flex", flexShrink: 0 }} onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" title={title} onClick={() => setOpen(!open)}
        style={{ height: 30, padding: "0 6px", border: 0, borderRadius: 6, background: open ? "#3a3a40" : "transparent", color: C.text, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 3 }}>{trigger}</button>
      {open && (
        <div style={{ position: "absolute", top: 34, [align]: 0, zIndex: 50, minWidth: 190, padding: "6px 0", borderRadius: 8, background: "#2b2b30", border: "1px solid #3a3a40", boxShadow: "0 12px 30px rgba(0,0,0,.55)" } as React.CSSProperties}>
          {items.map((x, i) => x === "|" ? <div key={i} style={{ height: 1, background: "#3a3a40", margin: "5px 0" }} /> : (
            <button key={i} type="button" onClick={() => { x.onClick(); setOpen(false); }}
              style={{ width: "100%", height: 34, padding: "0 14px 0 10px", border: 0, background: "transparent", color: x.danger ? "#f26d6d" : C.text, fontSize: 13, fontWeight: x.danger ? 700 : 400, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, textAlign: "left", whiteSpace: "nowrap" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#36363c")} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
              <span style={{ width: 16, display: "flex", color: x.danger ? "#f26d6d" : C.sel }}>{x.danger ? <Icon name="trash" size={15} /> : x.on && <Icon name="check" size={15} stroke={2.4} />}</span>{x.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

/* ── 자료 고르기 ── */
export type LibPickAction = "replace" | "insert" | "overlay";
/** 클립 글에서 찾기 낱말 — 조사·어미를 떼고 2글자 이상 (브루처럼 단추로) */
const JOSA = /(으로써|으로|에서|에게|까지|부터|이라고|이라|이며|이고|입니다|였다|이었다|했다|된다|됐다|한다|하는|하며|으며|은|는|이|가|을|를|에|의|로|와|과|도|만)$/;
export function keywordsOf(text: string): string[] {
  const out: string[] = [];
  for (const raw of String(text || "").replace(/[.,?!()"'“”‘’·%~…[\]]/g, " ").split(/\s+/)) {
    const w = raw.replace(JOSA, "");
    if (w.length >= 2 && !out.includes(w)) out.push(w);
  }
  return out.slice(0, 10);
}

export function LibraryPanel({ project, canReplace, onPick, onClose, initialTab = "mine", overlay = false, target, aiClips, pro, onAiMake, onTrim, onBins, only, tabCtl: tabCtl0, onRange }: { /** 브루처럼 그림 위 [⋯] › 삽입 범위 (텍스트 편집, 2026-12-24 사장님) */ onRange?: { hasSel: boolean; hasScene: boolean; run: (it: LibItem, scope: "sel" | "cur" | "scene" | "all" | "new") => void }; /** 바깥(캡컷식 왼쪽 분류)에서 정하는 탭 — 있으면 안쪽 탭 줄을 숨긴다 (2026-12-24) */ tabCtl?: string; /** 프로젝트를 따로 뺀 칸 — "proj" = [프로젝트] 칸 (폴더), "all" = 사진·영상 칸 (모든 자료). 없으면 [이 프로젝트]·[전체] 전환 (2026-11-02 사장님) */ only?: "proj" | "all"; /** 프로젝트 폴더 저장 — 있으면 [이 프로젝트]·[전체] (2026-11-02 사장님) */ onBins?: (b: ProjBins) => void; /** 텍스트 편집 — 두 번 누르면 쓸 부분(사진은 길이) 고르는 창 (2026-10-25 사장님) */ onTrim?: (item: LibItem) => void; /** [AI 이미지·영상 제작] 열기 (2026-10-21 사장님: 사진·영상 쪽에서) */ onAiMake?: () => void; project: Project; canReplace: boolean; onPick: (item: LibItem, action: LibPickAction) => Promise<void> | void; onClose: () => void; initialTab?: string; overlay?: boolean; /** 고른 클립 — 무료 자료에서 [교체할 이미지]·찾기 낱말 */ target?: { thumb: string; text: string } | null; /** 타임라인 편집 (캡컷처럼) — 썸네일 ＋ 단추로 넣기, 넣기 단추·크게 보기 없음 */ pro?: { /** srcId = 찍은 자리를 찾을 이름 (무료 자료는 받기 전 이름) */ onPlus: (item: LibItem, srcId?: string) => void | Promise<void>; /** 누르면 가운데 플레이어에 미리 보기 (캡컷처럼, 2026-12-24) */ onPeek?: (m: Peek) => void; /** 지금 미리 보는 영상 자리 — 그 그림에 세로 줄 */ peek?: { url: string; t: number; dur: number; playing: boolean } | null; /** 멈춰 있을 때 그 그림 위 마우스 자리로 */ onPeekSeek?: (t: number) => void; }; /** [AI 그림] 탭 — 클립별 AI 그림 (편집 화면에서만) */ aiClips?: { selected: string[]; ensureAsset: (item: LibItem) => Promise<Asset>; apply: (fn: (p: Project) => void) => void } }) {
  const b = videoBridge();
  const [tab, setTab] = useState(only === "proj" ? "mine" : initialTab === "drone" ? "free" : initialTab === "vacancy" || initialTab === "store" || initialTab === "ai" ? "mine" : initialTab);
  // 왼쪽 분류가 정하는 탭 — "free:video" 처럼 오픈자료 종류까지 (2026-12-25 사장님 "라이브러리 하단에 카테고리")
  const [tabCtl, stockCtl] = (tabCtl0 || "").split(":") as [string, "photo" | "video" | "drone" | "gphoto" | undefined];
  useEffect(() => { if (tabCtl) setTab(tabCtl); }, [tabCtl]);
  // 타임라인 편집(캡컷식) — 분류 단추는 작은 글자 탭으로 (2026-12-24 "미디어 캡컷 스타일로")
  const chip = (on: boolean): React.CSSProperties => pro
    ? { height: 24, padding: "0 9px", borderRadius: 12, border: "none", background: on ? C.card : "transparent", color: on ? C.text : C.dim, fontSize: 12, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer" }
    : chipBase(on);
  const [vacOn, setVacOn] = useState(initialTab === "vacancy"); // 내 자료 › [공실 사진]
  const [kind, setKind] = useState<"all" | "image" | "video" | "audio">("all");
  const [fav, setFav] = useState(false);
  const [rec, setRec] = useState(false); // [녹화] — 녹화한 영상만 (2026-10-20 사장님)
  const [cap, setCap] = useState(false); // [캡쳐] — 유튜브 장면·화면 캡쳐만 (2026-12-17 사장님)
  const [aiOnly, setAiOnly] = useState(false); // [AI 그림] — 만든 AI 그림만 (문서\(앱 폴더)\AI그림, 2026-10-21 사장님)
  // 고르기 — 여러 개 골라 목록에서 빼기 (PC 파일은 그대로, 다시 불러오면 다시 보인다)
  const [selMode, setSelMode] = useState(false);
  const [chk, setChk] = useState<string[]>([]);
  /** 영상 그림 위에 마우스 — 캡컷처럼 세로 줄이 따라가며 그 자리 장면 (2026-12-24 사장님 "클릭하면 줄이 가고 캡컷과 같이") */
  const [scrub, setScrub] = useState<{ id: string; f: number } | null>(null);
  const [band, setBand] = useState<{ l: number; t: number; r: number; b: number } | null>(null);
  const lastChk = useRef(""); // Shift+클릭 범위의 시작
  const [q, setQ] = useState("");
  // 보기 — 사진으로 / 리스트로 (이 PC 에 기억) · 리스트 정렬 · 내 폴더 (2026-10-22 사장님)
  const [view, setViewS] = useState<"grid" | "list">(() => { try { return localStorage.getItem("gsv-lib-view") === "list" ? "list" : "grid"; } catch { return "grid"; } });
  const setView = (v: "grid" | "list") => { setViewS(v); try { localStorage.setItem("gsv-lib-view", v); } catch {} };
  const [sortBy, setSortBy] = useState<"date" | "name" | "dur">("date");
  const [tags, setTags] = useState<LibTag[]>([]);
  const [tag, setTag] = useState(""); // 고른 폴더 ("" = 전체) — 지금은 폴더를 숨겨서 늘 ""
  const [tagMenu, setTagMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [itemMenu, setItemMenu] = useState<{ ids: string[]; x: number; y: number } | null>(null);
  // 그림 위 [⋯] 메뉴 · [⤢] 크게 보기 (브루처럼, 2026-12-24 사장님)
  const [tileMenu, setTileMenu] = useState<{ it: LibItem; x: number; y: number; sub: boolean } | null>(null);
  const [bigView, setBigView] = useState<{ list: LibItem[]; i: number } | null>(null);
  const [naming, setNaming] = useState<{ id: string; name: string } | null>(null); // 새 폴더 · 이름 바꾸기
  const [dropTag, setDropTag] = useState("");
  const loadTags = async () => { try { if (b?.lib.tags) setTags(await b.lib.tags()); } catch {} };
  const [items, setItems] = useState<LibItem[] | null>(null);
  // 방금 PC에서 불러온 것 — 이 칸이 열려 있는 동안 목록 맨 앞에 (2026-12-24 사장님: 예전에 불러온 파일이면 뒤에 묻혀 있던 것)
  const fresh = useRef<string[]>([]);
  const freshObj = useRef<LibItem[]>([]); // 방금 가져온 자료 그 자체 — 목록(300개)에서 잘려도 맨 앞에 보이게 (2026-12-24 사장님 "가져오기 안된다니까")
  const restored = useRef(false); // 쓰는 것 되살리기 — 칸을 열 때 한 번
  const listTop = useRef<HTMLDivElement>(null);
  // [이 프로젝트] · [전체] — 이 프로젝트에 넣은 것·영상에 쓴 것만 / 모든 자료. 폴더는 프로젝트 안에만 (프리미어의 빈처럼, 2026-11-02 사장님)
  const [scope, setScope] = useState<"proj" | "all">(only || (onBins ? "proj" : "all"));
  const [pf, setPf] = useState(""); // 들어가 있는 프로젝트 폴더 ("" = 이 프로젝트 전체)
  const binsRef = useRef<ProjBins>(project.bins || { folders: [], of: {} });
  binsRef.current = project.bins || binsRef.current;
  const bins = binsRef.current;
  const saveBins = (nb: ProjBins) => { binsRef.current = nb; onBins?.(nb); };
  const normP = (x?: string) => (x || "").replace(/\\/g, "/").toLowerCase();
  const usedPaths = useMemo(() => new Set([...Object.values(project.assets || {}).map((a) => normP((a.proc && project.assets[a.proc.from]?.path) || a.path)), ...(project.materials || []).map((m) => normP(m.path)), ...(pro ? (project.layers || []).filter((l) => l.type === "music").map((l) => normP(l.file)) : [])].filter(Boolean)), [project.assets, project.materials, project.layers]); // eslint-disable-line react-hooks/exhaustive-deps
  const usedIn = (it: LibItem) => usedPaths.has(normP(it.path));
  const inProj = (it: LibItem) => it.id in bins.of || usedIn(it);
  /** 이 프로젝트에 넣기 — folder 를 주면 그 폴더로 (안 주면 폴더는 그대로, 처음이면 지금 들어가 있는 폴더) */
  const addProj = (ids: string[], folder?: string) => {
    if (!onBins || !ids.length) return;
    const of = { ...binsRef.current.of };
    for (const id of ids) of[id] = folder ?? (id in of ? of[id] : pf);
    saveBins({ ...binsRef.current, of });
  };
  const [picked, setPicked] = useState<LibItem | null>(null);
  const [inlineId, setInlineId] = useState(""); // 목록에서 눌러 고른 자료 — 단추를 그 바로 아래에
  const [hover, setHover] = useState<{ item: LibItem | StockItem; y: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  // 공실 사진
  const [vacs, setVacs] = useState<{ id: string; label: string }[] | null>(null);
  const [vac, setVac] = useState(project.vacancyId || "");
  // 무료 자료
  const [stockQ, setStockQ] = useState("");
  const [stockType, setStockType] = useState<"all" | "photo" | "video" | "drone" | "gphoto">(initialTab === "drone" ? "drone" : "photo");
  // [공실뉴스 사진] 탭 (2026-11-11 사장님) — 사장님 사진(R2). 묶음 드론·거리·매물 · 분류 · 공간(매물) · 검색, 60장씩
  const [gphotos, setGphotos] = useState<StockItem[] | null>(null);
  const [gpF, setGpF] = useState({ g: "", c: "", s: "" });
  const [gpInfo, setGpInfo] = useState<{ total: number; more: boolean; page: number; cats: string[]; spaces: string[] }>({ total: 0, more: false, page: 1, cats: [], spaces: [] });
  const loadGphotos = async (o: { g?: string; c?: string; s?: string; q?: string; page?: number } = {}) => {
    const f = { g: o.g ?? gpF.g, c: o.c ?? gpF.c, s: o.s ?? gpF.s };
    const word = o.q ?? stockQ, page = o.page ?? 1;
    setGpF(f);
    if (page === 1) { setBusy("공실뉴스 사진을 불러오는 중…"); setGphotos(null); }
    setMsg("");
    try {
      const sp = new URLSearchParams({ type: "gphoto", ...f, q: word.trim(), page: String(page) });
      const j = await fetch(`/api/studio/video/stock?${sp}`, { credentials: "include" }).then((r) => r.json());
      if (!j.success) setMsg(j.error || "공실뉴스 사진을 불러오지 못했어요.");
      const got = (j.items || []) as StockItem[];
      setGphotos((prev) => (page === 1 ? got : [...(prev || []), ...got]));
      setGpInfo({ total: j.total || 0, more: !!j.more, page, cats: j.cats || [], spaces: j.spaces || [] });
    } catch (e) { setMsg(errText(e)); if (page === 1) setGphotos([]); }
    setBusy("");
  };
  const openGphotos = () => {
    setStockType("gphoto");
    setStockQ("");
    if (!gphotos) void loadGphotos({ q: "" });
  }; // [전체] 탭은 뺐다 (2026-10-29 사장님) — 이미지부터
  // [공실뉴스 드론] 탭 (2026-10-28 사장님) — 처음 열 때 한 번 전부 받아 두고, 동·검색어로 여기서 거른다 (찍은 모양 단추는 빼기로)
  const [drones, setDrones] = useState<StockItem[] | null>(null);
  const [droneGu, setDroneGu] = useState("");
  const openDrones = async () => {
    setStockType("drone");
    setStockQ(""); // 다른 탭 검색어가 남아 있으면 드론이 하나도 안 나온다
    setDroneGu("");
    if (drones || !b) return;
    setBusy("공실뉴스 드론 영상을 불러오는 중…");
    setMsg("");
    try {
      const r = await b.stock.search("", "drone", "");
      if (!r.success) setMsg(r.error || "불러오지 못했어요.");
      setDrones(r.items || []);
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  // 동 — 장소 글의 첫 "…동" (논현동·역삼동·구로3동), 없으면 구
  const droneGuOf = (it: StockItem) => (/(?:^|\s)([가-힣]+\d*동)(?=\s|$)/.exec(it.credit) || [])[1] || (/\S+구(?=\s|$)/.exec(it.credit) || [""])[0];
  const droneShown = useMemo(() => {
    const words = stockQ.trim().split(/\s+/).filter((w) => w && w !== "드론");
    return (drones || []).filter((it) => (!droneGu || droneGuOf(it) === droneGu) && words.every((w) => it.credit.replace(/\s+/g, "").includes(w)));
  }, [drones, droneGu, stockQ]); // eslint-disable-line react-hooks/exhaustive-deps
  const countBy = (f: (it: StockItem) => string) => {
    const m = new Map<string, number>();
    for (const it of drones || []) { const k = f(it); if (k) m.set(k, (m.get(k) || 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const [stock, setStock] = useState<StockItem[] | null>(null);
  // [프로젝트] 칸 › 다른 곳에서 가져오기 › 공실뉴스 드론 — 바로 드론으로
  useEffect(() => { if (initialTab === "drone") void openDrones(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [replaceOn, setReplaceOn] = useState(true); // [교체할 이미지] — 켜져 있으면 누르면 바로 바꾸기 (브루처럼)
  // AI 그림
  const [aiPrompt, setAiPrompt] = useState("");
  const imgAi = useStudioImager();

  // 타임라인 편집 — 누르면 가운데 플레이어에 멈춘 채로 열린다. 재생은 단추·스페이스로 (2026-12-25 사장님 "자동 플레이되는 거 별루다")
  useMarks();
  const peekOpen = (it: LibItem | StockItem) => {
    if (!pro?.onPeek) return;
    setScrub(null);
    pro.onPeek({ src: "ready" in it ? { lib: it } : { stock: it }, kind: it.kind, url: it.url, thumb: it.thumb, name: "name" in it ? it.name : "", t: 0, n: Date.now() });
  };

  const load = async () => {
    if (!b) return;
    setItems(null);
    try {
      const askVis = () => b.lib.list({ kind, fav: fav || tab === "fav", q, source: tab === "ai" || aiOnly ? "ai" : rec ? "record" : cap ? "capture" : "", ...(tag ? { tag } : {}) } as Parameters<typeof b.lib.list>[0]);
      // 타임라인 편집 — 소리 파일도 같이 (캡컷처럼, 2026-12-25 사장님 "오디오는 미디어에서 가져올 수 있어야 함")
      const sound = Boolean(pro) && (kind === "all" || kind === "audio") && (tab === "mine" || tab === "fav") && !rec && !cap && !aiOnly && !tag;
      const ask = async () => {
        if (!sound) return askVis();
        const o = { kind: "audio", fav: fav || tab === "fav", q };
        const [vis, mus, sfx] = await Promise.all([kind === "all" ? askVis() : Promise.resolve([] as LibItem[]), b.lib.list({ ...o, source: "" }), b.lib.list({ ...o, source: "sfx" })]);
        const seen = new Set<string>();
        return [...vis, ...mus, ...sfx].filter((x) => !seen.has(x.id) && Boolean(seen.add(x.id))).sort((x, y) => (y.addedAt || 0) - (x.addedAt || 0));
      };
      let got = await ask();
      // 영상에 쓰는데 목록에서 빠진 것 — 한 번 되살린다 (2026-12-24 사장님: 쓰는 것은 없어지면 안 된다)
      if (!restored.current && b.lib.restore && tab === "mine") {
        restored.current = true;
        const all = await b.lib.list({ kind: "all", fav: false, q: "", source: "" });
        const have = new Set(all.map((x) => normP(x.path)));
        const lost = [...usedPaths].length ? [...Object.values(project.assets || {}).map((a) => a.path), ...(project.materials || []).map((m) => m.path)].filter((x): x is string => Boolean(x) && !have.has(normP(x))) : [];
        if (lost.length && (await b.lib.restore(lost).catch(() => [])).length) got = await ask();
      }
      // 편집기가 저절로 만든 뉴스 자막 그림은 내 자료에 보이지 않게 (2026-12-24 사장님 "뉴스 자막은 빼야지") — 파일은 영상에 쓰이니 그대로 둔다
      got = got.filter((x) => !/^뉴스자막_/.test(x.name || ""));
      // 스티커도 — [스티커] 칸에 따로 있다. 미디어로 직접 불러온 파일은 그대로 (2026-12-25 사장님 "미디어에 굳이 스티커가 들어갈 필요 없음")
      if (pro) {
        const own = new Set(loadMine()), of = project.bins?.of || {};
        got = got.filter((x) => !/^스티커_/.test(x.name || "") && !(own.has(x.id) && !(x.id in of) && !fresh.current.includes(x.id)));
      }
      // 타임라인 편집 — 이 프로젝트에 쓰인 사진·영상은 내 자료 목록에 없어도 모두 (2026-12-24 사장님 "모두 하면 다 나와야지 프로젝트에 있는 것이")
      if (pro && tab === "mine" && !q && !fav && !rec && !cap && !aiOnly && !tag) {
        const newsIds = new Set((project.layers || []).filter((l) => (l.news || l.pic || l.sticker) && l.asset).map((l) => l.asset!));
        const have = new Set(got.map((x) => normP(x.path)));
        const extra: LibItem[] = Object.values(project.assets || {})
          .filter((a) => !a.missing && !a.proc && !newsIds.has(a.id) && !/^(뉴스자막|스티커)_/.test(a.name || "") && !have.has(normP(a.path)) && (kind === "all" || a.kind === kind))
          .map((a) => ({ id: a.id, path: a.path, name: a.name, kind: a.kind, source: "project", fav: false, duration: a.duration, width: a.width, height: a.height, url: a.url, thumb: a.thumb || (a.kind === "image" ? a.url : ""), ready: true }));
        got = [...got, ...extra];
      }
      if (tab === "mine" && !q && !fav && !rec && !cap && !aiOnly && !tag) {
        const have = new Set(got.map((x) => x.id));
        got = [...freshObj.current.filter((x) => !have.has(x.id) && (kind === "all" ? Boolean(pro) || x.kind !== "audio" : x.kind === kind)), ...got];
      }
      const f = fresh.current;
      setItems(f.length ? [...f.map((id) => got.find((x) => x.id === id)).filter((x): x is LibItem => Boolean(x)), ...got.filter((x) => !f.includes(x.id))] : got);
      void loadTags();
    } catch (e) {
      setMsg(errText(e));
      setItems([]);
    }
  };
  // 다른 곳(스틸 프레임)에서 자료를 넣었을 때 목록도 다시
  const [libTick, setLibTick] = useState(0);
  useEffect(() => { const f = () => setLibTick((n) => n + 1); window.addEventListener("gsv:lib-changed", f); return () => window.removeEventListener("gsv:lib-changed", f); }, []);
  // 영상에 새 자료가 들어왔는데 목록에 없으면 다시 — [클립 교체]로 고른 파일도 바로 보이게 (2026-12-25 사장님)
  const assetKey = Object.keys(project.assets || {}).join();
  useEffect(() => {
    if (!pro || !items) return;
    const have = new Set(items.map((x) => normP(x.path)));
    if (Object.values(project.assets || {}).some((a) => !a.missing && !a.proc && !/^(뉴스자막|스티커)_/.test(a.name || "") && !have.has(normP(a.path)))) setLibTick((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetKey]);
  useEffect(() => {
    if (((tab === "mine" || tab === "fav") && !vacOn) || tab === "ai") load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, kind, fav, rec, cap, vacOn, aiOnly, tag, libTick]);
  useEffect(() => {
    if (!vacOn || vacs) return;
    listMyStudioVacancies().then((r) => {
      const l = r.success ? r.data.map((v) => ({ id: v.id, label: `[${v.trade_type || "-"}] ${v.building_name || v.property_type || "공실"} · ${v.address} · 사진 ${v.photoCount}장` })) : [];
      setVacs(l);
      if (l.length === 1) setVac((v) => v || l[0].id); // 공실이 하나면 바로 그 사진을
    }).catch(() => setVacs([]));
  }, [vacOn, vacs]);
  useEffect(() => {
    if (!vacOn || tab !== "mine" || !vac || !b) return;
    setBusy("공실 사진을 PC로 받는 중…");
    setItems(null);
    b.vacancy(vac).then((r) => setItems([...r.photos, ...(r.shots || [])])).catch((e) => { setMsg(errText(e)); setItems([]); }).finally(() => setBusy(""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, vac, vacOn]);

  const fromPc = async () => {
    if (!b) return;
    const added = await b.lib.pick(pro ? { kinds: "any" } : undefined); // 타임라인 편집은 소리 파일도 (2026-12-25)
    if (added.length) {
      addProj(added.map((x) => x.id)); // 불러온 것은 이 프로젝트에 (들어가 있는 폴더가 있으면 그 폴더로)
      const ids = added.map((x) => x.id);
      fresh.current = [...ids, ...fresh.current.filter((id) => !ids.includes(id))];
      freshObj.current = [...added, ...freshObj.current.filter((x) => !ids.includes(x.id))];
      setTab("mine");
      setVacOn(false);
      setSortBy("date"); // 이름·길이 순이면 맨 앞에 안 오니
      await load();
      setPicked(added[0]);
      requestAnimationFrame(() => listTop.current?.scrollIntoView({ block: "nearest" }));
    }
  };
  // Ctrl+I — PC에서 가져오기 (캡컷처럼, 2026-12-24 사장님). 글 칸에서는 그대로
  const fromPcRef = useRef(fromPc);
  fromPcRef.current = fromPc;
  useEffect(() => {
    if (!pro) return;
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.code !== "KeyI") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      void fromPcRef.current();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [pro]);
  // 검색어가 없으면 부동산 영상에 어울리는 기본 자료를 보여 준다 (검색창은 비워 둔 채로, 2026-10-29 사장님)
  //  비디오는 "한국 건물 서울" (2026-10-29 사장님)
  const baseQ = (type: string) => (type === "video" ? "한국 건물 서울" : "아파트 인테리어");
  const stockRun = useRef(0); // 종류를 빨리 바꾸면 늦게 온 앞의 결과는 버린다
  const stockGot = useRef(""); // 지금 받아 둔(찾는 중인) 것의 종류
  const searchStock = async (word?: string, type = stockType) => {
    if (type === "gphoto") { if (word !== undefined) setStockQ(word); return loadGphotos({ q: word ?? stockQ }); }
    const qq = (word ?? stockQ).trim() || baseQ(type);
    if (!b) return;
    if (word !== undefined) setStockQ(word);
    const run = ++stockRun.current;
    stockGot.current = type;
    setBusy("찾는 중…");
    setStock(null);
    setMsg("");
    const orient = project.ratio === "9:16" || project.ratio === "4:5" ? "portrait" : project.ratio === "1:1" ? "square" : "landscape";
    try {
      // 전체 = 사진·영상을 함께 찾아 번갈아
      const kinds: ("photo" | "video")[] = type === "all" || type === "drone" ? ["video", "photo"] : [type];
      const rs = await Promise.all(kinds.map((k) => b.stock.search(qq, k, orient)));
      if (run !== stockRun.current) return;
      const bad = rs.find((r) => !r.success);
      const lists = rs.filter((r) => r.success).map((r) => r.items || []);
      const mixed: StockItem[] = [];
      for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i]) mixed.push(l[i]);
      if (!mixed.length && bad) setMsg(bad.error || "찾지 못했어요.");
      setStock(mixed);
    } catch (e) {
      if (run !== stockRun.current) return;
      stockGot.current = ""; // 실패 — 다시 누르면 다시 찾게
      setMsg(errText(e));
      setStock([]);
    }
    setBusy("");
  };
  // 무료 자료를 열면 — 클립 글의 첫 낱말("3개" 등)로 찾지 않고(엉뚱한 것이 나왔다) 기본 자료를 보여 준다 (2026-10-29 사장님)
  useEffect(() => {
    if (tab === "free" && !stockCtl && stockType !== "drone" && !stock && !busy) void searchStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  // 왼쪽 [라이브러리] 아래 이미지·비디오·공실뉴스 드론·공실뉴스 사진
  useEffect(() => {
    if (!stockCtl) return;
    if (stockCtl === "drone") return void openDrones();
    if (stockCtl === "gphoto") return openGphotos();
    setStockType(stockCtl);
    if (stockGot.current !== stockCtl) void searchStock(undefined, stockCtl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockCtl]);
  const getStock = async (s: StockItem) => {
    if (!b) return;
    setBusy("무료 자료를 PC로 받는 중…");
    try {
      const it = await b.stock.get(project.dir, s);
      addProj([it.id]);
      // [교체할 이미지]가 켜져 있으면 바로 바꾼다
      if (target && replaceOn && canReplace && !overlay) {
        setBusy("화면을 바꾸는 중…");
        await onPick(it, "replace");
      } else setPicked(it);
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  // 무료 자료 즐겨찾기 — ★ 누르면 PC로 받아 [내 자료]에 담고 즐겨찾기 (무료 자료 id → 내 자료 id 를 이 PC 에 기억)
  const FAV_KEY = "gsv-stock-fav";
  const [stockFav, setStockFav] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_KEY) || "{}");
    } catch {
      return {};
    }
  });
  const saveFav = (m: Record<string, string>) => {
    setStockFav(m);
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(m));
    } catch {}
  };
  const toggleStockFav = async (s: StockItem) => {
    if (!b) return;
    const libId = stockFav[s.id];
    try {
      if (libId) {
        await b.lib.fav(libId, false);
        const m = { ...stockFav };
        delete m[s.id];
        saveFav(m);
        setMsg("");
        return;
      }
      setBusy("즐겨찾기에 담는 중… (PC로 받아요)");
      // 프로젝트 작업 폴더가 아니라 [문서\(앱 폴더)\09 받은자료\무료영상·무료사진]에 — 프로젝트를 지워도 남게
      const it = await b.stock.get("", s);
      await b.lib.fav(it.id, true);
      saveFav({ ...stockFav, [s.id]: it.id });
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  /** ⬇ PC에 받기 — [문서\(앱 폴더)\09 받은자료\무료영상·무료사진]에 받고 탐색기로 보여 준다 */
  const saveStock = async (s: StockItem) => {
    if (!b) return;
    setBusy("PC로 받는 중…");
    try {
      const it = await b.stock.get("", s);
      setMsg("");
      if (it.path) b.showFile(it.path);
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  // 무료 자료 — 원래 비율 그대로 두 줄 벽돌 쌓기 (브루처럼), 영상은 길이
  const masonry = (list: StockItem[]) => (
    <div style={{ columnCount: 2, columnGap: 8, padding: "10px 14px" }}>
      {list.map((it) => (
        <button key={it.id} type="button" onClick={() => getStock(it)} draggable title={target && replaceOn ? "눌러서 바로 교체 · 클립으로 끌어다 놓기" : "눌러서 고르기 · 클립으로 끌어다 놓기"}
          onMouseEnter={(e) => setHover({ item: it, y: (e.currentTarget as HTMLElement).getBoundingClientRect().top })} onMouseLeave={() => setHover(null)}
          onDragStart={(e) => {
            setHover(null);
            e.dataTransfer.setData(DRAG_MEDIA, JSON.stringify({ stock: it }));
            e.dataTransfer.effectAllowed = "copy";
          }}
          style={{ position: "relative", display: "block", width: "100%", marginBottom: 8, breakInside: "avoid", aspectRatio: it.width && it.height ? `${it.width} / ${it.height}` : "16 / 10", padding: 0, border: 0, borderRadius: 4, overflow: "hidden", background: "#000", cursor: "pointer" }}>
          {it.thumb && <img src={it.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
          {it.source === "공실뉴스" && <span style={{ position: "absolute", left: 6, top: 6, fontSize: 11.5, fontWeight: 800, color: "#fff", background: "#E8590C", padding: "1px 6px", borderRadius: 3 }}>{it.kind === "video" ? "공실뉴스 드론" : "공실뉴스 사진"}</span>}
          {it.kind === "video" && <span style={{ position: "absolute", left: 6, bottom: 5, fontSize: 12, fontWeight: 700, color: "#fff", background: "rgba(0,0,0,0.6)", padding: "1px 5px", borderRadius: 3 }}>{it.duration ? fmtTime(it.duration, false) : "영상"}</span>}
          {pro && plusBtn(it)}
          {/* 공실뉴스 드론은 PC에 받지 않는다 — 쓸 때마다 불러온다 (2026-10-28 사장님) */}
          {it.source !== "공실뉴스" && <>
          <span role="button" title="PC에 받기 (문서\(앱 폴더)\09 받은자료)" draggable={false}
            onClick={(e) => { e.stopPropagation(); void saveStock(it); }}
            style={{ position: "absolute", right: 34, top: 4, width: 26, height: 26, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.45)", color: "#fff", cursor: "pointer" }}>
            <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          </span>
          <span role="button" title={stockFav[it.id] ? "즐겨찾기 빼기" : "즐겨찾기 (PC로 받아 [내 자료]에 담아요)"} draggable={false}
            onClick={(e) => { e.stopPropagation(); void toggleStockFav(it); }}
            style={{ position: "absolute", right: 4, top: 4, width: 26, height: 26, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.45)", color: stockFav[it.id] ? "#FACC15" : "#fff", cursor: "pointer" }}>
            <svg width={16} height={16} viewBox="0 0 24 24" fill={stockFav[it.id] ? "#FACC15" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z" /></svg>
          </span>
          </>}
        </button>
      ))}
    </div>
  );
  const drawAi = async () => {
    if (!b || !aiPrompt.trim()) return;
    setBusy(`${imgAi}가 그림을 그리는 중… (1~2분)`);
    setMsg("");
    try {
      const it = await b.ai.image(project.dir, aiPrompt.trim());
      addProj([it.id]);
      setPicked(it);
      await load();
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  const act = async (action: LibPickAction) => {
    if (!picked) return;
    setBusy(action === "replace" ? "화면을 바꾸는 중…" : action === "overlay" ? "올리는 중…" : "넣는 중…");
    try {
      await onPick(picked, action);
      setPicked(null);
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };

  const picking = selMode && tab === "mine"; // 고르기는 [내 자료]에서만
  const projOn = Boolean(onBins) && scope === "proj" && tab === "mine" && !vacOn;
  const binMode = Boolean(onBins) && tab === "mine" && !vacOn; // 폴더 = 프로젝트 폴더 (예전 모든 프로젝트 공통 폴더 대신)
  // 타임라인 편집 [미디어] — 캡컷처럼 이 프로젝트에 가져온 것·영상에 쓴 것만 (그동안 불러온 모든 자료가 쌓여 보이지 않게, 2026-12-24 사장님 "이곳에 있는 클립만")
  const projOnly = Boolean(pro && tabCtl === "mine") && tab === "mine" && !vacOn && !projOn;
  const shown = items && projOn ? items.filter((it) => inProj(it) && (!pf || bins.of[it.id] === pf)) : items && projOnly ? items.filter((it) => inProj(it)) : items;
  /** 이 프로젝트에서 빼기 — 영상에 쓰고 있는 것은 못 뺀다 (PC 파일·[전체] 목록은 그대로) */
  const dropProj = (ids: string[]) => {
    const used = (items || []).filter((it) => ids.includes(it.id) && usedIn(it));
    const of = { ...binsRef.current.of };
    for (const id of ids) if (!used.find((u) => u.id === id)) delete of[id];
    saveBins({ ...binsRef.current, of });
    setChk((v) => v.filter((x) => !ids.includes(x)));
    if (picked && ids.includes(picked.id)) setPicked(null);
    setHover(null);
    setMsg(used.length ? `영상에 쓰고 있는 ${used.length}개는 이 프로젝트에서 뺄 수 없어요.` : "");
  };
  /** 프로젝트 폴더 */
  const newBin = (name: string) => { const id = `b${Date.now().toString(36)}`; saveBins({ ...binsRef.current, folders: [...binsRef.current.folders, { id, name }] }); return id; };
  const renameBin = (id: string, name: string) => saveBins({ ...binsRef.current, folders: binsRef.current.folders.map((f) => (f.id === id ? { ...f, name } : f)) });
  const removeBin = (id: string) => {
    const of = { ...binsRef.current.of };
    for (const k of Object.keys(of)) if (of[k] === id) of[k] = "";
    saveBins({ folders: binsRef.current.folders.filter((f) => f.id !== id), of });
    if (pf === id) setPf("");
  };
  /** PC 폴더째 불러오기 — 그 이름으로 프로젝트 폴더를 만들고 안에 넣는다 */
  const fromDir = async () => {
    if (!b?.lib.pickDir) return;
    setBusy("폴더의 자료를 불러오는 중…");
    try {
      const r = await b.lib.pickDir();
      if (r) {
        if (!r.items.length) setMsg(`"${r.name}" 폴더에 가져올 자료가 없어요.`);
        else {
          const fid = binsRef.current.folders.find((f) => f.name === r.name)?.id || newBin(r.name);
          addProj(r.items.map((x) => x.id), fid);
          setScope("proj"); setVacOn(false); setPf(fid); setMsg("");
          await load();
        }
      }
    } catch (e) { setMsg(errText(e)); }
    setBusy("");
  };
  // 목록에서 빼기 (PC 파일은 그대로) — 그림 위 ✕ · Del 키 · [고르기] 여러 개
  const drop = async (ids0: string[]) => {
    if (!b || !ids0.length) return;
    // 영상에 쓰고 있는 것은 빼지 않는다 (2026-12-24 사장님)
    const used = (items || []).filter((it) => ids0.includes(it.id) && usedIn(it)).map((it) => it.id);
    const ids = ids0.filter((id) => !used.includes(id));
    if (used.length) setMsg(ids.length ? `영상에 쓰고 있는 ${used.length}개는 뺄 수 없어서 남겨 두고, 나머지 ${ids.length}개만 뺐어요.` : `영상에 쓰고 있는 사진·영상이라 뺄 수 없어요.`);
    else setMsg("");
    if (!ids.length) return;
    try {
      for (const id of ids) await b.lib.remove(id);
    } catch (e) {
      setMsg(errText(e));
    }
    setHover(null);
    if (picked && ids.includes(picked.id)) setPicked(null);
    setChk((v) => v.filter((x) => !ids.includes(x)));
    load();
  };
  /** Ctrl+클릭 = 하나씩 더하기·빼기, Shift+클릭 = 범위 (2026-12-24 사장님) — [선택]을 안 눌러도 바로 여러 개 고르기로 */
  const multiClick = (e: React.MouseEvent, id: string, list: { id: string }[]) => {
    if (tab !== "mine" || !(e.ctrlKey || e.metaKey || e.shiftKey)) return false;
    const base = selMode ? chk : picked ? [picked.id] : [];
    if (!selMode) { setSelMode(true); setPicked(null); }
    let next: string[];
    if (e.shiftKey && lastChk.current) {
      const a = list.findIndex((x) => x.id === lastChk.current), z = list.findIndex((x) => x.id === id);
      const range = a >= 0 && z >= 0 ? list.slice(Math.min(a, z), Math.max(a, z) + 1).map((x) => x.id) : [id];
      next = [...base, ...range.filter((x) => !base.includes(x))];
    } else next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    setChk(next);
    lastChk.current = id;
    return true;
  };
  useEffect(() => {
    const many = selMode && tab === "mine" && chk.length > 0;
    if (tab !== "mine" || (!picked && !many)) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "Delete" || t?.closest?.("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      e.stopPropagation();
      // 여러 개 골랐으면 그것 모두 (목록에서만 빼기 — PC 파일은 그대로)
      const ids = many ? chk : picked ? [picked.id] : [];
      if (projOn || projOnly) dropProj(ids); else void drop(ids); // 타임라인 [미디어]는 이 프로젝트에서만 빼기
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  });
  /** 타임라인 편집 — 썸네일 오른쪽 아래 ＋ (캡컷처럼): 재생 막대 자리에 넣기 */
  const plusBtn = (it: LibItem | StockItem) => (
    <span role="button" title="타임라인 재생 막대 자리에 넣기 (끌어서 원하는 트랙에 놓아도 돼요)" draggable={false}
      onClick={async (e) => {
        e.stopPropagation();
        if (!pro || !b) return;
        try {
          if ("ready" in it) await pro.onPlus(it);
          else {
            setBusy("무료 자료를 PC로 받는 중…");
            const got = await b.stock.get(project.dir, it);
            setBusy("");
            await pro.onPlus(got, it.id);
          }
        } catch (er) {
          setBusy("");
          setMsg(errText(er));
        }
      }}
      style={{ position: "absolute", right: 5, bottom: 5, zIndex: 2, width: 26, height: 26, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: C.accent, color: "#fff", cursor: "pointer", boxShadow: "0 1px 4px rgba(0,0,0,.5)" }}>
      <Icon name="plus" size={16} stroke={2.4} />
    </span>
  );
  /** 리스트로 보기 — 한 줄에 하나 (작은 그림 · 이름 · 종류·길이 · 날짜 · ☆), 머리줄로 정렬 */
  const listView = (list0: LibItem[]) => {
    const list = [...list0].sort((a, c) => sortBy === "name" ? a.name.localeCompare(c.name, "ko") : sortBy === "dur" ? (c.duration || 0) - (a.duration || 0) : 0);
    const head = (k: typeof sortBy, t: string, w?: number) => (
      <button type="button" onClick={() => setSortBy(k)} style={{ width: w, flex: w ? undefined : 1, textAlign: "left", border: 0, background: "transparent", color: sortBy === k ? C.text : C.dim, fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: "pointer", padding: 0 }}>{t}{sortBy === k ? " ▾" : ""}</button>
    );
    const fmtD = (t?: number) => { if (!t) return ""; const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };
    return (
      <div style={{ padding: "6px 14px 10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 6px 6px", borderBottom: `1px solid ${C.line}` }}>
          <span style={{ width: 54 }} />{head("name", "이름")}{head("dur", "길이", 50)}{head("date", "날짜", 72)}<span style={{ width: 22 }} />
        </div>
        {list.map((it) => {
          const on = picking ? chk.includes(it.id) : picked?.id === it.id;
          return (
            <React.Fragment key={it.id}>
              <div role="button" draggable title="눌러서 고르기 · 클립으로 끌어다 놓기"
                onClick={(e) => { if (multiClick(e, it.id, list)) return; if (picking) { lastChk.current = it.id; return setChk((v) => (v.includes(it.id) ? v.filter((x) => x !== it.id) : [...v, it.id])); } setInlineId(it.id); setPicked(it); if (pro && e.detail < 2) peekOpen(it); }}
                onDoubleClick={() => { if (it.kind !== "audio" && !pro) onTrim?.(it); }}
                onContextMenu={(e) => { e.preventDefault(); if (FOLDERS) setItemMenu({ ids: picking && chk.includes(it.id) ? chk : [it.id], x: e.clientX, y: e.clientY }); }}
                onMouseEnter={(e) => setHover({ item: it, y: (e.currentTarget as HTMLElement).getBoundingClientRect().top })} onMouseLeave={() => setHover(null)} // 크게 보기 (사진 보기와 같게)
                onDragStart={(e) => { setHover(null); e.dataTransfer.setData(DRAG_MEDIA, JSON.stringify({ lib: it, ...(picking && chk.includes(it.id) ? { ids: chk } : {}) })); e.dataTransfer.effectAllowed = "copy"; if (pro) { thumbDragImage(e, picking && chk.includes(it.id) ? chk.length : 1); Object.assign(mediaDrag, { len: markLen(it.id, it.kind === "video" ? it.duration || 3 : it.kind === "audio" ? it.duration || 5 : 3), name: it.name, thumb: it.thumb, audio: it.kind === "audio" }); } }}
                onDragEnd={() => { mediaDrag.len = 0; }}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 6px", borderRadius: 6, cursor: "pointer", background: on ? "rgba(59,130,246,0.16)" : "transparent", border: `1px solid ${on ? C.accent : "transparent"}` }}>
                {picking && <span style={{ width: 16, height: 16, borderRadius: 3, border: `2px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", flexShrink: 0 }} />}
                <span style={{ width: 54, height: 34, borderRadius: 3, overflow: "hidden", background: "#000", flexShrink: 0 }}>{it.kind === "audio" ? <AudioTile small url={it.url} dur={it.duration} /> : it.thumb && <img src={it.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.name}</span>
                <span style={{ width: 50, fontSize: 12, color: C.sub }}>{it.kind === "video" ? (it.duration ? fmtTime(it.duration, false) : "영상") : it.kind === "audio" ? (it.duration ? fmtTime(it.duration, false) : "소리") : "사진"}</span>
                <span style={{ width: 72, fontSize: 12, color: C.dim }}>{fmtD(it.addedAt)}</span>
                <span role="button" title={it.fav ? "즐겨찾기 빼기" : "즐겨찾기"} onClick={async (e) => { e.stopPropagation(); await b?.lib.fav(it.id, !it.fav); load(); }} style={{ width: 22, color: it.fav ? "#FACC15" : C.dim, fontSize: 15, textAlign: "center" }}>{it.fav ? "★" : "☆"}</span>
              </div>
              {inlinePick && inlinePick.id === it.id && !picking && (
                <div ref={(el) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" })} style={{ display: "flex", flexDirection: "column", gap: 6, padding: 8, margin: "4px 0", borderRadius: 6, border: `1px solid ${C.accent}`, background: C.panel2 }}>{pickActions}</div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };
  /** 폴더 줄 — 목록 맨 위에 작게 (▸ 폴더 이름 · 개수). 누르면 들어가고, 사진·영상을 끌어다 놓으면 넣기, 오른쪽 클릭 = 이름 바꾸기·삭제 */
  const folderRows = () => {
    if (binMode) return binRows();
    if (!FOLDERS || tab !== "mine" || vacOn || !b?.lib.tags) return null;
    const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 6px", borderRadius: 4, cursor: "pointer", fontSize: 12.5, color: C.text, border: "1px solid transparent" };
    const cur = tags.find((t) => t.id === tag);
    const folderIcon = <svg width="14" height="14" viewBox="0 0 24 24" fill={C.dim} stroke="none"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>;
    if (cur) {
      return (
        <div style={{ padding: "6px 14px 0" }}>
          <div role="button" onClick={() => setTag("")} title="모든 자료로" style={{ ...row, color: C.sub }}>
            <span style={{ width: 12, fontSize: 11 }}>‹</span>{folderIcon}<b style={{ color: C.text }}>{cur.name}</b><span style={{ color: C.dim, fontSize: 11.5 }}>· 위로</span>
          </div>
        </div>
      );
    }
    if (!tags.length && !(naming && naming.id === "")) return null;
    return (
      <div style={{ padding: "6px 14px 0" }}>
        {naming && naming.id === "" && (
          <div style={row}>
            <span style={{ width: 12 }} />{folderIcon}
            <input autoFocus value={naming.name} onChange={(e) => setNaming({ ...naming, name: e.target.value })} placeholder="폴더 이름"
              onBlur={async () => { const nm = naming.name.trim(); setNaming(null); if (nm && b?.lib.tagAdd) setTags(await b.lib.tagAdd(nm)); }}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setNaming(null); }}
              style={{ ...input, flex: 1, height: 22, fontSize: 12.5, padding: "0 6px" }} />
          </div>
        )}
        {tags.map((t) => (
          <div key={t.id} role="button" onClick={() => setTag(t.id)}
            onContextMenu={(e) => { e.preventDefault(); setTagMenu({ id: t.id, x: e.clientX, y: e.clientY }); }}
            onDragOver={(e) => { e.preventDefault(); setDropTag(t.id); }} onDragLeave={() => setDropTag("")}
            onDrop={async (e) => {
              e.preventDefault(); setDropTag("");
              if (!b?.lib.tagSet) return;
              try {
                const d = JSON.parse(e.dataTransfer.getData(DRAG_MEDIA) || "{}");
                const ids: string[] = d.ids || (d.lib ? [d.lib.id] : []);
                if (!ids.length) return;
                setTags(await b.lib.tagSet(ids, t.id, true));
                setMsg(""); setBusy(`"${t.name}" 폴더에 ${ids.length}개 넣었어요`); setTimeout(() => setBusy(""), 1600);
                void load();
              } catch {}
            }}
            title="누르면 폴더 안 보기 · 사진·영상을 끌어다 놓으면 넣기 · 오른쪽 클릭 = 이름 바꾸기·삭제"
            style={{ ...row, ...(dropTag === t.id ? { borderColor: C.accent, background: "rgba(59,130,246,0.14)" } : {}) }}
            onMouseEnter={(e) => { if (dropTag !== t.id) e.currentTarget.style.background = C.cardHover; }} onMouseLeave={(e) => { if (dropTag !== t.id) e.currentTarget.style.background = "transparent"; }}>
            <span style={{ width: 12, fontSize: 10, color: C.dim }}>▸</span>{folderIcon}
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</span>
            {t.count >= 0 && <span style={{ fontSize: 11.5, color: C.dim }}>{t.count}</span>}
          </div>
        ))}
        <div style={{ borderBottom: `1px solid ${C.line}`, margin: "4px 0 0" }} />
      </div>
    );
  };
  /** 프로젝트 폴더 줄 — [이 프로젝트]에서만. 누르면 들어가고, 끌어다 놓으면 넣기, 오른쪽 클릭 = 이름 바꾸기·삭제 */
  const binRows = () => {
    if (!projOn) return null;
    const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 6px", borderRadius: 4, cursor: "pointer", fontSize: 13, color: C.text, border: "1px solid transparent" };
    const folderIcon = <svg width="14" height="14" viewBox="0 0 24 24" fill={C.dim} stroke="none"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>;
    const cur = bins.folders.find((f) => f.id === pf);
    const count = (fid: string) => (items || []).filter((it) => bins.of[it.id] === fid).length;
    const onDrop = (fid: string) => (e: React.DragEvent) => {
      e.preventDefault(); setDropTag("");
      try {
        const d = JSON.parse(e.dataTransfer.getData(DRAG_MEDIA) || "{}");
        const ids: string[] = d.ids || (d.lib ? [d.lib.id] : []);
        if (!ids.length) return;
        addProj(ids, fid);
        const nm = bins.folders.find((f) => f.id === fid)?.name;
        setBusy(nm ? `"${nm}" 폴더에 ${ids.length}개 넣었어요` : `폴더 밖으로 ${ids.length}개 뺐어요`); setTimeout(() => setBusy(""), 1600);
      } catch {}
    };
    if (cur) {
      return (
        <div style={{ padding: "6px 14px 0" }}>
          <div role="button" onClick={() => setPf("")} title="이 프로젝트 전체로 · 끌어다 놓으면 폴더 밖으로" onDragOver={(e) => { e.preventDefault(); setDropTag("up"); }} onDragLeave={() => setDropTag("")} onDrop={onDrop("")}
            style={{ ...row, color: C.sub, ...(dropTag === "up" ? { borderColor: C.accent, background: "rgba(59,130,246,0.14)" } : {}) }}>
            <span style={{ width: 12, fontSize: 11 }}>‹</span>{folderIcon}<b style={{ color: C.text }}>{cur.name}</b><span style={{ color: C.dim, fontSize: 11.5 }}>· 위로</span>
          </div>
        </div>
      );
    }
    if (!bins.folders.length && !(naming && naming.id === "")) return null;
    return (
      <div style={{ padding: "6px 14px 0" }}>
        {naming && naming.id === "" && (
          <div style={row}>
            <span style={{ width: 12 }} />{folderIcon}
            <input autoFocus value={naming.name} onChange={(e) => setNaming({ ...naming, name: e.target.value })} placeholder="폴더 이름 (예: 외관, 내부, 드론)"
              onBlur={() => { const nm = naming.name.trim(); setNaming(null); if (nm) newBin(nm); }}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setNaming(null); }}
              style={{ ...input, flex: 1, height: 24, fontSize: 13, padding: "0 6px" }} />
          </div>
        )}
        {bins.folders.map((f) => (
          <div key={f.id} role="button" onClick={() => setPf(f.id)}
            onContextMenu={(e) => { e.preventDefault(); setTagMenu({ id: f.id, x: e.clientX, y: e.clientY }); }}
            onDragOver={(e) => { e.preventDefault(); setDropTag(f.id); }} onDragLeave={() => setDropTag("")} onDrop={onDrop(f.id)}
            title="누르면 폴더 안 보기 · 사진·영상을 끌어다 놓으면 넣기 · 오른쪽 클릭 = 이름 바꾸기·삭제"
            style={{ ...row, ...(dropTag === f.id ? { borderColor: C.accent, background: "rgba(59,130,246,0.14)" } : {}) }}
            onMouseEnter={(e) => { if (dropTag !== f.id) e.currentTarget.style.background = C.cardHover; }} onMouseLeave={(e) => { if (dropTag !== f.id) e.currentTarget.style.background = "transparent"; }}>
            <span style={{ width: 12, fontSize: 10, color: C.dim }}>▸</span>{folderIcon}
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
            <span style={{ fontSize: 11.5, color: C.dim }}>{count(f.id)}</span>
          </div>
        ))}
        <div style={{ borderBottom: `1px solid ${C.line}`, margin: "4px 0 0" }} />
      </div>
    );
  };
  /** 빈 곳에서 끌어 네모로 여러 개 고르기 — 캡컷처럼 (2026-12-24 사장님 "드레그하면 선택되도록"). Ctrl 을 누르고 끌면 더하기 */
  const gridEl = useRef<HTMLDivElement | null>(null);
  const bandStart = (e: { button: number; target: EventTarget | null; currentTarget: EventTarget | null; clientX: number; clientY: number; ctrlKey: boolean; metaKey: boolean }) => {
    if (e.button !== 0 || tab !== "mine" || e.target !== e.currentTarget) return;
    const box = gridEl.current;
    if (!box) return;
    const x0 = e.clientX, y0 = e.clientY, add = e.ctrlKey || e.metaKey;
    const base = add ? (selMode ? chk : picked ? [picked.id] : []) : [];
    let moved = false;
    const mv = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      moved = true;
      const r = { l: Math.min(x0, ev.clientX), t: Math.min(y0, ev.clientY), r: Math.max(x0, ev.clientX), b: Math.max(y0, ev.clientY) };
      setBand(r);
      const hit: string[] = [];
      box.querySelectorAll<HTMLElement>("[data-libid]").forEach((el) => {
        const q = el.getBoundingClientRect();
        if (q.right >= r.l && q.left <= r.r && q.bottom >= r.t && q.top <= r.b) hit.push(el.dataset.libid!);
      });
      setSelMode(true); setPicked(null);
      setChk([...base, ...hit.filter((x) => !base.includes(x))]);
      if (hit.length) lastChk.current = hit[hit.length - 1];
    };
    const up = () => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up);
      setBand(null);
      if (!moved && !add) { setChk([]); setSelMode(false); setPicked(null); } // 빈 곳 한 번 누르기 = 고른 것 풀기
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  // 그림 아래·옆 빈 곳(칸 전체)에서도 끌어 고르기 — 캡컷처럼 (2026-12-24 사장님 "공간을 줘서 드레그 가능하게")
  const bandRef = useRef(bandStart);
  bandRef.current = bandStart;
  useEffect(() => {
    let sc: HTMLElement | null = gridEl.current?.parentElement || null;
    while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
    if (!sc) return;
    const el = sc;
    const down = (ev: PointerEvent) => { if (ev.target === el) bandRef.current({ button: ev.button, target: el, currentTarget: el, clientX: ev.clientX, clientY: ev.clientY, ctrlKey: ev.ctrlKey, metaKey: ev.metaKey }); };
    el.addEventListener("pointerdown", down);
    return () => el.removeEventListener("pointerdown", down);
  });
  const isSound = (it: LibItem | StockItem) => "ready" in it && it.kind === "audio";
  const grid = (list: (LibItem | StockItem)[], onClick: (x: LibItem | StockItem) => void) => (
    <div ref={gridEl} onPointerDown={bandStart} style={{ alignContent: "start", display: "grid", gridTemplateColumns: pro ? "repeat(auto-fill, minmax(112px, 1fr))" : "repeat(auto-fill, minmax(150px, 1fr))", gap: pro ? "12px 10px" : 10, padding: tab === "mine" ? (pro ? "8px 36px 140px 14px" : "12px 36px 140px 16px") : pro ? "8px 14px" : "12px 16px" }}>{/* 오른쪽·아래 빈 틈 — 꽉 차도 끌어 고를 자리 (2026-12-24 사장님 "틈 좀 만들어줘") */}
      {list.map((it) => {
        const on = picked && "ready" in it && picked.id === it.id;
        const dur = "duration" in it && it.duration ? it.duration : 0;
        return (
          <React.Fragment key={it.id}>
          <div style={pro ? { minWidth: 0 } : { display: "contents" }}>
          <button type="button" data-libid={"ready" in it ? it.id : undefined} onClick={(e) => {
            if ("ready" in it && multiClick(e, it.id, list.filter((x) => "ready" in x))) return;
            if (picking && "ready" in it) { lastChk.current = it.id; return setChk((v) => (v.includes(it.id) ? v.filter((x) => x !== it.id) : [...v, it.id])); }
            if ("ready" in it) setInlineId(it.id);
            // 누르면 가운데 플레이어에서 처음부터 재생 (캡컷처럼, 2026-12-24 사장님 "클릭하면 처음부터 플레이되도록")
            if (e.detail < 2) peekOpen(it);
            onClick(it);
          }} onDoubleClick={() => { if ("ready" in it && !isSound(it) && !pro) onTrim?.(it); }} onMouseEnter={(e) => setHover({ item: it, y: (e.currentTarget as HTMLElement).getBoundingClientRect().top })} onMouseLeave={() => setHover(null)}
            onMouseMove={(e) => {
              const pk = pro?.peek;
              if (!pk || pk.playing || it.kind !== "video" || pk.url !== it.url || !pk.dur) return;
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              pro?.onPeekSeek?.(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * pk.dur);
            }}
            onContextMenu={(e) => { if (!FOLDERS || !("ready" in it) || tab !== "mine") return; e.preventDefault(); setItemMenu({ ids: picking && chk.includes(it.id) ? chk : [it.id], x: e.clientX, y: e.clientY }); }}
            draggable title="눌러서 고르기 · 클립 목록이나 미리보기로 끌어다 놓기"
            onDragStart={(e) => {
              setHover(null);
              e.dataTransfer.setData(DRAG_MEDIA, JSON.stringify("ready" in it ? { lib: it, ...(picking && chk.includes(it.id) ? { ids: chk } : {}) } : { stock: it }));
              e.dataTransfer.effectAllowed = "copy";
              // 타임라인 편집 — 큰 그림 대신 타임라인에 길이만큼 자리 (2026-10-25)
              if (pro) { thumbDragImage(e, "ready" in it && picking && chk.includes(it.id) ? chk.length : 1); Object.assign(mediaDrag, { len: markLen(it.id, it.kind === "video" ? ("duration" in it && it.duration) || 3 : isSound(it) ? dur || 5 : 3), name: "name" in it ? it.name : "", thumb: it.thumb, audio: isSound(it) }); }
            }}
            onDragEnd={() => { mediaDrag.len = 0; }}
            style={{ position: "relative", width: pro ? "100%" : undefined, aspectRatio: pro ? "16 / 10" : "1 / 1", padding: 0, borderRadius: pro ? 6 : 10, overflow: "hidden", border: `2px solid ${(picking ? chk.includes(it.id) : on) ? (pro ? C.sel : C.accent) : pro ? "transparent" : "#2f2f34"}`, background: pro ? "#000" : it.kind === "image" ? "repeating-conic-gradient(#3a3a3f 0% 25%, #2a2a2e 0% 50%) 0 0 / 16px 16px" : "#2c2d31", cursor: "pointer", display: pro ? "block" : undefined }}>
            {picking && "ready" in it && (
              <span style={{ position: "absolute", left: 5, top: 5, zIndex: 1, width: 22, height: 22, borderRadius: 4, border: `2px solid ${chk.includes(it.id) ? C.accent : "#fff"}`, background: chk.includes(it.id) ? C.accent : "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                {chk.includes(it.id) && <Icon name="check" size={15} stroke={2.6} />}
              </span>
            )}
            {isSound(it) ? <AudioTile url={it.url} dur={dur} pos={pro?.peek && pro.peek.url === it.url && pro.peek.dur > 0 ? pro.peek.t / pro.peek.dur : -1} /> : it.thumb ? <img src={it.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: pro ? "cover" : "contain", display: "block" }} /> : <span style={{ color: C.dim, fontSize: 12 }}>준비 중</span>}
            {pro && it.kind === "video" && pro.peek && pro.peek.url === it.url && pro.peek.dur > 0 && (
              // 미리 보는 영상 — 재생하면 줄이 따라가고, 멈춰 있으면 마우스 자리로 (캡컷처럼, 2026-12-24 사장님 "정지하면 마우스가 있는 곳에서 멈추도록")
              <span style={{ position: "absolute", top: 0, bottom: 0, left: `${Math.min(100, (pro.peek.t / pro.peek.dur) * 100)}%`, width: 2, marginLeft: -1, background: "#fff", boxShadow: "0 0 3px rgba(0,0,0,.6)", pointerEvents: "none", zIndex: 1 }} />
            )}
            {pro && (() => { // 미리보기에서 찍은 쓸 부분 — 아래에 얇은 줄 (2026-12-25)
              const mk = markOf(it.id);
              return mk && dur ? <span title="고른 부분만 들어가요" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, background: "rgba(0,0,0,.6)", pointerEvents: "none", zIndex: 1 }}><span style={{ position: "absolute", top: 0, bottom: 0, left: `${(mk.s / dur) * 100}%`, width: `max(3px, ${Math.min(100, ((mk.e - mk.s) / dur) * 100)}%)`, background: C.sel }} /></span> : null;
            })()}
            {/* 마우스를 올리면 왼쪽 위 ✕ — 목록에서 빼기 */}
            {tab === "mine" && !picking && !onRange && "ready" in it && hover?.item.id === it.id && (
              <span role="button" title={projOn || projOnly ? "이 프로젝트에서 빼기 ([전체]·PC 파일은 그대로)" : "목록에서 빼기 (PC 파일은 그대로)"} draggable={false}
                onClick={(e) => { e.stopPropagation(); if (projOn || projOnly) dropProj([it.id]); else void drop([it.id]); }}
                style={{ position: "absolute", left: 4, top: 4, zIndex: 1, width: 26, height: 26, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.6)", color: "#fff", cursor: "pointer" }}>
                <Icon name="close" size={15} stroke={2.2} />
              </span>
            )}
            {(it.kind === "video" || isSound(it)) && (pro
              ? <span style={{ position: "absolute", right: 6, top: 4, fontSize: 11.5, fontWeight: 600, color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,.9)" }}>{dur ? fmtTime(dur, false) : ""}</span>
              : <span style={{ position: "absolute", left: 8, bottom: 8, fontSize: 12.5, fontWeight: 700, color: "#fff", background: "rgba(0,0,0,0.7)", padding: "2px 7px", borderRadius: 6 }}>{dur ? fmtTime(dur, false) : "영상"}</span>)}
            {pro && hover?.item.id === it.id && plusBtn(it)}
            {!pro && onRange && !picking && "ready" in it && (hover?.item.id === it.id || tileMenu?.it.id === it.id) && (
              <span style={{ position: "absolute", right: 6, top: 6, zIndex: 2, display: "flex", gap: 4 }}>
                {([["big", "크게 보기"], ["more", "더 보기"]] as const).map(([k, tt]) => (
                  <span key={k} role="button" title={tt} draggable={false}
                    onClick={(e) => {
                      e.stopPropagation();
                      const lib = list.filter((x): x is LibItem => "ready" in x);
                      if (k === "big") return setBigView({ list: lib, i: Math.max(0, lib.findIndex((x) => x.id === it.id)) });
                      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      setTileMenu(tileMenu?.it.id === it.id ? null : { it: it as LibItem, x: r.left, y: r.bottom + 6, sub: false });
                    }}
                    style={{ width: 28, height: 28, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(20,20,22,0.82)", color: "#fff", cursor: "pointer" }}>
                    {k === "big"
                      ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /></svg>
                      : <span style={{ fontSize: 16, lineHeight: 1, letterSpacing: 0.5 }}>⋯</span>}
                  </span>
                ))}
              </span>
            )}
            {"fav" in it && (!pro || it.fav || hover?.item.id === it.id) && (
              <span role="button" title={it.fav ? "즐겨찾기 빼기" : "즐겨찾기"} draggable={false}
                onClick={async (e) => {
                  e.stopPropagation();
                  const fav = !it.fav;
                  await b?.lib.fav(it.id, fav);
                  if (picked && picked.id === it.id) setPicked({ ...picked, fav });
                  load();
                }}
                style={{ position: "absolute", ...(pro ? { left: 4, bottom: 4, width: 22, height: 22 } : onRange ? { right: 6, bottom: 6, width: 26, height: 26 } : { right: 4, top: 4, width: 26, height: 26 }), borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.45)", color: it.fav ? "#FACC15" : "#fff", cursor: "pointer" }}>
                <svg width={16} height={16} viewBox="0 0 24 24" fill={it.fav ? "#FACC15" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z" /></svg>
              </span>
            )}
          </button>
          {pro && <div title={"name" in it ? it.name : ""} style={{ fontSize: 11.5, color: C.sub, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{"name" in it ? it.name : ""}</div>}
          </div>
          {/* 고른 자료가 있는 줄 바로 아래에 단추 (두 칸 줄이라 줄 끝에서) */}
          {inlinePick && (() => {
            const pi = list.findIndex((x) => x.id === inlinePick.id);
            const i = list.indexOf(it);
            return pi >= 0 && (i === Math.min(list.length - 1, pi - (pi % 2) + 1)) ? (
              <div ref={(el) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" })}
                style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 6, padding: 8, borderRadius: 6, border: `1px solid ${C.accent}`, background: C.panel2 }}>
                {pickActions}
              </div>
            ) : null;
          })()}
          </React.Fragment>
        );
      })}
    </div>
  );

  const pickActions = picked && (
    <>
      <div style={{ display: "flex", gap: 6 }}>
          {overlay ? (
            <Btn primary small onClick={() => act("overlay")} disabled={picked.kind !== "image" && picked.kind !== "video"}><Icon name="image" size={16} />{picked.kind === "image" || picked.kind === "video" ? "화면 위에 올리기" : "사진·영상만 올릴 수 있어요"}</Btn>
          ) : (
            <>
              {canReplace && <Btn primary small onClick={() => act("replace")} title="고른 클립의 화면을 이 자료로 바꿔요" style={{ flex: 1, justifyContent: "center" }}><Icon name="image" size={16} />화면 바꾸기</Btn>}
              <Btn small onClick={() => act("insert")} title={canReplace ? "고른 클립 뒤에 새 클립으로 넣어요" : "맨 끝에 새 클립으로 넣어요"} style={{ flex: 1, justifyContent: "center" }}><Icon name="plus" size={16} />{canReplace ? "뒤에 넣기" : "끝에 넣기"}</Btn>
              {/* 화면 위에 삽입 (2026-10-21 사장님) — 사진·영상 올리기와 같다 (고른 클립, 없으면 지금 클립) */}
              {(picked.kind === "image" || picked.kind === "video") && <Btn small onClick={() => act("overlay")} title="고른 클립 화면 위에 겹쳐 올려요 (사진·영상 올리기)" style={{ flex: 1, justifyContent: "center" }}><Icon name="layers" size={16} />삽입하기</Btn>}
            </>
          )}
      </div>
    </>
  );
  // 목록에서 고른 자료면 단추를 그 아래에, 무료 자료·AI 그림처럼 목록 밖이면 맨 아래에
  const inlinePick = picked && inlineId === picked.id && !pro ? picked : null;
  const footer = pro ? (
    <span style={{ fontSize: 14, color: C.sub }}>＋ 를 누르면 재생 막대 자리에, 끌어서 놓으면 그 트랙·시각에 들어가요.</span>
  ) : (
    <>
      {picked && !inlinePick ? (
        pickActions
      ) : picked ? (
        <span style={{ fontSize: 14, color: C.sub }}>고른 자료 바로 아래 단추를 눌러 주세요.{onTrim ? " 두 번 누르면 쓸 부분만 골라 넣어요." : ""}</span>
      ) : (
        <span style={{ fontSize: 14, color: C.sub }}>사진이나 영상을 눌러 고르세요.{onTrim ? " 두 번 누르면 쓸 부분만 골라 넣어요." : ""}</span>
      )}
    </>
  );

  const hovered = hover && !pro && (
    <div style={{ position: "fixed", right: 400, top: Math.max(80, Math.min(hover.y - 60, (typeof window !== "undefined" ? window.innerHeight : 900) - 320)), width: 460, background: "#000", border: `1px solid ${C.line2}`, borderRadius: 6, overflow: "hidden", zIndex: 50, pointerEvents: "none" }}>
      {hover.item.kind === "video" && "url" in hover.item && (hover.item as LibItem).ready !== undefined ? (
        <video src={(hover.item as LibItem).url} autoPlay muted loop playsInline style={{ width: "100%", display: "block", maxHeight: 300, objectFit: "contain" }} />
      ) : (
        <img src={hover.item.thumb} alt="" style={{ width: "100%", display: "block", maxHeight: 300, objectFit: "contain" }} />
      )}
    </div>
  );

  return (
    <Side title={only === "proj" ? "프로젝트" : "사진 · 영상 고르기"} onClose={onClose} footer={footer}>
      {hovered}
      {band && <div style={{ position: "fixed", left: band.l, top: band.t, width: band.r - band.l, height: band.b - band.t, border: "1px solid #14b8c9", background: "rgba(20,184,201,0.12)", zIndex: 9999, pointerEvents: "none" }} />}
      {only !== "proj" && !tabCtl && <div style={{ display: "flex", borderBottom: `1px solid ${C.line}` }}>
        {/* [AI 사진] 탭은 뺐다 (2026-10-21 사장님: AI 편집 화면 편집판과 겹친다) — 만든 AI 그림은 내 자료 › AI 그림 */}
        {/* 즐겨찾기는 아래 [전체 | 즐겨찾기] 줄로 옮김 (브루처럼, 2026-12-24 사장님) */}
        {[["mine", "내 자료"], ["free", "오픈자료"]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setTab(k); setMsg(""); }} style={tabBtn(tab === k || (k === "mine" && tab === "fav"))}>{l}</button>
        ))}
      </div>}
      {busy && <div style={{ padding: "10px 14px", fontSize: 14, color: C.sub }}>{busy}</div>}
      {/* 폴더 메뉴 (오른쪽 클릭) — 이름 바꾸기 · 삭제 (파일은 그대로) */}
      {tagMenu && (
        <div onMouseLeave={() => setTagMenu(null)} style={{ position: "fixed", left: tagMenu.x, top: tagMenu.y, zIndex: 4000, minWidth: 170, padding: "4px 0", background: C.card, border: `1px solid ${C.line2}`, borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }}>
          {naming && naming.id === tagMenu.id ? (
            <input autoFocus value={naming.name} onChange={(e) => setNaming({ ...naming, name: e.target.value })}
              onBlur={async () => { const nm = naming.name.trim(); const id = naming.id; setNaming(null); setTagMenu(null); if (!nm) return; if (binMode) renameBin(id, nm); else if (b?.lib.tagRename) setTags(await b.lib.tagRename(id, nm)); }}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setNaming(null); setTagMenu(null); } }}
              style={{ ...input, margin: 6, width: 158, height: 30, fontSize: 13 }} />
          ) : (
            <>
              <button type="button" onClick={() => setNaming({ id: tagMenu.id, name: (binMode ? bins.folders : tags).find((t) => t.id === tagMenu.id)?.name || "" })} style={{ display: "block", width: "100%", padding: "7px 14px", border: 0, background: "transparent", color: C.text, fontSize: 13.5, fontFamily: FONT, textAlign: "left", cursor: "pointer" }}>이름 바꾸기</button>
              <button type="button" onClick={async () => {
                if (binMode) {
                  const f = bins.folders.find((x) => x.id === tagMenu.id);
                  setTagMenu(null);
                  if (f && window.confirm(`"${f.name}" 폴더를 지울까요?\n안의 사진·영상은 이 프로젝트에 그대로 남아요 (PC 파일도 그대로).`)) removeBin(f.id);
                  return;
                }
                const t = tags.find((x) => x.id === tagMenu.id);
                setTagMenu(null);
                if (!t || !b?.lib.tagRemove || !window.confirm(`"${t.name}" 폴더를 지울까요?\n폴더 안의 사진·영상 파일은 지워지지 않아요.`)) return;
                setTags(await b.lib.tagRemove(t.id));
                if (tag === t.id) setTag("");
              }} style={{ display: "block", width: "100%", padding: "7px 14px", border: 0, background: "transparent", color: C.danger, fontSize: 13.5, fontFamily: FONT, textAlign: "left", cursor: "pointer" }}>폴더 삭제 (파일은 그대로)</button>
            </>
          )}
        </div>
      )}
      {/* 그림 위 [⋯] — 삽입 범위 › · 삭제 (브루처럼) */}
      {tileMenu && onRange && (() => {
        const W = 170, left = Math.min(tileMenu.x, window.innerWidth - W * 2 - 16), top = Math.min(tileMenu.y, window.innerHeight - 140);
        const itemSt = (off?: boolean, red?: boolean): React.CSSProperties => ({ width: "100%", height: 36, padding: "0 12px", border: 0, borderRadius: 6, background: "transparent", color: off ? C.dim : red ? "#f26d6d" : C.text, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: off ? "default" : "pointer", display: "flex", alignItems: "center", gap: 8, textAlign: "left", whiteSpace: "nowrap" });
        const hov = (e: React.MouseEvent, on: boolean) => { (e.currentTarget as HTMLElement).style.background = on ? "#36363c" : "transparent"; };
        const go = (sc: "sel" | "cur" | "scene" | "all" | "new") => { const it = tileMenu.it; setTileMenu(null); onRange.run(it, sc); };
        const box: React.CSSProperties = { position: "fixed", zIndex: 80, width: W, padding: 5, borderRadius: 10, background: "#2b2b30", border: "1px solid #3a3a40", boxShadow: "0 12px 30px rgba(0,0,0,.55)" };
        return (
          <>
            <div onPointerDown={() => setTileMenu(null)} style={{ position: "fixed", inset: 0, zIndex: 79 }} />
            <div style={{ ...box, left, top }}>
              <button type="button" style={{ ...itemSt(), background: tileMenu.sub ? "#36363c" : "transparent" }} onMouseEnter={() => setTileMenu({ ...tileMenu, sub: true })}>
                <Icon name="plus" size={15} stroke={2.2} /><span style={{ flex: 1 }}>삽입 범위</span><Icon name="chevron" size={13} />
              </button>
              {tab === "mine" && !projOn && (
                <button type="button" style={itemSt(false, true)} onMouseEnter={(e) => { hov(e, true); setTileMenu({ ...tileMenu, sub: false }); }} onMouseLeave={(e) => hov(e, false)}
                  onClick={() => { const id = tileMenu.it.id; setTileMenu(null); void drop([id]); }}>
                  <Icon name="trash" size={15} />삭제
                </button>
              )}
              {tileMenu.sub && (
                <div style={{ ...box, position: "absolute", left: W - 2, top: 0 }}>
                  {([["sel", "선택된 클립", !onRange.hasSel], ["cur", "현재 클립", false], ["scene", "현재 씬", !onRange.hasScene], ["all", "전체 클립", false], ["new", "새로운 클립", false]] as const).map(([k, l, off]) => (
                    <button key={k} type="button" disabled={off} style={itemSt(off)} onMouseEnter={(e) => !off && hov(e, true)} onMouseLeave={(e) => hov(e, false)} onClick={() => go(k)}>{l}</button>
                  ))}
                </div>
              )}
            </div>
          </>
        );
      })()}
      {/* [⤢] 크게 보기 — ‹ › 로 넘겨 보기 */}
      {bigView && (() => {
        const it = bigView.list[bigView.i];
        if (!it) return null;
        const step = (d: number) => setBigView({ ...bigView, i: (bigView.i + d + bigView.list.length) % bigView.list.length });
        const arrow = (d: number) => (
          <button type="button" onClick={(e) => { e.stopPropagation(); step(d); }} title={d < 0 ? "이전" : "다음"}
            style={{ width: 44, height: 44, borderRadius: 22, border: 0, background: "rgba(255,255,255,.12)", color: "#fff", fontSize: 24, cursor: "pointer", flexShrink: 0 }}>{d < 0 ? "‹" : "›"}</button>
        );
        return (
          <div onClick={() => setBigView(null)} onKeyDown={(e) => { if (e.key === "Escape") setBigView(null); if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); }} tabIndex={-1} ref={(el) => el?.focus()}
            style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(0,0,0,.78)", display: "flex", alignItems: "center", justifyContent: "center", gap: 18, outline: "none" }}>
            {bigView.list.length > 1 && arrow(-1)}
            <div onClick={(e) => e.stopPropagation()} style={{ width: "min(70vw, 1100px)", borderRadius: 12, overflow: "hidden", background: "#17171a", border: "1px solid #2a2a2f" }}>
              <div style={{ display: "flex", alignItems: "center", padding: "12px 16px", fontSize: 14, fontWeight: 700, color: C.text, fontFamily: FONT }}>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.name}</span>
                <span style={{ color: C.sub, fontWeight: 600, marginRight: 12 }}>{bigView.i + 1} / {bigView.list.length}</span>
                <button type="button" onClick={() => setBigView(null)} title="닫기" style={{ border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex" }}><Icon name="close" size={20} /></button>
              </div>
              <div style={{ background: "#000", display: "flex", alignItems: "center", justifyContent: "center", height: "min(62vh, 620px)" }}>
                {it.kind === "video"
                  ? <video key={it.id} src={it.url} controls autoPlay style={{ maxWidth: "100%", maxHeight: "100%" }} />
                  : <img key={it.id} src={it.url || it.thumb} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />}
              </div>
            </div>
            {bigView.list.length > 1 && arrow(1)}
          </div>
        );
      })()}
      {/* 자료 메뉴 (오른쪽 클릭) — 폴더에 넣기 · 빼기 */}
      {itemMenu && (
        <div onMouseLeave={() => setItemMenu(null)} style={{ position: "fixed", left: Math.min(itemMenu.x, window.innerWidth - 220), top: Math.min(itemMenu.y, window.innerHeight - 300), zIndex: 4000, minWidth: 200, maxHeight: 300, overflowY: "auto", padding: "4px 0", background: C.card, border: `1px solid ${C.line2}`, borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }}>
          <div style={{ padding: "6px 14px", fontSize: 12, color: C.dim }}>{itemMenu.ids.length}개 · {binMode ? (scope === "proj" ? "폴더로 옮기기" : "이 프로젝트에 넣기") : "폴더에 넣기"}</div>
          {binMode ? (
            <>
              {[{ id: "", name: scope === "proj" ? "폴더 밖으로" : "폴더 없이" }, ...bins.folders].map((f) => {
                const all = itemMenu.ids.every((id) => id in bins.of && bins.of[id] === f.id);
                return (
                  <button key={f.id || "none"} type="button" onClick={() => { addProj(itemMenu.ids, f.id); setItemMenu(null); }}
                    style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "7px 14px", border: 0, background: "transparent", color: C.text, fontSize: 13.5, fontFamily: FONT, textAlign: "left", cursor: "pointer" }}>
                    <span style={{ width: 14, color: C.accent }}>{all ? "✓" : ""}</span>{f.id ? <Icon name="folder" size={13} /> : null}{f.name}
                  </button>
                );
              })}
              {!bins.folders.length && <div style={{ padding: "6px 14px", fontSize: 12.5, color: C.sub }}>폴더는 [이 프로젝트]에서 위 폴더 단추로 만들어요</div>}
            </>
          ) : <>
          {!tags.length && <div style={{ padding: "6px 14px", fontSize: 13, color: C.sub }}>폴더가 없어요 — 위 [+ 새 폴더]로 만들어요</div>}
          {tags.map((t) => {
            const all = itemMenu.ids.every((id) => items?.find((x) => x.id === id)?.tags?.includes(t.id));
            return (
              <button key={t.id} type="button" onClick={async () => { if (!b?.lib.tagSet) return; setTags(await b.lib.tagSet(itemMenu.ids, t.id, !all)); setItemMenu(null); void load(); }}
                style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "7px 14px", border: 0, background: "transparent", color: C.text, fontSize: 13.5, fontFamily: FONT, textAlign: "left", cursor: "pointer" }}>
                <span style={{ width: 14, color: C.accent }}>{all ? "✓" : ""}</span><Icon name="folder" size={13} />{t.name}
              </button>
            );
          })}
          </>}
        </div>
      )}
      {msg && <div style={{ padding: "10px 14px", fontSize: 14, color: C.danger, lineHeight: 1.5 }}>{msg}</div>}

      {(tab === "mine" || tab === "fav") && (
        <>
          <div style={{ padding: "12px 14px 0" }}>
            {onBins && !only && tab === "mine" && (
              <div style={{ display: "flex", marginBottom: 10, border: `1px solid ${C.line2}`, borderRadius: 8, overflow: "hidden" }}>
                {([["proj", "이 프로젝트"], ["all", "전체"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => { setScope(k); setPf(""); setVacOn(false); setChk([]); setMsg(""); }} title={k === "proj" ? "이 영상에 넣은 사진·영상만 (폴더로 나눠 볼 수 있어요)" : "지금까지 불러온 모든 사진·영상"}
                    style={{ flex: 1, height: 34, border: 0, background: scope === k && !vacOn ? C.accentDim : "transparent", color: scope === k && !vacOn ? C.text : C.sub, fontSize: 13.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>
                    {l}{k === "proj" && items ? ` ${items.filter(inProj).length}` : ""}
                  </button>
                ))}
              </div>
            )}
            {pro ? (
              // 캡컷처럼 — [＋ 가져오기 ▾] · 찾기 · 보기 · 정렬 ▾ · 거르기 ▾ 한 줄 (2026-12-24 사장님 "이것과 같이 같은 스타일로")
              <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                {/* 캡컷처럼 — 누르면 바로 PC 파일 고르기 (Ctrl+I), 폴더째는 옆 ▾ (2026-12-24 사장님 "가져오기 Ctrl I 하면 되어야") */}
                <span style={{ display: "flex", alignItems: "center", height: 30, marginLeft: -6, borderRadius: 15, background: "#2f2f34", flexShrink: 0 }}>
                  <button type="button" onClick={() => void fromPc()} title="PC에서 사진·영상·소리 가져오기 (Ctrl+I)"
                    style={{ height: 30, padding: onBins && b?.lib.pickDir ? "0 6px 0 6px" : "0 12px 0 6px", border: 0, background: "transparent", color: C.text, fontSize: 12.5, fontWeight: 600, fontFamily: FONT, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", cursor: "pointer" }}>
                    <span style={{ width: 18, height: 18, borderRadius: 9, background: C.sel, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="plus" size={12} stroke={2.6} /></span>가져오기
                  </button>
                  {onBins && b?.lib.pickDir && (
                    <Drop align="left" title="다른 방법으로 가져오기" trigger={<span style={{ height: 30, padding: "0 9px 0 3px", display: "flex", alignItems: "center", color: C.sub }}><Icon name="down" size={11} /></span>}
                      items={[{ label: "파일 고르기 (Ctrl+I)", onClick: () => void fromPc() }, { label: "폴더째", onClick: () => void fromDir() }]} />
                  )}
                </span>
                {!(vacOn && tab === "mine") && (
                  <span style={{ flex: 1, minWidth: 60, height: 30, display: "flex", alignItems: "center", gap: 6, padding: "0 10px", borderRadius: 6, background: "#1f1f23", border: "1px solid #34343a" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.dim} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                    <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} placeholder="미디어 검색" style={{ flex: 1, minWidth: 0, height: 28, border: 0, outline: "none", background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT }} />
                  </span>
                )}
                {vacOn && tab === "mine" && <span style={{ flex: 1 }} />}
                <span style={{ width: 1, height: 16, background: C.line, margin: "0 2px" }} />
                <button type="button" title={view === "grid" ? "리스트로 보기" : "사진으로 보기"} onClick={() => setView(view === "grid" ? "list" : "grid")}
                  style={{ width: 30, height: 30, border: 0, borderRadius: 6, background: "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, flexShrink: 0 }}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">{view === "grid" ? <><rect x="3.5" y="4" width="7" height="6" rx="1.5" /><rect x="13.5" y="4" width="7" height="6" rx="1.5" /><rect x="3.5" y="14" width="7" height="6" rx="1.5" /><rect x="13.5" y="14" width="7" height="6" rx="1.5" /></> : <><rect x="3.5" y="5" width="17" height="5" rx="1.5" /><rect x="3.5" y="14" width="17" height="5" rx="1.5" /></>}</svg>
                </button>
                <Drop title="정렬" trigger={<><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M4 6h9M4 12h6M4 18h4M17 5v14M14 16l3 3 3-3" /></svg><Icon name="down" size={10} /></>}
                  items={[{ label: "가져온 시간", on: sortBy === "date", onClick: () => setSortBy("date") }, { label: "이름", on: sortBy === "name", onClick: () => setSortBy("name") }, { label: "기간", on: sortBy === "dur", onClick: () => setSortBy("dur") }]} />
                <Drop title="거르기" trigger={<><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M3 5h18M7 12h10M10 19h4" /></svg><Icon name="down" size={10} /></>}
                  items={[
                    { label: "모두", on: kind === "all" && !vacOn && !rec && !cap && !aiOnly, onClick: () => { setKind("all"); setVacOn(false); setRec(false); setCap(false); setAiOnly(false); } },
                    { label: "동영상", on: kind === "video" && !vacOn, onClick: () => { setKind("video"); setVacOn(false); } },
                    { label: "이미지", on: kind === "image" && !vacOn, onClick: () => { setKind("image"); setVacOn(false); } },
                    { label: "오디오", on: kind === "audio" && !vacOn, onClick: () => { setKind("audio"); setVacOn(false); setRec(false); setCap(false); setAiOnly(false); } },
                    ...(tab === "mine" ? ["|" as const,
                      ...(only !== "proj" ? [{ label: "공실 사진", on: vacOn, onClick: () => { setVacOn(!vacOn); setRec(false); setCap(false); setAiOnly(false); } }] : []),
                      { label: "녹화", on: rec && !vacOn, onClick: () => { setRec(!rec); setCap(false); setAiOnly(false); setVacOn(false); } },
                      { label: "캡쳐", on: cap && !vacOn, onClick: () => { setCap(!cap); setRec(false); setAiOnly(false); setVacOn(false); } },
                      { label: "AI 그림", on: aiOnly && !vacOn, onClick: () => { setAiOnly(!aiOnly); setRec(false); setCap(false); setVacOn(false); } }] : []),
                    "|",
                    { label: selMode ? "여러 개 고르기 끝" : "여러 개 고르기", on: selMode, onClick: () => { setSelMode(!selMode); setChk([]); setPicked(null); } },
                    ...((binMode ? projOn : FOLDERS && tab === "mine" && b?.lib.tagAdd) ? [{ label: "새 폴더", onClick: () => { setTag(""); setPf(""); setNaming({ id: "", name: "" }); } }] : []),
                  ]} />
              </div>
            ) : (
            <div style={{ display: "flex", gap: 6 }}>
              <Btn primary onClick={fromPc} style={{ flex: 1 }}><Icon name="plus" size={18} />PC에서 불러오기</Btn>
              {onBins && only !== "all" && tab === "mine" && b?.lib.pickDir && <Btn onClick={() => void fromDir()} title="PC 폴더를 통째로 — 그 이름으로 이 프로젝트에 폴더가 생겨요 (PC 파일은 그대로)"><Icon name="folder" size={16} />폴더째</Btn>}
            </div>
            )}
            {pro && <div style={{ fontSize: 12.5, color: C.sub, margin: "12px 0 0" }}>{vacOn ? "공실 사진" : rec ? "녹화" : cap ? "캡쳐" : aiOnly ? "AI 그림" : kind === "video" ? "동영상" : kind === "image" ? "이미지" : kind === "audio" ? "오디오" : "모두"}</div>}
            {/* 공실 사진·녹화·캡쳐·AI 그림 탭은 뺌 (2026-12-24 사장님 "이거 다 빼") */}
            {!pro && <div style={{ display: "flex", marginTop: 10, alignItems: "center", borderBottom: `1px solid ${C.line}` }}>
              {(["all", "image", "video"] as const).map((k) => <button key={k} type="button" onClick={() => { setKind(k); setVacOn(false); }} style={lineTab(kind === k && !vacOn)}>{k === "all" ? "전체" : k === "image" ? "사진" : "영상"}</button>)}
              <span style={{ flex: 1 }} />
              {/* [선택] 단추는 뺌 (2026-12-24 사장님) — 여러 개는 Ctrl·Shift+클릭 */}
              {(binMode ? projOn : FOLDERS && tab === "mine" && b?.lib.tagAdd) && (
                <button type="button" title={binMode ? "이 프로젝트에 새 폴더" : "새 폴더"} onClick={() => { setTag(""); setPf(""); setNaming({ id: "", name: "" }); }}
                  style={{ width: 30, height: 28, border: `1px solid ${C.line2}`, borderRadius: 6, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><path d="M12 11v5M9.5 13.5h5" /></svg>
                </button>
              )}
            </div>}
            {/* [전체 | 즐겨찾기] — 브루처럼 회색 알약 (2026-12-24 사장님) */}
            {!pro && !tabCtl && !projOn && (tab === "mine" || tab === "fav") && (
              <div style={{ display: "flex", gap: 6, marginTop: 12, alignItems: "center" }}>
                {([["mine", "전체"], ["fav", "즐겨찾기"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => { setTab(k); setMsg(""); setVacOn(false); }}
                    style={{ height: 34, padding: "0 13px", borderRadius: 8, border: 0, background: tab === k ? "#38383e" : "transparent", color: tab === k ? C.text : C.sub, fontSize: 14, fontWeight: tab === k ? 800 : 600, fontFamily: FONT, cursor: "pointer" }}>{l}</button>
                ))}
                <span style={{ flex: 1 }} />
                {/* [⋯] — [전체 | 즐겨찾기] 줄 오른쪽 끝으로 옮김 (브루처럼) — 브루처럼 전체 삭제 (2026-12-24 사장님). 목록에서만 빼고 PC 파일은 그대로, 영상에 쓰는 것은 남김 */}
              {tab === "mine" && !vacOn && !projOn && !projOnly && shown && shown.length > 0 && (() => {
                const all = kind === "all" && !rec && !cap && !aiOnly && !q;
                const label = all ? "내 이미지·비디오 전체 삭제" : `보이는 ${shown.length}개 모두 삭제`;
                return <Drop title="더 보기" trigger={<span style={{ fontSize: 18, lineHeight: 1, letterSpacing: 1, color: C.sub }}>⋯</span>}
                  items={[{ label, danger: true, onClick: () => { if (window.confirm(`${label}할까요?\n\n목록에서만 빠지고 PC 파일은 그대로 있어요. 영상에 쓰고 있는 것은 남겨 둬요.`)) void drop(shown.map((x) => x.id)); } }]} />;
              })()}
              </div>
            )}
            {selMode && shown && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10, padding: "8px 10px", borderRadius: 6, background: C.card, border: `1px solid ${C.line2}`, flexWrap: "wrap" }}>
                <button type="button" onClick={() => setChk(chk.length === shown.length ? [] : shown.map((x) => x.id))} style={chip(shown.length > 0 && chk.length === shown.length)}>
                  {shown.length > 0 && chk.length === shown.length ? "모두 풀기" : "모두 선택"}
                </button>
                <span style={{ flex: 1, fontSize: 13.5, color: C.sub }}>{chk.length}개 고름</span>
                {binMode && (
                  <select value="" disabled={!chk.length} onChange={(e) => { const v = e.target.value; if (!v) return; addProj(chk, v === "-" ? "" : v); setChk([]); }}
                    style={{ ...input, width: "auto", height: 30, fontSize: 13 }} title="고른 것을 이 프로젝트 폴더에 넣기">
                    <option value="">{scope === "proj" ? "폴더로 옮기기…" : "이 프로젝트에 넣기…"}</option>
                    <option value="-">{scope === "proj" ? "폴더 밖으로" : "폴더 없이"}</option>
                    {bins.folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                )}
                {!binMode && FOLDERS && b?.lib.tagSet && tags.length > 0 && (
                  <select value="" disabled={!chk.length} onChange={async (e) => { const t = e.target.value; if (!t || !b?.lib.tagSet) return; setTags(await b.lib.tagSet(chk, t, true)); void load(); }}
                    style={{ ...input, width: "auto", height: 30, fontSize: 13 }} title="고른 것을 폴더에 넣기">
                    <option value="">폴더에 넣기…</option>
                    {tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                )}
                {!binMode && FOLDERS && tag && b?.lib.tagSet && <Btn small disabled={!chk.length} onClick={async () => { setTags(await b.lib.tagSet!(chk, tag, false)); setChk([]); void load(); }} title="이 폴더에서만 빼요 (파일은 그대로)">폴더에서 빼기</Btn>}
                {projOn ? (
                  <Btn small danger disabled={!chk.length} title="이 프로젝트에서만 빼요. [전체] 목록과 PC 파일은 그대로예요" onClick={() => dropProj(chk)}>
                    <Icon name="trash" size={15} />프로젝트에서 빼기
                  </Btn>
                ) : (
                  <Btn small danger disabled={!chk.length} title="창의 목록에서만 빼요. PC 파일은 지우지 않아요 (다시 불러오면 다시 보여요)"
                    onClick={() => void drop(chk)}>
                    <Icon name="trash" size={15} />목록에서 빼기
                  </Btn>
                )}
              </div>
            )}
            {vacOn && tab === "mine" ? (
              <select value={vac} onChange={(e) => setVac(e.target.value)} style={{ ...input, fontSize: 14, marginTop: 10 }}>
                <option value="">{vacs === null ? "내 공실 불러오는 중…" : `공실을 고르세요 (${vacs.length}개)`}</option>
                {(vacs || []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            ) : pro ? null : (
              <>
                {/* [파일 이름으로 찾기] 칸은 뺌 (2026-12-24 사장님) */}
                {/* 안내 글도 뺌 (2026-12-24 사장님 "멘트 빼줘") */}
              </>
            )}
          </div>
          <div ref={listTop} />
          {folderRows()}
          {vacOn && tab === "mine" && !vac ? null : shown === null ? <div style={{ padding: 20, color: C.sub, fontSize: 14 }}>불러오는 중…</div> : shown.length ? (view === "list" && pro ? listView(shown) : grid(pro ? [...shown].sort((a2, c2) => sortBy === "name" ? a2.name.localeCompare(c2.name, "ko") : sortBy === "dur" ? (c2.duration || 0) - (a2.duration || 0) : 0) : shown, (x) => setPicked(x as LibItem))) : <div style={{ padding: 20, color: C.sub, fontSize: 14, lineHeight: 1.6 }}>{tab === "fav" ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "70px 10px 20px" }}>
              <span style={{ width: 48, height: 48, borderRadius: 10, background: "#2c2c31", color: C.text, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="star" size={24} stroke={1.7} /></span>
              <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginTop: 16 }}>즐겨찾기가 비어 있어요</div>
              <div style={{ fontSize: 14, color: C.sub, marginTop: 10, lineHeight: 1.6 }}>자주 쓰는 사진·영상을<br />즐겨찾기해 보세요.</div>
              <button type="button" onClick={() => setTab("mine")} style={{ marginTop: 18, height: 38, padding: "0 14px", borderRadius: 8, border: "1px solid #3a3a40", background: "transparent", color: C.text, fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>전체 보기</button>
            </div>
          ) : projOn && pf ? "이 폴더는 비어 있어요. 사진·영상을 폴더 이름 위로 끌어다 놓거나, 오른쪽 클릭해서 넣어 주세요." : projOn ? <>이 프로젝트에 아직 사진·영상이 없어요.<br />[PC에서 불러오기]·[폴더째]로 불러오거나, {only ? "[사진·영상]" : "[전체]"}에서 오른쪽 클릭해서 넣어 주세요.</> : "아직 자료가 없어요. [PC에서 불러오기]를 눌러 주세요."}</div>}
        </>
      )}

      {tab === "free" && (
        <div>
          {/* 교체할 이미지 — 고른 클립 화면. 켜져 있으면 누르면 바로 교체 */}
          {target && canReplace && !overlay && replaceOn && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "rgba(14,116,144,0.25)", borderBottom: `1px solid ${C.line}` }}>
              <span style={{ fontSize: 14.5, fontWeight: 800 }}>교체할 이미지</span>
              <span style={{ width: 40, height: 28, borderRadius: 3, overflow: "hidden", background: "#000", border: `1px solid ${C.line2}` }}>{target.thumb && <img src={target.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}</span>
              <span style={{ flex: 1 }} />
              <button type="button" onClick={() => setReplaceOn(false)} style={{ border: 0, background: "transparent", color: "#22d3ee", fontSize: 14, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>해제</button>
            </div>
          )}
          {target && canReplace && !overlay && !replaceOn && (
            <div style={{ padding: "8px 14px 0" }}><button type="button" onClick={() => setReplaceOn(true)} style={{ border: 0, background: "transparent", color: C.sub, fontSize: 13, fontFamily: FONT, cursor: "pointer", padding: 0 }}>↺ 고른 클립 화면을 바로 교체하기</button></div>
          )}
          <div style={{ padding: "12px 14px 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, height: 40, padding: "0 10px", borderRadius: 8, border: "1px solid #22d3ee", background: C.bg }}>
              <Icon name="search" size={17} />
              <input value={stockQ} onChange={(e) => setStockQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && stockType !== "drone" && searchStock()} placeholder={stockType === "drone" ? "동네·역·건물 이름 (예: 논현동, 역삼역)" : stockType === "gphoto" ? "동네·특징 (예: 논현동, 루프탑, 한강뷰)" : "예: 서울 아파트, 거실"}
                style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: C.text, fontSize: 15, fontFamily: FONT }} />
              {stockQ && <button type="button" onClick={() => { setStockQ(""); if (stockType !== "drone") void searchStock("", stockType); }} title="지우기" style={{ width: 22, height: 22, borderRadius: 11, border: 0, background: C.sub, color: C.bg, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Icon name="close" size={13} stroke={2.6} /></button>}
            </div>
            {/* 검색어 단추(클립 글에서 뽑은 낱말)는 뺐다 — 복잡하다 (2026-10-29 사장님) */}
          </div>
          {!stockCtl && <div style={{ display: "flex", borderBottom: `1px solid ${C.line}`, marginTop: 8 }}>
            {(["photo", "video"] as const).map((k) => <button key={k} type="button" onClick={() => { setStockType(k); void searchStock(undefined, k); }} style={tabBtn(stockType === k)}>{k === "photo" ? "이미지" : "비디오"}</button>)}
            <button type="button" onClick={() => void openDrones()} title="공실뉴스가 직접 찍은 드론 영상" style={{ ...tabBtn(stockType === "drone"), whiteSpace: "nowrap" }}>공실뉴스 드론</button>
            <button type="button" onClick={openGphotos} title="공실뉴스가 직접 찍은 사진" style={{ ...tabBtn(stockType === "gphoto"), whiteSpace: "nowrap" }}>공실뉴스 사진</button>
          </div>}
          {stockCtl && <div style={{ height: 10 }} />}
          {stockType === "gphoto" ? (
            <>
              <div style={{ padding: "10px 14px 0", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                {["", "드론", "거리", "매물"].map((g) => <button key={g || "all"} type="button" onClick={() => void loadGphotos({ g, c: "", s: "" })} style={{ ...chip(gpF.g === g), height: 30, borderRadius: 15, flexShrink: 0, fontSize: 13 }}>{g || "전체"}</button>)}
                {gpF.g && gpInfo.cats.length > 0 && (
                  <select value={gpF.c} onChange={(e) => void loadGphotos({ c: e.target.value, s: "" })} style={{ height: 30, padding: "0 6px", borderRadius: 5, border: `1px solid ${C.line2}`, background: C.bg, color: C.text, fontSize: 13, fontFamily: FONT }}>
                    <option value="">{gpF.g === "매물" ? "모든 종류" : "모든 분류"}</option>
                    {gpInfo.cats.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                )}
                {gpF.g === "매물" && gpInfo.spaces.length > 0 && (
                  <select value={gpF.s} onChange={(e) => void loadGphotos({ s: e.target.value })} style={{ height: 30, padding: "0 6px", borderRadius: 5, border: `1px solid ${C.line2}`, background: C.bg, color: C.text, fontSize: 13, fontFamily: FONT }}>
                    <option value="">모든 공간</option>
                    {gpInfo.spaces.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                )}
                {gphotos && <span style={{ marginLeft: "auto", fontSize: 12.5, color: C.sub }}>{gpInfo.total.toLocaleString()}장</span>}
              </div>
              {gphotos && (gphotos.length ? masonry(gphotos) : !msg && !busy && <div style={{ padding: "16px 14px", color: C.sub, fontSize: 14 }}>맞는 사진이 없어요.</div>)}
              {gphotos && gpInfo.more && !busy && <div style={{ textAlign: "center", padding: "0 14px 8px" }}><button type="button" onClick={() => void loadGphotos({ page: gpInfo.page + 1 })} style={{ ...chip(false), height: 34, padding: "0 20px" }}>더 보기</button></div>}
            </>
          ) : stockType === "drone" ? (
            <>
              {drones && drones.length > 0 && (
                <div style={{ padding: "10px 14px 0", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {[["", drones.length] as [string, number], ...countBy(droneGuOf)].map(([g, n]) => <button key={g || "all"} type="button" onClick={() => setDroneGu(g)} style={{ ...chip(droneGu === g), height: 30, borderRadius: 15, flexShrink: 0, fontSize: 13 }}>{g || "전체"} {n}</button>)}
                  </div>
                </div>
              )}
              {drones && (droneShown.length ? masonry(droneShown) : !msg && !busy && <div style={{ padding: "16px 14px", color: C.sub, fontSize: 14 }}>맞는 드론 영상이 없어요.</div>)}
            </>
          ) : stock && (stock.length ? masonry(stock) : !msg && !busy && <div style={{ padding: "16px 14px", color: C.sub, fontSize: 14 }}>찾은 자료가 없어요.</div>)}
          <div style={{ fontSize: 12, color: C.dim, padding: "6px 14px 12px" }}>{stockType === "gphoto" ? "공실뉴스가 직접 찍은 사진이에요. 공실뉴스부동산 회원이 만드는 영상 안에서 쓸 수 있어요." : stockType === "drone" ? "공실뉴스가 직접 찍은 드론 영상이에요. 앱에서 만드는 영상 안에서만 쓸 수 있어요 (PC에 받지 않고 쓸 때마다 불러와요)." : <>무료 자료 (상업 이용 가능). 고르면 PC로 받아 둬요. ⬇ 는 PC [문서\(앱 폴더)\09 받은자료\무료영상·무료사진]에 받기, ★ 즐겨찾기는 [내 자료 → 즐겨찾기]에 모여요.</>}</div>
        </div>
      )}

      {tab === "ai" && aiClips && <AiImagesTab project={project} selected={aiClips.selected} ensureAsset={aiClips.ensureAsset} apply={aiClips.apply} />}
      {tab === "ai" && (
        <details open={!aiClips} style={{ padding: "12px 14px 0" }}>
          {aiClips && <summary style={{ fontSize: 14, fontWeight: 800, cursor: "pointer", color: C.sub, marginBottom: 8 }}>한 장만 직접 그리기 · 그린 그림 보기</summary>}
          <div style={label}>그릴 장면</div>
          <textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} rows={4} placeholder="예: 해 질 녘 강남 오피스텔 건물 정면, 실제 사진처럼"
            style={{ ...input, height: "auto", padding: 10, marginTop: 6, resize: "vertical", lineHeight: 1.5 }} />
          <Btn primary onClick={drawAi} disabled={!aiPrompt.trim() || Boolean(busy)} style={{ width: "100%", marginTop: 8 }}><Icon name="image" size={18} />{imgAi}로 그리기</Btn>
          <div style={{ fontSize: 12.5, color: C.dim, marginTop: 8 }}>[내 AI 연결]에서 고른 이미지 AI가 그려요. 1~2분 걸려요.</div>
          {/* 만든 AI 그림 모음 — 문서\(앱 폴더)\08 AI생성물\AI이미지\날짜 (2026-10-21 사장님) */}
          {b?.lib.aiFolder && <Btn small onClick={async () => { const d = await b.lib.aiFolder!(); await b.openPath(d); }} style={{ marginTop: 8 }}><Icon name="folder" size={14} />AI 그림 폴더 열기</Btn>}
          {items && items.length > 0 && <div style={{ margin: "8px -14px 0" }}><div style={{ ...label, padding: "8px 14px 0", fontSize: 14 }}>그린 그림</div>{grid(items, (x) => setPicked(x as LibItem))}</div>}
        </details>
      )}

    </Side>
  );
}

/* ── AI 목소리 ── */
/** 앱의 [AI 설정] — 키 상태 읽기·창 열기 (웹 브라우저에서는 없음) */
type StudioAi = { list: () => Promise<{ id: string; keyHas?: boolean }[]>; onWriterChanged?: (fn: () => void) => () => void; open?: () => void };
function studioAi(): StudioAi | null {
  if (typeof window === "undefined") return null;
  const g = (window as unknown as { gongsilStudio?: { ai?: StudioAi; openAiConnect?: () => void } }).gongsilStudio;
  return g?.ai ? { ...g.ai, open: "newStudio" in window ? () => void window.dispatchEvent(new CustomEvent("ns:open-settings", { detail: "api" })) : g.openAiConnect } : null;
}

export function VoicePanel({ project, initial, pickLabel, targetCount, wordCount = 0, onApply, onClose, gap, onGap, startMe, web }: { /** 웹 — 공실뉴스 일레븐랩스 성우만 (내 목소리·제미나이·타입캐스트 탭 없음, 2026-11-05 사장님) */ web?: boolean; /** 처음부터 [내 목소리] 탭 (AI 목소리 › AI 내 목소리 만들기) */ startMe?: boolean; /** 문장 사이 쉼 (초) — 편집 화면에서만 */ gap?: number; onGap?: (g: number) => void; project?: Project; /** 텍스트로 만들기처럼 프로젝트가 아직 없을 때 */ initial?: { id: string; speed?: number; volume?: number; emotion?: string }; /** 있으면 아래 단추 하나만 (예: "이 목소리로") */ pickLabel?: string; targetCount: number; /** 고른 단어 수 (AI 목소리 클립) — 있으면 [고른 단어만] */ wordCount?: number; onApply: (o: { id: string; speed: number; volume: number; scope: "all" | "selected" | "words"; emotion?: string }) => Promise<void> | void; onClose: () => void }) {
  const cur = initial ?? project?.settings.voice ?? { id: "Charon", speed: 1, volume: 1 };
  const [id, setId] = useState(cur.id);
  const baseSpeed = web ? 1.25 : 1; // 웹은 1.25배가 기본 (2026-11-05 사장님)
  const [speed, setSpeed] = useState(cur.speed || baseSpeed);
  const [volume, setVolume] = useState(cur.volume ?? 1);
  const [g, setG] = useState<"all" | "여성" | "남성">("all");
  const [rec, setRec] = useState(false); // 예전 [추천] 탭 — 이제 [제미나이] 하나라 늘 모두
  const [meTab, setMeTab] = useState(!web && (Boolean(startMe) || cur.id === MY_VOICE_ID)); // [내 목소리] 탭
  const [tcTab, setTcTab] = useState(!startMe && isTypecast(cur.id)); // [타입캐스트] 탭 (회원 자기 키)
  const [elTab, setElTab] = useState(Boolean(web) || (!startMe && isEleven(cur.id))); // [일레븐랩스] 탭 (회원 자기 키)
  const [favs, toggleFav] = useVoiceFavs();
  const [favTab, setFavTab] = useState(false); // [★ 즐겨찾기] 탭
  // 제미나이 성우 = 회원 Gemini API 키 ([AI 설정], 이 PC). null = 아직 모름·앱이 아님 (2026-10-19 사장님: 공실뉴스 서버 Gemini 안 씀)
  const [gemKey, setGemKey] = useState<boolean | null>(null);
  useEffect(() => {
    const ai = studioAi();
    if (!ai?.list) return;
    const load = () => ai.list().then((l) => setGemKey(Boolean(l.find((x) => x.id === "gemini")?.keyHas))).catch(() => {});
    load();
    return ai.onWriterChanged?.(load); // [AI 설정]에서 키를 넣으면 바로
  }, []);
  const [emotion, setEmotion] = useState<string>((cur as { emotion?: string }).emotion || "smart"); // 타입캐스트 말투
  const [age, setAge] = useState("");
  const [mood, setMood] = useState("");
  const [gq, setGq] = useState(""); // 제미나이 이름·특징 찾기 (2026-10-30)
  const [msg, setMsg] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  const list = STUDIO_VOICES.filter((v) => (g === "all" || v.gender === g) && (!age || v.age === age) && (!mood || v.mood === mood) && (!rec || v.recommended) && (!gq.trim() || `${v.name} ${v.kind} ${v.tags.join(" ")}`.includes(gq.trim())));
  // 미리 듣기는 미리 녹음해 둔 파일만 — 새로 만들면 공실뉴스 API 비용이 나가서 [내 대본으로 듣기]는 없앴다 (2026-10-17)
  useEffect(() => () => audio.current?.pause(), []);
  // 카드 ▷ — 미리 녹음해 둔 성우 음성 (public/studio-voices/{id}.mp3) 을 바로 튼다. 다시 누르면 멈춤
  const [playing, setPlaying] = useState("");
  const sampleOf = (vid: string) => voicePhoto(vid).replace(/\.webp(\?.*)?$/, ".mp3");
  // 즐겨찾기의 일레븐랩스·타입캐스트 성우 — 견본 소리·성별·나이 (앱이 받아 둔 목록에서, 2026-10-30 사장님)
  const [extInfo, setExtInfo] = useState<Record<string, { preview: string; gender: string; age: string }>>({});
  useEffect(() => {
    if (!favTab) return;
    const vb = videoBridge();
    const take = (list: { id: string; preview: string; gender: string; age: string }[]) => setExtInfo((o) => ({ ...o, ...Object.fromEntries(list.map((x) => [x.id, { preview: x.preview, gender: x.gender, age: x.age }])) }));
    vb?.eleven?.voices().then(take).catch(() => {});
    vb?.typecast?.voices().then(take).catch(() => {});
  }, [favTab]);
  const playSample = (vid: string) => {
    audio.current?.pause();
    if (playing === vid) return setPlaying("");
    const ext = extInfo[vid]?.preview;
    if ((isEleven(vid) || isTypecast(vid)) && !ext) return setMsg("이 목소리는 들어 볼 견본이 없어요.");
    const a = new Audio(ext || sampleOf(vid));
    a.playbackRate = speed;
    a.volume = Math.min(1, volume);
    a.onended = () => setPlaying("");
    a.onerror = () => { setPlaying(""); setMsg("이 목소리는 들어 볼 녹음이 아직 없어요."); };
    audio.current = a;
    setPlaying(vid);
    a.play().catch(() => setPlaying(""));
  };
  // 브루처럼 — 오른쪽 칸이 아니라 화면 가운데 큰 창 (왼쪽 거르기 · 가운데 성우 카드 · 아래 볼륨·빠르기). 글자는 크고 또렷하게
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const pick = findVoice(id);
  const fchip = (on: boolean): React.CSSProperties => ({ height: 36, padding: "0 14px", borderRadius: 18, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: on ? C.text : C.sub, fontSize: 15, fontWeight: 700, fontFamily: FONT, cursor: "pointer" });
  const tab = (on: boolean): React.CSSProperties => ({ height: 46, padding: "0 4px", border: 0, borderBottom: `3px solid ${on ? C.accent : "transparent"}`, background: "transparent", color: on ? C.text : C.sub, fontSize: 17, fontWeight: 800, fontFamily: FONT, cursor: "pointer" });
  const head: React.CSSProperties = { fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 8 };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 5100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(1000px, calc(100vw - 32px))", height: "min(760px, calc(100vh - 32px))", display: "flex", flexDirection: "column", background: C.panel, border: `1px solid ${C.line2}`, borderRadius: 10, boxShadow: "0 20px 60px rgba(0,0,0,0.5)", color: C.text }}>
        {/* 제목 */}
        <div style={{ display: "flex", alignItems: "center", padding: "18px 22px 12px" }}>
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontSize: 23, fontWeight: 800 }}>AI 목소리 설정</span>
          </div>
          <button type="button" onClick={onClose} title="닫기 (Esc)" style={{ width: 40, height: 40, border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="close" size={26} /></button>
        </div>
        <div style={{ flex: 1, minHeight: 0, margin: "0 22px", border: `1px solid ${C.line2}`, borderRadius: 8, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* 위 탭 */}
          <div style={{ display: "flex", gap: 22, padding: "0 18px", borderBottom: `1px solid ${C.line2}` }}>
            {/* 내 목소리 — 맨 앞 (2026-10-19 사장님) */}
            {!web && <button type="button" onClick={() => { setMeTab(true); setTcTab(false); setElTab(false); setFavTab(false); }} style={tab(meTab)}>내 목소리</button>}
            <button type="button" onClick={() => { setFavTab(true); setMeTab(false); setTcTab(false); setElTab(false); }} style={{ ...tab(favTab), color: favTab ? C.text : "#facc15" }}>★ 즐겨찾기{favs.length ? ` ${favs.length}` : ""}</button>
            {/* 제미나이 성우 — [추천]·[전체]를 하나로 (2026-10-19 사장님). 웹은 서버 AI 를 안 써서 뺀다 (2026-11-05) */}
            {!web && <button type="button" onClick={() => { setRec(false); setMeTab(false); setTcTab(false); setElTab(false); setFavTab(false); }} style={{ ...tab(!meTab && !tcTab && !elTab && !favTab), display: "inline-flex", alignItems: "center", gap: 6 }}><GeminiMark size={16} />제미나이</button>}
            {/* 타입캐스트 · 일레븐랩스 — 회원 자기 키 (2026-10-19 사장님) */}
            {!web && <button type="button" onClick={() => { setTcTab(true); setMeTab(false); setElTab(false); setFavTab(false); }} style={{ ...tab(tcTab), display: "inline-flex", alignItems: "center", gap: 6 }}><TypecastMark size={16} />타입캐스트</button>}
            <button type="button" onClick={() => { setElTab(true); setMeTab(false); setTcTab(false); setFavTab(false); }} style={{ ...tab(elTab), display: "inline-flex", alignItems: "center", gap: 6 }}>{web ? "AI 성우" : <><ElevenMark size={16} />일레븐랩스</>}</button>
          </div>
          {meTab && <MyVoicePane selected={id === MY_VOICE_ID} onPick={() => setId(MY_VOICE_ID)} />}
          {tcTab && <TypecastTab id={id} onPick={setId} emotion={emotion} onEmotion={setEmotion} />}
          {elTab && <ElevenTab id={id} onPick={setId} emotion={emotion} onEmotion={setEmotion} />}
          {favTab && (
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 16, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, alignContent: "start" }}>
              {!favs.length && <div style={{ gridColumn: "1 / -1", fontSize: 15, color: C.sub, lineHeight: 1.7, padding: "10px 0" }}>아직 즐겨찾은 목소리가 없어요. 성우 카드의 ☆ 를 누르면 여기 모여요.</div>}
              {favs.map((fid) => {
                const v = findVoice(fid);
                const tcV = isTypecast(fid), elV = isEleven(fid), mine = fid === MY_VOICE_ID;
                const stock = STUDIO_VOICES.find((x) => x.id === fid);
                return (
                  <div key={fid} onClick={() => setId(fid)} style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 8, border: `${id === fid ? 2 : 1}px solid ${id === fid ? C.accent : C.line2}`, background: id === fid ? C.accentDim : C.card, cursor: "pointer" }}>
                    {stock ? <VoiceFace id={fid} name={stock.name} size={56} /> : <VoiceAvatar seed={fid} gender={extInfo[fid]?.gender} age={extInfo[fid]?.age} name={v?.name ? koVoice(v.name).name : undefined} />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 17, fontWeight: 800 }} title={v?.name}>{v?.name ? koVoice(v.name).name : "목소리"}</div>
                      <div style={{ fontSize: 13, color: C.sub, marginTop: 3 }}>{stock ? `${stock.gender} · ${stock.age} · ${stock.kind}` : v?.kind || ""}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 4, fontSize: 13, fontWeight: 700, color: tcV ? "#b4a7ff" : elV ? "#e5e7eb" : mine ? "#6ee7b7" : "#8ab4ff" }}>
                        {tcV ? <><TypecastMark size={13} />#타입캐스트API</> : elV ? (web ? "#AI성우" /* 회사 이름은 감춘다 (2026-11-06) */ : <><ElevenMark size={13} />#일레븐랩스API</>) : mine ? "#내목소리 (PC, 무료)" : <><GeminiMark size={13} />#제미나이API</>}
                      </div>
                    </div>
                    <FavStar on onToggle={() => toggleFav(fid)} />
                    {(stock || extInfo[fid]?.preview) && (
                      <button type="button" onClick={(e) => { e.stopPropagation(); setId(fid); playSample(fid); }} title={playing === fid ? "멈추기" : "목소리 들어 보기"}
                        style={{ width: 40, height: 40, flexShrink: 0, borderRadius: "50%", border: `1px solid ${playing === fid ? C.accent : C.line2}`, background: playing === fid ? C.accent : "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {playing === fid ? <span style={{ width: 11, height: 11, background: "#fff", borderRadius: 2 }} /> : <Icon name="play" size={16} />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ flex: 1, minHeight: 0, display: meTab || tcTab || elTab || favTab ? "none" : "flex" }}>
            {/* 왼쪽 거르기 — 뺐다 (2026-10-30 사장님: 제미나이 옆 메뉴 없애기). 다시 쓰려면 display 만 되돌린다 */}
            <div style={{ display: "none", width: 200, flexShrink: 0, padding: 16, borderRight: `1px solid ${C.line2}`, overflowY: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
                <span style={{ flex: 1, fontSize: 16, fontWeight: 800 }}>거르기</span>
                <button type="button" onClick={() => { setG("all"); setAge(""); setMood(""); }} style={{ border: 0, background: "transparent", color: C.sub, fontSize: 14, fontFamily: FONT, cursor: "pointer" }}>처음대로</button>
              </div>
              <div style={head}>성별</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 20 }}>
                {(["all", "여성", "남성"] as const).map((k) => <button key={k} type="button" onClick={() => setG(k)} style={fchip(g === k)}>{k === "all" ? "모두" : k}</button>)}
              </div>
              <div style={head}>나이</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {["", "20대", "30대", "40대", "50대", "60대"].map((k) => <button key={k || "all"} type="button" onClick={() => setAge(k)} style={fchip(age === k)}>{k || "모두"}</button>)}
              </div>
              <div style={{ ...head, marginTop: 20 }}>분위기</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {["", ...VOICE_MOODS].map((k) => <button key={k || "all"} type="button" onClick={() => setMood(k)} style={fchip(mood === k)}>{k || "모두"}</button>)}
              </div>
            </div>
            {/* 성우 카드 */}
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
              {/* 거르기 — 일레븐랩스처럼 위에 한 줄 (2026-10-30 사장님) */}
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "12px 16px 0", flexWrap: "wrap" }}>
                {(["all", "여성", "남성"] as const).map((k) => <button key={k} type="button" onClick={() => setG(k)} style={{ ...fchip(g === k), height: 34, fontSize: 14 }}>{k === "all" ? "모두" : k}</button>)}
                <select value={age} onChange={(e) => setAge(e.target.value)} style={{ ...input, height: 34, width: 96, fontSize: 14, marginLeft: 6 }}>
                  {["", "20대", "30대", "40대", "50대", "60대"].map((k) => <option key={k || "all"} value={k}>{k || "나이 모두"}</option>)}
                </select>
                <select value={mood} onChange={(e) => setMood(e.target.value)} style={{ ...input, height: 34, width: 110, fontSize: 14 }}>
                  {["", ...VOICE_MOODS].map((k) => <option key={k || "all"} value={k}>{k || "분위기 모두"}</option>)}
                </select>
                <input value={gq} onChange={(e) => setGq(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="이름·특징으로 찾기" style={{ ...input, height: 34, width: 200, marginLeft: "auto", fontSize: 14 }} />
              </div>
              {/* 제미나이 성우는 Gemini API 로 만든다 — 이 칸에만 안내 (2026-10-19 사장님) */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px 8px", fontSize: 15, color: C.sub }}>
                <span>성우 <b style={{ color: C.text }}>{list.length}</b>명</span>
                <span title="제미나이 성우 목소리는 Google Gemini API로 만들어요."
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 14, border: `1px solid ${C.line2}`, background: C.card, fontSize: 13, fontWeight: 700, color: C.text }}>
                  <GeminiMark size={15} />Gemini API 필요
                </span>
                {gemKey === true && <span style={{ fontSize: 13.5, fontWeight: 700, color: "#6ee7b7" }}>● 내 Gemini API 키 연결됨</span>}
                {gemKey === false && (
                  <>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: C.danger }}>Gemini API 키를 넣어야 쓸 수 있어요</span>
                    <button type="button" onClick={() => studioAi()?.open?.()}
                      style={{ height: 30, padding: "0 12px", borderRadius: 6, border: 0, background: C.accent, color: "#fff", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>AI 설정 열기</button>
                  </>
                )}
              </div>
              {msg && <div style={{ padding: "0 16px 8px", fontSize: 15, color: C.danger }}>{msg}</div>}
              <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px 16px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12, alignContent: "start" }}>
                {list.length === 0 && <div style={{ fontSize: 15, color: C.sub, padding: "20px 0" }}>맞는 성우가 없어요. 거르기를 바꿔 보세요.</div>}
                {list.map((v) => (
                  <div key={v.id} onClick={() => setId(v.id)} style={{ display: "flex", alignItems: "center", gap: 14, padding: 14, borderRadius: 8, border: `${id === v.id ? 2 : 1}px solid ${id === v.id ? C.accent : C.line2}`, background: id === v.id ? C.accentDim : C.card, cursor: "pointer" }}>
                    <VoiceFace id={v.id} name={v.name} size={64} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {/* 이름이 세로로 깨지지 않게 — 이름은 한 줄, 꼬리표는 넘치면 아래로 (2026-10-30) */}
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 19, fontWeight: 800, whiteSpace: "nowrap" }}>{v.name}</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: C.sub, border: `1px solid ${C.line2}`, borderRadius: 4, padding: "1px 6px", whiteSpace: "nowrap" }}>{v.gender} · {v.age} · {v.mood}</span>
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginTop: 5 }}>{v.kind}</div>
                      <div style={{ fontSize: 14, color: C.sub, marginTop: 3, lineHeight: 1.45 }}>{v.tags.map((t) => `#${t}`).join("  ")}</div>
                      {/* AI 성우 — Gemini API 로 만든다 (2026-10-19 사장님) */}
                      <div title="이 목소리는 Google Gemini API로 만들어요" style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 4, fontSize: 13, fontWeight: 700, color: "#8ab4ff" }}>
                        <GeminiMark size={14} />#제미나이API
                      </div>
                    </div>
                    <FavStar on={favs.includes(v.id)} onToggle={() => toggleFav(v.id)} />
                    <button type="button" onClick={(e) => { e.stopPropagation(); setId(v.id); playSample(v.id); }} title={playing === v.id ? "멈추기" : "목소리 들어 보기"}
                      style={{ width: 42, height: 42, flexShrink: 0, borderRadius: "50%", border: `1px solid ${playing === v.id ? C.accent : C.line2}`, background: playing === v.id ? C.accent : "transparent", color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {playing === v.id ? <span style={{ width: 12, height: 12, background: "#fff", borderRadius: 2 }} /> : <Icon name="play" size={17} />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {/* 아래 — 고른 성우 · 목소리 크기 · 빠르기 */}
          <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "12px 18px", borderTop: `1px solid ${C.line2}`, flexWrap: "wrap" }}>
            <span style={{ height: 38, padding: "0 16px", borderRadius: 5, background: C.card, border: `1px solid ${C.line2}`, display: "inline-flex", alignItems: "center", fontSize: 16, fontWeight: 800 }}>{pick ? `${koVoice(pick.name).name}${pick.kind && pick.kind !== pick.name ? ` · ${pick.kind}` : ""}` : "목소리"}</span>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: C.text }}>
              목소리 크기 <input type="range" min={0.3} max={2} step={0.1} value={volume} onChange={(e) => setVolume(Number(e.target.value))} style={{ width: 120, accentColor: C.accent }} />
              <span style={{ minWidth: 44 }}>{Math.round(volume * 100)}%</span>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: C.text }}>
              빠르기 <input type="range" min={0.7} max={1.6} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: 120, accentColor: C.accent }} />
              <span style={{ minWidth: 44 }}>{Number(speed.toFixed(2))}배</span>
            </label>
            <button type="button" onClick={() => { setSpeed(baseSpeed); setVolume(1); }} style={{ border: 0, background: "transparent", color: C.sub, fontSize: 14, fontFamily: FONT, cursor: "pointer" }}>처음대로</button>
            {onGap && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15, fontWeight: 700, color: C.text }} title="AI 목소리 클립과 클립 사이 쉬는 시간 (모든 클립)">
                문장 사이 쉼
                {([[0.1, "짧게"], [0.2, "보통"], [0.4, "길게"]] as const).map(([g, l]) => (
                  <button key={g} type="button" onClick={() => onGap(g)} style={{ height: 30, padding: "0 10px", borderRadius: 15, border: `1px solid ${Math.abs((gap ?? 0.2) - g) < 0.01 ? C.accent : C.line2}`, background: Math.abs((gap ?? 0.2) - g) < 0.01 ? C.accentDim : "transparent", color: C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{l} {g}초</button>
                ))}
              </span>
            )}
            <span style={{ flex: 1 }} />
          </div>
        </div>
        {/* 넣기 */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "16px 22px 18px" }}>
          {/* 단어를 골랐으면 — 클립은 그대로, 고른 단어만 새 목소리로 (소리 안에서 잇는다) */}
          {pickLabel && <Btn primary onClick={() => onApply({ id, speed, volume, emotion: isTypecast(id) || isEleven(id) ? emotion : undefined, scope: "all" })}><Icon name="check" size={17} />{pickLabel}</Btn>}
          {!pickLabel && wordCount > 0 && <Btn primary onClick={() => onApply({ id, speed, volume, emotion: isTypecast(id) || isEleven(id) ? emotion : undefined, scope: "words" })} title="클립은 그대로 두고, 고른 단어만 이 목소리로 바꿔요"><Icon name="check" size={17} />고른 단어만 ({wordCount}개)</Btn>}
          {!pickLabel && targetCount > 0 && <Btn primary={wordCount === 0} onClick={() => onApply({ id, speed, volume, emotion: isTypecast(id) || isEleven(id) ? emotion : undefined, scope: "selected" })}><Icon name="check" size={17} />고른 클립 {targetCount}개에만</Btn>}
          {!pickLabel && <Btn primary={targetCount === 0 && wordCount === 0} onClick={() => onApply({ id, speed, volume, emotion: isTypecast(id) || isEleven(id) ? emotion : undefined, scope: "all" })}><Icon name="check" size={17} />모든 클립에 쓰기</Btn>}
        </div>
      </div>
    </div>
  );
}

/* ── 메인텍스트 (자막 서식) ── */
export function SubtitlePanel({ settings, onChange, onPreset, onClose, clip, onSubText, range, anim, pxPer100, ratio, kfEl, kindTabs, onDetach, newsEl, newsCount, newsTop, newsLook, lines, only }: {
  /** 바깥에 큰 탭이 있을 때 (타임라인) */
  only?: "text";
  /** 줄 수 — 메인텍스트 한 화면 1줄·2줄 (일반 자막·뉴스 자막 같이, 2026-12-23 사장님) */
  lines?: { v: 1 | 2; set: (n: 1 | 2) => void };
  /** [기본] 맨 위 — 녹화 창과 같은 뉴스 자막 칸 (켜기·줄 수·이름표·배경, 2026-12-23) */
  newsTop?: React.ReactNode;
  /** 뉴스 자막이 켜져 있으면 — 글자 모양 칸이 고른 곳(자막·이름표)을 고친다 */
  newsLook?: { look: TextLook; onLook: (patch: TextLook) => void; onPreset: (look: SubLook) => void; pxPer100: number };
  /** 디자인 › [뉴스 자막] — 녹화와 같은 뉴스 자막 (2026-12-23) */
  newsEl?: React.ReactNode;
  newsCount?: number;
  /** 제목 아래 [메인텍스트][텍스트] 탭 */
  kindTabs?: React.ReactNode;
  /** 이 클립 자막을 같은 모양의 텍스트로 떼어 내기 (2026-10-25 사장님) */
  onDetach?: (clipId: string) => void;
  /** 이 클립 메인텍스트 키프레임 칸 (2026-10-20) */
  kfEl?: React.ReactNode;
  settings: Settings;
  /** 영상 비율 — 위치 [자동] */
  ratio?: Ratio;
  /** 글자 크기 100% = 완성 영상 몇 px (영상 짧은 변 × 0.062) */
  pxPer100?: number;
  /** 사전 설정 스타일 — 클립마다 따로 바꾼 모양까지 덮어 그 모양 그대로 */
  onPreset?: (look: SubLook) => void;
  /** [애니메이션] 탭 (인·아웃·반복) */
  anim: AnimBodyProps;
  onChange: (patch: Partial<Settings["subtitle"]>) => void;
  onClose: () => void;
  /** 이 클립 자막 글 — 고르거나 재생 중인 클립 */
  clip?: { id: string; n: number; text: string; custom: boolean; /** 타임라인에서 고른 자막 막대 (몇 번째 줄) — 그 막대 글만 */ lineNo?: number } | null;
  onSubText?: (clipId: string, text: string | null) => void;
  /** 적용 범위 — all: 전체 클립 / sel: 고른 클립만 (selCount 개). style = 지금 보여 줄 서식 */
  range?: { mode: "all" | "sel"; selCount: number; lineNo?: number /* 타임라인에서 막대 하나를 골랐으면 그 줄 번호 */; own: number; style: Settings["subtitle"]; onMode: (m: "all" | "sel") => void; onReset: () => void };
}) {
  const s = range ? range.style : settings.subtitle;
  const [draft, setDraft] = useState(clip?.text || "");
  const subFocus = useRef(false); // 쓰는 중에는 바뀐 자막(띄어쓰기 정리)으로 칸을 덮지 않는다 — 끝 띄어쓰기·엔터가 지워지지 않게
  useEffect(() => { if (!subFocus.current) setDraft(clip?.text || ""); }, [clip?.id, clip?.text]);
  // 이 클립 자막 — 쓰는 대로 바로 (멈추고 0.5초 뒤, 칸을 벗어나면 바로). [자막 바꾸기] 단추 없음 (2026-10-19 사장님)
  const subTimer = useRef<number | undefined>(undefined);
  const commitSub = (id: string, was: string, t: string) => {
    window.clearTimeout(subTimer.current);
    if (onSubText && t !== was) onSubText(id, t);
  };
  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderBottom: `1px solid ${C.line}` };
  // 글자 칸 탭 (회의 3-28) — [텍스트 › 기본] 맨 위에 적용 범위·이 클립 자막·보이기·위치, 그 아래 모양은 TextTabs 가 그린다
  const top = (
    <>
      {!(clip && onSubText) && <div style={row}><span style={{ ...label, flex: 1 }}>자막 보이기</span><Toggle on={s.on} onChange={(v) => onChange({ on: v })} /></div>}
      {clip && onSubText && (
        <div style={{ ...row, flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          {/* 자막 보이기 — 이 클립 자막 오른쪽 (2026-10-19 사장님) */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ ...label, flex: 1 }}>이 클립 자막 <span style={{ color: C.sub, fontWeight: 600 }}>· 클립 {clip.n}{clip.lineNo ? ` · ${clip.lineNo}번째 자막` : ""}</span></span>
            <span style={{ fontSize: 13, color: C.sub, fontWeight: 700 }}>자막 보이기</span>
            <Toggle on={s.on} onChange={(v) => onChange({ on: v })} />
          </div>
          <textarea value={draft} rows={3}
            onChange={(e) => {
              const t = e.target.value;
              setDraft(t);
              window.clearTimeout(subTimer.current);
              const id = clip.id, was = clip.text;
              subTimer.current = window.setTimeout(() => commitSub(id, was, t), 500);
            }}
            onFocus={() => { subFocus.current = true; }}
            onBlur={() => { subFocus.current = false; commitSub(clip.id, clip.text, draft); }}
            style={{ ...input, height: "auto", padding: 10, lineHeight: 1.5, resize: "vertical", fontSize: 15 }} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {onDetach && draft.trim() && <Btn small onClick={() => { window.clearTimeout(subTimer.current); commitSub(clip.id, clip.text, draft); onDetach(clip.id); }} title="이 클립 자막을 같은 자리·모양의 텍스트로 떼어 내요. 텍스트는 마음대로 옮기고 꾸밀 수 있어요"><Icon name="font" size={15} />텍스트로 떼어 내기</Btn>}
            <span style={{ flex: 1 }} />
            {clip.custom && <Btn small onClick={() => { window.clearTimeout(subTimer.current); onSubText(clip.id, null); }}>말한 그대로</Btn>}
          </div>
        </div>
      )}
      {lines && (
        <div style={row}>
          <span style={{ ...label, flex: 1 }}>줄 수</span>
          <div style={{ display: "flex", gap: 6 }}>
            {([1, 2] as const).map((n) => <button key={n} type="button" onClick={() => lines.set(n)} style={chip(lines.v === n)}>{n}줄</button>)}
          </div>
        </div>
      )}
      {newsTop}
      {!newsLook && kfEl}
    </>
  );
  // 위치 — [기본]에서 색상 아래, 문자 간격 위 (2026-10-19 사장님)
  const posEl = (
    <>
      {/* 위치 — [자동]이 기본(접힘). 누르면 자동이 꺼지고 [상단][중단][중하단][하단]이 펼쳐진다 (2026-10-19 사장님) */}
      {(() => {
        const auto = s.posAuto === true && typeof s.x !== "number";
        return (
          <div style={{ ...row, flexDirection: "column", alignItems: "stretch", gap: auto ? 0 : 8 }}>
            <div style={{ display: "flex", alignItems: "center" }}>
              <span style={{ ...label, flex: 1 }}>위치</span>
              <button type="button"
                onClick={() => (auto ? onChange({ posAuto: false }) : onChange({ posAuto: true, position: autoSubPosition(ratio), x: undefined, y: undefined }))}
                title={auto ? "자동 — 영상 비율에 맞춰 (누르면 직접 고르기)" : "눌러서 자동으로 (세로 영상 = 중하단, 가로·정사각 = 하단)"}
                style={{ height: 28, padding: "0 12px", borderRadius: 5, border: `1px solid ${auto ? C.sel : C.line2}`, background: auto ? C.sel : "transparent", color: auto ? C.selText : C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>자동</button>
            </div>
            {!auto && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {([["top", "상단"], ["middle-high", "중상단"], ["middle", "중단"], ["middle-low", "중하단"], ["bottom", "하단"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => onChange({ position: k, x: undefined, y: undefined, posAuto: false })} style={chip(typeof s.x !== "number" && s.position === k)}>{l}</button>
                ))}
                {typeof s.x === "number" && <button type="button" style={chip(true)}>옮긴 자리</button>}
              </div>
            )}
          </div>
        );
      })()}
    </>
  );
  return (
    <TextTabs only={only} title="메인텍스트" kind="sub" kindTabs={kindTabs} onClose={onClose} basicTop={top} anim={anim} posEl={newsLook ? undefined : posEl} sample={draft} newsEl={newsEl} newsCount={newsCount}
      footerTop={range && (() => {
        // 적용 범위 — 맨 아래 고정 줄 [전체 적용][선택 클립 적용][↺] (2026-10-19 사장님)
        const b = (icon: string, on: boolean, ok: boolean, text: string, title: string, go: () => void) => (
          <button type="button" onClick={go} disabled={!ok} title={title}
            style={{ height: 40, padding: "0 12px", display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 6, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", color: on ? "#fff" : ok ? C.text : C.dim, opacity: ok ? 1 : 0.45, fontSize: 14, fontWeight: 800, fontFamily: FONT, cursor: ok ? "pointer" : "default", whiteSpace: "nowrap" }}>
            <Icon name={icon} size={16} />{text}
          </button>
        );
        return (
          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
            {b("applyAll", range.mode === "all", true, "전체 클립 적용", `바꾸는 서식·애니메이션을 영상 전체 자막에${range.own > 0 ? ` (따로 바꾼 클립 ${range.own}개는 바꾼 항목만 그대로)` : ""}`, () => range.onMode("all"))}
            {b("applySel", range.mode === "sel", range.selCount > 0, range.lineNo ? `선택 자막 적용 (${range.lineNo}번째 줄)` : `선택 클립 적용 (${range.selCount})`, range.lineNo ? `타임라인에서 고른 자막 막대(${range.lineNo}번째 줄)에만` : range.selCount ? `고른 클립 ${range.selCount}개에만` : "클립을 먼저 골라 주세요 (카드 왼쪽 네모 칸)", () => range.onMode("sel"))}
            <button type="button" onClick={range.onReset} disabled={range.mode !== "sel"} title="고른 클립을 전체 서식으로 (되돌리기)"
              style={{ width: 40, height: 40, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 6, border: `1px solid ${C.line2}`, background: "transparent", color: range.mode === "sel" ? C.text : C.dim, opacity: range.mode === "sel" ? 1 : 0.45, cursor: range.mode === "sel" ? "pointer" : "default", padding: 0 }}>
              <Icon name="undo" size={16} />
            </button>
          </div>
        );
      })()} pxPer100={newsLook ? newsLook.pxPer100 : pxPer100}
      look={newsLook ? newsLook.look : s} onLook={(patch) => (newsLook ? newsLook.onLook(patch) : onChange(patch as Partial<Settings["subtitle"]>))}
      onPresetLook={(look) => (newsLook ? newsLook.onPreset(look) : onPreset ? onPreset(look) : onChange({ ...look, on: true }))} />
  );
}

/* ── 화면 비율 · 채우기 ── */
export function RatioPanel({ ratio, fill, onRatio, onFill, onClose }: { ratio: Ratio; fill: Fill; onRatio: (r: Ratio) => void; onFill: (f: Fill) => void; onClose: () => void }) {
  return (
    <Side title="화면 비율" onClose={onClose}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, padding: 14 }}>
        {RATIO_PICK.map((r) => { // 앱은 모든 비율 · 웹은 9:16 만 (2026-12-23)
          const [w, h] = r.split(":").map(Number);
          const s = 30 / Math.max(w, h);
          return (
            <button key={r} type="button" onClick={() => { if (ratioLocked(r) && askApp("wide")) return; onRatio(r); }} style={{ height: 96, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 6, border: `1px solid ${ratio === r ? C.accent : C.line2}`, background: ratio === r ? C.accentDim : C.card, color: C.text, cursor: "pointer", fontFamily: FONT }}>
              <span style={{ width: w * s, height: h * s, border: `2px solid ${C.text}`, borderRadius: 2 }} />
              <span style={{ fontSize: 13, fontWeight: 700 }}>{RATIO_LABEL[r]} ({r}){ratioLocked(r) ? " · 앱" : ""}</span>
            </button>
          );
        })}
      </div>
      <div style={{ padding: "4px 14px 14px" }}>
        <div style={label}>사진·영상 채우기</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
          {([["cover", "꽉 채우기", "화면을 가득 채워요 (넘치는 곳은 잘려요)"], ["contain", "맞추기", "잘리지 않게 전체를 보여 줘요 (빈 곳은 검게)"], ["blur", "맞추고 흐린 배경", "전체를 보여 주고 빈 곳은 흐리게 채워요"]] as const).map(([k, l, d]) => (
            <button key={k} type="button" onClick={() => onFill(k)} style={{ textAlign: "left", padding: "10px 12px", borderRadius: 6, border: `1px solid ${fill === k ? C.accent : C.line2}`, background: fill === k ? C.accentDim : C.card, color: C.text, cursor: "pointer", fontFamily: FONT }}>
              <div style={{ fontSize: 15, fontWeight: 800 }}>{l}</div>
              <div style={{ fontSize: 13, color: C.sub, marginTop: 2 }}>{d}</div>
            </button>
          ))}
        </div>
      </div>
    </Side>
  );
}

/* ── 배경 음악 ── */
/** 음악 분류 — 이 PC 에 저장. 타임라인 왼쪽 [음악] 폴더도 이 목록을 쓴다 (고치면 "gsv:music-cats" 로 알린다, 2026-12-25) */
export const musicCats = (): { key: string; label: string }[] => {
  if (typeof window !== "undefined") try { const v = JSON.parse(localStorage.getItem("gongsil-music-cats") || "null"); if (Array.isArray(v) && v.length) return v; } catch { /* 기본으로 */ }
  return [...MUSIC_MOODS].map((k) => ({ key: k, label: k }));
};
export function MusicPanel({ tabCtl, project, current, rangeText, onPick, onClose, choose, onTrim }: { /** 바깥(타임라인 왼쪽 분류)에서 정하는 탭 — 있으면 위쪽 탭·분류 줄을 숨긴다 (2026-12-25). "mine" 가져오기 · "fav" 내 음악(별표) · 그 밖은 분류 key */ tabCtl?: string; /** 두 번 누르면 쓸 부분 고르는 창 (2026-10-25 사장님) */ onTrim?: (m: { file: string; url: string; name: string }) => void; project: Project; current: Layer | null; rangeText: string; onPick: (m: { file: string; url: string; name: string }) => void; onClose: () => void; /** 고르기만 (텍스트로 영상 — 프로젝트가 아직 없어 받지 않는다, 2026-10-20) */ choose?: (c: { kind: "lib" | "mine"; id: string; name: string }) => void }) {
  const b = videoBridge();
  const [tabS, setTab] = useState<"lib" | "mine">(() => {
    try {
      return localStorage.getItem("gsv:musicTab") === "mine" ? "mine" : "lib";
    } catch {
      return "lib";
    }
  });
  const tab = tabCtl ? (tabCtl === "mine" ? "mine" : "lib") : tabS;
  const [moodS, setMood] = useState<string>(MUSIC_MOODS[0]);
  const mood = tabCtl ? (tabCtl === "fav" ? "즐겨찾기" : tabCtl) : moodS;
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [listen, setListen] = useState("");
  // 공실뉴스 음악 즐겨찾기 — 이 PC 에만 기억 (내 음악은 원래 있던 별표, 2026-11-02 사장님: 인스타 음악처럼)
  const FAV_KEY = "gongsil-music-favs";
  const [libFavs, setLibFavs] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); } catch { return []; } });
  const toggleLibFav = (id: string) => setLibFavs((v) => {
    const next = v.includes(id) ? v.filter((x) => x !== id) : [...v, id];
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* 저장 안 되면 이번만 */ }
    return next;
  });
  const [mine, setMine] = useState<LibItem[] | null>(null);
  const [rowSel, setRowSel] = useState(""); // 누른 줄 — 그 줄에만 [빼기]·[삭제]
  const [rowHover, setRowHover] = useState(""); // 마우스를 올린 줄 — 왼쪽 위 ✕ (사진 자료와 같게)
  // 원래 있던 음악(리얼티뮤직)도 내 음악에서 뺄 수 있다 — 이 PC 에서만 숨김 (2026-11-02 사장님)
  const HIDE_KEY = "gongsil-music-hidden";
  const [hiddenLib, setHiddenLib] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(HIDE_KEY) || "[]"); } catch { return []; } });
  const saveHidden = (next: string[]) => { setHiddenLib(next); try { localStorage.setItem(HIDE_KEY, JSON.stringify(next)); } catch { /* 이번만 */ } };
  // 가져온 음악 → [내 음악]의 분류로 보내기 (2026-11-02 사장님). 이 PC 에만 기억 — { 곡 id: 분류 }
  // 분류 — 이름 바꾸기·순서·추가·빼기 (2026-11-02 사장님: 내 음악 카테고리 정리하고 수정). key 는 그대로, label 만 바뀐다
  //  기본 분류(경쾌한…)의 key 는 공실뉴스 곡의 mood 와 같다. 빼도 곡은 남고 분류 칩만 숨는다
  const CAT_KEY = "gongsil-music-cats";
  type Cat = { key: string; label: string };
  const defaultCats: Cat[] = [...MUSIC_MOODS].map((k) => ({ key: k, label: k }));
  const [cats, setCatsState] = useState<Cat[]>(() => { try { const v = JSON.parse(localStorage.getItem(CAT_KEY) || "null"); return Array.isArray(v) && v.length ? v : defaultCats; } catch { return defaultCats; } });
  const setCats = (next: Cat[]) => { setCatsState(next); try { localStorage.setItem(CAT_KEY, JSON.stringify(next)); } catch { /* 이번만 */ } window.dispatchEvent(new Event("gsv:music-cats")); };
  const catLabel = (key: string) => cats.find((c) => c.key === key)?.label || key;
  const CATS: string[] = cats.map((c) => c.key);
  const [editCats, setEditCats] = useState(false);
  const [newCat, setNewCat] = useState("");
  const MY_CAT_KEY = "gongsil-music-mycat";
  const [myCat, setMyCat] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem(MY_CAT_KEY) || "{}"); } catch { return {}; } });
  const setCatOf = (id: string, cat: string) => setMyCat((v) => {
    const next = { ...v };
    if (cat) next[id] = cat; else delete next[id];
    try { localStorage.setItem(MY_CAT_KEY, JSON.stringify(next)); } catch { /* 저장 안 되면 이번만 */ }
    return next;
  });
  const [mineAll, setMineAll] = useState<LibItem[]>([]); // [내 음악] 탭에 보일 가져온 곡 (검색과 상관없이 전부)
  const loadMineAll = async () => { try { if (b) setMineAll(await b.lib.list({ kind: "audio", q: "" })); } catch { /* 없으면 빈 목록 */ } };
  useEffect(() => { loadMineAll(); }, [tabCtl]); // eslint-disable-line react-hooks/exhaustive-deps
  const [q, setQ] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const switchTab = (t: "lib" | "mine") => {
    setTab(t);
    try {
      localStorage.setItem("gsv:musicTab", t);
    } catch {}
  };
  const loadMine = async () => {
    if (!b) return;
    try {
      setMine(await b.lib.list({ kind: "audio", q }));
    } catch (e) {
      setMsg(errText(e));
      setMine([]);
    }
  };
  useEffect(() => {
    if (tab === "mine") loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const play = (id: string, url: string) => {
    audio.current?.pause();
    if (listen === id) return setListen("");
    const a = new Audio(url);
    a.volume = 0.6;
    a.play().catch(() => {});
    a.onended = () => setListen("");
    audio.current = a;
    setListen(id);
  };
  const pickLib = async (id: string, name: string, trim = false) => {
    if (choose) return choose({ kind: "lib", id, name });
    if (!b) return;
    setBusy(id);
    setMsg("");
    try {
      const r = await b.musicGet(project.dir, `bgm/lib/${id.slice(4)}.mp3`);
      (trim && onTrim ? onTrim : onPick)({ file: r.file, url: r.url, name });
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  const pickMine = async (it: LibItem, trim = false) => {
    if (choose) return choose({ kind: "mine", id: it.id, name: it.name });
    if (!b) return;
    setBusy(it.id);
    setMsg("");
    try {
      (trim && onTrim ? onTrim : onPick)(await b.musicUse(project.dir, it.id));
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  const fromPc = async () => {
    if (!b) return;
    const added = await b.lib.pick({ kinds: "audio" });
    if (added.length) {
      setQ("");
      await loadMine();
      setMsg(`${added.length}곡을 가져왔어요`);
    }
  };
  const openFolder = async () => {
    if (!b) return;
    await b.openPath(await b.lib.musicFolder());
  };
  // 무료 음악 사이트에서 받기 — 사이트를 브라우저로 열고, 창으로 돌아오면 다운로드 폴더에서 방금 받은 곡을 찾아 [넣기]로 (2026-10-19 사장님)
  //  픽사베이·유튜브 곡은 앱 목록에 담아 나눠 주지 않는다 (약관) — 대표님이 직접 받아 쓰는 것만
  const [dlSince, setDlSince] = useState(0);
  const [dlNew, setDlNew] = useState<{ path: string; name: string }[]>([]);
  const [dlDone, setDlDone] = useState<string[]>([]);
  const openSite = (url: string) => {
    const g = (window as unknown as { gongsilStudio?: { openInBrowser?: (u: string) => void } }).gongsilStudio;
    if (g?.openInBrowser) g.openInBrowser(url);
    else window.open(url, "_blank");
    setDlSince(Date.now());
  };
  useEffect(() => {
    if (!dlSince || !b?.lib.downloadsAudio) return;
    const look = () => b.lib.downloadsAudio!(dlSince).then((l) => setDlNew(l)).catch(() => {});
    look();
    const t = window.setInterval(look, 3000);
    window.addEventListener("focus", look);
    return () => { window.clearInterval(t); window.removeEventListener("focus", look); };
  }, [dlSince, b]);
  const addDl = async (f: { path: string; name: string }) => {
    if (!b?.lib.addDownloads) return;
    setBusy(f.path);
    try {
      const added = await b.lib.addDownloads([f.path]);
      setDlDone((v) => [...v, f.path]);
      await loadMine();
      setMsg(added.length ? `"${f.name.replace(/\.[^.]+$/, "")}"을 가져왔어요 — ${tabCtl ? "별을 누르면 [내 음악]에, [분류로 ▾]를 고르면 그 분류에 나와요" : "아래 [내 음악으로 ▾]에서 분류를 고르면 내 음악으로 옮겨져요"}` : "넣지 못했어요");
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };
  // 무료 사이트에서 받은 곡은 [넣기]를 누르지 않아도 저절로 가져온다 (2026-11-02 사장님)
  useEffect(() => {
    const next = dlNew.find((f) => !dlDone.includes(f.path));
    if (next && !busy) void addDl(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dlNew, dlDone, busy]);
  // 브루처럼 — 테두리 없는 줄, 동그란 미리듣기, 이름 아래 길이, 오른쪽 청록 [+] (2026-12-24 사장님)
  const row = (key: string, on: boolean, playBtn: React.ReactNode, body: React.ReactNode, right: React.ReactNode, dbl?: () => void, thumb?: string) => {
    const lit = on || rowHover === key || rowSel === key;
    return (
      <div key={key}
        onClick={(e) => { if ((e.target as HTMLElement).closest("button, select, input")) return; setRowSel(rowSel === key ? "" : key); }}
        onMouseEnter={() => setRowHover(key)} onMouseLeave={() => setRowHover((v) => (v === key ? "" : v))}
        onDoubleClick={(e) => { if (!dbl || (e.target as HTMLElement).closest("button")) return; dbl(); }} title={dbl ? "두 번 누르면 쓸 부분만 골라 넣어요" : undefined}
        style={{ position: "relative", display: "flex", alignItems: "center", gap: 12, padding: "9px 10px", borderRadius: 10, background: on ? "#123a40" : lit ? "#232327" : "transparent" }}>
        <span style={{ position: "relative", width: 38, height: 38, flexShrink: 0, borderRadius: "50%", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
          background: thumb ? `center / cover url(${thumb})` : "#77777e" }}>
          {playBtn}
        </span>
        {body}
        {right}
      </div>
    );
  };
  const playBtn = (id: string, url: string) => (
    <button type="button" onClick={() => play(id, url)} title="미리듣기"
      style={{ position: "absolute", inset: 0, border: 0, background: listen === id ? "rgba(0,0,0,.45)" : "rgba(0,0,0,.22)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon name={listen === id ? "pause" : "play"} size={16} />
    </button>
  );
  const nameDur = (name: string, dur?: number, tip?: string) => (
    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }} title={tip}>
      <span style={{ fontSize: 14.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
      <span style={{ fontSize: 12.5, color: C.sub }}>{dur ? fmtTime(dur, false) : ""}</span>
    </span>
  );
  const addBtn = (on: boolean, wait: boolean, onClick: () => void) => (
    <button type="button" onClick={onClick} disabled={wait} title={on ? "지금 쓰는 음악" : "넣기"}
      style={{ width: 30, height: 30, flexShrink: 0, borderRadius: 7, border: `1.5px solid ${C.accent}`, background: on ? C.accent : "transparent", color: on ? "#fff" : C.accent, cursor: wait ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, opacity: wait ? 0.5 : 1 }}>
      <Icon name={on ? "check" : "plus"} size={17} stroke={2.2} />
    </button>
  );

  return (
    <Side title={choose ? "배경 음악 고르기" : current ? "음악 바꾸기" : "배경 음악 넣기"} onClose={onClose}>
      {tabCtl && !choose && !current ? null /* 타임라인 편집은 [적용 범위] 줄 없음 (2026-12-25 사장님) */ : !choose && !current ? (
        <div style={{ display: "flex", alignItems: "center", padding: "16px 20px", borderBottom: `1px solid ${C.line}`, fontSize: 15 }}>
          <span style={{ flex: 1, fontWeight: 800 }}>적용 범위</span>
          <span style={{ color: C.text, fontWeight: 600 }}>{rangeText}</span>
        </div>
      ) : <div style={{ padding: "12px 14px", borderBottom: `1px solid ${C.line}`, fontSize: 14.5, lineHeight: 1.6 }}>
        {choose ? <>{current ? <>지금 고른 곡: <b>{current.name}</b><br /></> : null}아래에서 고르면 이 영상의 배경 음악이 돼요.</> : current ? <>지금 음악: <b>{current.name || "음악"}</b><br />아래에서 고르면 이 음악이 바뀌어요.</> : <>아래에서 고르면 <b>{rangeText}</b>에 음악이 깔려요.</>}
      </div>}
      {!tabCtl && <div style={{ display: "flex", borderBottom: `1px solid ${C.line}` }}>
        <button type="button" onClick={() => switchTab("lib")} style={tabBtn(tab === "lib")}>내 음악</button>
        <button type="button" onClick={() => switchTab("mine")} style={tabBtn(tab === "mine")}>음악 가져오기</button>
      </div>}
      {msg && <div style={{ padding: "10px 14px 0", color: msg.includes("넣었어요") ? C.sub : C.danger, fontSize: 14 }}>{msg}</div>}

      {tab === "lib" ? (
        <>
          <div style={{ padding: "12px 14px 0", display: "flex", gap: 6, flexWrap: "wrap" }}>
            {!tabCtl && <button type="button" onClick={() => setMood("즐겨찾기")} style={chip(mood === "즐겨찾기")}>★ 즐겨찾기{libFavs.length ? ` ${libFavs.length}` : ""}</button>}
            {!tabCtl && CATS.map((md) => <button key={md} type="button" onClick={() => setMood(md)} style={chip(mood === md)}>{catLabel(md)}</button>)}
            {tabCtl && <span style={{ flex: 1, alignSelf: "center", fontSize: 13, fontWeight: 700, color: C.text }}>{tabCtl === "fav" ? "내 음악" : catLabel(mood)}</span>}
            {tabCtl !== "fav" && <button type="button" onClick={() => setEditCats(!editCats)} title="분류 이름 바꾸기 · 순서 · 추가 · 빼기" style={{ ...chip(editCats), display: "inline-flex", alignItems: "center", gap: 4 }}><Icon name="pen" size={13} />분류 편집</button>}
          </div>
          {editCats && tabCtl !== "fav" && (
            <div style={{ margin: "10px 14px 0", padding: 10, borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card, display: "flex", flexDirection: "column", gap: 6 }}>
              {cats.map((c, i) => (
                <div key={c.key} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input value={c.label} onChange={(e) => setCats(cats.map((x) => (x.key === c.key ? { ...x, label: e.target.value.slice(0, 12) } : x)))}
                    style={{ flex: 1, minWidth: 0, height: 30, borderRadius: 6, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, padding: "0 8px", fontSize: 13.5, fontFamily: "inherit" }} />
                  <button type="button" title="위로" disabled={i === 0} onClick={() => { const n = [...cats]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setCats(n); }} style={{ width: 28, height: 28, border: 0, background: "transparent", color: i === 0 ? C.line2 : C.text, cursor: "pointer" }}>▲</button>
                  <button type="button" title="아래로" disabled={i === cats.length - 1} onClick={() => { const n = [...cats]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setCats(n); }} style={{ width: 28, height: 28, border: 0, background: "transparent", color: i === cats.length - 1 ? C.line2 : C.text, cursor: "pointer" }}>▼</button>
                  <button type="button" title="분류 빼기 (곡은 지워지지 않아요)" onClick={() => {
                    if (!window.confirm(`"${c.label}" 분류를 뺄까요? 곡은 지워지지 않아요.`)) return;
                    setCats(cats.filter((x) => x.key !== c.key));
                    for (const [id, k] of Object.entries(myCat)) if (k === c.key) setCatOf(id, "");
                    if (mood === c.key) setMood(cats.find((x) => x.key !== c.key)?.key || "즐겨찾기");
                  }} style={{ width: 28, height: 28, border: 0, background: "transparent", color: C.dim, cursor: "pointer" }}><Icon name="close" size={14} /></button>
                </div>
              ))}
              <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                <input value={newCat} onChange={(e) => setNewCat(e.target.value.slice(0, 12))} placeholder="새 분류 이름 (예: 매물 소개)"
                  onKeyDown={(e) => { if (e.key === "Enter") (e.currentTarget.nextSibling as HTMLButtonElement | null)?.click(); }}
                  style={{ flex: 1, minWidth: 0, height: 30, borderRadius: 6, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, padding: "0 8px", fontSize: 13.5, fontFamily: "inherit" }} />
                <Btn small onClick={() => {
                  const label = newCat.trim();
                  if (!label) return;
                  const key = cats.some((c) => c.key === label) ? `${label}-${Date.now().toString(36)}` : label;
                  setCats([...cats, { key, label }]); setNewCat(""); setMood(key);
                }}>+ 추가</Btn>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: C.dim }}>
                <span>이 PC 에만 저장돼요.</span>
                <button type="button" onClick={() => { if (window.confirm("분류를 처음 상태로 되돌릴까요?")) setCats(defaultCats); }} style={{ border: 0, background: "transparent", color: C.dim, cursor: "pointer", fontSize: 12, textDecoration: "underline" }}>처음대로</button>
              </div>
            </div>
          )}
          <div style={{ padding: "10px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
            {mood === "즐겨찾기" && !libFavs.length && !(tabCtl && mineAll.some((it) => it.fav)) && <div style={{ color: C.sub, fontSize: 14, padding: 6 }}>아직 즐겨찾기한 음악이 없어요. 곡 옆 ☆을 누르면 여기에 모여요.</div>}
            {MUSIC_PICKABLE.filter((t) => !hiddenLib.includes(t.id) && (mood === "즐겨찾기" ? libFavs.includes(t.id) : t.mood === mood)).map((t) =>
              row(
                t.id,
                current?.name === t.label,
                playBtn(t.id, `/reels-assets/bgm/lib/${t.id.slice(4)}.mp3`),
                nameDur(t.label, t.duration),
                <>
                  {tabCtl !== "fav" && (rowSel === t.id || rowHover === t.id) && <button type="button" title={tabCtl ? "목록에서 빼기" : "내 음악에서 빼기"} onClick={() => { saveHidden([...hiddenLib, t.id]); setRowSel(""); }} style={{ width: 26, height: 26, flexShrink: 0, border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Icon name="close" size={15} stroke={2} /></button>}
                  {(tabCtl || libFavs.includes(t.id) || rowSel === t.id || rowHover === t.id) && <button type="button" title={libFavs.includes(t.id) ? "즐겨찾기 빼기" : "즐겨찾기"} onClick={() => toggleLibFav(t.id)}
                    style={{ width: 28, height: 28, flexShrink: 0, border: 0, background: "transparent", color: libFavs.includes(t.id) ? "#facc15" : tabCtl ? C.dim : C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon name="star" size={17} stroke={libFavs.includes(t.id) ? 2.4 : 1.7} />
                  </button>}
                  {addBtn(current?.name === t.label, busy === t.id, () => pickLib(t.id, t.label))}
                </>,
                onTrim && !choose ? () => void pickLib(t.id, t.label, true) : undefined,
                t.thumb
              )
            )}
          </div>
          {(() => {
            const sent = mineAll.filter((it) => (mood === "즐겨찾기" ? it.fav && (Boolean(tabCtl) || myCat[it.id]) : myCat[it.id] === mood));
            if (!sent.length) return null;
            return (
              <div style={{ padding: "0 14px 10px", display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ fontSize: 12.5, color: C.dim, padding: "2px 2px 0" }}>가져온 음악</div>
                {sent.map((it) => {
                  const name = it.name.replace(/\.[^.]+$/, "");
                  const on = current?.name === name;
                  return row(
                    `my-${it.id}`,
                    on,
                    playBtn(it.id, it.url),
                    nameDur(name, it.duration, it.name),
                    <>
                      {tabCtl && <button type="button" title={it.fav ? "즐겨찾기 빼기" : "즐겨찾기"} onClick={async () => { await b?.lib.fav(it.id, !it.fav); void loadMineAll(); }}
                        style={{ width: 28, height: 28, flexShrink: 0, border: 0, background: "transparent", color: it.fav ? "#facc15" : C.dim, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="star" size={17} stroke={it.fav ? 2.4 : 1.7} /></button>}
                      {tabCtl !== "fav" && (rowSel === `my-${it.id}` || rowHover === `my-${it.id}`) && (
                        <button type="button" title={tabCtl ? "이 분류에서 빼기" : "내 음악에서 빼기"} onClick={() => { setCatOf(it.id, ""); setRowSel(""); }} style={{ width: 26, height: 26, flexShrink: 0, border: 0, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Icon name="close" size={15} stroke={2} /></button>
                      )}
                      {addBtn(on, busy === it.id, () => pickMine(it))}
                    </>,
                    onTrim && !choose ? () => void pickMine(it, true) : undefined
                  );
                })}
              </div>
            );
          })()}
          <div style={{ padding: "0 14px 16px", fontSize: 12.5, color: C.dim, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span>리얼티뮤직 — 공실뉴스가 만든 음악 · 마우스를 올리면 ✕가 나와요</span>
            {hiddenLib.length > 0 && <button type="button" onClick={() => saveHidden([])} style={{ border: 0, background: "transparent", color: C.sub, cursor: "pointer", fontSize: 12.5, textDecoration: "underline", padding: 0 }}>뺀 음악 {hiddenLib.length}곡 되돌리기</button>}
          </div>
        </>
      ) : (
        <>
          <div style={{ padding: "12px 14px 0", display: "flex", flexDirection: "column", gap: 8 }}>
            {/* 타임라인 편집은 [미디어 › 가져오기]에서 소리 파일을 가져온다 (2026-12-25 사장님 "PC에서 음악불러오기 필요 없음") */}
            {!tabCtl && <Btn primary onClick={fromPc} style={{ width: "100%" }}><Icon name="plus" size={18} />PC에서 음악 불러오기</Btn>}
            {/* 무료 음악 사이트 — 직접 받아서 넣기 */}
            <div style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>무료 음악 찾으러 가기</div>
              <div style={{ display: "flex", gap: 6 }}>
                <Btn small onClick={() => openSite("https://pixabay.com/music/")} style={{ flex: 1, justifyContent: "center" }}>픽사베이 음악</Btn>
                <Btn small onClick={() => openSite("https://studio.youtube.com/channel/UC/music")} style={{ flex: 1, justifyContent: "center" }}>유튜브 오디오 보관함</Btn>
                {/* 벤사운드 — 회원이 직접 받아 [내 음악]에 넣는다 (곡을 쓸 때 "Music: bensound.com" 출처 표기, 2026-11-02 사장님) */}
                <Btn small onClick={() => openSite("https://www.bensound.com/royalty-free-music")} style={{ flex: 1, justifyContent: "center" }}>벤사운드</Btn>
              </div>
              <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.6, marginTop: 8 }}>사이트에서 곡을 내려받고 이 창으로 돌아오면, 방금 받은 곡이 아래에 나와요. [넣기]를 누르면 아래 가져온 음악에 들어가요.<br />벤사운드 무료 곡은 영상 설명에 &quot;Music: bensound.com&quot;을 적어 주세요.</div>
              {dlSince > 0 && (b?.lib.downloadsAudio ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                  {!dlNew.length && <div style={{ fontSize: 13, color: C.dim }}>받은 곡을 기다리는 중… (다운로드 폴더)</div>}
                  {dlNew.map((f) => {
                    const done = dlDone.includes(f.path);
                    return (
                      <div key={f.path} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 700 }} title={f.name}>♪ {f.name}</span>
                        <Btn small primary={!done} disabled={done || busy === f.path} onClick={() => addDl(f)}>{done ? "넣음" : busy === f.path ? "넣는 중…" : "넣기"}</Btn>
                      </div>
                    );
                  })}
                </div>
              ) : <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>받은 곡은 {tabCtl ? "[미디어 › 가져오기]" : "위 [PC에서 음악 불러오기]"}로 다운로드 폴더에서 넣어 주세요.</div>)}
              <div style={{ fontSize: 12, color: C.dim, lineHeight: 1.6, marginTop: 8 }}>일부 곡은 유튜브 저작권 알림이 올 수 있어요. 그럴 땐 받은 곡의 라이선스 문구로 이의 제기하면 돼요.</div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && loadMine()} placeholder="음악 이름으로 찾기" style={{ ...input, height: 36, fontSize: 14 }} />
              <Btn small onClick={loadMine}><Icon name="search" size={16} /></Btn>
            </div>
          </div>
          <div style={{ padding: "10px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
            {mine === null ? (
              <div style={{ color: C.sub, fontSize: 14, padding: 6 }}>불러오는 중…</div>
            ) : mine.length && !mine.some((it) => !myCat[it.id]) ? (
              <div style={{ color: C.sub, fontSize: 14, padding: 6, lineHeight: 1.6 }}>{tabCtl ? "가져온 곡은 모두 분류에 넣었어요. 왼쪽 [음악]의 분류에서 볼 수 있어요." : "가져온 곡은 모두 내 음악으로 옮겼어요. [내 음악] 탭에서 분류별로 볼 수 있어요."}</div>
            ) : !mine.length ? (
              <div style={{ color: C.sub, fontSize: 14, padding: 6, lineHeight: 1.6 }}>{q ? "찾는 음악이 없어요." : tabCtl ? "아직 가져온 음악이 없어요. 무료 음악을 받거나 [미디어 › 가져오기]에서 넣어 주세요." : "아직 내 음악이 없어요. 위 [PC에서 음악 불러오기]를 눌러 주세요."}</div>
            ) : (
              mine.filter((it) => !myCat[it.id]).map((it) => {
                const name = it.name.replace(/\.[^.]+$/, "");
                const on = current?.name === name;
                return row(
                  it.id,
                  on,
                  playBtn(it.id, it.url),
                  nameDur(name, it.duration, it.name),
                  <>
                    <button type="button" title={it.fav ? "즐겨찾기 빼기" : "즐겨찾기"} onClick={async () => { await b?.lib.fav(it.id, !it.fav); loadMine(); }}
                      style={{ width: 28, height: 28, flexShrink: 0, border: 0, background: "transparent", color: it.fav ? "#facc15" : C.dim, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Icon name="star" size={17} stroke={it.fav ? 2.4 : 1.7} />
                    </button>
                    {addBtn(on, busy === it.id, () => pickMine(it))}
                    {/* 내 음악의 분류로 보내기 — 고르면 [내 음악] 그 분류에 함께 나온다 */}
                    <select value={myCat[it.id] || ""} title={tabCtl ? "분류에 넣기" : "내 음악으로 보내기"} onChange={(e) => { setCatOf(it.id, e.target.value); setMsg(e.target.value ? `"${name}"을 ${tabCtl ? "음악" : "내 음악"} › ${catLabel(e.target.value)}에 넣었어요` : `"${name}"을 ${tabCtl ? "분류" : "내 음악"}에서 뺐어요`); loadMineAll(); }}
                      style={{ height: 30, flexShrink: 0, borderRadius: 7, border: `1px solid ${myCat[it.id] ? C.accent : "#2e2e33"}`, background: "transparent", color: myCat[it.id] ? C.accent : C.text, fontSize: 12.5, fontWeight: 700, padding: "0 4px", cursor: "pointer" }}>
                      <option value="">{tabCtl ? "분류로 ▾" : "내 음악으로 ▾"}</option>
                      {CATS.map((c) => <option key={c} value={c}>{myCat[it.id] === c ? `✓ ${catLabel(c)}` : catLabel(c)}</option>)}
                    </select>
                    {(rowSel === it.id || rowHover === it.id) ? (
                      <button type="button" title="목록에서 삭제 (PC 파일은 그대로)" onClick={async () => { await b?.lib.remove(it.id); setRowSel(""); loadMine(); loadMineAll(); }} style={{ width: 26, height: 26, flexShrink: 0, border: 0, borderRadius: 13, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Icon name="close" size={15} stroke={2.2} /></button>
                    ) : <span style={{ width: 26, flexShrink: 0 }} />}
                  </>,
                  onTrim && !choose ? () => void pickMine(it, true) : undefined
                );
              })
            )}
          </div>
          <div style={{ padding: "0 14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
            <Hint>문서\(앱 폴더)\09 받은자료\BGM 폴더에 넣은 음악도 저절로 여기에 나와요. 음악은 PC에만 있고 올리지 않아요.</Hint>
            <Btn small onClick={openFolder}><Icon name="folder" size={16} />음악 폴더 열기</Btn>
          </div>
        </>
      )}
    </Side>
  );
}

/** Gemini 표시 (AI 성우가 Gemini API 로 만들어진다는 안내용) */
function GeminiMark({ size = 16 }: { size?: number }) {
  const id = React.useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="Gemini" style={{ flexShrink: 0 }}>
      <defs><linearGradient id={id} x1="0" y1="24" x2="24" y2="0"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#F0DCD6" /></linearGradient></defs>
      <path d="M12 0C12 6.63 17.37 12 24 12C17.37 12 12 17.37 12 24C12 17.37 6.63 12 0 12C6.63 12 12 6.63 12 0Z" fill={`url(#${id})`} />
    </svg>
  );
}
