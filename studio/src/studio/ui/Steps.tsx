"use client";
/** 프로젝트 다섯 단계 화면 — ①대본 ②큐시트 ③녹화 ④편집 ⑤SNS (계획서 2-1·2-5) */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { cuePrompt, desktop, folderCount, pickJson, editPrompt, readScriptAnswer, scriptPrompt, snsPrompt, type FolderItem, headPrompt, aiList, firstPick, canRun, runAi, pickAi, type AiConn, copyText, clipPromptsPrompt } from "../ai";
import { IMAGE_STYLES, imagePrompt, type ImageStyle } from "@/lib/studio-video/imageStyles";
import { pcStore, LAYOUTS, SRC_KO, compileCue, getFile, mimeOf, paras, putFile, delFile, sceneId, scenesOf, scriptOf, secOf, two, type Project, type Scene, type SceneSrc, type Sns } from "../projects";
import type { Recipe } from "../recipe";
import AiHelper from "./AiHelper";
import StepBar from "./StepBar";
import AutoEdit from "./AutoEdit";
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
export function charsFor(len: string) {
  const m = /(\d+(?:\.\d+)?)\s*분/.exec(len), s = /(\d+)\s*초/.exec(len);
  const sec = (m ? parseFloat(m[1]) * 60 : 0) + (s ? parseInt(s[1]) : 0);
  return sec ? Math.round((sec / 60) * 300 / 10) * 10 : 0;
}

/* ① 대본 */
export function StepScript({ p, set, recipe, go }: P) {
  const ps = paras(p.script);
  const chars = p.script.replace(/\s/g, "").length;
  const [busy, setBusy] = useState(false);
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
      <Next label="큐시트" onClick={() => go(2)} />
    </div>
  );
}

/* ② 큐시트 — 화면구성(템플릿)을 큐시트 안에 (계획서 2-1) */
export function StepCue({ p, set, recipe, go, open }: P) {
  const [autoEd, setAutoEd] = useState(false); // ✦ AI 자동편집 창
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
  const [edit, setEdit] = useState<{ i: number; k: "say" | "see" | "head" | "img" | "motion" } | null>(null); // 고치는 칸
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
  const styleId = p.aiStyle || "auto";
  const styleNow = (): ImageStyle => IMAGE_STYLES.find((x) => x.id === (styleId === "auto" ? p.aiStyleBy : styleId)) || IMAGE_STYLES.find((x) => x.id === "realistic")!;
  const promptAct = {
    key: "pics", label: "✦ 이미지·영상 프롬프트 만들기", busy: "프롬프트 만드는 중…", run: "프롬프트 만들기",
    prompt: () => clipPromptsPrompt(recipe, p, scenes.map((x) => x.say), styleId === "auto" ? null : styleNow()),
    onAnswer: (t: string) => {
      const j = pickJson<{ style?: string; clips?: { image?: string; prompt?: string; motion?: string; video?: string }[] }>(t);
      const c = (j?.clips || []).map((x) => ({ img: String(x?.image || x?.prompt || "").trim(), motion: String(x?.motion || x?.video || "").trim() }));
      if (!c.length) return "답에서 프롬프트를 찾지 못했어요. 다시 눌러 주세요.";
      if (c.length !== scenes.length) return `clip은 ${scenes.length}개인데 프롬프트가 ${c.length}개 왔어요. 다시 눌러 주세요.`;
      const by = styleId === "auto" && IMAGE_STYLES.some((x) => x.id === j?.style) ? j!.style : undefined;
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
  const stylePanel = (
  <div>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>이미지 스타일 <span style={{ fontSize: 12.5, color: T.sub, fontWeight: 400 }}>· 고른 뒤 아래 [프롬프트 만들기]{styleId === "auto" && p.aiStyleBy ? ` · AI가 고른 스타일: ${styleNow().label}` : ""}</span></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gap: 6 }}>
            {[{ id: "auto", label: "자동 (AI가 맞춤)", thumb: "", bg: "linear-gradient(135deg,#1e293b,#334155)", desc: "AI가 대본을 읽고 하나를 골라 모든 clip에" }, ...IMAGE_STYLES].slice(0, moreStyles ? 99 : 9).map((x) => {
              const on = styleId === x.id;
              return (
                <button key={x.id} type="button" title={x.desc} onClick={() => set((o) => ({ ...o, aiStyle: x.id }))}
                  style={{ position: "relative", height: 50, borderRadius: 8, border: 0, outline: on ? `3px solid ${T.accent}` : "none", outlineOffset: -3, background: x.thumb ? `center / cover no-repeat url("${x.thumb}"), ${x.bg}` : x.bg, cursor: "pointer", overflow: "hidden", padding: 0 }}>
                  <span style={{ position: "absolute", inset: 0, background: on ? "rgba(0,0,0,.2)" : "rgba(0,0,0,.45)" }} />
                  <span style={{ position: "relative", color: "#fff", fontSize: 12.5, fontWeight: 700, fontFamily: T.sans, textShadow: "0 1px 3px rgba(0,0,0,.6)" }}>{on ? "✓ " : ""}{x.id === "auto" ? "AUTO" : x.label}</span>
                </button>
              );
            })}
            <button type="button" onClick={() => setMoreStyles((v) => !v)} style={{ height: 50, borderRadius: 8, border: `1px dashed ${T.line}`, background: T.card, color: T.sub, fontSize: 12.5, cursor: "pointer", fontFamily: T.sans }}>{moreStyles ? "접기 ▴" : `더 보기 (${IMAGE_STYLES.length + 1 - 9}) ▾`}</button>
          </div>
        </div>
  );
  /** [프롬프트 받기] — 이미지·영상 프롬프트 TXT 두 개를 한 번에 (데스크톱: 프로젝트 폴더 · 웹: 내려받기) */
  const [dlMsg, setDlMsg] = useState("");
  const downloadPrompts = async () => {
    const sty = styleNow();
    const keep = scenes.length > 1 ? "Keep the same people and place consistent across clips." : "";
    const imgL: string[] = [], vidL: string[] = [];
    scenes.forEach((x, k) => {
      const head = `[clip ${k + 1}]`;
      if (x.img) imgL.push(`${head}\r\nNarrative: ${x.say.trim()}\r\nStyle: ${sty.label} — NO TEXT, NO WORDS, NO SPEECH BUBBLES\r\nFile name: clip ${k + 1}\r\nVisual Prompt: clip ${k + 1}. ${imagePrompt(x.img, sty)}\r\n-----------------------------------`);
      if (x.img || x.motion) vidL.push(`${head}\r\nFile name: clip ${k + 1}\r\nVideo Prompt: clip ${k + 1}. ${[x.img ? imagePrompt(x.img, sty) : "", `Camera & motion: ${x.motion || "Choose the most fitting natural, cinematic camera and subject motion for this scene. Keep it smooth and subtle."}`, keep, "No text, no subtitles, no logos."].filter(Boolean).join(" ")}\r\nFirst frame (optional): clip ${k + 1} image\r\n-----------------------------------`);
    });
    if (!imgL.length && !vidL.length) return setDlMsg("먼저 [이미지·영상 프롬프트 만들기]를 눌러 주세요.");
    const title = p.title || "제목 없는 영상";
    const files: [string, string][] = [
      ["이미지 프롬프트.txt", [`# ${title} · 이미지 프롬프트 · 이미지 스타일: ${sty.label} · ${imgL.length}개 clip`, `[이 글을 받은 AI에게 — Google Flow·ChatGPT·Gemini·Midjourney 등 누구든] 아래 [clip 1]부터 차례로, clip마다 이미지를 1장씩 만들어 주세요. 16:9 가로, 그림 안에 글자 없이.`,
        "[이 글을 받은 AI에게] 각 이미지의 이름(제목)과 파일 이름은 반드시 그 clip 번호 그대로: clip 1, clip 2, clip 3 … 다른 이름은 붙이지 마세요. 파일 이름을 정할 수 없으면 이미지마다 위에 \"clip N\"이라고 적어 주세요.",
        "[To whichever AI receives this — Google Flow, ChatGPT, Gemini, Midjourney, etc.] For EACH [clip N] below, in order, generate ONE 16:9 image with no text in it. Title AND name the file of every image exactly \"clip N\" (clip 1, clip 2, clip 3 …) — no other name. If you cannot set file names, label each image \"clip N\" right above it.", "", imgL.join("\r\n\r\n")].join("\r\n")],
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
          { key: "head", label: "✦ 자동 자막", busy: "자막 만드는 중…", prompt: () => headPrompt(recipe, p, scenes.map((x) => x.say)),
            onAnswer: (t) => {
              const j = pickJson<{ heads?: unknown[] }>(t);
              const h = (j?.heads || []).map((v) => String(v ?? "").replace(/^["'“”]+|["'“”.]+$/g, "").trim());
              if (!h.length) return "답에서 자막을 찾지 못했어요. 다시 눌러 주세요.";
              if (h.length !== scenes.length) return `clip은 ${scenes.length}개인데 자막이 ${h.length}개 왔어요. 다시 눌러 주세요.`;
              setScenes((sc) => (sc.length === h.length ? sc.map((x, k) => ({ ...x, head: h[k] || undefined })) : sc));
            } },
          { ...promptAct, panel: stylePanel },
        ]} extra={<>
          <button type="button" disabled={!hasPrompts} title={hasPrompts ? "이미지·영상 프롬프트 TXT 두 개를 한 번에" : "먼저 프롬프트를 만들어 주세요"} onClick={() => void downloadPrompts()} style={{ ...btn(), padding: "5px 10px", fontSize: 12.5, whiteSpace: "nowrap" }}>⬇ 프롬프트 받기</button>
          <button type="button" disabled={!!bulkBusy} title="만든 이미지·영상 여러 개를 한 번에 — 파일 이름의 clip 번호대로 넣어요" onClick={() => bulkPick.current?.click()} style={{ ...btn(), padding: "5px 10px", fontSize: 12.5, whiteSpace: "nowrap" }}>{bulkBusy || "⬆ 한 번에 올리기"}</button>
          <input ref={bulkPick} type="file" multiple accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => { const fl = [...(e.target.files || [])]; e.target.value = ""; void bulkUpload(fl); }} />
        </>} />
        {dlMsg && <div style={{ flexBasis: "100%", textAlign: "right", fontSize: 12.5, color: T.sub }}>{dlMsg}</div>}
      </div>
      <div style={{ border: `1px solid ${T.line}`, borderRadius: 14, background: T.card }}>
        {scenes.map((x, i) => {
          const f = typeof x.media === "number" && x.media > 0 ? fileOf(x.media) : undefined;
          const ed = edit && edit.i === i ? edit.k : null;
          const box = (k: "say" | "see" | "head" | "img" | "motion", text: string, empty: string) => ed === k ? (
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
            <div key={x.id} style={{ display: "grid", gridTemplateColumns: "150px 1fr 36px", gap: 12, padding: "12px 14px", borderTop: i ? `1px solid ${T.line}` : 0, alignItems: "start", position: "relative" }}>
              {i > 0 && <Gap top onAdd={() => addScene(i)} onMerge={() => mergeUp(i)} />}
              {i === scenes.length - 1 && <Gap onAdd={() => addScene(i + 1)} />}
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
                <button type="button" title="이 clip의 이미지·영상 빼기" onClick={() => patch(i, { media: undefined, src: undefined })}
                  style={{ position: "absolute", top: 4, right: 4, width: 20, height: 20, padding: 0, border: 0, borderRadius: 10, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 13, lineHeight: "20px", cursor: "pointer", zIndex: 2 }}>×</button>
              )}
              {/* 움직임 — 녹화 때 이 사진을 천천히 (켄 번스). 자동이면 clip 마다 번갈아 (2026-12-18 사장님) */}
              {f?.kind === "image" && (
                <select value={x.move || ""} onChange={(e) => patch(i, { move: e.target.value || undefined })} title="녹화할 때 이 사진을 천천히 움직여요"
                  style={{ marginTop: 4, width: 150, height: 26, padding: "0 6px", borderRadius: 6, border: `1px solid ${T.line}`, background: T.card, color: T.sub, fontSize: 12, fontFamily: T.sans, cursor: "pointer" }}>
                  {MOVES.map(([, name]) => <option key={name} value={name === "자동" ? "" : name}>움직임 · {name}</option>)}
                </select>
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
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 8, alignItems: "start", marginTop: 2, paddingTop: 6, borderTop: `1px dashed ${T.line}` }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: T.sub, background: T.hover, borderRadius: 4, padding: "1px 6px", marginTop: 2, whiteSpace: "nowrap" }}>자막</span>
                  {box("head", x.head || "", "눌러서 자막 쓰기")}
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
      <Next label="녹화하고 편집" back={() => go(1)} onClick={() => go(3)}
        extra={<button type="button" title="녹화 없이 큐시트로 바로 편집 파일을 만들어요" onClick={() => setAutoEd(true)} style={btn()}>✦ AI 자동편집</button>} />
      {/* ✦ AI 자동편집 — 다 되면 편집 파일을 이 프로젝트에 기억하고 ④ 편집으로 (녹화는 건너뜀, 2026-12-19) */}
      {autoEd && <AutoEdit p={p} recipe={recipe} onClose={() => setAutoEd(false)} onDone={(gss) => {
        set((o) => ({ ...o, video: gss }));
        try { sessionStorage.setItem("gs-video-current", JSON.stringify({ dir: gss })); } catch {}
        setAutoEd(false);
        go(4);
      }} />}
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
      const { loadPrompter, savePrompter } = await import("@/components/admin/studio-video/Flows");
      savePrompter({ ...loadPrompter(), on: true, text: compileCue(p) });
      const files: { slot: number; file: File }[] = [];
      for (const f of p.files) {
        const b = await getFile(p.id, f.slot).catch(() => null);
        if (b) files.push({ slot: f.slot, file: b instanceof File ? b : new File([b], f.name, { type: b.type }) });
      }
      (globalThis as { __gsvLive?: unknown }).__gsvLive = { at: Date.now(), tpl: layout.id, files };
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
        <span style={{ fontSize: 13.5, color: T.sub }}>녹화한 영상을 편집해요. 다 하면 [⑤ SNS]로.</span>
        <div style={{ flex: 1 }} />
        <button type="button" style={btn(true)} onClick={() => { setOn(false); setEd(false); go(5); }}>⑤ SNS로 →</button>
      </div>}
      <RecordStudio onExit={exitRec} onProject={onEdProject} />
    </div>
  );
  return (
    <div style={{ maxWidth: 640 }}>
      <H sub={`${layout.name} 화면구성으로 녹화 창이 열리고, 대본은 프롬프터에, 자료는 번호 그대로 들어가요. [미리 읽어 보기]로 화면·자막이 바뀌는 자리를 먼저 확인해 보세요.`}>녹화</H>
      {!desk && <div style={{ padding: "12px 14px", borderRadius: 12, background: "#fff7ed", border: "1px solid #fed7aa", fontSize: 14, color: "#9a3412", lineHeight: 1.6, marginBottom: 12 }}>화면·카메라 녹화와 프롬프터는 <b>데스크톱 앱</b>에서 돼요. 웹에서는 대본·큐시트·편집·SNS 를 쓸 수 있어요.</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" style={btn()} onClick={() => go(2)}>← 큐시트</button>
        <button type="button" style={btn(true)} disabled={busy || !desk || on} onClick={() => void start()}>{busy ? "여는 중…" : "● 녹화 창 열기"}</button>
      </div>
      {studio}
    </div>
  );
}

/* ④ 편집 — 누르면 바로 편집 화면 (자동·수동 고르는 칸 없앰, 2026-12-18 사장님). 녹화 뒤 만든 편집 파일이 있으면 그것을 연다 */
export function StepEdit({ p, set, go }: P) {
  // 편집 중인 파일(.gss)을 이 프로젝트에 기억 — 다음에 ④ 를 누르면 그 파일이 다시 열린다
  const onEd = React.useCallback((open: boolean, dir?: string) => {
    // .gss 로 저장된 편집 파일이 있으면 편집까지 한 것 — ④ 에 ✓ (2026-12-18 사장님 "저장했어 편집까지는 간 걸로")
    if (open && dir) set((o) => {
      const saved = /\.gss$/i.test(dir) && !o.done.includes(4);
      return o.video === dir && !saved ? o : { ...o, video: dir, done: saved ? [...o.done, 4] : o.done };
    });
  }, [set]);
  // 편집기가 켜지기 전에 — 동영상studio 는 "편집 중인 것(gs-video-current)"을 읽어 연다
  useState(() => {
    try {
      if (p.video) sessionStorage.setItem("gs-video-current", JSON.stringify({ dir: p.video }));
    } catch {}
    return 0;
  });
  return <div style={{ position: "fixed", inset: 0, zIndex: 50, display: "flex", flexDirection: "column", background: T.bg }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", borderBottom: `1px solid ${T.line}`, background: T.card }}>
      <button type="button" style={btn()} onClick={() => go(3)}>← 녹화</button>
      <span style={{ fontSize: 13.5, color: T.sub, width: 200, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.title}</span>
      {/* 편집 중에도 단계 막대가 보이게 — 지금 ④ 편집 (2026-12-18 사장님 "편집 중이니까 4번까지 가야지") */}
      <div style={{ flex: 1 }}><StepBar step={4} done={p.done} onStep={go} slim /></div>
      <button type="button" style={btn(true)} onClick={() => go(5)}>⑤ SNS로 →</button>
    </div>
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
      <H sub="올릴 곳마다 제목·설명·태그를 만들어요. 썸네일은 포토studio에서.">SNS마케팅</H>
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
        <button type="button" style={btn()} onClick={() => open("photo")}>썸네일 만들기 (포토studio)</button>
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
type ClipAct = { key: string; label: string; busy: string; panel?: React.ReactNode; run?: string; prompt: () => string | Promise<string>; onAnswer: (t: string) => string | void | Promise<string | void> };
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
  const take = async (act: ClipAct, t: string) => {
    const r = await act.onAnswer(t);
    if (r) { setMsg(r); return false; }
    setMsg("");
    return true;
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
    try {
      if (await take(act, await runAi(ai, text))) setOk(`✓ ${act.label.replace(/^\S+ /, "")} 끝`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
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
      {(msg || ok) && <div style={{ gridColumn: "1 / -1", flexBasis: "100%", textAlign: "right", fontSize: 12.5, color: msg ? T.danger : T.sub }}>{msg || ok}</div>}
      {cur && tab && (
        <div style={{ gridColumn: "1 / -1", flexBasis: "100%", marginTop: 4, padding: "10px 12px", borderRadius: 10, background: T.bg, border: `1px solid ${T.line}` }}>
          <div style={{ fontSize: 13, color: T.sub, marginBottom: 6 }}><b style={{ color: T.text }}>{cur.label.replace(/^\S+ /, "")}</b> — 열린 {ai?.name.replace(" (새 탭)", "")} 창에 붙여넣기(Ctrl+V) 하고, 받은 답을 그대로 복사해 여기에 붙여 넣어 주세요.</div>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} placeholder="AI 답 붙여넣기" style={{ ...field, resize: "vertical", lineHeight: 1.6, fontSize: 13.5 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" style={btn(true)} disabled={!paste.trim()} onClick={() => void take(cur, paste).then((y) => { if (y) { setOpen(""); setPaste(""); setOk(`✓ ${cur.label.replace(/^\S+ /, "")} 끝`); } })}>넣기</button>
            <button type="button" style={btn()} onClick={() => void Promise.resolve(cur.prompt()).then((t) => copyText(t)).then(() => setMsg(""), () => setMsg("지시문을 복사하지 못했어요."))}>지시문 다시 복사</button>
            <button type="button" style={btn()} onClick={() => { setOpen(""); setPaste(""); }}>닫기</button>
          </div>
        </div>
      )}
    </>
  );
}

/** 장면 사이 — 마우스를 올리면 [＋ 장면 넣기]·[합치기] */
function Gap({ top, onAdd, onMerge }: { top?: boolean; onAdd: () => void; onMerge?: () => void }) {
  const [on, setOn] = useState(false);
  const b: React.CSSProperties = { border: `1px solid ${T.accent}`, background: T.card, color: T.accent, borderRadius: 999, padding: "3px 12px", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: T.sans, boxShadow: "0 2px 8px rgba(0,0,0,.08)" };
  return (
    <div onMouseEnter={() => setOn(true)} onMouseLeave={() => setOn(false)}
      style={{ position: "absolute", left: 0, right: 0, ...(top ? { top: -13 } : { bottom: -13 }), height: 26, zIndex: 4, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
      {on && <>
        <div style={{ position: "absolute", left: 14, right: 14, top: 12, borderTop: `2px solid ${T.accent}` }} />
        <button type="button" style={{ ...b, position: "relative" }} onClick={() => { setOn(false); onAdd(); }}>＋ clip 넣기</button>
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
