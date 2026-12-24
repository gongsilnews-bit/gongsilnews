"use client";
/**
 * ✦ AI 자동편집 v2 — 영상 품질 먼저 (2026-12-22 사장님 "영상이 너무 단순하고 촌스러워서 · 영상 퀄리티가 중요해 · 다시 제대로")
 *  1) 편집 계획 (회원 AI 한 번) — 문장 번호로 주제 묶음(group) · 메인텍스트 · 소주제 · 전환 · 화면 검색어
 *     + real: 실제 인물·장소·사건의 영어 고유명사 → 위키미디어 실사진 (사장님 "해당하는 영상도 찾아 왔으면")
 *  2) 빠른 컷 — 문장 하나 = 편집기 clip 하나, 문장마다 다른 화면 (긴 문장은 쉼표에서 둘로)
 *  3) 화면 자료 — 묶음마다 [위키미디어 실사진 ↔ Pixabay 영상·사진] 번갈아, 겹치지 않게, 위키미디어는 출처 자막
 *  4) 스타일 팩 한 벌 — 자막 모양 · 제목 띠 · 정보 바(템플릿 그래픽) · 묶음 사이 전환+효과음 · 배경 음악 (편집기 [AI 편집] 의 부품 그대로)
 *  대본 글자는 한 글자도 바꾸지 않는다. 결과는 편집기 편집 파일(.gss) — 회원이 다 고친다.
 */
import type { Recipe } from "./recipe";
import { paras, putFile, type AutoRun, type Project } from "./projects";
import { pickJson, runAi, type AiConn, type FindPlan } from "./ai";
import { fetchPick, findFor, type StockItem } from "./ui/StockFind";
import { uid, type Asset, type Clip, type Layer, type LibItem, type Project as EdProject } from "@/components/admin/studio-video/types";
import { STYLE_PACKS, type StylePack } from "@/components/admin/studio-video/stylePacks";
import { SUB_PRESETS } from "@/components/admin/studio-video/SubPresets";
import { PLAIN_LOOK } from "@/components/admin/studio-video/SubFormatBar";
import { TEMPLATES, TPL_PREFIX, drawTemplate, tplFonts, tplTextOf } from "@/components/admin/studio-video/Templates";
import { TRANSITIONS } from "@/components/admin/studio-video/transitions";
import { MUSIC_PICKABLE as MUSIC_LIBRARY } from "@/lib/reels/music-catalog";

type Word = { w: string; s: number; e: number };
export type AutoBridge = {
  voice: (dir: string, text: string, voiceId: string, opts?: Record<string, unknown>) => Promise<{ file: string; url: string; duration: number; id: string; text: string; words?: Word[] }>;
  project: {
    importText: (text: string) => Promise<{ project: EdProject; skipped: string[] }>;
    addAsset: (libId: string) => Promise<Asset>;
    flush?: (p: EdProject) => Promise<unknown>;
    save: (p: EdProject) => Promise<unknown>;
  };
  lib: { saveImage?: (dir: string, dataUrl: string, name: string) => Promise<LibItem> };
  musicGet: (dir: string, rel: string) => Promise<{ file: string; url: string }>;
  onProgress?: (fn: (text: string) => void) => () => void;
};
export type AutoOpts = {
  p: Project; recipe?: Recipe; ai?: AiConn; voice: string; emotion?: string; speed?: number;
  /** pack null = AI 가 고르기 */
  pack: StylePack | null; find: "" | "video" | "photo" | "none"; mood: string;
  /** 스타일 요청 · 참고 주소 (2026-12-22 사장님 "스타일도 지정하게, 참고 url 이라든가") */
  request?: string; ref?: string;
  log: (t: string) => void; live: (t: string) => void;
  /** 기록 페이지에 남길 것 (단계마다) */
  report?: (patch: Partial<AutoRun>) => void;
};
/** 회원이 고르는 스타일 — 편집기 스타일 팩 중 가로 영상에 맞는 것 */
export const AUTO_PACKS = STYLE_PACKS.filter((x) => !/shorts/.test(x.id));

/* ── 글 다루기 ── */
export function sentencesOf(text: string) {
  const out: string[] = [];
  for (const line of text.replace(/\r/g, "").split(/\n+/)) for (const t of line.split(/(?<=[.!?。…])\s+/)) if (t.trim()) out.push(t.trim());
  return out;
}
/** 문장 → 화면 조각. 긴 문장(60자 넘게)은 가운데 가까운 쉼표에서 둘로 (빠른 컷) */
function piecesOf(sentence: string): string[] {
  if (sentence.length <= 60) return [sentence];
  const mid = sentence.length / 2;
  let best = -1;
  for (const m of sentence.matchAll(/,\s/g)) { const i = (m.index ?? 0) + 1; if (i > 18 && sentence.length - i > 18 && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i; }
  return best > 0 ? [sentence.slice(0, best).trim(), sentence.slice(best).trim()] : [sentence];
}
/** 화면 수 미리 세기 — 자동편집 창에 보여 준다 (만들 때와 같은 규칙: 문장마다, 긴 문장은 둘) */
export const countPieces = (script: string) => sentencesOf(script).reduce((n, t) => n + piecesOf(t).length, 0);
const clean = (v: unknown) => String(v ?? "").replace(/^["'“”]+|["'“”.]+$/g, "").trim();
const JOSA = /(으로서|으로써|에서는|에게서|으로|에서|에게|까지|부터|처럼|보다|이라|이다|입니다|합니다|했다|하는|하고|라는|이란|은|는|이|가|을|를|의|에|와|과|도|만|로)$/;
function wordsQuery(say: string): string[] {
  const words = say.replace(/[^가-힣A-Za-z0-9\s]/g, " ").split(/\s+/).map((w) => w.replace(JOSA, "")).filter((w) => w.length >= 2 && !/^\d+$/.test(w));
  const top = [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 3);
  return top.length ? [top.slice(0, 2).join(" "), top[0]] : [];
}
const errText = (e: unknown) => String((e as Error)?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");

/* ── 1) 편집 계획 ── */
type Group = { from: number; to: number; cap: string; title2: string; trans: string; kind: "video" | "photo"; en: string[]; real: string[]; ko: string };
function planPrompt(recipe: Recipe | undefined, p: Project, sents: string[], mood: string, o: AutoOpts) {
  const moodText = mood === "calm" ? "차분하게 — 묶음을 길게(4~6문장)" : mood === "dyn" ? "역동적으로 — 묶음을 짧게(2~3문장)" : "내용에 맞게 — 이야기가 바뀌는 곳에서";
  return `유튜브 영상 편집자로서 이 대본의 편집 계획을 짜 주세요. 화면은 문장마다 바뀌고, 당신은 문장들을 주제 묶음으로 나눠 묶음마다 자막·화면 검색어를 정합니다.
영상 종류: ${recipe?.name || "자유"}
영상 제목: ${p.title || "(없음)"}
분위기: ${moodText}
${o.request?.trim() ? `\n[만든 사람의 스타일 요청 — 꼭 따르세요]\n${o.request.trim()}\n` : ""}${o.ref?.trim() ? `\n[참고 주소] ${o.ref.trim()}\n이 주소를 열어 볼 수 있으면 한 번만 열어 분위기·말투·자막 느낌·화면 고르는 방식을 참고하세요 (영상이면 제목·설명 정도만 보여도 됩니다). 못 열면 넘어가세요.\n` : ""}${o.pack ? "" : `\n[스타일 고르기] 아래 중 이 영상에 가장 맞는 하나의 id 를 답의 "pack" 에 쓰세요.\n${AUTO_PACKS.map((x) => `- ${x.id}: ${x.label} — ${x.desc}`).join("\n")}\n`}
[대본 — 문장 번호]
${sents.map((t, i) => `${i + 1}. ${t}`).join("\n")}

[나누는 법]
- 글은 절대 고쳐 쓰지 말고 문장 번호로만 나눕니다. 묶음 하나 = from 번부터 to 번까지.
- 1번부터 ${sents.length}번까지 빠짐없이, 순서대로, 겹치지 않게 (다음 묶음의 from = 앞 묶음의 to + 1).

[묶음마다 정할 것]
- cap: 메인텍스트 — 그 묶음의 핵심을 뉴스 헤드라인처럼. 15자 안팎, 명사형, 따옴표·마침표·이모지 없이. 숫자가 있으면 숫자를 살려서.
- title2: 소주제 — 화면 위 작은 띠. 10자 안팎 (예: "현역 시절" · "커터의 비밀").
- trans: 이 묶음으로 넘어올 때 전환 — 서서히 · 밀기 · 위로밀기 · 확대 · 닦아내기 중 하나.
- real: 이 묶음이 말하는 **실제 인물·장소·사건·물건**의 영어 고유명사 검색어 0~2개 (예: "Mariano Rivera", "Yankee Stadium", "Panama City"). 위키미디어 공용에서 실제 사진을 찾을 때 씁니다. 고유명사가 없으면 [].
- kind · en: 분위기 화면(무료 자료실 Pixabay) 검색어. kind 는 "video" 또는 "photo". en 은 짧은 영어 검색어 2~3개(2~4단어), 실제로 찍을 수 있는 장면(장소·물건·행동·자연·도시·뒷모습)으로, 구체적인 것부터. 유명인·상표는 자료실에 없으니 real 에만.
- ko: 한국 부동산·거리·건물 이야기면 한국어 1~3단어, 아니면 "".
- 영상 전체가 같은 느낌이 되게, 같은 화면이 되풀이되지 않게.
- ${o.ref?.trim() ? "참고 주소 말고는" : ""} 검색하지 말고, 파일도 열지 말고 바로 답하세요.

[답하는 꼴] JSON 하나만, 다른 말 없이:
{${o.pack ? "" : '"pack":"news",'}"groups":[{"from":1,"to":3,"cap":"메인텍스트","title2":"소주제","trans":"서서히","real":["Mariano Rivera"],"kind":"video","en":["baseball pitcher stadium night","baseball close up"],"ko":""}]}`;
}
async function makePlan(o: AutoOpts, sents: string[]): Promise<{ groups: Group[]; pack?: string }> {
  const { p, ai } = o;
  if (ai) {
    o.log(`ⓐ ${ai.name}가 편집 계획을 짜는 중 (1~2분)`);
    try {
      const ans = await runAi(ai, planPrompt(o.recipe, p, sents, o.mood, o), { onProgress: (ev) => o.live(ev.t ? ev.t.slice(0, 100) : "생각 중…") });
      const pj = pickJson<{ groups?: unknown[]; pack?: unknown }>(ans);
      const raw = (pj?.groups || []).map((v) => (v || {}) as Record<string, unknown>);
      const out: Group[] = [];
      let next = 1;
      for (const c of raw) {
        const from = Number(c.from), to = Number(c.to);
        if (from !== next || !(to >= from) || to > sents.length) throw new Error("문장 번호가 어긋났어요");
        const list = (v: unknown, n: number) => (Array.isArray(v) ? v : [v]).map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, n);
        out.push({ from, to, cap: clean(c.cap), title2: clean(c.title2), trans: clean(c.trans).replace(/\s+/g, ""), kind: c.kind === "photo" ? "photo" : "video", en: list(c.en, 3), real: list(c.real, 2), ko: String(c.ko ?? "").trim().slice(0, 30) });
        next = to + 1;
      }
      if (next !== sents.length + 1) throw new Error("문장이 빠졌어요");
      return { groups: out, pack: String(pj?.pack ?? "") };
    } catch (e) {
      o.log(`  · AI 계획을 쓰지 못해 앱이 혼자 나눠요 (${errText(e)})`);
    }
  } else o.log("ⓐ 문단으로 묶는 중 (AI 없이)");
  // AI 없이 — 문단 하나 = 묶음 하나, 검색어는 문장 낱말
  const out: Group[] = [];
  let n = 1;
  for (const para of paras(p.script)) {
    const k = sentencesOf(para).length;
    if (!k) continue;
    out.push({ from: n, to: n + k - 1, cap: "", title2: "", trans: "", kind: "video", en: wordsQuery(para), real: [], ko: "" });
    n += k;
  }
  return { groups: out };
}

/* ── 3) 화면 자료 ── */
async function searchReal(q: string): Promise<StockItem[]> {
  const r = await fetch(`/api/studio/video/stock?q=${encodeURIComponent(q)}&type=photo&orientation=landscape`).then((x) => x.json()).catch(() => null);
  return ((r?.items || []) as StockItem[]).filter((x) => x.source === "Wikimedia" && (!x.width || x.width >= x.height * 0.9));
}
/** 묶음 하나의 화면 후보 — 실사진(위키미디어)과 분위기 화면(Pixabay)을 번갈아 */
async function candidates(g: Group, find: AutoOpts["find"]): Promise<StockItem[]> {
  const real: StockItem[] = [];
  for (const q of g.real) real.push(...(await searchReal(q).catch(() => [])).slice(0, 4));
  const plan: FindPlan = { kind: find === "video" || find === "photo" ? find : g.kind, en: g.en, ko: g.ko };
  const stock = plan.en.length || plan.ko ? await findFor(plan).catch(() => []) : [];
  const out: StockItem[] = [];
  for (let i = 0; i < Math.max(real.length, stock.length); i++) { if (real[i]) out.push(real[i]); if (stock[i]) out.push(stock[i]); }
  return out;
}

/* ── 전체 ── */
export async function autoBuild(o: AutoOpts, b: AutoBridge, setProject: (fn: (p: Project) => Project) => void): Promise<string> {
  const { p } = o;
  if (!p.script.trim()) throw new Error("대본이 비어 있어요.");
  if (!p.dir) throw new Error("이 프로젝트의 PC 폴더가 없어요.");
  const sents = sentencesOf(p.script);
  const plan = await makePlan(o, sents);
  const groups = plan.groups;
  // 스타일 — 고른 것, [AI가 고르기]면 AI 답 (없으면 뉴스 브리핑)
  const P: StylePack = o.pack || AUTO_PACKS.find((x) => x.id === plan.pack) || AUTO_PACKS.find((x) => x.id === "news") || AUTO_PACKS[0];
  if (!o.pack) o.log(`  · 스타일: ${P.label} (AI가 골랐어요)`);
  o.report?.({ pack: { id: P.id, label: P.label, by: o.pack ? "me" : "ai" } });

  // 2) 빠른 컷 — 문장(긴 문장은 둘)마다 화면 하나
  type Piece = { say: string; g: number; file?: string; kind?: "image" | "video"; credit?: string };
  const pieces: Piece[] = [];
  groups.forEach((g, gi) => { for (let i = g.from; i <= g.to; i++) for (const t of piecesOf(sents[i - 1])) pieces.push({ say: t, g: gi }); });
  o.report?.({ groups: groups.map((g, gi) => ({ cap: g.cap, title2: g.title2, real: g.real, en: g.en, cuts: pieces.filter((x) => x.g === gi).length, say: sents.slice(g.from - 1, g.to).join(" ") })) });

  // 3) 화면 자료 — 묶음마다 조각 수만큼 (겹치지 않게), 셋씩 함께
  const files: Project["files"] = [], credits: NonNullable<Project["credits"]> = [];
  if (o.find !== "none") {
    o.log(`ⓑ 화면 자료 찾는 중 — 묶음 ${groups.length}개 · 화면 ${pieces.length}개 (위키미디어 실사진 · Pixabay)`);
    const used = new Set<string>();
    let slot = 1, gi = 0, got = 0;
    const one = async (): Promise<void> => {
      const k = gi++;
      if (k >= groups.length) return;
      const mine = pieces.filter((x) => x.g === k);
      const list = (await candidates(groups[k], o.find)).filter((x) => !used.has(x.id));
      const take: { item: StockItem; file: string; kind: "image" | "video"; credit: string }[] = [];
      for (const item of list) {
        if (take.length >= Math.min(mine.length, 5)) break;
        used.add(item.id);
        const g = await fetchPick(pieces.indexOf(mine[take.length]), item).catch(() => null);
        if (!g) continue;
        const my = slot++;
        const saved = await putFile(p.id, my, g.file).catch(() => "");
        if (!saved) continue;
        const kind = item.kind === "video" ? "video" : "image";
        files.push({ slot: my, name: saved, kind });
        const show = item.source === "Wikimedia" ? item.credit : "";
        credits.push({ name: saved, source: item.source, credit: item.credit, page: item.page || undefined, show: show || undefined });
        take.push({ item, file: `${p.dir}\\${saved}`, kind, credit: show });
        got++;
        o.live(`화면 자료 ${got}/${pieces.length}`);
      }
      // 모자라면 받은 것을 돌려 쓴다 (사진 움직임이 달라 같은 화면처럼 안 보이게)
      mine.forEach((x, i) => { const t = take.length ? take[i % take.length] : null; if (t) { x.file = t.file; x.kind = t.kind; x.credit = t.credit; } });
      return one();
    };
    await Promise.all([one(), one(), one()]);
    o.log(`  · 자료 ${got}개를 받아 화면 ${pieces.filter((x) => x.file).length}/${pieces.length}칸에 넣었어요`);
  }
  // 빈 화면 — 앞(없으면 뒤) 화면을 이어서 (검은 화면 금지)
  pieces.forEach((x, i) => { if (x.file) return; const n = pieces.slice(0, i).reverse().find((y) => y.file) || pieces.slice(i + 1).find((y) => y.file); if (n) { x.file = n.file; x.kind = n.kind; x.credit = n.credit; } });
  {
    const seen = new Set<string>();
    o.report?.({ shots: pieces.map((x) => { const f = files.find((y) => x.file && x.file.endsWith(`\\${y.name}`)); const c = f ? credits.find((y) => y.name === f.name) : undefined; const reuse = !!x.file && seen.has(x.file); if (x.file) seen.add(x.file); return { say: x.say, slot: f?.slot, name: f?.name, source: c?.source, credit: c?.credit, kind: f?.kind, reuse }; }) });
  }
  // ② 큐시트에도 남긴다 — 묶음 하나 = 큐시트 clip 하나 (녹화할 때 그대로 쓸 수 있게)
  const slotOf = (f?: string) => files.find((x) => f && f.endsWith(`\\${x.name}`))?.slot;
  const cue = groups.map((g, gi) => ({ id: Math.random().toString(36).slice(2, 9), say: sents.slice(g.from - 1, g.to).join(" "), head: g.cap || undefined, title2: g.title2 || undefined, title: gi === 0 ? p.title.trim() || undefined : undefined,
    trans: ["밀기", "위로밀기", "확대", "닦아내기"].includes(g.trans) ? g.trans : undefined, media: slotOf(pieces.find((x) => x.g === gi)?.file) ?? null, src: "stock" as const }));
  setProject((x) => ({ ...x, scenes: cue, script: cue.map((c) => c.say).join("\n\n"), files: files.sort((a, c) => a.slot - c.slot), credits: [...(x.credits || []).filter((c) => !files.some((f) => f.name === c.name)), ...credits] }));

  // 4) 편집 파일
  o.log(`ⓒ 편집 파일 만드는 중 — clip ${pieces.length}개`);
  const off = b.onProgress?.((t) => o.live(t));
  let r: { project: EdProject; skipped: string[] };
  try { r = await b.project.importText(JSON.stringify({ format: "gongsil-video", version: 1, name: p.title || "AI 자동편집", ratio: "16:9", voice: o.voice, subtitles: true, clips: pieces.map((x) => (x.file ? { file: x.file, say: x.say } : { say: x.say })) })); }
  finally { off?.(); }
  const ep = r.project;
  const clips = ep.scenes.flatMap((x) => x.clips);
  if (clips.length !== pieces.length) throw new Error("편집 파일의 clip 수가 맞지 않아요. 다시 눌러 주세요.");
  ep.settings.voice = { ...ep.settings.voice, id: o.voice, speed: o.speed || 1, ...(o.emotion ? { emotion: o.emotion } : {}) } as EdProject["settings"]["voice"];
  for (const c of clips) { const a = c.visual?.asset ? ep.assets[c.visual.asset] : null; if (a?.kind === "video") { delete c.visualHold; c.visualVolume = 0; } }

  // 5) 성우 목소리 — 조각마다 (앞뒤 글을 같이 보내 억양이 이어지게)
  o.log(`ⓓ 성우 목소리 만드는 중 — ${pieces.length}개`);
  let k = 0, done = 0, fail = "";
  const one = async () => {
    while (k < clips.length) {
      const i = k++;
      const c = clips[i];
      try {
        const v = await b.voice(ep.dir, c.text, o.voice, { ...(o.emotion ? { emotion: o.emotion } : {}), prev: pieces[i - 1]?.say, next: pieces[i + 1]?.say });
        c.voice = { file: v.file, url: v.url, duration: v.duration, id: v.id, text: v.text };
        c.words = v.words || [];
        delete c.hold;
      } catch (e) { fail = fail || errText(e); }
      o.live(`목소리 ${++done}/${clips.length}`);
    }
  };
  await Promise.all([one(), one()]);
  o.report?.({ voice: { ok: clips.filter((c) => c.voice).length, fail: clips.filter((c) => !c.voice).length, ...(fail ? { err: fail } : {}) } });
  if (fail) throw new Error(`성우 목소리를 ${clips.filter((c) => !c.voice).length}개 못 만들었어요.\n${fail}`);

  // 6) 스타일 팩 — 자막 · 제목 · 정보 바 · 전환 · 음악
  o.log(`ⓔ 꾸미는 중 — 스타일 "${P.label}"`);
  const layers: Layer[] = (ep.layers || []).filter((l) => l.type !== "text");
  const first = clips[0].id, last = clips[clips.length - 1].id;
  // 자막 모양
  const pre = SUB_PRESETS.flatMap((g) => g.items).find((x) => x.id === P.sub);
  ep.settings.subtitle = { ...ep.settings.subtitle, ...(pre ? { ...(PLAIN_LOOK as Partial<EdProject["settings"]["subtitle"]>), ...pre.look } : {}), anim: { ...(ep.settings.subtitle.anim || {}), in: P.subIn as never, out: "fade" } };
  // 제목 — 왼쪽 위, 영상 내내
  if (p.title.trim()) layers.push({ id: uid(), type: "text", name: "AI 제목", from: first, to: last, text: p.title.trim().slice(0, 30), pos: "top", align: "left", size: 55, color: P.title.fg, bold: true, box: true, boxColor: P.title.box, boxOpacity: P.title.op } as Layer);
  // 정보 바 — 묶음이 시작할 때 (소주제 + 메인텍스트), 팩의 자막바 템플릿 그래픽
  const keyDef = TEMPLATES.find((x) => x.label === P.key.tpl);
  if (keyDef && b.lib.saveImage) {
    await tplFonts().catch(() => {});
    for (const [gi, g] of groups.entries()) {
      if (!g.cap) continue;
      const ci = pieces.findIndex((x) => x.g === gi);
      if (ci < 0) continue;
      try {
        const vals = keyDef.fields.map((f) => f.def);
        if (vals.length >= 2) { vals[0] = g.title2 || P.key.label || vals[0]; vals[1] = g.cap; } else vals[0] = g.cap;
        const style = TPL_PREFIX + keyDef.id, text = tplTextOf(vals);
        const item = await b.lib.saveImage(ep.dir, drawTemplate(style, text, P.key.color).toDataURL("image/png"), `템플릿_${keyDef.label}`);
        const a = await b.project.addAsset(item.id);
        ep.assets[a.id] = a;
        // 묶음 첫 두 조각 동안 (짧으면 하나)
        const to = pieces[ci + 1]?.g === gi ? clips[ci + 1].id : clips[ci].id;
        const w = keyDef.w;
        layers.push({ id: uid(), type: "image", name: "AI 정보 바", from: clips[ci].id, to, asset: a.id, x: Math.min(0.5, 0.05 + w / 2), y: 0.7, w, opacity: 1, anim: keyDef.anim, sticker: true, stk: { style, text, color: P.key.color } } as Layer);
      } catch {}
    }
  }
  // 출처 — 위키미디어 사진이 보이는 동안 오른쪽 위에 작게
  pieces.forEach((x, i) => { if (x.credit) layers.push({ id: uid(), type: "text", name: "출처", text: x.credit.slice(0, 60), from: clips[i].id, to: clips[i].id, x: 0.84, y: 0.05, size: 36, color: "#FFFFFF", bold: false, box: true, boxColor: "#000000", boxOpacity: 0.45 } as Layer); });
  // 전환 — 묶음이 바뀔 때 팩의 전환(+효과음), 묶음 안은 빠른 컷(바로)
  const sfxOf = (ty: string) => (P.sfx === "none" ? undefined : TRANSITIONS.find((x) => x.id === ty)?.sfx);
  let tn = 0;
  clips.forEach((c, i) => { if (i === 0 || pieces[i].g === pieces[i - 1].g) return; const ty = P.trans[tn++ % P.trans.length] || "fade"; const sx = sfxOf(ty); c.trans = { type: ty, a: 0.3, b: 0.3, ...(sx ? { sfx: sx } : {}) }; });
  // 배경 음악 — 팩 분위기, 목소리 밑에 작게
  const track = MUSIC_LIBRARY.find((t) => t.mood === P.music) || MUSIC_LIBRARY.find((t) => t.mood === "잔잔한") || MUSIC_LIBRARY[0];
  if (track) {
    const m = await b.musicGet(ep.dir, `bgm/lib/${track.id.slice(4)}.mp3`).catch(() => null);
    if (m) layers.push({ id: uid(), type: "music", name: track.label, from: first, to: last, file: m.file, url: m.url, volume: 0.05, fadeIn: 0, fadeOut: 2, offset: 0, loop: true } as Layer);
  }
  ep.layers = layers;
  o.report?.({ deco: [
    `스타일 · ${P.label}`,
    `자막 모양 · ${pre?.label || P.sub}`,
    p.title.trim() ? `제목 띠 · "${p.title.trim().slice(0, 30)}"` : "",
    `정보 바 · ${layers.filter((l) => l.name === "AI 정보 바").length}개${keyDef ? ` (${keyDef.label})` : ""}`,
    `전환 · 주제가 바뀌는 곳 ${tn}곳${P.sfx !== "none" ? " + 효과음" : ""}`,
    `출처 자막 · ${layers.filter((l) => l.name === "출처").length}곳`,
    track ? `배경 음악 · ${track.label} (${track.mood})` : "",
  ].filter(Boolean) });
  void (null as unknown as Clip);

  o.log("ⓕ 저장");
  o.live("");
  if (b.project.flush) await b.project.flush(ep);
  else await b.project.save(ep);
  return ep.file || ep.dir;
}
