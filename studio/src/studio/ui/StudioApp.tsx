"use client";
/**
 * 새 studio 틀 — 클로드식 (계획서 2-5): 왼쪽 메뉴 + 가운데. 주소 ?v=화면&p=프로젝트&s=단계
 *  v: home · project · projects · assets · recipes · settings · photo · video
 */
import { useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BRAND } from "../brand";
import { deleteProject, getFile, getProject, initProjects, listProjects, newProject, onProjects, pcStore, saveProject, titleOf, type Project } from "../projects";
import { aiList, canRun, desktop, pickAi, pickedAi, type AiConn, type AiSettings } from "../ai";
import { PhotoEditor, VideoEditor } from "./Editors";
import { AppOnlyHost } from "@/components/admin/appOnly";
import StepBar, { STEPS } from "./StepBar";
import { StepCue, StepEdit, StepRecord, StepScript, StepSns, LayoutThumb } from "./Steps";
import { useRecipes } from "./useRecipes";
import LengthPick from "./LengthPick";
import { T, btn, field } from "./theme";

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
  const wide = v === "photo" || v === "video";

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
          <Nav wide={wide} icon="assets" label="내 자료" on={v === "assets"} onClick={() => go({ v: "assets" })} />
          <Nav wide={wide} icon="doc" label="MD지침서" on={v === "recipes"} onClick={() => go({ v: "recipes" })} />
          <div style={{ height: 8 }} />
          <Nav wide={wide} icon="photo" label="포토studio" on={v === "photo"} onClick={() => go({ v: "photo" })} />
          <Nav wide={wide} icon="video" label="동영상studio" on={v === "video"} onClick={() => go({ v: "video" })} />
        </nav>
        {!wide && searching && <div style={{ padding: "6px 12px" }}><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="프로젝트 찾기" style={{ ...field, padding: "7px 10px", fontSize: 13.5 }} /></div>}
        {!wide && (
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "10px 8px" }}>
            <div style={{ fontSize: 12, color: T.dim, padding: "4px 10px" }}>최근 프로젝트</div>
            {projects.filter((p) => !q || titleOf(p).includes(q) || p.script.includes(q)).slice(0, 30).map((p) => (
              <button key={p.id} type="button" onClick={() => go({ v: "project", p: p.id, s: p.step })}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", border: 0, borderRadius: 8, background: pid === p.id ? T.hover : "transparent", color: T.text, fontSize: 14, fontFamily: T.sans, cursor: "pointer", textAlign: "left" }}>
                <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(p)}</span>
                <span title={`${STEPS[p.step - 1]} 차례`} style={{ fontSize: 11.5, color: T.sub, border: `1px solid ${T.line}`, borderRadius: 999, padding: "0 6px" }}>{"①②③④⑤"[p.step - 1]}</span>
              </button>
            ))}
            {!projects.length && <div style={{ fontSize: 13, color: T.dim, padding: "6px 10px" }}>아직 없어요</div>}
          </div>
        )}
        {wide && <div style={{ flex: 1 }} />}
        <div style={{ padding: 8, borderTop: `1px solid ${T.line}` }}>
          <Account wide={wide} go={go} />
        </div>
      </aside>

      {/* 가운데 */}
      <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: wide ? "hidden" : "auto" }}>
        {v === "home" && <Home onStart={(p) => go({ v: "project", p: p.id, s: 1 })} />}
        {v === "project" && pid && (ready ? <ProjectView key={pid} id={pid} step={Number(sp.get("s")) || 0} go={go} /> : <div style={{ padding: 40, color: T.sub }}>내 PC 에서 프로젝트를 읽는 중…</div>)}
        {v === "projects" && <Projects list={projects} q={q} setQ={setQ} go={go} />}
        {v === "assets" && <Assets list={projects} go={go} />}
        {v === "recipes" && <Recipes />}
        {v === "settings" && <Settings />}
        {v === "photo" && <PhotoEditor />}
        {v === "video" && <VideoEditor />}
      </main>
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
  photo: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17.5 5-4.5 3.5 3 3-2.5 4.5 4" /></>,
  video: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="m10.5 9.2 4.3 2.8-4.3 2.8z" fill="currentColor" /></>,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" /></>,
};
/** 맨 아래 회원 칸 — 클로드처럼 누르면 위로 메뉴 (2026-12-19 사장님). 회원 로그인은 아직 없어 "로그인 전"으로만 (지어낸 이름 넣지 않음) */
function Account({ wide, go }: { wide: boolean; go: (q: Record<string, string | number | undefined>) => void }) {
  const [open, setOpen] = useState(false);
  const [ver, setVer] = useState("");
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
    { icon: "gear", label: "설정", on: () => go({ v: "settings" }) },
    ...(store ? [{ icon: "folder", label: "저장 폴더 열기", on: () => void store.open().catch(() => {}) }] : []),
    { icon: "doc", label: "MD지침서", on: () => go({ v: "recipes" }) },
    null,
    { icon: "user", label: "로그인", note: "준비중" },
  ];
  return (
    <div ref={box} style={{ position: "relative" }}>
      {open && (
        <div style={{ position: "absolute", left: 0, bottom: "calc(100% + 6px)", width: wide ? 240 : "100%", minWidth: 220, background: T.card, border: `1px solid ${T.line}`, borderRadius: 14, boxShadow: "0 10px 30px rgba(0,0,0,.12)", padding: 6, zIndex: 30 }}>
          <div style={{ padding: "8px 10px 6px", fontSize: 13, color: T.sub }}>로그인 전{ver ? ` · v${ver}` : ""}</div>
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
        {!wide && <><span style={{ flex: 1, textAlign: "left", whiteSpace: "nowrap" }}>로그인 전</span><span style={{ color: T.sub, fontSize: 12 }}>{open ? "▾" : "▴"}</span></>}
      </button>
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

/* ── 첫 화면 — 인사 · 단계 줄 · 큰 입력 칸 (계획서 2-5) ── */
function Home({ onStart }: { onStart: (p: Project) => void }) {
  const recipes = useRecipes();
  const [topic, setTopic] = useState("");
  const [recipe, setRecipe] = useState("");
  const [length, setLength] = useState("");
  const hello = useMemo(() => {
    const h = new Date().getHours();
    return h < 6 ? "늦은 밤이에요" : h < 12 ? "좋은 아침이에요" : h < 18 ? "좋은 오후예요" : "좋은 저녁이에요";
  }, []);
  const start = (o: Partial<Project> = {}) => onStart(newProject({ topic: topic.trim(), title: topic.trim().split("\n")[0].slice(0, 40), length: length.trim(), recipe: recipe || recipes[0]?.id || "", layout: (recipes.find((r) => r.id === (recipe || recipes[0]?.id))?.layout as Project["layout"]) || "", ...o }));
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
      <div style={{ width: "100%", maxWidth: 760 }}>
        <StepBar step={1} />
        <div style={{ fontFamily: T.serif, fontSize: 34, textAlign: "center", margin: "34px 0 22px" }}>✦ {hello}. 무엇에 대한 영상을 만들까요?</div>
        <div style={{ border: `1px solid ${T.line}`, borderRadius: 20, background: T.card, padding: "14px 16px 10px", boxShadow: "0 1px 2px rgba(0,0,0,.03)" }}>
          <textarea value={topic} onChange={(e) => setTopic(e.target.value)} rows={3} placeholder="주제나 하고 싶은 말을 적어 주세요"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && topic.trim()) { e.preventDefault(); start({ autoAi: true }); } }}
            style={{ width: "100%", border: 0, outline: "none", resize: "none", fontSize: 16, lineHeight: 1.6, fontFamily: T.sans, color: T.text, background: "transparent" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <select value={recipe || recipes[0]?.id || ""} onChange={(e) => setRecipe(e.target.value)} style={{ ...field, width: "auto", padding: "6px 10px", fontSize: 13.5, borderRadius: 999 }}>
              {recipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <LengthPick value={length} onChange={setLength} round />
            <div style={{ flex: 1 }} />
            {/* 주제를 쓰고 ① 직접 쓰기 · ② AI 초안 작성 (대본만 — 큐시트는 회원이 넘어가서) */}
            <button type="button" style={{ ...btn(), borderRadius: 999 }} onClick={() => start()}>직접 쓰기</button>
            <button type="button" style={{ ...btn(true), borderRadius: 999 }} disabled={!topic.trim()} onClick={() => start({ autoAi: true })}>✦ AI 초안 작성</button>
          </div>
        </div>
        {recipes.length > 0 && (
          <div style={{ marginTop: 34 }}>
            <div style={{ fontSize: 13, color: T.dim, marginBottom: 8, textAlign: "center" }}>영상 종류 (MD지침서)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
              {recipes.map((r) => {
                const on = (recipe || recipes[0]?.id) === r.id;
                return (
                  <button key={r.id} type="button" onClick={() => setRecipe(r.id)} style={{ padding: "12px 14px", borderRadius: 14, border: `1px solid ${on ? T.accent : T.line}`, background: on ? T.accentSoft : T.card, textAlign: "left", cursor: "pointer", fontFamily: T.sans }}>
                    <div style={{ fontSize: 14.5, fontWeight: 600, color: T.text }}>{r.name}</div>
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
  const s = step || p.step;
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
        <div style={{ fontSize: 14, color: T.sub, width: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(p)}{recipe ? ` · ${recipe.name}` : ""}</div>
        <div style={{ flex: 1 }}><StepBar step={s} done={p.done} onStep={toStep} slim /></div>
        <div style={{ width: 220, display: "flex", justifyContent: "flex-end" }}>
          {desktop()?.folder && (p.folder || p.dir) && <button type="button" title={p.folder || p.dir} onClick={() => void desktop()?.folder?.open((p.folder || p.dir)!)}
            style={{ ...btn(), padding: "4px 12px", fontSize: 13 }}>📁 폴더 열기</button>}
        </div>
      </div>
      <div style={{ maxWidth: s === 2 ? 1100 : 820, margin: "0 auto", padding: "26px 28px 60px" }}>
        {s === 1 && <StepScript {...props} />}
        {s === 2 && <StepCue {...props} />}
        {s === 3 && <StepRecord {...props} />}
        {s === 4 && <StepEdit {...props} />}
        {s === 5 && <StepSns {...props} />}
      </div>
    </div>
  );
}

/* ── 프로젝트 목록 ── */
function Projects({ list, q, setQ, go }: { list: Project[]; q: string; setQ: (s: string) => void; go: (q: Record<string, string | number | undefined>) => void }) {
  const shown = list.filter((p) => !q || titleOf(p).includes(q) || p.script.includes(q));
  // 여러 개 골라 한 번에 지우기 (2026-12-18 사장님) — 지운 프로젝트 폴더는 Windows 휴지통으로
  const [sel, setSel] = useState<string[]>([]);
  const picked = sel.filter((id) => shown.some((p) => p.id === id));
  const all = shown.length > 0 && picked.length === shown.length;
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const delPicked = () => {
    if (!picked.length || !window.confirm(`고른 프로젝트 ${picked.length}개를 지울까요?\n넣은 사진·동영상도 함께 휴지통으로 가요.`)) return;
    picked.forEach((id) => deleteProject(id));
    setSel([]);
  };
  const box = { width: 17, height: 17, accentColor: T.accent, cursor: "pointer", flexShrink: 0 } as const;
  return (
    <div style={{ maxWidth: 820, width: "100%", margin: "0 auto", padding: "30px 28px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <div style={{ fontFamily: T.serif, fontSize: 26, flex: 1 }}>프로젝트</div>
        <button type="button" style={btn(true)} onClick={() => go({})}>＋ 새로 만들기</button>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="찾기" style={{ ...field, marginBottom: 14 }} />
      {shown.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 4px 10px", minHeight: 34 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: T.sub, cursor: "pointer" }}>
            <input type="checkbox" checked={all} onChange={() => setSel(all ? [] : shown.map((p) => p.id))} style={box} />
            전체 선택{picked.length ? ` · ${picked.length}개 고름` : ""}
          </label>
          <div style={{ flex: 1 }} />
          {picked.length > 0 && <>
            <button type="button" style={{ ...btn(), padding: "5px 12px", fontSize: 13 }} onClick={() => setSel([])}>고르기 취소</button>
            <button type="button" style={{ ...btn(), padding: "5px 12px", fontSize: 13, color: "#b42318", borderColor: "#f3c2bd" }} onClick={delPicked}>고른 {picked.length}개 지우기</button>
          </>}
        </div>
      )}
      {shown.map((p) => (
        <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 4px", borderTop: `1px solid ${T.line}`, background: picked.includes(p.id) ? T.hover : undefined }}>
          <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} style={box} aria-label={`${titleOf(p)} 고르기`} />
          <button type="button" onClick={() => go({ v: "project", p: p.id, s: p.step })} style={{ flex: 1, border: 0, background: "none", textAlign: "left", cursor: "pointer", fontFamily: T.sans, padding: 0 }}>
            <div style={{ fontSize: 15.5, color: T.text }}>{titleOf(p)}</div>
            <div style={{ fontSize: 12.5, color: T.sub, marginTop: 3 }}>{STEPS[p.step - 1]} 차례 · {new Date(p.updatedAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
          </button>
          <button type="button" style={{ ...btn(), padding: "5px 10px", fontSize: 12.5, color: T.sub }} onClick={() => { if (window.confirm(`"${titleOf(p)}" 프로젝트를 지울까요? 넣은 사진·동영상도 함께 지워져요.`)) deleteProject(p.id); }}>지우기</button>
        </div>
      ))}
      {!shown.length && <div style={{ color: T.dim, fontSize: 14, padding: 20, textAlign: "center" }}>프로젝트가 없어요.</div>}
    </div>
  );
}

/* ── 내 자료 — 프로젝트마다 넣은 사진·동영상 ── */
function Assets({ list, go }: { list: Project[]; go: (q: Record<string, string | number | undefined>) => void }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const made: Record<string, string> = {};
    void Promise.all(list.flatMap((p) => p.files.map(async (f) => { const b = await getFile(p.id, f.slot).catch(() => null); if (b) made[`${p.id}:${f.slot}`] = URL.createObjectURL(b); }))).then(() => setUrls(made));
    return () => Object.values(made).forEach((u) => URL.revokeObjectURL(u));
  }, [list]);
  const all = list.flatMap((p) => p.files.map((f) => ({ p, f })));
  return (
    <div style={{ maxWidth: 1000, width: "100%", margin: "0 auto", padding: "30px 28px" }}>
      <div style={{ fontFamily: T.serif, fontSize: 26, marginBottom: 6 }}>내 자료</div>
      <div style={{ fontSize: 14, color: T.sub, marginBottom: 16 }}>프로젝트 큐시트에 넣은 사진·동영상이에요. 로고·화면구성 틀 모아 두기는 다음 판에서.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 12 }}>
        {all.map(({ p, f }) => {
          const u = urls[`${p.id}:${f.slot}`];
          return (
            <button key={`${p.id}:${f.slot}`} type="button" onClick={() => go({ v: "project", p: p.id, s: 2 })} style={{ border: `1px solid ${T.line}`, borderRadius: 12, overflow: "hidden", background: T.card, padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.sans }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {u ? (f.kind === "image" ? <img src={u} alt="" style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", display: "block" }} /> : <video src={u} muted style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", display: "block" }} />) : <div style={{ aspectRatio: "16/9", background: T.hover }} />}
              <div style={{ padding: "6px 8px", fontSize: 12.5 }}><div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: T.text }}>{f.name}</div><div style={{ color: T.dim, marginTop: 2 }}>{titleOf(p)}</div></div>
            </button>
          );
        })}
      </div>
      {!all.length && <div style={{ color: T.dim, fontSize: 14, padding: 20, textAlign: "center" }}>아직 넣은 자료가 없어요.</div>}
    </div>
  );
}

/* ── 레시피 — MD 하나 = 영상 종류 하나 (계획서 2-9) ── */
function Recipes() {
  const recipes = useRecipes();
  const [open, setOpen] = useState("");
  return (
    <div style={{ maxWidth: 820, width: "100%", margin: "0 auto", padding: "30px 28px" }}>
      <div style={{ fontFamily: T.serif, fontSize: 26, marginBottom: 6 }}>MD지침서</div>
      <div style={{ fontSize: 14, color: T.sub, marginBottom: 18, lineHeight: 1.7 }}>영상 종류마다 MD 한 장이에요. AI는 이 규칙대로 대본·큐시트·편집·SNS 를 만들어요.<br />새 종류는 <code style={{ background: T.hover, padding: "1px 5px", borderRadius: 4 }}>studio/recipes</code> 폴더에 MD 를 하나 넣으면 생겨요 (쓰는 법: README.md).</div>
      {recipes.map((r) => (
        <div key={r.id} style={{ border: `1px solid ${T.line}`, borderRadius: 14, background: T.card, marginBottom: 10 }}>
          <button type="button" onClick={() => setOpen(open === r.id ? "" : r.id)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", border: 0, background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.sans }}>
            <div style={{ width: 90 }}><LayoutThumb id={r.layout} /></div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15.5, fontWeight: 600, color: T.text }}>{r.name} <span style={{ fontSize: 12, color: T.dim, fontWeight: 400 }}>v{r.version} · {r.file}</span></div>
              <div style={{ fontSize: 13, color: T.sub, marginTop: 3 }}>{r.desc}</div>
            </div>
            <span style={{ color: T.dim }}>{open === r.id ? "▾" : "▸"}</span>
          </button>
          {open === r.id && (
            <div style={{ padding: "0 16px 14px" }}>
              {Object.entries(r.sections).map(([k, s]) => (
                <div key={k} style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{k}</div>
                  <div style={{ fontSize: 13, color: T.sub, whiteSpace: "pre-wrap", lineHeight: 1.7, marginTop: 4 }}>{s}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ── 설정 — AI 연결 (파일 하나 = AI 하나, 계획서 2-11) ── */
function Settings() {
  const [list, setList] = useState<AiConn[]>([]);
  const [picked, setPicked] = useState("");
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [st, setSt] = useState<AiSettings | null>(null);
  const [place, setPlace] = useState<{ root: string; projects: string; isDefault: boolean; oneDrive: boolean; freeGB: number } | null>(null);
  useEffect(() => {
    void pcStore()?.info().then(setPlace);
    void desktop()?.ai?.settings?.().then(setSt);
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
  const KIND: Record<string, string> = { cli: "PC 프로그램 (데스크톱 앱이 바로 실행)", mcp: "MCP", key: "내 키", newtab: "새 탭 (복사·붙여넣기)" };
  return (
    <div style={{ maxWidth: 820, width: "100%", margin: "0 auto", padding: "30px 28px" }}>
      <div style={{ fontFamily: T.serif, fontSize: 26, marginBottom: 6 }}>설정</div>
      <div style={{ fontSize: 16, fontWeight: 600, margin: "18px 0 6px" }}>저장 위치</div>
      {place ? (
        <div style={{ padding: "12px 14px", border: `1px solid ${T.line}`, borderRadius: 12, background: T.card }}>
          <div style={{ fontSize: 14.5, color: T.text, wordBreak: "break-all" }}>{place.root}{place.isDefault && <span style={{ color: T.sub, fontSize: 12.5 }}> (기본 · 바탕화면)</span>}</div>
          <div style={{ fontSize: 13, color: T.sub, marginTop: 4, lineHeight: 1.7 }}>
            프로젝트마다 <b style={{ color: T.text }}>프로젝트\날짜 제목</b> 폴더가 생기고, 대본·큐시트(project.json)와 넣은 사진·동영상·음악이 그 안에 파일로 저장돼요. 모두 이 PC 에만 있고 인터넷으로 보내지 않아요. 남은 자리 {place.freeGB}GB.
            {place.oneDrive && <div style={{ color: T.danger }}>⚠ OneDrive 안이라 파일이 인터넷에 올라가요. 이 PC 에만 두려면 다른 곳으로 바꿔 주세요.</div>}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button type="button" style={btn()} onClick={() => void pcStore()?.open()}>폴더 열기</button>
            <button type="button" style={btn(true)} onClick={() => void pcStore()?.choose().then(() => pcStore()?.info().then(setPlace))}>저장 위치 바꾸기</button>
          </div>
          <div style={{ fontSize: 12.5, color: T.dim, marginTop: 8 }}>바꾸면 지금 폴더를 통째로 옮기고 앱을 다시 켜요. D 드라이브·외장하드도 돼요.</div>
        </div>
      ) : (
        <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.7 }}>웹에서는 이 브라우저 안에 저장돼요. 내 PC 폴더(기본 바탕화면)에 파일로 저장하려면 데스크톱 앱을 써 주세요.</div>
      )}
      <div style={{ fontSize: 16, fontWeight: 600, margin: "18px 0 6px" }}>AI 연결</div>
      <div style={{ fontSize: 13.5, color: T.sub, marginBottom: 12, lineHeight: 1.7 }}>대본·큐시트·SNS 글을 만들 AI 를 고르세요. 새 AI 는 <code style={{ background: T.hover, padding: "1px 5px", borderRadius: 4 }}>studio/ai</code> 폴더에 파일 하나를 넣으면 여기에 나와요. AI 없이 직접 써도 다 돼요.</div>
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
                  {a.kind === "cli" && <span style={{ fontSize: 12.5, color: found[a.id] ? "#15803d" : T.dim }}>{!desktop()?.ai ? "데스크톱 앱에서" : found[a.id] ? "● 연결됨" : "설치 안 됨"}</span>}
                  {a.kind === "mcp" && <span style={{ fontSize: 12.5, color: T.dim }}>준비 중</span>}
                </label>
              );
            })}
          </div>
        );
      })}
      {st && (
        <>
          <div style={{ fontSize: 16, fontWeight: 600, margin: "24px 0 6px" }}>AI 성능·권한 <span style={{ fontSize: 12.5, fontWeight: 400, color: T.sub }}>· Claude Code·Codex</span></div>
          <div style={{ fontSize: 13.5, color: T.sub, marginBottom: 10, lineHeight: 1.7 }}>웹 검색·웹 페이지 읽기·자료 폴더 읽기는 늘 켜져 있어요. AI 가 최신 사실을 찾아 확인하고, 자료 폴더의 사진·문서를 직접 보고 써요.</div>
          {([
            ["best", "최고 성능", "가장 좋은 모델로, 깊게 생각해서 써요. 조금 더 오래 걸리고 구독 사용량을 더 써요."],
            ["full", "전체 권한 (고급)", "AI 가 확인 없이 이 PC 의 파일을 만들고 고치고 명령을 실행할 수 있어요. 켤 때 한 번 더 물어봐요. 내 PC 에서만 켜 주세요."],
          ] as const).map(([k, name, desc]) => (
            <label key={k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: `1px solid ${st[k] ? (k === "full" ? T.danger : T.accent) : T.line}`, borderRadius: 12, background: T.card, marginBottom: 6, cursor: "pointer" }}>
              <input type="checkbox" checked={st[k]} onChange={(e) => void desktop()?.ai?.set?.({ [k]: e.target.checked }).then(setSt)} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14.5, color: k === "full" && st.full ? T.danger : T.text }}>{name}</div>
                <div style={{ fontSize: 12.5, color: T.sub, marginTop: 2 }}>{desc}</div>
              </div>
            </label>
          ))}
        </>
      )}
      <div style={{ fontSize: 16, fontWeight: 600, margin: "24px 0 6px" }}>이름</div>
      <div style={{ fontSize: 13.5, color: T.sub, lineHeight: 1.7 }}>지금 이름: <b style={{ color: T.text }}>{BRAND.name}</b> — <code style={{ background: T.hover, padding: "1px 5px", borderRadius: 4 }}>studio/brand.json</code> 한 곳에서 바꿔요.</div>
    </div>
  );
}
