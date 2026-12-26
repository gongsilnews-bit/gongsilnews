"use client";
/**
 * 새 studio 틀 — 클로드식 (계획서 2-5): 왼쪽 메뉴 + 가운데. 주소 ?v=화면&p=프로젝트&s=단계
 *  네 도구(2026-12-25): 강의/뉴스 녹화 · 컷편집(v=video&m=timeline) · 텍스트편집(v=video&m=text) · 포토편집(v=photo)
 *  v: home · tpl(공실 영상 틀 고르기) · project · projects · samples(템플릿보기) · recipes · [녹화하기]=지금 화면 위에 녹화 창만 · settings · photo · video
 */
import { useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BRAND } from "../brand";
import { SAMPLES, sampleStill, sampleVideo, type Sample } from "../samples";
import { deleteProject, getProject, initProjects, listProjects, newProject, onProjects, pcStore, saveProject, titleOf, type Project } from "../projects";
import { aiList, canRun, desktop, firstPick, pickAi, pickedAi, type AiConn, type AiSettings } from "../ai";
import { PhotoEditor, RecordStudio, VideoEditor } from "./Editors";
import { AppOnlyHost } from "@/components/admin/appOnly";
import StepBar, { stepsOf } from "./StepBar";
import { ListingInfo, ListingMake, ListingScenes } from "./ListingSteps";
import TplGallery from "./TplGallery";
import FilmGallery from "./FilmGallery";
import MusicMake from "./MusicMake";
import { LoginDialog, LoginForm } from "./LoginDialog";
import { openLogin, signOut, useMember } from "../member";
import { TPL_KINDS, kindOf } from "../tpl/index";
import { StepCue, StepEdit, StepRecord, StepScript, LayoutThumb } from "./Steps";
import { useRecipes } from "./useRecipes";
import GuidesPage from "./Guides";
import { guideLabel } from "../recipe";
import LengthPick from "./LengthPick";
import { T, btn, field } from "./theme";
import { useStudioTheme } from "@/components/admin/studio-video/ui";

export default function StudioApp() {
  const sp = useSearchParams();
  const router = useRouter();
  const v = sp.get("v") || "home";
  const pid = sp.get("p") || "";
  const go = (q: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    Object.entries(q).forEach(([k, x]) => x !== undefined && x !== "" && u.set(k, String(x)));
    router.push(`?${u.toString()}`, { scroll: false });
  };
  const [projects, setProjects] = useState<Project[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const off = onProjects(() => setProjects(listProjects()));
    // 데스크톱: 내 PC 폴더에서 프로젝트를 읽은 뒤에 화면을 연다
    void initProjects().catch((e) => console.warn("[프로젝트 읽기 실패]", e)).finally(() => { setProjects(listProjects()); setReady(true); });
    return off;
  }, []);
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [rec, setRec] = useState(false); // [녹화하기] 녹화 창
  const [recEd, setRecEd] = useState(false); // 녹화 뒤 편집 화면이 열렸는지
  const wide = v === "photo" || v === "video";
  /** 컷편집(타임라인) · 텍스트편집 — 같은 편집기를 방식만 달리 연다. 메뉴로 들어오면 하던 편집을 이어 열지 않고 첫 화면 (2026-12-21 사장님) */
  const edit = sp.get("m") === "text" ? "text" as const : "timeline" as const;
  const [edN, setEdN] = useState(0);
  const openEdit = (m: "text" | "timeline") => {
    if (v === "video" && edit === m) return;
    const run = () => { try { sessionStorage.removeItem("gs-video-current"); sessionStorage.removeItem("gs-video-flow"); window.history.replaceState({ ...(window.history.state || {}), gsInner: undefined }, ""); /* "편집 중" 칸 표시를 지운다 — 남아 있으면 새 화면이 방금 그 프로젝트를 다시 연다 (useInnerHistory) */ } catch {} setEdN((n) => n + 1); go({ v: "video", m }); };
    const guard = v === "video" ? (window as unknown as { __gsvGuard?: (next: () => void) => void }).__gsvGuard : undefined; // 저장 안 한 것이 있으면 먼저 묻는다
    if (guard) guard(run); else run();
  };
  const [setOpen, setSetOpen] = useState(false); // 설정 창 — 지금 화면 위에 띄움 (클로드처럼)
  const [setFirst, setSetFirst] = useState<SetTab>("account");
  // 다른 화면(포토studio [AI 설정] 등)에서 설정의 한 칸을 바로 열기 (2026-12-22)
  // 동영상studio 안 [← 처음 화면으로] — 녹화 뒤 편집 창이 덮고 있어도 닫고 처음 화면으로 (2026-12-24)
  useEffect(() => {
    (window as unknown as { __nsStudio?: boolean }).__nsStudio = true;
    const h = () => { setRec(false); setRecEd(false); go({}); };
    window.addEventListener("ns:go-home", h);
    return () => window.removeEventListener("ns:go-home", h);
  });
  useEffect(() => {
    const h = (e: Event) => { const t = (e as CustomEvent).detail as SetTab; setSetFirst(SET_TABS.some((x) => x.id === t) ? t : "account"); setSetOpen(true); };
    window.addEventListener("ns:open-settings", h);
    return () => window.removeEventListener("ns:open-settings", h);
  }, []);

  return (
    <div style={{ display: "flex", height: "100vh", background: T.bg, color: T.text, fontFamily: T.sans }}>
      {/* 왼쪽 메뉴 */}
      <aside style={{ width: wide ? 64 : 260, flexShrink: 0, background: T.side, borderRight: `1px solid ${T.line}`, display: "flex", flexDirection: "column", transition: "width .15s" }}>
        <div style={{ padding: wide ? "16px 0" : "16px 18px 10px", display: "flex", alignItems: "center", justifyContent: wide ? "center" : "flex-start", gap: 9, cursor: "pointer" }} onClick={() => go({})} title={BRAND.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/studio-logo.png" alt="" width={26} height={26} style={{ display: "block", flexShrink: 0 }} />
          {!wide && <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em", color: T.text, whiteSpace: "nowrap" }}>{BRAND.name}</span>}
        </div>
        <nav style={{ padding: "4px 8px", display: "flex", flexDirection: "column", gap: 2 }}>
          <Nav wide={wide} icon="plus" label="새로 만들기" on={v === "home"} onClick={() => go({})} />
          <Nav wide={wide} icon="search" label="검색" on={searching} onClick={() => { setSearching(!searching); if (wide) go({ v: "projects" }); }} />
          <Nav wide={wide} icon="folder" label="프로젝트" on={v === "projects"} onClick={() => go({ v: "projects" })} />
          <Nav wide={wide} icon="film" label="영상 샘플" on={v === "films"} onClick={() => go({ v: "films" })} />
          <Nav wide={wide} icon="assets" label="템플릿보기" on={v === "samples"} onClick={() => go({ v: "samples" })} />
          <Nav wide={wide} icon="doc" label="MD지침서" on={v === "recipes"} onClick={() => go({ v: "recipes" })} />
          <div style={{ height: 8 }} />
          {/* 만드는 도구 네 개 (2026-12-25 사장님) — 강의/뉴스 녹화 · 컷편집(타임라인, 캡컷식) · 텍스트편집(브루식) · 포토편집(옛 포토studio) */}
          <Nav wide={wide} icon="rec" label="강의/뉴스 녹화" on={rec} onClick={() => { if (rec) return; try { sessionStorage.removeItem("gs-video-current"); sessionStorage.removeItem("gs-video-recorded"); sessionStorage.setItem("gs-video-flow", "record"); } catch {} (globalThis as { __gsvLive?: unknown }).__gsvLive = undefined; setRec(true); }} />
          <Nav wide={wide} icon="cut" label="컷편집" on={v === "video" && edit === "timeline"} onClick={() => openEdit("timeline")} />
          <Nav wide={wide} icon="text" label="텍스트편집" on={v === "video" && edit === "text"} onClick={() => openEdit("text")} />
          <Nav wide={wide} icon="photo" label="포토편집" on={v === "photo"} onClick={() => go({ v: "photo" })} />
          <Nav wide={wide} icon="music" label="음악만들기" on={v === "music"} onClick={() => go({ v: "music" })} />
        </nav>
        {!wide && searching && <div style={{ padding: "6px 12px" }}><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="프로젝트 찾기" style={{ ...field, padding: "7px 10px", fontSize: 13.5 }} /></div>}
        {!wide && (
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "10px 8px" }}>
            <div style={{ fontSize: 12, color: T.dim, padding: "4px 10px" }}>최근 프로젝트</div>
            {/* 고정한 것 먼저, 그다음 최근 고친 순 — 줄마다 ⋯ 메뉴 (2026-12-19 사장님 "챗GPT 같이") */}
            {projects.filter((p) => !q || titleOf(p).includes(q) || p.script.includes(q)).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)).slice(0, 30).map((p) => (
              <RecentRow key={p.id} p={p} on={pid === p.id} open={() => go({ v: "project", p: p.id, s: p.step })}
                onDeleted={() => { if (pid === p.id) go({}); }} />
            ))}
            {!projects.length && <div style={{ fontSize: 13, color: T.dim, padding: "6px 10px" }}>아직 없어요</div>}
          </div>
        )}
        {wide && <div style={{ flex: 1 }} />}
        <div style={{ padding: 8, borderTop: `1px solid ${T.line}` }}>
          <Account wide={wide} go={go} openSettings={() => setSetOpen(true)} />
        </div>
        <LoginDialog />
      </aside>

      {/* 가운데 */}
      <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: wide ? "hidden" : "auto" }}>
        {(v === "home" || v === "settings") && <Home onStart={(p) => go({ v: "project", p: p.id, s: 1 })} onTpl={(g) => go({ v: "tpl", g })} />}
        {/* 공실 영상 — 틀 고르는 페이지 (2026-12-19 사장님 "클릭하면 다음 페이지에 선택하게") */}
        {v === "tpl" && (() => { const tplFrom = sp.get("p") ? getProject(sp.get("p")!) : null; return (
          <div style={{ maxWidth: 1440, width: "100%", margin: "0 auto", padding: "30px 32px 40px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
              {tplFrom
                ? <button type="button" style={{ ...btn(), padding: "6px 12px", fontSize: 13.5 }} onClick={() => go({ v: "project", p: tplFrom.id, s: 1 })}>← 돌아가기</button>
                : <button type="button" style={{ ...btn(), padding: "6px 12px", fontSize: 13.5 }} onClick={() => go({})}>← 새로 만들기</button>}
              <div style={{ fontFamily: T.serif, fontSize: 26 }}>{kindOf(sp.get("g") || "").icon} {kindOf(sp.get("g") || "").name} — 틀 고르기</div>
            </div>
            <div style={{ fontSize: 14, color: T.sub }}>마음에 드는 틀을 누르면 바로 시작해요. 미리보기 속 글·색 판은 자리 표시예요 — 내 공실 정보와 사진으로 바뀌어요.</div>
            <TplGallery group={kindOf(sp.get("g") || "").group} onStart={(pk) => {
              // 프로젝트에서 [← 틀 고르기]로 왔으면 그 프로젝트의 틀만 바꾼다 (새 프로젝트 안 만듦)
              if (tplFrom) { saveProject({ ...tplFrom, tplPick: pk }); go({ v: "project", p: tplFrom.id, s: 1 }); return; }
              const p = newProject({ kind: kindOf(sp.get("g") || "").group, tplPick: pk });
              go({ v: "project", p: p.id, s: 1 });
            }} />
          </div>
        ); })()}
        {v === "project" && pid && (ready ? <ProjectView key={pid} id={pid} step={Number(sp.get("s")) || 0} go={go} /> : <div style={{ padding: 40, color: T.sub }}>내 PC 에서 프로젝트를 읽는 중…</div>)}
        {v === "projects" && <Projects list={projects} q={q} setQ={setQ} go={go} />}
        {v === "films" && <FilmGallery onStart={(p) => go({ v: "project", p: p.id, s: 1 })} />}
        {v === "music" && <MusicMake />}
        {v === "samples" && <Samples />}
        {v === "recipes" && <Recipes />}
        {v === "photo" && <PhotoEditor />}
        {v === "video" && <VideoEditor key={edN} edit={edit} onProject={(open, _dir, _vac, em) => { if (open && em && em !== edit) router.replace(`?v=video&m=${em}`, { scroll: false }); }} />}
      </main>
      {(setOpen || v === "settings") && <Settings first={setOpen ? setFirst : "account"} onClose={() => { setSetOpen(false); setSetFirst("account"); if (v === "settings") go({}); }} />}
      {/* 녹화하기 — 뒷배경(지금 화면)은 그대로 두고 녹화 창만 (사장님 "그냥 이 창만 보여줘", "뒷배경은 그대로"), 편집도 이 자리에서 */}
      {rec && (
        <div style={recEd ? { position: "fixed", inset: 0, zIndex: 50, display: "flex", flexDirection: "column", background: T.bg } : { display: "contents" }}>
          <RecordStudio
            onExit={() => { setRec(false); setRecEd(false); }}
            onProject={(open, dir) => {
              // 편집으로 넘어가도 동영상studio 로 가지 않고 이 자리에서 (사장님 "동영상스튜디오로 가지 말고")
              if (open && dir) try { sessionStorage.setItem("gs-video-current", JSON.stringify({ dir })); } catch {}
              setRecEd(open);
            }} />
        </div>
      )}
      <AppOnlyHost />
    </div>
  );
}

/** 왼쪽 메뉴 픽토그램 — 선 하나 두께의 SVG (2026-12-19 사장님 "포토studio 는 사진 모습으로 SVG", 나머지도 같은 모양으로) */
const NAV_ICON: Record<string, React.ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  folder: <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />,
  assets: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
  doc: <><path d="M6.5 3.5h7l4 4v12a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z" /><path d="M13.5 3.5v4h4M8.5 12.5h7M8.5 16h5" /></>,
  cut: <><circle cx="6.5" cy="7" r="2.6" /><circle cx="6.5" cy="17" r="2.6" /><path d="M8.7 8.5 20 16.5M8.7 15.5 20 7.5" /></>,
  text: <path d="M5.5 7.5V5h13v2.5M12 5v14M9 19h6" />,
  photo: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17.5 5-4.5 3.5 3 3-2.5 4.5 4" /></>,
  music: <><path d="M9 17.5V5.5l10-2v12" /><circle cx="6.8" cy="17.5" r="2.3" /><circle cx="16.8" cy="15.5" r="2.3" /></>,
  film: <><rect x="4" y="3.5" width="16" height="17" rx="2" /><path d="M8 3.5v17M16 3.5v17M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4" /></>,
  video: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="m10.5 9.2 4.3 2.8-4.3 2.8z" fill="currentColor" /></>,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></>,
  rec: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" fill="currentColor" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" /></>,
};
/** 맨 아래 회원 칸 — 클로드처럼 누르면 위로 메뉴 (2026-12-19 사장님). 로그인 전이면 누르면 바로 로그인 창 */
function Account({ wide, go, openSettings }: { wide: boolean; go: (q: Record<string, string | number | undefined>) => void; openSettings: () => void }) {
  const [open, setOpen] = useState(false);
  const [ver, setVer] = useState("");
  const m = useMember();
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const gs = (window as unknown as { gongsilStudio?: { info?: () => Promise<{ version?: string }> } }).gongsilStudio;
    void gs?.info?.().then((x) => setVer(x?.version || "")).catch(() => {});
  }, []);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("mousedown", off);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("mousedown", off); window.removeEventListener("keydown", esc); };
  }, [open]);
  const store = pcStore();
  const items: ({ icon: string; label: string; on?: () => void; note?: string } | null)[] = [
    { icon: "gear", label: "설정", on: openSettings },
    ...(store ? [{ icon: "folder", label: "저장 폴더 열기", on: () => void store.open().catch(() => {}) }] : []),
    { icon: "doc", label: "MD지침서", on: () => go({ v: "recipes" }) },
    null,
    m ? { icon: "user", label: "로그아웃", on: () => void signOut() } : { icon: "user", label: "로그인", on: openLogin },
  ];
  return (
    <div ref={box} style={{ position: "relative" }}>
      {open && (
        <div style={{ position: "absolute", left: 0, bottom: "calc(100% + 6px)", width: wide ? 240 : "100%", minWidth: 220, background: T.card, border: `1px solid ${T.line}`, borderRadius: 14, boxShadow: "0 10px 30px rgba(0,0,0,.12)", padding: 6, zIndex: 30 }}>
          <div style={{ padding: "8px 10px 6px", fontSize: 13, color: T.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m ? m.email : "로그인 전"}{ver ? ` · v${ver}` : ""}</div>
          {/* 등급 · 포인트 — 공실뉴스와 같은 값 (2026-12-21) */}
          {m && <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 10px 8px", fontSize: 13 }}>
            <span style={{ padding: "2px 8px", borderRadius: 6, background: m.tier === "pro" || m.tier === "admin" ? T.accent : T.hover, color: m.tier === "pro" || m.tier === "admin" ? "#fff" : T.text, fontWeight: 700, fontSize: 12 }}>{m.tierName}</span>
            <span style={{ color: T.sub }}>{m.points.toLocaleString("ko-KR")}P</span>
          </div>}
          {items.map((it, i) => it === null ? <div key={i} style={{ height: 1, background: T.line, margin: "5px 4px" }} /> : (
            <button key={it.label} type="button" disabled={!it.on} onClick={() => { setOpen(false); it.on?.(); }}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 10px", border: 0, borderRadius: 8, background: "transparent", color: it.on ? T.text : T.dim, fontSize: 14, fontFamily: T.sans, cursor: it.on ? "pointer" : "default", textAlign: "left" }}
              onMouseEnter={(e) => { if (it.on) e.currentTarget.style.background = T.hover; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
              <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, color: T.sub }}>{NAV_ICON[it.icon]}</svg>
              <span style={{ flex: 1 }}>{it.label}</span>
              {it.note && <span style={{ fontSize: 11.5, color: T.dim }}>{it.note}</span>}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => setOpen(!open)} title="회원·설정"
        style={{ display: "flex", alignItems: "center", justifyContent: wide ? "center" : "flex-start", gap: 9, width: "100%", padding: wide ? "7px 0" : "7px 8px", border: 0, borderRadius: 10, background: open ? T.hover : "transparent", color: T.text, fontFamily: T.sans, fontSize: 14.5, cursor: "pointer" }}>
        <span style={{ width: 26, height: 26, borderRadius: 13, background: T.accent, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{NAV_ICON.user}</svg>
        </span>
        {!wide && <><span style={{ flex: 1, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m === undefined ? "" : m ? m.name : "로그인 전"}</span><span style={{ color: T.sub, fontSize: 12 }}>{open ? "▾" : "▴"}</span></>}
      </button>
    </div>
  );
}
/** 왼쪽 최근 프로젝트 한 줄 — 마우스를 올리면 ⋯, 누르면 챗GPT처럼 메뉴(고정 · 이름 변경 · 삭제) (2026-12-19 사장님) */
const ROW_ICON: Record<string, React.ReactNode> = {
  pin: <><path d="M9 4h6l-1 6 3 3v1.5H7V13l3-3z" /><path d="M12 14.5V20" /></>,
  pen: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  trash: <><path d="M4.5 7h15M10 4h4M6.5 7l1 12.5a1 1 0 0 0 1 .9h7a1 1 0 0 0 1-.9l1-12.5" /><path d="M10 11v5.5M14 11v5.5" /></>,
};
const rowSvg = (k: string, size = 16) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0 }}>{ROW_ICON[k]}</svg>;
/** ⋯ 단추 + 챗GPT식 메뉴 — 왼쪽 최근 프로젝트·프로젝트 화면이 같이 씀 */
function MoreMenu({ p, onRename, onDeleted, onOpenChange, alignRight, always }: { p: Project; onRename: () => void; onDeleted?: () => void; onOpenChange?: (open: boolean) => void; alignRight?: boolean; always?: boolean }) {
  const [menu, setMenuRaw] = useState<{ x: number; y: number } | null>(null);
  const setMenu = (m: { x: number; y: number } | null) => { setMenuRaw(m); onOpenChange?.(!!m); };
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!menu) return;
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setMenu(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null); };
    const close = () => setMenu(null);
    window.addEventListener("mousedown", off);
    window.addEventListener("keydown", esc);
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("mousedown", off); window.removeEventListener("keydown", esc); window.removeEventListener("resize", close); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu]);
  const items: ({ icon: string; label: string; on: () => void; red?: boolean } | null)[] = [
    { icon: "pin", label: p.pinned ? "고정 풀기" : "고정", on: () => saveProject({ ...p, pinned: !p.pinned }, true) },
    { icon: "pen", label: "이름 변경", on: onRename },
    null,
    { icon: "trash", label: "삭제", red: true, on: () => { if (window.confirm(`"${titleOf(p)}" 프로젝트를 지울까요?\n넣은 사진·동영상도 함께 휴지통으로 가요.`)) { deleteProject(p.id); onDeleted?.(); } } },
  ];
  return (
    <div ref={box} style={{ flexShrink: 0 }}>
      <button type="button" title="더 보기" aria-label="더 보기"
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu(menu ? null : { x: alignRight ? r.right - 200 : r.left, y: r.bottom + 4 }); }}
        style={{ width: 28, height: 28, marginRight: 4, border: 0, borderRadius: 6, background: always && menu ? T.hover : "transparent", color: T.sub, cursor: "pointer", fontSize: 16, lineHeight: 1, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>⋯</button>
      {menu && (
        <div style={{ position: "fixed", left: menu.x, top: Math.min(menu.y, window.innerHeight - 170), width: 200, background: T.card, border: `1px solid ${T.line}`, borderRadius: 14, boxShadow: "0 10px 30px rgba(0,0,0,.12)", padding: 6, zIndex: 50 }}>
          {items.map((it, i) => it === null ? <div key={i} style={{ height: 1, background: T.line, margin: "5px 4px" }} /> : (
            <button key={it.label} type="button" onClick={() => { setMenu(null); it.on(); }}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 10px", border: 0, borderRadius: 8, background: "transparent", color: it.red ? T.danger : T.text, fontSize: 14, fontFamily: T.sans, cursor: "pointer", textAlign: "left" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = T.hover; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
              {rowSvg(it.icon)}{it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
/** 이름 고치는 칸 — 엔터 저장, Esc 그만 */
function NameEdit({ p, done, style }: { p: Project; done: () => void; style?: React.CSSProperties }) {
  const [v, setV] = useState(titleOf(p));
  const save = () => { const t = v.trim(); done(); if (t && t !== titleOf(p)) saveProject({ ...p, title: t }, true); };
  return <input autoFocus value={v} onChange={(e) => setV(e.target.value)} onFocus={(e) => e.currentTarget.select()} onBlur={save}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") save(); if (e.key === "Escape") done(); }}
    style={{ ...field, padding: "6px 8px", fontSize: 14, ...style }} />;
}
function RecentRow({ p, on, open, onDeleted }: { p: Project; on: boolean; open: () => void; onDeleted: () => void }) {
  const [hover, setHover] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  if (edit) return <div style={{ padding: "3px 4px" }}><NameEdit p={p} done={() => setEdit(false)} /></div>;
  const showDots = hover || menuOpen;
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ display: "flex", alignItems: "center", borderRadius: 8, background: on || showDots ? T.hover : "transparent" }}>
      <button type="button" onClick={open} title={titleOf(p)}
        style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, padding: "7px 4px 7px 10px", border: 0, background: "transparent", color: T.text, fontSize: 14, fontFamily: T.sans, cursor: "pointer", textAlign: "left" }}>
        <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(p)}</span>
        {p.pinned && !showDots && <span title="고정됨" style={{ color: T.sub, display: "inline-flex" }}>{rowSvg("pin", 14)}</span>}
        {!showDots && <span title={`${stepsOf(p)[Math.min(p.step, 4) - 1]} 차례`} style={{ fontSize: 11.5, color: T.sub, border: `1px solid ${T.line}`, borderRadius: 999, padding: "0 6px" }}>{"①②③④"[Math.min(p.step, 4) - 1]}</span>}
      </button>
      {showDots && <MoreMenu p={p} onRename={() => { setHover(false); setEdit(true); }} onDeleted={onDeleted} onOpenChange={(o) => { setMenuOpen(o); if (!o) setHover(false); }} />}
    </div>
  );
}
function Nav({ icon, label, on, onClick, wide }: { icon: string; label: string; on?: boolean; onClick: () => void; wide?: boolean }) {
  return (
    <button type="button" onClick={onClick} title={label}
      style={{ display: "flex", alignItems: "center", justifyContent: wide ? "center" : "flex-start", gap: 10, padding: wide ? "9px 0" : "8px 10px", border: 0, borderRadius: 8, background: on ? T.hover : "transparent", color: T.text, fontSize: 14.5, fontFamily: T.sans, cursor: "pointer", width: "100%" }}>
      <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, color: on ? T.text : T.sub }}>{NAV_ICON[icon]}</svg>{!wide && label}
    </button>
  );
}

/* ── 편집할 영상 고르기 — "05 동영상제작\편집할 영상" 폴더 목록 먼저 + PC 에서 고르기 (경로만, 복사 안 함) ── */
type EditVid = { file: string; name: string; size: number; at: number };
type EditBridge = { editList: () => Promise<{ dir: string; list: EditVid[] }>; editOpen: () => Promise<string>; pickEdit: () => Promise<EditVid[]> };
const editBridge = (): EditBridge | null => {
  const h = typeof window !== "undefined" ? (window as unknown as { gongsilStudio?: { hf?: Partial<EditBridge> } }).gongsilStudio?.hf : undefined;
  return h?.editList && h.pickEdit && h.editOpen ? (h as EditBridge) : null;
};
const gb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}GB` : `${Math.max(1, Math.round(n / 1e6))}MB`);
function EditPick({ onPick, onClose }: { onPick: (l: EditVid[]) => void; onClose: () => void }) {
  const b = editBridge();
  const [l, setL] = useState<EditVid[] | null>(null);
  useEffect(() => { void b?.editList().then((r) => setL(r.list)).catch(() => setL([])); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!b) return null;
  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 30 }} />
      <div style={{ position: "absolute", left: 0, bottom: 42, zIndex: 31, width: 380, background: T.card, border: `1px solid ${T.line}`, borderRadius: 14, boxShadow: "0 8px 30px rgba(0,0,0,.12)", padding: 10, textAlign: "left" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: T.text, padding: "2px 4px 8px" }}>편집할 영상 넣기</div>
        <div style={{ fontSize: 12, color: T.dim, padding: "0 4px 6px" }}>편집할 영상 폴더</div>
        <div style={{ maxHeight: 220, overflowY: "auto" }}>
          {l === null && <div style={{ fontSize: 13, color: T.sub, padding: "6px 4px" }}>읽는 중…</div>}
          {l?.length === 0 && <div style={{ fontSize: 13, color: T.sub, padding: "6px 4px", lineHeight: 1.6 }}>아직 없어요. 아래 [폴더 열기]로 영상을 넣어 두면 여기에 떠요.</div>}
          {l?.map((v) => (
            <button key={v.file} type="button" onClick={() => onPick([v])} style={{ display: "flex", width: "100%", alignItems: "center", gap: 8, padding: "7px 8px", border: 0, borderRadius: 8, background: "transparent", cursor: "pointer", fontFamily: T.sans, fontSize: 13.5, color: T.text, textAlign: "left" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = T.hover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
              🎬 <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name}</span><span style={{ color: T.dim, fontSize: 12 }}>{gb(v.size)}</span>
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6, borderTop: `1px solid ${T.line}`, marginTop: 6, paddingTop: 8 }}>
          <button type="button" onClick={() => void b.pickEdit().then((r) => r.length && onPick(r))} style={{ ...btn(true), padding: "5px 12px", fontSize: 13 }}>PC에서 고르기</button>
          <button type="button" onClick={() => void b.editOpen()} style={{ ...btn(), padding: "5px 12px", fontSize: 13 }}>폴더 열기</button>
        </div>
        <div style={{ fontSize: 11.5, color: T.dim, padding: "8px 4px 0", lineHeight: 1.5 }}>영상은 복사하지 않고 자리만 기억해요. 무거워도 바로 돼요.</div>
      </div>
    </>
  );
}

/* ── 첫 화면 — 인사 · 단계 줄 · 큰 입력 칸 (계획서 2-5) ── */
const SHOW_TPL = false; // 첫 화면 [틀로 만들기 · 공실 영상] (2026-12-22 숨김)
function Home({ onStart, onTpl }: { onStart: (p: Project) => void; /** 틀로 만들기 카드 → 틀 고르는 다음 페이지 */ onTpl: (group: string) => void }) {
  const recipes = useRecipes();
  const [topic, setTopic] = useState("");
  const [recipe, setRecipe] = useState("");
  const [length, setLength] = useState("");
  // 초안을 쓸 AI — 맨 앞에서 먼저 고름 (2026-12-19 사장님). 고른 것은 대본 화면 AI 에도 그대로
  const [ais, setAis] = useState<AiConn[]>([]);
  const [aiId, setAiId] = useState("");
  useEffect(() => {
    void aiList().then(async (l) => {
      const good = l.filter((a) => a.good.includes("text") && (a.kind === "cli" || a.kind === "newtab") && (a.kind === "newtab" || canRun(a)));
      setAis(good);
      const first = await firstPick(l);
      setAiId(good.some((a) => a.id === first) ? first : good[0]?.id || "");
    });
  }, []);
  const hello = useMemo(() => {
    const h = new Date().getHours();
    return h < 6 ? "늦은 밤이에요" : h < 12 ? "좋은 아침이에요" : h < 18 ? "좋은 오후예요" : "좋은 저녁이에요";
  }, []);
  // 편집할 영상 — [＋] 로 고르면 경로만 (복사 안 함), 입력 칸엔 요청사항 (2026-12-22 사장님 "영상을 주면 편집", "링크를 주면", "요청사항을 넣는 거지")
  const [vids, setVids] = useState<EditVid[]>([]);
  const [plus, setPlus] = useState(false);
  const rid = vids.length && recipes.some((r) => r.id === "edit") && !recipe ? "edit" : recipe || recipes[0]?.id || "";
  const start = (o: Partial<Project> = {}) => {
    const t = topic.trim() || (vids.length ? "" : "");
    const title = (t.split("\n")[0] || (vids[0] ? vids[0].name.replace(/\.[^.]+$/, "") : "")).slice(0, 40);
    onStart(newProject({ topic: t, title, length: length.trim(), recipe: rid, layout: (recipes.find((r) => r.id === rid)?.layout as Project["layout"]) || "", ...(vids.length ? { editSrc: vids.map((v) => v.file) } : {}), ...o }));
  };
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
      <div style={{ width: "100%", maxWidth: 760 }}>
        <StepBar step={1} />
        <div style={{ fontFamily: T.serif, fontSize: 34, textAlign: "center", margin: "34px 0 22px" }}>✦ {hello}. 무엇에 대한 영상을 만들까요?</div>
        <div style={{ border: `1px solid ${T.line}`, borderRadius: 20, background: T.card, padding: "14px 16px 10px", boxShadow: "0 1px 2px rgba(0,0,0,.03)" }}>
          <textarea value={topic} onChange={(e) => setTopic(e.target.value)} rows={3} placeholder={vids.length ? "요청사항을 적어 주세요 — 예: 부동산 강의야, 자막 크게, 쇼츠 2개도 (비워 두면 AI가 먼저 물어봐요)" : "주제나 하고 싶은 말을 적어 주세요"}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && (topic.trim() || vids.length)) { e.preventDefault(); start({ autoAi: true }); } }}
            style={{ width: "100%", border: 0, outline: "none", resize: "none", fontSize: 16, lineHeight: 1.6, fontFamily: T.sans, color: T.text, background: "transparent" }} />
          {vids.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "2px 0 10px" }}>
              {vids.map((v) => (
                <span key={v.file} title={v.file} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 6px 5px 10px", borderRadius: 999, background: T.hover, fontSize: 13, color: T.text }}>
                  🎬 {v.name} <span style={{ color: T.dim, fontSize: 12 }}>{gb(v.size)}</span>
                  <button type="button" onClick={() => setVids((l) => l.filter((x) => x.file !== v.file))} title="빼기" style={{ border: 0, background: "transparent", cursor: "pointer", color: T.sub, fontSize: 14, padding: "0 4px" }}>✕</button>
                </span>
              ))}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {editBridge() && (
              <div style={{ position: "relative" }}>
                <button type="button" onClick={() => setPlus(!plus)} title="편집할 영상 넣기" style={{ ...btn(), borderRadius: 999, width: 34, height: 34, padding: 0, fontSize: 18, lineHeight: 1 }}>＋</button>
                {plus && <EditPick onClose={() => setPlus(false)} onPick={(l) => { setVids((o) => [...o, ...l.filter((x) => !o.some((y) => y.file === x.file))].slice(0, 5)); setPlus(false); }} />}
              </div>
            )}
            {ais.length > 0 && (
              <select value={aiId} title="초안을 쓸 AI" onChange={(e) => { setAiId(e.target.value); pickAi(e.target.value); }} style={{ ...field, width: "auto", padding: "6px 10px", fontSize: 13.5, borderRadius: 999, fontWeight: 600 }}>
                {ais.map((a) => <option key={a.id} value={a.id}>✦ {a.name}</option>)}
              </select>
            )}
            <select value={rid} onChange={(e) => setRecipe(e.target.value)} style={{ ...field, width: "auto", padding: "6px 10px", fontSize: 13.5, borderRadius: 999 }}>
              {recipes.map((r) => <option key={r.id} value={r.id}>{guideLabel(r)} {r.name}</option>)}
            </select>
            <LengthPick value={length} onChange={setLength} round />
            <div style={{ flex: 1 }} />
            {/* 주제를 쓰고 ① 직접 쓰기 · ② AI 초안 작성 (대본만 — 큐시트는 회원이 넘어가서) */}
            <button type="button" style={{ ...btn(), borderRadius: 999 }} onClick={() => start()}>직접 쓰기</button>
            <button type="button" style={{ ...btn(true), borderRadius: 999 }} disabled={!topic.trim() && !vids.length} onClick={() => start({ autoAi: true })}>{vids.length ? "✦ AI 편집 시작" : "✦ AI 초안 작성"}</button>
          </div>
        </div>
        {/* 틀로 만들기 — 대본·녹화 없이 공실 정보·사진만으로 (2026-12-19 사장님). 틀은 tpl/ 에 계속 늘어난다
            2026-12-22 사장님 "공실영상은 빼줘" — 첫 화면에서 숨김(SHOW_TPL). 코드·틀은 그대로 둔다 */}
        {SHOW_TPL && <div style={{ marginTop: 34 }}>
          <div style={{ fontSize: 13, color: T.dim, marginBottom: 8, textAlign: "center" }}>틀로 만들기</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
            {TPL_KINDS.map((k) => (
              <button key={k.group} type="button" onClick={() => onTpl(k.group)}
                style={{ padding: "12px 14px", borderRadius: 14, border: `1px solid ${T.line}`, background: T.card, textAlign: "left", cursor: "pointer", fontFamily: T.sans }}>
                <div style={{ fontSize: 14.5, fontWeight: 600, color: T.text }}>{k.icon} {k.name}</div>
                <div style={{ fontSize: 12.5, color: T.sub, marginTop: 4, lineHeight: 1.5 }}>{k.desc}</div>
              </button>
            ))}
          </div>
        </div>}
        {recipes.length > 0 && (
          <div style={{ marginTop: 26 }}>
            <div style={{ fontSize: 13, color: T.dim, marginBottom: 8, textAlign: "center" }}>영상 종류 (MD지침서)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
              {recipes.map((r) => {
                const on = (recipe || recipes[0]?.id) === r.id;
                return (
                  <button key={r.id} type="button" onClick={() => setRecipe(r.id)} style={{ padding: "12px 14px", borderRadius: 14, border: `1px solid ${on ? T.accent : T.line}`, background: on ? T.accentSoft : T.card, textAlign: "left", cursor: "pointer", fontFamily: T.sans }}>
                    <div style={{ fontSize: 14.5, fontWeight: 600, color: T.text }}><span style={{ fontSize: 12, color: T.accent, marginRight: 6 }}>{guideLabel(r)}</span>{r.name}</div>
                    <div style={{ fontSize: 12.5, color: T.sub, marginTop: 4, lineHeight: 1.5 }}>{r.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 프로젝트 — 단계 줄 + 그 단계 화면 ── */
function ProjectView({ id, step, go }: { id: string; step: number; go: (q: Record<string, string | number | undefined>) => void }) {
  const recipes = useRecipes();
  const [p, setP] = useState<Project | null>(null);
  useEffect(() => setP(getProject(id)), [id]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Project | null>(null);
  const alive = useRef(true);
  const set = (fn: (p: Project) => Project) => {
    // 다른 화면으로 옮긴 뒤 도착한 AI 답도 잃지 않게 — 저장된 것에 바로 적용
    if (!alive.current) {
      const o = getProject(id);
      if (o) saveProject(fn(o));
      return;
    }
    setP((o) => {
      if (!o) return o;
      const n = fn(o);
      latest.current = n;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { timer.current = null; saveProject(n); }, 400); // 쓰는 대로 저장
      return n;
    });
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // 나갈 때 아직 저장 안 한 것은 바로 저장
      if (timer.current) { clearTimeout(timer.current); timer.current = null; if (latest.current) saveProject(latest.current); }
    };
  }, []);
  if (!p) return <div style={{ padding: 40, color: T.sub }}>프로젝트를 찾지 못했어요.</div>;
  const s = Math.min(step || p.step, 4); // 예전 ⑤ SNS 차례였던 프로젝트는 ④ 편집으로
  const recipe = recipes.find((r) => r.id === p.recipe);
  const toStep = (n: number) => {
    // 다른 화면으로 옮긴 뒤 도착한 자동 단계 이동은 화면을 끌고 가지 않고 저장만
    if (!alive.current) {
      const o = getProject(id);
      if (o) saveProject({ ...o, step: n, done: Array.from(new Set([...o.done, ...(n > o.step ? [o.step] : [])])) });
      return;
    }
    // 가장 최근 내용으로 — 방금 고친 것(큐시트에서 고친 글, 막 들어온 AI 답)이 아직 화면 상태에만 있어도 그 위에 단계만 바꾼다
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setP((o) => {
      if (!o) return o;
      const done = Array.from(new Set([...o.done, ...(n > s ? [s] : [])]));
      const np = { ...o, step: n, done };
      latest.current = np;
      return np;
    });
    // 저장은 화면을 다 그린 뒤에 (그리는 도중 저장하면 왼쪽 목록까지 고치려 해서 React 가 막는다)
    setTimeout(() => { if (latest.current && latest.current.id === id) saveProject(latest.current); }, 0);
    go({ v: "project", p: p.id, s: n });
  };
  const open = (v: string) => go({ v });
  const props = { p, set, recipe, go: toStep, open };
  return (
    <div style={{ flex: 1 }}>
      <div style={{ position: "sticky", top: 0, zIndex: 5, background: T.bg, borderBottom: `1px solid ${T.line}`, padding: "8px 16px", display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 220, display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          {p.kind && <button type="button" title="틀 다시 고르기" onClick={() => go({ v: "tpl", g: p.kind, p: p.id })} style={{ ...btn(), padding: "4px 10px", fontSize: 13, flexShrink: 0 }}>← 틀</button>}
          <div style={{ fontSize: 14, color: T.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(p)}{recipe ? ` · ${recipe.name}` : ""}</div>
        </div>
        <div style={{ flex: 1 }}><StepBar step={s} done={p.done} onStep={toStep} slim steps={stepsOf(p)} /></div>
        <div style={{ width: 220, display: "flex", justifyContent: "flex-end" }}>
          {desktop()?.folder && (p.folder || p.dir) && <button type="button" title={p.folder || p.dir} onClick={() => void desktop()?.folder?.open((p.folder || p.dir)!)}
            style={{ ...btn(), padding: "4px 12px", fontSize: 13 }}>📁 폴더 열기</button>}
        </div>
      </div>
      <div style={{ maxWidth: p.kind !== "listing" && s === 1 ? 1440 : s === 2 || (p.kind === "listing" && s === 3) ? 1100 : 820, margin: "0 auto", padding: p.kind !== "listing" && s === 1 ? "14px 24px 16px" : "26px 28px 60px" }}>
        {p.kind === "listing" ? <>
          {s === 1 && <ListingInfo p={p} set={set} go={toStep} back={() => go({ v: "tpl", g: p.kind, p: p.id })} />}
          {s === 2 && <ListingScenes p={p} set={set} go={toStep} />}
          {s === 3 && <ListingMake p={p} set={set} go={toStep} />}
          {s === 4 && (
            // 공실 영상 ④ 편집 — 만든 MP4 를 편집기로 이어 여는 것은 다음 판 (2026-12-19)
            <div style={{ textAlign: "center", padding: "60px 0" }}>
              <div style={{ fontFamily: T.serif, fontSize: 24, marginBottom: 10 }}>편집 연결은 준비 중이에요</div>
              <div style={{ fontSize: 14.5, color: T.sub, lineHeight: 1.7, marginBottom: 18 }}>③ 만들기에서 만든 MP4는 컷편집 [촬영한 영상으로 편집]에서 열어 음악·자막을 더할 수 있어요.<br />다음 판에서 이 단계에서 바로 열리게 할게요.</div>
              <button type="button" style={btn(true)} onClick={() => toStep(3)}>③ 만들기로</button>
            </div>
          )}
        </> : <>
          {s === 1 && <StepScript {...props} />}
          {s === 2 && <StepCue {...props} />}
          {s === 3 && <StepRecord {...props} />}
          {s === 4 && <StepEdit {...props} />}
        </>}
      </div>
    </div>
  );
}

/* ── 프로젝트 목록 ── */
function Projects({ list, q, setQ, go }: { list: Project[]; q: string; setQ: (s: string) => void; go: (q: Record<string, string | number | undefined>) => void }) {
  // 2026-12-19 사장님: 전체 선택·고르기·[지우기] 없앰 → 줄마다 ⋯ 메뉴(고정 · 이름 변경 · 삭제), 왼쪽 최근 프로젝트와 같게
  const shown = list.filter((p) => !q || titleOf(p).includes(q) || p.script.includes(q)).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  const [edit, setEdit] = useState("");
  return (
    <div style={{ maxWidth: 820, width: "100%", margin: "0 auto", padding: "30px 28px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <div style={{ fontFamily: T.serif, fontSize: 26, flex: 1 }}>프로젝트</div>
        <button type="button" style={btn(true)} onClick={() => go({})}>＋ 새로 만들기</button>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="찾기" style={{ ...field, marginBottom: 14 }} />
      {shown.map((p) => (
        <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 4px", borderTop: `1px solid ${T.line}` }}>
          {edit === p.id ? (
            <div style={{ flex: 1 }}><NameEdit p={p} done={() => setEdit("")} style={{ fontSize: 15 }} /></div>
          ) : (
            <button type="button" onClick={() => go({ v: "project", p: p.id, s: p.step })} style={{ flex: 1, minWidth: 0, border: 0, background: "none", textAlign: "left", cursor: "pointer", fontFamily: T.sans, padding: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 15.5, color: T.text }}>
                <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(p)}</span>
                {p.pinned && <span title="고정됨" style={{ color: T.sub, display: "inline-flex" }}>{rowSvg("pin", 14)}</span>}
              </div>
              <div style={{ fontSize: 12.5, color: T.sub, marginTop: 3 }}>{p.kind === "listing" ? "공실 영상 · " : ""}{stepsOf(p)[Math.min(p.step, 4) - 1]} 차례 · {new Date(p.updatedAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
            </button>
          )}
          <MoreMenu p={p} always alignRight onRename={() => setEdit(p.id)} />
        </div>
      ))}
      {!shown.length && <div style={{ color: T.dim, fontSize: 14, padding: 20, textAlign: "center" }}>프로젝트가 없어요.</div>}
    </div>
  );
}

/* ── MD지침서 — 공실뉴스 지침서 + 내 지침서 (Guides.tsx, 2026-12-22 사장님) ── */
function Recipes() {
  return <GuidesPage />;
}

/** 템플릿보기 — 종류별 번호, 위 칸으로 종류 고르기 (2026-12-22 사장님 "MD지침서 위에", "종류별로 넘버링해서 모으는 거야", "템플릿보기 해서 종류별로 모아줘") */
const PAGE = 12;
/** 템플릿 카드 — 멈춘 그림만 보이고, 마우스를 올린 카드 하나만 재생 (영상 여러 개를 함께 돌리면 버벅여서, 사장님 "템플릿보기에서 버벅됨") */
/** 사진 색 고르기 — 사진·갤러리 새 판 (2026-12-26 사장님 "컬러 모드도 필요할 것 같은데") */
function ToneSwitch({ color, onChange }: { color: boolean; onChange: (c: boolean) => void }) {
  return (
    <div style={{ display: "inline-flex", border: `1px solid ${T.line}`, borderRadius: 999, background: T.card, padding: 3 }}>
      {([[false, "흑백"], [true, "컬러"]] as const).map(([c, label]) => (
        <button key={label} type="button" aria-pressed={color === c} onClick={() => onChange(c)}
          style={{ border: 0, borderRadius: 999, padding: "5px 16px", fontSize: 13.5, cursor: "pointer", fontFamily: T.sans, background: color === c ? T.accent : "transparent", color: color === c ? "#fff" : T.text }}>{label}</button>
      ))}
    </div>
  );
}
function SampleCard({ s, kind, color, onOpen }: { s: Sample; kind: string; color: boolean; onOpen: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = v.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const play = () => { const el = v.current; if (el && s.dur) el.currentTime = 0; if (el) void el.play().catch(() => {}); };
  const stop = () => { const el = v.current; if (el) { el.pause(); try { el.currentTime = sampleStill(s); } catch {} } };
  return (
    <button type="button" onClick={onOpen} onMouseEnter={play} onMouseLeave={stop} title="마우스를 올리면 움직여요 · 누르면 크게"
      style={{ border: `1px solid ${T.line}`, borderRadius: 12, overflow: "hidden", background: T.card, padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.sans }}>
      <video ref={v} src={seen ? `${sampleVideo(s, color)}#t=${sampleStill(s)}` : undefined} muted loop playsInline preload={seen ? "metadata" : "none"} style={{ width: "100%", aspectRatio: "16 / 9", background: "#111", display: "block", objectFit: "contain" }} />
      <div style={{ padding: "8px 12px 10px", fontSize: 14, color: T.text, lineHeight: 1.5 }}>
        <b style={{ color: T.accent }}>{s.no}</b> {s.ko}
        <div style={{ fontSize: 12, color: T.dim }}>{kind} · {s.use || s.name}</div>
      </div>
    </button>
  );
}
function Samples() {
  const [big, setBig] = useState<Sample | null>(null);
  const [kind, setKind] = useState(0); // 0 = 전체
  const [color, setColor] = useState(false); // 사진 틀 — 흑백 | 컬러
  // 한 번에 다 띄우면 느려져서 — 12개씩, 내리면 또 12개 (사장님 "처음 페이지만 보여주고 내리면 또 보여주고")
  const [shown, setShown] = useState(PAGE);
  const list = useMemo(() => SAMPLES.filter((g) => !kind || g.no === kind).flatMap((g) => g.items.map((s) => ({ s, kind: g.title }))), [kind]);
  useEffect(() => { setShown(PAGE); }, [kind]);
  const more = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = more.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setShown((n) => Math.min(n + PAGE, list.length)); }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list.length, shown]);
  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 28px 60px" }}>
      <div style={{ fontFamily: T.serif, fontSize: 26, marginBottom: 6 }}>템플릿보기</div>
      <div style={{ fontSize: 14, color: T.sub, marginBottom: 22, lineHeight: 1.7 }}>영상에 넣을 수 있는 움직임 틀이에요. 마우스를 올리면 움직이고, 누르면 크게 봐요. 대화로 만들 때 번호로 말하면 돼요 — 예: "숫자는 1-2 로, 전환은 5-1 써 줘".<br />21~39번은 1~19번을 세련되게 다시 그린 새 판이에요 — 번호에 20을 더하면 돼요(1-2 → 21-2).<br />16~39번은 우리가 그린 것이에요. 누르면 프롬프트를 복사할 수 있어요.</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 24, position: "sticky", top: 0, background: T.bg, padding: "8px 0", zIndex: 2 }}>
        {[{ no: 0, title: "전체", n: SAMPLES.reduce((a, g) => a + g.items.length, 0) }, ...SAMPLES.map((g) => ({ no: g.no, title: `${g.no}. ${g.title}`, n: g.items.length }))].map((t) => (
          <button key={t.no} type="button" onClick={() => setKind(t.no)}
            style={{ border: `1px solid ${kind === t.no ? T.accent : T.line}`, background: kind === t.no ? T.accent : T.card, color: kind === t.no ? "#fff" : T.text, borderRadius: 999, padding: "6px 14px", fontSize: 13.5, cursor: "pointer", fontFamily: T.sans }}>
            {t.title} <span style={{ opacity: 0.7, fontSize: 12 }}>{t.n}</span>
          </button>
        ))}
      </div>
      {kind > 0 && list.some(({ s }) => s.promptColor) && <div style={{ marginBottom: 16 }}><ToneSwitch color={color} onChange={setColor} /></div>}
      {/* 전체는 제목 없이 한 판에 쭉, 종류를 고르면 그 종류만 (사장님 "전체는 전체로 보여줘") */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
        {list.slice(0, shown).map(({ s, kind: k }) => <SampleCard key={s.no} s={s} kind={k} color={color} onOpen={() => setBig(s)} />)}
      </div>
      {shown < list.length && <div ref={more} style={{ padding: "24px 0", textAlign: "center", color: T.dim, fontSize: 13 }}>더 불러오는 중… ({shown}/{list.length})</div>}
      {big && (
        <div onClick={() => setBig(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: big.prompt ? "min(960px, 90vw, 96vh)" : "min(1100px, 90vw)", maxHeight: "94vh", overflowY: "auto", background: T.card, borderRadius: 14 }}>
            <video src={sampleVideo(big, color)} autoPlay controls loop playsInline style={{ width: "100%", background: "#000", display: "block" }} />
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", fontSize: 15 }}>
              <b style={{ color: T.accent }}>{big.no}</b> {big.ko} <span style={{ fontSize: 12.5, color: T.dim }}>{big.use || big.name}</span>
              <span style={{ marginLeft: "auto" }}>{big.promptColor && <ToneSwitch color={color} onChange={setColor} />}</span>
              <button type="button" onClick={() => setBig(null)} style={{ ...btn(), padding: "4px 12px", fontSize: 13 }}>닫기</button>
            </div>
            {big.prompt && <SamplePrompt key={big.no} text={(color && big.promptColor) || big.prompt} />}
          </div>
        </div>
      )}
    </div>
  );
}

/** 프롬프트 — 그대로 복사해 어느 AI 에나 붙여 넣는다 (2026-12-26 사장님 "프롬프트도 다 정리해서 넣어놔야 함") */
function SamplePrompt({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  const copy = () => void navigator.clipboard.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); });
  return (
    <div style={{ borderTop: `1px solid ${T.line}`, padding: "12px 14px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
        <b style={{ fontSize: 14 }}>프롬프트</b>
        <button type="button" onClick={copy} style={{ ...btn(true), marginLeft: "auto", padding: "5px 14px", fontSize: 13 }}>{ok ? "복사했어요" : "프롬프트 복사"}</button>
      </div>
      <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.75, color: T.text, userSelect: "text" }}>{text}</div>
    </div>
  );
}

/* ── 설정 — 클로드처럼 가운데 창 하나: 왼쪽 분류 + 오른쪽 내용 (2026-12-19 사장님 "카테고리별로") ── */
type SetTab = "account" | "storage" | "ai" | "api" | "voice" | "power" | "screen" | "about";
const SET_TABS: { id: SetTab; icon: string; label: string; words: string }[] = [
  { id: "account", icon: "user", label: "계정", words: "회원 로그인 프로필 이름" },
  { id: "storage", icon: "folder", label: "저장 위치", words: "폴더 PC 드라이브 원드라이브 옮기기" },
  { id: "ai", icon: "spark", label: "AI 연결", words: "클로드 Claude Codex 챗GPT ChatGPT 제미나이 Gemini MCP 새 탭" },
  { id: "api", icon: "key", label: "API 연결", words: "API 키 제미나이 Gemini 챗GPT ChatGPT 클로드 Claude 이미지 동영상 음악" }, // 2026-12-25 사장님
  { id: "voice", icon: "mic", label: "AI 보이스 연결", words: "성우 목소리 일레븐랩스 ElevenLabs 타입캐스트 Typecast 키" }, // 2026-12-22 사장님
  { id: "power", icon: "bolt", label: "AI 성능·권한", words: "최고 성능 전체 권한 모델" },
  { id: "screen", icon: "palette", label: "화면 모드", words: "어두운 밝은 다크 라이트 편집기" },
  { id: "about", icon: "info", label: "정보", words: "버전 이름 앱" },
];
const SET_ICON: Record<string, React.ReactNode> = {
  spark: <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" />,
  bolt: <path d="M13 3.5 5.5 13.5H12l-1 7 7.5-10H12z" />,
  palette: <><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.8 0-.9.7-1.5 1.6-1.5h2.2a4 4 0 0 0 4-4c0-3.9-3.8-7-8.5-7z" /><circle cx="7.8" cy="11" r="1" /><circle cx="10.5" cy="7.6" r="1" /><circle cx="14.8" cy="7.8" r="1" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.8v.2" /></>,
  key: <><circle cx="8" cy="15.5" r="4" /><path d="M11 12.5 19.5 4M16 7.5l2.5 2.5" /></>,
  mic: <><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></>,
};

/* ── AI 보이스 연결 — 일레븐랩스·타입캐스트 회원 본인 키 (키는 이 PC 에만 잠가 둔다) ── */
type VoiceSvc = { status: () => Promise<{ has: boolean; masked: string; count: number }>; setKey: (k: string) => Promise<unknown>; clear: () => Promise<unknown> };
/* 내 API 키 — Gemini·ChatGPT·Claude (2026-12-25 사장님). 키는 본체(desktop ai/api.js)가 이 PC 에 잠가 두고, 화면은 "있음·끝 4자리"만 받는다 */
type AiKeyId = "gemini" | "chatgpt" | "claude";
type KeyId = "eleven" | "typecast" | AiKeyId;
type AiKeys = { list: () => Promise<{ id: string; keyHas?: boolean; keyMasked?: string }[]>; setKey?: (id: string, k: string) => Promise<unknown>; clearKey?: (id: string) => Promise<unknown> };
const aiKeySvc: Partial<Record<AiKeyId, VoiceSvc>> = {};
function voiceSvc(id: KeyId): VoiceSvc | null {
  if (id === "gemini" || id === "chatgpt" || id === "claude") {
    const ai = (window as unknown as { gongsilStudio?: { ai?: AiKeys } }).gongsilStudio?.ai;
    if (!ai?.setKey || !ai.clearKey) return null;
    return (aiKeySvc[id] ??= {
      status: async () => { const x = (await ai.list()).find((v) => v.id === id); return { has: Boolean(x?.keyHas), masked: x?.keyMasked || "", count: 0 }; },
      setKey: (k) => ai.setKey!(id, k),
      clear: () => ai.clearKey!(id),
    });
  }
  const v = (window as unknown as { gongsilStudio?: { video?: Record<string, VoiceSvc> } }).gongsilStudio?.video;
  return v?.[id] || null;
}
function VoiceKey({ id, name, desc, last }: { id: KeyId; name: string; desc: React.ReactNode; last?: boolean }) {
  const svc = voiceSvc(id);
  const [st, setSt] = useState<{ has: boolean; masked: string; count: number } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { void svc?.status().then(setSt).catch(() => {}); }, [svc]);
  const clean = (e: unknown) => String((e as Error)?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
  const save = async () => {
    if (!svc || !draft?.trim()) return;
    setBusy(true); setErr("");
    try { await svc.setKey(draft.trim()); setSt(await svc.status()); setDraft(null); } catch (e) { setErr(clean(e)); } finally { setBusy(false); }
  };
  const off = async () => { if (!svc || !window.confirm(`${name} 연결을 끊을까요? 이 PC 에 넣어 둔 키를 지워요.`)) return; await svc.clear(); setSt(await svc.status()); };
  return (
    <div style={{ padding: "14px 0", borderBottom: last ? 0 : `1px solid ${T.line}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14.5, color: T.text }}>{name}</div>
          <div style={{ fontSize: 12.5, color: T.sub, marginTop: 3, lineHeight: 1.6 }}>{desc}</div>
        </div>
        {!svc ? <span style={{ fontSize: 12.5, color: T.dim }}>데스크톱 앱에서</span>
          : st?.has ? <>
              <span style={{ fontSize: 12.5, color: "#15803d", whiteSpace: "nowrap" }}>● 연결됨 · {st.masked}{st.count ? ` · 성우 ${st.count}명` : ""}</span>
              <button type="button" style={btn()} onClick={() => setDraft("")}>키 바꾸기</button>
              <button type="button" style={btn()} onClick={() => void off()}>끊기</button>
            </>
          : draft === null && <button type="button" style={btn(true)} onClick={() => setDraft("")}>연결하기</button>}
      </div>
      {draft !== null && (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <input type="password" autoFocus autoComplete="off" spellCheck={false} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} placeholder="API 키 붙여넣기" style={{ ...field, flex: 1 }} />
          <button type="button" style={btn(true)} disabled={busy || !draft.trim()} onClick={() => void save()}>{busy ? "연결 중…" : "연결"}</button>
          <button type="button" style={btn()} disabled={busy} onClick={() => { setDraft(null); setErr(""); }}>취소</button>
        </div>
      )}
      {err && <div style={{ fontSize: 12.5, color: T.danger, marginTop: 8 }}>{err}</div>}
    </div>
  );
}
const KeyLink = ({ url }: { url: string }) => <a href={url} target="_blank" rel="noreferrer" style={{ color: T.accent }}>키 만들러 가기</a>;
function SetIcon({ name, size = 17 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0 }}>{SET_ICON[name] || NAV_ICON[name]}</svg>;
}
/** 설정 한 줄 — 왼쪽 이름·설명, 오른쪽 값·단추 (클로드 설정처럼 줄마다 가는 선) */
function Row({ name, desc, children, last }: { name: React.ReactNode; desc?: React.ReactNode; children?: React.ReactNode; last?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 0", borderBottom: last ? 0 : `1px solid ${T.line}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14.5, color: T.text }}>{name}</div>
        {desc && <div style={{ fontSize: 12.5, color: T.sub, marginTop: 3, lineHeight: 1.6 }}>{desc}</div>}
      </div>
      {children}
    </div>
  );
}
const H = ({ children }: { children: React.ReactNode }) => <div style={{ fontSize: 16, fontWeight: 600, color: T.text, margin: "0 0 6px" }}>{children}</div>;

function Settings({ onClose, first = "account" }: { onClose: () => void; first?: SetTab }) {
  const [tab, setTab] = useState<SetTab>(first);
  const member = useMember();
  const [find, setFind] = useState("");
  const [list, setList] = useState<AiConn[]>([]);
  const [picked, setPicked] = useState("");
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [st, setSt] = useState<AiSettings | null>(null);
  const [ver, setVer] = useState("");
  const [place, setPlace] = useState<{ root: string; projects: string; isDefault: boolean; oneDrive: boolean; freeGB: number } | null>(null);
  const [vTheme, setVTheme] = useStudioTheme(false, "video");
  const [pTheme, setPTheme] = useStudioTheme(false, "photo");
  useEffect(() => {
    void pcStore()?.info().then(setPlace);
    void desktop()?.ai?.settings?.().then(setSt);
    const gs = (window as unknown as { gongsilStudio?: { info?: () => Promise<{ version?: string }> } }).gongsilStudio;
    void gs?.info?.().then((x) => setVer(x?.version || "")).catch(() => {});
    void aiList().then(async (l) => {
      setList(l);
      setPicked(pickedAi());
      const d = desktop();
      if (d?.ai) {
        const f: Record<string, boolean> = {};
        for (const a of l.filter((x) => x.kind === "cli")) f[a.id] = await d.ai.detect(a).catch(() => false);
        setFound(f);
      }
    });
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const tabs = SET_TABS.filter((t) => (t.id !== "power" || st) && (!find.trim() || `${t.label} ${t.words}`.toLowerCase().includes(find.trim().toLowerCase())));
  const KIND: Record<string, string> = { cli: "PC 프로그램 (데스크톱 앱이 바로 실행)", mcp: "MCP", key: "내 키", newtab: "새 탭 (복사·붙여넣기)" };
  const seg = (val: string, set: (v: "dark" | "light") => void) => (
    <div style={{ display: "flex", padding: 3, borderRadius: 10, background: T.hover, gap: 3 }}>
      {([["dark", "어둡게"], ["light", "밝게"]] as const).map(([k, l]) => (
        <button key={k} type="button" onClick={() => set(k)} style={{ padding: "6px 14px", border: 0, borderRadius: 8, background: val === k ? T.card : "transparent", boxShadow: val === k ? "0 1px 2px rgba(0,0,0,.08)" : "none", color: val === k ? T.text : T.sub, fontSize: 13.5, fontFamily: T.sans, cursor: "pointer" }}>{l}</button>
      ))}
    </div>
  );

  let body: React.ReactNode = null;
  if (tab === "account") body = (
    <>
      <H>프로필</H>
      <Row name="회원" desc="공실뉴스 통합회원(구글·카카오·이메일)으로 로그인해요. 로그인하면 [내 공실 불러오기]를 쓸 수 있어요.">
        <span style={{ fontSize: 13.5, color: T.sub }}>{member ? `${member.name} · ${member.email}` : "로그인 전"}</span>
      </Row>
      {member && <Row name="등급" desc="공실뉴스와 같은 등급·포인트예요.">
        <span style={{ fontSize: 13.5, color: T.sub }}>{member.tierName} · {member.points.toLocaleString("ko-KR")}P</span>
      </Row>}
      {member
        ? <Row name="로그인" last><button type="button" style={btn()} onClick={() => void signOut()}>로그아웃</button></Row>
        : <div style={{ padding: "16px 0 4px" }}><LoginForm inline /></div>}
    </>
  );
  if (tab === "storage") body = (
    <>
      <H>저장 위치</H>
      {place ? (
        <>
          <Row name={<span style={{ wordBreak: "break-all" }}>{place.root}{place.isDefault && <span style={{ color: T.sub, fontSize: 12.5 }}> (기본 · 바탕화면)</span>}</span>}
            desc={<>프로젝트마다 <b style={{ color: T.text }}>프로젝트\날짜 제목</b> 폴더가 생기고, 대본·큐시트(project.json)와 넣은 사진·동영상·음악이 그 안에 파일로 저장돼요. 모두 이 PC 에만 있고 인터넷으로 보내지 않아요.{place.oneDrive && <span style={{ display: "block", color: T.danger }}>⚠ OneDrive 안이라 파일이 인터넷에 올라가요. 이 PC 에만 두려면 다른 곳으로 바꿔 주세요.</span>}</>}>
            <button type="button" style={btn()} onClick={() => void pcStore()?.open()}>폴더 열기</button>
          </Row>
          <Row name="남은 자리"><span style={{ fontSize: 13.5, color: T.sub }}>{place.freeGB}GB</span></Row>
          <Row name="저장 위치 바꾸기" desc="바꾸면 지금 폴더를 통째로 옮기고 앱을 다시 켜요. D 드라이브·외장하드도 돼요." last>
            <button type="button" style={btn(true)} onClick={() => void pcStore()?.choose().then(() => pcStore()?.info().then(setPlace))}>바꾸기</button>
          </Row>
        </>
      ) : <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.7 }}>웹에서는 이 브라우저 안에 저장돼요. 내 PC 폴더(기본 바탕화면)에 파일로 저장하려면 데스크톱 앱을 써 주세요.</div>}
    </>
  );
  if (tab === "ai") body = (
    <>
      <H>AI 연결</H>
      <div style={{ fontSize: 13, color: T.sub, marginBottom: 14, lineHeight: 1.7 }}>대본·큐시트를 만들 AI 를 고르세요. 포토편집의 AI 문구 쓰기·고치기는 이 PC 의 Claude Code(없으면 Codex)로 해요. 새 AI 는 <code style={{ background: T.hover, padding: "1px 5px", borderRadius: 4 }}>studio/ai</code> 폴더에 파일 하나를 넣으면 여기에 나와요. AI 없이 직접 써도 다 돼요.</div>
      {(["cli", "mcp", "newtab", "key"] as const).map((k) => {
        const g = list.filter((a) => a.kind === k);
        if (!g.length) return null;
        return (
          <div key={k} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12.5, color: T.dim, margin: "0 0 6px" }}>{KIND[k]}</div>
            {g.map((a) => {
              const usable = a.kind === "newtab" || canRun(a);
              return (
                <label key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: `1px solid ${picked === a.id ? T.accent : T.line}`, borderRadius: 12, background: T.card, marginBottom: 6, cursor: usable ? "pointer" : "default", opacity: usable ? 1 : 0.75 }}>
                  <input type="radio" name="ai" disabled={!usable} checked={picked === a.id} onChange={() => { setPicked(a.id); pickAi(a.id); }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, color: T.text }}>{a.name}</div>
                    {a.note && <div style={{ fontSize: 12.5, color: T.sub, marginTop: 2 }}>{a.note}</div>}
                  </div>
                  {a.kind === "cli" && <span style={{ fontSize: 12.5, color: found[a.id] ? "#15803d" : T.dim, whiteSpace: "nowrap" }}>{!desktop()?.ai ? "데스크톱 앱에서" : found[a.id] ? "● 연결됨" : "설치 안 됨"}</span>}
                  {a.kind === "mcp" && <span style={{ fontSize: 12.5, color: T.dim, whiteSpace: "nowrap" }}>준비 중</span>}
                </label>
              );
            })}
          </div>
        );
      })}
    </>
  );
  if (tab === "api") body = (
    <>
      <H>API 연결</H>
      <div style={{ fontSize: 13, color: T.sub, marginBottom: 6, lineHeight: 1.7 }}>편집기에서 AI 이미지·동영상·음악을 만들 때 쓰는 내 API 키예요.</div>
      <VoiceKey id="gemini" name="Gemini" desc={<>AI 이미지 · AI 동영상 · AI 음악 · Gemini 성우 · AI 편집. <KeyLink url="https://aistudio.google.com/apikey" /></>} />
      <VoiceKey id="chatgpt" name="ChatGPT" desc={<>AI 이미지 · AI 편집. <KeyLink url="https://platform.openai.com/api-keys" /></>} />
      <VoiceKey id="claude" name="Claude" desc={<>AI 편집 (그림은 못 그려요). <KeyLink url="https://platform.claude.com/settings/keys" /></>} last />
      <div style={{ fontSize: 12.5, color: T.sub, lineHeight: 1.7, padding: "10px 12px", borderRadius: 10, background: T.hover }}>키는 이 PC에만 잠가서 저장하고, 화면에는 끝 4자리만 보여요. 공실뉴스 서버로 보내지 않고 그 AI 회사에만 보내요. 요금은 회원님 계정에서 나가요.</div>
    </>
  );
  if (tab === "voice") body = (
    <>
      <H>AI 보이스 연결</H>
      <div style={{ fontSize: 13, color: T.sub, marginBottom: 6, lineHeight: 1.7 }}>성우 목소리를 만들 서비스를 연결하세요. 키는 이 PC 에만 잠가 두고 다른 곳으로 보내지 않아요. 요금은 회원 본인 계정에서 나가요. Gemini 성우는 [API 연결]의 Gemini 키로 바로 써요.</div>
      <VoiceKey id="eleven" name="일레븐랩스 (ElevenLabs)" desc={<>일레븐랩스 사이트 [Developers → API Keys]에서 키를 만들어 넣어 주세요. Text to Speech · Voices 읽기 권한을 켜면 내 성우 목록까지 불러와요.</>} />
      <VoiceKey id="typecast" name="타입캐스트 (Typecast)" desc={<>타입캐스트 사이트 [API 키]에서 만든 키를 넣어 주세요.</>} last />
    </>
  );
  if (tab === "power" && st) body = (
    <>
      <H>AI 성능·권한 <span style={{ fontSize: 12.5, fontWeight: 400, color: T.sub }}>· Claude Code·Codex</span></H>
      <div style={{ fontSize: 13, color: T.sub, marginBottom: 6, lineHeight: 1.7 }}>웹 검색·웹 페이지 읽기·자료 폴더 읽기는 늘 켜져 있어요. AI 가 최신 사실을 찾아 확인하고, 자료 폴더의 사진·문서를 직접 보고 써요.</div>
      {([
        ["best", "최고 성능", "가장 좋은 모델로, 깊게 생각해서 써요. 조금 더 오래 걸리고 구독 사용량을 더 써요."],
        ["full", "전체 권한 (고급)", "AI 가 확인 없이 이 PC 의 파일을 만들고 고치고 명령을 실행할 수 있어요. 켤 때 한 번 더 물어봐요. 내 PC 에서만 켜 주세요."],
      ] as const).map(([k, name, desc], i) => (
        <Row key={k} name={<span style={{ color: k === "full" && st.full ? T.danger : T.text }}>{name}</span>} desc={desc} last={i === 1}>
          <Switch on={st[k]} danger={k === "full"} onChange={(v) => void desktop()?.ai?.set?.({ [k]: v }).then(setSt)} />
        </Row>
      ))}
    </>
  );
  if (tab === "screen") body = (
    <>
      <H>화면 모드</H>
      <Row name="컷편집·텍스트편집 화면" desc="편집은 어두운 화면이 기본이에요. 녹화 창은 늘 어두워요.">{seg(vTheme, setVTheme)}</Row>
      <Row name="포토편집 화면" last>{seg(pTheme, setPTheme)}</Row>
    </>
  );
  if (tab === "about") body = (
    <>
      <H>정보</H>
      <Row name="이름" desc={<>바꾸려면 <code style={{ background: T.hover, padding: "1px 5px", borderRadius: 4 }}>studio/brand.json</code> 한 곳만 고쳐요.</>}><span style={{ fontSize: 13.5, color: T.sub }}>{BRAND.name}</span></Row>
      <Row name="버전" last><span style={{ fontSize: 13.5, color: T.sub }}>{ver ? `v${ver}` : "웹"}</span></Row>
    </>
  );

  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(20,18,14,0.35)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "min(1020px, 100%)", height: "min(800px, 100%)", background: T.card, borderRadius: 16, boxShadow: "0 20px 60px rgba(0,0,0,.18)", display: "flex", flexDirection: "column", overflow: "hidden", fontFamily: T.sans }}>
        <div style={{ display: "flex", alignItems: "center", padding: "14px 16px 12px 20px", borderBottom: `1px solid ${T.line}` }}>
          <div style={{ flex: 1, fontSize: 15, color: T.text }}>설정</div>
          <button type="button" onClick={onClose} title="닫기 (Esc)" style={{ width: 32, height: 32, border: 0, borderRadius: 8, background: "transparent", color: T.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
          <div style={{ width: 220, flexShrink: 0, padding: "14px 12px", borderRight: `1px solid ${T.line}`, overflowY: "auto" }}>
            <div style={{ position: "relative", marginBottom: 10 }}>
              <span style={{ position: "absolute", left: 10, top: 9, color: T.dim }}><SetIcon name="search" size={15} /></span>
              <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="검색" style={{ ...field, padding: "7px 10px 7px 32px", fontSize: 13.5, background: T.bg, border: `1px solid ${T.bg}` }} />
            </div>
            {tabs.map((t, i) => (
              <React.Fragment key={t.id}>
                {i > 0 && !find && (t.id === "screen") && <div style={{ height: 1, background: T.line, margin: "8px 10px" }} />}
                <button type="button" onClick={() => setTab(t.id)}
                  style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: 0, borderRadius: 8, background: tab === t.id ? T.hover : "transparent", color: tab === t.id ? T.text : T.sub, fontSize: 14, fontFamily: T.sans, cursor: "pointer", textAlign: "left", marginBottom: 2 }}>
                  <SetIcon name={t.icon} />{t.label}
                </button>
              </React.Fragment>
            ))}
            {!tabs.length && <div style={{ fontSize: 13, color: T.dim, padding: "6px 10px" }}>찾는 설정이 없어요</div>}
          </div>
          <div style={{ flex: 1, minWidth: 0, overflowY: "auto", padding: "22px 28px 28px" }}>{body}</div>
        </div>
      </div>
    </div>
  );
}
/** 켜기·끄기 — 클로드 설정의 둥근 스위치 */
function Switch({ on, onChange, danger }: { on: boolean; onChange: (v: boolean) => void; danger?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
      style={{ width: 38, height: 22, flexShrink: 0, padding: 2, border: 0, borderRadius: 999, background: on ? (danger ? T.danger : T.accent) : T.line, cursor: "pointer", display: "flex", justifyContent: on ? "flex-end" : "flex-start", transition: "background .15s" }}>
      <span style={{ width: 18, height: 18, borderRadius: 999, background: "#fff", boxShadow: "0 1px 2px rgba(0,0,0,.2)" }} />
    </button>
  );
}
