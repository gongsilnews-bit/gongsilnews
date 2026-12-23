"use client";

// 오른쪽 칸 — 자료 고르기(즐겨찾기·내 자료(공실 사진 포함)·오픈자료·AI 사진, 2026-10-20 사장님) · AI 목소리 · 자막 서식 · 화면 비율 · 배경 음악
import { VoiceAvatar, koVoice } from "./voiceKo";
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { LibTag, Asset, Layer, LibItem, Project, ProjBins, Ratio, Fill, StockItem, Settings } from "./types";
import { AiImagesTab } from "./AiImages";
import { DRAG_MEDIA, blankDragImage, mediaDrag, RATIO_LABEL, RATIO_PICK, autoSubPosition, errText, videoBridge, fmtTime } from "./types";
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

export function Side({ title, onClose, children, footer, titleExtra, tabs }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; /** 제목 오른쪽 작은 단추들 */ titleExtra?: React.ReactNode; /** 제목 자리에 따로 그린 제목 — 있으면 제목 글 대신 (텍스트 칸: "텍스트 · 메인자막 · 클립 3", 2026-10-25 사장님) */ tabs?: React.ReactNode }) {
  return (
    <aside style={{ position: "relative", width: 380, flexShrink: 0, display: "flex", flexDirection: "column", background: C.panel, borderLeft: `1px solid ${C.line}`, fontFamily: FONT, color: C.text, minHeight: 0 }}>
      <div style={{ display: "flex", alignItems: "center", padding: "14px 16px", borderBottom: `1px solid ${C.line}` }}>
        {tabs ? <span style={{ flex: titleExtra ? undefined : 1, minWidth: 0, display: "flex" }}>{tabs}</span> : <span style={{ flex: titleExtra ? undefined : 1, fontSize: 17, fontWeight: 800, whiteSpace: "nowrap" }}>{title}</span>}
        {titleExtra && <span style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end", gap: 4, marginRight: 8 }}>{titleExtra}</span>}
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
const tabBtn = (on: boolean): React.CSSProperties => ({ flex: 1, height: 38, border: 0, borderBottom: `2px solid ${on ? C.sel : "transparent"}`, background: "transparent", color: on ? C.text : C.sub, fontSize: 14.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer" });
const chip = (on: boolean): React.CSSProperties => ({ height: 32, padding: "0 12px", borderRadius: 5, border: `1px solid ${on ? C.sel : C.line2}`, background: on ? C.sel : "transparent", color: on ? C.selText : C.sub, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" });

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

export function LibraryPanel({ project, canReplace, onPick, onClose, initialTab = "mine", overlay = false, target, aiClips, pro, onAiMake, onTrim, onBins, only }: { /** 프로젝트를 따로 뺀 칸 — "proj" = [프로젝트] 칸 (폴더), "all" = 사진·영상 칸 (모든 자료). 없으면 [이 프로젝트]·[전체] 전환 (2026-11-02 사장님) */ only?: "proj" | "all"; /** 프로젝트 폴더 저장 — 있으면 [이 프로젝트]·[전체] (2026-11-02 사장님) */ onBins?: (b: ProjBins) => void; /** 텍스트 편집 — 두 번 누르면 쓸 부분(사진은 길이) 고르는 창 (2026-10-25 사장님) */ onTrim?: (item: LibItem) => void; /** [AI 이미지·영상 제작] 열기 (2026-10-21 사장님: 사진·영상 쪽에서) */ onAiMake?: () => void; project: Project; canReplace: boolean; onPick: (item: LibItem, action: LibPickAction) => Promise<void> | void; onClose: () => void; initialTab?: string; overlay?: boolean; /** 고른 클립 — 무료 자료에서 [교체할 이미지]·찾기 낱말 */ target?: { thumb: string; text: string } | null; /** 타임라인 편집 (캡컷처럼) — 썸네일 ＋ 단추로 넣기, 넣기 단추·크게 보기 없음 */ pro?: { onPlus: (item: LibItem) => void | Promise<void>; /** 두 번 누르면 소스 모니터에 열기 (2026-10-25) */ onSource?: (item: LibItem) => void }; /** [AI 그림] 탭 — 클립별 AI 그림 (편집 화면에서만) */ aiClips?: { selected: string[]; ensureAsset: (item: LibItem) => Promise<Asset>; apply: (fn: (p: Project) => void) => void } }) {
  const b = videoBridge();
  const [tab, setTab] = useState(only === "proj" ? "mine" : initialTab === "drone" ? "free" : initialTab === "vacancy" || initialTab === "store" || initialTab === "ai" ? "mine" : initialTab);
  const [vacOn, setVacOn] = useState(initialTab === "vacancy"); // 내 자료 › [공실 사진]
  const [kind, setKind] = useState<"all" | "image" | "video">("all");
  const [fav, setFav] = useState(false);
  const [rec, setRec] = useState(false); // [녹화] — 녹화한 영상만 (2026-10-20 사장님)
  const [cap, setCap] = useState(false); // [캡쳐] — 유튜브 장면·화면 캡쳐만 (2026-12-17 사장님)
  const [aiOnly, setAiOnly] = useState(false); // [AI 그림] — 만든 AI 그림만 (문서\(앱 폴더)\AI그림, 2026-10-21 사장님)
  // 고르기 — 여러 개 골라 목록에서 빼기 (PC 파일은 그대로, 다시 불러오면 다시 보인다)
  const [selMode, setSelMode] = useState(false);
  const [chk, setChk] = useState<string[]>([]);
  const [q, setQ] = useState("");
  // 보기 — 사진으로 / 리스트로 (이 PC 에 기억) · 리스트 정렬 · 내 폴더 (2026-10-22 사장님)
  const [view, setViewS] = useState<"grid" | "list">(() => { try { return localStorage.getItem("gsv-lib-view") === "list" ? "list" : "grid"; } catch { return "grid"; } });
  const setView = (v: "grid" | "list") => { setViewS(v); try { localStorage.setItem("gsv-lib-view", v); } catch {} };
  const [sortBy, setSortBy] = useState<"date" | "name" | "dur">("date");
  const [tags, setTags] = useState<LibTag[]>([]);
  const [tag, setTag] = useState(""); // 고른 폴더 ("" = 전체) — 지금은 폴더를 숨겨서 늘 ""
  const [tagMenu, setTagMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [itemMenu, setItemMenu] = useState<{ ids: string[]; x: number; y: number } | null>(null);
  const [naming, setNaming] = useState<{ id: string; name: string } | null>(null); // 새 폴더 · 이름 바꾸기
  const [dropTag, setDropTag] = useState("");
  const loadTags = async () => { try { if (b?.lib.tags) setTags(await b.lib.tags()); } catch {} };
  const [items, setItems] = useState<LibItem[] | null>(null);
  // [이 프로젝트] · [전체] — 이 프로젝트에 넣은 것·영상에 쓴 것만 / 모든 자료. 폴더는 프로젝트 안에만 (프리미어의 빈처럼, 2026-11-02 사장님)
  const [scope, setScope] = useState<"proj" | "all">(only || (onBins ? "proj" : "all"));
  const [pf, setPf] = useState(""); // 들어가 있는 프로젝트 폴더 ("" = 이 프로젝트 전체)
  const binsRef = useRef<ProjBins>(project.bins || { folders: [], of: {} });
  binsRef.current = project.bins || binsRef.current;
  const bins = binsRef.current;
  const saveBins = (nb: ProjBins) => { binsRef.current = nb; onBins?.(nb); };
  const normP = (x?: string) => (x || "").replace(/\\/g, "/").toLowerCase();
  const usedPaths = useMemo(() => new Set([...Object.values(project.assets || {}).map((a) => normP(a.path)), ...(project.materials || []).map((m) => normP(m.path))].filter(Boolean)), [project.assets, project.materials]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const load = async () => {
    if (!b) return;
    setItems(null);
    try {
      setItems(await b.lib.list({ kind, fav: fav || tab === "fav", q, source: tab === "ai" || aiOnly ? "ai" : rec ? "record" : cap ? "capture" : "", ...(tag ? { tag } : {}) } as Parameters<typeof b.lib.list>[0]));
      void loadTags();
    } catch (e) {
      setMsg(errText(e));
      setItems([]);
    }
  };
  useEffect(() => {
    if (((tab === "mine" || tab === "fav") && !vacOn) || tab === "ai") load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, kind, fav, rec, cap, vacOn, aiOnly, tag]);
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
    const added = await b.lib.pick();
    if (added.length) {
      addProj(added.map((x) => x.id)); // 불러온 것은 이 프로젝트에 (들어가 있는 폴더가 있으면 그 폴더로)
      setTab("mine");
      setVacOn(false);
      await load();
      setPicked(added[0]);
    }
  };
  // 검색어가 없으면 부동산 영상에 어울리는 기본 자료를 보여 준다 (검색창은 비워 둔 채로, 2026-10-29 사장님)
  //  비디오는 "한국 건물 서울" (2026-10-29 사장님)
  const baseQ = (type: string) => (type === "video" ? "한국 건물 서울" : "아파트 인테리어");
  const searchStock = async (word?: string, type = stockType) => {
    if (type === "gphoto") { if (word !== undefined) setStockQ(word); return loadGphotos({ q: word ?? stockQ }); }
    const qq = (word ?? stockQ).trim() || baseQ(type);
    if (!b) return;
    if (word !== undefined) setStockQ(word);
    setBusy("찾는 중…");
    setStock(null);
    setMsg("");
    const orient = project.ratio === "9:16" || project.ratio === "4:5" ? "portrait" : project.ratio === "1:1" ? "square" : "landscape";
    try {
      // 전체 = 사진·영상을 함께 찾아 번갈아
      const kinds: ("photo" | "video")[] = type === "all" || type === "drone" ? ["video", "photo"] : [type];
      const rs = await Promise.all(kinds.map((k) => b.stock.search(qq, k, orient)));
      const bad = rs.find((r) => !r.success);
      const lists = rs.filter((r) => r.success).map((r) => r.items || []);
      const mixed: StockItem[] = [];
      for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i]) mixed.push(l[i]);
      if (!mixed.length && bad) setMsg(bad.error || "찾지 못했어요.");
      setStock(mixed);
    } catch (e) {
      setMsg(errText(e));
      setStock([]);
    }
    setBusy("");
  };
  // 무료 자료를 열면 — 클립 글의 첫 낱말("3개" 등)로 찾지 않고(엉뚱한 것이 나왔다) 기본 자료를 보여 준다 (2026-10-29 사장님)
  useEffect(() => {
    if (tab === "free" && stockType !== "drone" && !stock && !busy) void searchStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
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
  const shown = items && projOn ? items.filter((it) => inProj(it) && (!pf || bins.of[it.id] === pf)) : items;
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
    setBusy("폴더의 사진·영상을 불러오는 중…");
    try {
      const r = await b.lib.pickDir();
      if (r) {
        if (!r.items.length) setMsg(`"${r.name}" 폴더에 사진·영상이 없어요.`);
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
  const drop = async (ids: string[]) => {
    if (!b || !ids.length) return;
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
  useEffect(() => {
    if (tab !== "mine" || !picked) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "Delete" || t?.closest?.("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      e.stopPropagation();
      if (projOn) dropProj([picked.id]); else void drop([picked.id]);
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
            await pro.onPlus(got);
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
                onClick={() => { if (picking) return setChk((v) => (v.includes(it.id) ? v.filter((x) => x !== it.id) : [...v, it.id])); setInlineId(it.id); setPicked(it); }}
                onDoubleClick={() => (pro ? pro.onSource?.(it) : onTrim?.(it))}
                onContextMenu={(e) => { e.preventDefault(); if (FOLDERS) setItemMenu({ ids: picking && chk.includes(it.id) ? chk : [it.id], x: e.clientX, y: e.clientY }); }}
                onMouseEnter={(e) => setHover({ item: it, y: (e.currentTarget as HTMLElement).getBoundingClientRect().top })} onMouseLeave={() => setHover(null)} // 크게 보기 (사진 보기와 같게)
                onDragStart={(e) => { setHover(null); e.dataTransfer.setData(DRAG_MEDIA, JSON.stringify({ lib: it, ...(picking && chk.includes(it.id) ? { ids: chk } : {}) })); e.dataTransfer.effectAllowed = "copy"; if (pro) { blankDragImage(e); Object.assign(mediaDrag, { len: it.kind === "video" ? it.duration || 3 : it.kind === "audio" ? it.duration || 5 : 3, name: it.name, thumb: it.thumb }); } }}
                onDragEnd={() => { mediaDrag.len = 0; }}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 6px", borderRadius: 6, cursor: "pointer", background: on ? "rgba(59,130,246,0.16)" : "transparent", border: `1px solid ${on ? C.accent : "transparent"}` }}>
                {picking && <span style={{ width: 16, height: 16, borderRadius: 3, border: `2px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", flexShrink: 0 }} />}
                <span style={{ width: 54, height: 34, borderRadius: 3, overflow: "hidden", background: "#000", flexShrink: 0 }}>{it.thumb && <img src={it.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.name}</span>
                <span style={{ width: 50, fontSize: 12, color: C.sub }}>{it.kind === "video" ? (it.duration ? fmtTime(it.duration, false) : "영상") : "사진"}</span>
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
  const grid = (list: (LibItem | StockItem)[], onClick: (x: LibItem | StockItem) => void) => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "10px 14px" }}>
      {list.map((it) => {
        const on = picked && "ready" in it && picked.id === it.id;
        const dur = "duration" in it && it.duration ? it.duration : 0;
        return (
          <React.Fragment key={it.id}>
          <button type="button" onClick={() => {
            if (picking && "ready" in it) return setChk((v) => (v.includes(it.id) ? v.filter((x) => x !== it.id) : [...v, it.id]));
            if ("ready" in it) setInlineId(it.id);
            onClick(it);
          }} onDoubleClick={() => { if ("ready" in it) { if (pro) pro.onSource?.(it); else onTrim?.(it); } }} onMouseEnter={(e) => setHover({ item: it, y: (e.currentTarget as HTMLElement).getBoundingClientRect().top })} onMouseLeave={() => setHover(null)}
            onContextMenu={(e) => { if (!FOLDERS || !("ready" in it) || tab !== "mine") return; e.preventDefault(); setItemMenu({ ids: picking && chk.includes(it.id) ? chk : [it.id], x: e.clientX, y: e.clientY }); }}
            draggable title="눌러서 고르기 · 클립 목록이나 미리보기로 끌어다 놓기"
            onDragStart={(e) => {
              setHover(null);
              e.dataTransfer.setData(DRAG_MEDIA, JSON.stringify("ready" in it ? { lib: it, ...(picking && chk.includes(it.id) ? { ids: chk } : {}) } : { stock: it }));
              e.dataTransfer.effectAllowed = "copy";
              // 타임라인 편집 — 큰 그림 대신 타임라인에 길이만큼 자리 (2026-10-25)
              if (pro) { blankDragImage(e); Object.assign(mediaDrag, { len: it.kind === "video" ? ("duration" in it && it.duration) || 3 : 3, name: "name" in it ? it.name : "", thumb: it.thumb }); }
            }}
            onDragEnd={() => { mediaDrag.len = 0; }}
            style={{ position: "relative", aspectRatio: "16 / 10", padding: 0, borderRadius: 4, overflow: "hidden", border: `2px solid ${(picking ? chk.includes(it.id) : on) ? C.accent : "transparent"}`, background: "#000", cursor: "pointer" }}>
            {picking && "ready" in it && (
              <span style={{ position: "absolute", left: 5, top: 5, zIndex: 1, width: 22, height: 22, borderRadius: 4, border: `2px solid ${chk.includes(it.id) ? C.accent : "#fff"}`, background: chk.includes(it.id) ? C.accent : "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                {chk.includes(it.id) && <Icon name="check" size={15} stroke={2.6} />}
              </span>
            )}
            {it.thumb ? <img src={it.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <span style={{ color: C.dim, fontSize: 12 }}>준비 중</span>}
            {/* 마우스를 올리면 왼쪽 위 ✕ — 목록에서 빼기 */}
            {tab === "mine" && !picking && "ready" in it && hover?.item.id === it.id && (
              <span role="button" title={projOn ? "이 프로젝트에서 빼기 ([전체]·PC 파일은 그대로)" : "목록에서 빼기 (PC 파일은 그대로)"} draggable={false}
                onClick={(e) => { e.stopPropagation(); if (projOn) dropProj([it.id]); else void drop([it.id]); }}
                style={{ position: "absolute", left: 4, top: 4, zIndex: 1, width: 26, height: 26, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.6)", color: "#fff", cursor: "pointer" }}>
                <Icon name="close" size={15} stroke={2.2} />
              </span>
            )}
            {it.kind === "video" && <span style={{ position: "absolute", left: 6, bottom: 5, fontSize: 12, fontWeight: 700, color: "#fff", background: "rgba(0,0,0,0.6)", padding: "1px 5px", borderRadius: 3 }}>{dur ? fmtTime(dur, false) : "영상"}</span>}
            {pro && plusBtn(it)}
            {"fav" in it && (
              <span role="button" title={it.fav ? "즐겨찾기 빼기" : "즐겨찾기"} draggable={false}
                onClick={async (e) => {
                  e.stopPropagation();
                  const fav = !it.fav;
                  await b?.lib.fav(it.id, fav);
                  if (picked && picked.id === it.id) setPicked({ ...picked, fav });
                  load();
                }}
                style={{ position: "absolute", right: 4, top: 4, width: 26, height: 26, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.45)", color: it.fav ? "#FACC15" : "#fff", cursor: "pointer" }}>
                <svg width={16} height={16} viewBox="0 0 24 24" fill={it.fav ? "#FACC15" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z" /></svg>
              </span>
            )}
          </button>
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
      {only !== "proj" && <div style={{ display: "flex", borderBottom: `1px solid ${C.line}` }}>
        {/* [AI 사진] 탭은 뺐다 (2026-10-21 사장님: AI 편집 화면 편집판과 겹친다) — 만든 AI 그림은 내 자료 › AI 그림 */}
        {[["fav", "즐겨찾기"], ["mine", "내 자료"], ["free", "오픈자료"]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setTab(k); setMsg(""); }} style={tabBtn(tab === k)}>{l}</button>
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
            <div style={{ display: "flex", gap: 6 }}>
              <Btn primary onClick={fromPc} style={{ flex: 1 }}><Icon name="plus" size={18} />PC에서 불러오기</Btn>
              {onBins && only !== "all" && tab === "mine" && b?.lib.pickDir && <Btn onClick={() => void fromDir()} title="PC 폴더를 통째로 — 그 이름으로 이 프로젝트에 폴더가 생겨요 (PC 파일은 그대로)"><Icon name="folder" size={16} />폴더째</Btn>}
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
              {(["all", "image", "video"] as const).map((k) => <button key={k} type="button" onClick={() => { setKind(k); setVacOn(false); }} style={chip(kind === k && !vacOn)}>{k === "all" ? "전체" : k === "image" ? "사진" : "영상"}</button>)}
              {tab === "mine" && only !== "proj" && <button type="button" onClick={() => { setVacOn(!vacOn); setRec(false); setCap(false); setAiOnly(false); }} style={chip(vacOn)} title="내 공실의 등록 사진 · 공실열람 검증·지도·로드뷰 화면">공실 사진</button>}
              {tab === "mine" && <button type="button" onClick={() => { setRec(vacOn ? true : !rec); setCap(false); setAiOnly(false); setVacOn(false); }} style={chip(rec && !vacOn)} title="강의·화면·카메라로 녹화한 영상만 (앱\07 녹화파일\강의영상)">녹화</button>}
              {tab === "mine" && <button type="button" onClick={() => { setCap(vacOn ? true : !cap); setRec(false); setAiOnly(false); setVacOn(false); }} style={chip(cap && !vacOn)} title="유튜브에서 [캡쳐]한 장면 · 화면캡처 사진 (07 녹화파일\화면캡쳐) — 출처가 함께 붙어요">캡쳐</button>}
              {tab === "mine" && <button type="button" onClick={() => { setAiOnly(vacOn ? true : !aiOnly); setRec(false); setCap(false); setVacOn(false); }} style={chip(aiOnly && !vacOn)} title="만든 AI 그림만 (문서\(앱 폴더)\08 AI생성물\AI이미지)">AI 그림</button>}
              <span style={{ flex: 1 }} />
              <button type="button" onClick={() => { setSelMode(!selMode); setChk([]); setPicked(null); }} style={chip(selMode)} title="여러 개 골라 목록에서 빼기">{selMode ? "선택 끝" : "선택"}</button>
              {(binMode ? projOn : FOLDERS && tab === "mine" && b?.lib.tagAdd) && (
                <button type="button" title={binMode ? "이 프로젝트에 새 폴더" : "새 폴더"} onClick={() => { setTag(""); setPf(""); setNaming({ id: "", name: "" }); }}
                  style={{ width: 30, height: 28, border: `1px solid ${C.line2}`, borderRadius: 6, background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><path d="M12 11v5M9.5 13.5h5" /></svg>
                </button>
              )}
              {/* 사진으로 / 리스트로 */}
              <span style={{ display: "flex", border: `1px solid ${C.line2}`, borderRadius: 6, overflow: "hidden" }}>
                {(["grid", "list"] as const).map((v) => (
                  <button key={v} type="button" title={v === "grid" ? "사진으로 보기" : "리스트로 보기"} onClick={() => setView(v)}
                    style={{ width: 30, height: 28, border: 0, background: view === v ? C.accentDim : "transparent", color: view === v ? C.text : C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{v === "grid" ? <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /> : <path d="M4 6h16M4 12h16M4 18h16" />}</svg>
                  </button>
                ))}
              </span>
            </div>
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
            ) : (
              <>
                <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                  <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} placeholder="파일 이름으로 찾기" style={{ ...input, height: 36, fontSize: 14 }} />
                  <Btn small onClick={load}><Icon name="search" size={16} /></Btn>
                </div>
                <div style={{ fontSize: 12.5, color: C.dim, marginTop: 8, lineHeight: 1.5 }}>{tab === "fav" ? "★ 를 누른 사진·영상이 모여요 (내 자료·오픈자료·AI 사진)." : projOn ? "이 영상에 불러오거나 쓴 사진·영상만 모여요. 폴더로 나누려면 폴더 위로 끌어다 놓거나 오른쪽 클릭하세요." : onBins && tab === "mine" ? (only === "all" ? "지금까지 불러온 모든 사진·영상이에요. 오른쪽 클릭으로 [프로젝트]에 넣을 수 있어요." : "지금까지 불러온 모든 사진·영상이에요. 오른쪽 클릭으로 이 프로젝트에 넣을 수 있어요.") : "앱로 만든 사진·영상과 불러온 파일이 자동으로 모여요."}</div>
              </>
            )}
          </div>
          {folderRows()}
          {vacOn && tab === "mine" && !vac ? null : shown === null ? <div style={{ padding: 20, color: C.sub, fontSize: 14 }}>불러오는 중…</div> : shown.length ? (view === "list" ? listView(shown) : grid(shown, (x) => setPicked(x as LibItem))) : <div style={{ padding: 20, color: C.sub, fontSize: 14, lineHeight: 1.6 }}>{tab === "fav" ? "아직 즐겨찾기가 없어요. 사진·영상 오른쪽 위 ☆ 를 눌러 주세요." : projOn && pf ? "이 폴더는 비어 있어요. 사진·영상을 폴더 이름 위로 끌어다 놓거나, 오른쪽 클릭해서 넣어 주세요." : projOn ? <>이 프로젝트에 아직 사진·영상이 없어요.<br />[PC에서 불러오기]·[폴더째]로 불러오거나, {only ? "[사진·영상]" : "[전체]"}에서 오른쪽 클릭해서 넣어 주세요.</> : "아직 자료가 없어요. [PC에서 불러오기]를 눌러 주세요."}</div>}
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
          <div style={{ display: "flex", borderBottom: `1px solid ${C.line}`, marginTop: 8 }}>
            {(["photo", "video"] as const).map((k) => <button key={k} type="button" onClick={() => { setStockType(k); void searchStock(undefined, k); }} style={tabBtn(stockType === k)}>{k === "photo" ? "이미지" : "비디오"}</button>)}
            <button type="button" onClick={() => void openDrones()} title="공실뉴스가 직접 찍은 드론 영상" style={{ ...tabBtn(stockType === "drone"), whiteSpace: "nowrap" }}>공실뉴스 드론</button>
            <button type="button" onClick={openGphotos} title="공실뉴스가 직접 찍은 사진" style={{ ...tabBtn(stockType === "gphoto"), whiteSpace: "nowrap" }}>공실뉴스 사진</button>
          </div>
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
  return g?.ai ? { ...g.ai, open: g.openAiConnect } : null;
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

/* ── 메인자막 (자막 서식) ── */
export function SubtitlePanel({ settings, onChange, onPreset, onClose, clip, onSubText, range, anim, pxPer100, ratio, kfEl, kindTabs, onDetach, newsEl, newsCount, newsTop, newsLook, lines }: {
  /** 줄 수 — 메인자막 한 화면 1줄·2줄 (일반 자막·뉴스 자막 같이, 2026-12-23 사장님) */
  lines?: { v: 1 | 2; set: (n: 1 | 2) => void };
  /** [기본] 맨 위 — 녹화 창과 같은 뉴스 자막 칸 (켜기·줄 수·이름표·배경, 2026-12-23) */
  newsTop?: React.ReactNode;
  /** 뉴스 자막이 켜져 있으면 — 글자 모양 칸이 고른 곳(자막·이름표)을 고친다 */
  newsLook?: { look: TextLook; onLook: (patch: TextLook) => void; onPreset: (look: SubLook) => void; pxPer100: number };
  /** 디자인 › [뉴스 자막] — 녹화와 같은 뉴스 자막 (2026-12-23) */
  newsEl?: React.ReactNode;
  newsCount?: number;
  /** 제목 아래 [메인자막][텍스트] 탭 */
  kindTabs?: React.ReactNode;
  /** 이 클립 자막을 같은 모양의 텍스트로 떼어 내기 (2026-10-25 사장님) */
  onDetach?: (clipId: string) => void;
  /** 이 클립 메인자막 키프레임 칸 (2026-10-20) */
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
  clip?: { id: string; n: number; text: string; custom: boolean } | null;
  onSubText?: (clipId: string, text: string | null) => void;
  /** 적용 범위 — all: 전체 클립 / sel: 고른 클립만 (selCount 개). style = 지금 보여 줄 서식 */
  range?: { mode: "all" | "sel"; selCount: number; own: number; style: Settings["subtitle"]; onMode: (m: "all" | "sel") => void; onReset: () => void };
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
            <span style={{ ...label, flex: 1 }}>이 클립 자막 <span style={{ color: C.sub, fontWeight: 600 }}>· 클립 {clip.n}</span></span>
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
    <TextTabs title="메인자막" kind="sub" kindTabs={kindTabs} onClose={onClose} basicTop={top} anim={anim} posEl={newsLook ? undefined : posEl} sample={draft} newsEl={newsEl} newsCount={newsCount}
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
            {b("applyAll", newsLook ? true : range.mode === "all", true, "전체 클립 적용", `바꾸는 서식·애니메이션을 영상 전체 자막에${range.own > 0 ? ` (따로 바꾼 클립 ${range.own}개는 바꾼 항목만 그대로)` : ""}`, () => range.onMode("all"))}
            {b("applySel", !newsLook && range.mode === "sel", !newsLook && range.selCount > 0, `선택 클립 적용 (${range.selCount})`, newsLook ? "뉴스 자막은 영상 전체가 같은 모양이에요" : range.selCount ? `고른 클립 ${range.selCount}개에만` : "클립을 먼저 골라 주세요 (카드 왼쪽 네모 칸)", () => range.onMode("sel"))}
            <button type="button" onClick={range.onReset} disabled={Boolean(newsLook) || range.mode !== "sel"} title="고른 클립을 전체 서식으로 (되돌리기)"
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
export function MusicPanel({ project, current, rangeText, onPick, onClose, choose, onTrim }: { /** 두 번 누르면 쓸 부분 고르는 창 (2026-10-25 사장님) */ onTrim?: (m: { file: string; url: string; name: string }) => void; project: Project; current: Layer | null; rangeText: string; onPick: (m: { file: string; url: string; name: string }) => void; onClose: () => void; /** 고르기만 (텍스트로 영상 — 프로젝트가 아직 없어 받지 않는다, 2026-10-20) */ choose?: (c: { kind: "lib" | "mine"; id: string; name: string }) => void }) {
  const b = videoBridge();
  const [tab, setTab] = useState<"lib" | "mine">(() => {
    try {
      return localStorage.getItem("gsv:musicTab") === "mine" ? "mine" : "lib";
    } catch {
      return "lib";
    }
  });
  const [mood, setMood] = useState<string>(MUSIC_MOODS[0]);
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
  const setCats = (next: Cat[]) => { setCatsState(next); try { localStorage.setItem(CAT_KEY, JSON.stringify(next)); } catch { /* 이번만 */ } };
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
  useEffect(() => { loadMineAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
      setMsg(added.length ? `"${f.name.replace(/\.[^.]+$/, "")}"을 가져왔어요 — 아래 [내 음악으로 ▾]에서 분류를 고르면 내 음악으로 옮겨져요` : "넣지 못했어요");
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
  const row = (key: string, on: boolean, playBtn: React.ReactNode, body: React.ReactNode, right: React.ReactNode, dbl?: () => void, thumb?: string) => (
    <div key={key}
      onClick={(e) => { if ((e.target as HTMLElement).closest("button, select, input")) return; setRowSel(rowSel === key ? "" : key); }}
      onMouseEnter={() => setRowHover(key)} onMouseLeave={() => setRowHover((v) => (v === key ? "" : v))}
      onDoubleClick={(e) => { if (!dbl || (e.target as HTMLElement).closest("button")) return; dbl(); }} title={dbl ? "두 번 누르면 쓸 부분만 골라 넣어요" : undefined} style={{ position: "relative", display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 6, border: `1px solid ${on ? C.accent : C.line}`, background: C.card }}>
      {/* 앞에 음악 표지 — 인스타 음악처럼, 미리듣기 단추를 표지 위에 겹친다 (2026-11-02 사장님) */}
      <span style={{ position: "relative", width: 40, height: 40, flexShrink: 0, borderRadius: 6, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,.55)",
        background: thumb ? `center / cover url(${thumb})` : on ? C.accent : "linear-gradient(135deg, #4f46e5, #0ea5e9)", boxShadow: on ? `inset 0 0 0 2px ${C.accent}` : "inset 0 0 0 1px rgba(255,255,255,.12)" }}>
        {!thumb && <Icon name="music" size={20} />}
        {playBtn}
      </span>
      {body}
      {right}
    </div>
  );
  const playBtn = (id: string, url: string) => (
    <button type="button" onClick={() => play(id, url)} title="미리듣기"
      style={{ position: "absolute", inset: 0, border: 0, background: listen === id ? "rgba(0,0,0,.45)" : "rgba(0,0,0,.18)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon name={listen === id ? "pause" : "play"} size={17} />
    </button>
  );

  return (
    <Side title={choose ? "배경 음악 고르기" : current ? "음악 바꾸기" : "배경 음악 넣기"} onClose={onClose}>
      <div style={{ padding: "12px 14px", borderBottom: `1px solid ${C.line}`, fontSize: 14.5, lineHeight: 1.6 }}>
        {choose ? <>{current ? <>지금 고른 곡: <b>{current.name}</b><br /></> : null}아래에서 고르면 이 영상의 배경 음악이 돼요.</> : current ? <>지금 음악: <b>{current.name || "음악"}</b><br />아래에서 고르면 이 음악이 바뀌어요.</> : <>아래에서 고르면 <b>{rangeText}</b>에 음악이 깔려요.</>}
      </div>
      <div style={{ display: "flex", borderBottom: `1px solid ${C.line}` }}>
        <button type="button" onClick={() => switchTab("lib")} style={tabBtn(tab === "lib")}>내 음악</button>
        <button type="button" onClick={() => switchTab("mine")} style={tabBtn(tab === "mine")}>음악 가져오기</button>
      </div>
      {msg && <div style={{ padding: "10px 14px 0", color: msg.includes("넣었어요") ? C.sub : C.danger, fontSize: 14 }}>{msg}</div>}

      {tab === "lib" ? (
        <>
          <div style={{ padding: "12px 14px 0", display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" onClick={() => setMood("즐겨찾기")} style={chip(mood === "즐겨찾기")}>★ 즐겨찾기{libFavs.length ? ` ${libFavs.length}` : ""}</button>
            {CATS.map((md) => <button key={md} type="button" onClick={() => setMood(md)} style={chip(mood === md)}>{catLabel(md)}</button>)}
            <button type="button" onClick={() => setEditCats(!editCats)} title="분류 이름 바꾸기 · 순서 · 추가 · 빼기" style={{ ...chip(editCats), display: "inline-flex", alignItems: "center", gap: 4 }}><Icon name="pen" size={13} />분류 편집</button>
          </div>
          {editCats && (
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
          <div style={{ padding: "10px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
            {mood === "즐겨찾기" && !libFavs.length && <div style={{ color: C.sub, fontSize: 14, padding: 6 }}>아직 즐겨찾기한 음악이 없어요. 곡 옆 ☆을 누르면 여기에 모여요.</div>}
            {MUSIC_PICKABLE.filter((t) => !hiddenLib.includes(t.id) && (mood === "즐겨찾기" ? libFavs.includes(t.id) : t.mood === mood)).map((t) =>
              row(
                t.id,
                current?.name === t.label,
                playBtn(t.id, `/reels-assets/bgm/lib/${t.id.slice(4)}.mp3`),
                <span style={{ flex: 1, fontSize: 15, fontWeight: 700 }}>{t.label}</span>,
                <>
                  <span style={{ fontSize: 13, color: C.dim }}>{fmtTime(t.duration, false)}</span>
                  <button type="button" title={libFavs.includes(t.id) ? "즐겨찾기 빼기" : "즐겨찾기"} onClick={() => toggleLibFav(t.id)}
                    style={{ width: 30, height: 30, flexShrink: 0, border: 0, background: "transparent", color: libFavs.includes(t.id) ? "#facc15" : C.dim, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon name="star" size={16} stroke={libFavs.includes(t.id) ? 2.4 : 1.6} />
                  </button>
                  <Btn small primary={current?.name === t.label} onClick={() => pickLib(t.id, t.label)} disabled={busy === t.id}>{busy === t.id ? "받는 중…" : current?.name === t.label ? "선택됨" : "선택"}</Btn>
                  {(rowSel === t.id || rowHover === t.id) ? <button type="button" title="내 음악에서 빼기" onClick={() => { saveHidden([...hiddenLib, t.id]); setRowSel(""); }} style={{ width: 26, height: 26, flexShrink: 0, border: 0, borderRadius: 13, background: "rgba(0,0,0,0.6)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Icon name="close" size={15} stroke={2.2} /></button> : <span style={{ width: 26, flexShrink: 0 }} />}
                </>,
                onTrim && !choose ? () => void pickLib(t.id, t.label, true) : undefined,
                t.thumb
              )
            )}
          </div>
          {(() => {
            const sent = mineAll.filter((it) => (mood === "즐겨찾기" ? it.fav && myCat[it.id] : myCat[it.id] === mood));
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
                    <span style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={it.name}>{name}</span>,
                    <>
                      <span style={{ fontSize: 13, color: C.dim, flexShrink: 0 }}>{it.duration ? fmtTime(it.duration, false) : ""}</span>
                      <Btn small primary={on} onClick={() => pickMine(it)} disabled={busy === it.id}>{busy === it.id ? "넣는 중…" : on ? "선택됨" : "선택"}</Btn>
                      {(rowSel === `my-${it.id}` || rowHover === `my-${it.id}`) ? (
                        <button type="button" title="내 음악에서 빼기" onClick={() => { setCatOf(it.id, ""); setRowSel(""); }} style={{ width: 26, height: 26, flexShrink: 0, border: 0, borderRadius: 13, background: "rgba(0,0,0,0.6)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Icon name="close" size={15} stroke={2.2} /></button>
                    ) : <span style={{ width: 26, flexShrink: 0 }} />}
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
            <Btn primary onClick={fromPc} style={{ width: "100%" }}><Icon name="plus" size={18} />PC에서 음악 불러오기</Btn>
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
              ) : <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>받은 곡은 위 [PC에서 음악 불러오기]로 다운로드 폴더에서 넣어 주세요.</div>)}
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
              <div style={{ color: C.sub, fontSize: 14, padding: 6, lineHeight: 1.6 }}>가져온 곡은 모두 내 음악으로 옮겼어요. [내 음악] 탭에서 분류별로 볼 수 있어요.</div>
            ) : !mine.length ? (
              <div style={{ color: C.sub, fontSize: 14, padding: 6, lineHeight: 1.6 }}>{q ? "찾는 음악이 없어요." : "아직 내 음악이 없어요. 위 [PC에서 음악 불러오기]를 눌러 주세요."}</div>
            ) : (
              mine.filter((it) => !myCat[it.id]).map((it) => {
                const name = it.name.replace(/\.[^.]+$/, "");
                const on = current?.name === name;
                return row(
                  it.id,
                  on,
                  playBtn(it.id, it.url),
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={it.name}>{name}</span>,
                  <>
                    <span style={{ fontSize: 13, color: C.dim, flexShrink: 0 }}>{it.duration ? fmtTime(it.duration, false) : ""}</span>
                    <button type="button" title={it.fav ? "즐겨찾기 빼기" : "즐겨찾기"} onClick={async () => { await b?.lib.fav(it.id, !it.fav); loadMine(); }}
                      style={{ width: 30, height: 30, flexShrink: 0, border: 0, background: "transparent", color: it.fav ? C.text : C.dim, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Icon name="star" size={16} stroke={it.fav ? 2.4 : 1.6} />
                    </button>
                    <Btn small primary={on} onClick={() => pickMine(it)} disabled={busy === it.id}>{busy === it.id ? "넣는 중…" : on ? "선택됨" : "선택"}</Btn>
                    {/* 내 음악의 분류로 보내기 — 고르면 [내 음악] 그 분류에 함께 나온다 */}
                    <select value={myCat[it.id] || ""} title="내 음악으로 보내기" onChange={(e) => { setCatOf(it.id, e.target.value); setMsg(e.target.value ? `"${name}"을 내 음악 › ${catLabel(e.target.value)}에 넣었어요` : `"${name}"을 내 음악에서 뺐어요`); loadMineAll(); }}
                      style={{ height: 30, flexShrink: 0, borderRadius: 6, border: `1px solid ${myCat[it.id] ? C.accent : C.line2}`, background: C.card, color: myCat[it.id] ? C.accent : C.text, fontSize: 12.5, fontWeight: 700, padding: "0 4px", cursor: "pointer" }}>
                      <option value="">내 음악으로 ▾</option>
                      {CATS.map((c) => <option key={c} value={c}>{myCat[it.id] === c ? `✓ ${catLabel(c)}` : catLabel(c)}</option>)}
                    </select>
                    {(rowSel === it.id || rowHover === it.id) ? (
                      <button type="button" title="목록에서 삭제 (PC 파일은 그대로)" onClick={async () => { await b?.lib.remove(it.id); setRowSel(""); loadMine(); loadMineAll(); }} style={{ width: 26, height: 26, flexShrink: 0, border: 0, borderRadius: 13, background: "rgba(0,0,0,0.6)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Icon name="close" size={15} stroke={2.2} /></button>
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
