"use client";
/**
 * ✦ 대화로 만들기 — ① 대본 화면 (2026-12-22 사장님 "주제를 정하고 대본이 나오는 것부터 챗GPT와 같이 계속 대화", "수정사항도 대화로")
 *  왼쪽: 대화 (회원 ↔ 회원 PC 의 Claude Code, 같은 대화를 이어 감) · 오른쪽: 지금 결과 [대본 | 영상] — 가운데 경계를 끌어 넓이를 바꾼다
 *  만드는 동안: AI 가 하는 일을 한 줄씩 쌓고, AI 가 찍어 보는 장면을 바로 보여 준다 ("너 같이 계속 만들고 있는 것을 실시간으로")
 *  AI 가 답 끝에 단 표시대로 앱이 한다: 대본 칸 바꾸기 · 성우 목소리 · 찾은 영상 목록 · 하이퍼프레임스로 굽기 (06 완성영상)
 */
import React, { useEffect, useRef, useState } from "react";
import { paras, sceneId, type ChatFind, type ChatMsg, type FreeTrack, type Project } from "../projects";
import { aiList, cancelAi, chatAi, runAi, desktop, isCancelled, type AiConn, type AiProgress } from "../ai";
import { chatGuide, guideUpdate, GUIDE_V, FILM_V, readChat, liveText, CHAT_FONTS } from "../chat";
import { filmIn, filmLists, filmPickPrompt, filmWanted, readFilmPick, filmOf, isShort } from "../film";
import { sentencesOf } from "../autoBuild";
import { guideLabel, type Recipe } from "../recipe";
import { reloadRecipes } from "./useRecipes";
import { STUDIO_VOICES } from "@/lib/studio-video/voices";
import { lastVoice, saveLastVoice } from "@/components/admin/studio-video/voiceMemory";
import { VoicePanel } from "@/components/admin/studio-video/Panels";
import { LIGHT } from "@/components/admin/studio-video/ui";
import { T, btn, field } from "./theme";
import WritingBuddy from "./WritingBuddy";
import { fetchPick, type StockItem } from "./StockFind";
import { putFile } from "../projects";
import { MUSIC_PICKABLE } from "@/lib/reels/music-catalog";

const LIGHT_VARS = { ...Object.fromEntries(Object.entries(LIGHT).map(([k, v]) => [`--st-${k}`, v])), colorScheme: "light" } as React.CSSProperties;
type VoiceR = { file: string; duration: number };
type Shot = { name: string; url: string; at: number };
type Ready = { ok: boolean; node: boolean; skill: boolean; tools: { name: string; ok: boolean; hint: string }[] };
type Bridge = {
  video?: {
    voice?: (dir: string, text: string, voiceId: string, opts?: Record<string, unknown>) => Promise<VoiceR>;
    musicGet?: (dir: string, rel: string) => Promise<{ file: string; url: string }>;
    eleven?: { voices: (refresh?: boolean) => Promise<{ id: string; name: string }[]> };
    typecast?: { voices: (refresh?: boolean) => Promise<{ id: string; name: string }[]> };
    ai?: { image?: (dir: string, prompt: string, opts?: Record<string, unknown>) => Promise<{ path: string }> };
  };
  hf?: {
    prepare: (o: { projDir: string; keep?: boolean; sfx?: boolean; assets: { from: string; as: string }[]; fonts: string[]; files: Record<string, string> }) => Promise<string>;
    render: (o: { projDir: string; title: string }) => Promise<{ file: string; url: string }>;
    filmPut?: (projDir: string, no: string) => Promise<boolean>;
    filmBuild?: (projDir: string) => Promise<{ ok: boolean; errs: string[]; soft?: string[]; total?: number; scenes?: number }>;
    url: (file: string) => Promise<string | null>;
    show: (file: string) => Promise<void>;
    trash?: (file: string) => Promise<boolean>;
    pickOwn?: (projDir: string, kind: "music" | "media") => Promise<{ as: string; name: string }[]>;
    attach?: (projDir: string, name: string, bytes: Uint8Array) => Promise<{ rel: string; full: string }>;
    musicGet?: (projDir: string, url: string) => Promise<string>;
    linkSrc?: (projDir: string, files: string[]) => Promise<{ as: string; name: string; from: string; copied: boolean }[]>;
    transcribe?: (projDir: string, rels: string[]) => Promise<{ text: string; n: number; langs?: string[] }>;
    onProgress: (fn: (line: string) => void) => () => void;
    ready?: () => Promise<Ready>;
    setup?: () => Promise<boolean>;
    pickRef?: (projDir: string) => Promise<string[]>;
    shots?: (projDir: string, since: number) => Promise<Shot[]>;
    fileUrl?: (projDir: string, rel: string) => Promise<string | null>;
    styleSave?: (name: string, md: string) => Promise<string>;
    preview?: (projDir: string, hf?: boolean) => Promise<string>;
    styles?: () => Promise<{ name: string; md: string }[]>;
    guidesPut?: (projDir: string, files: { name: string; md: string }[]) => Promise<boolean>;
  };
  openInBrowser?: (url: string) => Promise<void>;
};
const bridge = (): Bridge | null => (typeof window !== "undefined" ? ((window as unknown as { gongsilStudio?: Bridge }).gongsilStudio ?? null) : null);
const errText = (e: unknown) => String((e as Error)?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
const LIVE_KO: Partial<Record<AiProgress["k"], string>> = { search: "웹 검색", read: "웹 페이지 읽기", file: "", look: "폴더 살피기", cmd: "", think: "생각하는 중" };
const stepOf = (ev: AiProgress) => (ev.k === "write" ? `쓰는 중 · ${(ev.n || 0).toLocaleString()}자` : ev.k in LIVE_KO ? [LIVE_KO[ev.k], ev.t].filter(Boolean).join(" · ") : "");
// 한 번에 하나 — 화면을 옮겨도 돌고 있는 것을 안다 · 준비 점검은 앱을 켜고 한 번
/** 작업 중에 보낸 말 — 프로젝트별 (화면을 나갔다 와도 남게 모듈에) */
const QUEUE: Record<string, { id: string; t: string }[]> = {};
/** run: 돌고 있는 AI 번호([■ 정지] 용) · stop: 정지를 눌렀음 — 뒤따르는 일(목소리·사진 찾기 뒤 다시 말하기)도 하지 않는다 (2026-12-23) */
const BUSY: { pid: string | null; run: string | null; stop: boolean } = { pid: null, run: null, stop: false };
let READY: Ready | null = null;
/** Claude 사용 한도 — 풀리는 때 (모르면 15분 뒤 다시 해 본다) */
function limitUntil(msg: string): number | null {
  if (!/usage limit|limit reached|rate.?limit|사용량 한도|한도에 도달|out of (extra )?usage|credit balance/i.test(msg)) return null;
  const ep = /\|(\d{10})\b/.exec(msg);
  if (ep) return Number(ep[1]) * 1000 + 60_000;
  const m = /resets?\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(msg);
  if (m) {
    let h = Number(m[1]) % 12;
    if (/pm/i.test(m[3] || "")) h += 12;
    if (!m[3] && Number(m[1]) >= 12) h = Number(m[1]);
    const d = new Date(); d.setHours(h, Number(m[2] || 0), 0, 0);
    if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    return d.getTime() + 60_000;
  }
  return Date.now() + 15 * 60_000;
}
const hm = (t: number) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
const LANG_KO: Record<string, string> = { ko: "한국어", en: "영어", ja: "일본어", zh: "중국어", es: "스페인어", fr: "프랑스어", de: "독일어", vi: "베트남어", th: "태국어", ru: "러시아어", id: "인도네시아어", pt: "포르투갈어", it: "이탈리아어" };
/** 받아쓴 말 — 한국어가 아니면 알려 준다 (번역 자막으로 이어서) */
const langKo = (l?: string[]) => (l?.length && !(l.length === 1 && l[0] === "ko") ? ` · 말: ${l.map((x) => LANG_KO[x] || x).join(", ")}` : "");
const NOTICE = "다른 사람이 만든 영상을 쓰면 저작권 문제가 될 수 있어요. 출처를 표시해도 허락받은 것은 아니니, 쓰는 분이 판단해서 넣어 주세요.";

/** 찾은 사진을 번호 붙인 모음 한 장으로 — AI 가 한 장씩 여느라 오래 걸리던 것 (2026-12-26) */
async function photoSheet(list: { no: string; blob: Blob }[]): Promise<File | null> {
  const W = 400, H = 300, col = 5, cv = document.createElement("canvas"), g = cv.getContext("2d");
  if (!g || !list.length) return null;
  cv.width = W * Math.min(col, list.length); cv.height = H * Math.ceil(list.length / col);
  g.fillStyle = "#111"; g.fillRect(0, 0, cv.width, cv.height);
  for (const [i, x] of list.entries()) {
    const im = await createImageBitmap(x.blob).catch(() => null);
    if (!im) continue;
    const k = Math.min((W - 8) / im.width, (H - 8) / im.height), w = im.width * k, h = im.height * k, X = (i % col) * W, Y = Math.floor(i / col) * H;
    g.drawImage(im, X + (W - w) / 2, Y + (H - h) / 2, w, h); im.close();
    g.fillStyle = "#000"; g.fillRect(X + 4, Y + 4, 62, 40); g.fillStyle = "#fff"; g.font = "bold 30px sans-serif"; g.fillText(x.no, X + 12, Y + 35);
  }
  const b = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", 0.85));
  return b ? new File([b], "사진 모음.jpg", { type: "image/jpeg" }) : null;
}

type P = { p: Project; set: (fn: (p: Project) => Project) => void; recipe?: Recipe; go: (n: number) => void };

export default function ChatStudio({ p, set, recipe, go }: P) {
  const b = bridge();
  const msgs = p.chat?.msgs || [];
  const [input, setInput] = useState("");
  // 붙일 사진 — 오류 화면·참고 그림 (2026-12-22 사장님 "하단에 사진 첨부", "오류가 있으면 요청해야지")
  const [att, setAtt] = useState<{ f: File; url: string }[]>([]);
  const attRef = useRef<HTMLInputElement>(null);
  const addAtt = (fs: File[]) => {
    const ok = fs.filter((f) => /^image\/(png|jpe?g|webp)$/i.test(f.type));
    if (!ok.length) return;
    setAtt((o) => [...o, ...ok.map((f) => ({ f, url: URL.createObjectURL(f) }))].slice(0, 6));
  };
  const dropAtt = (i: number) => setAtt((o) => { URL.revokeObjectURL(o[i].url); return o.filter((_, k) => k !== i); });
  const [busy, setBusy] = useState(BUSY.pid === p.id);
  const [stopping, setStopping] = useState(BUSY.pid === p.id && BUSY.stop);
  const [live, setLive] = useState(""); // AI 가 쓰는 글 (바로바로)
  const [steps, setSteps] = useState<string[]>([]); // AI 가 하는 일 (쌓임)
  const [shots, setShots] = useState<Shot[]>([]); // AI 가 찍어 본 장면
  const [big, setBig] = useState<string | null>(null);
  const [t0, setT0] = useState(0);
  const [sec, setSec] = useState(0);
  const [tab, setTab] = useState<"script" | "preview" | "video">(() => (p.chat?.msgs.some((m) => m.video) ? "video" : "script"));
  const [pv, setPv] = useState(""); // 미리보기 주소 (굽지 않고 보기)
  const [pvKey, setPvKey] = useState(0);
  const openPreview = async (hf = false) => {
    const dir = pRef.current.dir;
    if (!dir || !b?.hf?.preview) return;
    try { const u = await b.hf.preview(dir, hf); if (u === "window") { if (!hf) setPv(""); addMsg({ who: "app", t: "미리보기를 새 창으로 열었어요." }); return; } setPv(u); setPvKey((k) => k + 1); setTab("preview"); }
    catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
  };
  const [conn, setConn] = useState<AiConn | null>(null);
  const [noAi, setNoAi] = useState(false);
  const [ready, setReady] = useState<Ready | null>(READY);
  const [setting, setSetting] = useState(false);
  const [left, setLeft] = useState(() => { try { return Number(localStorage.getItem("ns-chat-left")) || 52; } catch { return 52; } }); // 대화창 넓이 %
  const wrapRef = useRef<HTMLDivElement>(null);
  // 성우 — 지난번 고른 것 (자동편집 창과 같은 기억)
  const [voice, setVoice] = useState(() => p.auto?.voice || lastVoice()?.id || "Charon");
  const [vopt, setVopt] = useState(() => ({ speed: p.auto?.speed || lastVoice()?.speed || 1, emotion: p.auto?.emotion || lastVoice()?.emotion }));
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(STUDIO_VOICES.map((v) => [v.id, `${v.name} · ${v.kind}`])));
  const [pick, setPick] = useState(false);
  const voiceName = names[voice] || voice;
  const pRef = useRef(p);
  pRef.current = p;
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void aiList().then((l) => { const c = l.find((x) => x.id === "claude-code" && x.kind === "cli"); if (c) setConn(c); else setNoAi(true); }).catch(() => setNoAi(true));
    const add = (l: { id: string; name: string }[]) => setNames((o) => ({ ...o, ...Object.fromEntries(l.map((v) => [v.id, v.name])) }));
    void b?.video?.eleven?.voices().then(add).catch(() => {});
    void b?.video?.typecast?.voices().then(add).catch(() => {});
    if (!READY && b?.hf?.ready) void b.hf.ready().then((r) => { READY = r; setReady(r); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [msgs.length, live, steps.length, shots.length]);
  // 만드는 동안: 걸린 시간 · AI 가 찍은 장면 (4초마다)
  useEffect(() => {
    if (!busy || !t0) return;
    const iv = setInterval(() => {
      setSec(Math.floor((Date.now() - t0) / 1000));
      const dir = pRef.current.dir;
      if (dir && b?.hf?.shots) void b.hf.shots(dir, t0).then((l) => setShots((o) => (l.length !== o.length || l[0]?.at !== o[0]?.at ? l : o))).catch(() => {});
    }, 4000);
    return () => clearInterval(iv);
  }, [busy, t0]); // eslint-disable-line react-hooks/exhaustive-deps

  const addMsg = (m: Omit<ChatMsg, "id" | "at">) => {
    const full: ChatMsg = { id: sceneId(), at: Date.now(), ...m };
    set((o) => ({ ...o, chat: { ...(o.chat || { msgs: [] }), msgs: [...(o.chat?.msgs || []), full] } }));
    return full;
  };
  const setChat = (patch: Partial<NonNullable<Project["chat"]>>) => set((o) => ({ ...o, chat: { ...(o.chat || { msgs: [] }), ...patch } }));
  /** 작업 중에 보낸 말을 꺼낸다 — 다음에 AI 에게 말할 때 함께 전한다 (2026-12-22 사장님 "중간에 보내기 하면 작업중이라도 받아 주기") */
  const drainQueue = (): string[] => {
    const q = QUEUE[p.id] || [];
    if (!q.length) return [];
    delete QUEUE[p.id];
    const ids = new Set(q.map((x) => x.id));
    set((o) => ({ ...o, chat: { ...(o.chat || { msgs: [] }), msgs: (o.chat?.msgs || []).map((m) => (ids.has(m.id) ? { ...m, queued: false } : m)) } }));
    return q.map((x) => x.t);
  };
  const step = (line: string) => { if (line) setSteps((o) => (o[o.length - 1] === line ? o : /^쓰는 중/.test(line) && /^쓰는 중/.test(o[o.length - 1] || "") ? [...o.slice(0, -1), line] : [...o, line])); };

  /** 성우 목소리 — 문장마다, AI편집/assets/v01.wav … + clips.json */
  async function makeVoices(): Promise<string> {
    const cur = pRef.current;
    if (!cur.dir || !b?.video?.voice || !b.hf) throw new Error("목소리 만들기는 데스크톱 앱에서 돼요.");
    const sents = sentencesOf(cur.script);
    if (!sents.length) throw new Error("대본이 비어 있어요.");
    const out: (VoiceR | null)[] = new Array(sents.length).fill(null);
    let done = 0, fail = "", next = 0;
    step(`성우 목소리 만들기 · ${voiceName}`);
    const worker = async () => {
      while (next < sents.length) {
        const i = next++;
        try {
          out[i] = await b.video!.voice!(cur.dir!, sents[i], voice, { ...(vopt.emotion ? { emotion: vopt.emotion } : {}), prev: sents[i - 1] || "", next: sents[i + 1] || "" });
        } catch (e) { fail = errText(e); }
        done++;
        setSteps((o) => [...o.filter((x) => !/^목소리 \d+\//.test(x)), `목소리 ${done}/${sents.length}`]);
      }
    };
    await Promise.all([worker(), worker()]);
    if (out.some((x) => !x)) throw new Error(`성우 목소리를 ${out.filter((x) => !x).length}개 못 만들었어요. ${fail}`);
    const pad = (n: number) => String(n).padStart(2, "0");
    const clips = out.map((v, i) => ({ n: i + 1, text: sents[i], file: `assets/v${pad(i + 1)}.wav`, sec: Math.round(v!.duration * 1000) / 1000 }));
    await b.hf.prepare({ projDir: cur.dir, keep: true, sfx: true, assets: out.map((v, i) => ({ from: v!.file, as: `assets/v${pad(i + 1)}.wav` })), fonts: CHAT_FONTS,
      files: { "clips.json": JSON.stringify(clips, null, 1), "music.json": JSON.stringify(MUSIC_PICKABLE.map((m) => ({ id: m.id, label: m.label, mood: m.mood, sec: m.duration, bpm: m.bpm })), null, 0) } });
    const total = clips.reduce((s, c) => s + c.sec, 0);
    return `목소리 ${clips.length}개, 모두 ${Math.floor(total / 60)}분 ${Math.round(total % 60)}초`;
  }

  /** 굽기 — AI편집 → MP4 (06 완성영상) */
  async function render(): Promise<string> {
    const cur = pRef.current;
    if (!cur.dir || !b?.hf) throw new Error("영상 굽기는 데스크톱 앱에서 돼요.");
    if (cur.film && b.hf.filmBuild) { const r = await b.hf.filmBuild(cur.dir); if (!r.ok) throw new Error(`영상을 짜지 못했어요. ${r.errs.slice(0, 3).join(" · ")}`); }
    step("영상 굽기 시작");
    const off = b.hf.onProgress((l) => {
      const m = /"pct":\s*(\d+)/.exec(l);
      if (!m && /^@hf-progress/.test(l)) return;
      setSteps((o) => [...o.filter((x) => !/^굽는 중 ·/.test(x)), `굽는 중 · ${m ? `${m[1]}%` : l}`]);
    });
    try {
      const r = await b.hf.render({ projDir: cur.dir, title: cur.title || "영상" });
      return r.file;
    } finally { off(); }
  }

  /** 영상 샘플로 시작 — 엔진·샘플 자료와 그 샘플의 곡을 AI편집에 놓는다 (2026-12-26) */
  async function putFilm(cur: Project) {
    if (!b?.hf?.filmPut) throw new Error("영상 샘플로 만들기는 앱을 한 번 껐다 켜야 돼요. 앱을 다시 켠 뒤 말해 주세요.");
    step(`샘플 ${cur.film} 준비`);
    await b.hf.filmPut(cur.dir!, cur.film!);
    if ((cur.chat?.msgs || []).some((m) => /^(✓ 배경 음악을 넣었어요|내 음악을 넣었어요)/.test(m.t))) return; // 회원이 고른 곡은 그대로
    const bgm = await fetch(`/film/data/${cur.film}.json`).then((r) => r.json()).then((d) => String(d.bgm || "")).catch(() => "");
    const m = bgm && b.video?.musicGet ? await b.video.musicGet(cur.dir!, `bgm/lib/${bgm}.mp3`).catch(() => null) : null;
    if (m) await b.hf.prepare({ projDir: cur.dir!, keep: true, assets: [{ from: m.file, as: "assets/music.mp3" }], fonts: [], files: {} });
  }
  const filmTry = useRef(0); // 잘못된 자료를 AI 에게 돌려준 횟수
  const softTry = useRef(0); // 단조롭다고 돌려준 횟수
  const carry = useRef(""); // 샘플을 정하기 전까지 나눈 말 — 새 대화의 첫 말에 함께
  /** 샘플 틀로 바꾸기 — 번호를 말했거나 AI 가 골랐을 때. 안내가 달라 대화를 새로 시작하고, 나눈 말과 대본은 넘겨준다 (2026-12-26 사장님 "그래 그렇게 고쳐봐") */
  function toFilm(no: string, now: string, why = "") {
    const f = filmOf(no), cur = pRef.current;
    const past = (cur.chat?.msgs || []).filter((m) => m.who !== "app" && m.t.trim() && m.t !== now).slice(-12).map((m) => `${m.who === "me" ? "회원" : "AI"}: ${m.t.slice(0, 600)}`);
    carry.current = past.length ? `[앱] 여기까지 회원과 나눈 말이에요. 정해진 것은 다시 묻지 마세요.\n${past.join("\n")}` : "";
    filmTry.current = 0; softTry.current = 0;
    pRef.current = { ...cur, film: no, chat: { ...(cur.chat || { msgs: [] }), sid: undefined } };
    set((o) => ({ ...o, film: no, chat: { ...(o.chat || { msgs: [] }), sid: undefined } }));
    addMsg({ who: "app", t: `샘플 ${no} "${f?.name || ""}" 방식으로 만들어요.${why ? ` ${why}` : ""} 다른 샘플이 좋으면 번호를 말해 주세요.` });
  }

  /** 한 번 말하기 — AI 답을 받아 표시대로 한다. 목소리를 만들면 그 결과를 AI 에게 다시 알려 이어 가게 */
  async function talk(text: string, who: "me" | "app") {
    if (!conn || BUSY.stop) return;
    if (who === "me" && pRef.current.dir && !pRef.current.editSrc?.length) {
      const f = filmIn([text, ...(QUEUE[p.id] || []).map((x) => x.t)].join("\n"));
      if (f && f.no !== pRef.current.film) toFilm(f.no, text);
      else if (!f && b?.hf?.filmPut && filmWanted(pRef.current, text, recipe?.mode)) {
        step("주제에 맞는 영상 샘플 고르기");
        const pick = await runAi(conn, filmPickPrompt(pRef.current, text, recipe?.id === "news-brief" ? "" : recipe?.name)).then(readFilmPick).catch(() => null); // 못 고르면 예전처럼 대화로 · 뉴스 브리핑은 첫 화면 기본값이라 뺀다
        if (BUSY.stop) return;
        if (pick) toFilm(pick.no, text, pick.why);
      }
    }
    const cur = pRef.current;
    if (!cur.dir) { addMsg({ who: "app", t: "프로젝트 폴더가 없어 대화로 만들 수 없어요.", err: true }); return; }
    const chat = cur.chat || { msgs: [] };
    const gv = cur.film ? FILM_V : GUIDE_V;
    if (cur.film && !chat.sid) try { await putFilm(cur); } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); return; }
    if (who === "me") { filmTry.current = 0; softTry.current = 0; }
    // AI 가 모르는 변화 — 새 규칙 · 회원이 대본을 직접 고침 · 성우를 바꿈
    const notes: string[] = [];
    if (chat.sid && guideUpdate(chat.gv)) notes.push(guideUpdate(chat.gv));
    if (chat.sid && (chat.known ?? "") !== cur.script.trim()) notes.push(`[앱] 회원이 대본을 직접 고쳤어요. 지금 대본:\n제목: ${cur.title}\n\n${cur.script.trim()}`);
    if (chat.sid && chat.voiceSaid !== voiceName) notes.push(`[앱] 성우를 "${voiceName}" 로 바꿨어요.`);
    if (!chat.sid && carry.current) { notes.push(carry.current); carry.current = ""; }
    const queued = drainQueue();
    if (queued.length) notes.push(`[회원 — 작업 중에 보낸 말, 지금 하던 일에 꼭 반영해 주세요]\n${queued.map((x) => `- ${x}`).join("\n")}`);
    const said = `${notes.length ? notes.join("\n\n") + "\n\n" : ""}${who === "me" ? "[회원] " : ""}${text}`;
    const mine: string[] = [];
    const ask = async (sid?: string) => {
      let acc = "";
      // 모든 지침서를 프로젝트\지침서 에 적어 둔다 — "지침 3"·"내1" 을 말하면 AI 가 읽는다 (2026-12-22 사장님 "MD 번호를 줘도 좋고")
      const gs = await reloadRecipes().then((g) => g.all).catch(() => [] as Recipe[]);
      await b?.hf?.guidesPut?.(cur.dir!, gs.map((r) => ({ name: `${guideLabel(r)} ${r.name}`, md: r.md }))).catch(() => false);
      if (b?.hf?.filmPut && !sid) await b.hf.prepare({ projDir: cur.dir!, keep: true, assets: [], fonts: [], files: filmLists() }).catch(() => ""); // AI 가 고를 샘플 목록
      const rNow = gs.find((r) => r.id === cur.recipe) || recipe;
      return chatAi(conn, sid ? said : `${chatGuide(rNow, cur, voiceName, "", gs)}\n${said}`, {
        folder: cur.dir!, session: sid,
        onRunId: (id) => { BUSY.run = id; },
        onProgress: (ev) => {
          if (ev.k === "session" && ev.t) setChat({ sid: ev.t, gv });
          else if (ev.k === "text" && ev.t) { acc += ev.t; const l = liveText(acc); setLive(l.text); if (l.writing) step(l.finding ? "찾은 영상 정리하는 중" : "대본 쓰는 중"); }
          else { const s = stepOf(ev); if (s) { step(s); if (!/^쓰는 중/.test(s)) mine.push(s); } }
        },
      });
    };
    let answer: string;
    try {
      answer = await ask(chat.sid).catch(async (e) => {
        if (chat.sid && /NS_SESSION_LOST/.test(errText(e))) { setChat({ sid: undefined }); return ask(undefined); } // 대화가 사라졌으면 새로 (지금 대본을 넣어서)
        throw e;
      });
    } catch (e) {
      if (isCancelled(e) || BUSY.stop) return; // [■ 정지] — 알림은 run() 에서 한 번
      // 사용 한도(코인)가 다 됐으면 — 풀리는 때 자동으로 이어서 (2026-12-22 사장님 "코인이 다 떨어져도 다시 이어서 자동으로")
      const until = limitUntil(errText(e));
      if (until) {
        setChat({ wait: { until, text: "[앱] 사용 한도 때문에 멈췄다가 다시 이어요. 하던 작업을 멈춘 곳부터 이어서 해 주세요 (이미 만든 파일은 그대로 있어요)." } });
        addMsg({ who: "app", t: `Claude 사용 한도가 다 됐어요. ${hm(until)}쯤 풀리면 하던 데부터 자동으로 이어서 할게요. 앱은 켜 두세요.`, ...(mine.length ? { steps: mine } : {}) });
        return;
      }
      addMsg({ who: "app", t: errText(e), err: true, ...(mine.length ? { steps: mine } : {}) });
      return;
    } finally { setLive(""); BUSY.run = null; }
    if (BUSY.stop) return;
    if (!chat.sid) setChat({ gv });
    const act = readChat(answer);
    if (act.script?.script) {
      const s = act.script;
      set((o) => ({ ...o, script: s.script, title: s.title || o.title, ...(s.sources.length ? { sources: s.sources } : {}) }));
      pRef.current = { ...pRef.current, script: s.script, title: s.title || pRef.current.title };
      setTab("script");
    }
    addMsg({ who: "ai", t: act.text || (act.script ? "대본을 오른쪽에 넣었어요." : act.finds?.length ? "찾은 영상이에요." : "…"), ...(act.script ? { script: { title: act.script.title, n: paras(act.script.script).length } } : {}), ...(act.finds?.length ? { finds: act.finds } : {}), ...(act.pics?.length ? { pics: act.pics } : {}), ...(mine.length ? { steps: mine } : {}) });
    if (act.style?.md && b?.hf?.styleSave) {
      try { await b.hf.styleSave(act.style.name, act.style.md); addMsg({ who: "app", t: `✓ "${act.style.name}" 스타일을 저장했어요. MD지침서 › 내 영상 스타일에서 볼 수 있고, 다음 영상에서 고를 수 있어요.` }); }
      catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
    }
    setChat({ known: pRef.current.script.trim(), voiceSaid: voiceName });
    // AI 가 주제에 맞는 샘플을 골랐다 — 그 틀로 바꾸고 회원의 말을 이어서
    if (act.sample && act.sample !== cur.film && filmOf(act.sample) && b?.hf?.filmPut) {
      toFilm(act.sample, "");
      await talk(`[앱] 이 샘플로 정했어요. 회원이 바라는 영상을 이어서 만들어 주세요. 회원의 말:\n${text}`, "app");
      return;
    }
    // 실제 사진 — 위키미디어(써도 되는 사진)에서 찾아 AI편집/assets/photo-NN + photos.json (출처 그대로)
    if (act.photoQ?.length && cur.dir && b?.hf) {
      step(`실제 사진 찾기 · ${act.photoQ.join(", ")}`);
      const got: { from: string; as: string; title: string; credit: string; page: string }[] = [];
      const sheet: { no: string; blob: Blob }[] = [];
      const seen = new Set<string>(), had = pRef.current.chat?.photos || [];
      // 샘플 틀로 만들 때는 분위기 사진도 — 무료 사진(픽사베이 등)까지, 검색어를 여럿
      for (const q0 of act.photoQ.slice(0, cur.film ? 10 : 3)) {
        const real = !cur.film || /^real:/i.test(q0), q = q0.replace(/^real:\s*/i, ""); // real: = 실존 인물·장소 — 위키미디어만
        if (BUSY.stop) return;
        const r = await fetch(`/api/studio/video/stock?q=${encodeURIComponent(q)}&type=photo&orientation=${cur.film && isShort(cur.film) ? "portrait" : "landscape"}`).then((x) => x.json()).catch(() => null);
        const all = ((r?.items || []) as StockItem[]).filter((x) => !seen.has(x.id) && !had.some((h) => h.page === x.page));
        const wiki = all.filter((x) => x.source === "Wikimedia");
        const items = real ? wiki.slice(0, 5) : [...all.filter((x) => x.source !== "Wikimedia").slice(0, 2), ...wiki.slice(0, 1)];
        for (const it of items) {
          seen.add(it.id);
          const pk = await fetchPick(got.length, it).catch(() => null);
          if (!pk) continue;
          const n = String(had.length + got.length + 1).padStart(2, "0");
          const ext = (pk.file.name.split(".").pop() || "jpg").toLowerCase();
          const saved = await putFile(cur.id, 0, new File([pk.file], `사진 ${n} ${(it.tags || q).replace(/[\\/:*?"<>|]/g, " ").slice(0, 50)}.${ext}`, { type: pk.file.type })).catch(() => "");
          if (!saved) continue;
          got.push({ from: `${cur.dir}\\${saved}`, as: `assets/photo-${n}.${ext}`, title: it.tags || q, credit: it.source === "Wikimedia" ? it.credit : `${it.source}${it.credit ? ` · ${it.credit}` : ""}`, page: it.page });
          sheet.push({ no: n, blob: pk.file });
          step(`사진 받기 ${got.length}장`);
        }
      }
      let sheetAs = "";
      try {
        const f = cur.film ? await photoSheet(sheet) : null, saved = f ? await putFile(cur.id, 0, f) : "";
        if (saved) { sheetAs = "assets/photos-sheet.jpg"; await b.hf.prepare({ projDir: cur.dir, keep: true, assets: [{ from: `${cur.dir}\\${saved}`, as: sheetAs }], fonts: [], files: {} }); }
      } catch { sheetAs = ""; } // 모음이 없으면 한 장씩 본다
      const photos = [...had, ...got.map((g) => ({ file: g.as, title: g.title, credit: g.credit, page: g.page }))];
      if (got.length) { setChat({ photos }); pRef.current = { ...pRef.current, chat: { ...(pRef.current.chat || { msgs: [] }), photos } }; }
      try {
        await b.hf.prepare({ projDir: cur.dir, keep: true, assets: got.map((g) => ({ from: g.from, as: g.as })), fonts: [], files: { "photos.json": JSON.stringify(photos, null, 1) } });
      } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
      addMsg({ who: "app", t: got.length ? `✓ ${cur.film ? "" : "실제 "}사진 ${got.length}장을 찾아 넣었어요 (${cur.film ? "무료 사진" : "위키미디어 공용"}, 출처 함께). AI가 맞는 것만 골라 써요.` : "써도 되는 실제 사진을 찾지 못했어요. 다른 검색어로 다시 찾거나 그래픽으로 그려요." });
      if (!act.voice && !act.render && !act.music && !act.draw?.length) { await talk(`[앱] 사진찾기 끝: 새로 ${got.length}장${got.length ? ` (${got[0].as} ~ ${got[got.length - 1].as})` : ""}. ${sheetAs ? `AI편집/${sheetAs} 한 장에 번호와 함께 모아 두었어요. 이것만 Read 로 보고 고르세요(한 장씩 열지 않아도 돼요). 출처는 AI편집/photos.json. 이어서 해 주세요.` : "AI편집/photos.json 을 보고 하나하나 확인해서 이어서 해 주세요."}`, "app"); return; }
    }
    // 받아쓰기 — AI 가 부탁하면 앱 Whisper 로 AI편집/assets/src-* 를 (사장님 "당연히 쓰게 해야지")
    if (act.hear && cur.dir && b?.hf?.transcribe) {
      step("영상 말소리 받아쓰기");
      const rels = (cur.editSrc || []).map((_, i) => `assets/src-${String(i + 1).padStart(2, "0")}`);
      try {
        // 확장자는 앱이 이은 대로 — 모르면 mp4 부터
        const tr = await b.hf.transcribe(cur.dir, rels.flatMap((r) => [`${r}.mp4`, `${r}.mov`, `${r}.m4v`, `${r}.webm`, `${r}.mkv`, `${r}.avi`]));
        addMsg({ who: "app", t: tr.n ? `✓ 받아쓰기 끝 — ${tr.n}문장${langKo(tr.langs)} (AI편집/transcript.txt)` : "말소리를 찾지 못했어요." });
        await talk(`[앱] 받아쓰기 끝 (AI편집/transcript.txt · 단어별 시각은 transcript.json):\n${tr.text.slice(0, 12000)}${tr.text.length > 12000 ? "\n…(나머지는 transcript.txt)" : ""}\n\n이 내용으로 이어서 해 주세요.`, "app");
      } catch (e) { addMsg({ who: "app", t: `받아쓰기를 못 했어요. ${errText(e)}`, err: true }); }
      return;
    }
    // 장소·풍경 스톡 영상 — 픽사베이·펙셀스 (사장님 "어촌마을일 때는 픽사베이에서 파나마 영상")
    if (act.videoQ?.length && cur.dir && b?.hf) {
      step(`장소 영상 찾기 · ${act.videoQ.join(", ")}`);
      const got: { from: string; as: string; tags: string; credit: string; page: string; source: string }[] = [];
      const seen = new Set<string>();
      for (const q of act.videoQ) {
        const r = await fetch(`/api/studio/video/stock?q=${encodeURIComponent(q)}&type=video&orientation=landscape`).then((x) => x.json()).catch(() => null);
        const items = ((r?.items || []) as StockItem[]).filter((x) => !seen.has(x.id)).slice(0, 3);
        for (const it of items) {
          seen.add(it.id);
          const pk = await fetchPick(got.length, it).catch(() => null);
          if (!pk) continue;
          const n = String(got.length + 1).padStart(2, "0");
          const saved = await putFile(cur.id, 0, new File([pk.file], `장소영상 ${n} ${(q).replace(/[\\/:*?"<>|]/g, " ").slice(0, 40)}.mp4`, { type: pk.file.type })).catch(() => "");
          if (!saved) continue;
          got.push({ from: `${cur.dir}\\${saved}`, as: `assets/stock-${n}.mp4`, tags: it.tags || q, credit: it.credit, page: it.page, source: it.source });
          step(`장소 영상 받기 ${got.length}개`);
        }
      }
      try {
        await b.hf.prepare({ projDir: cur.dir, keep: true, assets: got.map((g) => ({ from: g.from, as: g.as })), fonts: [], files: { "stock.json": JSON.stringify(got.map((g) => ({ file: g.as, tags: g.tags, source: g.source, credit: g.credit, page: g.page })), null, 1) } });
      } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
      addMsg({ who: "app", t: got.length ? `✓ 장소 영상 ${got.length}개를 찾아 넣었어요 (픽사베이·펙셀스, 출처 함께). AI가 장면과 맞는 것만 골라 써요.` : "맞는 장소 영상을 찾지 못했어요. 그래픽으로 그려요." });
      if (!act.photoQ?.length && !act.freeQ?.length && !act.voice && !act.render && !act.music) { await talk(`[앱] 영상찾기 끝: ${got.length}개. AI편집/stock.json 을 보고 하나씩 장면을 뽑아 확인한 뒤 맞는 것만 써서 이어서 해 주세요.`, "app"); return; }
    }
    // 무료 음원 — Openverse 에서 상업 사용 가능한 곡(CC0·CC BY)만 (사장님 "무료 음원에서 가져오게")
    if (act.freeQ?.length && cur.dir && b?.hf) {
      step(`무료 음원 찾기 · ${act.freeQ.join(", ")}`);
      const list: FreeTrack[] = [];
      for (const q of act.freeQ) {
        const r = await fetch(`https://api.openverse.org/v1/audio/?q=${encodeURIComponent(q)}&license=cc0,by&category=music&page_size=8`).then((x) => x.json()).catch(() => null);
        for (const it of (r?.results || []) as { id: string; title: string; creator?: string; license: string; license_version?: string; duration?: number; url: string; foreign_landing_url?: string }[]) {
          if (list.length >= 8 || list.some((x) => x.id === it.id) || !it.url) continue;
          list.push({ id: it.id, title: it.title || "제목 없음", by: it.creator || "", lic: `CC ${it.license.toUpperCase()}${it.license_version && it.license !== "cc0" ? ` ${it.license_version}` : ""}`.replace("CC CC0", "CC0"), sec: Math.round((it.duration || 0) / 1000), url: it.url, page: it.foreign_landing_url || "" });
        }
      }
      try { await b.hf.prepare({ projDir: cur.dir, keep: true, assets: [], fonts: [], files: { "free-music.json": JSON.stringify(list, null, 1) } }); } catch { /* 목록 파일은 없어도 된다 */ }
      addMsg({ who: "app", t: list.length ? `무료 음원 ${list.length}곡을 찾았어요 (상업 사용 가능, 출처 표시). 들어 보세요.` : "맞는 무료 음원을 찾지 못했어요. 다른 말로 다시 찾을게요.", ...(list.length ? { tracks: list } : {}) });
      if (!act.voice && !act.render && !act.music) { await talk(`[앱] 무료음악찾기 끝: ${list.length}곡 (AI편집/free-music.json, 회원 화면에 듣기 단추로 보여요). 2~3곡을 골라 추천하고 회원에게 물어봐 주세요.`, "app"); return; }
    }
    if (act.music?.startsWith("ov:") && cur.dir && b?.hf?.musicGet) {
      const id = act.music.slice(3);
      try {
        step("무료 음원 받기");
        const it = await fetch(`https://api.openverse.org/v1/audio/${encodeURIComponent(id)}/`).then((x) => x.json());
        await b.hf.musicGet(cur.dir, it.url);
        const credit = { title: it.title, by: it.creator, license: `${String(it.license).toUpperCase()} ${it.license_version || ""}`.trim(), page: it.foreign_landing_url || "" };
        await b.hf.prepare({ projDir: cur.dir, keep: true, assets: [], fonts: [], files: { "music-credit.json": JSON.stringify(credit, null, 1) } });
        addMsg({ who: "app", t: `✓ 배경 음악을 넣었어요 — ${credit.title}${credit.by ? ` · ${credit.by}` : ""} (${credit.license})` });
        if (!act.voice && !act.render) { await talk(`[앱] 배경 음악을 AI편집/assets/music.mp3 에 넣었어요. 출처는 AI편집/music-credit.json — 끝 화면에 꼭 표시해 주세요.`, "app"); return; }
      } catch (e) { addMsg({ who: "app", t: `무료 음원을 받지 못했어요. ${errText(e)}`, err: true }); }
    }
    if (act.music?.startsWith("lib-") && cur.dir && b?.video?.musicGet && b.hf) {
      const tr = MUSIC_PICKABLE.find((m) => m.id === act.music);
      try {
        step(`배경 음악 받기 · ${tr?.label || act.music}`);
        const m = await b.video.musicGet(cur.dir, `bgm/lib/${act.music.slice(4)}.mp3`);
        await b.hf.prepare({ projDir: cur.dir, keep: true, assets: [{ from: m.file, as: "assets/music.mp3" }], fonts: [], files: {} });
        if (!act.voice && !act.render) { await talk(`[앱] 배경 음악을 AI편집/assets/music.mp3 에 넣었어요 (${tr?.label || act.music}).`, "app"); return; }
      } catch (e) { addMsg({ who: "app", t: `배경 음악을 받지 못했어요. ${errText(e)}`, err: true }); }
    }
    // AI 그림 — 회원 AI 로 그려 AI편집/assets/pic-NN (영상 샘플로 만들 때)
    let drew = "";
    if (act.draw?.length && cur.dir && b?.hf) {
      const draw = b.video?.ai?.image, got: { from: string; as: string }[] = [], miss: string[] = [];
      let why = draw ? "" : "그림 그리기는 데스크톱 앱에서 돼요.";
      if (draw) for (const [i, d] of act.draw.entries()) {
        if (BUSY.stop) return;
        step(`AI 그림 그리기 ${i + 1}/${act.draw.length}`);
        try { const it = await draw(cur.dir, d.prompt, { ratio: cur.film && isShort(cur.film) ? "9:16" : "16:9" }); got.push({ from: it.path, as: `assets/pic-${d.no}.${(it.path.split(".").pop() || "png").toLowerCase()}` }); }
        catch (e) { miss.push(d.no); why = errText(e); if (miss.length >= 2 && !got.length) break; } // 연결이 안 된 것 — 더 해 봐야 같다
      }
      if (got.length) await b.hf.prepare({ projDir: cur.dir, keep: true, assets: got, fonts: [], files: {} }).catch((e) => { why = errText(e); got.length = 0; });
      addMsg({ who: "app", t: got.length ? `✓ AI 그림 ${got.length}장을 그려 넣었어요.${miss.length ? ` ${miss.length}장은 못 그렸어요. ${why}` : ""}` : `AI 그림을 그리지 못했어요. ${why}`, ...(got.length ? {} : { err: true }) });
      drew = `${act.photoQ?.length ? "[앱] 사진찾기 끝: 새 사진은 AI편집/assets/photos-sheet.jpg(번호 붙은 모음)와 AI편집/photos.json 을 보고 골라 주세요.\n" : ""}[앱] AI 그림: ${got.map((g) => g.as).join(", ") || "없음"}.${got.length < act.draw.length ? " 못 그린 장면은 글자·숫자·그래프 화면으로 채워 주세요." : ""}`;
      if (!act.voice && !act.preview && !act.render) { await talk(`${drew} 이어서 해 주세요.`, "app"); return; }
    }
    if (act.voice) {
      let note: string;
      try { note = await makeVoices(); } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); return; }
      addMsg({ who: "app", t: `✓ ${note} — AI가 이어서 영상을 짜요.` });
      await talk(`${drew ? `${drew}\n` : ""}[앱] 목소리 준비 끝: ${note}. AI편집/clips.json 을 보고 이어서 해 주세요.`, "app");
      return;
    }
    // 영상 샘플 — AI 가 쓴 data.json 을 앱이 영상으로 짠다. 잘못된 곳은 AI 에게 돌려준다 (세 번까지)
    if (cur.film && act.preview && !act.render && cur.dir && b?.hf?.filmBuild) {
      step("영상 짜기");
      const r = await b.hf.filmBuild(cur.dir).catch((e) => ({ ok: false, errs: [errText(e)], soft: [] as string[] }));
      if (!r.ok) {
        if (filmTry.current++ < 3) { await talk(`[앱] 영상을 짜지 못했어요. data.json 에서 아래를 고친 뒤 다시 <<<미리보기>>> 를 달아 주세요.\n${r.errs.map((x) => `- ${x}`).join("\n")}`, "app"); return; }
        addMsg({ who: "app", t: `영상을 짜지 못했어요. ${r.errs.slice(0, 3).join(" · ")}`, err: true }); return;
      }
      // 단조로움 점검 — 두 번까지 다듬게 하고, 그래도 남으면 그대로 보여 준다
      if (r.soft?.length && softTry.current++ < 2) { await talk(`[앱] 영상은 짜였지만 샘플보다 단조로워요. 아래를 고친 뒤 다시 <<<미리보기>>> 를 달아 주세요.\n${r.soft.map((x) => `- ${x}`).join("\n")}`, "app"); return; }
    }
    if (act.preview && !act.render) { step("미리보기 띄우기"); await openPreview(); }
    if (act.render) {
      try {
        const file = await render();
        addMsg({ who: "app", t: "✓ 영상이 나왔어요. 06 완성영상 폴더에도 넣었어요. 고칠 점을 말해 주세요.", video: file });
        setTab("video");
        set((o) => ({ ...o, mp4: file, done: Array.from(new Set([...o.done, 1])) }));
      } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
    }
  }

  const send = async (raw?: string, show?: string) => {
    let text = (raw ?? input).trim();
    const pics = raw === undefined ? att : [];
    if ((!text && !pics.length) || !conn) return;
    if (raw === undefined) setInput("");
    let rels: string[] | undefined;
    if (pics.length) {
      if (!p.dir || !b?.hf?.attach) { if (raw === undefined) setInput(text); addMsg({ who: "app", t: b?.hf && !b.hf.attach ? "사진 붙이기는 앱을 한 번 껐다 켜야 돼요. 앱을 다시 켠 뒤 보내 주세요." : "사진 붙이기는 데스크톱 앱에서 돼요.", err: true }); return; }
      setAtt([]);
      const full: string[] = []; rels = [];
      for (const x of pics) {
        try { const r = await b.hf.attach(p.dir, x.f.name || "사진.png", new Uint8Array(await x.f.arrayBuffer())); full.push(r.full); rels.push(r.rel); }
        catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
        URL.revokeObjectURL(x.url);
      }
      if (!full.length) return;
      show = show ?? (text || `사진 ${full.length}장`);
      text = `[앱] 회원이 사진 ${full.length}장을 붙였어요. Read 도구로 먼저 열어 보고 답해 주세요. 영상에 넣을 자료가 아니라 보여 주려고 붙인 사진이에요 (넣어 달라고 하면 그때 써 주세요).\n${full.join("\n")}\n\n${text || "(말 없음 — 무슨 사진인지 보고, 오류 화면이면 왜 났고 어떻게 하면 되는지 쉽게 알려 주세요)"}`;
    }
    if (busy || BUSY.pid === p.id) {
      const m = addMsg({ who: "me", t: show ?? text, queued: true, att: rels });
      (QUEUE[p.id] ||= []).push({ id: m.id, t: text });
      return;
    }
    addMsg({ who: "me", t: show ?? text, att: rels });
    await run(text);
  };
  /** [■ 정지] — 돌고 있는 AI 를 바로 끈다. 목소리 만들기·굽기 중이면 그것까지 하고 멈춘다 */
  const stop = async () => {
    if (BUSY.pid !== p.id || BUSY.stop) return;
    BUSY.stop = true; setStopping(true);
    if (BUSY.run) await cancelAi(BUSY.run);
  };
  const run = async (text: string) => {
    BUSY.pid = p.id; BUSY.stop = false; setBusy(true); setStopping(false); setSteps([]); setShots([]); setT0(Date.now()); setSec(0);
    try { await talk(text, "me"); } finally { BUSY.pid = null; setBusy(false); setSteps([]); }
    // [■ 정지] 로 멈췄으면 — 작업 중에 보낸 말은 남겨 두고 다음에 보낼 때 함께 전한다
    if (BUSY.stop) {
      BUSY.stop = false; setStopping(false);
      addMsg({ who: "app", t: "■ 멈췄어요. 이미 만든 파일은 그대로 있어요. 이어서 할 말을 보내 주세요." });
      return;
    }
    // 마지막 답 뒤에 보낸 말이 남았으면 바로 이어서
    const left = drainQueue();
    if (left.length) await run(left.join("\n"));
  };
  // 새 프로젝트를 주제로 시작했으면 그 주제로 바로 첫 말 (예전 [AI로 만들기] 자동 시작 자리)
  useEffect(() => {
    if (!conn || !p.autoAi || msgs.length || busy) return;
    if ((p.editSrc?.length || p.film) && !p.dir) return; // 프로젝트 폴더가 생길 때까지 기다림 (폴더는 저장 뒤에 생김)
    set((o) => ({ ...o, autoAi: false }));
    // 편집할 영상을 주고 시작 — 원본은 그 자리에, AI편집/assets/src-NN 로 잇기만 (2026-12-22 사장님 "영상을 주면 편집")
    if (p.editSrc?.length && p.dir && b?.hf?.linkSrc) {
      const want = (p.topic || "").trim();
      const dir = p.dir, hf = b.hf, linkSrc = b.hf.linkSrc;
      void (async () => {
        try {
          const got = await linkSrc(dir, p.editSrc!);
          const list = got.map((g) => `AI편집/${g.as} (원본 ${g.from}${g.copied ? ", 다른 드라이브라 복사함" : ""})`).join("\n");
          // 받아쓰기는 앱이 먼저 (AI 는 소리를 못 듣는다며 건너뛰었다, 2026-12-22 사장님 "음성분석을 못하네?")
          let heard = "";
          if (hf.transcribe) {
            addMsg({ who: "app", t: "🎧 영상 말소리를 받아쓰는 중이에요… (PC 안에서, 영상 길이에 따라 몇 분 걸려요)" });
            try {
              const tr = await hf.transcribe(dir, got.map((g) => g.as));
              heard = tr.n ? `\n\n받아쓴 말 (AI편집/transcript.txt · 단어별 시각은 transcript.json):\n${tr.text.slice(0, 12000)}${tr.text.length > 12000 ? "\n…(나머지는 transcript.txt)" : ""}` : "\n\n받아쓰기: 말소리를 찾지 못했어요(음악·무음 영상일 수 있어요).";
              addMsg({ who: "app", t: tr.n ? `✓ 받아쓰기 끝 — ${tr.n}문장${langKo(tr.langs)}` : "말소리를 찾지 못했어요." });
            } catch (e) { addMsg({ who: "app", t: `받아쓰기를 못 했어요. ${errText(e)}`, err: true }); }
          }
          void send(`[앱] 회원이 편집할 영상을 줬어요. MD지침서 "내 영상 편집" 규칙대로 편집해 주세요. 원본은 회원 PC 그 자리에 그대로 두고 복사·이동하지 마세요. 말소리는 앱이 받아써 두었어요 — 직접 받아쓰지 말고 아래 글을 쓰세요.\n${list}${heard}\n\n요청사항: ${want || "(없음 — 먼저 스타일·자막·쇼츠·음악을 짧게 물어봐 주세요)"}`,
            `🎬 이 영상 편집해 줘 — ${got.map((g) => g.name).join(", ")}${want ? `\n${want}` : ""}`);
        } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
      })();
      return;
    }
    const topic = (p.topic || p.title).trim();
    if (topic && p.film) { void send(`${topic}${p.length ? ` (길이 ${p.length})` : ""}`, `샘플 ${p.film} ${filmOf(p.film)?.name || ""}\n${topic}${p.length ? ` (길이 ${p.length})` : ""}`); return; }
    if (topic) void send(`${topic}${p.length ? ` (길이 ${p.length})` : ""}`);
  }, [conn, p.dir]); // eslint-disable-line react-hooks/exhaustive-deps

  // 한도로 멈춘 것 — 때가 되면 자동으로 이어서
  const wait = p.chat?.wait;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!wait) return;
    const iv = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(iv);
  }, [wait?.until]); // eslint-disable-line react-hooks/exhaustive-deps
  const resume = () => {
    const w = pRef.current.chat?.wait;
    if (!w || busy || !conn) return;
    setChat({ wait: undefined });
    void send(w.text, "▶ 이어서 해 줘 (사용 한도가 풀렸어요)");
  };
  useEffect(() => { if (wait && conn && !busy && now >= wait.until) resume(); }, [now, conn, busy]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 참고 영상 넣기 — 그 스타일대로 만든다 (2026-12-22 사장님 "스타일을 넣어주면 그 스타일대로") */
  const addRef = async () => {
    if (!p.dir || !b?.hf?.pickRef || busy) return;
    const l = await b.hf.pickRef(p.dir).catch((e) => { addMsg({ who: "app", t: errText(e), err: true }); return [] as string[]; });
    if (!l.length) return;
    void send(`[앱] 회원이 참고 영상을 넣었어요: ${l.join(", ")}. 이 스타일대로 만들어 주세요. 먼저 장면을 뽑아 보고 스타일을 짧게 정리해 알려 주세요.`, `참고 영상을 넣었어요 — 이 스타일대로 (${l.map((x) => x.split("/").pop()).join(", ")})`);
  };
  /** 준비하기 — 하이퍼프레임스 규칙 받기 */
  const doSetup = async () => {
    if (!b?.hf?.setup) return;
    setSetting(true);
    try { await b.hf.setup(); const r = await b.hf.ready!(); READY = r; setReady(r); }
    catch (e) { addMsg({ who: "app", t: errText(e), err: true }); }
    finally { setSetting(false); }
  };
  // 가운데 경계 끌기
  const drag = (e: React.MouseEvent) => {
    e.preventDefault();
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    const mv = (ev: MouseEvent) => setLeft(Math.min(75, Math.max(28, ((ev.clientX - box.left) / box.width) * 100)));
    const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); setLeft((v) => { try { localStorage.setItem("ns-chat-left", String(Math.round(v))); } catch {} return v; }); };
    window.addEventListener("mousemove", mv);
    window.addEventListener("mouseup", up);
  };

  const videos = msgs.filter((m) => m.video).map((m) => m.video!) as string[];
  const ps = paras(p.script);
  const chars = p.script.replace(/\s/g, "").length;
  /** 완성 영상 지우기 — 윈도우 휴지통으로 (사장님 "삭제 기능도 넣어주고") */
  const delVideo = async (file: string) => {
    if (!b?.hf?.trash) return;
    if (!window.confirm(`이 영상을 지울까요?\n${file.split(/[\\/]/).pop()}\n\n윈도우 휴지통으로 가요. 필요하면 휴지통에서 되살릴 수 있어요.`)) return;
    try { await b.hf.trash(file); } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); return; }
    set((o) => ({ ...o, ...(o.mp4 === file ? { mp4: undefined } : {}), chat: { ...(o.chat || { msgs: [] }), msgs: (o.chat?.msgs || []).map((m) => (m.video === file ? { ...m, video: undefined, t: `${m.t}\n(이 영상은 지웠어요)` } : m)) } }));
  };
  /** 회원 자료 넣기 — 음악 하나 · 사진·영상 여러 개 → AI편집/assets */
  const addOwn = async (kind: "music" | "media") => {
    if (!p.dir || !b?.hf?.pickOwn || !conn) return;
    let got: { as: string; name: string }[] = [];
    try { got = await b.hf.pickOwn(p.dir, kind); } catch (e) { addMsg({ who: "app", t: errText(e), err: true }); return; }
    if (!got.length) return;
    if (kind === "music") void send(`[앱] 회원이 직접 고른 배경 음악을 AI편집/${got[0].as} 에 넣었어요 (원래 이름 ${got[0].name}). 이 곡을 써 주세요.`, `내 음악을 넣었어요 — ${got[0].name}`);
    else void send(`[앱] 회원이 넣은 사진·영상 ${got.length}개: ${got.map((g) => `AI편집/${g.as} (원래 이름 ${g.name})`).join(", ")}. 하나씩 보고 어디에 쓸지 정해서 가장 잘 보이게 써 주세요.`, `내 사진·영상 ${got.length}개를 넣었어요 — ${got.map((g) => g.name).join(", ")}`);
  };
  const empty = !msgs.length && !busy;
  const notReady = ready && !ready.ok;

  return (
    <div ref={wrapRef} style={{ display: "flex", height: "calc(100vh - 130px)", minHeight: 480, minWidth: 0 }}>
      {/* ── 왼쪽: 대화 ── */}
      <div style={{ width: `${left}%`, minWidth: 0, display: "flex", flexDirection: "column", border: `1px solid ${T.line}`, borderRadius: 16, background: T.card, overflow: "hidden" }}>
        <div ref={listRef} style={{ flex: 1, overflowY: "auto", padding: "16px 16px 8px" }}>
          {notReady && (
            <div style={{ border: `1px solid ${T.line}`, background: T.accentSoft, borderRadius: 12, padding: "12px 14px", marginBottom: 12, fontSize: 13.5, lineHeight: 1.7 }}>
              <b>영상까지 만들려면 준비가 필요해요</b>
              {!ready!.node && <div>· Node.js 가 없어요 — nodejs.org 에서 LTS 를 설치한 뒤 앱을 다시 켜 주세요.</div>}
              {ready!.node && !ready!.skill && <div>· 하이퍼프레임스 규칙 <button type="button" disabled={setting} onClick={() => void doSetup()} style={{ ...btn(true), padding: "3px 10px", fontSize: 12.5, marginLeft: 6 }}>{setting ? "받는 중…" : "받기"}</button></div>}
              {ready!.tools.filter((x) => !x.ok).map((x) => <div key={x.name}>· {x.name} 가 없어요 {x.hint && <span style={{ color: T.sub }}>({x.hint})</span>}</div>)}
              <div style={{ color: T.sub, fontSize: 12.5 }}>대본 쓰기는 지금도 돼요.</div>
            </div>
          )}
          {wait && (
            <div style={{ border: `1px solid ${T.line}`, background: T.accentSoft, borderRadius: 12, padding: "10px 14px", marginBottom: 12, fontSize: 13.5, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ flex: 1 }}>⏸ 사용 한도로 멈춤 — {hm(wait.until)}쯤 자동으로 이어서 해요</span>
              <button type="button" disabled={busy || !conn} onClick={resume} style={{ ...btn(true), padding: "4px 12px", fontSize: 13 }}>지금 이어서</button>
              <button type="button" onClick={() => setChat({ wait: undefined })} style={{ ...btn(), padding: "4px 12px", fontSize: 13 }}>그만</button>
            </div>
          )}
          {empty && (
            <div style={{ padding: "24px 6px", color: T.sub, fontSize: 14.5, lineHeight: 1.8 }}>
              <div style={{ fontFamily: T.serif, fontSize: 22, color: T.text, marginBottom: 8 }}>무엇을 만들까요?</div>
              주제를 말해 주시면 대본부터 같이 써요. 대본이 되면 영상으로 만들고, 고칠 점도 말로 하면 돼요.
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 14 }}>
                {(p.script.trim() ? ["이 대본 한번 다듬어 줘", "이 대본으로 영상 만들어 줘"] : [p.topic?.trim() ? `${p.topic.trim().split("\n")[0].slice(0, 40)} — 대본 써 줘` : "요즘 부동산 이슈로 3분짜리 영상 만들고 싶어"]).map((s) => (
                  <button key={s} type="button" disabled={!conn} onClick={() => void send(s)} style={{ ...btn(), textAlign: "left", fontSize: 14 }}>{s}</button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m) => <Bubble key={m.id} m={m} b={b} dir={p.dir} onBig={setBig} onScript={() => setTab("script")} onVideo={() => setTab("video")} />)}
          {busy && (
            <div style={{ margin: "6px 0 12px" }}>
              {live && <div style={{ ...bubble("ai"), whiteSpace: "pre-wrap" }}><Md t={live} /></div>}
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <WritingBuddy size={72} />
                <div style={{ flex: 1, minWidth: 0 }}><Steps list={steps} running sec={sec} /></div>
              </div>
              {!!shots.length && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 12.5, color: T.sub, marginBottom: 4 }}>AI가 찍어 본 장면 {shots.length}장</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 6 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {shots.map((s) => <img key={s.url} src={s.url} alt="" onClick={() => setBig(s.url)} style={{ width: "100%", borderRadius: 6, border: `1px solid ${T.line}`, cursor: "zoom-in", background: "#000" }} />)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        <div style={{ borderTop: `1px solid ${T.line}`, padding: 10 }}>
          {noAi && <div style={{ fontSize: 13, color: T.danger, marginBottom: 8 }}>이 PC 에서 Claude Code 를 찾지 못했어요. 대화로 만들기는 Claude Code 가 있어야 해요.</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: 13, color: T.sub, flexWrap: "wrap" }}>
            <span>성우</span>
            <button type="button" onClick={() => setPick(true)} style={{ ...btn(), padding: "4px 10px", fontSize: 13 }}>{voiceName} <span style={{ color: T.sub }}>바꾸기 ›</span></button>
            <button type="button" disabled={!conn} onClick={() => void addOwn("media")} title="영상에 넣을 내 사진·영상" style={{ ...btn(), padding: "4px 10px", fontSize: 13 }}>＋ 내 사진·영상</button>
            <button type="button" disabled={!conn} onClick={() => void addOwn("music")} title="유튜브 오디오 보관함 등에서 받은 음악" style={{ ...btn(), padding: "4px 10px", fontSize: 13 }}>＋ 내 음악</button>
            <button type="button" disabled={busy || !conn} onClick={() => void addRef()} title="넣은 영상의 스타일대로 만들어요" style={{ ...btn(), padding: "4px 10px", fontSize: 13 }}>＋ 참고 영상</button>
            <button type="button" onClick={() => { const u = "https://studio.youtube.com/channel/UC/music"; if (b?.openInBrowser) void b.openInBrowser(u); else window.open(u, "_blank"); }} title="유튜브 스튜디오의 무료 음악 — 받은 곡은 [＋ 내 음악]으로" style={{ background: "none", border: "none", color: T.sub, fontSize: 12.5, textDecoration: "underline", cursor: "pointer", padding: "4px 2px" }}>유튜브 무료 음악</button>
            {busy && <span style={{ marginLeft: "auto" }}>만드는 중 {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}</span>}
          </div>
          {!!att.length && (
            <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
              {att.map((x, i) => (
                <div key={x.url} style={{ position: "relative", width: 64, height: 64, borderRadius: 8, overflow: "hidden", border: `1px solid ${T.line}`, background: "#000" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  <button type="button" onClick={() => dropAtt(i)} title="빼기" style={{ position: "absolute", top: 2, right: 2, width: 20, height: 20, borderRadius: 10, border: "none", background: "rgba(0,0,0,.65)", color: "#fff", fontSize: 12, lineHeight: "20px", padding: 0, cursor: "pointer" }}>✕</button>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}
            onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
            onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); addAtt(Array.from(e.dataTransfer.files)); }}>
            <input ref={attRef} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { addAtt(Array.from(e.target.files || [])); e.target.value = ""; }} />
            <button type="button" disabled={!conn} onClick={() => attRef.current?.click()} title="사진 붙이기 — 오류 화면 등 (Ctrl+V 붙여넣기 · 끌어 놓기도 돼요)" style={{ ...btn(), width: 44, height: 44, padding: 0, fontSize: 22, lineHeight: 1 }}>＋</button>
            <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={2} disabled={!conn}
              onPaste={(e) => { const fs = Array.from(e.clipboardData.files || []).filter((f) => f.type.startsWith("image/")); if (fs.length) { e.preventDefault(); addAtt(fs); } }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }}
              placeholder={busy ? "만드는 중에도 보내도 돼요 — 다음 차례에 AI에게 전해요" : "말해 주세요 (Enter 보내기 · Shift+Enter 줄바꿈)"}
              style={{ ...field, flex: 1, resize: "none", fontSize: 15, lineHeight: 1.6 }} />
            {busy && (
              <button type="button" disabled={stopping} onClick={() => void stop()} title="AI가 하던 일을 멈춰요 — 이미 만든 파일은 그대로 있어요"
                style={{ ...btn(), height: 44, color: T.danger, borderColor: T.danger, whiteSpace: "nowrap" }}>{stopping ? "멈추는 중…" : "■ 정지"}</button>
            )}
            <button type="button" disabled={(!input.trim() && !att.length) || !conn} onClick={() => void send()} style={{ ...btn(true), height: 44 }}>보내기</button>
          </div>
        </div>
      </div>

      {/* 가운데 경계 — 끌어서 넓이 바꾸기 */}
      <div onMouseDown={drag} title="끌어서 넓이 바꾸기" style={{ width: 14, flexShrink: 0, cursor: "col-resize", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 4, height: 40, borderRadius: 2, background: T.line }} />
      </div>

      {/* ── 오른쪽: 결과 ── */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}>
          {([["script", "대본"], ["preview", "미리보기"], ["video", `완성 영상${videos.length ? ` ${videos.length}` : ""}`]] as const).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setTab(k)} style={{ ...btn(tab === k), padding: "6px 16px", fontSize: 14 }}>{label}</button>
          ))}
          <span style={{ flex: 1 }} />
          <button type="button" onClick={() => go(2)} style={{ ...btn(), padding: "6px 12px", fontSize: 13 }} title="직접 녹화할 때">큐시트 (녹화용) →</button>
        </div>
        {tab === "script" ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <input value={p.title} onChange={(e) => set((o) => ({ ...o, title: e.target.value }))} placeholder="제목" style={{ ...field, fontSize: 17, padding: "10px 13px", marginBottom: 8 }} />
            <textarea value={p.script} onChange={(e) => set((o) => ({ ...o, script: e.target.value }))}
              placeholder={"대화로 쓰면 여기에 대본이 들어와요.\n직접 써도 되고, 고친 것은 AI도 알아요."}
              style={{ ...field, flex: 1, fontSize: 15.5, lineHeight: 1.8, padding: "14px 16px", resize: "none", minHeight: 0 }} />
            <div style={{ fontSize: 13, color: T.sub, marginTop: 6 }}>문단 {ps.length}개 · {chars}자 · 읽는 데 약 {Math.max(0.1, Math.round(chars / 300 * 10) / 10)}분</div>
            {!!p.sources?.length && (
              <div style={{ marginTop: 6, fontSize: 12.5, color: T.sub, lineHeight: 1.7, maxHeight: 70, overflowY: "auto" }}>
                참고 · {p.sources.map((s, i) => <span key={i}>{i ? " · " : ""}{s.url ? <a href={s.url} target="_blank" rel="noreferrer" style={{ color: T.accent }}>{s.name}</a> : s.name}</span>)}
              </div>
            )}
          </div>
        ) : tab === "preview" ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
            {pv ? <iframe key={pvKey} src={pv} title="미리보기" style={{ flex: 1, width: "100%", border: `1px solid ${T.line}`, borderRadius: 12, background: "#111", minHeight: 0 }} />
              : <div style={{ padding: "40px 10px", color: T.sub, fontSize: 14.5, lineHeight: 1.8 }}>AI가 영상을 짜면 여기에서 바로 볼 수 있어요 (굽지 않아요).<br /><button type="button" disabled={busy} onClick={() => void openPreview()} style={{ ...btn(), marginTop: 10 }}>미리보기 열기</button></div>}
            <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
              <span style={{ flex: 1, fontSize: 12.5, color: T.sub }}>마음에 들면 마지막에 한 번만 MP4로 구워요.</span>
              <button type="button" title="하이퍼프레임스 화면을 새 창으로 열어요" onClick={() => void openPreview(true)} style={{ ...btn(), padding: "5px 12px", fontSize: 13 }}>하이퍼프레임스로 보기</button>
              {pv && <button type="button" onClick={() => setPvKey((k) => k + 1)} style={{ ...btn(), padding: "5px 12px", fontSize: 13 }}>새로고침</button>}
              <button type="button" disabled={busy || !conn} onClick={() => void send("완성이에요. 최종 MP4로 구워 주세요.", "✓ 완성 — 최종 MP4로 구워 줘")} style={{ ...btn(true), padding: "5px 14px", fontSize: 13 }}>최종 MP4 만들기</button>
            </div>
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: "auto" }}>
            {!videos.length && <div style={{ padding: "40px 10px", color: T.sub, fontSize: 14.5, lineHeight: 1.8 }}>아직 구운 영상이 없어요.<br />미리보기로 다 고친 뒤 [최종 MP4 만들기]를 누르면 여기에 생겨요.</div>}
            {videos.map((f, i) => <VideoCard key={f} file={f} b={b} first={videos.length > 1 && i === videos.length - 1} n={i + 1} onDel={() => void delVideo(f)} />)}
          </div>
        )}
      </div>

      {big && <div onClick={() => setBig(null)} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(10,12,16,.8)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "zoom-out" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={big} alt="" style={{ maxWidth: "92vw", maxHeight: "88vh", borderRadius: 8 }} />
      </div>}
      {pick && <div style={{ ...LIGHT_VARS, fontFamily: T.sans }}>
        <VoicePanel initial={{ id: voice, speed: vopt.speed, emotion: vopt.emotion }} pickLabel="이 목소리로" targetCount={0}
          onApply={(o) => { setVoice(o.id); setVopt({ speed: o.speed, emotion: o.emotion }); saveLastVoice({ id: o.id, speed: o.speed, emotion: o.emotion }); set((x) => ({ ...x, auto: { ...(x.auto || {}), voice: o.id, speed: o.speed, emotion: o.emotion } })); setPick(false); }}
          onClose={() => setPick(false)} />
      </div>}
    </div>
  );
}

/** **굵게** 만 살리고, 구분선·# 머리는 걷어 낸다 */
function Md({ t }: { t: string }) {
  const clean = t.replace(/^\s*-{3,}\s*$/gm, "").replace(/^#{1,4}\s+/gm, "").replace(/\n{3,}/g, "\n\n").trim();
  return <>{clean.split(/(\*\*[^*\n]+\*\*)/g).map((s, i) => (/^\*\*[^*]+\*\*$/.test(s) ? <b key={i}>{s.slice(2, -2)}</b> : <React.Fragment key={i}>{s}</React.Fragment>))}</>;
}
/** AI 가 한 일 — 만드는 중엔 펼쳐서, 끝난 뒤엔 접어서 */
function Steps({ list, running, sec }: { list: string[]; running?: boolean; sec?: number }) {
  const [open, setOpen] = useState(false);
  if (!running && !list.length) return null;
  const show = running ? list.slice(-8) : open ? list : [];
  return (
    <div style={{ fontSize: 13, color: T.sub, lineHeight: 1.75, marginTop: 4 }}>
      {!running && <button type="button" onClick={() => setOpen(!open)} style={{ background: "none", border: "none", padding: 0, color: T.sub, fontSize: 12.5, cursor: "pointer", fontFamily: T.sans }}>{open ? "▾" : "▸"} 한 일 {list.length}가지</button>}
      {running && list.length > 8 && <div style={{ color: T.dim }}>… 앞의 {list.length - 8}가지</div>}
      {show.map((s, i) => {
        const cur = running && i === show.length - 1;
        return <div key={i} style={{ display: "flex", gap: 6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: cur ? T.text : T.sub }}>
          <span style={{ color: cur ? T.accent : "#2f9e62", width: 12, flexShrink: 0 }}>{cur ? "●" : "✓"}</span>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{s}</span>
        </div>;
      })}
      {running && !list.length && <div style={{ display: "flex", gap: 6 }}><span style={{ color: T.accent }}>●</span>생각하는 중… {sec ? `${sec}초` : ""}</div>}
    </div>
  );
}

const bubble = (who: ChatMsg["who"]): React.CSSProperties => ({
  maxWidth: "88%", padding: "10px 14px", borderRadius: 14, fontSize: 14.5, lineHeight: 1.7, fontFamily: T.sans,
  ...(who === "me" ? { marginLeft: "auto", background: T.accent, color: "#fff", borderBottomRightRadius: 4 }
    : who === "ai" ? { background: T.hover, color: T.text, borderBottomLeftRadius: 4 }
    : { background: "transparent", color: T.sub, fontSize: 13, padding: "4px 2px" }),
});
function Bubble({ m, b, dir, onScript, onVideo, onBig }: { m: ChatMsg; b: Bridge | null; dir?: string; onScript: () => void; onVideo: () => void; onBig: (u: string) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: m.who === "me" ? "flex-end" : "flex-start", margin: "6px 0 10px" }}>
      {m.steps?.length ? <div style={{ alignSelf: "stretch", marginBottom: 4 }}><Steps list={m.steps} /></div> : null}
      <div style={{ ...bubble(m.who), whiteSpace: "pre-wrap", ...(m.err ? { color: T.danger } : {}) }}><Md t={m.t} /></div>
      {m.queued && <div style={{ fontSize: 12, color: T.sub, marginTop: 3 }}>받았어요 · 지금 하던 일 다음에 AI에게 전해요</div>}
      {m.script && <button type="button" onClick={onScript} style={{ ...btn(), marginTop: 6, padding: "6px 12px", fontSize: 13 }}>📝 대본 {m.script.title ? `"${m.script.title}" ` : ""}· 문단 {m.script.n}개 보기</button>}
      {m.att?.length ? <Att list={m.att} b={b} dir={dir} onBig={onBig} /> : null}
      {m.pics?.length ? <Pics list={m.pics} b={b} dir={dir} onBig={onBig} /> : null}
      {m.finds?.length ? <Finds list={m.finds} b={b} /> : null}
      {m.tracks?.length ? <Tracks list={m.tracks} /> : null}
      {m.video && <div style={{ marginTop: 6, width: "88%" }}><VideoCard file={m.video} b={b} small onOpen={onVideo} /></div>}
    </div>
  );
}
/** 회원이 붙인 사진 — 작게, 누르면 크게 */
function Att({ list, b, dir, onBig }: { list: string[]; b: Bridge | null; dir?: string; onBig: (u: string) => void }) {
  const [urls, setUrls] = useState<(string | null)[]>([]);
  useEffect(() => { if (dir && b?.hf?.fileUrl) void Promise.all(list.map((x) => b.hf!.fileUrl!(dir, x).catch(() => null))).then(setUrls); }, [dir]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap", justifyContent: "flex-end", maxWidth: "88%" }}>
      {list.map((x, i) => urls[i]
        // eslint-disable-next-line @next/next/no-img-element
        ? <img key={x} src={urls[i]!} alt="" onClick={() => onBig(urls[i]!)} style={{ width: 120, maxHeight: 120, objectFit: "cover", borderRadius: 8, border: `1px solid ${T.line}`, cursor: "zoom-in", background: "#000" }} />
        : <div key={x} style={{ width: 120, height: 80, borderRadius: 8, border: `1px solid ${T.line}`, display: "grid", placeItems: "center", fontSize: 12, color: T.sub }}>사진</div>)}
    </div>
  );
}
/** AI 가 만든 시안 그림 — 번호와 설명, 누르면 크게 */
function Pics({ list, b, dir, onBig }: { list: { file: string; cap: string }[]; b: Bridge | null; dir?: string; onBig: (u: string) => void }) {
  const [urls, setUrls] = useState<(string | null)[]>([]);
  useEffect(() => { if (dir && b?.hf?.fileUrl) void Promise.all(list.map((x) => b.hf!.fileUrl!(dir, x.file).catch(() => null))).then(setUrls); }, [dir]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ width: "92%", marginTop: 6, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 8 }}>
      {list.map((x, i) => (
        <div key={i} style={{ border: `1px solid ${T.line}`, borderRadius: 10, background: T.card, overflow: "hidden" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {urls[i] ? <img src={urls[i]!} alt="" onClick={() => onBig(urls[i]!)} style={{ width: "100%", display: "block", cursor: "zoom-in", background: "#000" }} />
            : <div style={{ aspectRatio: "16/9", background: T.hover }} />}
          <div style={{ fontSize: 12.5, padding: "6px 8px", lineHeight: 1.5 }}>{x.cap || x.file}</div>
        </div>
      ))}
    </div>
  );
}
/** 찾은 영상 — 회원이 직접 열어서 캡처 (앱은 받거나 녹화하지 않는다, 2026-12-22) */
/** 무료 음원 목록 — 바로 들어 보기 */
function Tracks({ list }: { list: FreeTrack[] }) {
  return (
    <div style={{ alignSelf: "stretch", marginTop: 6, display: "grid", gap: 6 }}>
      {list.map((x, i) => (
        <div key={x.id} style={{ border: `1px solid ${T.line}`, borderRadius: 10, background: T.card, padding: "8px 10px" }}>
          <div style={{ fontSize: 13.5, color: T.text, marginBottom: 4 }}><b>{i + 1}. {x.title}</b> <span style={{ color: T.sub, fontSize: 12.5 }}>· {x.by} · {x.lic}{x.sec ? ` · ${Math.floor(x.sec / 60)}:${String(x.sec % 60).padStart(2, "0")}` : ""}</span></div>
          <audio src={x.url} controls preload="none" style={{ width: "100%", height: 32 }} />
        </div>
      ))}
    </div>
  );
}
function Finds({ list, b }: { list: ChatFind[]; b: Bridge | null }) {
  const open = (f: ChatFind) => {
    let ok = false;
    try { ok = localStorage.getItem("ns-capture-notice") === "1"; } catch {}
    if (!ok) {
      if (!window.confirm(`${NOTICE}\n\n[확인]을 누르면 크롬에서 영상을 열어요. 도우미 확장으로 캡처해서 프로젝트 폴더에 넣어 주세요.`)) return;
      try { localStorage.setItem("ns-capture-notice", "1"); } catch {}
    }
    let url = f.url;
    const m = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec((f.at || "").trim());
    if (m && /youtube\.com|youtu\.be/.test(url)) {
      const s = m[3] ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
      url += `${url.includes("?") ? "&" : "?"}t=${s}`;
    }
    if (b?.openInBrowser) void b.openInBrowser(url); else window.open(url, "_blank");
  };
  return (
    <div style={{ width: "92%", marginTop: 6, border: `1px solid ${T.line}`, borderRadius: 12, background: T.card, padding: "8px 10px" }}>
      <div style={{ fontSize: 12, color: T.sub, lineHeight: 1.6, marginBottom: 6 }}>⚠ {NOTICE}</div>
      {list.map((f, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderTop: i ? `1px solid ${T.line}` : "none" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.title}</div>
            <div style={{ fontSize: 12.5, color: T.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{[f.channel, f.at ? `${f.at}부터` : "", f.why].filter(Boolean).join(" · ")}</div>
          </div>
          <button type="button" onClick={() => open(f)} style={{ ...btn(), padding: "4px 10px", fontSize: 12.5, flexShrink: 0 }}>열어서 캡처</button>
        </div>
      ))}
      <div style={{ fontSize: 12, color: T.sub, marginTop: 4 }}>캡처한 파일을 프로젝트 폴더(위 [폴더 열기])에 넣고 "넣었어"라고 말해 주세요.</div>
    </div>
  );
}
function VideoCard({ file, b, first, n, small, onOpen, onDel }: { file: string; b: Bridge | null; first?: boolean; n?: number; small?: boolean; onOpen?: () => void; onDel?: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { void b?.hf?.url(file).then(setUrl).catch(() => setUrl(null)); }, [file]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = file.split(/[\\/]/).pop();
  return (
    <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, background: T.card, padding: small ? 8 : 12, marginBottom: small ? 0 : 14 }}>
      {n && <div style={{ fontSize: 13, color: T.sub, marginBottom: 6 }}>{n}번째 영상{first ? " · 최신" : ""}</div>}
      {url ? <video src={url} controls preload="metadata" style={{ width: "100%", borderRadius: 8, background: "#000", display: "block" }} />
        : <div style={{ fontSize: 13, color: T.sub, padding: 10 }}>영상을 찾지 못했어요 (옮기거나 지웠을 수 있어요).</div>}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, fontSize: 12.5, color: T.sub }}>
        <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
        {onOpen && <button type="button" onClick={onOpen} style={{ ...btn(), padding: "3px 10px", fontSize: 12.5 }}>크게</button>}
        <button type="button" onClick={() => void b?.hf?.show(file)} style={{ ...btn(), padding: "3px 10px", fontSize: 12.5 }}>폴더에서 보기</button>
        {onDel && <button type="button" onClick={onDel} style={{ ...btn(), padding: "3px 10px", fontSize: 12.5, color: T.danger }}>삭제</button>}
      </div>
    </div>
  );
}
// desktop 은 다른 곳과 같은 길로 (지금은 안 씀 — 지우지 않게 한 번 참조)
void desktop;
