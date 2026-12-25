"use client";

// [동영상제작] — 브루식 영상 편집기 (원본은 회원 PC, 편집·미리보기·굽기도 PC)
// 계획서: docs/2026-10-15_studio_video_editor_plan.md
import { STUDIO } from "@/studio/edition"; // 새 studio 판 스위치 (2026-12-23 웹·studio 소스 맞춤)
import { useInnerHistory } from "@/utils/useInnerHistory";
import React, { useEffect, useState } from "react";
import type { LibItem, Method, Project, Recover } from "./types";
import { appVideoBridge, errText, isRecover, setWebVideo, videoBridge } from "./types";
import WebAutoFlow from "./WebAutoFlow";
import Editor from "./Editor";
import TextWizard from "./TextWizard";
import { AudioFlow, Home, LongformFlow, NewDialog, RecordFlow, VideoFlow, loadPrompter, savePrompter } from "./Flows";
import { askApp, ratioLocked } from "../appOnly";
// [대본 쓰고 편집] 대본 화면 — 옛 왼쪽 [대본 작성] 메뉴 화면 그대로 (2026-12-23)
const ScriptSection = React.lazy(() => import("../writing/ScriptSection"));
import { Btn, C, FONT, Icon, Modal, ModalPage, useStudioTheme } from "./ui";
import VideoMenu, { type VideoView } from "./VideoMenu";
import { MyVoicePane } from "./MyVoice";
import { AiVoiceStudio } from "./AiVoiceStudio";

/** 동영상제작을 쓸 수 있는 가장 낮은 스튜디오 앱 버전 (.gss 저장 방식 — 0.1.4) */
const MIN_APP = "0.1.4";

/** 새 studio — [대본 쓰고 편집]도 웹처럼 영상 만들기 창(② 테마: 기본 5 · 내 테마 3)으로 (2026-12-23 사장님 "테마 이것을 새로운 공실뉴스스튜디오에 적용") */
const AUTO_TEXT = STUDIO;

/** 뒤로가기로 닫은 프로젝트 — 앞으로가기로 다시 연다 */
let lastProject: Project | null = null;

/** bare — 새 스튜디오 녹화 단계에서: 첫 화면·메뉴 없이 녹화 창만 그 화면 위에 띄운다 (편집으로 넘어가면 편집 화면). onExit = 녹화 창을 닫았을 때, onProject = 편집 화면이 열렸는지 (2026-12-18) */
/** edit — 새 studio 왼쪽 메뉴 [컷편집](timeline) · [텍스트편집](text)으로 들어온 것. 없으면(웹·녹화 창) 예전대로 (2026-12-25 사장님) */
export default function VideoStudio({ bare, onExit, onProject, edit }: { bare?: boolean; onExit?: () => void; onProject?: (open: boolean, dir?: string, vacancyId?: string, edit?: "text" | "timeline") => void; edit?: "text" | "timeline" } = {}) {
  useStudioTheme(); // 밝은/어두운 화면 (2026-10-23)
  // 웹 체험판 (2026-11-05 사장님: 브루 웹처럼) — 앱이 아니면 이 화면이 열려 있는 동안 웹 통로(webBridge)를 쓴다
  const web = typeof window !== "undefined" && !appVideoBridge();
  if (web) setWebVideo(true);
  useEffect(() => { if (web) setWebVideo(true); return () => { if (web) setWebVideo(false); }; }, [web]); // 개발 엄격 모드(붙였다 떼기)에도 다시 켠다
  const b = videoBridge();
  const [project, setProject] = useState<Project | null>(null);
  // 뒤로가기 = 편집 화면 → 처음 화면, 앞으로가기 = 그 프로젝트 다시 열기 (저장 안 한 내용은 먼저 묻는다, 2026-11-03 사장님)
  if (project) lastProject = project;
  useInnerHistory("video-edit", Boolean(project), () => setProject(null), () => { if (lastProject) setProject(lastProject); },
    () => (window as unknown as { __gsvGuard?: (next: () => void) => void }).__gsvGuard);
  const [flow, setFlow] = useState<"" | "new" | "auto" | Method>("");
  // [대본 쓰고 편집] = 왼쪽 큰 메뉴 [대본 작성] 하나로 (2026-12-17 사장님: "1개로 통일") — 중개사 관리 화면에서만. 다 쓰면 [동영상studio에서 이어서] → 초안 꾸미기
  // 2026-12-23 사장님: 왼쪽 [대본 작성] 칸을 따로 두지 말고 동영상studio [대본 쓰고 편집] 자리에 → 이 화면 안에서 대본 화면(view "script")
  // 웹만 — 앱은 예전처럼 대본 쓰고 편집(초안 꾸미기까지 한 화면)
  const [scriptResume, setScriptResume] = useState<Project | null>(null); // 쓰던 대본 초안을 대본 화면으로
  const toScript = () => {
    // 2026-12-23 사장님: 앱에서도 동영상studio 안에서 대본 쓰기 ("여기서")
    setFlow(""); setScriptResume(null); setView("script");
    return true;
  };
  const goNew = () => setFlow("new"); // 웹·앱 같은 [새로 만들기] 창 (2026-12-17) — 웹 대본 쓰고 편집은 공실로 자동 만들기로
  const [recorded, setRecorded] = useState<LibItem | null>(null);
  const [recScript, setRecScript] = useState(""); // 녹화할 때 프롬프터로 읽은 대본 → 자막
  const [err, setErr] = useState("");
  const [view, setView] = useState<VideoView>(() => (typeof window !== "undefined" && !STUDIO && !appVideoBridge() && new URLSearchParams(window.location.search).get("v") === "script" ? "script" : "home"));
  const [menuPeek, setMenuPeek] = useState(false); // 대본 쓰고 편집 페이지에서 둘째 메뉴 펴기 (기본은 숨김, 2026-10-23 사장님) // 왼쪽 메뉴 칸 (편집 화면 밖에서만)
  // .gss 를 열었는데 저장 안 한 고친 내용이 남아 있으면 — [이어서 열기 / 마지막 저장 상태로 열기]
  const [recover, setRecover] = useState<Recover | null>(null);
  const [resume, setResume] = useState<Project | null>(null); // 작성 중 초안(.gss) — 대본 쓰고 편집 그 단계로
  // 뉴스·SNS발행 › 유튜브 대본의 [이 대본으로 동영상 만들기] — 공실·대본을 받아 대본 작성으로 (2026-10-23 사장님)
  const [link, setLink] = useState(""); // [링크로 만들기] 주소 (앱, 2026-11-11)
  const [seed, setSeed] = useState<{ vacancyId: string; script: string; title?: string } | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem("gs-video-seed") || "null");
      sessionStorage.removeItem("gs-video-seed");
      if (v && v.vacancyId && Date.now() - (v.at || 0) < 10 * 60 * 1000) { setSeed(v); setResume(null); setFlow(web || AUTO_TEXT ? "auto" : "text"); } // 웹 — 대본을 들고 공실로 영상 만들기 창으로 (2026-11-05)
      // 홈 [강의영상녹화] — 바로 강의/영상녹화 (2026-10-29 사장님)
      if (sessionStorage.getItem("gs-video-flow") === "record") setFlow("record");
      // 홈에서 [강의영상녹화]로 바로 녹화한 영상 — 받아서 편집으로 이어 간다 (2026-10-30 사장님: 홈 위에서 바로 녹화)
      const rec = JSON.parse(sessionStorage.getItem("gs-video-recorded") || "null");
      sessionStorage.removeItem("gs-video-recorded");
      if (rec?.item && Date.now() - (rec.at || 0) < 30 * 60 * 1000) { setRecScript(rec.script || ""); setRecorded(rec.item); setFlow("record"); }
      // [대본 작성] 메뉴의 [동영상studio에서 이어서] — 그 대본 초안(.gss)을 연다 (2026-11-03 사장님)
      const op = JSON.parse(sessionStorage.getItem("gs-video-open") || "null");
      sessionStorage.removeItem("gs-video-open");
      if (op?.file && Date.now() - (op.at || 0) < 10 * 60 * 1000 && b) b.project.open(op.file).then(take).catch((e) => setErr(errText(e)));
      // 홈 [+ 동영상 만들기] — 새로 만들기 창 (2026-10-30 사장님)
      if (sessionStorage.getItem("gs-video-flow") === "new") setFlow("new");
      sessionStorage.removeItem("gs-video-flow");
    } catch {}
  }, []);
  useEffect(() => { onProject?.(Boolean(project), project?.file || project?.dir, project?.vacancyId, project?.editMode); }, [project, onProject]); // .gss 파일 주소 (없으면 작업 폴더)
  const started = React.useRef(false); // bare — 녹화 창이 한 번 열린 뒤 닫히면(취소) 녹화 단계로
  const finishing = React.useRef(false); // [편집 시작]을 눌러 편집 화면을 여는 중 (flow 는 비었지만 project 는 아직)
  useEffect(() => {
    if (!bare) return;
    if (project) finishing.current = false;
    if (flow) started.current = true;
    else if (started.current && !project && !finishing.current) onExit?.();
  }, [bare, flow, project, onExit]);
  // 지금 편집 중인 프로젝트를 기억 — 새로고침해도 그 화면으로
  const firstRun = React.useRef(true);
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; if (!project?.dir) return; } // 처음 켜질 때는 지우지 않는다 — 아래에서 다시 연다
    try {
      if (project?.dir) sessionStorage.setItem("gs-video-current", JSON.stringify({ dir: project.dir }));
      else sessionStorage.removeItem("gs-video-current");
    } catch {}
  }, [project?.dir]);
  // 웹은 쇼츠·릴스(9:16)만 — 가로·정사각형 프로젝트는 목록에 그대로 두고, 열면 앱 안내 (2026-12-23 사장님)
  const showProject = (p: Project) => { if (ratioLocked(p.ratio) && askApp("wide")) return; setProject(p); };
  const take = (r: Project | Recover | null) => {
    if (!r) return;
    if (isRecover(r)) setRecover(r);
    else if ((r as unknown as { draft?: unknown }).draft) {
      // 웹 — 쓰던 대본도 같은 대본 화면 하나로 (2026-12-23 사장님: 두 화면 겹침)
      if (!STUDIO && !appVideoBridge()) { setFlow(""); setScriptResume(r); setView("script"); }
      else { setResume(r); setFlow("text"); }
    }
    else showProject(r);
  };
  // 탐색기에서 .gss 파일을 두 번 눌러 앱을 열었으면 — 그 파일을 바로 연다 (앱이 켜져 있을 때 눌러도)
  useEffect(() => {
    if (!b) return;
    const openFile = (f: string) => {
      if (!f) return;
      setFlow("");
      b.project.open(f).then(take).catch((e) => setErr(errText(e)));
    };
    b.project.pendingFile?.().then(openFile).catch(() => {});
    // 첫 화면 [작업 계속하기]에서 누른 프로젝트 (StudioHomeSection, 2026-10-27)
    try {
      const v = JSON.parse(sessionStorage.getItem("gs-video-open") || "null");
      sessionStorage.removeItem("gs-video-open");
      if (v?.dir && Date.now() - (v.at || 0) < 60 * 1000) openFile(v.dir);
    } catch {}
    // 편집하다 새로고침하면 그 프로젝트 편집 화면으로 다시 (2026-11-02 사장님) — 창마다 기억(sessionStorage), 홈으로 나가면 지운다
    try {
      const cur = JSON.parse(sessionStorage.getItem("gs-video-current") || "null");
      if (cur?.dir && !sessionStorage.getItem("gs-video-open")) openFile(cur.dir);
    } catch {}
    return b.project.onOpenFile?.(openFile);
  }, [b]);

  if (!b) {
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: C.bg, color: C.text, fontFamily: FONT }}>
        <div style={{ maxWidth: 520, padding: 32, textAlign: "center", background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8 }}>
          <Icon name="video" size={36} />
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 14 }}>동영상studio은 앱에서 이용해요</div>
          <div style={{ fontSize: 15, color: C.sub, marginTop: 10, lineHeight: 1.7 }}>찍은 영상을 PC에 그대로 두고 편집하기 때문에 앱이 필요해요. 앱에서 [동영상studio] 메뉴를 열어 주세요.</div>
        </div>
      </div>
    );
  }

  // 필수 앱 버전 — 이보다 낮은 앱이면 동영상제작을 막고 업데이트를 안내한다 (저장 방식이 바뀌는 등 큰 변경 때 올린다)
  const appVer = (typeof navigator !== "undefined" && /GongsilStudio\/([\d.]+)/.exec(navigator.userAgent)?.[1]) || "";
  const older = (a: string, z: string) => {
    const x = a.split(".").map(Number), y = z.split(".").map(Number);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
    return false;
  };
  if (appVer && older(appVer, MIN_APP)) {
    const studio = (window as unknown as { gongsilStudio?: { checkUpdate?: () => Promise<void> } }).gongsilStudio;
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: C.bg, color: C.text, fontFamily: FONT }}>
        <div style={{ maxWidth: 520, padding: 32, textAlign: "center", background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8 }}>
          <Icon name="video" size={36} />
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 14 }}>앱 업데이트가 필요해요</div>
          <div style={{ fontSize: 15, color: C.sub, marginTop: 10, lineHeight: 1.7 }}>
            동영상studio이 새로워졌어요 (지금 앱 v{appVer} → v{MIN_APP} 이상).<br />
            {studio?.checkUpdate ? "[지금 업데이트]를 누르면 새 버전을 받아 다시 켜요." : "앱을 껐다 켜면 켤 때 자동으로 새 버전을 받아요."}
          </div>
          {studio?.checkUpdate && <div style={{ marginTop: 18 }}><Btn primary onClick={() => void studio.checkUpdate!()}>지금 업데이트</Btn></div>}
        </div>
      </div>
    );
  }

  const open = async (dir: string, choice?: "work" | "file") => {
    setErr("");
    try {
      take(await b.project.open(dir, choice));
    } catch (e) {
      setErr(errText(e));
    }
  };
  const openPick = async () => {
    try {
      take((await b.project.openPick()) as Project | Recover | null);
    } catch (e) {
      setErr(errText(e));
    }
  };
  // 만들기 화면이 열려 있는데 다른 메뉴를 누르면 — 물어보고 닫는다
  // 페이지로 여는 것은 [대본 쓰고 편집]만 — 촬영한 영상·녹음한 음성·녹화는 지금처럼 뜨는 창 (2026-10-23 사장님)
  const pageFlow = flow === "text";
  const leaveFlow = () => { setFlow(""); setRecorded(null); setResume(null); return true; }; // 쓴 대본은 작성 중 초안(.gss)에 저절로 저장돼요 (2026-10-23)
  const done = async (p: Project) => {
    finishing.current = true; // 편집 화면을 여는 중 — bare 에서 녹화 단계로 돌아가지 않게
    setFlow("");
    setRecorded(null);
    // 만들기 마법사로 만든 내용은 첫 저장으로 .gss 에 담는다. 그리고 다시 열어 주소·없는 파일 표시를 맞춘다
    await b.project.flush?.(p).catch(() => {});
    b.project.open(p.dir).then((r) => take(r as Project)).catch(() => showProject(p));
  };

  // 만들기 화면 (편집 화면이 열려 있지 않으면 오른쪽 영역에 페이지로, 편집 중에 [새로 만들기]로 열면 뜨는 창으로)
  const flowEl = flow === "text" ? (
    <TextWizard key={resume?.file || resume?.dir || (seed ? `seed-${seed.vacancyId}` : link ? `link-${link}` : "new")} resume={resume || undefined} seed={seed || undefined} link={link || undefined} onCancel={() => { setFlow(""); setResume(null); setSeed(null); setLink(""); }} onDone={(p) => { setResume(null); setSeed(null); setLink(""); void done(p); }} onRecord={(script) => {
      // 대본을 프롬프터에 넣고 녹화로 — 녹화가 끝나면 이 대본이 자막 글이 된다
      savePrompter({ ...loadPrompter(), on: true, text: script });
      setFlow("record");
    }} />
  ) : flow === "auto" ? <WebAutoFlow seed={seed} onCancel={() => { setFlow(""); setSeed(null); }} onDone={(p) => { setSeed(null); void done(p); }} />
    : flow === "video" ? <VideoFlow onCancel={() => setFlow("")} onDone={done} />
    : flow === "longform" ? <LongformFlow onCancel={() => setFlow("")} onDone={done} />
    : flow === "audio" ? <AudioFlow onCancel={() => setFlow("")} onDone={done} />
    : flow === "record" && recorded ? <VideoFlow method="record" preset={[recorded]} script={recScript} onCancel={() => { setFlow(""); setRecorded(null); }} onDone={done} />
    : null;

  if (bare && !project) {
    return (
      <div style={{ display: "contents" }}>
        {err && <div style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", padding: "10px 16px", background: C.card, border: `1px solid ${C.danger}`, color: C.text, borderRadius: 6, fontFamily: FONT, fontSize: 14.5, zIndex: 2000 }} onClick={() => setErr("")}>{err}</div>}
        {flowEl && <ModalPage.Provider value={false}>{flowEl}</ModalPage.Provider>}
        {flow === "record" && !recorded && <RecordFlow onCancel={() => setFlow("")} onRecorded={(item, script) => { setRecScript(script || ""); setRecorded(item); }} />}
      </div>
    );
  }
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0, background: C.bg }}>
      {project ? (
        <Editor key={project.dir} initial={project} startEdit={edit} onHome={() => setProject(null)} onNew={goNew} onOpen={openPick} onSwitch={showProject} />
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
          {pageFlow && !menuPeek ? (
            <button type="button" onClick={() => setMenuPeek(true)} title="메뉴 펴기"
              style={{ width: 18, flexShrink: 0, border: 0, borderRight: `1px solid ${C.line}`, background: C.panel, color: C.sub, cursor: "pointer", fontSize: 14, fontWeight: 800, padding: 0 }}>›</button>
          ) : (
            <div style={{ display: "flex", flexShrink: 0, position: "relative" }}>
              <VideoMenu title={edit === "timeline" ? "컷편집" : edit === "text" ? "텍스트편집" : undefined} web={web} onAuto={() => { if (leaveFlow()) { setFlow("auto"); setMenuPeek(false); } }} view={view} onView={(v) => { if (leaveFlow()) { setView(v); setMenuPeek(false); } }} onMethod={(m) => { if (m === "text") { if (leaveFlow()) { toScript(); setMenuPeek(false); } return; } if (m === flow) return; if (leaveFlow()) { setFlow(m); setMenuPeek(false); } }} />
              {pageFlow && <button type="button" onClick={() => setMenuPeek(false)} title="메뉴 숨기기" style={{ position: "absolute", right: 6, top: 18, width: 26, height: 26, border: `1px solid ${C.line2}`, borderRadius: 6, background: C.panel, color: C.sub, cursor: "pointer", fontSize: 14, fontWeight: 800 }}>‹</button>}
            </div>
          )}
          {pageFlow ? (
            <ModalPage.Provider value={true}>
              <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex" }}>{flowEl}</div>
            </ModalPage.Provider>
          ) : view === "script" ? (
            <React.Suspense fallback={null}><ScriptSection key={scriptResume?.dir || "new"} initial={scriptResume || undefined}
              onRecord={(script) => { if (askApp("record")) return; savePrompter({ ...loadPrompter(), on: true, text: script }); setView("home"); setFlow("record"); }}
              onVoice={(script, vacancyId, title) => { setSeed({ vacancyId, script, title }); setView("home"); setFlow("auto"); }} /></React.Suspense>
          ) : view === "aivoice" ? (
            <AiVoiceStudio />
          ) : view === "myvoice" ? (
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", color: C.text, fontFamily: FONT }}>
              <div style={{ padding: "26px 28px 0", fontSize: 22, fontWeight: 800 }}>내 목소리</div>
              <div style={{ padding: "6px 28px 0", fontSize: 14.5, color: C.sub }}>내 목소리를 등록해 두면 영상 대본을 내 목소리로 읽어요 (이 PC 에서, 무료).</div>
              <div style={{ flex: 1, minHeight: 0, display: "flex", maxWidth: 760 }}><MyVoicePane selected={false} onPick={() => {}} /></div>
            </div>
          ) : (
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}><Home edit={edit} onNew={goNew} onOpenPick={openPick} onOpen={open} onImported={(p) => take(p)} onLink={(u) => { setResume(null); setSeed(null); setLink(u); setFlow("text"); }} /></div>
          )}
        </div>
      )}
      {recover && (
        <Modal title="저장하지 않은 고친 내용이 있어요" onClose={() => setRecover(null)} width={520}
          footer={<><Btn onClick={() => { const r = recover; setRecover(null); open(r.file, "file"); }}>마지막 저장 상태로 열기</Btn><Btn primary onClick={() => { const r = recover; setRecover(null); open(r.file, "work"); }}>이어서 열기</Btn></>}>
          <div style={{ padding: 20, fontSize: 15, lineHeight: 1.7 }}>
            <b>{recover.name}</b>을(를) 지난번에 고친 뒤 저장하지 않고 닫았어요 (또는 갑자기 꺼졌어요).<br />
            고친 내용을 이어서 열까요, 마지막으로 저장한 상태로 열까요?
          </div>
        </Modal>
      )}
      {err && <div style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", padding: "10px 16px", background: C.card, border: `1px solid ${C.danger}`, color: C.text, borderRadius: 6, fontFamily: FONT, fontSize: 14.5, zIndex: 2000 }} onClick={() => setErr("")}>{err}</div>}
      {flow === "new" && <NewDialog onPick={(m) => { if (m === "audio" && askApp("videoAudio")) return setFlow(""); if (m === "text" && toScript()) return setFlow(""); setFlow((web || AUTO_TEXT) && m === "text" ? "auto" : m); }} onClose={() => setFlow("")} />}
      {flowEl && (project || !pageFlow) && <ModalPage.Provider value={false}>{flowEl}</ModalPage.Provider>}
      {flow === "record" && !recorded && <RecordFlow onCancel={() => setFlow("")} onRecorded={(item, script) => { setRecScript(script || ""); setRecorded(item); }} />}
    </div>
  );
}
