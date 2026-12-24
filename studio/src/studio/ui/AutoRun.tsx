"use client";
/**
 * ✦ 자동편집 기록 페이지 — [시작]을 누르면 이 페이지로 넘어가 만드는 과정을 보여 주고, 다 끝나도 프로젝트에 남긴다
 *  (2026-12-22 사장님 "만드는 중에서 새로운 페이지로 넘어가면서 거기에 저장된 사항을 다 기록 · 저장을 해 놓는 거지")
 *  고른 것 · 편집 계획(주제 묶음) · 화면 자료(출처) · 목소리 · 꾸밈 · 편집 파일 — 회차별 (최근 5번)
 */
import React, { useEffect, useState } from "react";
import { getFile, type AutoRun, type Project } from "../projects";
import { T, btn } from "./theme";

const fmtTime = (ms: number) => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const dur = (a: number, b?: number) => { const s = Math.max(0, Math.round(((b || Date.now()) - a) / 1000)); return s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`; };
const MOOD: Record<string, string> = { "": "AI가 알아서", calm: "차분하게", dyn: "역동적으로" };
const FIND: Record<string, string> = { "": "알아서", video: "영상만", photo: "사진만", none: "찾지 않기" };

/** 컷 썸네일 — 프로젝트 폴더의 파일 (지금도 있으면) */
function Thumb({ p, name, kind }: { p: Project; name?: string; kind?: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const f = name ? p.files.find((x) => x.name === name) : undefined;
    if (!f) return;
    let u = "", alive = true;
    void getFile(p.id, f.slot).then((b) => { if (b && alive) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {});
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [p.id, name]); // eslint-disable-line react-hooks/exhaustive-deps
  const box: React.CSSProperties = { width: 96, height: 54, borderRadius: 6, background: T.hover, flexShrink: 0, objectFit: "cover", display: "block" };
  if (!url) return <div style={{ ...box, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: T.dim }}>{name ? "…" : "자료 없음"}</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return kind === "video" ? <video src={url} muted preload="metadata" style={box} /> : <img src={url} alt="" style={box} />;
}

const Sec = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <div style={{ background: T.card, border: `1px solid ${T.line}`, borderRadius: 14, padding: "16px 18px", marginBottom: 14 }}>
    <div style={{ fontSize: 15, fontWeight: 700, marginBottom: sub ? 2 : 10 }}>{title}</div>
    {sub && <div style={{ fontSize: 12.5, color: T.sub, marginBottom: 10 }}>{sub}</div>}
    {children}
  </div>
);

export default function AutoRunView({ p, runId, live, onPick, onClose, onOpen, onAgain, goNow, onGoNow }: {
  p: Project; runId: string; live: string; onPick: (id: string) => void; onClose: () => void; onOpen: (gss: string) => void; onAgain: (r: AutoRun) => void; goNow: boolean; onGoNow: (v: boolean) => void;
}) {
  const runs = p.autoRuns || [];
  const r = runs.find((x) => x.id === runId) || runs[0];
  const [, tick] = useState(0);
  useEffect(() => { if (r?.status !== "run") return; const iv = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(iv); }, [r?.status]);
  if (!r) return null;
  const st = r.set;
  const row = (k: string, v?: string) => (v ? <div style={{ display: "flex", gap: 10, fontSize: 13.5, lineHeight: 1.8 }}><span style={{ width: 92, color: T.sub, flexShrink: 0 }}>{k}</span><span style={{ flex: 1, wordBreak: "break-all" }}>{v}</span></div> : null);
  const badge = r.status === "run" ? { t: "만드는 중", c: T.accent } : r.status === "done" ? { t: "완료", c: "#15803d" } : { t: "멈춤", c: T.danger };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 55, background: T.bg, overflowY: "auto", fontFamily: T.sans, color: T.text }}>
      <div style={{ maxWidth: 920, margin: "0 auto", padding: "22px 24px 60px" }}>
        {/* 머리 */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <button type="button" style={btn()} onClick={onClose}>← 대본</button>
          <div style={{ fontFamily: T.serif, fontSize: 24 }}>✦ 자동편집 기록</div>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#fff", background: badge.c, borderRadius: 20, padding: "3px 10px" }}>{badge.t}</span>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 13, color: T.sub }}>{fmtTime(r.at)} · {dur(r.at, r.end)}</span>
        </div>
        <div style={{ fontSize: 13.5, color: T.sub, marginBottom: 14 }}>{p.title || "제목 없는 영상"} — 고른 것과 만드는 과정이 이 프로젝트에 저장돼요. 언제든 다시 볼 수 있어요.</div>
        {/* 회차 */}
        {runs.length > 1 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {runs.map((x, i) => <button key={x.id} type="button" onClick={() => onPick(x.id)} style={{ ...btn(x.id === r.id), padding: "5px 12px", fontSize: 12.5 }}>{runs.length - i}회차 · {fmtTime(x.at)}{x.status === "fail" ? " · 멈춤" : x.status === "run" ? " · 만드는 중" : ""}</button>)}
        </div>}

        {/* 진행 */}
        <Sec title="만드는 과정">
          {r.steps.map((s, i) => <div key={i} style={{ fontSize: 13.5, lineHeight: 1.8, whiteSpace: "pre-wrap", display: "flex", gap: 10 }}><span style={{ color: T.dim, width: 44, flexShrink: 0 }}>{dur(r.at, s.at)}</span><span>{s.t}</span></div>)}
          {r.status === "run" && <div style={{ fontSize: 13, color: T.accent, marginTop: 6 }}>● {live || "만드는 중…"}</div>}
          {r.err && <div style={{ fontSize: 13.5, color: T.danger, marginTop: 8, whiteSpace: "pre-wrap" }}>{r.err}</div>}
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, flexWrap: "wrap" }}>
            {r.gss && <button type="button" style={btn(true)} onClick={() => onOpen(r.gss!)}>편집기에서 열기 →</button>}
            {r.status !== "run" && <button type="button" style={btn()} onClick={() => onAgain(r)}>이 설정으로 다시 만들기</button>}
            {r.status === "run" && <label style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}><input type="checkbox" checked={goNow} onChange={(e) => onGoNow(e.target.checked)} /> 다 되면 편집기로 바로</label>}
          </div>
          {r.gss && <div style={{ fontSize: 12, color: T.dim, marginTop: 6, wordBreak: "break-all" }}>{r.gss}</div>}
        </Sec>

        {/* 고른 것 */}
        <Sec title="고른 것">
          {row("성우", [st.voiceName || st.voice, st.speed && st.speed !== 1 ? `빠르기 ${st.speed}배` : ""].filter(Boolean).join(" · "))}
          {row("스타일", r.pack ? `${r.pack.label}${r.pack.by === "ai" ? " (AI가 골랐어요)" : ""}` : st.pack === "auto" ? "AI가 고르기" : st.packLabel || st.pack)}
          {row("분위기", MOOD[st.mood || ""])}
          {row("화면 자료", FIND[st.find || ""])}
          {row("편집 계획", st.aiName || (st.ai ? st.ai : "AI 없이 (앱이 나눔)"))}
          {row("스타일 요청", st.request)}
          {row("참고 주소", st.ref)}
        </Sec>

        {/* 편집 계획 */}
        {r.groups && <Sec title={`편집 계획 — 주제 묶음 ${r.groups.length}개`} sub="AI가 나눈 묶음 · 메인텍스트 · 소주제 · 찾은 말">
          {r.groups.map((g, i) => (
            <div key={i} style={{ padding: "10px 0", borderTop: i ? `1px solid ${T.line}` : undefined }}>
              <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                <b style={{ fontSize: 13.5 }}>{i + 1}.</b>
                {g.title2 && <span style={{ fontSize: 12, color: T.accent, background: T.accentSoft, borderRadius: 6, padding: "1px 7px" }}>{g.title2}</span>}
                <span style={{ fontSize: 14, fontWeight: 700 }}>{g.cap || "(메인텍스트 없음)"}</span>
                <span style={{ fontSize: 12, color: T.sub }}>· 화면 {g.cuts}컷</span>
              </div>
              <div style={{ fontSize: 12.5, color: T.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.say}</div>
              {(g.real.length > 0 || g.en.length > 0) && <div style={{ fontSize: 12, color: T.dim, marginTop: 3 }}>{g.real.length > 0 && <>실제 사진: {g.real.join(", ")} · </>}분위기 화면: {g.en.join(", ") || "—"}</div>}
            </div>
          ))}
        </Sec>}

        {/* 화면 자료 */}
        {r.shots && <Sec title={`화면 — ${r.shots.length}컷`} sub={`받은 자료 ${new Set(r.shots.filter((x) => x.name).map((x) => x.name)).size}개 · 위키미디어 ${r.shots.filter((x) => x.source === "Wikimedia" && !x.reuse).length} · Pixabay ${r.shots.filter((x) => x.source === "Pixabay" && !x.reuse).length}`}>
          {r.shots.map((x, i) => (
            <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "6px 0", borderTop: i ? `1px solid ${T.line}` : undefined }}>
              <span style={{ width: 24, fontSize: 12, color: T.dim, textAlign: "right" }}>{i + 1}</span>
              <Thumb p={p} name={x.name} kind={x.kind} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.say}</div>
                <div style={{ fontSize: 12, color: T.sub }}>{x.name ? `${x.source || ""}${x.kind === "video" ? " 영상" : " 사진"}${x.reuse ? " · 앞 화면 다시 씀" : ""}${x.credit ? ` · 출처 ${x.credit}` : ""}` : "자료 없음"}</div>
              </div>
            </div>
          ))}
        </Sec>}

        {r.voice && <Sec title="성우 목소리">
          <div style={{ fontSize: 13.5 }}>{r.voice.ok}개 만듦{r.voice.fail ? ` · ${r.voice.fail}개 못 만듦` : ""}</div>
          {r.voice.err && <div style={{ fontSize: 13, color: T.danger, marginTop: 4 }}>{r.voice.err}</div>}
        </Sec>}

        {r.deco && <Sec title="꾸민 것">
          {r.deco.map((d, i) => <div key={i} style={{ fontSize: 13.5, lineHeight: 1.8 }}>· {d}</div>)}
        </Sec>}
      </div>
    </div>
  );
}
