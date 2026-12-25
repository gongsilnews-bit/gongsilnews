"use client";

// 타임라인 편집 왼쪽 [미디어 › 생성] — AI 이미지 · AI 동영상 / [오디오 › 음악] — AI 음악 만들기 (2026-12-25 사장님, 캡컷 [생성] 모양)
//  - 회원 본인 API 키로 만든다. 키는 설정 › API 연결 한 곳에서만 넣고, 여기서는 설정 창을 연다 (사장님)
//  - 이미지: ChatGPT(OpenAI) · Gemini / 동영상·음악: Gemini
//  - 만든 것은 [미디어](이 프로젝트)에 들어간다. 타임라인에는 ＋ 를 누르거나 끌어다 놓을 때만
import React, { useEffect, useRef, useState } from "react";
import type { LibItem, Project } from "./types";
import { DRAG_MEDIA, thumbDragImage, errText, isStopped, mediaDrag, videoBridge } from "./types";
import { IMAGE_STYLES, imagePrompt } from "@/lib/studio-video/imageStyles";
import { AudioTile } from "./AudioTile";
import { markLen } from "./srcMarks";
import { Btn, C, FONT, Icon } from "./ui";

type Prov = "chatgpt" | "gemini";
type AiItem = { id: string; keyHas?: boolean; keyMasked?: string };
type Ai = { list?: () => Promise<AiItem[]>; onWriterChanged?: (fn: () => void) => () => void };
const studioAi = (): Ai | undefined => (typeof window === "undefined" ? undefined : (window as unknown as { gongsilStudio?: { ai?: Ai } }).gongsilStudio?.ai);

/** 설정 › API 연결 */
const openKeySettings = () => window.dispatchEvent(new CustomEvent("ns:open-settings", { detail: "api" }));

const NAMES: Record<Prov, string> = { chatgpt: "ChatGPT", gemini: "Gemini" };
const RATIOS = ["9:16", "16:9", "1:1", "4:5"];
const AUTO_MOTION = "Choose the most fitting natural, cinematic camera and subject motion for this scene. Keep it smooth and subtle; do not change the scene.";

type Ref = { path: string; thumb: string; name: string };
type Mem = { text: string; ref: Ref | null; made: LibItem[]; busy: string; err: string };
// 다른 칸에 다녀와도 쓰던 글·만드는 중인 일이 남게 — 프로젝트·종류마다
const mem = new Map<string, Mem>();
const subs = new Set<() => void>();
const memOf = (k: string): Mem => mem.get(k) || { text: "", ref: null, made: [], busy: "", err: "" };
const put = (k: string, patch: Partial<Mem>) => { mem.set(k, { ...memOf(k), ...patch }); subs.forEach((f) => f()); };

const load = (k: string, d: string) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };

export function GenPanel({ kind, project, onMade, onPlus, onPeek, peek }: {
  kind: "image" | "video" | "music";
  project: Project;
  /** 다 만든 것 → 이 프로젝트 [미디어]에 */
  onMade: (dir: string, item: LibItem) => void;
  /** 재생 막대 자리에 넣기 */
  onPlus: (item: LibItem) => void | Promise<void>;
  /** 가운데 플레이어로 미리 보기 */
  onPeek: (item: LibItem) => void;
  /** 지금 미리 보는 자료 자리 */
  peek?: { url: string; t: number; dur: number } | null;
}) {
  const b = videoBridge();
  const isV = kind === "video", isM = kind === "music";
  const [sec, setSecS] = useState(() => Number(load("gsv:genMusicSec", "30")) || 30);
  const [vocal, setVocal] = useState(false);
  const mk = `${project.dir}|${kind}`;
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  const m = memOf(mk);

  const [prov, setProvS] = useState<Prov>(() => (load("gsv:genProv", "gemini") === "chatgpt" ? "chatgpt" : "gemini"));
  const use: Prov = isV || isM ? "gemini" : prov;
  const [style, setStyleS] = useState(() => load("gsv:genStyle", ""));
  const [ratio, setRatio] = useState<string>(isV ? (["16:9", "4:3"].includes(project.ratio) ? "16:9" : "9:16") : RATIOS.includes(project.ratio) ? project.ratio : "9:16");
  const [ask, setAsk] = useState(false); // 동영상 — 요금 확인
  const [refOpen, setRefOpen] = useState(false);

  // 키 상태 — null = 아직 모름
  const [keys, setKeys] = useState<AiItem[] | null>(null);
  const loadKeys = useRef(async () => {
    const l = await studioAi()?.list?.().catch(() => null);
    setKeys(l || []);
  });
  useEffect(() => {
    void loadKeys.current();
    return studioAi()?.onWriterChanged?.(() => void loadKeys.current()); // [AI 설정]에서 넣거나 지우면 바로
  }, []);
  const cur = keys?.find((x) => x.id === use);
  const hasKey = Boolean(cur?.keyHas);
  // 이 영상에 쓴 사진 — 참고 사진·첫 장면으로 고르기
  const abs = (p: string) => (/^([a-z]:[\\/]|[\\/]{2})/i.test(p) ? p : `${project.dir}\\${p}`);
  const photos: Ref[] = Object.values(project.assets || {}).filter((a) => a.kind === "image" && a.path && !a.missing && a.source !== "sticker" && !/^(뉴스자막|스티커)_/.test(a.name || "")).map((a) => ({ path: abs(a.path), thumb: a.thumb || a.url, name: a.name }));
  const fromPc = async () => {
    try {
      const it = (await b?.lib.pick({ kinds: "media" }))?.find((x) => x.kind === "image");
      if (it?.path) { put(mk, { ref: { path: it.path, thumb: it.thumb || it.url, name: it.name }, err: "" }); setRefOpen(false); }
    } catch (e) {
      put(mk, { err: errText(e) });
    }
  };

  const text = m.text.trim();
  const ready = hasKey && !m.busy && (isV ? Boolean(text || m.ref) : Boolean(text));
  const make = async () => {
    if (!b || !ready) return;
    setAsk(false);
    const dir = project.dir;
    put(mk, { err: "", busy: isM ? "음악을 만드는 중… (몇 분 걸릴 수 있어요)" : isV ? "동영상을 만드는 중… (보통 1~3분)" : "이미지를 그리는 중… (보통 30초~1분)" });
    try {
      let it: LibItem;
      if (isM) {
        if (!b.ai.music) throw new Error("앱을 껐다 켜 주세요 (AI 음악 기능을 새로 연결해요)");
        it = await b.ai.music(text, { seconds: sec, vocal });
      } else if (isV) {
        if (!b.ai.video) throw new Error("앱을 껐다 켜 주세요 (AI 동영상 기능을 새로 연결해요)");
        it = await b.ai.video(dir, text || AUTO_MOTION, { ratio, ...(m.ref ? { image: m.ref.path } : {}) });
      } else {
        const st = IMAGE_STYLES.find((x) => x.id === style);
        it = await b.ai.image(dir, st ? imagePrompt(text, st) : text, { ratio, ai: { provider: use, mode: "api" }, ...(m.ref ? { files: [m.ref.path] } : {}) });
      }
      if (!it) throw new Error("만든 파일을 받지 못했어요. 다시 해 주세요.");
      onMade(dir, it);
      put(mk, { busy: "", made: [it, ...memOf(mk).made] });
    } catch (e) {
      put(mk, { busy: "", err: isStopped(e) ? "중지했어요." : errText(e) });
    }
  };

  const sel: React.CSSProperties = { height: 28, minWidth: 0, padding: "0 6px", borderRadius: 5, border: `1px solid ${C.line2}`, background: C.panel2, color: C.text, fontSize: 12, fontFamily: FONT };
  const small: React.CSSProperties = { fontSize: 11.5, lineHeight: 1.55, color: C.dim, wordBreak: "keep-all" };
  const drag = (e: React.DragEvent, it: LibItem) => {
    e.dataTransfer.setData(DRAG_MEDIA, JSON.stringify({ lib: it }));
    e.dataTransfer.effectAllowed = "copy";
    thumbDragImage(e, 1);
    Object.assign(mediaDrag, { len: markLen(it.id, it.kind === "video" ? it.duration || 3 : it.kind === "audio" ? it.duration || 5 : 3), name: it.name, thumb: it.thumb, audio: it.kind === "audio" });
  };

  return (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0, color: C.text, fontFamily: FONT }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>{isM ? "AI 음악 만들기" : isV ? "AI 동영상" : "AI 이미지"}</div>

        {/* 글 상자 — 참고 사진(＋) · 설명 · 고르기 */}
        <div style={{ border: `1px solid ${C.line2}`, borderRadius: 8, background: C.bg, padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
          {!isM && <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" disabled={Boolean(m.busy)} onClick={() => setRefOpen(!refOpen)} title={isV ? "움직이게 할 사진 (첫 장면)" : "참고할 사진"}
              style={{ width: 48, height: 48, flexShrink: 0, padding: 0, borderRadius: 7, border: `1px solid ${C.line2}`, background: C.panel2, color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {m.ref ? <img src={m.ref.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Icon name="plus" size={18} />}
            </button>
            <div style={{ flex: 1, minWidth: 0, ...small }}>
              {m.ref ? <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: C.sub }}>{m.ref.name}</span> : isV ? "움직이게 할 사진 (없어도 돼요)" : "참고할 사진 (없어도 돼요)"}
              {m.ref && !m.busy && <button type="button" onClick={() => put(mk, { ref: null })} style={{ border: 0, padding: 0, background: "transparent", color: C.sel, fontSize: 11.5, fontFamily: FONT, cursor: "pointer" }}>사진 빼기</button>}
            </div>
          </div>}
          {refOpen && !m.busy && (
            <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: 8, display: "flex", flexDirection: "column", gap: 8 }}>
              <Btn small onClick={() => void fromPc()}>내 PC에서 고르기</Btn>
              {photos.length > 0 && <div style={small}>이 영상에 쓴 사진</div>}
              {photos.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))", gap: 5, maxHeight: 150, overflowY: "auto" }}>
                  {photos.map((p) => (
                    <button key={p.path} type="button" title={p.name} onClick={() => { put(mk, { ref: p }); setRefOpen(false); }} style={{ height: 52, padding: 0, border: `1px solid ${m.ref?.path === p.path ? C.sel : C.line2}`, borderRadius: 5, overflow: "hidden", background: C.panel2, cursor: "pointer" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <textarea value={m.text} disabled={Boolean(m.busy)} rows={6} onChange={(e) => put(mk, { text: e.target.value })} onKeyDown={(e) => e.stopPropagation()}
            placeholder={isM ? "어떤 음악을 만들까요? 예: 아파트 소개 영상에 깔 밝고 경쾌한 피아노, 신뢰감 있는 느낌" : isV ? "어떤 동영상을 만들까요? 사진을 넣었으면 어떻게 움직일지 써 주세요. 예: 거실 안쪽으로 천천히 다가가기" : "어떤 이미지를 만들까요? 예: 햇살이 드는 넓은 거실, 창밖으로 공원이 보임"}
            style={{ width: "100%", boxSizing: "border-box", padding: 0, border: 0, outline: "none", background: "transparent", color: C.text, fontSize: 13, lineHeight: 1.6, fontFamily: FONT, resize: "vertical", minHeight: 90 }} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {isV || isM ? <span style={{ ...sel, display: "inline-flex", alignItems: "center" }}>Gemini</span> : (
              <select aria-label="AI" value={prov} disabled={Boolean(m.busy)} onChange={(e) => { const v = e.target.value as Prov; setProvS(v); keep("gsv:genProv", v); }} style={sel}>
                <option value="gemini">Gemini</option>
                <option value="chatgpt">ChatGPT</option>
              </select>
            )}
            {!isV && !isM && (
              <select aria-label="스타일" value={style} disabled={Boolean(m.busy)} onChange={(e) => { setStyleS(e.target.value); keep("gsv:genStyle", e.target.value); }} style={{ ...sel, maxWidth: 130 }}>
                <option value="">스타일 없음</option>
                {IMAGE_STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            )}
            {isM ? (<>
              <select aria-label="길이" value={sec} disabled={Boolean(m.busy)} onChange={(e) => { setSecS(Number(e.target.value)); keep("gsv:genMusicSec", e.target.value); }} style={sel}>
                {([[30, "30초"], [60, "약 1분"], [120, "약 2분"], [180, "약 3분"], [240, "약 4분"]] as const).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
              <select aria-label="노래" value={vocal ? "1" : ""} disabled={Boolean(m.busy)} onChange={(e) => setVocal(Boolean(e.target.value))} style={sel}>
                <option value="">반주만</option>
                <option value="1">노래 넣기</option>
              </select>
            </>) : <select aria-label="비율" value={ratio} disabled={Boolean(m.busy)} onChange={(e) => setRatio(e.target.value)} style={sel}>
              {(isV ? ["9:16", "16:9"] : RATIOS).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>}
          </div>
        </div>

        {/* API 키 — 넣기·바꾸기는 설정에서 */}
        {keys !== null && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, ...small }}>
            <span style={{ flex: 1, minWidth: 0 }}>{hasKey ? `${NAMES[use]} API 키 ${cur?.keyMasked || "있음"}` : `${NAMES[use]} API 키가 필요해요`}</span>
            {hasKey ? <button type="button" onClick={openKeySettings} style={{ border: 0, padding: 0, background: "transparent", color: C.sel, fontSize: 11.5, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>설정에서 바꾸기</button>
              : <Btn small primary onClick={openKeySettings}>설정에서 키 넣기</Btn>}
          </div>
        )}

        {m.err && <div style={{ fontSize: 12, lineHeight: 1.55, color: "#f87171", wordBreak: "keep-all" }}>{m.err}</div>}

        {m.made.length > 0 && (<>
          <div style={small}>만든 것 — [미디어]에도 들어가 있어요. ＋를 누르거나 타임라인으로 끌어다 놓으세요.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: 7 }}>
            {m.made.map((it) => (
              <div key={it.id} draggable onDragStart={(e) => drag(e, it)} onDragEnd={() => { mediaDrag.len = 0; }} onClick={() => onPeek(it)} title={it.name}
                style={{ position: "relative", height: 92, borderRadius: 6, overflow: "hidden", background: C.bg, border: `1px solid ${C.line2}`, cursor: "pointer" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {it.kind === "audio" ? <AudioTile url={it.url} dur={it.duration} pos={peek && peek.url === it.url && peek.dur > 0 ? peek.t / peek.dur : -1} /> : it.thumb || it.kind === "image" ? <img src={it.thumb || it.url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <video src={it.url} muted preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                <button type="button" title="타임라인에 넣기" onClick={(e) => { e.stopPropagation(); void onPlus(it); }}
                  style={{ position: "absolute", right: 5, bottom: 5, width: 24, height: 24, padding: 0, border: 0, borderRadius: 12, background: C.sel, color: C.selText, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Icon name="plus" size={14} /></button>
              </div>
            ))}
          </div>
        </>)}
      </div>

      {/* 아래 — 만들기 */}
      <div style={{ flexShrink: 0, borderTop: `1px solid ${C.line}`, padding: "9px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
        {ask && <div style={{ fontSize: 12, lineHeight: 1.55, color: C.sub, wordBreak: "keep-all" }}>{isM ? `회원님 Gemini 키로 요금이 나가요. 한 번에 ${sec <= 30 ? "$0.04" : "$0.10"} (2026년 12월 Google 가격표)예요. 만들까요?` : "회원님 Gemini 키로 요금이 나가요. 1초에 약 $0.10 (2026년 10월 Google 가격표)이고, 1~3분쯤 걸려요. 만들까요?"}</div>}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 7 }}>
          {m.busy && <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: C.sub }}>{m.busy}</span>}
          {ask && <Btn small onClick={() => setAsk(false)}>취소</Btn>}
          <Btn small primary disabled={!ready} title={keys !== null && !hasKey ? "먼저 설정에서 API 키를 넣어 주세요" : undefined} onClick={() => ((isV || isM) && !ask ? setAsk(true) : void make())}>{ask ? "만들기" : "생성"}</Btn>
        </div>
      </div>
    </div>
  );
}
