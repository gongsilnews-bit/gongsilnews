"use client";

// [조정] 기본 · HSL · 곡선 · 컬러 휠 · 마스크 / [AI 스타일] (2026-12-25 사장님, 캡컷 [조정]) — 계산은 grade.ts · styleFx.ts
import React, { useEffect, useRef, useState } from "react";
import { C, FONT, Icon } from "./ui";
import { KeyBtns, Num, rowS, lab, Slim } from "./TimelineProps";
import { btn, CheckSec, GRID, None, Pill, ResetBtn, Tile, Toggle } from "./VideoProps";
import { FxPic } from "./ClipProps";
import { setFxEdit } from "./FxView";
import { loadPeople } from "./aiFx";
import { FILTERS } from "./timeline";
import { HAIRS, type ClipFx } from "./clipFx";
import { STYLES, type StyleCat } from "./styleFx";
import { ADJ_KEYS, autoOf, BANDS, ccOf, curveTable, gradeFn, HSL_KEYS, parseCube, rgbWheel, statOf, val, wheelRgb, WHEELS, type CurveId, type Grade, type GradeSec, type Lut3, type WheelId } from "./grade";

export type AdjUi = {
  id: string; g: Grade; set: (g: Grade, first: boolean) => void; tau: number | null; onSeek: (t: number) => void;
  /** 이 화면 원본 색 (여러 곳에서 모은 점) · 한 점의 색 */
  grab: () => Promise<Uint8ClampedArray>; colorAt: (u: number, v: number) => Promise<number[]>;
  /** 색상 맞춤 — 완성 화면 한 장 */
  frame: (t: number) => Promise<HTMLCanvasElement>; total: number; now: number;
  luts: Record<string, Lut3>; addLut: (l: Lut3) => string; onAll: () => void; say: (t: string) => void;
};
const TRACK: Record<string, string> = { temp: "linear-gradient(90deg,#2a4bff,#8a8a80,#f2d21b)", tint: "linear-gradient(90deg,#1fa02a,#8a8a8a,#e02be0)", sat: "linear-gradient(90deg,#55555a,#e01818)" };
const NAMES: Record<string, string> = { temp: "온도", tint: "색조", sat: "채도", exp: "노출", con: "대비", hi: "하이라이트", sh: "그림자", wh: "화이트", bl: "블랙", lum: "휘도", sharp: "선명하게", clar: "선명도", grain: "입자", fade: "페이드", vig: "비네트" };
const POS = ["sharp", "clar", "grain", "fade"];
const clean = <T extends object>(o: T): T | undefined => { const e = Object.entries(o).filter(([, v]) => v !== undefined); return e.length ? (Object.fromEntries(e) as T) : undefined; };
const near = (a: number, b: number) => Math.abs(a - b) < 0.03;

/** 값 하나 고치기 — 키프레임이 있으면 이 시각 점을 */
const withVal = (g: Grade, k: string, x: number, tau: number | null): Grade => {
  const q = g.kf?.[k];
  if (q?.length) { if (tau === null) return g; return { ...g, kf: { ...g.kf, [k]: [...q.filter((z) => !near(z[0], tau)), [+tau.toFixed(3), x] as [number, number]].sort((a, b) => a[0] - b[0]) } }; }
  return { ...g, v: { ...g.v, [k]: x } };
};
const without = (g: Grade, ks: string[]): Grade => ({ ...g, v: clean(Object.fromEntries(Object.entries(g.v || {}).filter(([k]) => !ks.includes(k)))), kf: clean(Object.fromEntries(Object.entries(g.kf || {}).filter(([k]) => !ks.includes(k)))) });
/** ‹ ◇ › — 막대 여러 개를 한꺼번에도 */
function Keys({ u, ks }: { u: AdjUi; ks: string[] }) {
  const { g, tau } = u, ts = [...new Set(ks.flatMap((k) => (g.kf?.[k] || []).map((z) => z[0])))].sort((a, b) => a - b), at = tau !== null && ks.every((k) => g.kf?.[k]?.some((z) => near(z[0], tau)));
  const flip = () => {
    if (tau === null) return;
    let n = g;
    for (const k of ks) {
      const q = g.kf?.[k] || [], v = val(g, k, tau), z = at ? q.filter((x) => !near(x[0], tau)) : [...q.filter((x) => !near(x[0], tau)), [+tau.toFixed(3), +v.toFixed(2)] as [number, number]].sort((a, b) => a[0] - b[0]);
      n = { ...n, kf: clean({ ...n.kf, [k]: z.length ? z : undefined } as Record<string, [number, number][]>), ...(z.length ? {} : { v: { ...n.v, [k]: v } }) };
    }
    u.set(n, true);
  };
  return <KeyBtns noReset any={ts.length > 0} at={at} can={tau !== null} onReset={() => undefined} onToggle={flip}
    onPrev={() => { const t = [...ts].reverse().find((x) => x < (tau ?? 0) - 0.03); if (t !== undefined) u.onSeek(t); }} onNext={() => { const t = ts.find((x) => x > (tau ?? 0) + 0.03); if (t !== undefined) u.onSeek(t); }} />;
}
function Row({ u, k, label, min = -100, max = 100, track }: { u: AdjUi; k: string; label: string; min?: number; max?: number; track?: string }) {
  const v = Math.round(val(u.g, k, u.tau ?? 0)), put = (x: number, f: boolean) => u.set(withVal(u.g, k, x, u.tau), f);
  return (
    <div data-adj={k} style={{ ...rowS, gap: 6 }}>
      <span title="두 번 누르면 처음 값" onDoubleClick={() => u.set(without(u.g, [k]), true)} style={{ ...lab, width: 66 }}>{label}</span>
      <span style={{ position: "relative", flex: 1, minWidth: 40, display: "flex", alignItems: "center" }}>
        {track && <span style={{ position: "absolute", left: 0, right: 0, height: 3, borderRadius: 2, background: track, pointerEvents: "none" }} />}
        <span className={track ? "gsv-tr" : undefined} style={{ position: "relative", display: "flex", flex: 1 }}><Slim value={v} min={min} max={max} step={1} onChange={put} /></span>
      </span>
      <Num value={v} min={min} max={max} width={34} onChange={put} />
      <Keys u={u} ks={[k]} />
    </div>
  );
}
const sub = (t: string) => <div style={{ margin: "10px 0 2px", paddingBottom: 6, borderBottom: `1px solid ${C.line}`, fontSize: 12.5, color: C.dim }}>{t}</div>;
const Drop = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
  <button type="button" data-drop="" title="화면에서 색 고르기" onClick={onClick} style={{ width: 28, height: 28, padding: 0, border: 0, borderRadius: 14, background: on ? C.sel : "#3a3a40", color: on ? "#111" : C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"><path d="M9.2 4.2l2.6 2.6M8 5.4L3 10.4V13h2.6l5-5M10.4 3l1-1a1.8 1.8 0 012.6 2.6l-1 1z" /></svg>
  </button>
);
/** 화면에서 한 곳 누르기 */
function usePick(u: AdjUi, onPick: (c: number[], who: string) => void) {
  const [who, setWho] = useState("");
  useEffect(() => { setFxEdit(who ? { id: u.id, kind: "point", onPoint: (x, y) => { setWho(""); u.colorAt(Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))).then((c) => onPick(c, who), (e) => u.say(String((e as Error)?.message || e))); } } : null); });
  useEffect(() => () => setFxEdit(null), []);
  return [who, setWho] as const;
}

/* ── 사전 설정 · 전체 적용 ── */
type Preset = { name: string; g: Grade };
const PK = "studioVideo.gradePreset.v1";
const readP = (): Preset[] => { try { const v = JSON.parse(localStorage.getItem(PK) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
function Foot({ u, onSaved }: { u: AdjUi; onSaved?: () => void }) {
  const save = () => {
    const { mask: _m, more: _o, kf: _k, ...g } = u.g; void _m; void _o; void _k;
    if (!Object.keys(g).length) return u.say("고친 값이 없어요");
    const l = readP(); try { localStorage.setItem(PK, JSON.stringify([...l, { name: `내 설정 ${l.length + 1}`, g }])); u.say("사전 설정으로 저장했어요. [기본] 맨 아래에 있어요"); onSaved?.(); } catch { u.say("저장하지 못했어요"); }
  };
  return (
    <div style={{ position: "sticky", bottom: 0, display: "flex", justifyContent: "flex-end", gap: 8, padding: "10px 16px", background: C.panel, borderTop: `1px solid ${C.line}`, zIndex: 3 }}>
      <button type="button" data-adjsave="" onClick={save} style={{ ...btn, background: C.sel, color: "#111", fontWeight: 700 }}>사전 설정으로 저장</button>
      <button type="button" data-adjall="" onClick={u.onAll} style={btn}>전체 적용</button>
    </div>
  );
}
/** 자동 조정·색 보정·색상 맞춤 값을 이 화면에 맞게 다시 잰다 (다른 클립 설정을 옮길 때) */
export async function refit(g: Grade, grab: () => Promise<Uint8ClampedArray>): Promise<Grade> {
  if (!g.auto && !g.cc && !g.match) return g;
  const d = await grab();
  return { ...g, ...(g.auto ? { auto: autoOf(d) } : {}), ...(g.cc ? { cc: ccOf(d) } : {}), ...(g.match ? { match: { ...g.match, s: statOf(d) } } : {}) };
}

/* ── 기본 ── */
export function AdjBasic({ u }: { u: AdjUi }) {
  const { g, set } = u, [busy, setBusy] = useState(""), [dlg, setDlg] = useState(false), [list, setList] = useState<Preset[]>([]), [open, setOpen] = useState<Partial<Record<GradeSec, boolean>>>({}), file = useRef<HTMLInputElement>(null), last = useRef(u);
  useEffect(() => { last.current = u; });
  useEffect(() => { setList(readP()); }, []);
  const offed = (s: GradeSec, v: boolean): Grade["off"] => clean({ ...g.off, [s]: v ? 1 : undefined } as NonNullable<Grade["off"]>);
  const measure = async (s: "auto" | "cc") => { setBusy(s); try { const d = await u.grab(), n = last.current; n.set({ ...n.g, off: clean({ ...n.g.off, [s]: undefined } as NonNullable<Grade["off"]>), [s]: s === "auto" ? autoOf(d) : ccOf(d) }, true); } catch (e) { u.say(String((e as Error)?.message || e)); } setBusy(""); };
  const tog = (s: "auto" | "cc") => { if (busy) return; if (g[s]) set({ ...g, off: offed(s, !g.off?.[s]) }, true); else void measure(s); };
  const wait = (s: string) => (busy === s ? <span style={{ fontSize: 12, color: C.dim }}>색을 재는 중</span> : null);
  const luts: [string, string][] = [["", "없음"], ...FILTERS.map((f) => [`f:${f.id}`, f.label] as [string, string]), ...Object.entries(u.luts).map(([id, l]) => [id, l.name] as [string, string]), ["+", "LUT 파일 가져오기 (.cube)"]];
  const lutOn = Boolean(g.lut && !g.off?.lut) || Boolean(open.lut), adjOn = !g.off?.adj, matchOn = Boolean(g.match && !g.off?.match) || Boolean(open.match);
  return (
    <>
      <style>{`.gsv-tr .gsv-slim::-webkit-slider-runnable-track{background:transparent}`}</style>
      <CheckSec k="g-auto" title="자동 조정" on={Boolean(g.auto && !g.off?.auto)} right={<>{wait("auto")}<Keys u={u} ks={["autoK"]} /></>} onToggle={() => tog("auto")} onReset={() => set(without(g, ["autoK"]), true)}><Row u={u} k="autoK" label="강도" min={0} /></CheckSec>
      <CheckSec k="g-match" title="색상 맞춤" on={matchOn} right={<Keys u={u} ks={["matchK"]} />} onToggle={() => { setOpen({ ...open, match: !matchOn }); if (g.match) set({ ...g, off: offed("match", matchOn) }, true); }} onReset={() => set({ ...without(g, ["matchK"]), match: undefined }, true)}>
        <div style={{ fontSize: 12.5, color: C.sub, marginBottom: 8 }}>프레임을 선택하거나 이미지를 가져오세요.</div>
        <button type="button" data-match="" onClick={() => setDlg(true)} style={{ width: 64, height: 64, padding: 0, border: 0, borderRadius: 6, background: "#3a3a40", color: C.sub, cursor: "pointer", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>{g.match ? <img src={g.match.img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Icon name="plus" size={26} />}</button>
        <div style={{ opacity: g.match ? 1 : 0.4, pointerEvents: g.match ? "auto" : "none" }}><Row u={u} k="matchK" label="강도" min={0} /></div>
      </CheckSec>
      <CheckSec k="g-cc" title="색 보정" on={Boolean(g.cc && !g.off?.cc)} right={<>{wait("cc")}<Keys u={u} ks={["ccK"]} /></>} onToggle={() => tog("cc")} onReset={() => set(without(g, ["ccK"]), true)}><Row u={u} k="ccK" label="강도" min={0} /></CheckSec>
      <CheckSec k="g-lut" title="LUT" on={lutOn} right={<Keys u={u} ks={["lutK"]} />} onToggle={() => { setOpen({ ...open, lut: !lutOn }); if (g.lut) set({ ...g, off: offed("lut", lutOn) }, true); }} onReset={() => set({ ...without(g, ["lutK"]), lut: undefined, safe: undefined }, true)}>
        <div style={rowS}><span style={lab}>이름</span>
          <select data-sel="lut" value={g.lut || ""} onChange={(e) => { const v = e.target.value; if (v === "+") return file.current?.click(); set({ ...g, lut: v || undefined, off: offed("lut", false) }, true); }} style={{ flex: 1, minWidth: 0, height: 30, padding: "0 8px", border: 0, borderRadius: 5, background: "#2a2a2e", color: C.text, fontSize: 12.5, fontFamily: FONT }}>{luts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          <input ref={file} type="file" accept=".cube" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; void f.text().then((t) => { const id = u.addLut(parseCube(t, f.name.replace(/\.cube$/i, ""))); const n = last.current; n.set({ ...n.g, lut: id, off: clean({ ...n.g.off, lut: undefined } as NonNullable<Grade["off"]>) }, false); }).catch((er) => u.say(String(er?.message || er))); }} />
        </div>
        <div style={{ opacity: g.lut ? 1 : 0.4, pointerEvents: g.lut ? "auto" : "none" }}><Row u={u} k="lutK" label="강도" min={0} />
          <div style={rowS}><span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 12.5, color: C.text }}>피부 톤 보호</span><span style={{ fontSize: 11.5, color: C.dim }}>켜면 피부톤이 자연스러워집니다.</span></span><Toggle k="lut-safe" on={Boolean(g.safe)} onClick={() => set({ ...g, safe: !g.safe || undefined }, true)} /></div>
        </div>
      </CheckSec>
      <CheckSec k="g-adj" title="조정" on={adjOn} right={<Keys u={u} ks={ADJ_KEYS} />} onToggle={() => set({ ...g, off: offed("adj", adjOn) }, true)} onReset={() => set(without(g, ADJ_KEYS), true)}>
        {sub("색상")}{ADJ_KEYS.slice(0, 3).map((k) => <Row key={k} u={u} k={k} label={NAMES[k]} track={TRACK[k]} />)}
        {sub("명도")}{ADJ_KEYS.slice(3, 10).map((k) => <Row key={k} u={u} k={k} label={NAMES[k]} />)}
        {sub("편집효과")}{ADJ_KEYS.slice(10).map((k) => <Row key={k} u={u} k={k} label={NAMES[k]} min={POS.includes(k) ? 0 : -100} />)}
      </CheckSec>
      {list.length > 0 && <div style={{ padding: "14px 16px" }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 6 }}>내 사전 설정</div>
        {list.map((x, i) => <div key={i} style={{ ...rowS, gap: 6 }}>
          <button type="button" data-gpreset={i} onClick={() => void refit(x.g, u.grab).then((n) => last.current.set({ ...n, mask: last.current.g.mask, more: last.current.g.more }, true), (e) => u.say(String(e?.message || e)))} style={{ ...btn, flex: 1, textAlign: "left", background: "#2a2a2e" }}>{x.name}</button>
          <button type="button" title="지우기" onClick={() => { const l = list.filter((_, j) => j !== i); setList(l); try { localStorage.setItem(PK, JSON.stringify(l)); } catch { /* */ } }} style={{ ...btn, padding: "0 10px" }}>×</button>
        </div>)}
      </div>}
      <Foot u={u} onSaved={() => setList(readP())} />
      {dlg && <MatchDlg u={u} onClose={() => setDlg(false)} onOk={async (cv) => {
        setDlg(false);
        const w = 160, h = Math.max(2, Math.round((w * cv.height) / cv.width)), c = document.createElement("canvas"); c.width = w; c.height = h; const q = c.getContext("2d")!; q.drawImage(cv, 0, 0, w, h);
        try { const s = statOf(await u.grab()), n = last.current; n.set({ ...n.g, off: clean({ ...n.g.off, match: undefined } as NonNullable<Grade["off"]>), match: { s, r: statOf(q.getImageData(0, 0, w, h).data), img: c.toDataURL("image/jpeg", 0.8) } }, true); } catch (e) { u.say(String((e as Error)?.message || e)); }
      }} />}
    </>
  );
}
/** 소스 프레임 선택 */
function MatchDlg({ u, onClose, onOk }: { u: AdjUi; onClose: () => void; onOk: (c: HTMLCanvasElement) => void }) {
  const [tab, setTab] = useState<"video" | "local">("video"), [t, setT] = useState(Math.min(u.now, Math.max(0, u.total - 0.05))), [pic, setPic] = useState<HTMLCanvasElement | null>(null), [err, setErr] = useState(""), [th, setTh] = useState<string[]>([]);
  const view = useRef<HTMLCanvasElement>(null), file = useRef<HTMLInputElement>(null), bar = useRef<HTMLDivElement>(null), api = useRef(u), job = useRef<Promise<unknown>>(Promise.resolve()), want = useRef(0);
  const ask = (x: number) => { const q = job.current.then(() => api.current.frame(x)); job.current = q.catch(() => undefined); return q; };
  useEffect(() => {
    if (tab !== "video") return;
    const n = ++want.current, tm = setTimeout(() => { void job.current.then(() => { if (want.current !== n) return; ask(t).then((c) => { if (want.current === n) { setErr(""); setPic(c); } }, (e) => setErr(String(e?.message || e))); }); }, 60);
    return () => clearTimeout(tm);
  }, [t, tab]);
  useEffect(() => { // 아래 띠 — 화면을 다 보여 준 뒤 하나씩
    let on = true;
    void (async () => { await new Promise((r) => setTimeout(r, 400)); for (let i = 0; i < 8 && on; i++) { const c = await ask(((i + 0.5) / 8) * api.current.total).catch(() => null); if (!c || !on) continue; const s = document.createElement("canvas"); s.width = 120; s.height = Math.round((120 * c.height) / c.width); s.getContext("2d")!.drawImage(c, 0, 0, s.width, s.height); const d = s.toDataURL("image/jpeg", 0.7); setTh((l) => { const n = [...l]; n[i] = d; return n; }); } })();
    return () => { on = false; };
  }, []);
  useEffect(() => { const v = view.current; if (v && pic) { v.width = pic.width; v.height = pic.height; v.getContext("2d")!.drawImage(pic, 0, 0); } }, [pic, tab]);
  const drag = (e: React.PointerEvent) => { const mv = (x: { clientX: number }) => { const b = bar.current!.getBoundingClientRect(); setT(Math.max(0, Math.min(u.total - 0.05, ((x.clientX - b.left) / b.width) * u.total))); }; mv(e); const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); };
  const seg = (k: "video" | "local", s: string) => <button type="button" data-mtab={k} onClick={() => { setPic(null); setErr(""); setTab(k); if (k === "local") file.current?.click(); }} style={{ ...btn, borderRadius: 4, background: tab === k ? "#4a4a50" : "transparent" }}>{s}</button>;
  return (
    <div data-matchdlg="" style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(0,0,0,.55)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, color: C.text }} onKeyDown={(e) => e.stopPropagation()}>
      <div style={{ width: 640, maxWidth: "94vw", maxHeight: "94vh", overflow: "auto", borderRadius: 10, background: "#242428", border: `1px solid ${C.line2}` }}>
        <div style={{ padding: "12px 16px", fontSize: 13.5, fontWeight: 700, borderBottom: `1px solid ${C.line}` }}>소스 프레임 선택</div>
        <div style={{ padding: 16 }}>
          <div style={{ height: 330, display: "flex", alignItems: "center", justifyContent: "center", background: "#141416", borderRadius: 6, color: C.dim, fontSize: 13 }}>
            {pic ? <canvas ref={view} style={{ maxWidth: "100%", maxHeight: "100%" }} /> : err || (tab === "video" ? "화면을 불러오는 중" : <button type="button" onClick={() => file.current?.click()} style={btn}>이미지 가져오기</button>)}
          </div>
          <div style={{ display: "flex", justifyContent: "center", margin: "12px 0" }}><span style={{ display: "inline-flex", background: "#1a1a1d", borderRadius: 5 }}>{seg("video", "동영상에서 선택")}{seg("local", "로컬")}</span></div>
          <input ref={file} data-matchfile="" type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; createImageBitmap(f).then((b) => { const k = Math.min(1, 1280 / b.width), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height); setTab("local"); setPic(c); }, () => setErr("이미지를 열지 못했어요")); }} />
          {tab === "video" && <>
            <div ref={bar} onPointerDown={drag} style={{ position: "relative", height: 46, display: "flex", background: "#000", borderRadius: 4, cursor: "pointer", touchAction: "none" }}>
              {Array.from({ length: 8 }, (_, i) => <span key={i} style={{ flex: 1, overflow: "hidden", pointerEvents: "none" }}>{th[i] && <img src={th[i]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}</span>)}
              <span style={{ position: "absolute", left: `${(t / Math.max(0.01, u.total)) * 100}%`, top: -5, bottom: -3, width: 2, marginLeft: -1, background: "#fff", pointerEvents: "none" }} />
            </div>
            <div style={{ marginTop: 8, fontSize: 12, color: C.dim }}>참조 색상으로 사용할 프레임을 선택하세요.</div>
          </>}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "12px 16px", borderTop: `1px solid ${C.line}` }}>
          <button type="button" data-matchok="" disabled={!pic} onClick={() => pic && onOk(pic)} style={{ ...btn, minWidth: 72, background: C.sel, color: "#111", fontWeight: 700, opacity: pic ? 1 : 0.5 }}>확인</button>
          <button type="button" onClick={onClose} style={{ ...btn, minWidth: 72 }}>취소</button>
        </div>
      </div>
    </div>
  );
}

/* ── HSL ── */
export function AdjHsl({ u }: { u: AdjUi }) {
  const { g, set } = u, [i, setI] = useState(0), b = BANDS[i], on = !g.off?.hsl, hs = (d: number, s = 85, l = 55) => `hsl(${(d + 360) % 360} ${s}% ${l}%)`;
  const [who, setWho] = usePick(u, (c0) => {
    const c = gradeFn(g, u.tau ?? 0, "hsl")(c0), mx = Math.max(...c), mn = Math.min(...c), d = mx - mn;
    if (d < 0.03) return u.say("색이 거의 없는 곳이에요. 색이 있는 곳을 눌러 주세요");
    const h = ((c[0] === mx ? (c[1] - c[2]) / d : c[1] === mx ? 2 + (c[2] - c[0]) / d : 4 + (c[0] - c[1]) / d) * 60 + 360) % 360;
    setI(BANDS.map((x, j) => [Math.min(Math.abs(h - x.deg), 360 - Math.abs(h - x.deg)), j]).sort((p, q) => p[0] - q[0])[0][1]);
  });
  return (
    <>
      <style>{`.gsv-tr .gsv-slim::-webkit-slider-runnable-track{background:transparent}`}</style>
      <CheckSec k="g-hsl" title="기본" on={on} right={<Keys u={u} ks={[`${i}h`, `${i}s`, `${i}l`]} />} onToggle={() => set({ ...g, off: clean({ ...g.off, hsl: on ? 1 : undefined } as NonNullable<Grade["off"]>) }, true)} onReset={() => set(without(g, HSL_KEYS), true)}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, margin: "4px 0 8px" }}>
          <Drop on={Boolean(who)} onClick={() => setWho(who ? "" : "hsl")} />
          {BANDS.map((x, j) => <button key={j} type="button" data-band={j} title={x.label} onClick={() => setI(j)} style={{ width: 28, height: 28, padding: 3, borderRadius: 14, border: `1.5px solid ${j === i ? "#fff" : "transparent"}`, background: "transparent", cursor: "pointer" }}><span style={{ display: "block", width: "100%", height: "100%", borderRadius: "50%", boxSizing: "border-box", border: `4px solid ${x.c}`, background: j === i || HSL_KEYS.slice(j * 3, j * 3 + 3).some((k) => g.v?.[k] || g.kf?.[k]?.length) ? x.c : "transparent" }} /></button>)}
        </div>
        {who && <div style={{ fontSize: 12.5, color: C.sel, marginBottom: 4 }}>화면에서 고칠 색을 누르세요</div>}
        <Row u={u} k={`${i}h`} label="색조" track={`linear-gradient(90deg, ${hs(b.deg - 40)}, ${hs(b.deg)}, ${hs(b.deg + 40)})`} />
        <Row u={u} k={`${i}s`} label="채도" track={`linear-gradient(90deg, ${hs(b.deg, 4)}, ${hs(b.deg, 95)})`} />
        <Row u={u} k={`${i}l`} label="밝기" track={`linear-gradient(90deg, ${hs(b.deg, 85, 12)}, ${hs(b.deg)}, ${hs(b.deg, 85, 94)})`} />
      </CheckSec>
      <Foot u={u} />
    </>
  );
}

/* ── 곡선 ── */
const CV: { id: CurveId; label: string; c: string }[] = [{ id: "y", label: "밝기", c: "#ffffff" }, { id: "r", label: "빨간색 (R)", c: "#ff2020" }, { id: "g", label: "녹색 (G)", c: "#19e619" }, { id: "b", label: "파랑 (B)", c: "#3a3aff" }];
type Pt = [number, number];
const FLAT: Pt[] = [[0, 0], [1, 1]];
export function AdjCurve({ u }: { u: AdjUi }) {
  const { g, set } = u, on = !g.off?.curve;
  const put = (k: CurveId, p: Pt[] | undefined, first: boolean) => set({ ...g, curve: clean({ ...g.curve, [k]: p } as NonNullable<Grade["curve"]>) }, first);
  const [who, setWho] = usePick(u, (c0, w) => {
    const c = gradeFn(g, u.tau ?? 0, "curve")(c0), k = w as CurveId, x = k === "y" ? 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] : c["rgb".indexOf(k)], q = g.curve?.[k] || FLAT;
    if (q.length < 12 && !q.some((z) => Math.abs(z[0] - x) < 0.02)) put(k, [...q, [+x.toFixed(4), +curveTable(q)[Math.round(x * 255)].toFixed(4)] as Pt].sort((a, b) => a[0] - b[0]), true);
  });
  return (
    <>
      <CheckSec k="g-curve" title="모두" on={on} onToggle={() => set({ ...g, off: clean({ ...g.off, curve: on ? 1 : undefined } as NonNullable<Grade["off"]>) }, true)} onReset={() => set({ ...g, curve: undefined }, true)}>
        {CV.map((x) => <div key={x.id} style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, fontSize: 12.5 }}><span style={{ width: 11, height: 11, borderRadius: 6, background: x.c }} /><span style={{ flex: 1 }}>{x.label}{who === x.id && <span style={{ color: C.sel }}> · 화면에서 누르세요</span>}</span><Drop on={who === x.id} onClick={() => setWho(who === x.id ? "" : x.id)} /><ResetBtn onClick={() => put(x.id, undefined, true)} /></div>
          <Curve id={x.id} c={x.c} q={g.curve?.[x.id] || FLAT} set={(p, f) => put(x.id, p, f)} />
        </div>)}
        <div style={{ fontSize: 12, color: C.dim }}>누르면 점이 생기고, 두 번 누르면 없어져요.</div>
      </CheckSec>
      <Foot u={u} />
    </>
  );
}
function Curve({ id, c, q, set }: { id: string; c: string; q: Pt[]; set: (p: Pt[], first: boolean) => void }) {
  const W = 300, H = 200, box = useRef<SVGSVGElement>(null), now = useRef(set), t = curveTable(q), d = Array.from({ length: 101 }, (_, i) => `${i ? "L" : "M"}${(i / 100) * W} ${(1 - t[Math.round(i * 2.55)]) * H}`).join("");
  useEffect(() => { now.current = set; });
  const at = (e: { clientX: number; clientY: number }): Pt => { const b = box.current!.getBoundingClientRect(); return [+Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)).toFixed(4), +Math.max(0, Math.min(1, 1 - (e.clientY - b.top) / b.height)).toFixed(4)]; };
  const hold = (p: Pt[], i: number, first0: boolean) => {
    let first = first0;
    const mv = (e: PointerEvent) => { const [x, y] = at(e), lo = i ? p[i - 1][0] + 0.02 : 0, hi = i < p.length - 1 ? p[i + 1][0] - 0.02 : 1; now.current(p.map((z, j) => (j === i ? ([Math.max(lo, Math.min(hi, x)), y] as Pt) : z)), first); first = false; };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  return (
    <svg ref={box} data-gcurve={id} viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", background: "#060608", borderRadius: 4, overflow: "visible", touchAction: "none", cursor: "crosshair" }}
      onPointerDown={(e) => { e.preventDefault(); const [x, y] = at(e); if (q.length >= 12 || q.some((z) => Math.abs(z[0] - x) < 0.02)) return; const n = [...q, [x, y] as Pt].sort((a, b) => a[0] - b[0]); set(n, true); hold(n, n.findIndex((z) => z[0] === x), false); }}>
      <path d={[1, 2, 3].map((i) => `M${(i * W) / 4} 0V${H}M0 ${(i * H) / 4}H${W}`).join("")} stroke="#2a2a2e" />
      <path d={d} fill="none" stroke={c} strokeWidth="1.4" />
      {q.map((z, i) => <circle key={i} data-cpt={i} cx={z[0] * W} cy={(1 - z[1]) * H} r="5" fill="#000" stroke={c} strokeWidth="2" style={{ cursor: "grab" }} onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); hold(q, i, true); }} onDoubleClick={(e) => { e.stopPropagation(); if (i && i < q.length - 1) set(q.filter((_, j) => j !== i), true); }} />)}
    </svg>
  );
}

/* ── 컬러 휠 ── */
export function AdjWheel({ u }: { u: AdjUi }) {
  const { g, set } = u, on = !g.off?.wheel;
  const put = (k: WheelId, w: [number, number, number] | undefined, first: boolean) => set({ ...g, wheel: clean({ ...g.wheel, [k]: w?.some((v) => Math.abs(v) > 1e-3) ? w : undefined } as NonNullable<Grade["wheel"]>) }, first);
  return (
    <>
      <CheckSec k="g-wheel" title="컬러 휠" on={on} onToggle={() => set({ ...g, off: clean({ ...g.off, wheel: on ? 1 : undefined } as NonNullable<Grade["off"]>) }, true)} onReset={() => set({ ...without(g, ["wheelK"]), wheel: undefined, wlog: undefined }, true)}>
        <select data-sel="wheel" value={g.wlog ? "log" : "base"} onChange={(e) => set({ ...g, wlog: e.target.value === "log" || undefined }, true)} style={{ width: "100%", height: 30, padding: "0 8px", border: 0, borderRadius: 5, background: "#2a2a2e", color: C.text, fontSize: 12.5, fontFamily: FONT }}><option value="base">기본</option><option value="log">로그</option></select>
        <Row u={u} k="wheelK" label="강도" min={0} />
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: "14px 10px", marginTop: 6 }}>{WHEELS.map((w) => <Wheel key={w.id} id={w.id} label={w.label} w={g.wheel?.[w.id] || [0, 0, 0]} set={(v, f) => put(w.id, v, f)} />)}</div>
      </CheckSec>
      <Foot u={u} />
    </>
  );
}
function Wheel({ id, label, w, set }: { id: string; label: string; w: [number, number, number]; set: (w: [number, number, number] | undefined, first: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null), now = useRef(set), R = 52, S = 124, rgb = wheelRgb(w), r3 = (v: number) => +v.toFixed(3);
  useEffect(() => { now.current = set; });
  const drag = (e: React.PointerEvent, f: (dx: number, dy: number) => [number, number, number]) => {
    e.preventDefault(); e.stopPropagation(); let first = true; const b = box.current!.getBoundingClientRect(), z = S / b.width;
    const mv = (x: { clientX: number; clientY: number }) => { now.current(f((x.clientX - b.left - b.width / 2) * z, -(x.clientY - b.top - b.height / 2) * z), first); first = false; };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    mv(e); window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const a = (w[2] * 45 * Math.PI) / 180, arc = (A: number) => { const q = (A * Math.PI) / 180; return `${S / 2 + 58 * Math.cos(q)} ${S / 2 - 58 * Math.sin(q)}`; };
  return (
    <div data-wheel={id}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12.5, color: C.sub }}>{label}<ResetBtn onClick={() => set(undefined, true)} /></div>
      <div ref={box} style={{ position: "relative", width: S, height: S, margin: "0 auto", touchAction: "none" }}>
        <div data-disc="" onPointerDown={(e) => drag(e, (x, y) => { const d = Math.hypot(x, y) / (R - 8), k = (d > 1 ? 1 / d : 1) / (R - 8); return [r3(x * k), r3(y * k), w[2]]; })}
          style={{ position: "absolute", left: S / 2 - R, top: S / 2 - R, width: R * 2, height: R * 2, borderRadius: "50%", cursor: "crosshair", background: "radial-gradient(circle, #111 0%, rgba(17,17,17,.82) 45%, rgba(17,17,17,.55) 86%, transparent 87%), conic-gradient(#ff2a3a, #d02bff, #3a4bff, #1fc8e0, #22c84a, #e8d81e, #ff8a1e, #ff2a3a)" }} />
        <span style={{ position: "absolute", left: S / 2 + w[0] * (R - 8) - 5, top: S / 2 - w[1] * (R - 8) - 5, width: 10, height: 10, borderRadius: 5, background: "#fff", boxShadow: "0 0 0 1.5px rgba(0,0,0,.6)", pointerEvents: "none" }} />
        <svg width={S} height={S} style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>
          <path d={`M${arc(-45)}A58 58 0 0 0 ${arc(45)}`} fill="none" stroke="#5b6470" strokeWidth="4" strokeLinecap="round" />
          <path data-lum="" d={`M${arc(-45)}A58 58 0 0 0 ${arc(45)}`} fill="none" stroke="transparent" strokeWidth="14" style={{ pointerEvents: "stroke", cursor: "ns-resize" }} onPointerDown={(e) => drag(e, (x, y) => { const l = Math.max(-1, Math.min(1, (Math.atan2(y, Math.max(1, x)) * 180) / Math.PI / 45)); return [w[0], w[1], Math.abs(l) < 0.04 ? 0 : r3(l)]; })} />
          <circle cx={S / 2 + 58 * Math.cos(a)} cy={S / 2 - 58 * Math.sin(a)} r="4.5" fill="#fff" />
        </svg>
      </div>
      <div style={{ display: "flex", gap: 4, justifyContent: "center", marginTop: 4 }}>{(["#ff2020", "#19e619", "#3a3aff"] as const).map((c, i) => <span key={i} style={{ borderTop: `3px solid ${c}` }}><Num value={rgb[i]} min={-1} max={1} step={0.01} digits={2} width={44} tight onChange={(v, f) => { const n = [...rgb] as [number, number, number]; n[i] = v; set(rgbWheel(n).map(r3) as [number, number, number], f); }} /></span>)}</div>
    </div>
  );
}
export const AdjFoot = Foot;

/* ── AI 스타일 ── */
const SCATS: [StyleCat, string][] = [["art", "AI 그림"], ["dust", "입자"], ["hair", "헤어살롱"], ["move", "모션"], ["split", "분할"], ["bg", "장면 바꾸기"]];
export function StyleTab({ fx, set, thumb }: { fx?: ClipFx; set: (p: Partial<ClipFx>, first?: boolean) => void; thumb: string }) {
  const s = fx?.style, cur = STYLES.find((x) => x.id === s?.id), [cat, setCat] = useState<StyleCat>(cur?.cat || (fx?.hair ? "hair" : "art")), [on, setOn] = useState(true), [ready, setReady] = useState(false), h = fx?.hair, hair = cat === "hair";
  useEffect(() => { if (cat === "bg" || cat === "move") void loadPeople().then((x) => setReady(Boolean(x))); }, [cat]);
  const k = hair ? h?.k : s?.k, none = hair ? !h || h.off : !s || s.off;
  return (
    <CheckSec k="style" title="스타일" on={on} onToggle={() => { setOn(!on); if (s) set({ style: { ...s, off: on || undefined } }); if (h) set({ hair: { ...h, off: on || undefined } }, !s); }} onReset={() => { set({ style: undefined, hair: undefined }); }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>{SCATS.map(([v, t]) => <Pill key={v} k={`st-${v}`} on={cat === v} onClick={() => setCat(v)}>{t}</Pill>)}</div>
      <div style={GRID} key={cat + ready}>
        <Tile k="st-none" on={Boolean(none)} label="없음" onClick={() => set(hair ? { hair: undefined } : { style: undefined })}><None /></Tile>
        {hair ? HAIRS.map((x) => <Tile key={x.c} k={`st-h${x.c}`} on={!none && h!.c === x.c} label={x.label} bg={`linear-gradient(135deg, ${x.c}, color-mix(in srgb, ${x.c} 55%, #000))`} onClick={() => set({ hair: { c: x.c, k: h?.k ?? 60 } })} />)
          : STYLES.filter((x) => x.cat === cat).map((x) => <Tile key={x.id} k={`st-${x.id}`} on={!none && s!.id === x.id} label={x.label} onClick={() => set({ style: { id: x.id, k: s?.k ?? 100 } })}><FxPic url={thumb} fx={{ style: { id: x.id, k: 100 } }} at={0.9} len={6} /></Tile>)}
      </div>
      {!none && <div style={{ ...rowS, marginTop: 8 }}><span style={lab}>강도</span><Slim value={k ?? 100} min={0} max={100} step={1} onChange={(v, f) => set(hair ? { hair: { ...h!, k: v } } : { style: { ...s!, k: v } }, f)} /><Num value={k ?? 100} min={0} max={100} onChange={(v, f) => set(hair ? { hair: { ...h!, k: v } } : { style: { ...s!, k: v } }, f)} /></div>}
    </CheckSec>
  );
}

