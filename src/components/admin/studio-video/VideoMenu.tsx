"use client";

// [동영상제작] 왼쪽 메뉴 칸 — 앱처럼 제목 + AI 설정 상자 + 세부 메뉴 (2026-10-18 사장님). 편집 화면에서는 숨긴다
import React, { useCallback, useEffect, useState } from "react";
import type { Method } from "./types";
import { METHODS } from "./Flows";
import { C, FONT, Icon, useStudioTheme } from "./ui";
import { askApp, LockMark } from "../appOnly";

type AiItem = { id: string; name: string; ready: boolean; ok: boolean };
type AiBridge = { openAiConnect: () => Promise<void>; ai: { list: () => Promise<AiItem[]> } };
type NewStudio = { ai: { detect: (c: { id: string }) => Promise<boolean> } };
const newStudio = (): NewStudio | null => (typeof window !== "undefined" ? ((window as unknown as { newStudio?: NewStudio }).newStudio ?? null) : null);
const aiBridge = (): AiBridge | null => (typeof window !== "undefined" ? ((window as unknown as { gongsilStudio?: AiBridge }).gongsilStudio ?? null) : null);

export type VideoView = "home" | "myvoice" | "aivoice" | "script"; // script — [대본 쓰고 편집] 대본 화면 (2026-12-23 옛 왼쪽 [대본 작성])

/** AI 설정 상자 — 앱·SNS발행과 같다 (누르면 [내 AI 연결] 창). 동영상제작·이미지 편집 왼쪽 메뉴에 쓴다 */
/** light = 흰 바탕 칸에 놓을 때 (글자·테두리를 어둡게) */
export function AiSettingsBox({ light = false }: { light?: boolean } = {}) {
  const [ai, setAi] = useState<AiItem[] | null>(null);
  const loadAi = useCallback(async () => {
    // 새 studio — 설정 › AI 연결의 PC AI(Claude Code·Codex)가 깔려 있나 (2026-12-22 사장님 "AI설정은 어떻게 해야 하지?")
    const ns = newStudio();
    if (ns) {
      const got: AiItem[] = [];
      for (const [id, name] of [["claude-code", "Claude Code"], ["codex", "Codex"]] as const) if (await ns.ai.detect({ id }).catch(() => false)) got.push({ id, name, ready: true, ok: true });
      setAi(got);
      return;
    }
    const b = aiBridge();
    if (b?.ai) setAi(await b.ai.list().catch(() => []));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAi();
    window.addEventListener("focus", loadAi);
    return () => window.removeEventListener("focus", loadAi);
  }, [loadAi]);
  const connected = (ai || []).filter((a) => a.ok);
  if (!aiBridge()?.openAiConnect && !newStudio()) return null;
  // 새 studio 는 예전 [내 AI 연결] 창이 없다 → 설정 › AI 연결 (StudioApp 이 받음)
  const open = () => (newStudio() ? window.dispatchEvent(new CustomEvent("ns:open-settings", { detail: "ai" })) : void aiBridge()?.openAiConnect());
  return (
    <button type="button" onClick={open} title="AI 설정 (내 AI 연결)"
      style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "10px 12px", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: FONT, marginBottom: 6,
        background: connected.length ? (light ? "#ecfdf5" : "rgba(34,197,94,0.12)") : "transparent", border: `1px solid ${connected.length ? (light ? "#6ee7b7" : "rgba(110,231,183,0.6)") : light ? "#d1d5db" : C.line2}`, color: connected.length ? (light ? "#047857" : "#6ee7b7") : light ? "#111827" : C.text }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: connected.length ? "#22c55e" : "#64748b", boxShadow: connected.length ? "0 0 0 3px rgba(34,197,94,0.2)" : "none" }} />
      {connected.length ? `AI 설정 · ${connected.map((a) => a.name).join(", ")}` : "AI 설정"}
    </button>
  );
}

export default function VideoMenu({ title, view, onView, onMethod, web, onAuto }: { title?: string; view: VideoView; onView: (v: VideoView) => void; onMethod: (m: Method) => void; /** 웹 체험판 — 공실로 자동 만들기 · 사진·영상으로만, 나머지는 앱에서 (2026-11-05) */ web?: boolean; onAuto?: () => void }) {
  const [theme] = useStudioTheme(false);
  // 일반 메뉴 — 색 상자·왼쪽 막대 없이, 고른 것은 글자만 밝고 굵게 (2026-10-18 사장님)
  const item = (on: boolean): React.CSSProperties => ({
    display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", padding: "10px 12px", border: 0, borderRadius: 8, cursor: "pointer", fontFamily: FONT, fontSize: 14.5,
    fontWeight: on ? 800 : 600, color: on ? C.text : C.sub, background: "transparent",
    // 밝은 화면 — 관리 화면 둘째 메뉴처럼 연한 남색 바탕 · 남색 글씨 · 왼쪽 막대 (어두운 화면은 글자만, 2026-10-18)
    ...(on && theme === "light" ? { color: C.accent, background: C.accentDim, boxShadow: `inset 3px 0 0 ${C.accent}` } : {}),
  });
  const head: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: C.dim, margin: "14px 12px 4px" };
  return (
    <aside style={{ width: 220, flexShrink: 0, display: "flex", flexDirection: "column", gap: 4, padding: "22px 12px", background: C.panel, borderRight: `1px solid ${C.line}`, overflowY: "auto", fontFamily: FONT, color: C.text }}>
      {/* 새 스튜디오 앱 안이면 — 처음 화면(왼쪽 큰 메뉴)으로 나가는 단추 (2026-12-24 사장님 "여기서 어떻게 나가나") */}
      {typeof window !== "undefined" && (window as unknown as { __nsStudio?: boolean }).__nsStudio && (
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ns:go-home"))}
          style={{ alignSelf: "flex-start", margin: "0 4px 8px", padding: "5px 10px", border: `1px solid ${C.line}`, borderRadius: 6, background: "transparent", color: C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>← 처음 화면으로</button>
      )}
      <h2 style={{ margin: "0 6px 10px", fontSize: 19, fontWeight: 800 }}>{title || "동영상studio"}</h2>
      {/* 웹·앱 같은 메뉴 (2026-12-17 사장님: "하나로 통일 · 안 되는 건 막자") — 웹에서 안 되는 것은 🔒 누르면 앱 안내 (appOnly.tsx) */}
      <AiSettingsBox light={theme === "light"} />
      <button type="button" onClick={() => onView("home")} style={item(view === "home")}><Icon name="folder" size={17} />내 프로젝트</button>
      {/* [내 프로젝트] 바로 아래 [대본 쓰고 편집] — 웹·앱 모두 이 자리에서 대본 화면 (2026-12-23 사장님 "왜 안 보이냐") */}
      {(() => { const m = METHODS.find((x) => x.id === "text")!; return <button type="button" title={m.desc} style={item(view === "script")} onClick={() => onMethod("text")}><Icon name={m.icon} size={17} />{m.title.replace(/하기$/, "")}</button>; })()}
      {/* 새 studio — 영상 만들기 창(② 테마: 기본 5 · 내 테마 3)을 바로 (2026-12-23 사장님 "넣어줘") */}
      {onAuto && <button type="button" onClick={onAuto} title="대본을 넣고 템플릿을 고르면 성우·자막·음악까지 한 번에" style={item(false)}><Icon name="star" size={17} />템플릿으로 영상 만들기</button>}
      {/* [대본 쓰고 편집]은 뺌 — 공실뉴스studio 는 첫 화면 대본→큐시트 단계가 그 일을 한다 (2026-12-18 사장님 "필요 없어") */}
      {METHODS.filter((m) => m.id !== "record" && m.id !== "text").map((m) => ( // 2026-12-23 사장님 "메뉴를 같게" — 웹도 PC 앱 메뉴 그대로, 다만 웹은 따로 대본 칸이 없어 [대본 쓰고 편집]은 남김
        <button key={m.id} type="button" title={m.desc} style={item(m.id === "text" && view === "script")}
          onClick={() => {
            if (m.id === "audio" && askApp("videoAudio")) return;
            onMethod(m.id);
          }}><Icon name={m.icon} size={17} />{m.title.replace(/하기$/, "")}{m.id === "audio" && <LockMark k="videoAudio" />}</button>
      ))}
      <div style={head}>스튜디오</div>
      <button type="button" onClick={() => { if (!askApp("record")) onMethod("record"); }} title="화면이나 카메라를 녹화하면 바로 편집 화면으로 가요" style={item(false)}><Icon name="record" size={17} />{title ? "강의/뉴스 녹화" : "강의/영상녹화"}<LockMark k="record" /></button>
      <button type="button" onClick={() => { if (!askApp("voiceFile")) onView("aivoice"); }} title="글을 쓰면 AI 성우가 읽어서 MP3·WAV 로 저장해요" style={item(view === "aivoice")}><Icon name="music" size={17} />AI 보이스 녹음<LockMark k="voiceFile" /></button>
      <button type="button" onClick={() => { if (!askApp("myVoice")) onView("myvoice"); }} style={item(view === "myvoice")}><Icon name="mic" size={17} />AI 내 목소리 만들기<LockMark k="myVoice" /></button>
    </aside>
  );
}
