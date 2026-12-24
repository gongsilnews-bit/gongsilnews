"use client";
/**
 * ✦ AI 자동편집 — ① 대본에서 바로, 진짜 자동으로 "편집 파일(.gss)"을 만들어 동영상studio 편집기로 연다
 *  (2026-12-22 사장님 "자동편집은 말 그대로 진짜 자동 — 링크만 넣었더니 알아서 편집하더라 같은 것", 큐시트는 녹화할 때만)
 *  0) 편집 계획 — 회원 PC 의 AI(Claude Code 등)가 clip 나누기·제목·메인텍스트·움직임·전환·화면 검색어. AI 가 없거나 실패하면 앱이 혼자(문장으로 나누기·낱말 검색)
 *  0') 화면 자료 — clip 마다 Pixabay·위키미디어·공실뉴스 사진에서 찾아 받아 넣는다 (위키미디어는 출처 자막)
 *  1) 큐시트 → 편집 파일 (clip 하나 = 편집기 클립 하나, 화면 = 그 clip 자료)
 *  2) clip 마다 고른 성우 목소리 + 단어 시간 (텍스트 편집 화면에서 단어 칩·AI 목소리로 보인다)
 *  3) 제목 자막·메인텍스트·출처 = 편집기 화면 글자(텍스트) — 회원이 전부 고칠 수 있다
 *  4) 저장(.gss) → 이 프로젝트에 기억 → ④ 편집에서 열린다
 *  대본 글은 절대 바꾸지 않는다. (12-21 의 하이퍼프레임스 MP4 굽기 방식은 12-22 에 뺌)
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { creditShow, paras, putFile, sceneId, scenesOf, scriptOf, type AutoSet, type Project, type Scene } from "../projects";
import { aiList, canRun, cueSheetPrompt, CUE_MOODS, firstPick, pickAi, pickJson, runAi, type AiConn, type FindPlan } from "../ai";
import { fetchPick, findFor, type StockItem } from "./StockFind";
import { AUTO_PACKS, countPieces, type AutoOpts } from "../autoBuild";
import type { Recipe } from "../recipe";
import { STUDIO_VOICES, voicePhoto } from "@/lib/studio-video/voices";
import { lastVoice, saveLastVoice } from "@/components/admin/studio-video/voiceMemory";
import { uid, type Clip, type Layer, type Motion, type Project as EdProject } from "@/components/admin/studio-video/types";
import { VoicePanel } from "@/components/admin/studio-video/Panels";
import { LIGHT } from "@/components/admin/studio-video/ui";
import { T, btn, field } from "./theme";
import { TRANSITIONS } from "@/components/admin/studio-video/transitions";

const LIGHT_VARS = { ...Object.fromEntries(Object.entries(LIGHT).map(([k, v]) => [`--st-${k}`, v])), colorScheme: "light" } as React.CSSProperties;

type Word = { w: string; s: number; e: number };
type VoiceR = { file: string; url: string; duration: number; id: string; text: string; words?: Word[] };
type VideoBridge = {
  voice?: (dir: string, text: string, voiceId: string, opts?: Record<string, unknown>) => Promise<VoiceR>;
  typecast?: { voices: (refresh?: boolean) => Promise<{ id: string; name: string; preview?: string }[]> };
  eleven?: { voices: (refresh?: boolean) => Promise<{ id: string; name: string; preview?: string }[]>; setKey?: (k: string) => Promise<unknown> };
  project?: {
    importText?: (text: string) => Promise<{ project: EdProject; skipped: string[] }>;
    flush?: (p: EdProject) => Promise<{ savedAt: string }>;
    save: (p: EdProject) => Promise<unknown>;
  };
  onProgress?: (fn: (text: string, frac?: number) => void) => () => void;
};
const studio = () => (typeof window !== "undefined" ? (window as unknown as { gongsilStudio?: { video?: VideoBridge } }).gongsilStudio ?? null : null);

const MOVES = ["줌인", "줌아웃", "오른쪽으로", "왼쪽으로"];
const MOTION: Record<string, Motion> = { 줌인: "zoomIn", 줌아웃: "zoomOut", 오른쪽으로: "leftRight", 왼쪽으로: "rightLeft", 아래로: "topBottom", 멈춤: "none" };
const TRANS: Record<string, string> = { 서서히: "fade", 밀기: "slideleft", 위로밀기: "slideup", 확대: "zoomin", 닦아내기: "wiperight" };

/** 큐시트 → clip 재료 (말 없는 장면의 자료는 다음 말하는 clip 앞에 그 초만큼) */
type Item = { n: number; say: string; file: string; kind: "image" | "video" | ""; move: string; trans: string; sound: boolean; credit: string; title: string; title2: string; head: string; before: { file: string; kind: "image" | "video"; seconds: number; credit: string }[] };
function itemsOf(p: Project): Item[] {
  const fileOf = (slot?: number | null) => {
    if (typeof slot !== "number" || slot <= 0 || !p.dir) return null;
    const f = p.files.find((x) => x.slot === slot);
    return f ? { file: `${p.dir}\\${f.name}`, kind: f.kind, credit: creditShow(p, f.name) } : null;
  };
  const out: Item[] = [];
  let before: Item["before"] = [];
  let pendHead = "", title = p.title.trim(), title2 = "";
  for (const x of scenesOf(p)) {
    const f = fileOf(x.media);
    if (x.head?.trim()) pendHead = x.head.trim();
    if (x.title?.trim()) title = x.title.trim();
    if (x.title2?.trim()) title2 = x.title2.trim();
    if (!x.say.trim()) {
      if (f) before.push({ ...f, seconds: Math.max(1, x.sec || 3) });
      continue;
    }
    out.push({
      n: out.length + 1, say: x.say.trim(), file: f?.file || "", kind: f?.kind || "", move: x.move || MOVES[out.length % MOVES.length], trans: x.trans || "서서히", sound: !!x.sound,
      credit: f?.credit || "", title, title2, head: pendHead.replace(/\s*\/\s*/g, " "), before,
    });
    before = [];
    pendHead = "";
  }
  return out;
}


/** 대본 → 문장 (마침표·물음표·느낌표·줄바꿈에서) — 이어 붙이면 대본과 같은 글 (Steps.sentencesOf 와 같음) */
function sentencesOf(text: string) {
  const out: string[] = [];
  for (const line of text.replace(/\r/g, "").split(/\n+/)) for (const t of line.split(/(?<=[.!?。…])\s+/)) if (t.trim()) out.push(t.trim());
  return out;
}
const MOVE_OK = ["줌인", "줌아웃", "오른쪽으로", "왼쪽으로", "아래로", "멈춤"];
const TRANS_OK = ["바로", "밀기", "위로밀기", "확대", "닦아내기"];
const clean = (v: unknown) => String(v ?? "").replace(/^["'“”]+|["'“”.]+$/g, "").trim();
/** AI 없이 — 문단 안에서 한두 문장씩(80자 안팎) clip 으로 */
function simpleClips(script: string): Scene[] {
  const out: Scene[] = [];
  for (const para of paras(script)) {
    let cur = "";
    for (const t of sentencesOf(para)) {
      if (cur && (cur + " " + t).length > 80) { out.push({ id: sceneId(), say: cur }); cur = t; }
      else cur = cur ? `${cur} ${t}` : t;
    }
    if (cur) out.push({ id: sceneId(), say: cur });
  }
  return out;
}
/** AI 없이 찾는 검색어 — 문장의 긴 낱말 두셋 (조사 떼고, 한국어로 찾는다) */
const JOSA = /(으로서|으로써|에서는|에게서|으로|에서|에게|까지|부터|처럼|보다|이라|이다|입니다|합니다|했다|하는|하고|라는|이란|은|는|이|가|을|를|의|에|와|과|도|만|로)$/;
function simplePlan(say: string): FindPlan {
  const words = say.replace(/[^가-힣A-Za-z0-9\s]/g, " ").split(/\s+/).map((w) => w.replace(JOSA, "")).filter((w) => w.length >= 2 && !/^\d+$/.test(w));
  const top = [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 3);
  return { kind: "video", en: top.length ? [top.slice(0, 2).join(" "), top[0]] : [], ko: "" };
}
const errText = (e: unknown) => String((e as Error)?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");

export type RunInput = Omit<AutoOpts, "log" | "live" | "report">;
export default function AutoEdit({ p, set, recipe, onClose, onDone, onRun, cueOnly }: { p: Project; set: (fn: (p: Project) => Project) => void; recipe?: Recipe; onClose: () => void; onDone: (gss: string) => void;
  /** ② 큐시트 [AI 보이스로 편집] — 큐시트 clip·자료 그대로, 성우만 고른다 (2026-12-24 사장님) */ cueOnly?: boolean;
  /** 대본에서 새로 자동 — 기록 페이지에서 만든다 */ onRun?: (o: RunInput, set: AutoSet) => void }) {
  const s = studio();
  // 고른 것 — 이 프로젝트에 남긴 것 → 지난번 고른 것 → 기본 (2026-12-22 사장님 "그 사항이 저장되어도")
  const saved = useMemo(() => { if (p.auto) return p.auto; try { return JSON.parse(localStorage.getItem("ns-auto-last") || "{}") as NonNullable<Project["auto"]>; } catch { return {}; } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [voice, setVoice] = useState(() => saved.voice || lastVoice()?.id || "Charon");
  const [el, setEl] = useState<{ id: string; name: string; preview?: string }[]>([]);
  // 일레븐랩스 — 이 앱은 회원 본인 키. 키가 없으면 목록에 [키 연결하기]만 보이고, 고르면 키 넣는 칸이 열린다 (2026-12-22 사장님: "일레븐랩스 음성이 보이도록")
  const [tc, setTc] = useState<{ id: string; name: string; preview?: string }[]>([]); // 타입캐스트 — 설정 [AI 보이스 연결]에서 키 (2026-12-22)
  const [elKey, setElKey] = useState<string | null>(null);
  const [elBusy, setElBusy] = useState(false);
  const connectEl = async () => {
    const k = (elKey || "").trim();
    if (!k || !s?.video?.eleven?.setKey) return;
    setElBusy(true); setErr("");
    try {
      await s.video.eleven.setKey(k);
      const v = await s.video.eleven.voices(true);
      setEl(v); setElKey(null);
      if (v[0]) setVoice(v[0].id);
    } catch (e) { setErr(errText(e)); }
    finally { setElBusy(false); }
  };
  const [pick, setPick] = useState(false);
  const [vopt, setVopt] = useState(() => (saved.voice ? { speed: saved.speed || 1, emotion: saved.emotion } : { speed: lastVoice()?.speed || 1, emotion: lastVoice()?.emotion }));
  const groups: { label: string; list: { id: string; name: string }[]; empty?: React.ReactNode }[] = [
    { label: "Gemini", list: STUDIO_VOICES.map((v) => ({ id: v.id, name: `${v.name} · ${v.kind}` })) },
    { label: "일레븐랩스", list: el, empty: <div onClick={() => { setPick(false); setElKey(""); }} style={{ padding: "7px 12px", fontSize: 13.5, cursor: "pointer", color: T.text }}>＋ 일레븐랩스 키 연결하기…</div> },
    { label: "타입캐스트", list: tc, empty: <div style={{ padding: "7px 12px", fontSize: 12.5, color: T.sub }}>설정 › AI 보이스 연결에서 키를 넣으면 보여요</div> },
  ];
  const voiceName = groups.flatMap((g) => g.list).find((v) => v.id === voice)?.name || voice;
  // 편집 계획 AI — 이 PC 에서 바로 돌릴 수 있는 것만 (Claude Code 등). 없으면 앱이 혼자
  const [ais, setAis] = useState<AiConn[]>([]);
  const [aiId, setAiId] = useState("");
  const [mood, setMood] = useState(saved.mood || "");
  const [packId, setPackId] = useState(saved.pack || "news"); // "auto" = AI 가 고르기
  const [request, setRequest] = useState(saved.request || "");
  const [ref, setRef] = useState(saved.ref || "");
  const [find, setFind] = useState<"" | "video" | "photo" | "none">((saved.find as "" | "video" | "photo" | "none") || "");
  // 큐시트를 이미 짜 두었으면(녹화용) 그것을 쓸지 — 아니면 대본에서 새로 자동 (2026-12-22)
  const hasCue = (p.scenes || []).some((x) => typeof x.media === "number" || x.head || x.title2);
  const [useCue, setUseCue] = useState(!!cueOnly); // 기본은 늘 대본에서 새로 자동 — 지난 자동편집이 큐시트에 남아 저절로 켜지던 것 (2026-12-22)
  const [step, setStep] = useState<string[]>([]);
  const [live, setLive] = useState(""); // 지금 하는 일 한 줄
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sec, setSec] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const items = useMemo(() => itemsOf(p), [p]);
  const nClip = useCue ? items.length : countPieces(p.script);
  const ai = ais.find((a) => a.id === aiId);

  useEffect(() => {
    void s?.video?.eleven?.voices().then(setEl).catch(() => {});
    void s?.video?.typecast?.voices().then(setTc).catch(() => {});
    void aiList().then(async (l) => {
      const ok = l.filter((a) => canRun(a));
      setAis(ok);
      const first = await firstPick(l);
      const want = saved.ai !== undefined ? saved.ai : first;
      setAiId(want === "" || ok.some((a) => a.id === want) ? want : ok[0]?.id || "");
    }).catch(() => {});
  }, [s]);
  useEffect(() => {
    if (!busy) return;
    const t0 = Date.now();
    const iv = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(iv);
  }, [busy]);

  const stopSample = () => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(false);
  };
  const sample = () => {
    if (playing) return stopSample();
    const url = voice.startsWith("el_") ? el.find((x) => x.id === voice)?.preview : voice.startsWith("tc_") ? tc.find((x) => x.id === voice)?.preview : voicePhoto(voice).replace(/\.webp(\?.*)?$/, ".mp3");
    if (!url) return;
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => { if (audio.current === a) stopSample(); };
    setPlaying(true);
    void a.play().catch(() => stopSample());
  };
  useEffect(() => stopSample, [voice]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    const vb = s?.video;
    if (!vb?.voice || !vb.project?.importText || !p.dir) return setErr("AI 자동편집은 데스크톱 앱에서 돼요.");
    setBusy(true);
    setErr("");
    saveLastVoice({ id: voice, speed: vopt.speed, emotion: vopt.emotion });
    const keep: AutoSet = { voice, speed: vopt.speed, emotion: vopt.emotion, pack: packId, mood, find, ai: aiId, request: request.trim(), ref: ref.trim() };
    set((o) => ({ ...o, auto: keep }));
    try { localStorage.setItem("ns-auto-last", JSON.stringify(keep)); } catch {}
    const log = (t: string) => setStep((x) => [...x, t]);
    setStep([]);
    try {
      // v2 — 대본에서 바로: 빠른 컷 · 실사진 · 스타일 팩. 만드는 것은 [자동편집 기록] 페이지에서 (2026-12-22 사장님 "새로운 페이지로 넘어가면서 기록")
      if (!useCue && onRun) {
        const pk = packId === "auto" ? null : AUTO_PACKS.find((x) => x.id === packId) || AUTO_PACKS[0];
        onRun({ p, recipe, ai, voice, emotion: vopt.emotion, speed: vopt.speed, pack: pk, find, mood, request, ref },
          { ...keep, voiceName, packLabel: pk ? pk.label : "AI가 고르기", aiName: ai?.name || "" });
        return;
      }
      let np = p; // 이 자동편집이 채운 프로젝트 (clip·자료·출처)
      if (!useCue) {
        if (!p.script.trim()) throw new Error("대본이 비어 있어요.");
        // ⓐ 편집 계획 — AI 가 clip 나누기·자막·제목·움직임·전환·화면 검색어
        let scenes: Scene[] = [];
        let plans: FindPlan[] = [];
        if (ai) {
          log(`ⓐ ${ai.name}가 편집 계획을 짜는 중 (1~2분)`);
          try {
            const sents = sentencesOf(p.script);
            const ans = await runAi(ai, cueSheetPrompt(recipe, p, sents, mood, ""), { onProgress: (ev) => setLive(ev.t ? ev.t.slice(0, 100) : "생각 중…") });
            const raw = (pickJson<{ clips?: unknown[] }>(ans)?.clips || []).map((v) => (v || {}) as Record<string, unknown>);
            let next = 1;
            for (const c of raw) {
              const from = Number(c.from), to = Number(c.to);
              if (from !== next || !(to >= from) || to > sents.length) throw new Error("문장 번호가 어긋남");
              const mv = clean(c.move), tr = clean(c.trans).replace(/\s+/g, "");
              scenes.push({ id: sceneId(), say: sents.slice(from - 1, to).join(" "), head: clean(c.cap) || undefined, title: clean(c.title) || undefined, title2: clean(c.title2) || undefined,
                move: MOVE_OK.includes(mv) ? mv : undefined, trans: TRANS_OK.includes(tr) ? tr : undefined });
              const en = (Array.isArray(c.en) ? c.en : [c.en]).map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, 3);
              plans.push({ kind: c.kind === "photo" ? "photo" : "video", en, ko: String(c.ko ?? "").trim().slice(0, 30) });
              next = to + 1;
            }
            if (next !== sents.length + 1) throw new Error("문장이 빠짐");
          } catch (e) {
            log(`  · AI 계획을 쓰지 못해 앱이 혼자 나눠요 (${errText(e)})`);
            scenes = []; plans = [];
          }
        }
        if (!scenes.length) {
          if (!ai) log("ⓐ 대본을 문장으로 나누는 중 (AI 없이)");
          scenes = simpleClips(p.script);
          plans = scenes.map((x) => simplePlan(x.say));
        }
        if (!scenes[0].title) scenes[0].title = p.title.trim() || undefined;
        if (find === "video" || find === "photo") plans = plans.map((x) => ({ ...x, kind: find }));
        // ⓑ 화면 자료 — clip 마다 무료 자료실에서 찾아 첫째(겹치지 않게)를 받아 넣는다
        const files: Project["files"] = [], credits: NonNullable<Project["credits"]> = [];
        if (find !== "none") {
          log(`ⓑ 화면 자료 찾는 중 — clip ${scenes.length}개 (Pixabay·위키미디어·공실뉴스 사진)`);
          const used = new Set<string>();
          let slot = 1, k = 0, got = 0;
          const one = async (): Promise<void> => {
            const i = k++;
            if (i >= scenes.length) return;
            const pl = plans[i];
            if (pl && (pl.en.length || pl.ko)) {
              const l: StockItem[] = await findFor(pl).catch(() => []);
              const item = l.find((x) => !used.has(x.id));
              if (item) {
                used.add(item.id);
                const g = await fetchPick(i, item).catch(() => null);
                if (g) {
                  const my = slot++;
                  const saved = await putFile(p.id, my, g.file).catch(() => "");
                  if (saved) {
                    files.push({ slot: my, name: saved, kind: item.kind === "video" ? "video" : "image" });
                    scenes[i] = { ...scenes[i], media: my, src: "stock" };
                    credits.push({ name: saved, source: item.source, credit: item.credit, page: item.page || undefined, show: item.source === "Wikimedia" ? item.credit : undefined });
                    got++;
                  }
                }
              }
            }
            setLive(`화면 자료 ${got}/${scenes.length}`);
            return one();
          };
          await Promise.all([one(), one(), one()]); // 셋씩 (Pixabay 한도 1분 100번)
          log(`  · ${got}개 clip에 넣었어요${got < scenes.length ? ` · ${scenes.length - got}개는 앞뒤 화면으로 채워요` : ""}`);
        }
        // 이 프로젝트에 남긴다 — ② 큐시트에서도 보이고, 녹화할 때 그대로 쓸 수 있다
        np = { ...p, scenes, script: scriptOf(scenes), files: files.sort((a, b) => a.slot - b.slot), credits: [...(p.credits || []).filter((c) => !files.some((f) => f.name === c.name)), ...credits] };
        const keep = np;
        set((o) => ({ ...o, scenes: keep.scenes, script: keep.script, files: keep.files, credits: keep.credits }));
      }
      const items = itemsOf(np);
      if (!items.length) throw new Error("읽을 대본이 없어요.");
      // ① 편집 파일 — clip 차례대로 (말 없는 자료는 그 앞에 초만큼)
      log(`① 편집 파일 만드는 중 — clip ${items.length}개`);
      const plan: ({ kind: "say"; i: number } | { kind: "before"; i: number; k: number })[] = [];
      const jclips: Record<string, unknown>[] = [];
      items.forEach((c, i) => {
        c.before.forEach((b, k) => {
          plan.push({ kind: "before", i, k });
          jclips.push(b.kind === "video" ? { file: b.file, from: 0, to: b.seconds, audio: false } : { file: b.file, seconds: b.seconds });
        });
        plan.push({ kind: "say", i });
        jclips.push(c.file ? { file: c.file, say: c.say } : { say: c.say });
      });
      const off = vb.onProgress?.((t) => setLive(t));
      let r: { project: EdProject; skipped: string[] };
      try { r = await vb.project.importText(JSON.stringify({ format: "gongsil-video", version: 1, name: p.title || "AI 자동편집", ratio: "16:9", voice, subtitles: true, clips: jclips })); }
      finally { off?.(); }
      const ep = r.project;
      ep.settings.voice = { ...ep.settings.voice, id: voice, speed: vopt.speed, ...(vopt.emotion ? { emotion: vopt.emotion } : {}) } as EdProject["settings"]["voice"];
      const clips = ep.scenes.flatMap((x) => x.clips);
      if (clips.length !== plan.length) throw new Error("편집 파일의 clip 수가 큐시트와 달라요. 다시 눌러 주세요.");
      if (r.skipped.length) log(`  · 빠진 자료: ${r.skipped.join(", ")}`);

      // 화면 — 움직임·전환·영상 소리 (큐시트 그대로)
      plan.forEach((x, j) => {
        const c = clips[j];
        const it = items[x.i];
        const a = c.visual?.asset ? ep.assets[c.visual.asset] : null;
        if (x.kind === "say") {
          if (a?.kind === "image" && MOTION[it.move]) c.motion = MOTION[it.move];
          if (a?.kind === "video") { delete c.visualHold; c.visualVolume = it.sound ? 1 : 0; } // 짧은 영상은 처음부터 반복 (멈춤 화면 없이)
        } else if (a?.kind === "video") c.visualVolume = 0;
        const first = x.kind === "before" ? x.k === 0 : !it.before.length;
        const tr = first ? TRANS[it.trans] || (TRANSITIONS.some((t) => t.id === it.trans) ? it.trans : undefined) : "fade"; // 큐시트에서 고른 편집기 전환(기본·고급) 그대로
        if (j > 0 && tr) c.trans = { type: tr, a: 0.25, b: 0.25 };
      });
      // 자료가 없는 clip — 검은 화면 대신 앞(없으면 뒤) clip 화면을 이어서
      clips.forEach((c, j) => {
        if (c.visual) return;
        const near = [...clips.slice(0, j)].reverse().find((x) => x.visual) || clips.slice(j + 1).find((x) => x.visual);
        if (near?.visual) { c.visual = { ...near.visual }; c.motion = c.motion || "zoomIn"; }
      });

      // ② 성우 목소리 — clip 마다 (목소리 길이 = clip 길이), 단어 시간까지
      log(`② 성우 목소리 만드는 중 — clip ${items.length}개`);
      const says = plan.map((x, j) => (x.kind === "say" ? j : -1)).filter((j) => j >= 0);
      let done = 0, k = 0, fail = "";
      const one = async () => {
        while (k < says.length) {
          const c = clips[says[k++]];
          try {
            const v = await vb.voice!(ep.dir, c.text, voice, vopt.emotion ? { emotion: vopt.emotion } : undefined);
            c.voice = { file: v.file, url: v.url, duration: v.duration, id: v.id, text: v.text };
            c.words = v.words || [];
            delete c.hold;
          } catch (e) { fail = fail || errText(e); }
          setLive(`목소리 ${++done}/${says.length}`);
        }
      };
      await Promise.all([one(), one()]); // 둘씩 (셋이면 성우 API 분당 한도에 자주 걸렸다)
      // 목소리를 못 만들면 편집기로 넘어가지 않고 까닭을 보여 준다 — 예전엔 소리 없는 편집 파일이 조용히 열렸다 (2026-12-22 사장님 "소리 안나오는데")
      if (fail) {
        const ok = says.filter((j) => clips[j].voice).length;
        throw new Error(`성우 목소리를 ${says.length - ok}개 못 만들었어요.\n${fail}`);
      }

      // ③ 제목 자막·메인텍스트·출처 — 편집기 화면 글자 (고칠 수 있게)
      log("③ 제목 자막·메인텍스트·출처 넣는 중");
      const layers: Layer[] = ep.layers || [];
      const box = { box: true, boxColor: "#000000", boxOpacity: 0.55, font: "Pretendard", bold: true, color: "#FFFFFF" };
      // 제목 자막 — 같은 제목·소주제가 이어지는 clip 끼리 하나 (위쪽)
      let run: { text: string; from: string; to: string } | null = null;
      const flushTitle = () => { if (run?.text) layers.push({ id: uid(), type: "text", name: "제목 자막", text: run.text, from: run.from, to: run.to, pos: "top", size: 70, ...box, track: 2 } as Layer); run = null; };
      plan.forEach((x, j) => {
        const it = items[x.i];
        const text = [it.title, it.title2].filter(Boolean).join(" | ");
        if (run && run.text === text) run.to = clips[j].id;
        else { flushTitle(); run = { text, from: clips[j].id, to: clips[j].id }; }
      });
      flushTitle();
      plan.forEach((x, j) => {
        const it = items[x.i];
        const c = clips[j];
        // 메인텍스트(head) — 그 clip 이 시작할 때 3초, 자막 위쪽에 큰 띠
        if (x.kind === "say" && it.head) layers.push({ id: uid(), type: "text", name: "메인텍스트", text: it.head, from: c.id, to: c.id, te: 3, x: 0.5, y: 0.7, size: 115, ...box, boxColor: "#1e2a5a", boxOpacity: 0.9, track: 3 } as Layer);
        // 출처 — 그 자료가 보이는 동안 오른쪽 위에 작게 (위키미디어 사진은 반드시)
        const credit = x.kind === "say" ? it.credit : it.before[x.k]?.credit;
        if (credit) layers.push({ id: uid(), type: "text", name: "출처", text: credit, from: c.id, to: c.id, x: 0.86, y: 0.05, size: 42, ...box, bold: false, boxOpacity: 0.45, track: 4 } as Layer);
      });
      ep.layers = layers;
      ep.tl = { v: Math.max(ep.tl?.v || 1, 4), a: ep.tl?.a || 3 };

      // ④ 저장 → ④ 편집에서 연다
      log("④ 편집 파일 저장");
      setLive("");
      if (vb.project.flush) await vb.project.flush(ep);
      else await vb.project.save(ep);
      log(`✓ 완성 — ${(ep.file || ep.dir).split("\\").pop()}`);
      onDone(ep.file || ep.dir);
    } catch (e) {
      setErr(`만들지 못했어요: ${errText(e)}`);
      setLive("");
      setBusy(false);
    }
  };

  const face = voice.startsWith("el_") || voice.startsWith("tc_") ? null : voicePhoto(voice);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(20,24,32,.35)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => !busy && onClose()}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 540, maxWidth: "92vw", background: T.card, borderRadius: 16, border: `1px solid ${T.line}`, boxShadow: "0 20px 60px rgba(0,0,0,.18)", padding: "22px 24px", fontFamily: T.sans }}>
        <div style={{ fontFamily: T.serif, fontSize: 22, marginBottom: 4 }}>{cueOnly ? "AI 보이스로 편집" : "✦ AI 자동편집"}</div>
        {cueOnly ? <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.6, marginBottom: 16 }}>녹화 없이 <b style={{ color: T.text }}>AI 성우가 clip마다 읽고</b>, 큐시트에 넣은 사진·영상·움직임·전환·자막을 그대로 넣어 <b style={{ color: T.text }}>편집기</b>에서 열어요. 대본 글은 그대로예요.</div> :
        <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.6, marginBottom: 16 }}>대본만 있으면 <b style={{ color: T.text }}>알아서 편집</b>해요. clip 나누기 · 성우 목소리 · 자막 · 제목 · 화면 자료(무료 영상·사진)까지 넣어 <b style={{ color: T.text }}>편집기</b>에서 열고, 무엇이든 고칠 수 있어요. 대본 글은 그대로예요.</div>}

        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>성우</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
          {face
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={face} alt="" width={40} height={40} style={{ borderRadius: 20, objectFit: "cover", flexShrink: 0, background: T.hover }} />
            : <div style={{ width: 40, height: 40, borderRadius: 20, background: T.hover, flexShrink: 0 }} />}
          {/* 성우가 많으면(일레븐랩스 100명 넘게) 윈도우 기본 목록이 화면 위로 크게 튀어나와서 — 창 안 목록으로 (2026-12-22 사장님 "왜 위로 나오고 그래") */}
          <button type="button" disabled={busy} onClick={() => setPick(true)} style={{ ...field, flex: 1, textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center" }}>
            <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{voiceName}</span>
            <span style={{ color: T.sub, marginLeft: 6 }}>바꾸기 ›</span>
          </button>
          <button type="button" style={btn()} onClick={sample}>{playing ? "■ 정지" : "▶ 듣기"}</button>
        </div>
        {elKey !== null && (
          <div style={{ margin: "-6px 0 14px", padding: 12, borderRadius: 10, background: T.hover }}>
            <div style={{ fontSize: 12.5, color: T.sub, lineHeight: 1.6, marginBottom: 8 }}>일레븐랩스 사이트 [Developers → API Keys]에서 만든 키를 넣어 주세요. 키는 이 PC 에만 잠가 두고 다른 곳으로 보내지 않아요. 요금은 회원 일레븐랩스 계정에서 나가요.</div>
            <div style={{ display: "flex", gap: 8 }}>
              <input type="password" autoFocus value={elKey} onChange={(e) => setElKey(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void connectEl(); }} placeholder="sk_…" style={{ ...field, flex: 1 }} />
              <button type="button" style={btn(true)} disabled={elBusy || !elKey.trim()} onClick={() => void connectEl()}>{elBusy ? "연결 중…" : "연결"}</button>
              <button type="button" style={btn()} disabled={elBusy} onClick={() => setElKey(null)}>취소</button>
            </div>
          </div>
        )}

        {!cueOnly && <>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>스타일 <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400 }}>· 자막 · 제목 띠 · 정보 바 · 전환 · 배경 음악이 한 벌로</span></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 14 }}>
          {[{ id: "auto", label: "✦ AI가 고르기", desc: "대본·요청·참고 주소를 보고 AI가 맞는 스타일을 골라요", swatch: [T.accent, "#ffffff"] }, ...AUTO_PACKS].map((x) => { const on = packId === x.id; return (
            <button key={x.id} type="button" title={x.desc} disabled={busy || useCue} onClick={() => setPackId(x.id)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 8px", borderRadius: 9, border: `1.5px solid ${on ? T.accent : T.line}`, background: on ? T.accentSoft : T.card, cursor: "pointer", fontFamily: T.sans, fontSize: 12.5, fontWeight: on ? 700 : 500, color: T.text, textAlign: "left" }}>
              <span style={{ width: 22, height: 22, borderRadius: 5, flexShrink: 0, background: `linear-gradient(135deg, ${x.swatch[0]} 50%, ${x.swatch[1]} 50%)`, border: `1px solid ${T.line}` }} />
              <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.label}</span>
            </button>); })}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>스타일 요청 <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400 }}>· 안 써도 돼요</span></div>
        <textarea value={request} disabled={busy || useCue} onChange={(e) => setRequest(e.target.value)} rows={2} placeholder="예: 다큐처럼 진지하게 · 메인텍스트는 숫자를 크게 · 실제 인물 사진을 많이" style={{ ...field, resize: "vertical", fontSize: 13.5, lineHeight: 1.6, marginBottom: 8 }} />
        <input value={ref} disabled={busy || useCue} onChange={(e) => setRef(e.target.value)} placeholder="참고 주소 (유튜브·블로그 등, 안 써도 돼요)" style={{ ...field, fontSize: 13.5, marginBottom: 4 }} />
        <div style={{ fontSize: 12, color: T.sub, marginBottom: 14 }}>참고 주소는 편집 계획 AI가 열어 분위기·말투를 참고해요. 유튜브는 제목·설명 정도만 읽을 수 있어요.</div>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>분위기</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {CUE_MOODS.map(([id, name]) => { const on = mood === id; return <button key={id} type="button" disabled={busy || useCue} onClick={() => setMood(id)} style={{ ...btn(on), padding: "6px 14px", fontSize: 13 }}>{on ? "✓ " : ""}{name}</button>; })}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>화면 자료 <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400 }}>· Pixabay·위키미디어·공실뉴스 사진에서 찾아 넣어요</span></div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {([["", "알아서"], ["video", "영상만"], ["photo", "사진만"], ["none", "찾지 않기"]] as const).map(([id, name]) => { const on = find === id; return <button key={id || "auto"} type="button" disabled={busy || useCue} onClick={() => setFind(id)} style={{ ...btn(on), padding: "6px 14px", fontSize: 13 }}>{on ? "✓ " : ""}{name}</button>; })}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>편집 계획</div>
        <select value={aiId} disabled={busy || useCue} onChange={(e) => { setAiId(e.target.value); if (e.target.value) pickAi(e.target.value); }} style={{ ...field, marginBottom: 6 }}>
          {ais.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          <option value="">AI 없이 — 앱이 문장으로 나눠요 (빠름)</option>
        </select>
        <div style={{ fontSize: 12.5, color: T.sub, marginBottom: 14 }}>{ai ? "AI가 clip 나누기 · 메인텍스트 · 제목 · 움직임 · 전환 · 화면 검색어를 정해요 (1~2분)." : "AI 없이 하면 제목·메인텍스트는 비어 있고, 화면은 문장 낱말로 찾아요."}</div>
        {hasCue && <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 14, cursor: "pointer" }}>
          <input type="checkbox" checked={useCue} disabled={busy} onChange={(e) => setUseCue(e.target.checked)} />
          ② 큐시트에 짜 둔 clip·자료 그대로 쓰기 <span style={{ color: T.sub }}>(끄면 대본에서 새로 자동)</span>
        </label>}
        </>}
        <div style={{ fontSize: 12.5, color: T.sub, marginBottom: 12 }}>{useCue ? `clip ${nClip}개 · 큐시트대로` : `화면 약 ${nClip}컷 — 문장마다 화면이 바뀌어요 (긴 문장은 둘로). 주제 묶음·자막은 편집 계획에서 정해요`}</div>

        {step.length > 0 && <div style={{ background: T.hover, borderRadius: 10, padding: "10px 12px", fontSize: 13, lineHeight: 1.7, marginBottom: 12, whiteSpace: "pre-wrap" }}>{step.join("\n")}{busy ? `  (${sec}초)` : ""}{live ? <div style={{ color: T.sub, fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>· {live}</div> : null}</div>}
        {err && <div style={{ fontSize: 13, color: "#b42318", marginBottom: 12, whiteSpace: "pre-wrap" }}>{err}</div>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" style={btn()} disabled={busy} onClick={onClose}>닫기</button>
          <button type="button" style={btn(true)} disabled={busy || !p.script.trim()} onClick={() => void start()}>{busy ? "만드는 중…" : "시작"}</button>
        </div>
      </div>
      {/* 편집기와 같은 "AI 목소리 설정" 큰 창 — 얼굴·소개·듣기 카드 (2026-12-22 사장님 "이런식으로", 색은 바깥 화면 미색·남색) */}
      {pick && <div onClick={(e) => e.stopPropagation()} style={{ ...LIGHT_VARS, fontFamily: T.sans }}>
        <VoicePanel initial={{ id: voice, speed: vopt.speed, emotion: vopt.emotion }} pickLabel="이 목소리로" targetCount={0}
          onApply={(o) => { setVoice(o.id); setVopt({ speed: o.speed, emotion: o.emotion }); saveLastVoice({ id: o.id, speed: o.speed, emotion: o.emotion }); setPick(false); void s?.video?.eleven?.voices().then(setEl).catch(() => {}); void s?.video?.typecast?.voices().then(setTc).catch(() => {}); }}
          onClose={() => setPick(false)} />
      </div>}
    </div>
  );
}
