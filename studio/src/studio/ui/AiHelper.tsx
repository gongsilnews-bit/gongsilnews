"use client";
/**
 * AI로 만들기 — 고른 AI 가 바로 돌 수 있으면(데스크톱 + Claude Code·Codex) 단추 하나,
 * 아니면 지시문 복사 → AI 새 탭 → 답 붙여넣기 (계획서 2-7·2-11). 어느 AI 든 이 칸 하나로.
 * AI 가 되물으면(질문) 답을 받는 칸을 보여 주고, 그 답을 붙여 다시 쓴다.
 */
import WritingBuddy from "./WritingBuddy";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { aiList, canRun, copyText, firstPick, pickAi, runAi, type AiConn, type AiProgress } from "../ai";
import { T, btn, field } from "./theme";

/** onAnswer: 문자열 = 잘못(빨간 글) · { ask } = AI 가 되물음 */
export type AnswerResult = string | void | { ask: string };

/** auto: 화면이 열리자마자 한 번 실행 (첫 화면 [시작]) · onAuto: 그 표시 지우기 · onBusy: 쓰는 중 알리기 · folder: 자료 폴더 (그 폴더에서 AI 실행) */
export default function AiHelper({ label, prompt, onAnswer, hint, auto, onAuto, onBusy, folder, busyText = "AI가 쓰는 중…", hidePick, runLabel, extra: side, children }: {
  hidePick?: boolean; runLabel?: string; extra?: ReactNode; children?: ReactNode; // children: 설명 아래 (예: 요청 사항 칸)
  // extra: AI 단추 왼쪽에 더 둘 단추 (예: 직접 만들기) // hidePick: AI 고르기 칸 숨김 (설정에서 고른 AI 로)
  label: string; prompt: (extra?: string) => string | Promise<string>; onAnswer: (text: string) => AnswerResult; hint?: string;
  auto?: boolean; onAuto?: () => void; onBusy?: (b: boolean) => void; folder?: string; busyText?: string;
}) {
  const [list, setList] = useState<AiConn[]>([]);
  const [id, setId] = useState("");
  const [open, setOpen] = useState(false);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const [sec, setSec] = useState(0);
  const [log, setLog] = useState<AiProgress[]>([]); // 실시간 진행 (검색·읽기·쓰는 중)
  const [last, setLast] = useState(""); // 끝난 뒤 한 줄 요약
  useEffect(() => {
    if (!busy) return;
    setSec(0);
    const t0 = Date.now();
    const iv = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(iv);
  }, [busy]);
  const [msg, setMsg] = useState("");
  const [ask, setAsk] = useState("");
  const [reply, setReply] = useState("");
  const extra = useRef("");
  useEffect(() => {
    void aiList().then(async (l) => {
      setList(l.filter((a) => a.good.includes("text") && (a.kind === "newtab" || a.kind === "cli")));
      setId(await firstPick(l));
    });
  }, []);
  const ai = list.find((a) => a.id === id) || list.find((a) => a.kind === "newtab");
  const runnable = canRun(ai);
  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  const autoDone = useRef(false);
  const take = (text: string) => {
    const r = onAnswer(text);
    if (r && typeof r === "object") {
      setAsk(r.ask);
      setMsg("");
      setOpen(false);
      setPaste("");
    } else if (r) setMsg(r);
    else {
      setMsg("");
      setAsk("");
      setPaste("");
      setOpen(false);
    }
  };
  const go = async () => {
    if (!ai) return;
    setMsg("");
    // 지시문 먼저 — 만들 수 없으면(예: 고칠 내용을 안 적음) 그 까닭을 보여 주고 멈춘다
    let text: string;
    try {
      text = await prompt(extra.current || undefined);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
      return;
    }
    if (runnable) {
      setBusy(true);
      setLog([]);
      setLast("");
      const t0 = Date.now();
      let got: AiProgress[] = [];
      const onProgress = (ev: AiProgress) => {
        // "쓰는 중 n자" 는 줄을 늘리지 않고 마지막 줄만 바꾼다
        got = ev.k === "write" && got[got.length - 1]?.k === "write" ? [...got.slice(0, -1), ev] : [...got, ev];
        setLog(got);
      };
      try {
        take(await runAi(ai, text, { folder, onProgress }));
        const s = Math.round((Date.now() - t0) / 1000);
        setLast(`${summary(got)}${summary(got) ? " · " : ""}${Math.floor(s / 60)}분 ${s % 60}초 걸렸어요`);
      } catch (e) {
        setMsg(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
      return;
    }
    // 새 탭 — 지시문을 복사해 두고 AI 를 연다
    try {
      await copyText(text);
      setMsg("");
    } catch {
      setMsg("지시문을 복사하지 못했어요. 아래 [지시문 다시 복사]를 눌러 주세요.");
    }
    if (ai.url) window.open(ai.url, "_blank", "noopener");
    setOpen(true);
  };
  const answerAsk = () => {
    if (!reply.trim()) return;
    extra.current = [extra.current, `AI 질문: ${ask}\n답: ${reply.trim()}`].filter(Boolean).join("\n");
    setAsk("");
    setReply("");
    void go();
  };

  useEffect(() => {
    if (!auto || autoDone.current || !ai || !id) return;
    autoDone.current = true;
    onAuto?.();
    void go();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, ai, id]);

  return (
    <div style={{ position: "relative", border: `1px solid ${T.line}`, borderRadius: 14, background: T.card, padding: "12px 14px" }}>
      {/* 쓰는 동안 — 오른쪽 바깥에 공실이 (뮤즈 아이콘처럼 동그라미 안에서 되풀이) */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 14.5, fontWeight: 600 }}>✦ {label}</span>
        <div style={{ flex: 1 }} />
        {!hidePick && <select value={ai?.id || ""} onChange={(e) => { setId(e.target.value); pickAi(e.target.value); }} style={{ ...field, width: "auto", padding: "6px 8px", fontSize: 13.5 }}>
          {list.map((a) => <option key={a.id} value={a.id}>{a.name}{a.kind === "cli" && !canRun(a) ? " (데스크톱 앱)" : ""}</option>)}
        </select>}
        {side}
        <button type="button" style={btn(true)} disabled={busy || !ai} onClick={() => void go()}>{busy ? `${busyText} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : runnable ? runLabel || "AI로 만들기" : "지시문 복사하고 AI 열기"}</button>
      </div>
      {hint && <div style={{ fontSize: 13, color: T.sub, marginTop: 6 }}>{hint}</div>}
      {children}
      {/* 일하는 중 — 하얀 50% 칸에 무엇을 찾아보고 읽는지 (명령 실행 줄은 빼고) · 지금 줄 끝에 파란 점점점 · 오른쪽에 공실이 타이핑 (2026-12-21 사장님) */}
      {busy && runnable && (() => {
        const shown = log.filter((ev) => ev.k !== "cmd").slice(-5);
        return (
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 10, background: "rgba(255,255,255,.5)", border: `1px solid ${T.line}`, fontSize: 13, lineHeight: 1.8, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {!shown.length && <div style={{ color: T.sub, display: "flex", alignItems: "center", gap: 8 }}>{ai?.name} 시작하는 중 <Dots size={9} /></div>}
              {shown.map((ev, i, l) => (
                <div key={i} style={{ color: i === l.length - 1 ? T.text : T.sub, display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{lineOf(ev)}</span>{i === l.length - 1 && <Dots size={9} />}
                </div>
              ))}
              {summary(log) && <div style={{ color: T.dim, fontSize: 12, marginTop: 2 }}>{summary(log)}</div>}
            </div>
            <WritingBuddy size={96} />
          </div>
        );
      })()}
      {!busy && last && <div style={{ marginTop: 6, fontSize: 12.5, color: T.dim }}>✓ {last}</div>}
      {ask && (
        <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 10, background: T.accentSoft, border: `1px solid ${T.line}` }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: T.accent, marginBottom: 4 }}>AI가 물어봐요</div>
          <div style={{ fontSize: 14, lineHeight: 1.65, whiteSpace: "pre-wrap", color: T.text }}>{ask}</div>
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="여기에 답을 적고 [답하고 다시 쓰기]"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); answerAsk(); } }}
            style={{ ...field, marginTop: 8, resize: "vertical", lineHeight: 1.6 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" style={btn(true)} disabled={!reply.trim() || busy} onClick={answerAsk}>답하고 다시 쓰기</button>
            <button type="button" style={btn()} onClick={() => setAsk("")}>닫기</button>
          </div>
        </div>
      )}
      {open && !runnable && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 13.5, color: T.sub, marginBottom: 6 }}>열린 {ai?.name.replace(" (새 탭)", "")} 창에 붙여넣기(Ctrl+V) 하고, 받은 답을 여기에 붙여 넣어 주세요.</div>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} placeholder="AI 답 붙여넣기" style={{ ...field, resize: "vertical", lineHeight: 1.6 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" style={btn(true)} disabled={!paste.trim()} onClick={() => take(paste)}>넣기</button>
            <button type="button" style={btn()} onClick={() => void Promise.resolve(prompt(extra.current || undefined)).then((t) => copyText(t)).then(() => setMsg("지시문을 다시 복사했어요."), () => setMsg("지시문을 복사하지 못했어요. 한 번 더 눌러 주세요."))}>지시문 다시 복사</button>
            <button type="button" style={btn()} onClick={() => setOpen(false)}>닫기</button>
          </div>
        </div>
      )}
      {msg && <div style={{ marginTop: 8, fontSize: 13.5, color: T.danger }}>{msg}</div>}
    </div>
  );
}

/** 진행 한 줄 */
export function lineOf(ev: AiProgress) {
  switch (ev.k) {
    case "search": return `🔎 ${ev.t ? `"${ev.t}" 검색` : "웹 검색 중"}`;
    case "read": return `📄 ${ev.t} 읽는 중`;
    case "file": return `🖼 폴더 파일 "${ev.t}" 보는 중`;
    case "look": return "📁 자료 폴더 살펴보는 중";
    case "think": return "💭 생각하는 중";
    case "say": return `💬 ${ev.t}`;
    case "write": return `✍ 쓰는 중… ${(ev.n || 0).toLocaleString()}자`;
    case "cmd": return "⚙ 명령 실행 중"; // AI 가 붙인 설명은 영어일 때가 많아 쓰지 않는다
  }
}
/** 검색 4번 · 페이지 6개 · 파일 2개 */
/** 공실뉴스 파란 점 세 개 (사이트 LoadingDots 와 같은 모양) — AI 가 일하는 중 (2026-12-21 사장님) */
export function Dots({ size = 6 }: { size?: number }) {
  return (
    <span style={{ display: "inline-flex", gap: Math.round(size * 0.7), alignItems: "center", height: size * 2.4, flexShrink: 0 }}>
      <style>{`@keyframes gsvDotJump { 0%, 60%, 100% { transform: translateY(0); opacity: .45; } 30% { transform: translateY(-60%); opacity: 1; } }`}</style>
      {[0, 1, 2].map((i) => <span key={i} style={{ width: size, height: size, borderRadius: "50%", background: "#2563eb", animation: `gsvDotJump 1.1s ease-in-out ${i * 0.16}s infinite` }} />)}
    </span>
  );
}
function summary(log: AiProgress[]) {
  const n = (k: AiProgress["k"]) => log.filter((e) => e.k === k).length;
  return [n("search") && `검색 ${n("search")}번`, n("read") && `페이지 ${n("read")}개`, n("file") && `파일 ${n("file")}개`].filter(Boolean).join(" · ");
}
