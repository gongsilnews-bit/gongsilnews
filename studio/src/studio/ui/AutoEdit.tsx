"use client";
/**
 * ✦ AI 자동편집 (2026-12-19 사장님 "AI 자동편집 만들어 보자") — 큐시트에서 녹화 없이 바로 편집 파일까지
 *  1) 큐시트 clip(읽을 글·사진/영상)을 재료로 정리
 *  2) 회원 PC 의 AI(Claude Code·Codex)가 "공실 영상 설계도(gongsil-video JSON)"를 쓴다 — 설명서는 편집기의 claude-guide.md
 *  3) 앱이 설계도를 동영상studio 편집 파일(.gss)로 만든다 → ④ 편집에서 열린다 (열리면 편집기가 clip마다 성우 목소리를 만든다)
 *  AI 를 못 쓰면(연결 없음·실패·대본이 바뀌어 옴) 큐시트 그대로 기본 조립 — 대본 글은 절대 바꾸지 않는다
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { aiList, canRun, firstPick, pickAi, pickJson, runAi, type AiConn } from "../ai";
import { scenesOf, type Project } from "../projects";
import type { Recipe } from "../recipe";
import { STUDIO_VOICES, voicePhoto } from "@/lib/studio-video/voices";
import { lastVoice, saveLastVoice } from "@/components/admin/studio-video/voiceMemory";
import { T, btn, field } from "./theme";

type Bridge = {
  project?: { importText?: (text: string) => Promise<{ project: { file?: string; dir: string }; skipped: string[] }>; importGuide?: () => Promise<string> };
  eleven?: { voices: (refresh?: boolean) => Promise<{ id: string; name: string; preview?: string }[]> };
};
const bridge = (): Bridge | null => (typeof window !== "undefined" ? ((window as unknown as { gongsilStudio?: { video?: Bridge } }).gongsilStudio?.video ?? null) : null);

type Clip = { n: number; say: string; file: string; caption: string };
type Design = { format?: string; version?: number; name?: string; ratio?: string; voice?: string; subtitles?: boolean; clips?: { file?: string; say?: string; seconds?: number; blank?: number }[]; music?: unknown[] };

const flat = (s: string) => s.replace(/\s+/g, "");
const sentences = (t: string) => (t.replace(/\s+/g, " ").trim().match(/[^.!?。…]+[.!?。…]+["”’')]*|[^.!?。…]+$/g) || []).map((x) => x.trim()).filter(Boolean);

/** 큐시트 → 재료 clip (말 없는 장면의 자료는 다음 말하는 clip 에, 자료 없는 clip 은 앞 자료 그대로) */
function clipsOf(p: Project): { clips: Clip[]; silent: { file: string; seconds: number; before: number }[] } {
  const fileOf = (slot?: number | null) => {
    if (typeof slot !== "number" || slot <= 0 || !p.dir) return "";
    const f = p.files.find((x) => x.slot === slot);
    return f ? `${p.dir}\\${f.name}` : "";
  };
  const clips: Clip[] = [];
  const silent: { file: string; seconds: number; before: number }[] = [];
  let cur = "";
  for (const x of scenesOf(p)) {
    const f = fileOf(x.media);
    if (!x.say.trim()) {
      if (f) silent.push({ file: f, seconds: Math.max(1, x.sec || 3), before: clips.length });
      continue;
    }
    if (f) cur = f;
    clips.push({ n: clips.length + 1, say: x.say.trim(), file: f || cur, caption: (x.head || "").replace(/\s*\/\s*/g, " ").trim() });
  }
  return { clips, silent };
}

/** AI 없이 기본 조립 — clip 하나를 문장(한두 개)씩 나눠 같은 사진으로 */
function basicDesign(p: Project, voice: string): Design {
  const { clips, silent } = clipsOf(p);
  const out: NonNullable<Design["clips"]> = [];
  clips.forEach((c, i) => {
    for (const s of silent.filter((x) => x.before === i)) out.push({ file: s.file, seconds: s.seconds });
    const ss = sentences(c.say);
    for (let k = 0; k < ss.length; k += 2) out.push({ file: c.file || undefined, say: ss.slice(k, k + 2).join(" ") });
  });
  return { format: "gongsil-video", version: 1, name: p.title || "AI 자동편집", ratio: "16:9", voice, subtitles: true, clips: out };
}

function aiPrompt(p: Project, recipe: Recipe | undefined, guide: string, voice: string) {
  const { clips, silent } = clipsOf(p);
  const files = [...new Set([...clips.map((c) => c.file), ...silent.map((s) => s.file)].filter(Boolean))];
  return [
    "당신은 영상 편집자입니다. 아래 큐시트로 \"공실 영상 설계도(gongsil-video JSON)\"를 만드십시오. 설명서의 형식을 그대로 따릅니다.",
    "",
    "[설명서]",
    guide,
    recipe?.sections["편집"] ? `\n[이 영상 종류의 편집 규칙]\n${recipe.sections["편집"]}\n` : "",
    "[큐시트 — clip 순서대로. file = 그 clip 화면에 깔 사진·영상(절대 경로), caption = 그 clip 의 짧은 자막 제목]",
    JSON.stringify(clips, null, 1),
    silent.length ? `\n[말 없이 보여 줄 화면 — before 번째 clip 앞에 seconds 초]\n${JSON.stringify(silent, null, 1)}` : "",
    "",
    "[반드시 지킬 것]",
    "1. say 글은 큐시트 say 를 한 글자도 바꾸지 말고 순서대로 전부 씁니다. 빼거나 더하거나 다듬지 마십시오.",
    "2. 긴 say 는 문장 단위로 나눠 여러 clips 칸으로 만듭니다(한 칸에 한두 문장). 나눈 칸들은 그 clip 의 file 을 그대로 씁니다.",
    "3. 같은 사진이 너무 길게(15초 넘게) 이어지면, 앞뒤 clip 의 사진 중 내용이 맞는 것을 번갈아 써도 됩니다. 단, 아래 파일 목록에 있는 것만 씁니다.",
    `   쓸 수 있는 파일: ${files.length ? files.map((f) => JSON.stringify(f)).join(", ") : "(없음 — file 을 비워 둡니다)"}`,
    "4. texts·music·overlays 는 넣지 마십시오(시간이 목소리 길이로 정해져서 앱이 따로 맞춥니다).",
    `5. 맨 위 값: "format": "gongsil-video", "version": 1, "name": ${JSON.stringify(p.title || "AI 자동편집")}, "ratio": "16:9", "voice": ${JSON.stringify(voice)}, "subtitles": true`,
    "6. 파일을 만들거나 저장하지 말고, 설명 없이 JSON 하나만 답하십시오.",
  ].filter((x) => x !== "").join("\n");
}

/** AI 설계도 검사 — 대본 글이 그대로인지, 파일이 목록 안인지 (아니면 기본 조립으로) */
function checkDesign(j: Design | null, p: Project, voice: string): Design | null {
  if (!j || !Array.isArray(j.clips) || !j.clips.length) return null;
  const { clips, silent } = clipsOf(p);
  const okFiles = new Set([...clips.map((c) => c.file), ...silent.map((s) => s.file)].filter(Boolean));
  const said = flat(j.clips.map((c) => c.say || "").join(""));
  if (said !== flat(clips.map((c) => c.say).join(""))) return null; // 대본을 바꿔 왔다
  const cl = j.clips.map((c) => ({ ...(c.file && okFiles.has(c.file) ? { file: c.file } : {}), ...(c.say ? { say: c.say } : {}), ...(c.seconds ? { seconds: c.seconds } : {}), ...(c.blank ? { blank: c.blank } : {}) }));
  return { format: "gongsil-video", version: 1, name: p.title || j.name || "AI 자동편집", ratio: "16:9", voice, subtitles: true, clips: cl };
}

export default function AutoEdit({ p, recipe, onClose, onDone }: { p: Project; recipe?: Recipe; onClose: () => void; onDone: (gss: string) => void }) {
  const b = bridge();
  const [voice, setVoice] = useState(() => lastVoice()?.id || "Charon");
  const [el, setEl] = useState<{ id: string; name: string; preview?: string }[]>([]);
  const [list, setList] = useState<AiConn[]>([]);
  const [aiId, setAiId] = useState("");
  const [step, setStep] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sec, setSec] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const { clips } = useMemo(() => clipsOf(p), [p]);
  const noFile = clips.filter((c) => !c.file).length;

  useEffect(() => {
    void b?.eleven?.voices().then(setEl).catch(() => {});
    void aiList().then(async (l) => {
      const good = l.filter((a) => a.kind === "cli");
      setList(good);
      const first = await firstPick(l);
      setAiId(good.some((a) => a.id === first) ? first : good[0]?.id || "");
    });
  }, [b]);
  useEffect(() => {
    if (!busy) return;
    const t0 = Date.now();
    const iv = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(iv);
  }, [busy]);

  const ai = list.find((a) => a.id === aiId);
  const stopSample = () => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(false);
  };
  const sample = () => {
    if (playing) return stopSample();
    const url = voice.startsWith("el_") ? el.find((x) => x.id === voice)?.preview : voicePhoto(voice).replace(/\.webp(\?.*)?$/, ".mp3");
    if (!url) return;
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => { if (audio.current === a) stopSample(); };
    setPlaying(true);
    void a.play().catch(() => stopSample());
  };
  // 성우를 바꾸거나 창을 닫으면 듣던 소리를 멈춰요.
  useEffect(() => stopSample, [voice]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    if (!b?.project?.importText) return setErr("AI 자동편집은 데스크톱 앱에서 돼요.");
    setBusy(true);
    setErr("");
    saveLastVoice({ id: voice, speed: lastVoice()?.speed || 1, emotion: lastVoice()?.emotion });
    const log = (t: string) => setStep((s) => [...s, t]);
    setStep([`① 재료 정리 — clip ${clips.length}개`]);
    try {
      let design: Design | null = null;
      if (ai && canRun(ai)) {
        log(`② ${ai.name} 가 편집 설계도를 쓰는 중…`);
        try {
          const guide = (await b.project.importGuide?.().catch(() => "")) || "";
          const ans = await runAi(ai, aiPrompt(p, recipe, guide, voice));
          design = checkDesign(pickJson<Design>(ans), p, voice);
          log(design ? `   ✓ 설계도 받음 — 칸 ${design.clips!.length}개` : "   대본 글이 바뀌어 와서 쓰지 않고, 큐시트 그대로 조립해요");
        } catch (e) {
          log(`   AI 가 답하지 못했어요 (${e instanceof Error ? e.message : String(e)}) — 큐시트 그대로 조립해요`);
        }
      } else log("② AI(Claude Code·Codex)가 연결되어 있지 않아 큐시트 그대로 조립해요");
      if (!design) design = basicDesign(p, voice);
      log("③ 편집 파일을 만드는 중…");
      const r = await b.project.importText(JSON.stringify(design));
      if (r.skipped.length) log(`   빠진 것: ${r.skipped.join(", ")}`);
      const gss = r.project.file || r.project.dir;
      log("④ 편집을 열어요 — 열리면 clip마다 성우 목소리를 만들어요");
      onDone(gss);
    } catch (e) {
      setErr(`만들지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  };

  const face = voice.startsWith("el_") ? null : voicePhoto(voice);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(20,24,32,.35)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => !busy && onClose()}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 520, maxWidth: "92vw", background: T.card, borderRadius: 16, border: `1px solid ${T.line}`, boxShadow: "0 20px 60px rgba(0,0,0,.18)", padding: "22px 24px", fontFamily: T.sans }}>
        <div style={{ fontFamily: T.serif, fontSize: 22, marginBottom: 4 }}>✦ AI 자동편집</div>
        <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.6, marginBottom: 16 }}>녹화 없이 큐시트로 바로 편집 파일을 만들어요. clip {clips.length}개의 글은 그대로 두고, AI 가 문장을 나누고 사진을 맞춰 놓아요. 다 되면 ④ 편집이 열리고 성우 목소리가 저절로 만들어져요.</div>

        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>성우</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
          {face
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={face} alt="" width={40} height={40} style={{ borderRadius: 20, objectFit: "cover", flexShrink: 0, background: T.hover }} />
            : <div style={{ width: 40, height: 40, borderRadius: 20, background: T.hover, flexShrink: 0 }} />}
          <select value={voice} disabled={busy} onChange={(e) => setVoice(e.target.value)} style={{ ...field, flex: 1 }}>
            <optgroup label="Gemini">
              {STUDIO_VOICES.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.kind}</option>)}
            </optgroup>
            {el.length > 0 && <optgroup label="일레븐랩스">{el.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</optgroup>}
          </select>
          <button type="button" style={btn()} onClick={sample}>{playing ? "■ 정지" : "▶ 듣기"}</button>
        </div>

        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>편집할 AI</div>
        <select value={aiId} disabled={busy || !list.length} onChange={(e) => { setAiId(e.target.value); pickAi(e.target.value); }} style={{ ...field, marginBottom: 6 }}>
          {list.length ? list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>) : <option value="">연결된 AI 없음</option>}
        </select>
        <div style={{ fontSize: 12.5, color: T.sub, marginBottom: 14 }}>{ai && canRun(ai) ? "1~2분쯤 걸려요." : "AI 가 없으면 큐시트 그대로 문장마다 나눠 조립해요."}</div>

        {noFile > 0 && <div style={{ fontSize: 12.5, color: "#9a3412", background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 10, padding: "8px 10px", marginBottom: 12 }}>사진·영상이 없는 clip 이 {noFile}개 있어요 — 그 clip 은 검은 화면으로 들어가요 (편집에서 넣을 수 있어요).</div>}

        {step.length > 0 && <div style={{ background: T.hover, borderRadius: 10, padding: "10px 12px", fontSize: 13, lineHeight: 1.7, marginBottom: 12, whiteSpace: "pre-wrap" }}>{step.join("\n")}{busy ? `  (${sec}초)` : ""}</div>}
        {err && <div style={{ fontSize: 13, color: "#b42318", marginBottom: 12 }}>{err}</div>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" style={btn()} disabled={busy} onClick={onClose}>닫기</button>
          <button type="button" style={btn(true)} disabled={busy || !clips.length} onClick={() => void start()}>{busy ? "만드는 중…" : "시작"}</button>
        </div>
      </div>
    </div>
  );
}
