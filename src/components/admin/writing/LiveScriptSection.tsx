"use client";
/**
 * [라이브대본] 메뉴 (2026-12-18 사장님) — 말하며 녹화할 대본을 큐시트까지 만든다.
 *  ① 대본 → ② 화면구성(템플릿 · 나중에 포토studio) → ③ 큐시트(문단마다 화면·자막·헤드라인) → ④ 녹화 → ⑤ 편집
 *  큐시트는 속에서 프롬프터 대본(# 제목 · #01 자료 · ## 자막)으로 바뀌어 녹화 창에 들어간다 — 회원은 기호를 몰라도 된다.
 *  글·고른 것은 이 PC 브라우저(localStorage), 사진·동영상은 IndexedDB 에 저절로 저장.
 */
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { askApp, inApp } from "@/components/admin/appOnly";
import { loadPrompter, savePrompter, type LiveHandoff } from "@/components/admin/studio-video/Flows";

type Tpl = LiveHandoff["tpl"];
type Row = { media?: number | null; cap?: string; head?: string }; // media: 없음=그대로 · 0=모니터 · N=자료 N번
type FileMeta = { slot: number; name: string; kind: "image" | "video" };
type Doc = { title: string; script: string; tpl: Tpl | ""; rows: Row[]; files: FileMeta[] };

const KEY = "gsv:live";
const NAVY = "#1a3a6b";
const LINE = "#e5e7eb";
const SUB = "#64748b";

const TPLS: { id: Tpl; name: string; desc: string; media: boolean; cap: boolean; head: boolean }[] = [
  { id: "news", name: "뉴스형", desc: "자료 큰 창 + 카메라 창 + 로고·헤드라인·이름표·자막", media: true, cap: true, head: true },
  { id: "pip", name: "자료 꽉 + 작은 카메라", desc: "자료가 화면 가득, 카메라는 구석에 작게", media: true, cap: false, head: false },
  { id: "lr", name: "좌우 반반", desc: "자료와 카메라가 반씩", media: true, cap: false, head: false },
  { id: "cam", name: "카메라만", desc: "얼굴만 — 자막은 편집에서 대본으로", media: false, cap: false, head: false },
];

/* ── 사진·동영상 저장 (IndexedDB) ── */
const idb = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open("gsv-live", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function putFile(slot: number, f: File) {
  const db = await idb();
  await new Promise<void>((ok, no) => { const t = db.transaction("files", "readwrite"); t.objectStore("files").put(f, slot); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
}
async function getFile(slot: number): Promise<File | null> {
  const db = await idb();
  return new Promise((ok) => { const q = db.transaction("files").objectStore("files").get(slot); q.onsuccess = () => ok((q.result as File) || null); q.onerror = () => ok(null); });
}
async function delFile(slot: number) {
  const db = await idb();
  db.transaction("files", "readwrite").objectStore("files").delete(slot);
}

const blank = (): Doc => ({ title: "", script: "", tpl: "", rows: [], files: [] });
function load(): Doc {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (v && typeof v.script === "string") return { ...blank(), ...v };
  } catch {}
  return blank();
}
/** 대본 → 문단 (빈 줄로 나눔) */
const paras = (s: string) => s.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
const two = (n: number) => String(n).padStart(2, "0");

/** 큐시트 → 프롬프터 대본 (# 제목 · #01 · ## 자막) */
function compile(d: Doc): string {
  const t = TPLS.find((x) => x.id === d.tpl) || TPLS[0];
  let lastHead = "", lastCap = "";
  return paras(d.script).map((p, i) => {
    const r = d.rows[i] || {};
    const out: string[] = [];
    const head = (r.head || "").trim();
    if (t.head && head && head !== lastHead) { out.push(...head.split("/").map((h) => `# ${h.trim()}`).filter((h) => h.length > 2).slice(0, 2)); lastHead = head; }
    if (t.media && typeof r.media === "number") out.push(`#${two(r.media)}`);
    const cap = (r.cap || "").trim();
    if (t.cap && cap && cap !== lastCap) { out.push(`## ${cap}`); lastCap = cap; }
    out.push(p);
    return out.join("\n");
  }).join("\n\n");
}

export default function LiveScriptSection() {
  const router = useRouter();
  const [d, setD] = useState<Doc>(blank);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(1);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const pickRow = useRef<number>(-1);

  useEffect(() => {
    const v = load();
    setD(v);
    setStep(!v.script.trim() ? 1 : !v.tpl ? 2 : 3);
    setReady(true);
    // 저장한 사진·동영상 작은 그림
    const urls: Record<number, string> = {};
    Promise.all(v.files.map(async (f) => { const b = await getFile(f.slot).catch(() => null); if (b) urls[f.slot] = URL.createObjectURL(b); })).then(() => setThumbs(urls));
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {}
  }, [d, ready]);

  const tpl = TPLS.find((x) => x.id === d.tpl);
  const ps = useMemo(() => paras(d.script), [d.script]);
  const setRow = (i: number, r: Partial<Row>) => setD((o) => { const rows = o.rows.slice(); while (rows.length <= i) rows.push({}); rows[i] = { ...rows[i], ...r }; return { ...o, rows }; });
  const fileOf = (n: number) => d.files.find((f) => f.slot === n);

  const addFiles = async (fl: FileList | null) => {
    const list = [...(fl || [])].filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (!list.length) return;
    const used = new Set(d.files.map((f) => f.slot));
    const add: FileMeta[] = [];
    const urls: Record<number, string> = {};
    let n = 1;
    for (const f of list) {
      while (used.has(n)) n++;
      used.add(n);
      await putFile(n, f).catch(() => {});
      add.push({ slot: n, name: f.name, kind: f.type.startsWith("video/") ? "video" : "image" });
      urls[n] = URL.createObjectURL(f);
    }
    setThumbs((t) => ({ ...t, ...urls }));
    setD((o) => ({ ...o, files: [...o.files, ...add].sort((a, b) => a.slot - b.slot) }));
    if (pickRow.current >= 0) setRow(pickRow.current, { media: add[0].slot });
    pickRow.current = -1;
  };
  const removeFile = (slot: number) => {
    void delFile(slot).catch(() => {});
    setD((o) => ({ ...o, files: o.files.filter((f) => f.slot !== slot), rows: o.rows.map((r) => (r.media === slot ? { ...r, media: undefined } : r)) }));
  };

  const missing = tpl?.media ? d.rows.slice(0, ps.length).filter((r) => typeof r.media === "number" && r.media > 0 && !fileOf(r.media)).length : 0;

  const goRecord = async () => {
    if (!inApp()) { askApp("record"); return; }
    if (!tpl) { setStep(2); return; }
    setBusy(true);
    try {
      savePrompter({ ...loadPrompter(), on: true, text: compile(d) });
      const files: LiveHandoff["files"] = [];
      for (const f of d.files) { const b = await getFile(f.slot).catch(() => null); if (b) files.push({ slot: f.slot, file: b instanceof File ? b : new File([b], f.name, { type: (b as Blob).type }) }); }
      (globalThis as { __gsvLive?: LiveHandoff }).__gsvLive = { at: Date.now(), tpl: tpl.id, files };
      sessionStorage.setItem("gs-video-flow", "record");
      router.push("?menu=video", { scroll: false });
    } catch {
      setMsg("녹화 창으로 넘기지 못했어요. 다시 눌러 주세요.");
    } finally { setBusy(false); }
  };

  const STEPS = ["대본", "화면구성", "큐시트", "녹화", "편집"];
  const can = (n: number) => n === 1 || (n === 2 && ps.length > 0) || (n >= 3 && ps.length > 0 && Boolean(tpl));
  const btn = (primary: boolean): React.CSSProperties => ({ padding: "10px 18px", borderRadius: 8, border: `1px solid ${primary ? NAVY : LINE}`, background: primary ? NAVY : "#fff", color: primary ? "#fff" : "#111827", fontSize: 15, fontWeight: 700, cursor: "pointer" });
  const cell: React.CSSProperties = { padding: "10px 8px", borderTop: `1px solid ${LINE}`, verticalAlign: "top" };
  const input: React.CSSProperties = { width: "100%", padding: "7px 9px", border: `1px solid ${LINE}`, borderRadius: 6, fontSize: 14, fontFamily: "inherit", boxSizing: "border-box" };

  if (!ready) return null;
  return (
    <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: "auto", background: "#fff", color: "#111827" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 28px 60px" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
          <div style={{ fontSize: 24, fontWeight: 800 }}>라이브대본</div>
          <div style={{ fontSize: 14.5, color: SUB }}>말하면서 녹화할 대본 — 화면구성과 큐시트까지 만들고 바로 녹화해요</div>
          <div style={{ flex: 1 }} />
          <button type="button" style={{ ...btn(false), padding: "7px 12px", fontSize: 13.5 }} onClick={() => { if (window.confirm("지금 대본·큐시트를 지우고 새로 시작할까요?")) { d.files.forEach((f) => void delFile(f.slot).catch(() => {})); setD(blank()); setThumbs({}); setStep(1); } }}>새로 시작</button>
        </div>

        {/* 단계 */}
        <div style={{ display: "flex", gap: 8, margin: "20px 0 24px" }}>
          {STEPS.map((s, i) => {
            const n = i + 1, on = step === n, ok = can(n);
            return (
              <button key={s} type="button" disabled={!ok} onClick={() => setStep(n)}
                style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, padding: "11px 14px", borderRadius: 10, border: `1.5px solid ${on ? NAVY : LINE}`, background: on ? "#eef2f8" : "#fff", color: ok ? "#111827" : "#cbd5e1", fontSize: 15, fontWeight: 800, cursor: ok ? "pointer" : "default", textAlign: "left" }}>
                <span style={{ width: 24, height: 24, borderRadius: 12, background: on ? NAVY : ok ? "#94a3b8" : "#e2e8f0", color: "#fff", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{n}</span>{s}
              </button>
            );
          })}
        </div>

        {step === 1 && (
          <div>
            <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="제목 (예: 은마아파트 재건축 이야기)" style={{ ...input, fontSize: 17, fontWeight: 700, padding: "11px 12px", marginBottom: 10 }} />
            <textarea value={d.script} onChange={(e) => setD({ ...d, script: e.target.value })} rows={18}
              placeholder={"읽을 글만 쓰세요.\n\n빈 줄로 문단을 나누면, 문단마다 화면·자막을 바꿀 수 있어요 (③ 큐시트)."}
              style={{ ...input, fontSize: 16, lineHeight: 1.8, padding: "14px 16px", resize: "vertical" }} />
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
              <div style={{ fontSize: 13.5, color: SUB }}>문단 {ps.length}개 · {d.script.replace(/\s/g, "").length}자 · 읽는 데 약 {Math.max(1, Math.round(d.script.replace(/\s/g, "").length / 5 / 6) / 10)}분</div>
              <div style={{ flex: 1 }} />
              <button type="button" style={btn(true)} disabled={!ps.length} onClick={() => setStep(2)}>다음 · 화면구성 →</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>템플릿 고르기</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
              {TPLS.map((t) => {
                const on = d.tpl === t.id;
                return (
                  <button key={t.id} type="button" onClick={() => setD({ ...d, tpl: t.id })}
                    style={{ padding: 10, borderRadius: 12, border: `2px solid ${on ? NAVY : LINE}`, background: on ? "#eef2f8" : "#fff", cursor: "pointer", textAlign: "left" }}>
                    <TplThumb id={t.id} />
                    <div style={{ fontSize: 15, fontWeight: 800, marginTop: 8, color: "#111827" }}>{on ? "✓ " : ""}{t.name}</div>
                    <div style={{ fontSize: 12.5, color: SUB, marginTop: 3, lineHeight: 1.5 }}>{t.desc}</div>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 16, padding: "12px 14px", borderRadius: 10, background: "#f8fafc", border: `1px dashed ${LINE}`, fontSize: 13.5, color: SUB, lineHeight: 1.7 }}>
              <b style={{ color: "#111827" }}>포토studio에서 만들기</b> — 배경·로고를 직접 디자인해 가져오는 것은 다음 단계에서 붙여요.
              창 크기·자리·배경·로고는 녹화 창에서도 지금처럼 고칠 수 있어요.
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button type="button" style={btn(false)} onClick={() => setStep(1)}>← 대본</button>
              <div style={{ flex: 1 }} />
              <button type="button" style={btn(true)} disabled={!tpl} onClick={() => setStep(3)}>다음 · 큐시트 →</button>
            </div>
          </div>
        )}

        {step === 3 && tpl && (
          <div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 6 }}>
              <div style={{ fontSize: 16, fontWeight: 800 }}>큐시트</div>
              <div style={{ fontSize: 13.5, color: SUB }}>{tpl.name} · 문단마다 고르면, 프롬프터의 파란 선이 그 문단에 닿을 때 바뀌어요. 비워 두면 앞 문단 그대로.</div>
            </div>
            {tpl.media && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", margin: "12px 0" }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: SUB }}>자료</span>
                {d.files.map((f) => (
                  <div key={f.slot} style={{ position: "relative", width: 104, border: `1px solid ${LINE}`, borderRadius: 8, overflow: "hidden" }}>
                    <Thumb url={thumbs[f.slot]} kind={f.kind} />
                    <div style={{ fontSize: 11.5, padding: "3px 5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><b style={{ color: NAVY }}>#{two(f.slot)}</b> {f.name}</div>
                    <button type="button" title="이 자료 빼기" onClick={() => removeFile(f.slot)} style={{ position: "absolute", top: 3, right: 3, width: 20, height: 20, padding: 0, border: 0, borderRadius: 10, background: "rgba(0,0,0,.65)", color: "#fff", fontSize: 13, lineHeight: "20px", cursor: "pointer" }}>×</button>
                  </div>
                ))}
                <button type="button" onClick={() => { pickRow.current = -1; pick.current?.click(); }} style={{ width: 104, height: 80, border: `1px dashed #94a3b8`, borderRadius: 8, background: "#fff", color: SUB, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>＋ 사진·동영상</button>
              </div>
            )}
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ color: SUB, fontSize: 13, textAlign: "left" }}>
                  <th style={{ padding: "6px 8px", width: 36 }}>#</th>
                  <th style={{ padding: "6px 8px" }}>읽을 글</th>
                  {tpl.media && <th style={{ padding: "6px 8px", width: 190 }}>화면 (왼쪽 큰 창)</th>}
                  {tpl.cap && <th style={{ padding: "6px 8px", width: 200 }}>자막</th>}
                  {tpl.head && <th style={{ padding: "6px 8px", width: 200 }}>헤드라인</th>}
                </tr>
              </thead>
              <tbody>
                {ps.map((p, i) => {
                  const r = d.rows[i] || {};
                  const f = typeof r.media === "number" && r.media > 0 ? fileOf(r.media) : undefined;
                  const bad = typeof r.media === "number" && r.media > 0 && !f;
                  return (
                    <tr key={i}>
                      <td style={{ ...cell, color: SUB, fontWeight: 700 }}>{i + 1}</td>
                      <td style={{ ...cell, lineHeight: 1.65, whiteSpace: "pre-wrap" }}>{p.length > 140 ? p.slice(0, 140) + "…" : p}</td>
                      {tpl.media && (
                        <td style={cell}>
                          {f && <div style={{ width: 120, marginBottom: 5, borderRadius: 6, overflow: "hidden", border: `1px solid ${LINE}` }}><Thumb url={thumbs[f.slot]} kind={f.kind} /></div>}
                          <select value={r.media === undefined || r.media === null ? "" : String(r.media)} style={{ ...input, borderColor: bad ? "#dc2626" : LINE, color: bad ? "#dc2626" : "#111827" }}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v === "add") { pickRow.current = i; pick.current?.click(); return; }
                              setRow(i, { media: v === "" ? undefined : Number(v) });
                            }}>
                            <option value="">{i === 0 ? "모니터 화면 (처음)" : "그대로"}</option>
                            <option value="0">모니터 화면</option>
                            {d.files.map((x) => <option key={x.slot} value={x.slot}>#{two(x.slot)} {x.kind === "image" ? "사진" : "동영상"} · {x.name}</option>)}
                            {bad && <option value={String(r.media)}>#{two(r.media!)} (없음 — 다시 넣어 주세요)</option>}
                            <option value="add">＋ 사진·동영상 넣기</option>
                          </select>
                        </td>
                      )}
                      {tpl.cap && <td style={cell}><input value={r.cap || ""} onChange={(e) => setRow(i, { cap: e.target.value })} placeholder={i === 0 ? "자막 글" : "비우면 그대로"} style={input} /></td>}
                      {tpl.head && <td style={cell}><input value={r.head || ""} onChange={(e) => setRow(i, { head: e.target.value })} placeholder={i === 0 ? "헤드라인 (두 줄은 / 로)" : "비우면 그대로"} style={input} /></td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {missing > 0 && <div style={{ marginTop: 10, color: "#dc2626", fontSize: 13.5, fontWeight: 700 }}>빠진 자료가 {missing}개 있어요 — 빨간 칸에 사진·동영상을 다시 넣어 주세요.</div>}
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button type="button" style={btn(false)} onClick={() => setStep(2)}>← 화면구성</button>
              <div style={{ flex: 1 }} />
              <button type="button" style={btn(true)} onClick={() => setStep(4)}>다음 · 녹화 →</button>
            </div>
          </div>
        )}

        {step === 4 && tpl && (
          <div style={{ maxWidth: 640 }}>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 10 }}>녹화</div>
            <div style={{ fontSize: 14.5, color: "#334155", lineHeight: 1.8 }}>
              [녹화 창 열기]를 누르면 <b>{tpl.name}</b> 화면구성으로 녹화 창이 열리고, 대본은 프롬프터에, 자료는 번호 그대로 들어가요.<br />
              [미리 읽어 보기]로 화면·자막이 바뀌는 자리를 먼저 확인해 보세요.
            </div>
            {missing > 0 && <div style={{ marginTop: 10, color: "#dc2626", fontSize: 13.5, fontWeight: 700 }}>큐시트에 빠진 자료가 {missing}개 있어요.</div>}
            {msg && <div style={{ marginTop: 10, color: "#dc2626", fontSize: 13.5 }}>{msg}</div>}
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button type="button" style={btn(false)} onClick={() => setStep(3)}>← 큐시트</button>
              <button type="button" style={btn(true)} disabled={busy} onClick={() => void goRecord()}>{busy ? "여는 중…" : inApp() ? "● 녹화 창 열기" : "🔒 녹화 창 열기 (PC 앱)"}</button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div style={{ maxWidth: 640, fontSize: 14.5, color: "#334155", lineHeight: 1.8 }}>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 10, color: "#111827" }}>편집</div>
            녹화를 끝내면 동영상studio 편집 화면으로 바로 넘어가요. 대본의 읽을 글이 자막 글이 돼요.<br />
            <span style={{ color: SUB }}>큐시트의 자막·헤드라인을 편집 화면에 고칠 수 있는 클립으로 놓는 것은 다음 단계에서 붙여요.</span>
          </div>
        )}

        <input ref={pick} type="file" accept="image/*,video/*" multiple style={{ display: "none" }} onChange={(e) => { const fl = e.target.files; void addFiles(fl).finally(() => { e.target.value = ""; }); }} />
      </div>
    </div>
  );
}

function Thumb({ url, kind }: { url?: string; kind: "image" | "video" }) {
  const st: React.CSSProperties = { width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block", background: "#0f172a" };
  if (!url) return <div style={{ ...st, color: "#94a3b8", fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center" }}>{kind === "image" ? "사진" : "동영상"}</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return kind === "image" ? <img src={url} alt="" style={st} /> : <video src={url} muted style={st} />;
}

/** 템플릿 작은 그림 (16:9) */
function TplThumb({ id }: { id: Tpl }) {
  const mat = "#3b82f6", cam = "#f59e0b", red = "#c8341f";
  return (
    <svg viewBox="0 0 160 90" style={{ width: "100%", display: "block", borderRadius: 6, background: "#1e293b" }}>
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
