"use client";
/** 프로젝트 다섯 단계 화면 — ①대본 ②큐시트 ③녹화 ④편집 ⑤SNS (계획서 2-1·2-5) */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { cuePrompt, desktop, folderCount, pickJson, editPrompt, readScriptAnswer, scriptPrompt, snsPrompt, type FolderItem, cueSheetPrompt, CUE_MOODS, aiList, firstPick, canRun, runAi, pickAi, type AiConn, copyText, clipPromptsPrompt, findMediaPrompt, type FindPlan, type AiProgress, pickMediaPrompt } from "../ai";
import type { ImageStyle } from "@/lib/studio-video/imageStyles";
import { CUE_STYLES, STYLE_KINDS, cueImagePrompt } from "../imageStylesMore";
import { creditShow, setCreditShow, applyCueText, renumberByClip, pcStore, LAYOUTS, SRC_KO, compileCue, getFile, mimeOf, paras, putFile, delFile, sceneId, scenesOf, scriptOf, secOf, two, type Project, type Scene, type SceneSrc, type Sns } from "../projects";
import type { AutoRun } from "../projects";
import type { Recipe } from "../recipe";
import AiHelper, { Dots, lineOf } from "./AiHelper";
import WritingBuddy from "./WritingBuddy";
import StepBar from "./StepBar";
import AutoEdit, { type RunInput } from "./AutoEdit";
import { TRANSITIONS, type TransType } from "@/components/admin/studio-video/transitions";
import { Mini, useLoop } from "@/components/admin/studio-video/TransPanel";
import AutoRunView from "./AutoRun";
import ChatStudio from "./ChatStudio";
/** 지금 돌고 있는 자동편집 회차 (화면을 옮겨도 남게) */
const RUNNING: { id: string | null } = { id: null };
import { autoBuild, type AutoBridge } from "../autoBuild";
import StockFind, { type FindPick, type StockItem, findFor, fetchPick } from "./StockFind";
import LengthPick from "./LengthPick";
import { VideoEditor, RecordStudio, isDesktop } from "./Editors";
import { T, btn, field } from "./theme";
import { MOVES } from "@/components/admin/studio-video/newsGfx";

type P = { p: Project; set: (fn: (p: Project) => Project) => void; recipe?: Recipe; go: (n: number) => void; open: (v: string) => void };
const H = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div style={{ margin: "4px 0 14px" }}>
    <div style={{ fontFamily: T.serif, fontSize: 24, color: T.text }}>{children}</div>
    {sub && <div style={{ fontSize: 14, color: T.sub, marginTop: 4, lineHeight: 1.6 }}>{sub}</div>}
  </div>
);
const Next = ({ onClick, label, back, extra }: { onClick: () => void; label: string; back?: () => void; extra?: React.ReactNode }) => (
  <div style={{ display: "flex", gap: 8, marginTop: 18, position: "sticky", bottom: 0, zIndex: 5, padding: "10px 0", background: `linear-gradient(to bottom, rgba(250,249,247,0), ${T.bg} 35%)` }}>
    {back && <button type="button" style={btn()} onClick={back}>← 이전</button>}
    <div style={{ flex: 1 }} />
    {extra}
    <button type="button" style={btn(true)} onClick={onClick}>{label} →</button>
  </div>
);

/* 자료 폴더 — 영상마다 PC 폴더 하나 (데스크톱 앱). AI 가 그 안의 사진·문서·음악을 직접 보고 쓴다 */
function useFolder(folder?: string) {
  const [items, setItems] = useState<FolderItem[] | null>(null);
  const load = React.useCallback(async () => {
    const f = desktop()?.folder;
    if (!folder || !f) return setItems(null), null;
    const l = await f.list(folder).catch(() => null);
    setItems(l);
    return l;
  }, [folder]);
  useEffect(() => { void load(); }, [load]);
  return { items, reload: load };
}
/** "2분 30초" → 글자 수 (1분에 약 300자) */
/** clip 전환 — 값은 대본 낱말 그대로 (빈칸 = 서서히, 2026-12-21 사장님) */
/** 읽을 글 → 문장 (마침표·물음표·느낌표·줄바꿈에서) — 이어 붙이면 대본과 같은 글 */
function sentencesOf(says: string[]) {
  const out: string[] = [];
  for (const s of says) for (const line of s.replace(/\r/g, "").split(/\n+/)) for (const t of line.split(/(?<=[.!?。…])\s+/)) if (t.trim()) out.push(t.trim());
  return out;
}
// "바로"(툭 바뀜)는 이름만 "없음" (2026-12-24 사장님 "전환 없음") — 값은 예전 그대로 "바로"
const TRANS_KO: [string, string][] = [["바로", "없음"], ["", "서서히"], ["밀기", "밀기"], ["위로밀기", "위로 밀기"], ["확대", "확대"], ["닦아내기", "닦아내기"]];

export function charsFor(len: string) {
  const m = /(\d+(?:\.\d+)?)\s*분/.exec(len), s = /(\d+)\s*초/.exec(len);
  const sec = (m ? parseFloat(m[1]) * 60 : 0) + (s ? parseInt(s[1]) : 0);
  return sec ? Math.round((sec / 60) * 300 / 10) * 10 : 0;
}

/* ① 대본 */
/** ① 대본 — 대화로 만들기 (2026-12-22 사장님 "챗GPT와 같이 계속 대화"). 예전 화면(칸·자동편집 창)은 StepScriptClassic 에 남겨 둠 */
export function StepScript(props: P) {
  return <ChatStudio {...props} />;
}
export function StepScriptClassic({ p, set, recipe, go }: P) {
  const ps = paras(p.script);
  const chars = p.script.replace(/\s/g, "").length;
  const [busy, setBusy] = useState(false);
  const [autoEd, setAutoEd] = useState(false); // ✦ AI 자동편집 창
  // ✦ 자동편집 기록 페이지 — 보고 있는 회차 · 지금 하는 일 한 줄 · 다 되면 편집기로 바로 (2026-12-22)
  const [runView, setRunView] = useState<string | null>(null);
  const [runLive, setRunLive] = useState("");
  const [goNow, setGoNow] = useState(() => { try { return localStorage.getItem("ns-auto-go") === "1"; } catch { return false; } });
  const goNowRef = React.useRef(goNow);
  goNowRef.current = goNow;
  const openGss = (gss: string) => {
    try { sessionStorage.setItem("gs-video-current", JSON.stringify({ dir: gss })); } catch {}
    set((o) => ({ ...o, video: gss, mp4: undefined, done: Array.from(new Set([...o.done, 4])) }));
    setRunView(null);
    go(4);
  };
  // 앱을 껐다 켜서 "만드는 중"으로 남은 회차는 멈춤으로 (지금 진짜 돌고 있는 것은 그대로)
  React.useEffect(() => {
    if (p.autoRuns?.some((r) => r.status === "run" && r.id !== RUNNING.id))
      set((x) => ({ ...x, autoRuns: (x.autoRuns || []).map((r) => (r.status === "run" && r.id !== RUNNING.id ? { ...r, status: "fail" as const, err: "중간에 멈췄어요 (앱을 닫았거나 다시 켰어요)" } : r)) }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const startRun = (o: RunInput, st: AutoRun["set"]) => {
    const vb = (window as unknown as { gongsilStudio?: { video?: AutoBridge } }).gongsilStudio?.video;
    const id = sceneId();
    RUNNING.id = id;
    set((x) => ({ ...x, autoRuns: [{ id, at: Date.now(), status: "run" as const, set: st, steps: [] }, ...(x.autoRuns || []).filter((r) => r.status !== "run")].slice(0, 5) }));
    setAutoEd(false);
    setRunView(id);
    setRunLive("");
    const upd = (fn: (r: AutoRun) => AutoRun) => set((x) => ({ ...x, autoRuns: (x.autoRuns || []).map((r) => (r.id === id ? fn(r) : r)) }));
    if (!vb) { upd((r) => ({ ...r, status: "fail", end: Date.now(), err: "AI 자동편집은 데스크톱 앱에서 돼요." })); return; }
    void autoBuild({ ...o, log: (t) => upd((r) => ({ ...r, steps: [...r.steps, { t, at: Date.now() }] })), live: setRunLive, report: (patch) => upd((r) => ({ ...r, ...patch })) }, vb, set)
      .then((gss) => {
        upd((r) => ({ ...r, status: "done", end: Date.now(), gss, steps: [...r.steps, { t: "✓ 완성", at: Date.now() }] }));
        set((x) => ({ ...x, video: gss, mp4: undefined, done: Array.from(new Set([...x.done, 4])) }));
        if (goNowRef.current) openGss(gss);
      })
      .finally(() => { if (RUNNING.id === id) RUNNING.id = null; })
      .catch((e: unknown) => upd((r) => ({ ...r, status: "fail", end: Date.now(), err: String((e as Error)?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") })));
  };
  const { reload } = useFolder(p.folder || p.dir);
  return (
    <div>
      {busy && p.chain && <AutoBanner n={1} />}
      <H sub={`${recipe ? `${recipe.name} · ` : ""}소리 내 읽을 글만 쓰세요. 빈 줄로 문단을 나누면 문단마다 화면·자막을 바꿀 수 있어요.`}>대본</H>
      <input value={p.title} onChange={(e) => set((o) => ({ ...o, title: e.target.value }))} placeholder="제목" style={{ ...field, fontSize: 17, padding: "11px 13px", marginBottom: 10 }} />
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, fontSize: 13.5 }}>
        <span style={{ fontWeight: 600 }}>⏱ 길이</span>
        <LengthPick value={p.length || ""} onChange={(v) => set((o) => ({ ...o, length: v }))} />
        <span style={{ color: T.sub }}>{p.length ? `약 ${charsFor(p.length) || "?"}자로 써요. 바꾼 뒤 [대본 수정하기]를 누르면 그 길이로 다시 써요.` : `AI가 찾은 내용과 자료 양에 맞게 정해요${recipe?.length ? ` (${recipe.name}: ${recipe.length})` : ""}.`}</span>
      </div>
      <div style={{ marginBottom: 10 }}>
        <AiHelper label={p.script.trim() ? "AI로 대본 수정" : "AI로 대본 쓰기"} runLabel={p.script.trim() ? "대본 수정하기" : "AI로 만들기"} folder={p.folder || p.dir} busyText="AI가 찾아보고 쓰는 중…" hint={recipe ? `"${recipe.name}" MD지침서 규칙대로 써요.` : undefined}
          prompt={async (extra) => (p.script.trim() ? editPrompt(recipe, p, extra) : scriptPrompt(recipe, p, p.folder || p.dir ? await reload() : null, extra))}
          auto={p.autoAi} onAuto={() => set((o) => ({ ...o, autoAi: false }))} onBusy={setBusy}
          onAnswer={(t) => {
            const a = readScriptAnswer(t);
            if (a.question) return { ask: a.question }; // 되물음 — 대본 칸은 그대로
            if (!a.script) return "답이 비어 있어요.";
            // 제목은 비어 있거나 처음 적은 주제 그대로일 때만 바꾼다 — 직접 쓴 제목은 그대로
            const next = !!p.chain; // [시작] 때 프로젝트에 적어 둔 것 — 화면이 새로 그려져도 남는다
            const edited = !!p.script.trim(); // 수정이었으면 요청 칸은 비운다 (같은 요청이 또 들어가지 않게)
            set((o) => ({ ...o, ...(edited ? { scriptNote: "" } : {}), script: a.script, sources: a.sources.length ? a.sources : o.sources, // 다듬기에서 새로 찾은 곳이 없으면 앞의 참고는 그대로
 title: a.title && (!o.title.trim() || o.title.trim() === o.topic.trim().split("\n")[0].slice(0, 40)) ? a.title : o.title, ...(next ? { autoCue: true, chain: false } : {}) }));
            if (next) setTimeout(() => go(2), 150); // 자동 만들기 2/2 — 큐시트 화면에서 AI 가 바로 채운다
          }}>
          <textarea value={p.scriptNote || ""} onChange={(e) => set((o) => ({ ...o, scriptNote: e.target.value }))} rows={2}
            placeholder={p.script.trim() ? "어떻게 고칠까요? (예: 첫 문단을 더 짧게, 말투를 더 부드럽게, 끝에 질문 하나 던지기)" : "요청 사항 (예: 초등학생도 알아듣게, 숫자는 꼭 넣기, 반말로)"}
            style={{ ...field, marginTop: 10, resize: "vertical", fontSize: 13.5, lineHeight: 1.6 }} />
        </AiHelper>
      </div>
      <textarea value={p.script} onChange={(e) => set((o) => ({ ...o, script: e.target.value }))} rows={18}
        placeholder={busy ? "✦ AI가 제목과 대본을 쓰고 있어요… (1분쯤 걸려요)" : "직접 써도 돼요.\n\n빈 줄로 문단을 나눠 주세요."}
        style={{ ...field, fontSize: 16, lineHeight: 1.8, padding: "14px 16px", resize: "vertical" }} />
      <div style={{ fontSize: 13, color: T.sub, marginTop: 8 }}>문단 {ps.length}개 · {chars}자 · 읽는 데 약 {Math.max(0.1, Math.round(chars / 300 * 10) / 10)}분</div>
      {!!p.sources?.length && (
        <div style={{ marginTop: 12, padding: "10px 12px", border: `1px solid ${T.line}`, borderRadius: 12, background: T.card }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>AI가 참고한 곳 <span style={{ fontWeight: 400, color: T.sub }}>· 사실이 맞는지 한 번 확인해 주세요</span></div>
          {p.sources.map((s, i) => (
            <div key={i} style={{ fontSize: 13, lineHeight: 1.7, color: T.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              · {s.url ? <a href={s.url} target="_blank" rel="noreferrer" style={{ color: T.accent }}>{s.name}</a> : s.name}
            </div>
          ))}
        </div>
      )}
      {/* ✦ AI 자동편집 — 대본에서 바로, 진짜 자동으로 편집기까지 (큐시트·녹화 건너뜀, 2026-12-22 사장님) · 직접 녹화할 사람만 [큐시트 →] */}
      <Next label="큐시트 (녹화용)" onClick={() => go(2)}
        extra={<>
          {!!p.autoRuns?.length && <button type="button" title="자동편집으로 고른 것·만든 과정·받은 자료 기록" onClick={() => setRunView(p.autoRuns![0].id)} style={btn()}>자동편집 기록{p.autoRuns[0].status === "run" ? " · 만드는 중" : ""}</button>}
          <button type="button" title="녹화 없이 대본으로 바로 편집 파일을 만들어요" disabled={!p.script.trim() || p.autoRuns?.[0]?.status === "run"} onClick={() => setAutoEd(true)} style={btn(true)}>✦ AI 자동편집</button>
        </>} />
      {runView && <AutoRunView p={p} runId={runView} live={runLive} onPick={setRunView} onClose={() => setRunView(null)} onOpen={openGss}
        onAgain={(r) => { set((x) => ({ ...x, auto: r.set })); setRunView(null); setAutoEd(true); }}
        goNow={goNow} onGoNow={(v) => { setGoNow(v); try { localStorage.setItem("ns-auto-go", v ? "1" : "0"); } catch {} }} />}
      {autoEd && <AutoEdit p={p} set={set} recipe={recipe} onRun={startRun} onClose={() => setAutoEd(false)} onDone={(gss) => {
        // 만든 편집 파일(.gss) → ④ 편집에서 그 파일이 열린다 (2026-12-22 사장님 "그렇게 해줘" — 편집기 방식)
        try { sessionStorage.setItem("gs-video-current", JSON.stringify({ dir: gss })); } catch {}
        set((o) => ({ ...o, video: gss, mp4: undefined, done: Array.from(new Set([...o.done, 4])) }));
        setAutoEd(false);
        go(4);
      }} />}
    </div>
  );
}

/* ② 큐시트 — 화면구성(템플릿)을 큐시트 안에 (계획서 2-1) */
export function StepCue({ p, set, recipe, go, open }: P) {
  const [voiceEd, setVoiceEd] = useState(false); // [AI 보이스로 편집] — 녹화 없이 큐시트대로 성우 목소리·자료를 넣어 편집기로 (2026-12-24 사장님)
  const ps = useMemo(() => paras(p.script), [p.script]);
  const layout = LAYOUTS.find((l) => l.id === (p.layout || recipe?.layout)) || LAYOUTS[0];
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const pick = useRef<HTMLInputElement>(null);
  const pickRow = useRef(-1);
  useEffect(() => {
    if (!p.layout && recipe?.layout) set((o) => ({ ...o, layout: (recipe.layout as Project["layout"]) || "news" }));
    const urls: Record<number, string> = {};
    void Promise.all(p.files.map(async (f) => { const b = await getFile(p.id, f.slot).catch(() => null); if (b) urls[f.slot] = URL.createObjectURL(b); })).then(() => setThumbs(urls));
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);
  const { items, reload } = useFolder(p.folder || p.dir);
  const [importing, setImporting] = useState("");
  const [cueBusy, setCueBusy] = useState(false);
  const [cueAuto, setCueAuto] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  // 장면 — 읽을 글을 이으면 대본 (고치면 ① 대본에도 그대로)
  const scenes = useMemo(() => scenesOf(p), [p]);
  const setScenes = (fn: (sc: Scene[]) => Scene[]) => set((o) => { const sc = fn(scenesOf(o)); return { ...o, scenes: sc, script: scriptOf(sc) }; });
  const patch = (i: number, v: Partial<Scene>) => setScenes((sc) => sc.map((x, k) => (k === i ? { ...x, ...v } : x)));
  const [edit, setEdit] = useState<{ i: number; k: "say" | "see" | "head" | "title" | "title2" | "img" | "motion" } | null>(null); // 고치는 칸
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState(-1); // ⋯ 메뉴가 열린 장면
  const splitting = useRef(false); // 나누는 순간 사라지는 칸의 blur 가 저장하지 않게
  const saveEdit = () => {
    if (splitting.current) { splitting.current = false; return; }
    const e = edit;
    setEdit(null);
    if (!e) return;
    const v = draft.trim();
    if (e.k === "see") return patch(e.i, { see: v });
    if (e.k === "head") return patch(e.i, { head: v.replace(/\s*\n\s*/g, " / ") || undefined });
    if (e.k === "title") return patch(e.i, { title: v.replace(/\s*\n\s*/g, " ") || undefined }); // 제목 자막 윗줄(고정 제목) — 비우면 앞 clip 것이 이어짐
    if (e.k === "title2") return patch(e.i, { title2: v.replace(/\s*\n\s*/g, " ") || undefined }); // 제목 자막 아랫줄(소주제) — 비우면 앞 clip 것이 이어짐
    if (e.k === "img" || e.k === "motion") return patch(e.i, { [e.k]: v || undefined });
    // 읽을 글 — 빈 줄을 넣었으면 장면을 그만큼 나눈다
    const parts = paras(draft);
    if (parts.length <= 1) return patch(e.i, { say: parts[0] || "" });
    setScenes((sc) => { const x = sc[e.i]; return [...sc.slice(0, e.i), { ...x, say: parts[0] }, ...parts.slice(1).map((t) => ({ id: sceneId(), say: t })), ...sc.slice(e.i + 1)]; });
  };
  /** Enter — 글쓴 자리에서 장면을 둘로 나누고, 뒷부분을 이어서 고친다 */
  const splitAt = (i: number, el: HTMLTextAreaElement) => {
    const a = draft.slice(0, el.selectionStart).trim(), b = draft.slice(el.selectionEnd).trim();
    if (!a || !b) return; // 맨 앞·맨 뒤에서는 나누지 않는다
    splitting.current = true;
    setTimeout(() => { splitting.current = false; }, 0);
    setScenes((sc) => [...sc.slice(0, i), { ...sc[i], say: a }, { id: sceneId(), say: b }, ...sc.slice(i + 1)]);
    caretAt.current = 0;
    setEdit({ i: i + 1, k: "say" });
    setDraft(b);
  };
  const caretAt = useRef<number | null>(null); // 나누기·합치기 뒤 글자 자리
  /** 장면 사이 [합치기] · ⋯ [위 장면과 합치기] — 이 장면 글을 위 장면 끝에 붙인다 (눈에 보이는 단추로만) */
  const mergeUp = (i: number, typed?: string) => {
    if (i <= 0) return;
    setMenu(-1);
    setBsAsk(-1);
    if (typed !== undefined) { splitting.current = true; setTimeout(() => { splitting.current = false; }, 0); }
    setEdit(null);
    setScenes((sc) => {
      const a = sc[i - 1], b = sc[i];
      if (!a || !b) return sc;
      const x = a.say.trim(), y = (typed ?? b.say).trim();
      const keep = a.media !== undefined ? a : b; // 위 장면에 사진이 없으면 아래 장면 사진을 쓴다
      return [...sc.slice(0, i - 1), { ...a, say: x && y ? `${x} ${y}` : x || y, media: keep.media, src: keep.src, see: a.see || b.see, sec: undefined }, ...sc.slice(i + 1)];
    });
  };

  /** 글 맨 앞에서 Backspace — 바로 지우지 않고 [위 장면과 합치기]·[이 장면 삭제하기]를 보여 준다 */
  const [bsAsk, setBsAsk] = useState(-1);
  const deleteScene = (i: number) => {
    setBsAsk(-1);
    splitting.current = true; setTimeout(() => { splitting.current = false; }, 0);
    setEdit(null);
    setScenes((sc) => sc.filter((_, k) => k !== i));
  };
  const addScene = (at: number) => { setScenes((sc) => [...sc.slice(0, at), { id: sceneId(), say: "" }, ...sc.slice(at)]); setMenu(-1); setEdit({ i: at, k: "say" }); setDraft(""); };
  const moveScene = (i: number, d: -1 | 1) => { setScenes((sc) => { const j = i + d; if (j < 0 || j >= sc.length) return sc; const n = sc.slice(); [n[i], n[j]] = [n[j], n[i]]; return n; }); setMenu(-1); };
  const dropScene = (i: number) => {
    setMenu(-1);
    if (scenes[i].say.trim() && !window.confirm("이 clip을 지우면 읽을 글도 대본에서 빠져요. 지울까요?")) return;
    setScenes((sc) => sc.filter((_, k) => k !== i));
  };
  const [folderMsg, setFolderMsg] = useState("");
  /** [폴더 고르기] — 고른 폴더의 사진·동영상을 자료로 넣고, AI 도 그 폴더를 보게 한다 */
  const pickFolder = async () => {
    const f = desktop()?.folder;
    if (!f) return setFolderMsg("폴더 고르기는 데스크톱 앱에서 돼요.");
    const d = await f.pick();
    if (!d) return;
    if (d !== p.dir) set((o) => ({ ...o, folder: d }));
    setFolderMsg("넣는 중…");
    const add = await importFolder(d);
    setFolderMsg(add.length ? `사진·동영상 ${add.length}개를 넣었어요.` : "이 폴더에 새로 넣을 사진·동영상이 없어요.");
  };
  const [refUrl, setRefUrl] = useState("");
  const addRef = () => { const u = refUrl.trim(); if (!u) return; set((o) => ({ ...o, refs: [...(o.refs || []), u] })); setRefUrl(""); };
  const showSheet = !!p.script.trim(); // 큐시트로 오면 대본 문단대로 바로 장면이 나뉜다
  const fileOf = (n: number) => p.files.find((f) => f.slot === n);
  const addFiles = async (fl: FileList | File[] | null) => {
    const list = [...(fl || [])].filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (!list.length) return [];
    const used = new Set(p.files.map((f) => f.slot));
    const add: Project["files"] = [];
    const urls: Record<number, string> = {};
    let n = 1;
    for (const f of list) {
      while (used.has(n)) n++;
      used.add(n);
      const saved = await putFile(p.id, n, f).catch(() => "");
      if (!saved) continue;
      add.push({ slot: n, name: saved, kind: f.type.startsWith("video/") ? "video" : "image" });
      urls[n] = URL.createObjectURL(f);
    }
    if (!add.length) return add;
    setThumbs((t) => ({ ...t, ...urls }));
    const row = pickRow.current;
    pickRow.current = -1;
    set((o) => {
      const files = [...o.files, ...add].sort((a, b) => a.slot - b.slot);
      if (row < 0) return { ...o, files };
      const sc = scenesOf(o).map((x, k) => (k === row ? { ...x, media: add[0].slot, src: "mine" as const } : x));
      return { ...o, files, scenes: sc, script: scriptOf(sc) };
    });
    return add;
  };
  /** 자료 폴더의 사진·동영상을 큐시트 자료로 모두 넣기 (이미 넣은 이름은 건너뜀) */
  const importFolder = async (from?: string): Promise<Project["files"]> => {
    const f = desktop()?.folder;
    const src = from || p.folder || p.dir;
    const l = src && f ? (from ? await f.list(src).catch(() => null) : await reload()) : null;
    if (!f || !src || !l) return [];
    const base = (n: string) => n.replace(/ \(\d+\)(\.[^.]+)$/, "$1"); // 복사하며 붙은 " (2)" 는 같은 이름으로
    const have = new Set(p.files.map((x) => base(x.name)));
    const want = l.filter((x) => (x.kind === "image" || x.kind === "video") && !have.has(base(x.name)));
    // 이 프로젝트 폴더 안의 파일이면 복사하지 않고 번호만 붙인다 (다른 폴더면 프로젝트 폴더로 복사)
    if (src === p.dir) {
      const used = new Set(p.files.map((x) => x.slot));
      const add: Project["files"] = [];
      const urls: Record<number, string> = {};
      let n = 1;
      for (let k = 0; k < want.length; k++) {
        setImporting(`${k + 1}/${want.length}`);
        while (used.has(n)) n++;
        used.add(n);
        add.push({ slot: n, name: want[k].name, kind: want[k].kind === "video" ? "video" : "image" });
        if (want[k].kind === "image") {
          const buf = await f.read(src, want[k].name).catch(() => null);
          if (buf) urls[n] = URL.createObjectURL(new Blob([buf as BlobPart], { type: mimeOf(want[k].name) }));
        }
      }
      setImporting("");
      setThumbs((t) => ({ ...t, ...urls }));
      set((o) => ({ ...o, files: [...o.files, ...add].sort((a, b) => a.slot - b.slot) }));
      return add;
    }
    const files: File[] = [];
    for (let k = 0; k < want.length; k++) {
      setImporting(`${k + 1}/${want.length}`);
      try {
        const buf = await f.read(src, want[k].name);
        const ext = want[k].name.split(".").pop()!.toLowerCase();
        const type = want[k].kind === "video" ? `video/${ext === "mov" ? "quicktime" : ext === "mkv" ? "x-matroska" : ext}` : `image/${ext === "jpg" ? "jpeg" : ext}`;
        files.push(new File([buf as BlobPart], want[k].name, { type }));
      } catch {}
    }
    setImporting("");
    pickRow.current = -1;
    return await addFiles(files);
  };
  const removeFile = (slot: number) => {
    // 데스크톱: PC 폴더의 파일은 그대로 두고 큐시트에서만 뺀다 (회원 자료를 지우지 않게) · 웹: 브라우저에서 지움
    if (!desktop()?.folder) void delFile(p.id, slot).catch(() => {});
    set((o) => ({ ...o, files: o.files.filter((f) => f.slot !== slot), rows: o.rows.map((r) => (r.media === slot ? { ...r, media: undefined } : r)), ...(o.scenes ? { scenes: o.scenes.map((x) => (x.media === slot ? { ...x, media: undefined } : x)) } : {}) }));
  };
  /* ── AI 이미지·영상 프롬프트 (동영상studio [AI 이미지·영상] 과 같은 방식) — 스타일 고르고 [만들기] → clip 마다 아래에 붙음 · [받기] = TXT 두 개 ── */
  const [moreStyles, setMoreStyles] = useState(false);
  // [✦ AI 큐시트 만들기] — 분위기 · 더 바라는 점 (영상 종류마다 마지막 답 기억)
  const askKey = `ns:cueAsk:${p.recipe || "free"}`;
  // mood 분위기 · tr 화면 전환(빈칸 = AI) · mv 움직임(빈칸 = AI) · find 화면 자료(빈칸 = AI가 영상·사진 섞어, video·photo·none) (2026-12-21 사장님 "화면전환 영상 찾기도 선택")
  type CueAsk = { mood: string; note: string; tr: string; mv: string; find: string };
  const [cueAsk, setCueAskS] = useState<CueAsk>(() => { const e = { mood: "", note: "", tr: "", mv: "", find: "" }; try { const o = JSON.parse(localStorage.getItem(askKey) || "{}"); return { mood: String(o.mood || ""), note: String(o.note || ""), tr: String(o.tr || ""), mv: String(o.mv || ""), find: String(o.find || "") }; } catch { return e; } });
  const setCueAsk = (v: Partial<CueAsk>) => setCueAskS((o) => { const n = { ...o, ...v }; try { localStorage.setItem(askKey, JSON.stringify(n)); } catch { /* 저장 못 해도 이번엔 씀 */ } return n; });
  const styleId = p.aiStyle || "auto";
  const [styleKind, setStyleKind] = useState(""); // 스타일 종류 칸 — 빈칸 = 전체 (2026-12-26 사장님 "100개 만들어서 이미지스타일에 넣어줘")
  // 접었을 때는 앞 8개 — 고른 것이 그 안에 없으면 맨 앞에 보여 준다
  const styleCards = (): ImageStyle[] => {
    const ids = STYLE_KINDS.find((k) => k.id === styleKind)?.ids;
    if (moreStyles) return ids ? CUE_STYLES.filter((x) => ids.includes(x.id)) : CUE_STYLES;
    const top = CUE_STYLES.slice(0, 8), cur = CUE_STYLES.find((x) => x.id === styleId);
    return cur && !top.includes(cur) ? [cur, ...top.slice(0, 7)] : top;
  };
  const styleNow = (): ImageStyle => CUE_STYLES.find((x) => x.id === (styleId === "auto" ? p.aiStyleBy : styleId)) || CUE_STYLES.find((x) => x.id === "realistic")!;
  const promptAct = {
    key: "pics", label: "✦ 이미지·영상 프롬프트 만들기", busy: "프롬프트 만드는 중…", run: "프롬프트 만들기",
    prompt: () => clipPromptsPrompt(recipe, p, scenes.map((x) => x.say), styleId === "auto" ? null : styleNow()),
    onAnswer: (t: string) => {
      const j = pickJson<{ style?: string; clips?: { image?: string; prompt?: string; motion?: string; video?: string }[] }>(t);
      const c = (j?.clips || []).map((x) => ({ img: String(x?.image || x?.prompt || "").trim(), motion: String(x?.motion || x?.video || "").trim() }));
      if (!c.length) return "답에서 프롬프트를 찾지 못했어요. 다시 눌러 주세요.";
      if (c.length !== scenes.length) return `clip은 ${scenes.length}개인데 프롬프트가 ${c.length}개 왔어요. 다시 눌러 주세요.`;
      const by = styleId === "auto" && CUE_STYLES.some((x) => x.id === j?.style) ? j!.style : undefined;
      set((o) => {
        const sc = scenesOf(o);
        if (sc.length !== c.length) return o;
        const n = sc.map((x, k) => ({ ...x, img: c[k].img || undefined, motion: c[k].motion || undefined }));
        return { ...o, scenes: n, script: scriptOf(n), ...(by ? { aiStyleBy: by } : {}) };
      });
    },
  };
  const hasPrompts = scenes.some((x) => x.img || x.motion);
  /** [한 번에 올리기] — 이미지·영상 여러 개를 고르면 파일 이름의 clip 번호(clip 1, clip_02, clip3…)대로 넣는다.
   *  번호가 없는 파일은 아직 빈 clip 에 이름 순서대로. 같은 clip 에 이미지·영상이 다 있으면 영상으로.
   *  이미 이미지·영상이 있는 clip 은 피한다 (덮어쓰지 않음) */
  const bulkPick = useRef<HTMLInputElement>(null);
  const [bulkBusy, setBulkBusy] = useState("");
  const bulkUpload = async (fl: File[]) => {
    const list = fl.filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"))
      .sort((a, b) => (a.type.startsWith("video/") ? 1 : 0) - (b.type.startsWith("video/") ? 1 : 0) || a.name.localeCompare(b.name, "ko", { numeric: true }));
    if (!list.length) return;
    const numOf = (n: string) => { const m = /clip[\s_\-]*0*(\d{1,3})/i.exec(n); return m ? Number(m[1]) : 0; };
    // 이미 이미지·영상이 있는 clip 은 건드리지 않는다 (그 번호 파일은 건너뜀)
    const has = (k: number) => typeof scenes[k].media === "number";
    const taken = new Set<number>();
    const pairs: { k: number; f: File }[] = [];
    const rest: File[] = [];
    let kept = 0;
    for (const f of list) {
      const n = numOf(f.name);
      if (n >= 1 && n <= scenes.length) {
        if (has(n - 1)) { kept++; continue; }
        pairs.push({ k: n - 1, f });
        taken.add(n - 1);
      } else rest.push(f);
    }
    // 같은 clip 에 이미지·영상이 둘 다 오면 영상 하나만 (뒤에 온 영상이 이김 → 앞의 것은 올리지 않음)
    const last = new Map<number, number>();
    pairs.forEach((x, j) => last.set(x.k, j));
    const one = pairs.filter((x, j) => last.get(x.k) === j);
    pairs.length = 0;
    pairs.push(...one);
    const empty = scenes.map((x, k) => k).filter((k) => !taken.has(k) && !has(k));
    rest.forEach((f, j) => { if (j < empty.length) pairs.push({ k: empty[j], f }); });
    const skip = rest.length - Math.min(rest.length, empty.length);
    const put: Record<number, number> = {};
    const used = new Set(p.files.map((f) => f.slot));
    const add: Project["files"] = [];
    const urls: Record<number, string> = {};
    let slot = 1;
    for (let j = 0; j < pairs.length; j++) {
      setBulkBusy(`올리는 중 ${j + 1}/${pairs.length}`);
      const f = pairs[j].f;
      while (used.has(slot)) slot++;
      used.add(slot);
      const saved = await putFile(p.id, slot, f).catch(() => "");
      if (!saved) continue;
      add.push({ slot, name: saved, kind: f.type.startsWith("video/") ? "video" : "image" });
      urls[slot] = URL.createObjectURL(f);
      put[pairs[j].k] = slot;
    }
    setBulkBusy("");
    const n = Object.keys(put).length;
    if (add.length) {
      setThumbs((t) => ({ ...t, ...urls }));
      set((o) => {
        const sc = scenesOf(o).map((x, k) => (put[k] !== undefined ? { ...x, media: put[k], src: "mine" as const } : x));
        return { ...o, files: [...o.files, ...add].sort((a, b) => a.slot - b.slot), scenes: sc, script: scriptOf(sc) };
      });
    }
    setDlMsg(`${n}개 clip에 넣었어요.${kept ? ` 이미 이미지·영상이 있는 clip ${kept}개는 그대로 두었어요.` : ""}${skip ? ` 넣을 빈 clip이 없어 파일 ${skip}개는 뺐어요.` : ""}`);
  };
  /** [✦ AI 큐시트 만들기] — 문장 번호로 clip 을 다시 나누고 자막·제목·움직임·전환까지 (옛 [✦ 자동 자막] 을 합침, 2026-12-21) */
  const sentences = useMemo(() => sentencesOf(scenes.map((x) => x.say)), [scenes]);
  // clip 나누기 — 새로 나누기 · 지금 clip 그대로(자막·제목·움직임·전환만). 고른 적 없으면 사진·영상이 들어 있을 때 "그대로" (2026-12-21 사장님)
  const [cueKeepPick, setCueKeep] = useState<boolean | null>(null);
  const cueKeep = cueKeepPick ?? scenes.some((x) => typeof x.media === "number");
  const cueAct = { key: "cue", label: "✦ AI 큐시트 만들기", busy: "AI가 큐시트 만드는 중…", run: "큐시트 만들기",
    panel: (
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>분위기</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {CUE_MOODS.map(([id, name]) => {
            const on = cueAsk.mood === id;
            return <button key={id} type="button" onClick={() => setCueAsk({ mood: id })} style={{ ...btn(on), padding: "6px 14px", fontSize: 13 }}>{on ? "✓ " : ""}{name}</button>;
          })}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 600, margin: "12px 0 6px" }}>clip 나누기</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {([[false, "AI가 새로 나누기"], [true, "지금 clip 그대로"]] as const).map(([v, name]) => (
            <button key={name} type="button" onClick={() => setCueKeep(v)} style={{ ...btn(cueKeep === v), padding: "6px 14px", fontSize: 13 }}>{cueKeep === v ? "✓ " : ""}{name}</button>
          ))}
          <span style={{ alignSelf: "center", fontSize: 12.5, color: T.sub }}>{cueKeep ? "넣어 둔 사진·영상은 그대로 두고 자막·제목·움직임·전환만 채워요" : "새로 나누면 넣어 둔 사진·영상은 clip에서 빠져요"}</span>
        </div>
        {([
          ["화면 전환", "tr", [["", "AI가 알아서"], ...TRANS_KO.map(([v, n]) => [v || "서서히", n])], "고르면 모든 clip이 같게"],
          ["움직임", "mv", [["", "AI가 알아서"], ...MOVES.filter(([, n]) => n !== "자동").map(([, n]) => [n, n])], "사진을 천천히 — 고르면 모든 clip이 같게"],
          ["영상·사진 찾기", "find", [["", "AI가 알아서"], ["video", "영상만"], ["photo", "사진만"], ["none", "찾지 않기"]], "Pixabay·공실뉴스 사진에서 AI가 골라 넣어요"],
        ] as [string, "tr" | "mv" | "find", string[][], string][]).map(([name, key, list, tip]) => (
          <div key={key}>
            <div style={{ fontSize: 13.5, fontWeight: 600, margin: "12px 0 6px" }}>{name} <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400 }}>· {tip}</span></div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {list.map(([v, n]) => { const on = cueAsk[key] === v; return <button key={v || "ai"} type="button" onClick={() => setCueAsk({ [key]: v })} style={{ ...btn(on), padding: "6px 14px", fontSize: 13 }}>{on ? "✓ " : ""}{n}</button>; })}
            </div>
          </div>
        ))}
        <div style={{ fontSize: 13.5, fontWeight: 600, margin: "12px 0 6px" }}>더 바라는 점 <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400 }}>· 안 써도 돼요</span></div>
        <textarea value={cueAsk.note} onChange={(e) => setCueAsk({ note: e.target.value })} rows={2} placeholder="예: 숫자가 나오는 곳은 clip을 따로 · 제목은 3번만 바뀌게" style={{ ...field, resize: "vertical", lineHeight: 1.6, fontSize: 13.5 }} />
        <div style={{ fontSize: 12.5, color: T.sub, marginTop: 8 }}>대본 글은 그대로 두고 clip 나누기 · 메인텍스트 · 제목 · 움직임 · 전환을 채우고, clip마다 어울리는 무료 영상·사진(Pixabay·공실뉴스 사진)을 AI가 골라 넣어요. 이미 영상·사진이 있는 clip은 그대로. AI 그림 프롬프트는 [이미지·영상 프롬프트 만들기]로 따로.</div>
      </div>
    ),
    prompt: () => {
      if (!sentences.length) throw new Error("대본이 비어 있어요.");
      if (cueKeep) return cueSheetPrompt(recipe, p, scenes.map((x) => x.say.trim() || "(말 없는 clip)"), cueAsk.mood, cueAsk.note, true);
      const had = scenes.filter((x) => typeof x.media === "number" || !x.say.trim()).length;
      if (had && !window.confirm("clip을 새로 나누면 넣어 둔 사진·영상(과 말 없는 clip)은 clip에서 빠져요. PC 폴더의 파일은 그대로 있어요.\n그래도 만들까요?")) throw new Error("그만두었어요.");
      return cueSheetPrompt(recipe, p, sentences, cueAsk.mood, cueAsk.note);
    },
    onAnswer: async (t: string, ctx: ClipCtx) => {
      const j = pickJson<{ clips?: unknown[] }>(t);
      const raw = (j?.clips || []).map((v) => (v || {}) as Record<string, unknown>);
      if (!raw.length) return "답에서 큐시트를 찾지 못했어요. 다시 눌러 주세요.";
      const planOf = (c?: Record<string, unknown>): FindPlan => {
        const en = (Array.isArray(c?.en) ? c.en : [c?.en]).map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, 3);
        const kind = cueAsk.find === "video" || cueAsk.find === "photo" ? cueAsk.find : c?.kind === "photo" ? "photo" : "video";
        return { kind, en, ko: String(c?.ko ?? "").trim().slice(0, 30) };
      };
      // 고른 화면 전환·움직임 — 모든 clip 같게 (AI 답보다 먼저)
      const fixed = (x: Scene): Scene => ({ ...x, ...(cueAsk.tr ? { trans: cueAsk.tr === "서서히" ? undefined : cueAsk.tr } : {}), ...(cueAsk.mv ? { move: cueAsk.mv } : {}) });
      // 화면 자료 — 큐시트를 넣은 뒤 이어서 (못 찾아도 큐시트는 그대로)
      const media = async (l: FindPlan[], empty: number[], says: string[]) => {
        ctx.log(`✍ 큐시트 만듦 — clip ${says.length}개 · 자막 · 제목 · 움직임 · 전환`);
        if (cueAsk.find === "none") return;
        const m = await fillMedia(l, empty, says, ctx).catch((e: unknown) => (e instanceof Error ? e.message : String(e)));
        if (m) setDlMsg(`큐시트는 만들었어요. 화면 자료: ${m}`);
      };
      const clean = (v: unknown) => String(v ?? "").replace(/^["'“”]+|["'“”.]+$/g, "").trim();
      const N = sentences.length;
      if (cueKeep) {
        // 지금 clip 그대로 — 번호대로 자막·제목·움직임·전환만 (사진·영상·글은 그대로)
        const by = new Map<number, Record<string, unknown>>();
        for (const c of raw) by.set(Number(c.from), c);
        if (!by.size) return "AI 답에서 clip 번호를 찾지 못했어요. 다시 눌러 주세요.";
        setScenes((sc) => sc.map((x, k) => {
          const c = by.get(k + 1);
          if (!c) return x;
          const mv = clean(c.move), tr = clean(c.trans).replace(/\s+/g, "").replace(/^(전환)?없음$/, "바로"); // AI 가 "없음"이라 써도 툭 바뀜
          return { ...x, head: clean(c.cap) || x.head, title: clean(c.title) || (k === 0 ? x.title || p.title.trim() || undefined : undefined), title2: clean(c.title2) || undefined,
            move: MOVES.some(([, n]) => n === mv && n !== "자동") ? mv : x.move,
            trans: TRANS_KO.some(([v]) => v && v === tr) ? tr : tr === "서서히" ? undefined : x.trans };
        }).map(fixed));
        await media(scenes.map((_, k) => planOf(by.get(k + 1))), scenes.map((x, k) => (typeof x.media === "number" ? -1 : k)).filter((k) => k >= 0), scenes.map((x) => x.say));
        return;
      }
      let next = 1;
      const out: Scene[] = [];
      for (const c of raw) {
        const from = Number(c.from), to = Number(c.to);
        if (from !== next || !(to >= from) || to > N) return `AI 답의 문장 번호가 어긋났어요 (${next}번부터 이어져야 해요). 다시 눌러 주세요.`;
        const mv = clean(c.move), tr = clean(c.trans).replace(/^\s*(전환\s*)?없음\s*$/, "바로");
        out.push({ id: sceneId(), say: sentences.slice(from - 1, to).join(" "), head: clean(c.cap) || undefined, title: clean(c.title) || undefined, title2: clean(c.title2) || undefined,
          move: MOVES.some(([, n]) => n === mv && n !== "자동") ? mv : undefined,
          trans: TRANS_KO.some(([v]) => v && v === tr.replace(/\s+/g, "")) ? tr.replace(/\s+/g, "") : undefined });
        next = to + 1;
      }
      if (next !== N + 1) return `AI 답이 ${next - 1}번 문장에서 끝났어요 (모두 ${N}문장). 다시 눌러 주세요.`;
      if (!out[0].title) out[0].title = p.title.trim() || undefined;
      setScenes(() => out.map(fixed));
      await media(raw.map((c) => planOf(c)), out.map((_, k) => k), out.map((x) => x.say));
    } };
  const stylePanel = (
  <div>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>이미지 스타일 <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400 }}>· 고른 뒤 아래 [프롬프트 만들기]{styleId === "auto" && p.aiStyleBy ? ` · AI가 고른 스타일: ${styleNow().label}` : ""}</span></div>
          {moreStyles && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {[{ id: "", title: "전체", ids: CUE_STYLES }, ...STYLE_KINDS].map((k) => (
                <button key={k.id} type="button" aria-pressed={styleKind === k.id} onClick={() => setStyleKind(k.id)}
                  style={{ border: `1px solid ${styleKind === k.id ? T.accent : T.line}`, background: styleKind === k.id ? T.accent : T.card, color: styleKind === k.id ? "#fff" : T.text, borderRadius: 999, padding: "4px 12px", fontSize: 12.5, cursor: "pointer", fontFamily: T.sans }}>{k.title} <span style={{ opacity: 0.7, fontSize: 11.5 }}>{k.ids.length}</span></button>
              ))}
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gap: 6, ...(moreStyles ? { maxHeight: 392, overflowY: "auto" } : {}) }}>
            {[{ id: "auto", label: "자동 (AI가 맞춤)", thumb: "", bg: "linear-gradient(135deg,#1e293b,#334155)", desc: "AI가 대본을 읽고 하나를 골라 모든 clip에" }, ...styleCards()].map((x) => {
              const on = styleId === x.id;
              return (
                <button key={x.id} type="button" title={x.desc} onClick={() => set((o) => ({ ...o, aiStyle: x.id }))}
                  style={{ position: "relative", height: 50, borderRadius: 8, border: 0, outline: on ? `3px solid ${T.accent}` : "none", outlineOffset: -3, background: x.thumb ? `center / cover no-repeat url("${x.thumb}"), ${x.bg}` : x.bg, cursor: "pointer", overflow: "hidden", padding: 0 }}>
                  <span style={{ position: "absolute", inset: 0, background: on ? "rgba(0,0,0,.2)" : "rgba(0,0,0,.45)" }} />
                  <span style={{ position: "relative", color: "#fff", fontSize: 12.5, fontWeight: 700, fontFamily: T.sans, textShadow: "0 1px 3px rgba(0,0,0,.6)" }}>{on ? "✓ " : ""}{x.id === "auto" ? "AUTO" : x.label}</span>
                </button>
              );
            })}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
            <button type="button" onClick={() => setMoreStyles((v) => !v)} style={{ ...btn(), padding: "5px 14px", fontSize: 12.5, flexShrink: 0 }}>{moreStyles ? "접기 ▴" : `모두 보기 (${CUE_STYLES.length}가지) ▾`}</button>
            {styleId !== "auto" && <span style={{ fontSize: 13, color: T.sub }}><b style={{ color: T.text }}>{styleNow().label}</b> · {styleNow().desc}</span>}
          </div>
        </div>
  );
  /** [프롬프트 받기] — 이미지·영상 프롬프트 TXT 두 개를 한 번에 (데스크톱: 프로젝트 폴더 · 웹: 내려받기) */
  const [dlMsg, setDlMsg] = useState("");
  // [✦ 영상 찾아 주기] — AI 가 만든 clip 별 검색어 (있으면 찾기 창이 열림)
  const [findPlans, setFindPlans] = useState<FindPlan[] | null>(null);
  const [lastPlans, setLastPlans] = useState<FindPlan[] | null>(null); // 닫아도 기억 — [찾은 자료 다시 보기] (AI 를 또 부르지 않게)
  const [findRun, setFindRun] = useState(0);
  /** clip 에 맞는 무료 영상·사진 — 앱이 Pixabay·공실뉴스 사진에서 후보를 찾고, AI 가 clip 마다 하나 고르고, 받아서 넣는다
   *  [✦ AI 큐시트 만들기] 안에서 (2026-12-21 사장님 "AI 큐시트 만들기 하면 다 알아서") · 바꾸고 싶으면 [찾은 자료 다시 보기] */
  const fillMedia = async (l: FindPlan[], empty: number[], says: string[], ctx: ClipCtx): Promise<string | void> => {
      setLastPlans(l);
      if (!empty.length) return;
      // 1) 후보 찾기 — clip 셋씩 함께 (Pixabay 한도 1분 100번)
      const found: Record<number, StockItem[]> = {};
      let i = 0;
      const one = async (): Promise<void> => {
        const k = empty[i++];
        if (k === undefined) return;
        ctx.log(`🔎 clip ${k + 1} — "${l[k].ko || l[k].en[0] || ""}" 찾는 중`);
        found[k] = await findFor(l[k]).catch(() => []);
        return one();
      };
      await Promise.all([one(), one(), one()]);
      const ask = empty.filter((k) => found[k]?.length);
      if (!ask.length) return "무료 자료실에서 맞는 것을 찾지 못했어요. [찾은 자료 다시 보기]에서 다른 말로 찾아 보세요.";
      // 2) AI 가 고르기 — 그림은 못 보니 설명·태그·길이로
      ctx.log(`👀 AI가 clip ${ask.length}개에 맞는 자료 고르는 중`);
      const descOf = (x: StockItem) => (x.tags || x.credit || decodeURIComponent((x.page || "").split("/").filter(Boolean).pop() || "").replace(/-\d+$/, "").replace(/-/g, " ") || x.source).slice(0, 120);
      const ans = await ctx.ask(pickMediaPrompt(p, ask.map((k) => ({ n: k + 1, say: says[k], c: found[k].map((x) => ({ kind: x.kind, sec: x.duration, desc: `${descOf(x)}${x.source === "공실뉴스" ? " (공실뉴스 사진)" : ""}` })) }))), "AI가 자료 고르기");
      const pj = pickJson<{ picks?: unknown[] }>(ans);
      const want: { k: number; item: StockItem }[] = [];
      const usedId = new Set<string>();
      for (const v of pj?.picks || []) {
        const o = (v || {}) as { clip?: unknown; pick?: unknown };
        const k = Number(o.clip) - 1, n = Number(o.pick);
        const item = found[k]?.[n - 1];
        if (!ask.includes(k) || !item || usedId.has(item.id)) continue;
        usedId.add(item.id);
        want.push({ k, item });
      }
      if (!want.length) return pj ? "AI가 맞는 자료가 없다고 했어요. [찾은 자료 다시 보기]에서 직접 골라 주세요." : "AI 답에서 고른 것을 찾지 못했어요. 다시 눌러 주세요.";
      // 3) 받아서 clip 에
      const got: FindPick[] = [];
      for (let j = 0; j < want.length; j++) {
        ctx.log(`⬇ clip ${want[j].k + 1} 받는 중 (${j + 1}/${want.length})`);
        const g = await fetchPick(want[j].k, want[j].item);
        if (g) got.push(g);
      }
      if (!got.length) return "자료를 받지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.";
      ctx.log("📥 clip에 넣는 중");
      await putFound(got);
      const miss = empty.length - got.length;
      setDlMsg(`AI가 고른 무료 자료를 ${got.length}개 clip에 넣었어요.${miss ? ` ${miss}개 clip은 맞는 것이 없어 비워 두었어요.` : ""} 바꾸려면 [찾은 자료 다시 보기].`);
  };
  /** 찾기 창에서 고른 자료 — 프로젝트 폴더에 넣고 그 clip 에 (출처도 같이) */
  const putFound = async (picks: FindPick[]) => {
    const used = new Set(p.files.map((f) => f.slot));
    const add: Project["files"] = [];
    const urls: Record<number, string> = {};
    const put: Record<number, number> = {};
    const cr: NonNullable<Project["credits"]> = [];
    let slot = 1;
    for (const pk of picks) {
      while (used.has(slot)) slot++;
      used.add(slot);
      const saved = await putFile(p.id, slot, pk.file).catch(() => "");
      if (!saved) continue;
      add.push({ slot, name: saved, kind: pk.item.kind === "video" ? "video" : "image" });
      urls[slot] = URL.createObjectURL(pk.file);
      put[pk.k] = slot;
      // 위키미디어는 출처를 밝히는 게 사용 조건 — 출처 자막을 저절로 (2026-12-21 사장님)
      cr.push({ name: saved, source: pk.item.source, credit: pk.item.credit, page: pk.item.page || undefined, show: pk.item.source === "Wikimedia" ? pk.item.credit : undefined });
    }
    if (!add.length) return;
    setThumbs((t) => ({ ...t, ...urls }));
    set((o) => {
      const sc = scenesOf(o).map((x, k) => (put[k] !== undefined ? { ...x, media: put[k], src: "stock" as const } : x));
      return { ...o, files: [...o.files, ...add].sort((a, b) => a.slot - b.slot), scenes: sc, script: scriptOf(sc), credits: [...(o.credits || []), ...cr] };
    });
    setDlMsg(`${add.length}개 clip에 무료 자료를 넣었어요.`);
  };
  const downloadPrompts = async () => {
    const sty = styleNow();
    const keep = scenes.length > 1 ? "Keep the same people and place consistent across clips." : "";
    const imgL: string[] = [], vidL: string[] = [];
    scenes.forEach((x, k) => {
      const head = `[clip ${k + 1}]`;
      if (x.img) imgL.push(`${head}\r\nNarrative: ${x.say.trim()}\r\nStyle: ${sty.label}\r\nFile name: clip ${k + 1}\r\nVisual Prompt: clip ${k + 1}. ${cueImagePrompt(x.img, sty)}\r\n-----------------------------------`);
      if (x.img || x.motion) vidL.push(`${head}\r\nFile name: clip ${k + 1}\r\nVideo Prompt: clip ${k + 1}. ${[x.img ? cueImagePrompt(x.img, sty) : "", `Camera & motion: ${x.motion || "Choose the most fitting natural, cinematic camera and subject motion for this scene. Keep it smooth and subtle."}`, keep, "If the frame contains text or numbers, keep them unchanged and readable."].filter(Boolean).join(" ")}\r\nFirst frame (optional): clip ${k + 1} image\r\n-----------------------------------`);
    });
    if (!imgL.length && !vidL.length) return setDlMsg("먼저 [이미지·영상 프롬프트 만들기]를 눌러 주세요.");
    const title = p.title || "제목 없는 영상";
    const files: [string, string][] = [
      ["이미지 프롬프트.txt", [`# ${title} · 이미지 프롬프트 · 이미지 스타일: ${sty.label} · ${imgL.length}개 clip`, `[이 글을 받은 AI에게 — Google Flow·ChatGPT·Gemini·Midjourney 등 누구든] 아래 [clip 1]부터 차례로, clip마다 이미지를 1장씩 만들어 주세요. 16:9 가로. 프롬프트에 따옴표로 적힌 글자는 그대로 또렷하게 넣어 주세요.`,
        "[이 글을 받은 AI에게] 각 이미지의 이름(제목)과 파일 이름은 반드시 그 clip 번호 그대로: clip 1, clip 2, clip 3 … 다른 이름은 붙이지 마세요. 파일 이름을 정할 수 없으면 이미지마다 위에 \"clip N\"이라고 적어 주세요.",
        "[To whichever AI receives this — Google Flow, ChatGPT, Gemini, Midjourney, etc.] For EACH [clip N] below, in order, generate ONE 16:9 image. Render any text given in quotes exactly as written. Title AND name the file of every image exactly \"clip N\" (clip 1, clip 2, clip 3 …) — no other name. If you cannot set file names, label each image \"clip N\" right above it.", "", imgL.join("\r\n\r\n")].join("\r\n")],
      ["영상 프롬프트.txt", [`# ${title} · 동영상 프롬프트 · 이미지 스타일: ${sty.label} · ${vidL.length}개 clip`, "# [clip N] 아래 프롬프트를 하나씩 영상 AI에 붙여 넣으세요. 그 clip 이미지가 있으면 첫 프레임으로 올리면 더 똑같이 나와요.",
        "[이 글을 받은 AI에게 — Google Flow·Veo·Kling·Runway·ChatGPT 등 누구든] 아래 [clip 1]부터 차례로, clip마다 동영상을 1개씩 만들어 주세요. 그 clip 이미지(이름 clip N)가 있으면 그것을 첫 프레임으로 쓰세요.",
        "[이 글을 받은 AI에게] 각 동영상의 이름(제목)과 파일 이름은 반드시 그 clip 번호 그대로: clip 1, clip 2, clip 3 … 다른 이름은 붙이지 마세요. 파일 이름을 정할 수 없으면 동영상마다 위에 \"clip N\"이라고 적어 주세요.",
        "[To whichever AI receives this — Google Flow, Veo, Kling, Runway, ChatGPT, etc.] For EACH [clip N] below, in order, generate ONE video (use the image named \"clip N\" as the first frame if it exists). Title AND name the file of every video exactly \"clip N\" (clip 1, clip 2, clip 3 …) — no other name. If you cannot set file names, label each video \"clip N\" right above it.", "", vidL.join("\r\n\r\n")].join("\r\n")],
    ];
    const st = pcStore();
    if (st) {
      for (const [name, body] of files) {
        await st.delFile(p.id, name).catch(() => {}); // 예전 파일은 휴지통으로 (새로 덮어쓰기)
        await st.putFile(p.id, name, new TextEncoder().encode("\ufeff" + body + "\r\n"));
      }
      void st.open(p.id);
      setDlMsg("프로젝트 폴더에 이미지·영상 프롬프트 TXT 두 개를 저장했어요.");
    } else {
      for (const [name, body] of files) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\ufeff" + body + "\r\n"], { type: "text/plain;charset=utf-8" }));
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      setDlMsg("");
    }
  };
  const missing = scenes.filter((x) => typeof x.media === "number" && x.media > 0 && !fileOf(x.media)).length;
  const total = scenes.reduce((a, x) => a + secOf(x), 0);

  if (!ps.length) return (<div><H sub="먼저 ① 대본을 써 주세요.">큐시트</H><button type="button" style={btn(true)} onClick={() => go(1)}>← 대본 쓰기</button></div>);
  return (
    <div>
      {cueBusy && cueAuto && <AutoBanner n={2} />}
      <H>큐시트</H>

      {/* ② 큐시트 — AI 로 만들었거나 직접 만들기를 고르면 */}
      {showSheet && (
        <div>
      {p.music && <div style={{ fontSize: 13.5, marginBottom: 10 }}>🎵 배경 음악 (AI 추천): <b>{p.music}</b> <span style={{ color: T.sub }}>· 편집에서 넣어요</span> <button type="button" onClick={() => set((o) => ({ ...o, music: undefined }))} style={{ border: 0, background: "none", color: T.dim, cursor: "pointer", fontSize: 12.5 }}>빼기</button></div>}

      {/* 장면 카드 — 번호 · 화면 그림 · 🎬 보이는 화면 · 🎙 읽을 글 · ⏱ 길이 · 구할 곳 · ⋯ */}
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10, margin: "-2px 0 10px", fontSize: 13.5, color: T.sub }}>
        <span>clip {scenes.length}개 · 약 {Math.floor(total / 60)}분 {total % 60}초</span>
        <div style={{ flex: 1 }} />
        <ClipAi acts={[
          cueAct,
          { ...promptAct, panel: stylePanel },
        ]} extra={<>
          <button type="button" disabled={!hasPrompts} title={hasPrompts ? "이미지·영상 프롬프트 TXT 두 개를 한 번에" : "먼저 프롬프트를 만들어 주세요"} onClick={() => void downloadPrompts()} style={{ ...btn(), padding: "5px 10px", fontSize: 12.5, whiteSpace: "nowrap" }}>⬇ 프롬프트 받기</button>
          <button type="button" disabled={!!bulkBusy} title="만든 이미지·영상 여러 개를 한 번에 — 파일 이름의 clip 번호대로 넣어요" onClick={() => bulkPick.current?.click()} style={{ ...btn(), padding: "5px 10px", fontSize: 12.5, whiteSpace: "nowrap" }}>{bulkBusy || "⬆ 한 번에 올리기"}</button>
          <input ref={bulkPick} type="file" multiple accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => { const fl = [...(e.target.files || [])]; e.target.value = ""; void bulkUpload(fl); }} />
        </>} />
        {dlMsg && <div style={{ flexBasis: "100%", textAlign: "right", fontSize: 12.5, color: T.sub }}>{dlMsg}</div>}
        {lastPlans && !findPlans && lastPlans.length === scenes.length && (
          <div style={{ flexBasis: "100%", textAlign: "right" }}>
            <button type="button" onClick={() => { setFindRun((n) => n + 1); setFindPlans(lastPlans); }} style={{ border: 0, background: "none", color: T.accent, fontSize: 12.5, cursor: "pointer", fontFamily: T.sans }}>↺ 찾은 자료 다시 보기</button>
          </div>
        )}
      </div>
      <div>
        {scenes.map((x, i) => {
          const f = typeof x.media === "number" && x.media > 0 ? fileOf(x.media) : undefined;
          const ed = edit && edit.i === i ? edit.k : null;
          const box = (k: "say" | "see" | "head" | "title" | "title2" | "img" | "motion", text: string, empty: string) => ed === k ? (
            <textarea autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} rows={Math.max(2, Math.ceil(draft.length / 52))}
              onBlur={() => { setBsAsk(-1); saveEdit(); }}
              onFocus={(e) => { if (caretAt.current !== null) { const c = caretAt.current; caretAt.current = null; e.currentTarget.setSelectionRange(c, c); } }}
              onKeyDown={(e) => {
                if (k === "say" && e.key === "Backspace" && e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === 0) { e.preventDefault(); setBsAsk(i); return; }
                if (bsAsk === i && e.key !== "Shift") setBsAsk(-1);
                if (e.key === "Escape") setEdit(null);
                else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) saveEdit();
                else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (k === "say") splitAt(i, e.currentTarget); else saveEdit(); } // Shift+Enter 는 줄바꿈
              }}
              style={{ ...field, fontSize: 14, lineHeight: 1.65, padding: "6px 8px", resize: "vertical" }} />
          ) : (
            <div title="눌러서 고치기" onClick={() => { setEdit({ i, k }); setDraft(text); }}
              style={{ cursor: "text", borderRadius: 6, padding: "2px 4px", margin: "-2px -4px", whiteSpace: "pre-wrap", color: text ? T.text : T.dim }}
              onMouseEnter={(e) => (e.currentTarget.style.background = T.hover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>{text || empty}</div>
          );
          return (
            <div key={x.id} style={{ display: "grid", gridTemplateColumns: "150px 1fr 36px", gap: 12, padding: "14px 14px 16px", border: `1px solid ${T.line}`, borderRadius: 14, background: T.card, marginTop: i ? 36 : 0, /* clip 마다 따로 카드, 사이에 띄움 — 가운데 전환 단추 자리 (2026-12-24 사장님 "붙이지 말고 살짝 공간을") */ alignItems: "start", position: "relative" }}>
              {i > 0 && <Gap top mid onAdd={() => addScene(i)} onMerge={() => mergeUp(i)} />}
              {i === scenes.length - 1 && <Gap onAdd={() => addScene(i + 1)} />}
              {/* 전환 — 앞 clip 에서 이 clip 으로 넘어오는 방식. 두 clip 사이 줄 위에 (2026-12-24 사장님 "전환은 사이 사이에") */}
              {i > 0 && (
                <TransPick value={x.trans || ""} label={`clip ${i} → clip ${i + 1}`} onPick={(v) => patch(i, { trans: v || undefined })} onAll={(v) => setScenes((sc) => sc.map((y) => ({ ...y, trans: v || undefined })))} />
              )}
                            {/* 화면 그림 — 비어 있으면 보이는 화면 설명을 연하게 */}
              <div style={{ position: "relative", width: 150 }}>
              <button type="button" title={f ? f.name : "눌러서 사진·동영상 넣기"} onClick={() => { pickRow.current = i; pick.current?.click(); }}
                style={{ width: 150, padding: 0, border: f || x.media === 0 ? `1px solid ${T.line}` : `1px dashed ${T.dim}`, borderRadius: 8, overflow: "hidden", background: T.card, cursor: "pointer", display: "block" }}>
                {f ? <Thumb url={thumbs[f.slot]} kind={f.kind} />
                  : <div style={{ width: "100%", aspectRatio: "16 / 9", display: "flex", alignItems: "center", justifyContent: "center", padding: 6, fontSize: 11.5, lineHeight: 1.45, fontFamily: T.sans, background: x.media === 0 ? "#1f2937" : "transparent", color: x.media === 0 ? "#9ca3af" : T.dim, overflow: "hidden" }}>
                      {x.media === 0 ? "모니터 화면" : x.see ? <span style={{ display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{x.see}</span> : "＋"}
                    </div>}
              </button>
              {/* × — 이 clip 의 이미지·영상 빼기 (PC 폴더의 파일은 그대로) */}
              {typeof x.media === "number" && (
                <button type="button" title="이 clip의 이미지·영상 빼기" onClick={() => {
                  // 다른 clip 이 안 쓰면 자료 목록에서도 뺀다 (PC 폴더의 파일은 그대로) — 남아 있으면 녹화 창에 예전 자료가 쌓였다 (2026-12-21)
                  const slot = x.media as number;
                  patch(i, { media: undefined, src: undefined });
                  set((o) => (scenesOf(o).some((y) => y.media === slot) ? o : { ...o, files: o.files.filter((f) => f.slot !== slot) }));
                }}
                  style={{ position: "absolute", top: 4, right: 4, width: 20, height: 20, padding: 0, border: 0, borderRadius: 10, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 13, lineHeight: "20px", cursor: "pointer", zIndex: 2 }}>×</button>
              )}
              {/* 움직임 — 녹화 때 이 사진을 천천히 (켄 번스). 자동이면 clip 마다 번갈아 (2026-12-18 사장님) */}
              {f?.kind === "image" && (
                <select value={x.move || ""} onChange={(e) => { const v = e.target.value; if (v.startsWith("all:")) { const m = v.slice(4) || undefined; setScenes((sc) => sc.map((y) => ({ ...y, move: m }))); } else patch(i, { move: v || undefined }); }} title="녹화할 때 이 사진을 천천히 움직여요"
                  style={{ marginTop: 4, width: 150, height: 26, padding: "0 6px", borderRadius: 6, border: `1px solid ${T.line}`, background: T.card, color: T.sub, fontSize: 12, fontFamily: T.sans, cursor: "pointer" }}>
                  {MOVES.map(([, name]) => <option key={name} value={name === "자동" ? "" : name}>움직임 · {name}</option>)}
                  <optgroup label="모든 clip에 같게">
                    {MOVES.map(([, name]) => <option key={`all-${name}`} value={`all:${name === "자동" ? "" : name}`}>모두 · {name}</option>)}
                  </optgroup>
                </select>
              )}
              {/* 출처 — 적으면 화면 구석에 작게 (2026-12-21 사장님 "출처를 보여주고"). 위키미디어 자료는 저절로 채워짐 */}
              {f && (
                <input key={`cr-${f.name}`} defaultValue={creditShow(p, f.name)} placeholder="출처 (적으면 화면에)" title="적으면 녹화·완성 영상 구석에 작게 나와요. 위키미디어 사진은 저절로 채워져요 — 지우지 마세요"
                  onBlur={(e) => { const v = e.target.value; if (v.trim() !== creditShow(p, f.name)) set((o) => setCreditShow(o, f.name, v)); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) (e.target as HTMLInputElement).blur(); }}
                  style={{ marginTop: 4, width: 150, height: 26, padding: "0 6px", borderRadius: 6, border: `1px solid ${T.line}`, background: T.card, color: T.text, fontSize: 11.5, fontFamily: T.sans, boxSizing: "border-box" }} />
              )}
              {/* 영상 소리 — 기본 끔. 켜면 녹화 때 PC 소리로 나와 PC 소리 막대로 크기 조절 (2026-12-21 사장님) */}
              {f?.kind === "video" && (
                <button type="button" onClick={() => patch(i, { sound: x.sound ? undefined : true })} title={x.sound ? "녹화 때 이 영상 소리가 PC 소리로 나와요 — 크기는 녹화 창 PC 소리 막대로" : "이 영상 소리는 녹화에 안 들어가요 — 누르면 켜져요"}
                  style={{ marginTop: 4, width: 150, height: 26, padding: "0 6px", borderRadius: 6, border: `1px solid ${x.sound ? T.accent : T.line}`, background: x.sound ? T.accentSoft : T.card, color: x.sound ? T.accent : T.sub, fontSize: 12, fontFamily: T.sans, cursor: "pointer", textAlign: "left" }}>
                  {x.sound ? "🔊 소리 켬" : "🔇 소리 끔"}
                </button>
              )}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.65, display: "grid", gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.accent }}>clip {i + 1}</div>
                {box("say", x.say, "(말 없음)")}
                {ed === "say" && bsAsk === i && (
                  <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
                    {i > 0 && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mergeUp(i, draft)} style={{ ...btn(), padding: "4px 12px", fontSize: 13 }}>⇅ 위 clip과 합치기</button>}
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => deleteScene(i)} style={{ ...btn(), padding: "4px 12px", fontSize: 13, color: T.danger, borderColor: T.danger }}>🗑 이 clip 삭제하기</button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setBsAsk(-1)} style={{ border: 0, background: "none", color: T.sub, cursor: "pointer", fontSize: 13 }}>취소</button>
                  </div>
                )}
                {/* 자막(아래 띠) · 제목(위 띠) 한 줄에 — 제목은 비우면 앞 clip 제목이 이어짐 (2026-12-21 사장님) */}
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr auto 1fr", gap: 8, alignItems: "start", marginTop: 2, paddingTop: 6, borderTop: `1px dashed ${T.line}` }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: T.sub, background: T.hover, borderRadius: 4, padding: "1px 6px", marginTop: 2, whiteSpace: "nowrap" }}>메인텍스트</span>
                  {box("head", x.head || "", "눌러서 메인텍스트 쓰기")}
                  <span title="위 띠 제목 자막 — 두 줄은 '윗줄 / 아랫줄'" style={{ fontSize: 12, fontWeight: 600, color: T.sub, background: T.hover, borderRadius: 4, padding: "1px 6px", marginTop: 2, whiteSpace: "nowrap" }}>제목 자막</span>
                  {(() => {
                    // 왼쪽 = 고정 제목(윗줄) · 오른쪽 = 소주제(아랫줄) — 둘 다 비우면 앞 clip 것이 이어짐 (2026-12-21 사장님)
                    const prevOf = (f: (y: Scene) => string | undefined) => [...scenes.slice(0, i)].reverse().map(f).find((v) => v?.trim())?.trim();
                    const pT = prevOf((y) => y.title), pS = prevOf((y) => y.title2);
                    return (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, minWidth: 0 }}>
                        <div style={{ minWidth: 0 }}>{box("title", x.title || "", pT ? `앞과 같음 · ${pT}` : p.title.trim() ? `영상 제목 · ${p.title.trim()}` : "눌러서 고정 제목 쓰기")}</div>
                        <div style={{ minWidth: 0 }}>{box("title2", x.title2 || "", pS ? `앞과 같음 · ${pS}` : "눌러서 소주제 쓰기")}</div>
                      </div>
                    );
                  })()}
                </div>
                {(x.img || x.motion || hasPrompts) && (
                  <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 8px", alignItems: "start", fontSize: 12.5, lineHeight: 1.55, color: T.sub }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: T.sub, background: T.hover, borderRadius: 4, padding: "1px 6px", marginTop: 1, whiteSpace: "nowrap" }}>🖼 이미지 프롬프트</span>
                    {box("img", x.img || "", "눌러서 쓰기")}
                    <span style={{ fontSize: 12, fontWeight: 600, color: T.sub, background: T.hover, borderRadius: 4, padding: "1px 6px", marginTop: 1, whiteSpace: "nowrap" }}>▶ 영상 프롬프트</span>
                    {box("motion", x.motion || "", "눌러서 쓰기")}
                  </div>
                )}
              </div>
              <div style={{ display: "grid", gap: 6, justifyItems: "end", position: "relative" }}>
                <button type="button" title="clip 넣기·옮기기·지우기" onClick={() => setMenu(menu === i ? -1 : i)} style={{ border: 0, background: "none", cursor: "pointer", color: T.sub, fontSize: 18, lineHeight: 1, padding: "2px 6px" }}>⋯</button>
                {menu === i && (
                  <div style={{ position: "absolute", top: "100%", right: 0, zIndex: 5, background: T.card, border: `1px solid ${T.line}`, borderRadius: 10, boxShadow: "0 6px 20px rgba(0,0,0,.08)", padding: 4, minWidth: 150 }}>
                    {[["위에 clip 넣기", () => addScene(i)], ["아래에 clip 넣기", () => addScene(i + 1)], ...(i > 0 ? [["위 clip과 합치기", () => mergeUp(i)]] : []), ["위로", () => moveScene(i, -1)], ["아래로", () => moveScene(i, 1)], ["지우기", () => dropScene(i)]].map(([t, fn]) => (
                      <button key={t as string} type="button" onClick={fn as () => void} style={{ display: "block", width: "100%", textAlign: "left", border: 0, background: "none", padding: "7px 10px", fontSize: 13.5, cursor: "pointer", borderRadius: 6, fontFamily: T.sans, color: t === "지우기" ? T.danger : T.text }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = T.hover)} onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>{t as string}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {missing > 0 && <div style={{ marginTop: 10, color: T.danger, fontSize: 13.5 }}>빠진 자료가 {missing}개 있어요 — 빨간 칸에 다시 넣어 주세요.</div>}
        </div>
      )}
      <input ref={pick} type="file" accept="image/*,video/*" multiple style={{ display: "none" }} onChange={(e) => { const fl = e.target.files; void addFiles(fl).finally(() => { e.target.value = ""; }); }} />
      {/* 큐시트는 녹화할 때만 — ✦ AI 자동편집은 ① 대본으로 옮김 (2026-12-22 사장님 "큐시트는 녹음할때나 쓰자") */}
      <Next label="녹화하고 편집" back={() => go(1)} onClick={() => go(3)}
        extra={<button type="button" title="녹화 없이 AI 성우가 clip마다 읽고, 큐시트 자료를 화면에 넣어 편집기로 가요" disabled={!scenes.some((x) => x.say.trim())} onClick={() => setVoiceEd(true)} style={btn()}>AI 보이스로 편집</button>} />
      {voiceEd && <AutoEdit p={p} set={set} recipe={recipe} cueOnly onClose={() => setVoiceEd(false)} onDone={(gss) => {
        try { sessionStorage.setItem("gs-video-current", JSON.stringify({ dir: gss })); } catch {}
        set((o) => ({ ...o, video: gss, mp4: undefined, done: Array.from(new Set([...o.done, 4])) }));
        setVoiceEd(false);
        go(4);
      }} />}
      {findPlans && (
        <StockFind key={findRun} plans={findPlans} onClose={() => setFindPlans(null)} onPut={putFound}
          clips={scenes.map((x) => ({ say: x.say, has: typeof x.media === "number" && x.media > 0, thumb: typeof x.media === "number" ? thumbs[x.media] : undefined }))} />
      )}
    </div>
  );
}

/* ③ 녹화 — 큐시트를 프롬프터 대본으로 바꿔 녹화 창에 넣는다 (화면구성·자료 번호 그대로) */
export function StepRecord({ p, set, go }: P) {
  const [on, setOn] = useState(false);
  const [ed, setEd] = useState(false); // 녹화가 끝나 편집 화면이 열렸는지
  const exitRec = React.useCallback(() => { setOn(false); setEd(false); }, []);
  // [편집 시작]으로 편집 파일(.gss)이 열리면 — 이 프로젝트에 기억해 ④ 편집에서 이어서 연다 (2026-12-18 사장님 "편집 시작하면 저장이 되어야지")
  // 편집 화면이 열리면 단계도 ④ 편집으로 (2026-12-18 사장님 "편집 중일 때 편집까지 가야지") — ④ 가 그 파일을 다시 연다
  const onEdProject = React.useCallback((open: boolean, dir?: string) => {
    // 편집 파일 주소를 알 때까지는 여기서 편집 화면을 보이며 기다린다 — 주소 없이 ④ 로 넘어가면 편집하던 것을 잃고 동영상studio 첫 화면이 떴다 (2026-12-18)
    if (!open || !dir) return setEd(open);
    set((o) => (o.video === dir ? o : { ...o, video: dir }));
    try { sessionStorage.setItem("gs-video-current", JSON.stringify({ dir })); } catch {}
    setOn(false);
    setEd(false);
    go(4);
  }, [set, go]);
  const [busy, setBusy] = useState(false);
  const desk = isDesktop();
  const layout = LAYOUTS.find((l) => l.id === p.layout) || LAYOUTS[0];
  const start = async () => {
    setBusy(true);
    try {
      // 자료 번호를 clip 순서로 (#01 = clip 1) — 녹화 창 큐시트 칸이 clip 1 부터 차례로 (2026-12-21)
      const p0 = p;
      p = renumberByClip(p0);
      if (p !== p0) set((o) => renumberByClip(o));
      const { loadPrompter, savePrompter } = await import("@/components/admin/studio-video/Flows");
      savePrompter({ ...loadPrompter(), on: true, text: compileCue(p) });
      const files: { slot: number; file: File; credit?: string }[] = [];
      // 큐시트 clip 이 쓰는 자료만 — 바꾸기 전 예전 자료까지 넘어가 녹화 창에 #10~#14 처럼 쌓였다 (2026-12-21 사장님 "기존것이 지워지지 않고 추가")
      const usedSlots = new Set(scenesOf(p).map((x) => x.media).filter((n): n is number => typeof n === "number" && n > 0));
      for (const f of p.files.filter((x) => !usedSlots.size || usedSlots.has(x.slot))) {
        const b = await getFile(p.id, f.slot).catch(() => null);
        if (b) files.push({ slot: f.slot, file: b instanceof File ? b : new File([b], f.name, { type: b.type }), credit: creditShow(p, f.name) || undefined });
      }
      (globalThis as { __gsvLive?: unknown }).__gsvLive = { at: Date.now(), tpl: layout.id, files };
      // 녹화 창에서 번호 자료를 넣고·바꾸고·빼면 이 프로젝트에도 (다시 열어도 그대로, 2026-12-21 사장님)
      // 녹화 창에서 제목·메인텍스트를 고치면 큐시트 clip 에도 (2026-12-21 사장님 "저장하면 큐시트하고 일치")
      (globalThis as { __gsvLiveText?: unknown }).__gsvLiveText = (text: string) => set((o) => applyCueText(o, text));
      (globalThis as { __gsvLiveSave?: unknown }).__gsvLiveSave = (slot: number, file: File | null) => {
        if (!file) { set((o) => ({ ...o, files: o.files.filter((x) => x.slot !== slot) })); return Promise.resolve(true); }
        return putFile(p.id, slot, file).then((name) => {
          if (!name) return false;
          const kind: "video" | "image" = file.type.startsWith("video/") ? "video" : "image";
          set((o) => ({ ...o, files: [...o.files.filter((x) => x.slot !== slot), { slot, name, kind }].sort((a, b) => a.slot - b.slot) }));
          return true;
        }).catch(() => false);
      };
      (globalThis as { __gsvName?: string }).__gsvName = p.title; // [편집 시작] 의 프로젝트 이름 기본값
      sessionStorage.setItem("gs-video-flow", "record");
      // 앞서 녹화 뒤 편집하던 영상을 다시 열지 않게 — 안 지우면 녹화 창 대신 지난 편집 화면이 떴다 (2026-12-18)
      sessionStorage.removeItem("gs-video-current");
      sessionStorage.removeItem("gs-video-recorded");
      setOn(true);
    } finally {
      setBusy(false);
    }
  };
  // 녹화 창은 이 화면 위에 바로 (뒤에 동영상studio 첫 화면을 깔지 않음), 녹화가 끝나 편집이 열리면 그때 전체 화면 (2026-12-18 사장님)
  const studio = on && (
    <div style={ed ? { position: "fixed", inset: 0, zIndex: 50, display: "flex", flexDirection: "column", background: T.bg } : { display: "contents" }}>
      {ed && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", borderBottom: `1px solid ${T.line}`, background: T.card }}>
        <button type="button" style={btn()} onClick={() => { setOn(false); setEd(false); }}>← 녹화 단계로</button>
        <span style={{ fontSize: 13.5, color: T.sub }}>녹화한 영상을 편집해요.</span>
      </div>}
      <RecordStudio onExit={exitRec} onProject={onEdProject} />
    </div>
  );
  return (
    <div style={{ maxWidth: 640 }}>
      <H sub={`${layout.name} 화면구성으로 녹화 창이 열리고, 대본은 프롬프터에, 자료는 번호 그대로 들어가요. [미리 읽어 보기]로 화면·자막이 바뀌는 자리를 먼저 확인해 보세요.`}>녹화</H>
      {!desk && <div style={{ padding: "12px 14px", borderRadius: 12, background: "#fff7ed", border: "1px solid #fed7aa", fontSize: 14, color: "#9a3412", lineHeight: 1.6, marginBottom: 12 }}>화면·카메라 녹화와 프롬프터는 <b>데스크톱 앱</b>에서 돼요. 웹에서는 대본·큐시트·편집을 쓸 수 있어요.</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" style={btn()} onClick={() => go(2)}>← 큐시트</button>
        <button type="button" style={btn(true)} disabled={busy || !desk || on} onClick={() => void start()}>{busy ? "여는 중…" : "● 녹화 창 열기"}</button>
      </div>
      {studio}
    </div>
  );
}

/* ④ 편집 — 누르면 바로 편집 화면 (자동·수동 고르는 칸 없앰, 2026-12-18 사장님). 녹화 뒤 만든 편집 파일이 있으면 그것을 연다 */
/** ✦ AI 자동편집으로 만든 완성 영상 — 바로 재생 (2026-12-21) */
function MadeView({ p, set, go }: P) {
  const hf = (typeof window !== "undefined" ? (window as unknown as { gongsilStudio?: { hf?: { url: (f: string) => Promise<string | null>; show: (f: string) => Promise<void> } } }).gongsilStudio?.hf : undefined);
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => { if (p.mp4 && hf) void hf.url(p.mp4).then(setUrl).catch(() => setUrl(null)); else setUrl(null); }, [p.mp4]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ maxWidth: 980 }}>
      <H sub="✦ AI 자동편집으로 만든 완성 영상이에요. 06 완성영상 폴더에 있어요. 바꾸고 싶으면 큐시트를 고치고 다시 만들어요.">완성 영상</H>
      {url === undefined ? <div style={{ color: T.sub }}>여는 중…</div>
        : url ? <video src={url} controls style={{ width: "100%", borderRadius: 12, background: "#000", aspectRatio: "16 / 9" }} />
        : <div style={{ color: T.danger }}>영상 파일을 찾지 못했어요 — 옮기거나 지웠으면 다시 만들어 주세요.</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button type="button" style={btn()} onClick={() => go(2)}>← 큐시트 (고치고 다시 만들기)</button>
        {p.mp4 && hf && <button type="button" style={btn()} onClick={() => void hf.show(p.mp4!)}>📁 파일 있는 곳</button>}
        <div style={{ flex: 1 }} />
        <button type="button" style={btn()} title="완성 영상을 치우고 직접 편집 화면으로" onClick={() => set((o) => ({ ...o, mp4: undefined }))}>직접 편집하기</button>
      </div>
      <div style={{ fontSize: 12.5, color: T.dim, marginTop: 8 }}>{p.mp4}</div>
    </div>
  );
}

export function StepEdit(props: P) {
  if (props.p.mp4) return <MadeView {...props} />;
  return <StepEditor {...props} />;
}
function StepEditor({ p, set, go }: P) {
  // 편집 중인 파일(.gss)을 이 프로젝트에 기억 — 다음에 ④ 를 누르면 그 파일이 다시 열린다
  // 위 단계 막대는 뺐다 (2026-12-24 사장님 "대본 큐시트 녹화 편집 이거 없애줘", 캡컷처럼 편집기가 화면 전체) — 편집기 [처음]으로 닫으면 ③ 녹화로
  const wasOpen = React.useRef(false);
  const onEd = React.useCallback((open: boolean, dir?: string) => {
    if (open) wasOpen.current = true;
    else if (wasOpen.current) { wasOpen.current = false; go(3); return; }
    // .gss 로 저장된 편집 파일이 있으면 편집까지 한 것 — ④ 에 ✓ (2026-12-18 사장님 "저장했어 편집까지는 간 걸로")
    if (open && dir) set((o) => {
      const saved = /\.gss$/i.test(dir) && !o.done.includes(4);
      return o.video === dir && !saved ? o : { ...o, video: dir, done: saved ? [...o.done, 4] : o.done };
    });
  }, [set, go]);
  // 편집기가 켜지기 전에 — 동영상studio 는 "편집 중인 것(gs-video-current)"을 읽어 연다
  useState(() => {
    try {
      if (p.video) sessionStorage.setItem("gs-video-current", JSON.stringify({ dir: p.video }));
    } catch {}
    return 0;
  });
  return <div style={{ position: "fixed", inset: 0, zIndex: 50, display: "flex", flexDirection: "column", background: T.bg }}>
    {!p.video && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", borderBottom: `1px solid ${T.line}`, background: T.card }}>
      <button type="button" style={btn()} onClick={() => go(3)}>← 녹화</button>
      <div style={{ flex: 1 }}><StepBar step={4} done={p.done} onStep={go} slim /></div>
    </div>}
    {p.video ? <VideoEditor onProject={onEd} /> : (
      // 이 프로젝트의 편집 파일이 아직 없으면 — 동영상studio 첫 화면 대신 안내 (2026-12-18 사장님 "프로젝트 편집창으로")
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ maxWidth: 460, textAlign: "center" }}>
          <div style={{ fontFamily: T.serif, fontSize: 24, marginBottom: 10 }}>아직 편집할 영상이 없어요</div>
          <div style={{ fontSize: 14.5, color: T.sub, lineHeight: 1.7, marginBottom: 18 }}>③ 녹화에서 녹화를 마치고 <b style={{ color: T.text }}>[편집 시작]</b>을 누르면,<br />이 프로젝트의 편집 화면이 여기서 열려요. 다음부터 ④ 편집을 누르면 바로 이어서 편집해요.</div>
          <button type="button" style={btn(true)} onClick={() => go(3)}>③ 녹화하러 가기</button>
        </div>
      </div>
    )}
  </div>;
}

export function StepSns({ p, set, recipe, go, open }: P) {
  const s = p.sns;
  const put = (o: Partial<Sns>) => set((x) => ({ ...x, sns: { ...x.sns, ...o } }));
  const [copied, setCopied] = useState("");
  const copy = (k: string, v?: string) => void navigator.clipboard.writeText(v || "").then(() => { setCopied(k); setTimeout(() => setCopied(""), 1200); });
  const row = (k: keyof Sns, label: string, rows = 1) => (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 5 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</span>
        <div style={{ flex: 1 }} />
        <button type="button" onClick={() => copy(k, s[k])} style={{ ...btn(), padding: "4px 10px", fontSize: 12.5 }}>{copied === k ? "복사됨" : "복사"}</button>
      </div>
      {rows > 1 ? <textarea value={s[k] || ""} rows={rows} onChange={(e) => put({ [k]: e.target.value })} style={{ ...field, lineHeight: 1.6, resize: "vertical" }} />
        : <input value={s[k] || ""} onChange={(e) => put({ [k]: e.target.value })} style={field} />}
    </div>
  );
  return (
    <div style={{ maxWidth: 760 }}>
      <H sub="올릴 곳마다 제목·설명·태그를 만들어요. 썸네일은 포토편집에서.">SNS마케팅</H>
      <div style={{ marginBottom: 14 }}>
        <AiHelper label="AI로 SNS 글 쓰기" prompt={() => snsPrompt(recipe, p)}
          onAnswer={(t) => {
            const j = pickJson<Sns>(t);
            if (!j) return "답에서 글을 찾지 못했어요. JSON 으로 답했는지 확인해 주세요.";
            put({ youtubeTitle: j.youtubeTitle, youtubeDesc: j.youtubeDesc, tags: j.tags, insta: j.insta, short: j.short });
          }} />
      </div>
      {row("youtubeTitle", "유튜브 제목")}
      {row("youtubeDesc", "유튜브 설명", 6)}
      {row("tags", "태그")}
      {row("insta", "인스타그램 글", 5)}
      {row("short", "쇼츠·릴스 글", 3)}
      <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
        <button type="button" style={btn()} onClick={() => go(4)}>← 편집</button>
        <button type="button" style={btn()} onClick={() => open("photo")}>썸네일 만들기 (포토편집)</button>
        <div style={{ flex: 1 }} />
        <button type="button" style={btn(true)} onClick={() => set((o) => ({ ...o, done: Array.from(new Set([...o.done, 5])) }))}>{p.done.includes(5) ? "✓ 다 했어요" : "다 했어요"}</button>
      </div>
    </div>
  );
}

/** [시작] 자동 만들기 진행 — ① 대본 → ② 큐시트 */
function AutoBanner({ n }: { n: 1 | 2 }) {
  const dot = (k: number, t: string) => <span style={{ fontWeight: k === n ? 700 : 400, color: k === n ? T.accent : k < n ? T.text : T.dim }}>{k < n ? "✓" : k === n ? "●" : "○"} {t}</span>;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", marginBottom: 14, borderRadius: 12, background: T.accentSoft, border: `1px solid ${T.line}`, fontSize: 13.5 }}>
      <b>✦ 자동 만들기 {n}/2</b>{dot(1, "대본 쓰기")}<span style={{ color: T.dim }}>→</span>{dot(2, "큐시트 채우기")}
      <span style={{ color: T.sub, marginLeft: "auto" }}>{n === 1 ? "대본이 끝나면 큐시트도 이어서 채워요." : "폴더 자료를 보고 문단마다 화면·자막을 골라요."}</span>
    </div>
  );
}
/** clip 1 오른쪽 AI 단추들 — [자동 자막] · [이미지 프롬프트 TXT] · [영상 프롬프트 TXT]. AI 고르기는 하나로 같이 씀
 *  Claude Code·Codex = 바로 · ChatGPT·Gemini = 지시문 복사 → 새 탭 → 답 붙여넣기 */
/* panel: 누르면 먼저 펼치는 칸 (예: 이미지 스타일) → 그 안의 [run] 단추로 실행 */
/** 답을 받은 뒤 — 진행 줄 남기기 · AI 에게 한 번 더 묻기(2단계, 새 탭이면 다시 붙여넣기) */
type ClipCtx = { log: (line: string) => void; ask: (prompt: string, what: string) => Promise<string> };
type ClipAct = { key: string; label: string; busy: string; panel?: React.ReactNode; run?: string; prompt: () => string | Promise<string>; onAnswer: (t: string, ctx: ClipCtx) => string | void | Promise<string | void> };
function ClipAi({ acts, extra }: { acts: ClipAct[]; extra?: React.ReactNode }) {
  const [busy, setBusy] = useState("");
  const [sec, setSec] = useState(0);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState("");
  const [list, setList] = useState<AiConn[]>([]);
  const [id, setId] = useState("");
  const [open, setOpen] = useState(""); // 새 탭 — 답 붙여넣기 칸 (어느 단추의 답인지)
  const [paste, setPaste] = useState("");
  const [panel, setPanel] = useState(""); // 펼친 칸 (스타일 고르기)
  const [lines, setLines] = useState<string[]>([]); // 일하는 중 — 무엇을 찾고 고르는지 (AiHelper 와 같은 모양)
  const [ask2, setAsk2] = useState<{ what: string; prompt: string; ok: (t: string) => void; no: (e: Error) => void } | null>(null); // 새 탭 2단계 답 기다림
  const [paste2, setPaste2] = useState("");
  useEffect(() => {
    void aiList().then(async (l) => {
      const good = l.filter((a) => a.good.includes("text") && (a.kind === "cli" || a.kind === "newtab"));
      setList(good);
      const first = await firstPick(l);
      setId(good.some((a) => a.id === first) ? first : good[0]?.id || "");
    });
  }, []);
  useEffect(() => {
    if (!busy) return;
    const t0 = Date.now();
    setSec(0);
    const iv = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(iv);
  }, [busy]);
  const ai = list.find((a) => a.id === id);
  const tab = ai?.kind === "newtab";
  const lastWrite = useRef(false);
  const logLine = (l: string, replace?: boolean) => setLines((o) => (replace && o.length ? [...o.slice(0, -1), l] : [...o, l]));
  const onProgress = (ev: AiProgress) => { if (ev.k !== "cmd") logLine(lineOf(ev) || "", ev.k === "write" && lastWrite.current); lastWrite.current = ev.k === "write"; };
  const ctx: ClipCtx = {
    log: (l) => { lastWrite.current = false; logLine(l); },
    ask: async (prompt, what) => {
      if (!ai) throw new Error("AI를 골라 주세요.");
      if (ai.kind === "cli" && canRun(ai)) return runAi(ai, prompt, { onProgress });
      try { await copyText(prompt); } catch { /* 아래 [지시문 다시 복사] */ }
      if (ai.url) window.open(ai.url, "_blank", "noopener");
      setPaste2("");
      return new Promise<string>((ok, no) => setAsk2({ what, prompt, ok, no }));
    },
  };
  const take = async (act: ClipAct, t: string) => {
    setBusy(act.key);
    try {
      const r = await act.onAnswer(t, ctx);
      if (r) { setMsg(r); return false; }
      setMsg("");
      return true;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(""); setAsk2(null);
    }
  };
  const go = async (act: ClipAct) => {
    setMsg(""); setOk("");
    if (!ai) return;
    let text: string;
    try { text = await act.prompt(); } catch (e) { return setMsg(e instanceof Error ? e.message : String(e)); }
    if (tab) {
      try { await copyText(text); } catch { setMsg("지시문을 복사하지 못했어요. 한 번 더 눌러 주세요."); }
      if (ai.url) window.open(ai.url, "_blank", "noopener");
      setOpen(act.key);
      setPaste("");
      return;
    }
    if (!canRun(ai)) return setMsg("Claude Code·Codex는 데스크톱 앱에서 돼요. 새 탭 AI를 골라 주세요.");
    setBusy(act.key);
    setLines([]);
    lastWrite.current = false;
    let ans = "";
    try {
      ans = await runAi(ai, text, { onProgress });
    } catch (e) {
      setBusy("");
      return setMsg(e instanceof Error ? e.message : String(e));
    }
    if (await take(act, ans)) setOk(`✓ ${act.label.replace(/^\S+ /, "")} 끝`);
  };
  const cur = acts.find((a) => a.key === open);
  const sb: React.CSSProperties = { ...btn(), padding: "5px 10px", fontSize: 12.5, whiteSpace: "nowrap" };
  return (
    <>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
        <select value={id} disabled={!!busy} onChange={(e) => { setId(e.target.value); pickAi(e.target.value); setOpen(""); }} style={{ ...field, width: "auto", padding: "4px 8px", fontSize: 12.5 }}>
          {list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        {acts.map((a) => (
          <button key={a.key} type="button" disabled={!!busy} onClick={() => (a.panel ? setPanel(panel === a.key ? "" : a.key) : void go(a))} style={{ ...sb, ...(panel === a.key ? { border: `1px solid ${T.accent}`, color: T.accent } : {}) }}>
            {busy === a.key ? `${a.busy} ${sec}초` : a.label}
          </button>
        ))}
        {extra}
      </span>
      {acts.filter((a) => a.panel && panel === a.key).map((a) => (
        <div key={a.key} style={{ gridColumn: "1 / -1", flexBasis: "100%", marginTop: 4, padding: "12px 14px", borderRadius: 12, background: T.card, border: `1px solid ${T.line}`, boxShadow: "0 6px 20px rgba(0,0,0,.06)", color: T.text }}>
          {a.panel}
          <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "flex-end" }}>
            <button type="button" style={btn()} onClick={() => setPanel("")}>닫기</button>
            <button type="button" style={btn(true)} disabled={!!busy} onClick={() => void go(a).then(() => setPanel(""))}>{busy === a.key ? `${a.busy} ${sec}초` : `✦ ${a.run || "만들기"}`}</button>
          </div>
        </div>
      ))}
      {/* 일하는 중 — 하얀 50% 칸 · 무엇을 하는지 · 지금 줄 끝에 파란 점 · 오른쪽에 공실이 (대본 쓰기와 같은 모양, 2026-12-21) */}
      {busy && (
        <div style={{ gridColumn: "1 / -1", flexBasis: "100%", marginTop: 4, padding: "8px 12px", borderRadius: 10, background: "rgba(255,255,255,.5)", border: `1px solid ${T.line}`, fontSize: 13, lineHeight: 1.8, display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {!lines.length && <div style={{ color: T.sub, display: "flex", alignItems: "center", gap: 8 }}>{ai?.name} 시작하는 중 <Dots size={9} /></div>}
            {lines.slice(-5).map((l, i, a) => (
              <div key={lines.length - a.length + i} style={{ color: i === a.length - 1 ? T.text : T.sub, display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l}</span>{i === a.length - 1 && !ask2 && <Dots size={9} />}
              </div>
            ))}
          </div>
          <WritingBuddy size={96} />
        </div>
      )}
      {ask2 && (
        <div style={{ gridColumn: "1 / -1", flexBasis: "100%", marginTop: 4, padding: "10px 12px", borderRadius: 10, background: T.bg, border: `1px solid ${T.line}` }}>
          <div style={{ fontSize: 13, color: T.sub, marginBottom: 6 }}><b style={{ color: T.text }}>{ask2.what}</b> — 열린 {ai?.name.replace(" (새 탭)", "")} 창에 한 번 더 붙여넣기(Ctrl+V) 하고, 받은 답을 여기에 붙여 넣어 주세요.</div>
          <textarea value={paste2} onChange={(e) => setPaste2(e.target.value)} rows={4} placeholder="AI 답 붙여넣기" style={{ ...field, resize: "vertical", lineHeight: 1.6, fontSize: 13.5 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" style={btn(true)} disabled={!paste2.trim()} onClick={() => { const a = ask2; setAsk2(null); a.ok(paste2); }}>넣기</button>
            <button type="button" style={btn()} onClick={() => void copyText(ask2.prompt).catch(() => setMsg("지시문을 복사하지 못했어요."))}>지시문 다시 복사</button>
            <button type="button" style={btn()} onClick={() => { const a = ask2; setAsk2(null); a.no(new Error("그만두었어요.")); }}>그만두기</button>
          </div>
        </div>
      )}
      {(msg || ok) && <div style={{ gridColumn: "1 / -1", flexBasis: "100%", textAlign: "right", fontSize: 12.5, color: msg ? T.danger : T.sub }}>{msg || ok}</div>}
      {cur && tab && (
        <div style={{ gridColumn: "1 / -1", flexBasis: "100%", marginTop: 4, padding: "10px 12px", borderRadius: 10, background: T.bg, border: `1px solid ${T.line}` }}>
          <div style={{ fontSize: 13, color: T.sub, marginBottom: 6 }}><b style={{ color: T.text }}>{cur.label.replace(/^\S+ /, "")}</b> — 열린 {ai?.name.replace(" (새 탭)", "")} 창에 붙여넣기(Ctrl+V) 하고, 받은 답을 그대로 복사해 여기에 붙여 넣어 주세요.</div>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} placeholder="AI 답 붙여넣기" style={{ ...field, resize: "vertical", lineHeight: 1.6, fontSize: 13.5 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" style={btn(true)} disabled={!paste.trim() || !!busy} onClick={() => void (setLines([]), setOpen(""), take(cur, paste)).then((y) => { if (y) { setOpen(""); setPaste(""); setOk(`✓ ${cur.label.replace(/^\S+ /, "")} 끝`); } })}>넣기</button>
            <button type="button" style={btn()} onClick={() => void Promise.resolve(cur.prompt()).then((t) => copyText(t)).then(() => setMsg(""), () => setMsg("지시문을 복사하지 못했어요."))}>지시문 다시 복사</button>
            <button type="button" style={btn()} onClick={() => { setOpen(""); setPaste(""); }}>닫기</button>
          </div>
        </div>
      )}
    </>
  );
}

/** 장면 사이 — 마우스를 올리면 [＋ 장면 넣기]·[합치기] */
/** 전환 고르기 — 사이 줄 가운데 작은 단추, 누르면 그림 카드 6개 (2026-12-24 사장님 "좀 세련되게") */
function TransIcon({ v, on }: { v: string; on: boolean }) {
  const a = on ? T.accent : "#9aa3b2", b = on ? "#c9d4e6" : "#dfe3ea";
  const box = (x: number, f: string, o = 1) => <rect x={x} y={5} width={22} height={16} rx={2.5} fill={f} opacity={o} />;
  return (
    <svg width={52} height={26} viewBox="0 0 52 26" aria-hidden>
      {v === "바로" && <>{box(3, b)}<line x1={26} y1={3} x2={26} y2={23} stroke={a} strokeWidth={1.6} />{box(27, a)}</>}
      {v === "" && <>{box(8, b)}{box(22, a, 0.55)}</>}
      {v === "밀기" && <>{box(3, b)}{box(27, a)}<path d="M20 13h10m-3-3 3 3-3 3" stroke="#fff" strokeWidth={1.6} fill="none" /></>}
      {v === "위로밀기" && <><rect x={15} y={1} width={22} height={11} rx={2.5} fill={b} /><rect x={15} y={13} width={22} height={12} rx={2.5} fill={a} /><path d="M26 22v-7m-3 3 3-3 3 3" stroke="#fff" strokeWidth={1.6} fill="none" /></>}
      {v === "확대" && <><rect x={15} y={5} width={22} height={16} rx={2.5} fill={b} /><rect x={20} y={9} width={12} height={8} rx={1.5} fill={a} /><path d="M17 7l3 2m15-2-3 2M17 19l3-2m15 2-3-2" stroke={a} strokeWidth={1.2} /></>}
      {v === "닦아내기" && <><rect x={15} y={5} width={22} height={16} rx={2.5} fill={b} /><path d="M15 7.5a2.5 2.5 0 0 1 2.5-2.5H28v16H17.5a2.5 2.5 0 0 1-2.5-2.5z" fill={a} /><line x1={28} y1={3} x2={28} y2={23} stroke={a} strokeWidth={1.6} /></>}
    </svg>
  );
}
// 위 여섯 개(없음·서서히·밀기·위로 밀기·확대·닦아내기)와 같은 것은 빼고 — 편집기 전환 목록 그대로
const TRANS_SAME = ["fade", "slideleft", "slideup", "zoomin", "wiperight"];
const TRANS_MORE = TRANSITIONS.filter((x) => !TRANS_SAME.includes(x.id));
const TRANS_GROUPS = [...new Set(TRANS_MORE.map((x) => x.group))];
function MoreTile({ id, label, adv, on, onPick }: { id: string; label: string; adv: boolean; on: boolean; onPick: () => void }) {
  const [hover, setHover] = useState(false);
  const p = useLoop(hover); // 마우스를 올리면 움직인다 (편집기 전환 목록처럼)
  return (
    <button type="button" title={label} onClick={onPick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ display: "flex", flexDirection: "column", gap: 4, padding: 4, borderRadius: 8, border: `1px solid ${on ? T.accent : T.line}`, background: on ? T.accentSoft : T.card, cursor: "pointer", fontFamily: T.sans, position: "relative" }}>
      <Mini type={id as TransType} p={p} />
      <span style={{ fontSize: 11.5, fontWeight: on ? 700 : 500, color: on ? T.accent : T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", width: "100%", textAlign: "center" }}>{label}</span>
      {adv && <span style={{ position: "absolute", top: 6, right: 6, fontSize: 9.5, fontWeight: 700, color: "#fff", background: "rgba(15,23,42,.65)", borderRadius: 4, padding: "1px 4px" }}>고급</span>}
    </button>
  );
}
function TransPick({ value, label, onPick, onAll }: { value: string; label: string; onPick: (v: string) => void; onAll: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("mousedown", off);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("mousedown", off); window.removeEventListener("keydown", esc); };
  }, [open]);
  const name = TRANS_KO.find(([v]) => v === value)?.[1] || TRANSITIONS.find((x) => x.id === value)?.label || "서서히";
  const pick = (v: string) => { (all ? onAll : onPick)(v); setOpen(false); };
  return (
    <div ref={ref} style={{ position: "absolute", top: -33, left: "50%", transform: "translateX(-50%)", zIndex: open ? 40 : 6 /* 열면 아래 clip 전환 단추보다 위 */ }}>
      <button type="button" onClick={() => setOpen((o) => !o)} title={`${label} 넘어갈 때`}
        style={{ display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 12px 0 10px", borderRadius: 999, border: `1px solid ${open ? T.accent : T.line}`, background: T.card, color: open ? T.accent : T.sub, fontSize: 12.5, fontWeight: 600, fontFamily: T.sans, cursor: "pointer", boxShadow: "0 1px 4px rgba(15,23,42,.06)", whiteSpace: "nowrap" }}>
        <span style={{ fontSize: 11, color: T.dim, fontWeight: 500 }}>전환</span>
        <span>{name}</span>
        <svg width={10} height={10} viewBox="0 0 10 10" aria-hidden><path d="M2 3.5 5 6.5 8 3.5" stroke="currentColor" strokeWidth={1.5} fill="none" /></svg>
      </button>
      {open && (
        <div style={{ position: "absolute", top: 34, left: "50%", transform: "translateX(-50%)", width: 480, maxHeight: 460, overflowY: "auto", padding: 12, borderRadius: 12, background: T.card, border: `1px solid ${T.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" }}>
          <div style={{ fontSize: 12, color: T.dim, marginBottom: 8, fontFamily: T.sans }}>{label} 넘어갈 때</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
            {TRANS_KO.map(([v, nm]) => {
              const on = v === value;
              return (
                <button key={nm} type="button" onClick={() => pick(v)}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "8px 4px 7px", borderRadius: 8, border: `1px solid ${on ? T.accent : T.line}`, background: on ? T.accentSoft : T.card, color: on ? T.accent : T.text, fontSize: 12.5, fontWeight: on ? 700 : 500, fontFamily: T.sans, cursor: "pointer" }}>
                  <TransIcon v={v} on={on} />
                  {nm}
                </button>
              );
            })}
          </div>
          {/* 편집기의 모든 전환 (기본·고급) — 녹화 창에서는 서서히로 보이고, [AI 보이스로 편집]·편집기에서 그 전환으로 (2026-12-24 사장님 "모든 전환효과 고급효과도") */}
          {TRANS_GROUPS.map((g) => (
            <div key={g}>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.sub, margin: "12px 0 6px", fontFamily: T.sans }}>{g}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                {TRANS_MORE.filter((x) => x.group === g).map((x) => <MoreTile key={x.id} id={x.id} label={x.label} adv={x.tier === "adv"} on={x.id === value} onPick={() => pick(x.id)} />)}
              </div>
            </div>
          ))}
          <div style={{ fontSize: 11.5, color: T.dim, marginTop: 10, lineHeight: 1.5, fontFamily: T.sans }}>아래 전환은 녹화 창에서는 서서히로 보이고, [AI 보이스로 편집]과 편집기에서는 고른 전환으로 나와요.</div>
          <label style={{ position: "sticky", bottom: -12, display: "flex", alignItems: "center", gap: 6, margin: "10px -12px -12px", padding: "8px 12px 10px", background: T.card, borderTop: `1px solid ${T.line}`, fontSize: 12.5, color: T.sub, fontFamily: T.sans, cursor: "pointer" }}>
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} style={{ accentColor: T.accent }} />
            모든 clip에 같게
          </label>
        </div>
      )}
    </div>
  );
}
function Gap({ top, mid, onAdd, onMerge }: { top?: boolean; /** 가운데에 전환 칸이 있다 — 단추를 양옆으로 */ mid?: boolean; onAdd: () => void; onMerge?: () => void }) {
  const [on, setOn] = useState(false);
  const b: React.CSSProperties = { border: `1px solid ${T.accent}`, background: T.card, color: T.accent, borderRadius: 999, padding: "3px 12px", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: T.sans, boxShadow: "0 2px 8px rgba(0,0,0,.08)" };
  return (
    <div onMouseEnter={() => setOn(true)} onMouseLeave={() => setOn(false)}
      style={{ position: "absolute", left: 0, right: 0, ...(top ? { top: -32 } : { bottom: -13 }), height: 26, zIndex: 4, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
      {on && <>
        <div style={{ position: "absolute", left: 14, right: 14, top: 12, borderTop: `2px solid ${T.accent}` }} />
        <button type="button" style={{ ...b, position: "relative" }} onClick={() => { setOn(false); onAdd(); }}>＋ clip 넣기</button>
        {mid && <span style={{ width: 160 }} />}
        {onMerge && <button type="button" style={{ ...b, position: "relative" }} onClick={() => { setOn(false); onMerge(); }}>⇅ 합치기</button>}
      </>}
    </div>
  );
}

/** 큐시트 화면의 번호 칸 — ① 자료 넣기 · ② 큐시트 만들기 · ③ 큐시트 */
function Sec({ n, title, sub, children }: { n: number; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
        <span style={{ width: 22, height: 22, borderRadius: 11, background: T.accent, color: "#fff", fontSize: 12.5, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
        <span style={{ fontSize: 16, fontWeight: 600 }}>{title}</span>
        {sub && <span style={{ fontSize: 13, color: T.sub }}>{sub}</span>}
      </div>
      {children}
    </div>
  );
}
const tile = (accent = false): React.CSSProperties => ({ width: 104, height: 78, border: `1px dashed ${accent ? T.accent : T.dim}`, borderRadius: 10, background: accent ? T.accentSoft : T.card, color: accent ? T.accent : T.sub, fontSize: 13, cursor: "pointer", fontFamily: T.sans, lineHeight: 1.4 });
function Thumb({ url, kind }: { url?: string; kind: "image" | "video" }) {
  const st: React.CSSProperties = { width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block", background: "#1f2937" };
  if (!url) return <div style={{ ...st, color: "#9ca3af", fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center" }}>{kind === "image" ? "🖼 이미지" : "▶ 영상"}</div>;
  const tag = (
    <span style={{ position: "absolute", left: 5, bottom: 5, padding: "1px 6px", borderRadius: 4, background: kind === "video" ? "rgba(185,28,28,.85)" : "rgba(0,0,0,.6)", color: "#fff", fontSize: 11, fontWeight: 600, lineHeight: 1.5 }}>
      {kind === "video" ? "▶ 영상" : "🖼 이미지"}
    </span>
  );
  return <ThumbBig url={url} kind={kind} st={st} tag={tag} />;
}
/** 마우스를 올리면 크게 (영상은 소리 없이 재생) — 화면 위에 떠서 카드 칸에 잘리지 않게 */
function ThumbBig({ url, kind, st, tag }: { url: string; kind: "image" | "video"; st: React.CSSProperties; tag: React.ReactNode }) {
  const [big, setBig] = useState<{ x: number; y: number } | null>(null);
  const W = 480, H = 270;
  const show = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const x = Math.min(r.left, window.innerWidth - W - 12);
    const y = r.bottom + 8 + H < window.innerHeight ? r.bottom + 8 : Math.max(8, r.top - H - 8);
    setBig({ x: Math.max(8, x), y });
  };
  return (
    <div style={{ position: "relative" }} onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={() => setBig(null)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {kind === "image" ? <img src={url} alt="" style={st} /> : <video src={url} muted style={st} />}
      {tag}
      {big && (
        <div style={{ position: "fixed", left: big.x, top: big.y, width: W, height: H, zIndex: 50, borderRadius: 10, overflow: "hidden", background: "#000", boxShadow: "0 12px 36px rgba(0,0,0,.35)", pointerEvents: "none" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {kind === "image" ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
            : <video src={url} autoPlay muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />}
        </div>
      )}
    </div>
  );
}
export function LayoutThumb({ id }: { id: string }) {
  const mat = "#7c9cc9", cam = "#d9b26b", red = "#b5523f";
  return (
    <svg viewBox="0 0 160 90" style={{ width: "100%", display: "block", borderRadius: 8, background: "#2b2f36" }}>
      {id === "news" && <>
        <rect x="10" y="17" width="96" height="54" fill={mat} /><rect x="111" y="17" width="40" height="54" fill={cam} />
        <rect x="4" y="4" width="10" height="8" fill="#fff" /><rect x="18" y="5" width="50" height="6" fill={red} />
        <rect x="8" y="74" width="144" height="12" fill={red} />
      </>}
      {id === "pip" && <><rect x="0" y="0" width="160" height="90" fill={mat} /><circle cx="136" cy="68" r="15" fill={cam} /></>}
      {id === "lr" && <><rect x="0" y="0" width="80" height="90" fill={mat} /><rect x="80" y="0" width="80" height="90" fill={cam} /></>}
      {id === "cam" && <rect x="0" y="0" width="160" height="90" fill={cam} />}
    </svg>
  );
}
