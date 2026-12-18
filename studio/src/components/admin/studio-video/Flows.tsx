"use client";
import { REALTY } from "@/studio/edition"; // 새 studio — 부동산 기능 스위치
import { askApp } from "../appOnly";

// 처음 화면(새로 만들기 · 프로젝트 열기) · 새로 만들기 창(만들 방법 4가지) · 촬영 영상 편집 · 롱폼→숏폼 · 녹화
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Clip, Folders, LibItem, Method, Project, Ratio, Recent, TrashItem } from "./types";
import { RATIO_LABEL, errText, fmtTime, uid, videoBridge, datedName, ymd } from "./types";
import { splitScript } from "./timeline";
import { useStudioWriter } from "@/components/admin/sections/useStudioWriter";
import { RecordMini, openMiniWindow } from "./RecordMini";
import { InkSettings } from "./InkSettings";
import { CamFxPanel } from "./CamFxPanel";
import { ColorDots } from "./ColorDots";
import { GFX_COLOR, GFX_COLORS, GFX_COL_ROWS, type ColKey, GFX_NAMES, drawNewsGfx, gOn, gPos, capAt, gfxItems, mediaCueAt, scriptCapAt, headAt, hasHeadCues, hasCapCues, mediaSpanAt, type Move, scriptCues, scriptLines, hasNewsLogo, okGfx, scriptHeads, setNewsLogoFile, type GKey, type NewsGfx } from "./newsGfx";
import { BG_PRESETS, COLOR_DEFAULT, COLOR_SWATCHES, NEWS_IMG_MAX, addNewsBgImageFile, backdropOf, backdropUrl, bgPresetThumb, colorStops, fxStream, getCamFx, getNewsBgImages, setCamFx, useCamFx, removeNewsBgImage } from "./camFx";
import { CAM_PHOTO_MAX, addCamPhotoFile, camPhotoStream, getCamPhotos, isCamPhoto, isFileSrc, recFileOf, recFileStream, removeCamPhoto, type CamPhoto, type RecFile, type RecMotion } from "./recordFiles";
import { listMyStudioVacancies } from "@/app/actions/studio";
import { Btn, C, DARK_VARS, FONT, Hint, Icon, Modal, Toggle, VolumeControl, Working, input, label } from "./ui";

/* ── 저장 폴더 설정 (처음 화면 [저장 폴더]) — 프로젝트·녹화·내보낸 영상. 앞으로 새로 만드는 것부터 ── */
function FoldersDialog({ onClose }: { onClose: () => void }) {
  const b = videoBridge()!;
  const [f, setF] = useState<Folders | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    b.project.folders?.().then(setF).catch((e) => setErr(errText(e)));
  }, [b]);
  const shown = (d: string) => {
    const parts = d.split(/[\\/]/).filter(Boolean);
    const di = parts.findIndex((x) => /^(documents|문서)$/i.test(x));
    return (di >= 0 ? ["문서", ...parts.slice(di + 1)] : parts).join(" › ");
  };
  const pick = async (k: "projectDir" | "recordDir" | "exportDir", title: string) => {
    if (!f) return;
    // 웹 — 저장 폴더는 왼쪽 메뉴 아래 [저장 폴더]에서 하나로 고른다 (예전엔 [바꾸기]가 아무 일도 안 했다, 2026-12-17)
    if ((b.project as { web?: boolean }).web || (b as { web?: boolean }).web) { alert("웹에서는 왼쪽 메뉴 맨 아래 [저장 폴더]에서 폴더를 고르시면 프로젝트·완성 영상이 그 폴더(05 동영상제작 · 06 완성영상)에 저장돼요."); return; }
    const cur = f[k] || f.defaults[k] || f.defaults.projectDir;
    const d = await b.project.pickFolder?.(title, cur);
    if (!d) return;
    setF(await b.project.setFolders!({ [k]: d === f.defaults[k] ? "" : d }));
  };
  const reset = async (k: "projectDir" | "recordDir" | "exportDir") => f && setF(await b.project.setFolders!({ [k]: "" }));
  const row = (k: "projectDir" | "recordDir" | "exportDir", name: string, desc: string, emptyText?: string) => {
    if (!f) return null;
    const v = f[k] || f.defaults[k];
    return (
      <div style={{ padding: "14px 0", borderBottom: `1px solid ${C.line}` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 15.5, fontWeight: 800 }}>{name}</span>
          <span style={{ fontSize: 13, color: C.dim }}>{desc}</span>
          {!f[k] && <span style={{ fontSize: 12, color: C.sub, border: `1px solid ${C.line2}`, borderRadius: 4, padding: "0 6px" }}>기본</span>}
        </div>
        <div title={v} style={{ fontSize: 14, color: C.text, margin: "6px 0 8px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v ? shown(v) : emptyText}</div>
        <div style={{ display: "flex", gap: 6 }}>
          <Btn small onClick={() => pick(k, `${name} 고르기`)}><Icon name="folder" size={15} />바꾸기</Btn>
          {v && <Btn small onClick={() => b.openPath(v)}><Icon name="open" size={15} />폴더 열기</Btn>}
          {f[k] && <Btn small onClick={() => reset(k)}><Icon name="undo" size={15} />기본으로</Btn>}
        </div>
      </div>
    );
  };
  return (
    <Modal title="저장 폴더" onClose={onClose} width={620} footer={<Btn primary onClick={onClose}>닫기</Btn>}>
      <div style={{ padding: "6px 24px 18px" }}>
        {!f ? <div style={{ padding: 20, color: err ? C.danger : C.sub }}>{err || "불러오는 중…"}</div> : (
          <>
            {row("projectDir", "프로젝트 저장 폴더", "새로 만드는 프로젝트 파일(.gss)")}
            {row("recordDir", "녹화 영상 저장 폴더", "영상 녹화하기 (녹화 창에서 바꿔도 여기에 들어가요)")}
            {row("exportDir", "내보낸 영상 폴더", "완성 영상", "프로젝트 파일(.gss)이 있는 폴더")}
            <div style={{ marginTop: 14 }}><Hint>이미 만든 프로젝트·녹화는 옮기지 않아요. 앞으로 새로 만드는 것부터 이 폴더에 저장돼요. 다른 폴더를 골라도 녹화·완성 영상은 [내 자료]에 그대로 보여요.</Hint></div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ── 처음 화면 ── */
const iconBtn: React.CSSProperties = { flexShrink: 0, width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 4, background: "transparent", color: "#8b95a3", cursor: "pointer" };
export function Home({ onNew, onOpenPick, onOpen, onImported, onLink }: { onNew: () => void; onOpenPick: () => void; onOpen: (dir: string) => void; onImported?: (p: Project) => void; /** [링크로 만들기] — 주소를 주면 읽고 요약해 대본까지 (앱, 2026-11-11 사장님) */ onLink?: (url: string) => void }) {
  const b = videoBridge()!;
  const web = Boolean((b as { web?: boolean }).web);
  const [importOpen, setImportOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  // 다른 사이트 글을 읽는 건 앱만 (웹은 나중에 — 2026-11-11 사장님)
  const canLink = !web && Boolean(onLink && (window as unknown as { gongsilStudio?: { column?: unknown } }).gongsilStudio?.column);
  const [recent, setRecent] = useState<Recent[] | null>(null);
  useEffect(() => {
    b.project.recent().then(setRecent).catch(() => setRecent([]));
  }, [b]);
  // 최근 프로젝트 이름 바꾸기 (연필) — 이름만 바뀌고 폴더는 그대로
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState("");
  const saveName = async (r: Recent) => {
    if (editing !== r.dir) return;
    setEditing("");
    const nm = draft.trim();
    if (!nm || nm === r.name || !b.project.rename) return;
    try {
      const saved = await b.project.rename(r.dir, nm);
      setRecent((list) => (list || []).map((x) => (x.dir === r.dir ? { ...x, name: saved } : x)));
    } catch (e) {
      alert(errText(e));
    }
  };
  // 검색 · 보기(이 PC에 기억) · 휴지통
  const [q, setQ] = useState("");
  const [view, setView] = useState<"grid" | "list">(() => {
    try {
      return localStorage.getItem("gsv:homeView") === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  });
  const setViewMode = (v: "grid" | "list") => {
    setView(v);
    try {
      localStorage.setItem("gsv:homeView", v);
    } catch {}
  };
  const shown = (recent || []).filter((r) => !q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase()));
  const [trashView, setTrashView] = useState(false);
  const [trash, setTrash] = useState<TrashItem[] | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  // 여러 개 고르기 — 최근 프로젝트(폴더) / 휴지통(id). 고르는 중에는 카드를 눌러도 열지 않고 고르기만
  const [sel, setSel] = useState<string[]>([]);
  const [tsel, setTsel] = useState<string[]>([]);
  const toggle = (arr: string[], set: (v: string[]) => void, k: string) => set(arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k]);
  const cardClick = (r: Recent) => {
    if (editing === r.dir) return;
    if (sel.length) toggle(sel, setSel, r.dir);
    else onOpen(r.dir);
  };
  const trashMany = async () => {
    if (!b.project.trash || !sel.length) return;
    const done: { id: string; name: string }[] = [];
    for (const dir of sel) {
      const r = (recent || []).find((x) => x.dir === dir);
      try {
        done.push({ id: await b.project.trash(dir), name: r?.name || "" });
      } catch (e) {
        alert(`${r?.name || dir}: ${errText(e)}`);
      }
    }
    setSel([]);
    reload();
    if (done.length) setToast({ text: `프로젝트 ${done.length}개를 휴지통으로 옮겼어요.`, undo: async () => { for (const d of done) await b.project.restore?.(d.id).catch(() => {}); reload(); } });
  };
  const restoreMany = async () => {
    for (const id of tsel) await b.project.restore?.(id).catch((e) => alert(errText(e)));
    const n = tsel.length;
    setTsel([]);
    setTrash((list) => (list || []).filter((y) => !tsel.includes(y.id)));
    setToast({ text: `프로젝트 ${n}개를 되살렸어요. 최근 프로젝트에 다시 보여요.` });
    reload();
  };
  const purgeMany = async () => {
    if (!tsel.length || !confirm(`고른 프로젝트 ${tsel.length}개를 영구 삭제할까요?\n되돌릴 수 없어요. 녹화 원본·내 자료는 지워지지 않아요.`)) return;
    for (const id of tsel) await b.project.purge?.(id).catch((e) => alert(errText(e)));
    setTrash((list) => (list || []).filter((y) => !tsel.includes(y.id)));
    setTsel([]);
  };
  const check = (on: boolean, onClick: () => void, show: boolean, extra?: React.CSSProperties) => (
    <span role="checkbox" aria-checked={on} onClick={(e) => { e.stopPropagation(); onClick(); }} title={on ? "고르기 풀기" : "고르기"}
      style={{ width: 22, height: 22, borderRadius: 5, border: `2px solid ${on ? C.accent : "rgba(255,255,255,0.85)"}`, background: on ? C.accent : "rgba(0,0,0,0.45)", display: show || on ? "flex" : "none", alignItems: "center", justifyContent: "center", color: "#fff", cursor: "pointer", flexShrink: 0, ...extra }}>
      {on && <Icon name="check" size={14} stroke={3} />}
    </span>
  );
  const [hoverDir, setHoverDir] = useState("");
  const [foldersOpen, setFoldersOpen] = useState(false);
  const reload = () => b.project.recent().then(setRecent).catch(() => {});
  const openTrash = () => {
    setTrashView(true);
    setTrash(null);
    b.project.trashList?.().then(setTrash).catch(() => setTrash([]));
  };
  const toTrash = async (r: Recent) => {
    if (!b.project.trash) return;
    try {
      const id = await b.project.trash(r.dir);
      setRecent((list) => (list || []).filter((x) => x.dir !== r.dir));
      setToast({ text: `'${r.name}' 프로젝트를 휴지통으로 옮겼어요.`, undo: async () => { await b.project.restore?.(id).catch((e) => alert(errText(e))); reload(); } });
    } catch (e) {
      alert(errText(e));
    }
  };
  const restoreOne = async (x: TrashItem) => {
    try {
      await b.project.restore!(x.id);
      setTrash((list) => (list || []).filter((y) => y.id !== x.id));
      setToast({ text: `'${x.name}' 프로젝트를 되살렸어요. 최근 프로젝트에 다시 보여요.` });
      reload();
    } catch (e) {
      alert(errText(e));
    }
  };
  const purgeOne = async (x: TrashItem) => {
    if (!confirm(`'${x.name}' 프로젝트를 영구 삭제할까요?\n프로젝트 폴더(목소리·내보낸 영상 포함)가 지워지고 되돌릴 수 없어요.\n녹화 원본·내 자료는 지워지지 않아요.`)) return;
    try {
      await b.project.purge!(x.id);
      setTrash((list) => (list || []).filter((y) => y.id !== x.id));
    } catch (e) {
      alert(errText(e));
    }
  };
  const emptyTrash = async () => {
    if (!trash?.length || !confirm(`휴지통의 프로젝트 ${trash.length}개를 모두 영구 삭제할까요?\n되돌릴 수 없어요. 녹화 원본·내 자료는 지워지지 않아요.`)) return;
    try {
      await b.project.purge!("all");
      setTrash([]);
    } catch (e) {
      alert(errText(e));
    }
  };
  const tbtn = (on: boolean): React.CSSProperties => ({ height: 32, padding: "0 12px", borderRadius: 5, border: `1px solid ${on ? C.accent : C.line2}`, background: "transparent", color: C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" });
  // 이름 줄 — 연필(이름 바꾸기) · 휴지통
  const nameRow = (r: Recent) =>
    editing === r.dir ? (
      // 이름 고치기 — 엔터·바깥 누르기: 저장, Esc: 그만두기
      <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") saveName(r); if (e.key === "Escape") setEditing(""); }}
        onBlur={() => saveName(r)}
        style={{ ...input, height: 30, fontSize: 14.5, fontWeight: 700, padding: "0 8px", width: "100%", boxSizing: "border-box" }} />
    ) : (
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</span>
        {b.project.rename && (
          <button type="button" title="이름 바꾸기" onClick={(e) => { e.stopPropagation(); setDraft(r.name); setEditing(r.dir); }} style={iconBtn}>
            <Icon name="pen" size={15} />
          </button>
        )}
        {b.project.trash && (
          <button type="button" title="휴지통으로 (되살릴 수 있어요)" onClick={(e) => { e.stopPropagation(); toTrash(r); }} style={iconBtn}>
            <Icon name="trash" size={15} />
          </button>
        )}
      </div>
    );
  const big = (icon: string, title: string, desc: string, onClick: () => void, primary?: boolean) => (
    <button type="button" onClick={onClick}
      style={{ width: 300, height: 220, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, borderRadius: 8, border: `1px solid ${primary ? C.accent : C.line2}`, background: primary ? C.accent : C.card, color: primary ? "#fff" : C.text, cursor: "pointer", fontFamily: FONT }}>
      <span style={{ width: 52, height: 52, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${primary ? "rgba(255,255,255,0.7)" : C.line2}` }}><Icon name={icon} size={28} /></span>
      <span style={{ fontSize: 21, fontWeight: 800 }}>{title}</span>
      <span style={{ fontSize: 15, opacity: 0.85, lineHeight: 1.5, padding: "0 24px", textAlign: "center" }}>{desc}</span>
    </button>
  );
  return (
    <div style={{ flex: 1, overflowY: "auto", background: C.bg, color: C.text, fontFamily: FONT }}>
      {foldersOpen && <FoldersDialog onClose={() => setFoldersOpen(false)} />}
      <div style={{ maxWidth: 980, margin: "0 auto", padding: "64px 24px" }}>
        <div style={{ display: "flex", justifyContent: "center", gap: 24 }}>
          {/* 웹·앱 같은 카드 4개 (2026-12-17) — 웹에서 안 되는 링크·가져오기는 누르면 앱 안내 */}
          {big("plus", "새로 만들기", "원하는 방식으로 새 영상을 만들어요", onNew, true)}
          {big("open", "프로젝트 열기", "저장한 프로젝트를 이어서 편집해요", onOpenPick)}
          {(canLink || web) && big("link", "링크로 만들기", "뉴스·보도자료·블로그 주소만 넣으면 읽고 요약해 대본까지 써요", () => { if (!askApp("videoLink")) setLinkOpen(true); })}
          {(b.project.importList || web) && big("ai", "가져오기", "캡컷 프로젝트 · 프리미어·다빈치 XML 을 열어 마무리해요", () => { if (!askApp("videoImport") && onImported) setImportOpen(true); })}
        </div>
        {linkOpen && onLink && <LinkDialog onClose={() => setLinkOpen(false)} onGo={(u) => { setLinkOpen(false); onLink(u); }} />}
        {importOpen && onImported && <ImportDialog onClose={() => setImportOpen(false)} onDone={(p) => { setImportOpen(false); onImported(p); }} />}
        <div style={{ marginTop: 52 }}>
          {/* 캡컷처럼 — 검색 · 보기(크게/목록) · 휴지통 */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            {trashView ? (
              <>
                <button type="button" onClick={() => setTrashView(false)} style={tbtn(false)}><Icon name="back" size={15} />최근 프로젝트</button>
                {trash && trash.length > 0 && (() => { const all = trash.every((x) => tsel.includes(x.id)); return check(all, () => setTsel(all ? [] : trash.map((x) => x.id)), true, { marginLeft: 8 }); })()}
                <span style={{ ...label, fontSize: 17, marginLeft: 6 }}>휴지통{trash ? ` (${trash.length})` : ""}</span>
                <span style={{ flex: 1 }} />
                {tsel.length > 0 ? (
                  <>
                    <span style={{ fontSize: 14, fontWeight: 800, color: C.accent }}>{tsel.length}개 선택</span>
                    <button type="button" onClick={() => setTsel((trash || []).map((x) => x.id))} style={tbtn(false)}>전체 선택</button>
                    <button type="button" onClick={() => setTsel([])} style={tbtn(false)}>선택 풀기</button>
                    <button type="button" onClick={restoreMany} style={tbtn(false)}><Icon name="undo" size={15} />되살리기</button>
                    <button type="button" onClick={purgeMany} style={{ ...tbtn(false), color: C.danger }}><Icon name="trash" size={15} />영구 삭제</button>
                  </>
                ) : trash && trash.length > 0 && <button type="button" onClick={emptyTrash} style={{ ...tbtn(false), color: C.danger }}><Icon name="trash" size={15} />휴지통 비우기</button>}
              </>
            ) : (
              <>
                {/* 전체 선택 칸 — 늘 보이게 (2026-12-17 사장님: "전체 선택 가능하게 해줘") */}
                {shown.length > 0 && (() => { const all = shown.every((r) => sel.includes(r.dir)); return check(all, () => setSel(all ? [] : shown.map((r) => r.dir)), true, { marginLeft: 8, marginRight: 4 }); })()}
                <span style={{ ...label, fontSize: 17 }}>최근 프로젝트</span>
                <span style={{ flex: 1 }} />
                {sel.length > 0 ? (
                  <>
                    <span style={{ fontSize: 14, fontWeight: 800, color: C.accent }}>{sel.length}개 선택</span>
                    <button type="button" onClick={() => setSel(shown.map((r) => r.dir))} style={tbtn(false)}>전체 선택</button>
                    <button type="button" onClick={() => setSel([])} style={tbtn(false)}>선택 풀기</button>
                    {b.project.trash && <button type="button" onClick={trashMany} style={{ ...tbtn(false), color: C.danger }}><Icon name="trash" size={15} />휴지통으로</button>}
                  </>
                ) : <>
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: 9, top: 8, color: C.dim, pointerEvents: "none" }}><Icon name="search" size={15} /></span>
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="프로젝트 검색" style={{ ...input, width: 200, height: 32, fontSize: 13.5, padding: "0 10px 0 30px" }} />
                </div>
                <div style={{ display: "flex", border: `1px solid ${C.line2}`, borderRadius: 5, overflow: "hidden" }}>
                  {(["grid", "list"] as const).map((v) => (
                    <button key={v} type="button" onClick={() => setViewMode(v)} title={v === "grid" ? "크게 보기" : "목록으로 보기"}
                      style={{ height: 30, padding: "0 10px", border: 0, background: view === v ? C.cardHover : "transparent", color: view === v ? C.text : C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{v === "grid" ? "▦ 크게" : "☰ 목록"}</button>
                  ))}
                </div>
                {b.project.trashList && <button type="button" onClick={openTrash} style={tbtn(false)}><Icon name="trash" size={15} />휴지통</button>}
                {b.project.folders && <button type="button" onClick={() => setFoldersOpen(true)} title="프로젝트·녹화·내보낸 영상을 저장할 폴더" style={tbtn(false)}><Icon name="folder" size={15} />저장 폴더</button>}
                </>}
              </>
            )}
          </div>
          {toast && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", marginBottom: 12, borderRadius: 6, background: C.card, border: `1px solid ${C.line2}`, fontSize: 14 }}>
              <span style={{ flex: 1 }}>{toast.text}</span>
              {toast.undo && <button type="button" onClick={() => { const u = toast.undo!; setToast(null); u(); }} style={tbtn(false)}>되돌리기</button>}
            </div>
          )}
          {trashView ? (
            trash === null ? <div style={{ color: C.sub }}>불러오는 중…</div> : trash.length === 0 ? (
              <Hint>휴지통이 비어 있어요.</Hint>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <Hint>[되살리기]를 누르면 원래 자리로 돌아가요. [영구 삭제]하면 되돌릴 수 없어요.</Hint>
                {trash.map((x) => (
                  <div key={x.id} onClick={() => toggle(tsel, setTsel, x.id)} style={{ display: "flex", alignItems: "center", gap: 12, padding: 8, borderRadius: 6, border: `1px solid ${tsel.includes(x.id) ? C.accent : C.line}`, background: C.card, cursor: "pointer" }}>
                    {check(tsel.includes(x.id), () => toggle(tsel, setTsel, x.id), true)}
                    <div style={{ width: 112, height: 63, flexShrink: 0, borderRadius: 4, overflow: "hidden", background: "#000" }}>{x.thumb && <img src={x.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", opacity: 0.6 }} />}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.name}</div>
                      <div style={{ fontSize: 13, color: C.sub, marginTop: 3 }}>{x.ratio} · {fmtTime(x.duration || 0, false)} · {new Date(x.deletedAt).toLocaleDateString("ko-KR")} 삭제</div>
                    </div>
                    <button type="button" onClick={(e) => { e.stopPropagation(); restoreOne(x); }} style={tbtn(false)}><Icon name="undo" size={15} />되살리기</button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); purgeOne(x); }} style={{ ...tbtn(false), color: C.danger }}><Icon name="trash" size={15} />영구 삭제</button>
                  </div>
                ))}
              </div>
            )
          ) : recent === null ? <div style={{ color: C.sub }}>불러오는 중…</div> : recent.length === 0 ? (
            <Hint>{web ? "아직 만든 영상이 없어요. 위의 [영상 만들기]를 눌러 시작하세요." : "아직 만든 영상이 없어요. 위의 [새로 만들기]를 눌러 시작하세요."}</Hint>
          ) : shown.length === 0 ? (
            <Hint>“{q}” 이름이 들어간 프로젝트가 없어요.</Hint>
          ) : view === "grid" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 12 }}>
              {shown.slice(0, 48).map((r) => (
                <div key={r.dir} role="button" tabIndex={0} onClick={() => cardClick(r)} onKeyDown={(e) => e.key === "Enter" && cardClick(r)} onMouseEnter={() => setHoverDir(r.dir)} onMouseLeave={() => setHoverDir((d) => (d === r.dir ? "" : d))}
                  style={{ textAlign: "left", padding: 0, borderRadius: 6, border: `1px solid ${sel.includes(r.dir) ? C.accent : C.line}`, boxShadow: sel.includes(r.dir) ? `0 0 0 1px ${C.accent}` : "none", background: C.card, color: C.text, cursor: "pointer", fontFamily: FONT, overflow: "hidden" }}>
                  <div style={{ position: "relative", aspectRatio: "16 / 9", background: "#000" }}>
                    {r.thumb && <img src={r.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                    {check(sel.includes(r.dir), () => toggle(sel, setSel, r.dir), hoverDir === r.dir || sel.length > 0, { position: "absolute", left: 8, top: 8 })}
                  </div>
                  <div style={{ padding: "10px 12px" }}>
                    {nameRow(r)}
                    <div style={{ fontSize: 13, color: C.sub, marginTop: 3 }}>{r.draft ? <span style={{ marginRight: 6, padding: "1px 6px", borderRadius: 4, background: C.sel, color: C.selText, fontSize: 11.5, fontWeight: 800 }}>작성 중 · {r.draft === 2 ? "초안 꾸미기" : "대본 작성"}</span> : null}{r.ratio} · {fmtTime(r.duration || 0, false)} · {new Date(r.updatedAt).toLocaleDateString("ko-KR")}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {shown.map((r) => (
                <div key={r.dir} role="button" tabIndex={0} onClick={() => cardClick(r)} onKeyDown={(e) => e.key === "Enter" && cardClick(r)} onMouseEnter={() => setHoverDir(r.dir)} onMouseLeave={() => setHoverDir((d) => (d === r.dir ? "" : d))}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: 6, borderRadius: 6, border: `1px solid ${sel.includes(r.dir) ? C.accent : C.line}`, background: C.card, color: C.text, cursor: "pointer", fontFamily: FONT }}>
                  {check(sel.includes(r.dir), () => toggle(sel, setSel, r.dir), true)}
                  <div style={{ width: 96, height: 54, flexShrink: 0, borderRadius: 4, overflow: "hidden", background: "#000" }}>{r.thumb && <img src={r.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>{nameRow(r)}</div>
                  <span style={{ fontSize: 13, color: C.sub, flexShrink: 0, width: 210, textAlign: "right" }}>{r.draft ? <span style={{ marginRight: 6, padding: "1px 6px", borderRadius: 4, background: C.sel, color: C.selText, fontSize: 11.5, fontWeight: 800 }}>작성 중 · {r.draft === 2 ? "초안 꾸미기" : "대본 작성"}</span> : null}{r.ratio} · {fmtTime(r.duration || 0, false)} · {new Date(r.updatedAt).toLocaleDateString("ko-KR")}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── 카메라 없음 알아채기 — 가상 카메라(OBS 등)는 켜져 있지 않으면 멈춘 그림만 보낸다. 1.5초 동안 한 점도 안 바뀌면 "카메라 없음" →
   미리보기·녹화 영상에 공실뉴스 로고 (2026-10-18 사장님). 진짜 웹캠은 늘 조금씩 바뀌어서 걸리지 않고, 가상 카메라를 골랐을 때만 본다 ── */
export const CAM_LOGO = "/studio-cam-logo.png"; // 공실뉴스 재생 로고 (앱 아이콘)
/**
 * "카메라 없음" 그림 — OBS 기본 그림과 같은 모양 (파란 사선 배경 + 가운데 동그라미 로고 + 아래 카메라 꺼짐), 로고만 공실뉴스 (2026-10-18 사장님)
 *  미리보기(<img>)와 녹화 캔버스가 같은 그림을 쓴다. 로고를 다 받으면 onReady
 */
let noCamCache: HTMLCanvasElement | null = null;
export function noCamCanvas(onReady?: (c: HTMLCanvasElement) => void): HTMLCanvasElement {
  if (noCamCache) return noCamCache;
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 720;
  const g = c.getContext("2d")!;
  const paint = (logo?: HTMLImageElement) => {
    g.fillStyle = "#1b2559";
    g.fillRect(0, 0, 1280, 720);
    // 왼쪽 아래 → 오른쪽 위로 밝은 사선 띠
    g.fillStyle = "#2c3d86";
    g.beginPath();
    g.moveTo(0, 470);
    g.lineTo(1280, 300);
    g.lineTo(1280, 0);
    g.lineTo(0, 140);
    g.closePath();
    g.fill();
    // 가운데 로고 (동그라미)
    if (logo) g.drawImage(logo, 640 - 165, 300 - 165, 330, 330);
    // 카메라 꺼짐 표시
    g.save();
    g.translate(640, 560);
    g.fillStyle = "#cbd5e1";
    g.strokeStyle = "#cbd5e1";
    g.lineWidth = 10;
    g.lineJoin = "round";
    g.beginPath();
    g.roundRect?.(-62, -36, 92, 72, 8);
    g.fill();
    g.beginPath();
    g.moveTo(34, -10);
    g.lineTo(66, -32);
    g.lineTo(66, 32);
    g.lineTo(34, 10);
    g.closePath();
    g.fill();
    g.strokeStyle = "#1b2559";
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(-74, -54);
    g.lineTo(78, 54);
    g.stroke();
    g.strokeStyle = "#cbd5e1";
    g.lineWidth = 8;
    g.stroke();
    g.restore();
  };
  paint();
  const img = new Image();
  img.onload = () => {
    paint(img);
    onReady?.(c);
  };
  img.src = CAM_LOGO;
  noCamCache = c;
  return c;
}
export const isVirtualCam = (label?: string) => /virtual|가상|\bOBS\b|snap camera|xsplit|manycam|vcam|e2esoft|nvidia broadcast/i.test(label || "");
export function stillDetector() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 36;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  let prev: Uint8ClampedArray | null = null;
  let changed = performance.now();
  return (v: HTMLVideoElement | null): boolean => {
    if (!v || v.readyState < 2) return false;
    g.drawImage(v, 0, 0, 64, 36);
    const d = g.getImageData(0, 0, 64, 36).data;
    let diff = 0;
    if (prev) for (let i = 0; i < d.length; i += 4) diff += Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]);
    const now = performance.now();
    if (!prev || diff > 6) changed = now;
    prev = d.slice();
    return now - changed > 1500;
  };
}

/* ── 링크로 만들기 (앱, 2026-11-11 사장님: "url 링크만 주면 요약해서 영상을") ──
 *  주소만 받는다. 읽기·캡처·대본 쓰기는 [대본 쓰고 편집하기] › 뉴스 기사 흐름 그대로 (TextWizard link)
 *  원문 문장은 옮기지 않고 사실만 살려 새로 쓰고, 끝에 출처를 밝힌다 */
export function LinkDialog({ onClose, onGo }: { onClose: () => void; onGo: (url: string) => void }) {
  const [url, setUrl] = useState("");
  const u = url.trim();
  const ok = /^https?:\/\/\S+\.\S+/i.test(u);
  const yt = /(^|\.)(youtube\.com|youtu\.be)\//i.test(u.replace(/^https?:\/\//i, ""));
  const go = () => { if (ok) onGo(u); }; // 유튜브도 — 자막을 읽어 새로 써요 (2026-12-17 사장님)
  return (
    <Modal title="링크로 만들기" onClose={onClose} width={640}
      footer={<><Btn onClick={onClose}>닫기</Btn><Btn primary onClick={go} disabled={!ok}><Icon name="ai" size={16} />읽고 대본 쓰기</Btn></>}>
      <div style={{ padding: "18px 24px 22px" }}>
        <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>주소 붙여넣기</div>
        <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }}
          placeholder="https://… (뉴스 기사 · 보도자료 · 블로그 · 공실뉴스 기사 · 유튜브)" style={{ ...input, width: "100%", boxSizing: "border-box", height: 44, fontSize: 15 }} />
        <div style={{ marginTop: 12 }}>
          {yt
            ? <Hint>유튜브 영상의 자막(자동 자막 포함)을 읽어요. 영상 화면은 가져오지 않아요. 대본은 내 AI가 말을 그대로 옮기지 않고 사실만 살려 새로 쓰고, 끝에 출처(채널)를 밝혀요. 화면은 다음 단계에서 내 사진·오픈자료로 채워요.</Hint>
            : <Hint>앱이 그 페이지를 열어 본문을 읽고, 화면을 몇 장 캡처해요. 대본은 내 AI가 원문 문장을 옮기지 않고 사실만 살려 새로 쓰고, 끝에 출처를 밝혀요. 대본을 확인한 뒤 다음 단계로 넘어가요.</Hint>}
        </div>
      </div>
    </Modal>
  );
}

/* ── 새로 만들기 창 — 만들 방법 4가지 (사장님 확정) ── */
// 새로 만들기 = 3가지 (2026-10-20 사장님) — 롱폼→숏폼은 없앰, 녹화는 [강의/영상녹화] 메뉴에서만
export const METHODS: { id: Method; icon: string; title: string; desc: string }[] = [
  { id: "text", icon: "text", title: "대본 쓰고 편집하기", desc: "매물 소개·뉴스 기사·자유 주제로 대본을 먼저 쓰고, 직접 녹화하거나 AI 보이스로 만들어요" },
  { id: "video", icon: "video", title: "촬영한 영상으로 편집하기", desc: "찍은 영상이나 사진을 불러와 자르고, 자막·AI 목소리를 넣어요" },
  { id: "audio", icon: "mic", title: "녹음한 음성으로 편집하기", desc: "녹음 파일을 글로 받아 적고, 글자를 지우면 소리가 잘려요. 소리만 MP3로도" },
];

export function NewDialog({ onPick, onClose }: { onPick: (m: Method) => void; onClose: () => void }) {
  const last = (() => {
    try {
      return (localStorage.getItem("gsv:lastMethod") as Method) || "";
    } catch {
      return "";
    }
  })();
  const pick = (m: Method) => {
    try {
      localStorage.setItem("gsv:lastMethod", m);
    } catch {}
    onPick(m);
  };
  const shown = METHODS.filter((m) => m.id !== "text"); // 대본 쓰고 편집은 뺌 (2026-12-18 사장님 — 공실뉴스studio 대본→큐시트 단계가 대신)
  const lastM = shown.find((m) => m.id === last);
  return (
    <Modal title="새로 만들기" onClose={onClose} width={860}>
      <div style={{ padding: "18px 24px 26px" }}>
        {lastM && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <span style={{ fontSize: 14, color: C.sub }}>최근 사용</span>
            <Btn small onClick={() => pick(lastM.id)}><Icon name={lastM.icon} size={16} />{lastM.title}</Btn>
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12 }}>
          {shown.map((m) => (
            <button key={m.id} type="button" onClick={() => pick(m.id)}
              style={{ display: "flex", alignItems: "flex-start", gap: 16, textAlign: "left", padding: "24px 22px", borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card, color: C.text, cursor: "pointer", fontFamily: FONT, minHeight: 130 }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = C.accent)} onMouseLeave={(e) => (e.currentTarget.style.borderColor = C.line2)}>
              <span style={{ width: 48, height: 48, flexShrink: 0, borderRadius: 8, border: `1.5px solid ${C.line2}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name={m.icon} size={26} /></span>
              <span>
                <span style={{ display: "block", fontSize: 19, fontWeight: 800 }}>{m.title}</span>
                <span style={{ display: "block", fontSize: 15, color: C.sub, marginTop: 8, lineHeight: 1.55 }}>{m.desc}</span>
              </span>
            </button>
          ))}
        </div>
        <div style={{ marginTop: 16 }}><Hint>만들 방법을 하나 누르세요. 다음 화면에서 화면 비율을 고를 수 있어요.</Hint></div>
      </div>
    </Modal>
  );
}

/* ── 화면 비율 고르기 (공통) ── */
export function RatioPick({ value, onChange }: { value: Ratio; onChange: (r: Ratio) => void }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10 }}>
      {(Object.keys(RATIO_LABEL) as Ratio[]).map((r) => { // 웹도 모든 비율 (2026-11-11 사장님: "가로·정사각형도 가능하게, 앱과 같은 스타일") — 예전엔 9:16만
        const [w, h] = r.split(":").map(Number);
        const s = 40 / Math.max(w, h);
        return (
          <button key={r} type="button" onClick={() => onChange(r)} style={{ height: 120, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 6, border: `1px solid ${value === r ? C.accent : C.line2}`, background: value === r ? C.accentDim : C.card, color: C.text, cursor: "pointer", fontFamily: FONT }}>
            <span style={{ width: w * s, height: h * s, border: `2px solid ${C.text}`, borderRadius: 2 }} />
            <span style={{ fontSize: 15, fontWeight: 800 }}>{r}</span>
            <span style={{ fontSize: 13, color: C.sub }}>{RATIO_LABEL[r]}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ── 영상 고르기 (내 자료 + PC에서) — photos 면 사진도 같이 고르고 [공실 사진] 칸도 ── */
function VideoPicker({ multi, photos = false, picked, setPicked, onVacancy }: { multi: boolean; photos?: boolean; picked: LibItem[]; setPicked: (x: LibItem[]) => void; onVacancy?: (id: string) => void }) {
  const b = videoBridge()!;
  const [tab, setTab] = useState<"mine" | "vacancy">("mine");
  const [items, setItems] = useState<LibItem[] | null>(null);
  const [vacs, setVacs] = useState<{ id: string; label: string }[] | null>(null);
  const [vac, setVac] = useState("");
  const [vacItems, setVacItems] = useState<LibItem[] | null>(null);
  const [vacErr, setVacErr] = useState("");
  const okKind = (x: LibItem) => x.kind === "video" || (photos && x.kind === "image");
  const load = () => b.lib.list(photos ? {} : { kind: "video" }).then((r) => setItems(r.filter(okKind))).catch(() => setItems([]));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (tab !== "vacancy" || vacs) return;
    listMyStudioVacancies().then((r) => setVacs(r.success ? r.data.map((v) => ({ id: v.id, label: `[${v.trade_type || "-"}] ${v.building_name || v.property_type || "공실"} · ${v.address} · 사진 ${v.photoCount}장` })) : [])).catch(() => setVacs([]));
  }, [tab, vacs]);
  const chooseVac = (id: string) => {
    setVac(id);
    setVacItems(null);
    setVacErr("");
    if (!id) return;
    b.vacancy(id)
      .then((r) => {
        setVacItems(r.photos);
        onVacancy?.(id);
      })
      .catch((e) => {
        setVacErr(errText(e));
        setVacItems([]);
      });
  };
  const add = (xs: LibItem[]) => setPicked(multi ? [...picked, ...xs.filter((a) => !picked.some((p) => p.id === a.id))] : xs.slice(0, 1));
  const fromPc = async () => {
    const added = (await b.lib.pick()).filter(okKind);
    if (!added.length) return;
    add(added);
    load();
  };
  const toggle = (it: LibItem) => setPicked(picked.some((p) => p.id === it.id) ? picked.filter((p) => p.id !== it.id) : multi ? [...picked, it] : [it]);
  const what = photos ? "사진·영상" : "영상";
  const grid = (list: LibItem[]) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, maxHeight: 300, overflowY: "auto" }}>
      {list.map((it) => {
        const n = picked.findIndex((p) => p.id === it.id);
        return (
          <button key={it.id} type="button" onClick={() => toggle(it)} title={it.name} style={{ position: "relative", padding: 0, border: `2px solid ${n >= 0 ? C.accent : "transparent"}`, borderRadius: 4, background: "#000", cursor: "pointer", aspectRatio: "16 / 10", overflow: "hidden" }}>
            {(it.thumb || it.kind === "image") && <img src={it.thumb || it.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
            <span style={{ position: "absolute", left: 5, bottom: 4, display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "#fff", background: "rgba(0,0,0,0.6)", padding: "1px 5px", borderRadius: 3 }}>
              <Icon name={it.kind === "image" ? "image" : "video"} size={12} />{it.kind === "image" ? "사진" : fmtTime(it.duration || 0, false)}
            </span>
            {/* 고른 순서 번호 — 이 순서대로 이어 붙인다 */}
            {n >= 0 && <span style={{ position: "absolute", right: 5, top: 5, minWidth: 22, height: 22, padding: "0 4px", borderRadius: 11, background: C.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>{multi ? n + 1 : <Icon name="check" size={14} stroke={2.4} />}</span>}
          </button>
        );
      })}
    </div>
  );
  const chip = (on: boolean): React.CSSProperties => ({ height: 38, padding: "0 16px", borderRadius: 6, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : C.card, color: C.text, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: FONT });
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <Btn primary onClick={fromPc} style={{ height: 50, fontSize: 16 }}><Icon name="plus" size={18} />PC에서 {what} 불러오기</Btn>
        {photos && (
          <>
            <span style={{ width: 1, height: 28, background: C.line2, margin: "0 4px" }} />
            <button type="button" onClick={() => setTab("mine")} style={chip(tab === "mine")}>내 자료</button>
            {REALTY && <button type="button" onClick={() => setTab("vacancy")} style={chip(tab === "vacancy")}>공실 사진</button>}
          </>
        )}
      </div>
      {picked.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, fontSize: 15 }}>
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>고른 {what} {picked.length}개: <b>{picked.map((p) => p.name).join(", ")}</b></span>
          {multi && <Btn small onClick={() => setPicked([])}>모두 빼기</Btn>}
        </div>
      )}
      {tab === "mine" ? (
        <>
          <div style={{ ...label, margin: "18px 0 8px" }}>내 자료의 {what}</div>
          {items === null ? <div style={{ color: C.sub }}>불러오는 중…</div> : !items.length ? <div style={{ color: C.sub, fontSize: 14 }}>아직 {what}이 없어요. [PC에서 {what} 불러오기]를 눌러 주세요.</div> : grid(items)}
        </>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "18px 0 8px" }}>
            <select value={vac} onChange={(e) => chooseVac(e.target.value)} style={{ ...input, flex: 1, fontSize: 15 }}>
              <option value="">{vacs === null ? "내 공실 불러오는 중…" : `공실을 고르세요 (${vacs.length}개)`}</option>
              {(vacs || []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
            {multi && vacItems && vacItems.length > 0 && <Btn small onClick={() => add(vacItems)}><Icon name="check" size={15} />사진 모두 고르기</Btn>}
          </div>
          {!vac ? <div style={{ color: C.sub, fontSize: 14 }}>공실을 고르면 그 공실 사진이 나와요.</div> : vacItems === null ? <div style={{ color: C.sub }}>공실 사진을 PC로 받는 중…</div> : vacErr ? <div style={{ color: C.danger, fontSize: 14 }}>{vacErr}</div> : !vacItems.length ? <div style={{ color: C.sub, fontSize: 14 }}>이 공실에는 사진이 없어요.</div> : grid(vacItems)}
        </>
      )}
    </div>
  );
}

/**
 * 사진·영상들 → 새 프로젝트 (고른 순서대로). 받아쓰기(AI 비용)는 하지 않는다.
 * 말소리 있는 영상은 통째로 한 클립, 사진·소리 없는 영상은 화면 클립 (편집 화면에서 끌어 놓을 때와 같은 규칙)
 */
async function importVideos(method: Method, ratio: Ratio, items: LibItem[], name: string, setWork: (w: { title: string; detail?: string; frac?: number | null }) => void, photoSec = 3, vacancyId = "", script = "", folder = ""): Promise<Project> {
  const b = videoBridge()!;
  const p = await b.project.create({ method, ratio, name, vacancyId, folder: folder || undefined });
  p.scenes = [];
  let shots: Clip[] | null = null; // 이어지는 사진·화면 클립은 한 묶음으로
  for (let i = 0; i < items.length; i++) {
    setWork({ title: `${items[i].kind === "image" ? "사진" : "영상"}을 준비하는 중… (${i + 1}/${items.length})`, detail: items[i].name });
    const off = b.onProgress((t, f) => setWork({ title: t, detail: items[i].name, frac: typeof f === "number" ? f : null }));
    try {
      const a = await b.project.addAsset(items[i].id);
      p.assets[a.id] = a;
      if (a.kind === "video" && a.hasAudio) {
        // 영상 통째로 한 클립 (전체 구간) — 앞뒤는 화면 메뉴 [시작·끝 자르기], 문장 나누기는 [자동 자막 만들기]가 한다
        const whole: Clip = { id: uid(), type: "source", text: "", words: [], src: { asset: a.id, s: 0, e: a.duration } };
        const clips: Clip[] = [whole];
        // 녹화 — 편집 화면을 열면 실제 말소리를 받아써서 문장마다 클립 (2026-10-20 사장님: 프롬프터 대본으로 나누면 실제 말과 어긋난다)
        //  대본은 받아쓰기 뒤 "거의 같은 낱말"만 고치는 데 쓴다 (숫자·다른 말·즉석 멘트는 그대로)
        if (method === "record" && i === 0) {
          p.autoSubOnOpen = true;
          if (script.trim()) p.recScript = script;
        }
        p.scenes.push({ id: uid(), title: items.length > 1 ? a.name : "", clips });
        shots = null;
      } else {
        if (!shots) {
          shots = [];
          p.scenes.push({ id: uid(), clips: shots });
        }
        shots.push({ id: uid(), type: "voice", text: "", words: [], voice: null, visual: { asset: a.id, s: 0 }, hold: a.kind === "video" ? a.duration || photoSec : photoSec });
      }
    } finally {
      off();
    }
  }
  if (!p.scenes.length) p.scenes = [{ id: uid(), clips: [] }];
  await b.project.save(p);
  return p;
}

/** 대본(프롬프터) → 영상 한 클립을 문장마다 나눈 클립들. 글은 대본 그대로, 단어 시각은 실제 말소리에 맞춘다 (b.realign, 무료) */
async function scriptClips(p: Project, whole: Clip, script: string): Promise<Clip[] | null> {
  const b = videoBridge()!;
  if (!b.realign || !whole.src) return null;
  const sents = splitScript(script).flat();
  const toks = sents.map((t) => t.split(/\s+/).filter(Boolean));
  const all = toks.flat();
  if (!all.length) return null;
  const { asset, s: S, e: E } = whole.src;
  const [r] = await b.realign(p, [{ id: whole.id, asset, s: S, e: E, text: all.join(" ") }]);
  if (!r || r.words.length !== all.length) return null;
  // 문장마다 단어를 나눠 담고, 클립 경계는 앞 문장 끝 ~ 다음 문장 시작 사이 (빈틈없이 이어진다)
  let k = 0;
  const groups = toks.map((t) => r.words.slice(k, (k += t.length)));
  const cut = groups.map((g, i) => (i === 0 ? S : Math.max(groups[i - 1][groups[i - 1].length - 1].e, g[0].s - 0.08)));
  return groups.map((g, i) => {
    const s = cut[i], e = i + 1 < groups.length ? cut[i + 1] : E;
    return { ...whole, id: i === 0 ? whole.id : uid(), sub: true, text: sents[i], src: { ...whole.src!, s, e }, words: g.map((w) => ({ ...w, s: Math.max(s, w.s), e: Math.min(e, w.e) })) };
  });
}

/* ── 오디오로 편집하기 (2026-10-20 사장님: 브루의 "오디오로 시작하기") ──
 *  녹음 파일(통화·강의·팟캐스트) → 파일마다 한 클립 → 편집 화면을 열면 바로 받아쓰기(Whisper, PC에서 무료)로 문장마다 클립
 *  → 글자를 지우면 그 소리가 잘린다 (영상 클립과 같은 부품). 화면은 검은 화면 또는 사진 한 장, 내보내기는 소리만(MP3)이 기본 */
export function AudioFlow({ onCancel, onDone }: { onCancel: () => void; onDone: (p: Project) => void }) {
  const b = videoBridge()!;
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<LibItem[]>([]);
  const [photo, setPhoto] = useState<LibItem | null>(null);
  const [ratio, setRatio] = useState<Ratio>("16:9");
  const [sub, setSub] = useState(true);
  const [projName, setProjName] = useState(() => datedName());
  const [folder, setFolder] = useState("");
  const [work, setWork] = useState<{ title: string; detail?: string; frac?: number | null } | null>(null);
  const [err, setErr] = useState("");
  const addFiles = async () => {
    setErr("");
    try {
      const r = await b.lib.pick({ kinds: "audio" });
      const add = r.filter((x) => x.kind === "audio" && !picked.some((y) => y.id === x.id));
      if (!add.length) return;
      const next = [...picked, ...add];
      setPicked(next);
      if (projName === datedName()) setProjName(datedName(next[0].name.replace(/\.[^.]+$/, "")));
    } catch (e) {
      setErr(errText(e));
    }
  };
  const pickPhoto = async () => {
    try {
      const r = await b.lib.pick({ kinds: "media" });
      const img = r.find((x) => x.kind === "image");
      if (img) setPhoto(img);
      else if (r.length) setErr("사진(그림 파일)을 골라 주세요.");
    } catch (e) {
      setErr(errText(e));
    }
  };
  const go = async () => {
    setErr("");
    try {
      setWork({ title: "프로젝트를 만드는 중…" });
      const p = await b.project.create({ method: "audio", ratio, name: projName.trim(), folder: folder || undefined });
      let bg: string | undefined;
      if (photo) {
        const a = await b.project.addAsset(photo.id);
        p.assets[a.id] = a;
        bg = a.id;
      }
      p.scenes = [];
      for (let i = 0; i < picked.length; i++) {
        setWork({ title: `소리 파일을 준비하는 중… (${i + 1}/${picked.length})`, detail: picked[i].name });
        const a = await b.project.addAsset(picked[i].id);
        p.assets[a.id] = a;
        const c: Clip = { id: uid(), type: "source", text: "", words: [], src: { asset: a.id, s: 0, e: a.duration } };
        if (bg) c.visual = { asset: bg, s: 0 };
        p.scenes.push({ id: uid(), title: picked.length > 1 ? a.name : "", clips: [c] });
      }
      if (!p.scenes.length) p.scenes = [{ id: uid(), clips: [] }];
      p.settings.subtitle = { ...p.settings.subtitle, on: true };
      if (sub) p.autoSubOnOpen = true;
      await b.project.save(p);
      onDone(p);
    } catch (e) {
      setErr(errText(e));
      setWork(null);
    }
  };
  if (work) return <Modal title=""><Working title={work.title} detail={work.detail} frac={work.frac ?? null} /></Modal>;
  const total = picked.reduce((a, x) => a + (x.duration || 0), 0);
  const chip = (on: boolean): React.CSSProperties => ({ height: 46, padding: "0 18px", borderRadius: 6, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : C.card, color: C.text, fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: FONT });
  return (
    <Modal steps={["소리 파일 고르기", "설정"]} step={step} onClose={onCancel} width={820}
      footer={<>{step > 0 && <Btn onClick={() => setStep(0)}>이전</Btn>}{step === 0 ? <Btn primary disabled={!picked.length} onClick={() => setStep(1)}>다음 <Icon name="chevron" size={16} /></Btn> : <Btn primary onClick={go}>편집 시작 <Icon name="chevron" size={16} /></Btn>}</>}>
      <div style={{ padding: "20px 26px" }}>
        {step === 0 ? (
          <>
            <Btn primary onClick={addFiles} style={{ width: "100%", justifyContent: "center", height: 48 }}><Icon name="plus" size={18} />PC에서 소리 파일 불러오기 (mp3 · wav · m4a …)</Btn>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 14 }}>
              {picked.map((x, i) => (
                <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card }}>
                  <span style={{ width: 24, color: C.sub, fontWeight: 800 }}>{i + 1}</span>
                  <Icon name="music" size={18} />
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 14.5, fontWeight: 700 }}>{x.name}</span>
                  <span style={{ color: C.sub, fontSize: 13.5 }}>{x.duration ? fmtTime(x.duration, false) : ""}</span>
                  <button type="button" title="빼기" onClick={() => setPicked(picked.filter((y) => y.id !== x.id))} style={{ border: 0, background: "transparent", color: C.sub, cursor: "pointer", fontSize: 18 }}>×</button>
                </div>
              ))}
              {!picked.length && <div style={{ padding: "26px 0", textAlign: "center", color: C.sub, fontSize: 14.5 }}>통화 녹음 · 강의 · 팟캐스트 · 회의 녹음 파일을 불러오세요. 여러 개면 순서대로 이어 붙여요.</div>}
              {picked.length > 0 && <div style={{ color: C.sub, fontSize: 13.5 }}>{picked.length}개 · 모두 {fmtTime(total, false)}</div>}
            </div>
            <div style={{ marginTop: 14 }}><Hint>소리 파일은 PC에 그대로 두고 편집해요 (올리지 않아요). 받아쓰기도 이 PC에서 해요 (무료).</Hint></div>
          </>
        ) : (
          <>
            <SaveAsFields name={projName} setName={setProjName} folder={folder} setFolder={setFolder} />
            <div style={{ fontSize: 18, fontWeight: 800, margin: "4px 0 12px" }}>화면은 어떻게 할까요?</div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" onClick={() => setPhoto(null)} style={chip(!photo)}>검은 화면 (소리 위주)</button>
              <button type="button" onClick={pickPhoto} style={chip(Boolean(photo))}>{photo ? `사진: ${photo.name}` : "사진 한 장 깔기…"}</button>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, margin: "22px 0 12px" }}>화면 비율</div>
            <RatioPick value={ratio} onChange={setRatio} />
            <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 20, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
              <Toggle on={sub} onChange={setSub} />
              열자마자 받아쓰기 — 문장마다 클립으로 나누고 자막을 만들어요 (PC에서, 무료)
            </label>
            <div style={{ marginTop: 14 }}><Hint>편집 화면에서 글자를 지우면 그 소리가 잘려요. [무음 구간 줄이기]로 말 사이 침묵도 정리할 수 있어요. 다 고치면 [내보내기 › 소리만 (MP3)]로 저장하세요.</Hint></div>
          </>
        )}
        {err && <div style={{ marginTop: 12, color: C.danger, fontSize: 14.5 }}>{err}</div>}
      </div>
    </Modal>
  );
}

/* ── 사진·영상으로 편집하기 (녹화하고 바로 편집하기도 여기로) ── */
export function VideoFlow({ method = "video", preset, script = "", onCancel, onDone }: { method?: Method; preset?: LibItem[]; script?: string; onCancel: () => void; onDone: (p: Project) => void }) {
  const b = videoBridge()!;
  const [step, setStep] = useState(preset?.length ? 1 : 0);
  const [picked, setPicked] = useState<LibItem[]>(preset || []);
  const [ratio, setRatio] = useState<Ratio>(() => {
    const v = preset?.[0];
    return v && v.height > v.width ? "9:16" : "16:9";
  });
  const [work, setWork] = useState<{ title: string; detail?: string; frac?: number | null } | null>(null);
  const [err, setErr] = useState("");
  const [photoSec, setPhotoSec] = useState(3);
  const [vacancyId, setVacancyId] = useState("");
  const [projName, setProjName] = useState(() => datedName(method === "record" ? (globalThis as { __gsvName?: string }).__gsvName : undefined)); // 새 스튜디오 녹화면 그 프로젝트 제목으로 (2026-12-18)
  const [folder, setFolder] = useState("");
  const photos = method === "video";
  const hasPhoto = picked.some((x) => x.kind === "image");
  // 화면 비율은 첫 번째 파일 모양에 맞춰 미리 골라 둔다 (세로면 9:16)
  const pick = (x: LibItem[]) => {
    setPicked(x);
    if (x[0]) setRatio(x[0].height > x[0].width ? "9:16" : "16:9");
  };
  const go = async () => {
    setErr("");
    try {
      const p = await importVideos(method, ratio, picked, projName.trim(), (w) => setWork(w), photoSec, vacancyId, script, folder);
      onDone(p);
    } catch (e) {
      setErr(errText(e));
      setWork(null);
    }
  };
  if (work) return <Modal title=""><Working title={work.title} detail={work.detail} frac={work.frac ?? null} /></Modal>;
  return (
    <Modal steps={[photos ? "사진·영상 고르기" : "영상 고르기", "화면 비율"]} step={step} onClose={onCancel} width={900}
      footer={<>{step > 0 && <Btn onClick={() => setStep(0)}>이전</Btn>}{step === 0 ? <Btn primary disabled={!picked.length} onClick={() => setStep(1)}>다음 <Icon name="chevron" size={16} /></Btn> : <Btn primary onClick={go}>편집 시작 <Icon name="chevron" size={16} /></Btn>}</>}>
      <div style={{ padding: "20px 26px" }}>
        {step === 0 ? (
          <>
            <VideoPicker multi photos={photos} picked={picked} setPicked={pick} onVacancy={setVacancyId} />
            <div style={{ marginTop: 14 }}><Hint>{photos ? "사진·영상은 PC에 그대로 두고 편집해요 (올리지 않아요). 여러 개를 고르면 고른 순서(번호)대로 이어 붙여요." : "영상은 PC에 그대로 두고 편집해요 (올리지 않아요). 여러 개를 고르면 차례로 이어 붙여요."}</Hint></div>
          </>
        ) : (
          <>
            {/* 방금 녹화한 파일 — 어디에 저장됐는지 보여 주고 바로 열어 볼 수 있게 (이 창을 닫아도 파일은 남는다) */}
            {method === "record" && picked[0] && (() => {
              const f = picked[0];
              const parts = (f.path || "").split(/[\\/]/);
              parts.pop(); // 파일 이름 빼고 폴더만
              const dir = parts.join("\\");
              const di = parts.findIndex((x) => /^(documents|문서)$/i.test(x)); // "C:\Users\이름\Documents\…" → "문서 › …"
              const shown = (di >= 0 ? ["문서", ...parts.slice(di + 1)] : parts).filter(Boolean).join(" › ");
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", marginBottom: 18, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card }}>
                  <Icon name="check" size={20} color="#22c55e" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800 }}>녹화를 저장했어요 <span style={{ color: C.sub, fontWeight: 600 }}>· {f.name}{f.duration ? ` (${fmtTime(f.duration, false)})` : ""}</span></div>
                    <div title={dir} style={{ fontSize: 13, color: C.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{shown || "PC"} · 이 창을 닫아도 파일은 폴더에 그대로 남아요</div>
                  </div>
                  <Btn small onClick={() => b.showFile(f.path || f.url)}><Icon name="folder" size={15} />폴더에서 보기</Btn>
                  <Btn small onClick={() => b.openPath(f.path || f.url)}><Icon name="play" size={15} />바로 재생</Btn>
                </div>
              );
            })()}
            <SaveAsFields name={projName} setName={setProjName} folder={folder} setFolder={setFolder} />
            <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>어떤 화면 비율로 만들까요?</div>
            <RatioPick value={ratio} onChange={setRatio} />
            {hasPhoto && (
              <div style={{ marginTop: 22 }}>
                <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>사진 한 장을 몇 초 보여 줄까요?</div>
                <div style={{ display: "flex", gap: 10 }}>
                  {[2, 3, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setPhotoSec(n)} style={{ width: 110, height: 52, borderRadius: 6, border: `1px solid ${photoSec === n ? C.accent : C.line2}`, background: photoSec === n ? C.accentDim : C.card, color: C.text, fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: FONT }}>{n}초</button>
                  ))}
                </div>
              </div>
            )}
            <div style={{ marginTop: 16 }}><Hint>{hasPhoto ? "사진은 한 장씩 클립이 돼요. 클립에 글을 쓰면 AI 목소리로 읽어 주고, 시간은 편집 화면에서 바꿀 수 있어요." : "영상 전체가 한 클립으로 들어가요. 앞뒤 자르기·무음 줄이기·자동 자막은 편집 화면에서 할 수 있어요."}</Hint></div>
          </>
        )}
        {err && <div style={{ marginTop: 12, color: C.danger, fontSize: 14.5 }}>{err}</div>}
      </div>
    </Modal>
  );
}

/**
 * 새 프로젝트 — 이름 · 위치 · 파일 형식 (프리미어 [새 프로젝트] 처럼, 2026-10-19 사장님)
 *  이름을 비우면 "무제", 위치는 [찾아보기]로 바꾼다 (기본: 저장 폴더 설정의 프로젝트 폴더). 같은 이름이 있으면 _2
 */
export function SaveAsFields({ name, setName, folder, setFolder, note, compact }: { name: string; setName: (v: string) => void; folder: string; setFolder: (v: string) => void; /** 파일 형식 줄 설명 (없으면 "이름.gss 로 저장돼요") */ note?: string; /** 좁은 칸 (텍스트로 영상 설정 칸) */ compact?: boolean }) {
  const b = videoBridge()!;
  const [dflt, setDflt] = useState("");
  useEffect(() => {
    b.project.defaultDir?.().then(setDflt).catch(() => {});
  }, [b]);
  const shown = folder || dflt;
  const row: React.CSSProperties = { display: "grid", gridTemplateColumns: compact ? "70px 1fr auto" : "92px 1fr auto", gap: compact ? 8 : 10, alignItems: "center" };
  const lab: React.CSSProperties = { fontSize: 14, fontWeight: 700, color: C.sub };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "14px 16px", marginBottom: 20, borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card }}>
      <div style={row}>
        <span style={lab}>프로젝트 이름</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="무제" maxLength={60} onKeyDown={(e) => e.stopPropagation()}
          onFocus={(e) => { if (e.target.value === "무제") e.target.select(); }} style={{ ...input, height: 38, border: `2px solid ${C.accent}`, boxShadow: "0 0 0 3px rgba(59,130,246,0.18)" }} />
        <span />
      </div>
      {(b.project.defaultDir || folder) && (
        <div style={row}>
          <span style={lab}>위치</span>
          <div title={shown} style={{ ...input, height: 38, display: "flex", alignItems: "center", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", color: shown ? C.text : C.dim }}>{shown || "기본 폴더"}</div>
          {b.project.pickFolder && <Btn small onClick={async () => { const d = await b.project.pickFolder!("프로젝트를 저장할 폴더", shown || undefined); if (d) setFolder(d); }}><Icon name="folder" size={15} />찾아보기…</Btn>}
        </div>
      )}
      <div style={row}>
        <span style={lab}>파일 형식</span>
        <span style={{ fontSize: 14, color: C.text }}>영상 파일 (*.gss) <span style={{ color: C.dim, fontSize: 12.5 }}>· {note || `${(name.trim() || "무제").replace(/[\\/:*?"<>|]/g, "_")}.gss 로 저장돼요 (같은 이름이 있으면 _2)`}</span></span>
        <span />
      </div>
    </div>
  );
}

/** 카메라·마이크 고르는 칸 옆 [설정] — 누르면 윈도우 장치 설정이 바로 열린다 (옛 앱은 권한 화면) */
export function SettingsBtn({ what, onOpen }: { what: "camera" | "microphone"; onOpen: (w: "camera" | "microphone") => void }) {
  const b = videoBridge()!;
  const open = b.openDeviceSettings || b.openSettings;
  if (!open) return null;
  const name = what === "camera" ? "카메라" : "마이크";
  return (
    <button type="button" onClick={() => { void open(what); onOpen(what); }} title={`윈도우 ${name} 설정을 열어요 (${what === "camera" ? "밝기·대비, 쓸 카메라" : "쓸 마이크, 소리 크기, 마이크 테스트"})`}
      aria-label={`${name} 설정`}
      onMouseEnter={(e) => { e.currentTarget.style.background = C.cardHover; e.currentTarget.style.borderColor = C.sub; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = C.card; e.currentTarget.style.borderColor = C.line2; }}
      style={{ width: 42, height: 42, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 0, borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card, color: C.text, cursor: "pointer" }}>
      {/* 글자 없이 아이콘만 (사장님 2026-10-17) — 이름은 마우스를 올리면 */}
      <Icon name="winGear" size={22} stroke={1.5} />
    </button>
  );
}

/** [설정]을 누른 뒤 — 무엇을 하면 되는지 한 줄 안내 */
export function SettingsNote({ what }: { what: "camera" | "microphone" }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 8, marginBottom: 8, padding: "10px 12px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, fontSize: 14, lineHeight: 1.6 }}>
      <Icon name="info" size={17} />
      <span>
        {what === "camera"
          ? <>윈도우 <b>카메라 설정</b> 창이 열렸어요. 카메라 이름을 누르면 <b>밝기·대비</b>를 바꿀 수 있어요.</>
          : <>윈도우 <b>소리 설정</b> 창이 열렸어요. 아래 <b>입력</b>에서 쓸 마이크와 <b>소리 크기</b>를 바꿀 수 있어요.</>}
        {" "}다 고치고 이 창으로 돌아오면 저절로 다시 잡아요.
      </span>
    </div>
  );
}

/** 마이크 소리 크기 막대 — 말하면 움직인다 (녹화 전·녹화 중 모두). 너무 크면 노랑·빨강 */
export function MicMeter({ deviceId, gain = 1, auto = true }: { deviceId: string; gain?: number; auto?: boolean }) {
  const [level, setLevel] = useState(0); // 0~1
  const [err, setErr] = useState("");
  const gainRef = useRef(gain);
  useEffect(() => {
    gainRef.current = gain;
  }, [gain]);
  useEffect(() => {
    let dead = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    navigator.mediaDevices
      .getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId }, autoGainControl: auto } : { autoGainControl: auto }, video: false })
      .then((st) => {
        if (dead) return st.getTracks().forEach((t) => t.stop());
        stream = st;
        ctx = new AudioContext();
        const an = ctx.createAnalyser();
        an.fftSize = 1024;
        ctx.createMediaStreamSource(st).connect(an);
        const buf = new Float32Array(an.fftSize);
        let shown = 0;
        const tick = () => {
          an.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          const rms = Math.sqrt(sum / buf.length) * gainRef.current;
          // dB(-60~0) → 0~1, 올라갈 땐 바로 내려갈 땐 천천히
          const v = Math.max(0, Math.min(1, (20 * Math.log10(rms || 1e-6) + 60) / 60));
          shown = v > shown ? v : shown * 0.92 + v * 0.08;
          setLevel(shown);
          raf = requestAnimationFrame(tick);
        };
        tick();
        setErr("");
      })
      .catch(() => setErr("마이크 소리를 받을 수 없어요"));
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
    };
  }, [deviceId, auto]);
  const color = level > 0.9 ? C.danger : level > 0.75 ? "#eab308" : "#22c55e";
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Icon name="mic" size={16} color={level > 0.05 ? color : C.dim} />
        <div style={{ flex: 1, height: 10, borderRadius: 5, background: C.panel2, overflow: "hidden", border: `1px solid ${C.line}` }}>
          <div style={{ width: `${Math.round(level * 100)}%`, height: "100%", background: color, transition: "width 60ms linear" }} />
        </div>
      </div>
      <div style={{ fontSize: 12, color: err ? C.danger : C.dim, marginTop: 4 }}>
        {err || (level < 0.05 ? "말해 보세요 — 막대가 움직이면 마이크가 잘 들려요" : level > 0.9 ? "소리가 너무 커요. 마이크에서 조금 떨어져 주세요" : "마이크가 잘 들려요")}
      </div>
    </div>
  );
}

/* ── 롱폼으로 자동 숏폼 만들기 ── */
export function LongformFlow({ onCancel, onDone }: { onCancel: () => void; onDone: (p: Project) => void }) {
  const b = videoBridge()!;
  const writer = useStudioWriter();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<LibItem[]>([]);
  const [count, setCount] = useState(3);
  const [maxSec, setMaxSec] = useState(60);
  const [ratio, setRatio] = useState<Ratio>("9:16");
  const [projName, setProjName] = useState(() => datedName());
  const [folder, setFolder] = useState("");
  const [request, setRequest] = useState("");
  const [work, setWork] = useState<{ title: string; detail?: string; frac?: number | null } | null>(null);
  const [err, setErr] = useState("");
  const [src, setSrc] = useState<Project | null>(null);
  const [shorts, setShorts] = useState<{ title: string; start: number; end: number; reason: string; on: boolean }[]>([]);

  const find = async () => {
    setErr("");
    try {
      // 받아쓰기(AI 비용) 없이 — 말소리 구간으로만 나눠 바로 편집 화면으로.
      // 볼만한 구간 자동 고르기(AI)는 나중에 받아쓰기 단추와 함께 (setSrc·setShorts 는 그때 다시 쓴다)
      const p = await importVideos("longform", ratio, picked.slice(0, 1), picked[0].name.replace(/\.[^.]+$/, ""), (w) => setWork(w), 3, "", "", folder);
      setWork(null);
      onDone(p);
      return;
    } catch (e) {
      setErr(errText(e));
    }
    setWork(null);
  };

  const make = async () => {
    if (!src) return;
    const chosen = shorts.filter((s) => s.on);
    let first: Project | null = null;
    try {
      for (let i = 0; i < chosen.length; i++) {
        const s = chosen[i];
        setWork({ title: `숏폼 만드는 중… (${i + 1}/${chosen.length})`, detail: s.title });
        // 이름을 정했으면 "이름_숏폼 제목", 아니면 숏폼 제목 — 모두 [위치] 폴더에
        const nm = projName.trim() && projName.trim() !== "무제" ? `${projName.trim()}_${s.title}` : s.title;
        const p = await b.project.create({ method: "longform", ratio, name: nm, folder: folder || undefined });
        p.assets = src.assets;
        p.settings.subtitle = { ...p.settings.subtitle, length: "short", maxLines: 1, position: ratio === "9:16" ? "middle-low" : "bottom" };
        const clips: Clip[] = [];
        for (const c of src.scenes.flatMap((x) => x.clips)) {
          if (!c.src || c.src.e <= s.start || c.src.s >= s.end) continue;
          const cc: Clip = structuredClone(c);
          cc.id = uid();
          cc.src = { ...c.src, s: Math.max(c.src.s, s.start), e: Math.min(c.src.e, s.end) };
          if (cc.words) cc.words = cc.words.filter((w) => w.e > cc.src!.s && w.s < cc.src!.e);
          if (cc.src.e - cc.src.s > 0.2) clips.push(cc);
        }
        p.scenes = [{ id: uid(), title: s.title, clips }];
        await b.project.save(p);
        if (!first) first = p;
      }
      if (first) onDone(first);
    } catch (e) {
      setErr(errText(e));
      setWork(null);
    }
  };

  if (work) return <Modal title=""><Working title={work.title} detail={work.detail} frac={work.frac ?? null} /></Modal>;
  return (
    <Modal steps={["긴 영상 고르기", "숏폼 설정", "구간 고르기"]} step={step} onClose={onCancel} width={900}
      footer={
        <>
          {step > 0 && step < 2 && <Btn onClick={() => setStep(step - 1)}>이전</Btn>}
          {step === 0 && <Btn primary disabled={!picked.length} onClick={() => setStep(1)}>다음 <Icon name="chevron" size={16} /></Btn>}
          {step === 1 && <Btn primary onClick={find}>숏폼 구간 찾기 <Icon name="chevron" size={16} /></Btn>}
          {step === 2 && <Btn primary disabled={!shorts.some((s) => s.on)} onClick={make}>고른 숏폼 만들기 ({shorts.filter((s) => s.on).length}개)</Btn>}
        </>
      }>
      <div style={{ padding: "20px 26px" }}>
        {step === 0 && <VideoPicker multi={false} picked={picked} setPicked={setPicked} />}
        {step === 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <SaveAsFields name={projName} setName={setProjName} folder={folder} setFolder={setFolder}
              note={projName.trim() && projName.trim() !== "무제" ? `숏폼마다 "${projName.trim()}_숏폼 제목.gss" 로 저장돼요` : "숏폼마다 숏폼 제목.gss 로 저장돼요 (원본 영상 프로젝트도 같은 폴더에)"} />
            <div>
              <div style={{ ...label, marginBottom: 8 }}>몇 개 만들까요?</div>
              <div style={{ display: "flex", gap: 8 }}>{[1, 2, 3, 4, 5].map((n) => <Btn key={n} small primary={count === n} onClick={() => setCount(n)}>{n}개</Btn>)}</div>
            </div>
            <div>
              <div style={{ ...label, marginBottom: 8 }}>한 개 길이 (최대)</div>
              <div style={{ display: "flex", gap: 8 }}>{[30, 45, 60, 90].map((n) => <Btn key={n} small primary={maxSec === n} onClick={() => setMaxSec(n)}>{n}초</Btn>)}</div>
            </div>
            <div>
              <div style={{ ...label, marginBottom: 8 }}>화면 비율</div>
              <RatioPick value={ratio} onChange={setRatio} />
            </div>
            <div>
              <div style={{ ...label, marginBottom: 8 }}>요청 <span style={{ color: C.dim, fontWeight: 600 }}>(선택)</span></div>
              <input value={request} onChange={(e) => setRequest(e.target.value)} placeholder="예: 투자 팁이 나오는 부분 위주로" style={input} />
            </div>
            <Hint>영상 말소리를 글로 바꾼 뒤 {writer}가 볼만한 구간을 골라요. 소리만 보내고 영상은 PC에 그대로 있어요.</Hint>
          </div>
        )}
        {step === 2 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {shorts.map((s, i) => (
              <label key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "14px 16px", borderRadius: 6, border: `1px solid ${s.on ? C.accent : C.line2}`, background: C.card, cursor: "pointer" }}>
                <input type="checkbox" checked={s.on} onChange={() => setShorts(shorts.map((x, k) => (k === i ? { ...x, on: !x.on } : x)))} style={{ width: 20, height: 20, marginTop: 2, accentColor: C.accent }} />
                <span style={{ flex: 1 }}>
                  <span style={{ display: "block", fontSize: 16.5, fontWeight: 800 }}>{s.title}</span>
                  <span style={{ display: "block", fontSize: 14, color: C.sub, marginTop: 4 }}>{fmtTime(s.start, false)} ~ {fmtTime(s.end, false)} ({Math.round(s.end - s.start)}초) · {s.reason}</span>
                </span>
              </label>
            ))}
            {!shorts.length && <div style={{ color: C.sub }}>알맞은 구간을 찾지 못했어요. 이전으로 가서 다시 해 보세요.</div>}
          </div>
        )}
        {err && <div style={{ marginTop: 12, color: C.danger, fontSize: 14.5 }}>{err}</div>}
      </div>
    </Modal>
  );
}

/* ── 영상 녹화하고 바로 편집하기 ── */
// 화면 + 카메라의 카메라 — 녹화 캔버스(1920×1080) 기준 가운데(cx, cy)·반지름(r, 사각형은 한 변의 절반), 모양, 테두리 두께(line)·색(color)
// 배치(layout) — pip: 화면 위에 작은 카메라, lr: 좌우 반반, tb: 상하 반반. swap: 반반일 때 화면·카메라 자리 바꾸기
// sx·sy·sz — 반반일 때 화면 칸에 보일 곳 (0 = 왼쪽/위 끝, 0.5 = 가운데, 1 = 오른쪽/아래 끝)·확대 (1 = 칸을 꽉 채운 크기)
export type CamBox = { cx: number; cy: number; r: number; shape: "circle" | "square"; line: number; color: string; layout: "pip" | "lr" | "tb" | "news"; swap: boolean; sx: number; sy: number; sz: number; /** 반반 나누는 선 자리 (왼쪽·위에서 0.2~0.8, 끌어서 바꿈 — 2026-12-18) */ sp?: number; /** 뉴스 배치 뒷배경 — 카메라 보정 배경 id (기본 배경·"color"·"mine0"~) */ bd?: string; bdColor?: string; /** 뉴스 배치 두 창 자리·크기·자르기 (OBS처럼, 없으면 기본 자리) */ nw?: { scr: NewsItem; cam: NewsItem }; /** 뉴스 창 모서리 둥글기 (캔버스 px, 기본 0 = 방송처럼 각지게) */ nr?: number; /** 아래 띠 뒷배경 (없으면 위와 같게) */ bd2?: string; bd2Color?: string; /** 뉴스 방송 그래픽 (로고·헤드라인·이름표·자막) */ gfx?: NewsGfx; /** 화면 비율 — "9:16" 이면 쇼츠·릴스 세로(1080×1920), 없으면 16:9 */ ar?: "9:16"; /** 카메라 확대 1~3 · 확대할 때 기준 자리(0~1) — 기본·좌우 반반 (2026-12-18 사장님) */ cz?: number; kx?: number; ky?: number };
/** 뉴스 창 하나 — 원본 전체가 놓일 왼쪽 위(x, y)·높이(h, 캔버스 px, 넓이는 원본 비율로), 자르기 c = 왼쪽·위·오른쪽·아래 (원본 비율 0~1) */
/** 기본·좌우 반반 배치 — 뉴스 그래픽 중 아래 자막 띠만 (대본 ## 자막을 따라, 2026-12-18 사장님 "자막과 화면에 똑같이") */
/** 뉴스 배치가 아닐 때(화면만·카메라만·기본·좌우 반반) — 로고·윗 자막(헤드라인)·아래 자막 (이름표는 뉴스에만). 아래 자막은 [직접 쓰기]·[대본 따라가기] 대로 (대본에 ## 가 있으면 그 글) */
// 2026-12-18 사장님 "기본·화면·카메라에서도 아래 자막" — ## 가 없어도 뉴스와 같이 [직접 쓰기]·[대본 따라가기] 대로 나온다 (끄기·[아래 자막] 체크로만 숨김)
const lite = (g: NewsGfx | undefined, script: string): NewsGfx => ({ ...(g || {}), subMode: hasCapCues(script) ? "script" : g?.subMode, off: { name: true, logo: g?.off?.logo, head: g?.off?.head, sub: g?.off?.sub } });
const subOnly = (g?: NewsGfx): NewsGfx => ({ ...(g || {}), subMode: "script", off: { logo: true, head: true, name: true, sub: g?.off?.sub }, pos: g?.pos?.sub ? { sub: g.pos.sub } : {} });
/* ── 쇼츠·릴스 세로 9:16 (1080×1920) — 자동 배치 (2026-12-18 사장님 "자동으로 쇼츠 릴스 비율에 맞게")
   위 약 160px(제목·검색)·아래 약 420px(설명·단추)·오른쪽 약 130px(좋아요 단추)는 앱 화면이 가리니 피한다
   화면만: 흐린 배경 + 자료를 가운데 / 카메라만: 꽉 채움 / 화면+카메라: 카메라 꽉 채움 + 자료 카드를 위쪽에 / 자막: 가운데 아래(가리지 않는 자리) */
export const V_W = 1080, V_H = 1920;
/** 9:16 녹화 — 당분간 "준비중" (2026-12-18 사장님). true 로 바꾸면 단추·세로 녹화가 켜진다 */
const SHOW_916 = false;
const V_CARD_Y = 180, V_SUB = { x: 50, y: 1290, s: 900 / 1728 };
export function draw916(g: CanvasRenderingContext2D, m: "screen" | "camera" | "both", sv: HTMLVideoElement | null, cv: HTMLVideoElement | null, cb: CamBox, script: string, cap?: string) {
  const ok = (v: HTMLVideoElement | null): v is HTMLVideoElement => Boolean(v && v.readyState >= 2 && v.videoWidth);
  const put = (v: HTMLVideoElement, X: number, Y: number, w: number, h: number, cover: boolean) => {
    const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080;
    const k = cover ? Math.max(w / vw, h / vh) : Math.min(w / vw, h / vh);
    g.save();
    g.beginPath();
    g.rect(X, Y, w, h);
    g.clip();
    g.drawImage(v, X + (w - vw * k) / 2, Y + (h - vh * k) / 2, vw * k, vh * k);
    g.restore();
  };
  g.fillStyle = "#000";
  g.fillRect(0, 0, V_W, V_H);
  const s = ok(sv) ? sv : null, c = ok(cv) ? cv : null;
  const mm = m === "both" ? (s && c ? "both" : s ? "screen" : "camera") : m;
  if (mm === "camera" && c) put(c, 0, 0, V_W, V_H, true);
  else if (mm === "screen" && s) {
    put(s, 0, 0, V_W, V_H, true); // 배경 — 같은 화면을 꽉 채워 어둡게
    g.fillStyle = "rgba(0,0,0,0.62)";
    g.fillRect(0, 0, V_W, V_H);
    const h = Math.round((V_W * (s.videoHeight || 1080)) / (s.videoWidth || 1920));
    put(s, 0, Math.round((V_H - h) / 2) - 60, V_W, Math.min(h, V_H), false);
  } else if (mm === "both" && s && c) {
    put(c, 0, 0, V_W, V_H, true);
    const h = Math.min(760, Math.round((V_W * (s.videoHeight || 1080)) / (s.videoWidth || 1920)));
    put(s, 0, V_CARD_Y, V_W, h, true);
    if (cb.line > 0) {
      g.fillStyle = cb.color;
      g.fillRect(0, V_CARD_Y + h - cb.line / 2, V_W, cb.line);
      g.fillRect(0, V_CARD_Y - cb.line / 2, V_W, cb.line);
    }
  }
  if (hasCapCues(script)) drawNewsGfx(g, { ...subOnly(cb.gfx), pos: { sub: V_SUB } }, script, false, cap);
}
export type NewsItem = { x: number; y: number; h: number; c: [number, number, number, number]; /** 저장할 때의 원본 비율 — 바뀌면(카메라↔사진 등) 창 틀은 그대로 두고 다시 꽉 채운다 */ a?: number };
export const CAM_DEFAULT: CamBox = { cx: 1920 - 210, cy: 1080 - 210, r: 170, shape: "circle", line: 6, color: "#ffffff", layout: "pip", swap: false, sx: 0.5, sy: 0.5, sz: 1, sp: 0.5 };
const clamp01 = (v: unknown, d = 0.5) => (typeof v === "number" && isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
/** 반반 화면 칸 — 화면을 그릴 네모 (칸보다 크면 칸 밖은 잘린다). 녹화 캔버스와 미리보기가 같은 계산 */
export const panRect = (cell: Rect, vw: number, vh: number, b: CamBox): Rect => {
  const [X, Y, W, H] = cell;
  const k = Math.max(W / vw, H / vh) * b.sz;
  const dw = vw * k, dh = vh * k;
  return [X + (W - dw) * b.sx, Y + (H - dh) * b.sy, dw, dh];
};
export type Rect = [number, number, number, number]; // x, y, 너비, 높이 (캔버스 px)
/* 뉴스 배치 (2026-12-18 사장님) — 뒷배경 위에 화면·카메라 16:9 창 둘을 나란히. 가운데 손잡이로 두 창 크기 비율 */
export const NEWS = { M: 64, GAP: 40, R: 18 };
/** 미리보기 격자 — 뉴스헌터스 배치 선만 (위 띠·아래 띠·화면/카메라 나누는 선, 사장님 2026-12-18) */
const GRID = { x: () => [NEWS_SPLIT], y: () => [NEWS_TOP, NEWS_BOT] };
const NEWS_AVAIL = 1920 - NEWS.M * 2 - NEWS.GAP;
const spOf = (b: CamBox) => Math.min(0.8, Math.max(0.2, b.sp ?? 0.5));
/** 반반 나누는 선 자리 (캔버스 px — 좌우·뉴스면 x, 상하면 y) */
export const splitPos = (b: CamBox) =>
  b.layout === "news" ? NEWS.M + Math.round(NEWS_AVAIL * spOf(b)) + NEWS.GAP / 2 : Math.round((b.layout === "lr" ? 1920 : 1080) * spOf(b));
/** 나누는 선 손잡이 자리(0~1, 미리보기 넓이·높이 비율) → sp */
export const spFromPos = (b: CamBox, f: number) =>
  Math.round(Math.min(0.8, Math.max(0.2, b.layout === "news" ? (f * 1920 - NEWS.M - NEWS.GAP / 2) / NEWS_AVAIL : f)) * 100) / 100;
export const splitRects = (b: CamBox): { scr: Rect; cam: Rect } | null => {
  if (b.layout === "pip") return null;
  if (b.layout === "news") {
    const lw = Math.round(NEWS_AVAIL * spOf(b)), rw = NEWS_AVAIL - lw;
    const lh = Math.round((lw * 9) / 16), rh = Math.round((rw * 9) / 16);
    const a: Rect = [NEWS.M, Math.round((1080 - lh) / 2), lw, lh];
    const c: Rect = [NEWS.M + lw + NEWS.GAP, Math.round((1080 - rh) / 2), rw, rh];
    return b.swap ? { scr: c, cam: a } : { scr: a, cam: c };
  }
  const d = splitPos(b);
  const a: Rect = b.layout === "lr" ? [0, 0, d, 1080] : [0, 0, 1920, d];
  const c: Rect = b.layout === "lr" ? [d, 0, 1920 - d, 1080] : [0, d, 1920, 1080 - d];
  return b.swap ? { scr: c, cam: a } : { scr: a, cam: c };
};
/** 뉴스 두 창 (저장값이 없으면 기본 자리 — 16:9 창 둘 나란히) */
/* 기본 자리 — 뉴스 방송처럼 (사장님 2026-12-18 견본): 위·아래는 뒷배경 띠, 왼쪽 큰 화면 + 오른쪽 카메라 맞붙여 꽉 채움 */
export const NEWS_TOP = 172, NEWS_BOT = 994, NEWS_SPLIT = 1311; // 뉴스헌터스 화면을 재서 그대로 (1337×752 화면에서 위 120·아래 692·나눔 913)
/** 창(R)을 원본(비율 a)으로 꽉 채우게 — 넘치는 곳은 가운데 기준으로 잘라 둔다 */
export const coverItem = (R: Rect, a: number): NewsItem => {
  const h = Math.max(R[3], R[2] / a), W = h * a;
  const cx = (W - R[2]) / 2 / W, cy = (h - R[3]) / 2 / h;
  return { x: R[0] - cx * W, y: R[1] - cy * h, h, c: [cx, cy, cx, cy] };
};
export const newsItems = (b: CamBox, as = 16 / 9, ac = 16 / 9): { scr: NewsItem; cam: NewsItem } => {
  if (b.nw) {
    // 원본 비율이 바뀌었으면 (카메라 대신 세로 사진 등) 창 틀은 그대로, 안을 꽉 채우게 — 틀이 무너지지 않게 (2026-12-18)
    const keep = (it: NewsItem, a: number): NewsItem => (it.a && Math.abs(it.a - a) > 0.02 ? { ...coverItem(newsWin(it, it.a).win, a), a } : { ...it, a });
    return { scr: keep(b.nw.scr, as), cam: keep(b.nw.cam, ac) };
  }
  const H = NEWS_BOT - NEWS_TOP;
  const L: Rect = [0, NEWS_TOP, NEWS_SPLIT, H], Rr: Rect = [NEWS_SPLIT, NEWS_TOP, 1920 - NEWS_SPLIT, H];
  const cv = (R: Rect, a: number): NewsItem => ({ ...coverItem(R, a), a });
  return b.swap ? { scr: cv(Rr, as), cam: cv(L, ac) } : { scr: cv(L, as), cam: cv(Rr, ac) };
};
/** 뉴스 창 → 원본 전체 자리(full)·잘린 뒤 보이는 창(win). a = 원본 넓이/높이 */
export const newsWin = (it: NewsItem, a: number): { full: Rect; win: Rect } => {
  const W = it.h * a, [l, t, r, bm] = it.c;
  return { full: [it.x, it.y, W, it.h], win: [it.x + l * W, it.y + t * it.h, (1 - l - r) * W, (1 - t - bm) * it.h] };
};
/** 아래 띠가 시작하는 자리 — 두 창 중 더 아래 변 (창을 옮기면 따라간다) */
export const newsBandTop = (a: Rect, b: Rect) => Math.min(1080, Math.max(a[1] + a[3], b[1] + b[3]));
/** 창 틀(win)은 그대로, 원본(it.x·y·h)만 바뀐 것 → 창을 꽉 채우게 맞추고 자르기를 다시 셈 (빈 곳 없게) */
export const fitInWin = (it: NewsItem, a: number, win: Rect): NewsItem => {
  const h = Math.max(it.h, win[3], win[2] / a), W = h * a;
  const x = Math.min(win[0], Math.max(win[0] + win[2] - W, it.x));
  const y = Math.min(win[1], Math.max(win[1] + win[3] - h, it.y));
  return { x, y, h, c: [(win[0] - x) / W, (win[1] - y) / h, (x + W - win[0] - win[2]) / W, (y + h - win[1] - win[3]) / h] };
};
const vidAsp = (v?: HTMLVideoElement | null) => (v && v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9);
const okItem = (v: unknown): NewsItem | null => {
  const o = v as NewsItem;
  if (!o || ![o.x, o.y, o.h].every((n) => typeof n === "number" && isFinite(n)) || !Array.isArray(o.c) || o.c.length !== 4 || !o.c.every((n) => typeof n === "number" && isFinite(n))) return null;
  const c = o.c.map((n) => Math.min(0.95, Math.max(0, n))) as NewsItem["c"];
  if (c[0] + c[2] > 0.95) c[2] = 0.95 - c[0];
  if (c[1] + c[3] > 0.95) c[3] = 0.95 - c[1];
  return { x: Math.min(6000, Math.max(-6000, o.x)), y: Math.min(6000, Math.max(-6000, o.y)), h: Math.min(5000, Math.max(30, o.h)), c, ...(typeof o.a === "number" && isFinite(o.a) && o.a > 0.1 && o.a < 10 ? { a: o.a } : {}) };
};
const rectPct = (r: Rect) => ({ left: `${(r[0] / 1920) * 100}%`, top: `${(r[1] / 1080) * 100}%`, width: `${(r[2] / 1920) * 100}%`, height: `${(r[3] / 1080) * 100}%` });
const CAM_ROUND = 24; // 사각형 모서리 둥글기
export const CAM_COLORS = ["#ffffff", "#000000", "#22c55e", "#3b82f6", "#ef4444", "#facc15"];
export const fitCamBox = (b: CamBox): CamBox => {
  const r = Math.round(Math.min(400, Math.max(80, b.r)));
  return {
    r,
    cx: Math.round(Math.min(1920 - r, Math.max(r, b.cx))),
    cy: Math.round(Math.min(1080 - r, Math.max(r, b.cy))),
    shape: b.shape === "square" ? "square" : "circle",
    line: Math.round(Math.min(30, Math.max(0, b.line))),
    color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : CAM_DEFAULT.color,
    layout: b.layout === "lr" || b.layout === "tb" ? "lr" : b.layout === "news" ? "news" : "pip", // 상하 반반은 없앰 (2026-12-18) → 좌우 반반
    swap: !!b.swap,
    sx: clamp01(b.sx),
    sy: clamp01(b.sy),
    sz: typeof b.sz === "number" && isFinite(b.sz) ? Math.min(3, Math.max(1, b.sz)) : 1,
    sp: typeof b.sp === "number" && isFinite(b.sp) ? Math.min(0.8, Math.max(0.2, b.sp)) : 0.5,
    bd: typeof b.bd === "string" && b.bd && !b.bd.startsWith("mine") ? b.bd : "navy", // 카메라 보정 사진은 이제 안 씀 (뉴스 배경 사진은 따로)
    bdColor: typeof b.bdColor === "string" && /^#[0-9a-f]{6}$/i.test(b.bdColor) ? b.bdColor : undefined,
    nw: (() => {
      const scr = okItem(b.nw?.scr), cam = okItem(b.nw?.cam);
      return scr && cam ? { scr, cam } : undefined;
    })(),
    nr: typeof b.nr === "number" && isFinite(b.nr) ? Math.round(Math.min(80, Math.max(0, b.nr))) : 0,
    bd2: typeof b.bd2 === "string" && b.bd2 && !b.bd2.startsWith("mine") ? b.bd2 : undefined,
    bd2Color: typeof b.bd2Color === "string" && /^#[0-9a-f]{6}$/i.test(b.bd2Color) ? b.bd2Color : undefined,
    gfx: okGfx(b.gfx),
    ar: b.ar === "9:16" ? "9:16" : undefined,
    cz: typeof b.cz === "number" && isFinite(b.cz) ? Math.min(3, Math.max(1, b.cz)) : 1,
    kx: clamp01(b.kx),
    ky: clamp01(b.ky),
  };
};
// 테두리는 안쪽으로 그려서 미리보기(CSS 테두리)와 크기가 같게
export const camPath = (g: CanvasRenderingContext2D, b: CamBox, inset: number) => {
  const r = b.r - inset;
  g.beginPath();
  if (b.shape === "circle") g.arc(b.cx, b.cy, r, 0, Math.PI * 2);
  else g.roundRect(b.cx - r, b.cy - r, r * 2, r * 2, Math.max(0, CAM_ROUND - inset));
};

/* ── 프롬프터 (뉴스 방송처럼) — 녹화 창에서 대본을 넣으면 녹화할 때 녹화하는 모니터 위쪽에 대본 창이 뜬다 (녹화에 안 찍힘).
   녹화가 끝나면 대본이 그대로 자막 글이 된다 (시각은 PC에서 말소리에 맞춤, 무료) ── */
/** cps = 1초에 읽는 글자 수 (3~8, 보통 5) · size = 프롬프터 글자 px (28~96) · mine = 프롬프터 창에서 [저장]한 내 설정 */
export type Prompter = { on: boolean; text: string; size: number; cps: number; opacity: number; mine: { cps: number; size: number } | null };
// 프롬프터 바탕 진하기 (0 = 바탕 없음 ~ 1 = 꽉 참) — 글자는 늘 선명
const clampOpacity = (v: number) => (Number.isFinite(Number(v)) ? Math.min(1, Math.max(0, Number(v))) : 1);
const OLD_SIZE: Record<string, number> = { s: 40, m: 52, l: 66 };
const OLD_CPS: Record<string, number> = { slow: 4, mid: 5, fast: 6 };
const PROMPTER_KEY = "gsv:prompter";
export const clampCps = (v: number) => Math.min(8, Math.max(3, Math.round(v * 2) / 2));
export const clampSize = (v: number) => Math.min(96, Math.max(28, Math.round(v / 2) * 2));
export function loadPrompter(): Prompter {
  try {
    const v = JSON.parse(localStorage.getItem(PROMPTER_KEY) || "null");
    if (v && typeof v.text === "string")
      return {
        on: v.on !== false,
        text: v.text,
        size: clampSize(typeof v.size === "number" ? v.size : OLD_SIZE[v.size] || 52),
        cps: clampCps(typeof v.cps === "number" ? v.cps : OLD_CPS[v.speed] || 5),
        opacity: clampOpacity(v.opacity ?? 1),
        mine: v.mine && typeof v.mine.cps === "number" ? { cps: clampCps(v.mine.cps), size: clampSize(v.mine.size) } : null,
      };
  } catch {}
  return { on: true, text: "", size: 52, cps: 5, opacity: 1, mine: null };
}
export function savePrompter(p: Prompter) {
  try {
    localStorage.setItem(PROMPTER_KEY, JSON.stringify(p));
  } catch {}
}
const PROMPTER_LEN = [[30, "30초"], [60, "1분"], [120, "2분"], [180, "3분"]] as const;

export function PrompterPanel({ value, onChange, disabled, rehearsing, onRehearse }: { value: Prompter; onChange: (p: Prompter) => void; disabled: boolean; rehearsing: boolean; onRehearse: () => void }) {
  const b = videoBridge()!;
  const writer = useStudioWriter();
  const [ai, setAi] = useState<"" | "topic" | "vacancy">("");
  const [topic, setTopic] = useState("");
  const [len, setLen] = useState(60);
  const [vacs, setVacs] = useState<{ id: string; label: string }[] | null>(null);
  const [vac, setVac] = useState("");
  const [writing, setWriting] = useState("");
  const [err, setErr] = useState("");
  const set = (patch: Partial<Prompter>) => {
    const p = { ...value, ...patch };
    savePrompter(p);
    onChange(p);
  };
  useEffect(() => {
    if (ai !== "vacancy" || vacs) return;
    listMyStudioVacancies().then((r) => setVacs(r.success ? r.data.map((v) => ({ id: v.id, label: `[${v.trade_type || "-"}] ${v.building_name || v.property_type || "공실"} · ${v.address}` })) : [])).catch(() => setVacs([]));
  }, [ai, vacs]);
  const write = async () => {
    setErr("");
    setWriting(`${writer}가 대본을 쓰는 중… (1~2분)`);
    const off = b.onProgress((t) => setWriting(t));
    try {
      const vacancy = ai === "vacancy" && vac ? (await b.vacancy(vac)).vacancy : null;
      const r = await b.ai.script({ topic: ai === "topic" ? topic.trim() : "", chars: len * 5, vacancy, request: "카메라를 보고 직접 읽을 대본. 말하듯 짧은 문장으로." });
      const text = r.scenes.map((s) => s.lines.map((l) => l.text).join("\n")).join("\n\n").trim();
      if (!text) throw new Error("대본을 받지 못했어요. 다시 눌러 주세요.");
      set({ text, on: true });
      setAi("");
    } catch (e) {
      setErr(errText(e));
    } finally {
      off();
      setWriting("");
    }
  };
  const chars = value.text.replace(/\s/g, "").length;
  const secs = Math.round(chars / value.cps);

  const chip = (on: boolean): React.CSSProperties => ({ height: 36, padding: "0 14px", borderRadius: 5, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: C.text, fontSize: 14.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" });
  const can = Boolean(b.record.prompterOpen);
  return (
    <div style={{ border: `1px solid ${C.line2}`, borderRadius: 6, background: C.card, padding: 14, opacity: disabled ? 0.6 : 1 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Icon name="text" size={18} />
        <span style={{ flex: 1, fontSize: 16, fontWeight: 800 }}>프롬프터</span>
        <span style={{ fontSize: 13.5, color: C.sub }}>켜기</span>
        <Toggle on={value.on} onChange={(v) => set({ on: v })} disabled={disabled} />
      </div>
      {!can && <div style={{ marginTop: 10, fontSize: 13.5, color: C.danger }}>데스크톱 앱을 새 버전으로 업데이트하면 쓸 수 있어요.</div>}
      {value.on && (
        <>
          <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
            <button type="button" disabled={disabled || Boolean(writing)} onClick={() => setAi(ai === "topic" ? "" : "topic")} style={chip(ai === "topic")}>AI로 쓰기</button>
            {REALTY && <button type="button" disabled={disabled || Boolean(writing)} onClick={() => setAi(ai === "vacancy" ? "" : "vacancy")} style={chip(ai === "vacancy")}>공실로 쓰기</button>}
            <span style={{ flex: 1 }} />
            {value.text && <button type="button" disabled={disabled} onClick={() => set({ text: "" })} style={chip(false)}>대본 지우기</button>}
          </div>
          {ai && (
            <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
              {ai === "topic" ? (
                <input value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && topic.trim() && !writing && write()} placeholder="무엇을 말할까요? 예: 강남 사무실 고르는 법" style={{ ...input, flex: 1, minWidth: 0 }} />
              ) : (
                <select value={vac} onChange={(e) => setVac(e.target.value)} style={{ ...input, flex: 1, minWidth: 0 }}>
                  <option value="">{vacs === null ? "내 공실 불러오는 중…" : `소개할 공실을 고르세요 (${vacs.length}개)`}</option>
                  {(vacs || []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>
              )}
              <select value={len} onChange={(e) => setLen(Number(e.target.value))} style={{ ...input, width: 92 }} title="대본 길이">
                {PROMPTER_LEN.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
              </select>
              <Btn primary disabled={Boolean(writing) || (ai === "topic" ? !topic.trim() : !vac)} onClick={write}>쓰기</Btn>
            </div>
          )}
          {writing && <div style={{ marginTop: 8, fontSize: 14, color: C.sub }}>{writing}</div>}
          {err && <div style={{ marginTop: 8, fontSize: 14, color: C.danger }}>{err}</div>}
          <textarea value={value.text} onChange={(e) => set({ text: e.target.value })} disabled={disabled} rows={6}
            placeholder="읽을 대본을 쓰거나 붙여 넣으세요"
            style={{ ...input, height: "auto", marginTop: 10, padding: 12, fontSize: 16, lineHeight: 1.6, resize: "vertical" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
            <Btn primary={!rehearsing} disabled={disabled || !can || !value.text.trim()} onClick={onRehearse} title="녹화하지 않고 프롬프터만 띄워 읽어 봐요 (빠르기·글자 크기는 프롬프터 창에서)">
              <Icon name={rehearsing ? "close" : "play"} size={16} />{rehearsing ? "미리보기 닫기" : "미리 읽어 보기"}
            </Btn>
            <span style={{ flex: 1 }} />
            {chars > 0 && <span style={{ fontSize: 14, color: C.sub }}>약 <b style={{ color: C.text }}>{fmtTime(secs, false)}</b></span>}
          </div>
        </>
      )}
    </div>
  );
}

/** [라이브대본] → 녹화 창으로 넘기는 것 (같은 창 안 메모리 — 파일은 저장소에 못 담는다) */
/** 영상 칸의 지금 모습을 포스터로 — srcObject 를 바꾸면 첫 그림이 올 때까지 이것이 보인다 (검은 깜빡임 없음) */
export function holdFrame(v: HTMLVideoElement) {
  if (v.readyState < 2 || !v.videoWidth) return;
  try {
    const k = Math.min(1, 960 / v.videoWidth);
    const cv = document.createElement("canvas");
    cv.width = Math.round(v.videoWidth * k);
    cv.height = Math.round(v.videoHeight * k);
    cv.getContext("2d")!.drawImage(v, 0, 0, cv.width, cv.height);
    v.poster = cv.toDataURL("image/jpeg", 0.8);
  } catch {}
}
export type LiveHandoff = { at: number; tpl: "news" | "pip" | "lr" | "cam"; files: { slot: number; file: File }[]; bg?: string };
export function RecordFlow({ onCancel, onRecorded }: { onCancel: () => void; onRecorded: (item: LibItem, script?: string) => void }) {
  const b = videoBridge()!;
  const [pr, setPr] = useState<Prompter>(() => loadPrompter()); // 프롬프터 대본·글자·빠르기 (다음 녹화 때도 그대로)
  const prTextRef = useRef(pr.text); // 뉴스 헤드라인 (대본 #·## 줄) — 녹화 그리기에서
  prTextRef.current = pr.text;
  const prCpsRef = useRef(pr.cps);
  prCpsRef.current = pr.cps;
  // 자막 [대본 따라가기] — 프롬프터와 같은 때 시작해 1초에 cps 글자씩 대본을 나아간다 (프롬프터 창은 그대로, 2026-12-18)
  const capRef = useRef({ start: 0, pos: 0, last: 0 });
  const capReset = (start: number) => (capRef.current = { start, pos: 0, last: 0 });
  // 프롬프터 창이 알려 주는 지금 읽는 줄 — 있으면 이것을 따라간다 (멈춤·뒤로·빠르기 모두 맞게)
  const prPosRef = useRef<{ line: number; f: number; at: number } | null>(null);
  useEffect(() => b.record.onPrompterPos?.((o) => (prPosRef.current = { line: Number(o.line) || 0, f: Number(o.f) || 0, at: Date.now() })), [b]);
  /** 지금 읽는 자리 — 줄(빈 줄 뺀 줄 번호)·대본 글자 자리. 프롬프터가 알려 주면 그것, 아니면 빠르기로 셈 */
  const posNow = (): { line: number; ch: number } => {
    const text = prTextRef.current;
    const L = scriptLines(text);
    const pp = prPosRef.current;
    if (pp && prOpenRef.current && Date.now() - pp.at < 3000) {
      const li = L[pp.line];
      return { line: pp.line, ch: li ? li.at + pp.f * li.t.length : text.length };
    }
    const c = capRef.current, now = Date.now();
    if (!c.start || now < c.start) {
      c.pos = 0;
      c.last = 0;
    } else {
      if (c.last) c.pos += (prCpsRef.current * (now - c.last)) / 1000;
      c.last = now;
    }
    let line = 0;
    L.forEach((l, i) => {
      if (l.at <= c.pos) line = i;
    });
    return { line, ch: c.pos };
  };
  const capNow = () => {
    const p = posNow();
    return scriptCapAt(prTextRef.current, p.line, p.ch);
  };
  const [prOpen, setPrOpen] = useState(false); // 녹화 중 프롬프터 창이 떠 있음
  const prOpenRef = useRef(false);
  prOpenRef.current = prOpen;
  const prUse = pr.on && Boolean(pr.text.trim()) && Boolean(b.record.prompterOpen);
  // 큐시트 — 파란 선이 #01 에 닿으면 왼쪽 큰 창(녹화할 화면)을 자료 1번으로, #00 이면 모니터로 (2026-12-18)
  const cueMediaRef = useRef<string>("");
  const motionRef = useRef<(RecMotion & { id: string }) | null>(null); // 지금 자료 사진의 움직임
  useEffect(() => {
    if (!prOpen) {
      cueMediaRef.current = "";
      return;
    }
    const t = setInterval(() => {
      if (modeRef.current === "camera") return;
      const sp = mediaSpanAt(prTextRef.current, posNow().line);
      if (!sp) return;
      const n = sp.n;
      const id = n === 0 ? baseSrcRef.current : recFilesRef.current.find((f) => f.slot === n)?.id || "";
      const key = `${n}:${id}:${sp.line}`;
      if (!id || key === cueMediaRef.current) return;
      cueMediaRef.current = key;
      // 사진 움직임 — 그 자료가 머무는 동안(글자 수 ÷ 프롬프터 빠르기). 자동이면 번호마다 번갈아 (2026-12-18)
      const AUTO: Move[] = ["in", "right", "out", "left", "in", "down"];
      const kind = sp.mv || AUTO[(n + AUTO.length - 1) % AUTO.length];
      motionRef.current = { id, kind, t0: performance.now(), dur: Math.max(3, sp.chars / Math.max(1, prCpsRef.current)) };
      setSource(id);
    }, 150);
    return () => clearInterval(t);
  }, [prOpen]);
  const openPrompter = (startAt: number, rehearse = false) => {
    if (!b.record.prompterOpen) return;
    setPrOpen(true);
    b.record.prompterOpen({ text: pr.text.trim(), cps: pr.cps, size: pr.size, opacity: pr.opacity, mine: pr.mine, startAt, rehearse }).catch(() => setPrOpen(false));
  };
  const closePrompter = () => {
    setPrOpen(false);
    b.record.prompterClose?.().catch(() => {});
  };
  useEffect(() => b.record.onPrompterClosed?.(() => setPrOpen(false)), [b]);
  // 프롬프터 창에서 바꾼 빠르기·글자 크기·내 빠르기 → 여기에도 (다음 녹화 때도 그대로)
  useEffect(() => b.record.onPrompterPrefs?.((o) => setPr((p) => {
    const n = { ...p, cps: clampCps(o.cps), size: clampSize(o.size), opacity: typeof o.opacity === "number" ? clampOpacity(o.opacity) : p.opacity, mine: o.mine ? { cps: clampCps(o.mine.cps), size: clampSize(o.mine.size) } : p.mine };
    savePrompter(n);
    return n;
  })), [b]);
  useEffect(() => () => void b.record.prompterClose?.().catch(() => {}), [b]);
  const [mode, setMode] = useState<"screen" | "camera" | "both">("screen");
  const [sources, setSources] = useState<{ id: string; name: string; thumb: string }[]>([]);
  const [source, setSource] = useState("");
  // 사장님이 고른 모니터 — 큐시트 #00 이면 여기로 돌아온다
  const baseSrcRef = useRef("");
  useEffect(() => {
    if (source && !isFileSrc(source)) baseSrcRef.current = source;
  }, [source]);
  // 녹화할 화면에 모니터 말고 사진·동영상 파일도 (2026-12-18) — id "file:번호", 이 창이 열려 있는 동안만
  const [recFiles, setRecFiles] = useState<RecFile[]>([]);
  const recFilesRef = useRef(recFiles);
  const recSwapPick = useRef<HTMLInputElement>(null);
  const swapFor = useRef(""); // [바꾸기]를 누른 파일 id
  recFilesRef.current = recFiles;
  // [라이브대본] ④ 녹화하기로 열렸으면 — 그 화면구성·자료(번호 그대로)를 받는다 (2026-12-18)
  useEffect(() => {
    const G = globalThis as { __gsvLive?: LiveHandoff };
    const L = G.__gsvLive;
    delete G.__gsvLive;
    if (!L || Date.now() - L.at > 10 * 60 * 1000) return;
    if (L.tpl === "cam") setMode("camera");
    else {
      setMode("both");
      const cb = camBoxRef.current;
      setCamBox({ ...cb, layout: L.tpl, nw: L.tpl === "news" ? cb.nw : undefined, bd: L.bg ? L.bg : cb.bd, gfx: L.tpl === "news" ? okGfx({ ...(cb.gfx || {}), subMode: "script" }) : cb.gfx });
    }
    const fs: RecFile[] = [];
    for (const x of L.files) {
      const r = recFileOf(x.file);
      if (r) fs.push({ ...r, slot: x.slot });
    }
    if (fs.length) setRecFiles(fs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** 새 자료에 번호 — 비어 있는 가장 작은 번호부터 (하나를 빼도 다른 번호는 그대로) */
  const withSlots = (old: RecFile[], add: RecFile[]) => {
    const used = new Set(old.map((f) => f.slot));
    let n = 1;
    return add.map((f) => {
      while (used.has(n)) n++;
      used.add(n);
      return { ...f, slot: n };
    });
  };
  const recFilePick = useRef<HTMLInputElement>(null);
  useEffect(() => () => recFilesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);
  /** 작은 막대·프롬프터·PC 소리는 모니터에 — 파일을 골랐으면 첫 모니터 */
  const monOf = (id: string) => (isFileSrc(id) ? sources[0]?.id || "" : id);
  /** 고른 화면 → 영상 줄기 (모니터는 화면 녹화, 파일은 사진·동영상). sound: 동영상 소리 (녹화 중에만) */
  const screenStream = async (id: string, fps: number, sound: boolean): Promise<MediaStream> => {
    if (isFileSrc(id)) {
      const f = recFilesRef.current.find((x) => x.id === id);
      if (!f) throw new Error("파일을 찾지 못했어요");
      if (sound) await b.record.choose(monOf(id)).catch(() => {}); // 작은 녹화 막대·프롬프터는 첫 모니터에
      const m = motionRef.current;
      return recFileStream(f, sound, m && m.id === id ? m : null);
    }
    await b.record.choose(id);
    return navigator.mediaDevices.getDisplayMedia({ video: { frameRate: fps }, audio: false });
  };
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [camStill, setCamStill] = useState(false); // 가상 카메라가 멈춘 그림만 보냄 → 공실뉴스 로고
  const [noCamUrl, setNoCamUrl] = useState("");
  useEffect(() => {
    const c = noCamCanvas((cv) => setNoCamUrl(cv.toDataURL("image/png")));
    setNoCamUrl(c.toDataURL("image/png"));
  }, []);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cam, setCam] = useState("");
  const [camFxNow] = useCamFx(); // 좌우 반전 단추 (카메라 보정 설정과 같이 저장)
  // 카메라 대신 쓸 사진 (프로필 사진 등 — 이 PC에 저장)
  const [camPhotos, setCamPhotos] = useState<CamPhoto[]>(() => getCamPhotos());
  const addPhotoCam = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try {
        const i = await addCamPhotoFile(f);
        setCamPhotos(getCamPhotos());
        setCam(`photo:${i}`);
      } catch (er) {
        alert((er as Error).message);
      }
    };
    inp.click();
  };
  const [mic, setMic] = useState("");
  // 소리 — 마이크·PC 소리 각각 크기·무음 (둘 다 무음이면 소리 없이 녹화). 녹화 중에 바꿔도 바로 들어간다
  const [micMuted, setMicMuted] = useState(false);
  const [micVol, setMicVol] = useState(1);
  const [micAuto, setMicAuto] = useState(true); // 마이크 자동 조절 (작은 소리는 키우고 큰 소리는 줄임)
  const [pcMuted, setPcMuted] = useState(false);
  const [pcVol, setPcVol] = useState(1);
  const micOn = !micMuted;
  const audioCtx = useRef<AudioContext | null>(null);
  const micGain = useRef<GainNode | null>(null);
  const pcGain = useRef<GainNode | null>(null);
  const micAn = useRef<AnalyserNode | null>(null); // 작은 녹화 창의 소리 막대
  const pcAn = useRef<AnalyserNode | null>(null);
  const outVideo = useRef<MediaStream | null>(null); // 지금 녹화되는 화면 (작은 녹화 창에 보여 준다)
  const outAll = useRef<MediaStream | null>(null); // 녹화 화면 + 소리 (녹화하기 창 미리보기)
  // 카메라 원 자리·크기 — 미리보기에서 끌어서 옮기고 모서리 점으로 크기 조절. 녹화 중에도 바로 들어가고, 다음 녹화 때도 그대로
  const [camBox, setCamBoxState] = useState<CamBox>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("gsv:camBox") || "null");
      if (v && typeof v.cx === "number" && typeof v.cy === "number" && typeof v.r === "number") {
        // 뉴스 배치를 방송 견본 비율로 바꿈 (2026-12-18) — 예전에 끌어 둔 뉴스 창 자리는 한 번 지운다
        if (localStorage.getItem("gsv:newsV") !== "2") {
          localStorage.setItem("gsv:newsV", "2");
          delete v.nw;
          if (v.layout === "news") v.swap = false;
        }
        return fitCamBox({ ...CAM_DEFAULT, ...v });
      }
    } catch {}
    return CAM_DEFAULT;
  });
  const camBoxRef = useRef(camBox);
  // 되돌리기 (Ctrl+Z · 다시 Ctrl+Shift+Z / Ctrl+Y — 사장님 2026-12-18). 끌기처럼 잇달아 바뀌는 것은 한 번으로 (0.5초 넘게 쉬면 새 단계)
  const undoRef = useRef<{ back: CamBox[]; fwd: CamBox[]; at: number }>({ back: [], fwd: [], at: 0 });
  const applyCamBox = (n: CamBox) => {
    camBoxRef.current = n;
    setCamBoxState(n);
    try {
      localStorage.setItem("gsv:camBox", JSON.stringify(n));
    } catch {}
  };
  const setCamBox = (v: CamBox) => {
    const n = fitCamBox(v);
    const u = undoRef.current;
    const now = performance.now();
    if (now - u.at > 500 && JSON.stringify(n) !== JSON.stringify(camBoxRef.current)) {
      u.back.push(camBoxRef.current);
      if (u.back.length > 100) u.back.shift();
      u.fwd = [];
    }
    u.at = now;
    applyCamBox(n);
  };
  const undoCamBox = (redo: boolean) => {
    const u = undoRef.current;
    const from = redo ? u.fwd : u.back, to = redo ? u.back : u.fwd;
    const prev = from.pop();
    if (!prev) return;
    to.push(camBoxRef.current);
    u.at = 0;
    applyCamBox(prev);
  };
  const undoFn = useRef(undoCamBox);
  undoFn.current = undoCamBox;
  // 저장할 곳·파일 이름 — 폴더는 처음 화면 [저장 폴더]의 "녹화 영상 저장 폴더"와 같은 값 (여기서 바꾸면 거기도 바뀐다).
  // 이름은 비우면 "화면 녹화_날짜시각"
  const [saveDir, setSaveDirState] = useState("");
  const [defaultDir, setDefaultDir] = useState("");
  const [fileName, setFileName] = useState("");
  useEffect(() => {
    if (b.project.folders) {
      b.project.folders().then((f) => {
        setDefaultDir(f.defaults.recordDir);
        let old = "";
        try {
          old = localStorage.getItem("gsv:recDir") || ""; // 예전에 녹화 창에서만 고른 폴더 → 설정으로 옮긴다
          localStorage.removeItem("gsv:recDir");
        } catch {}
        if (!f.recordDir && old) b.project.setFolders?.({ recordDir: old }).catch(() => {});
        setSaveDirState(f.recordDir || old);
      }).catch(() => {});
    } else b.record.defaultDir?.().then(setDefaultDir).catch(() => {});
  }, [b]);
  const setSaveDir = (d: string) => {
    setSaveDirState(d);
    b.project.setFolders?.({ recordDir: d }).catch(() => {});
  };
  const dirShown = saveDir || defaultDir;
  const stage = useRef<HTMLDivElement>(null);
  // Ctrl+Z / Ctrl+Shift+Z·Ctrl+Y — 화면 배치 되돌리기 (글 칸에서 누르면 글 되돌리기 그대로)
  useEffect(() => {
    const w = stage.current?.ownerDocument.defaultView || window;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      // 한글 입력 상태면 e.key 가 "ㅋ"·"ㅛ"로 와서 안 먹었다 — 자판 자리(e.code)로 (2026-12-18)
      const k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName))) {
        if (t.tagName !== "INPUT" || !["range", "color", "button", "checkbox", "radio"].includes((t as HTMLInputElement).type)) return;
      }
      e.preventDefault();
      undoFn.current(k === "y" || e.shiftKey);
    };
    w.addEventListener("keydown", onKey);
    return () => w.removeEventListener("keydown", onKey);
  }, []);
  // 왼쪽 설정 줄 넓이 — 경계를 끌어서 바꾸고, 다음에 열 때도 그대로
  const LEFT_W = 360;
  const [leftW, setLeftW] = useState(() => {
    try {
      const v = Number(localStorage.getItem("gsv:recLeftW"));
      return v >= 300 && v <= 700 ? v : LEFT_W;
    } catch {
      return LEFT_W;
    }
  });
  const saveLeftW = (w: number) => {
    setLeftW(w);
    try {
      localStorage.setItem("gsv:recLeftW", String(w));
    } catch {}
  };
  const dragSplit = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window; // 녹화하기 창이 따로 떠 있어도
    const row = (e.currentTarget as HTMLElement).parentElement;
    e.preventDefault();
    const sx = e.clientX, base = leftW;
    // 오른쪽 미리보기는 적어도 360 남긴다
    const max = Math.min(700, (row?.getBoundingClientRect().width || 1000) - 40 - 20 - 360);
    let last = base;
    const mv = (ev: PointerEvent) => {
      last = Math.round(Math.min(Math.max(300, max), Math.max(300, base + ev.clientX - sx)));
      setLeftW(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      saveLeftW(last);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  // 반반 화면 칸 — 끌어서 보일 곳 옮기기 (녹화 중에도)
  const dragPan = (e: React.PointerEvent) => {
    const sp = splitRects(camBoxRef.current);
    if (!stage.current || !sp) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    e.preventDefault();
    e.stopPropagation();
    const k = 1920 / stage.current.getBoundingClientRect().width;
    const vv = liveVid.current;
    const vw = vv?.videoWidth || 1920, vh = vv?.videoHeight || 1080;
    const s = { x: e.clientX, y: e.clientY, ...camBoxRef.current };
    const mv = (ev: PointerEvent) => {
      const [, , dw, dh] = panRect(sp.scr, vw, vh, camBoxRef.current);
      const ox = dw - sp.scr[2], oy = dh - sp.scr[3]; // 칸 밖으로 넘치는 만큼만 옮길 수 있다
      const dx = (ev.clientX - s.x) * k, dy = (ev.clientY - s.y) * k;
      setCamBox({ ...camBoxRef.current, sx: ox > 1 ? s.sx - dx / ox : 0.5, sy: oy > 1 ? s.sy - dy / oy : 0.5 });
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  // 반반 나누는 선 끌기 — 미리보기 안 자리 → 0.2~0.8
  const dragSplitLine = (e: React.PointerEvent) => {
    if (!stage.current) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    e.preventDefault();
    e.stopPropagation();
    const r = stage.current.getBoundingClientRect();
    const mv = (ev: PointerEvent) => {
      const b0 = camBoxRef.current;
      const f = b0.layout !== "tb" ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height;
      setCamBox({ ...b0, sp: spFromPos(b0, f) });
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  /* 뉴스 창 — 끌어 옮기기 / 점 끌어 크기(비율 그대로) / Alt(또는 [자르기])+점 끌어 자르기 (OBS처럼 — 사장님 2026-12-18) */
  const [newsSel, setNewsSel] = useState<"scr" | "cam" | null>(null);
  /* 방송 그래픽 — 누르면 고르기(작은 막대) · 끌면 옮기기 · 두 번 누르면 글 고치기 */
  const [gSel, setGSel] = useState<GKey | null>(null);
  const [gCol, setGCol] = useState(false); // 고른 그래픽의 [색] 칸 펼침
  useEffect(() => setGCol(false), [gSel]);
  // 글 고치기 — 미리보기 아래 큰 칸 (쓰는 대로 바로 보이고, Esc 면 쓰기 전 글로). line: 헤드라인이면 처음 누른 줄
  const [gEdit, setGEdit] = useState<{ key: GKey; line: 1 | 2; orig: NewsGfx } | null>(null);
  const [logoVer, setLogoVer] = useState(0);
  const [capTick, setCapTick] = useState(0);
  const [cueOpen, setCueOpen] = useState(false);
  const gfxCv = useRef<HTMLCanvasElement>(null);
  const setGfx = (patch: Partial<NewsGfx>) => {
    const b0 = camBoxRef.current;
    setCamBox({ ...b0, gfx: { ...(b0.gfx || {}), ...patch } });
  };
  /** 헤드라인 고치기 — 처음엔 대본 #·## 줄이 보이니, 그 글을 칸에 채워 두고 고친다 */
  const editHead = (line: 1 | 2) => {
    const g0 = camBoxRef.current.gfx;
    const [d1, d2] = scriptHeads(pr.text);
    setGfx({ h1: g0?.h1 ?? d1, h2: g0?.h2 ?? d2 });
    setGEdit({ key: "head", line, orig: { ...(g0 || {}) } });
  };
  const pickLogo = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try {
        await setNewsLogoFile(f);
        const g0 = camBoxRef.current.gfx;
        if (g0?.off?.logo) setGfx({ off: { ...g0.off, logo: false } });
        setLogoVer((v) => v + 1);
      } catch (er) {
        alert((er as Error).message);
      }
    };
    inp.click();
  };
  const dragGfx = (e: React.PointerEvent, key: GKey) => {
    if (!stage.current || e.button !== 0) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    e.stopPropagation();
    setGSel(key);
    setNewsSel(null);
    const k = 1920 / stage.current.getBoundingClientRect().width;
    const g0 = camBoxRef.current.gfx;
    const p0 = gPos(g0, key);
    const x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) * k, dy = (ev.clientY - y0) * k;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      moved = true;
      const g1 = camBoxRef.current.gfx;
      setCamBox({ ...camBoxRef.current, gfx: { ...(g1 || {}), pos: { ...(g1?.pos || {}), [key]: { ...p0, x: Math.round(p0.x + dx), y: Math.round(p0.y + dy) } } } });
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  const [cropOn, setCropOn] = useState(false);
  const cropOnRef = useRef(false);
  cropOnRef.current = cropOn;
  // 격자 (미리보기에만, 녹화엔 안 찍힘) — 켜면 창이 격자 선에도 붙는다
  const [gridOn, setGridOnState] = useState(() => {
    try {
      return localStorage.getItem("gsv:recGrid") === "1";
    } catch {
      return false;
    }
  });
  const gridOnRef = useRef(gridOn);
  gridOnRef.current = gridOn;
  const setGridOn = (v: boolean) => {
    setGridOnState(v);
    try {
      localStorage.setItem("gsv:recGrid", v ? "1" : "0");
    } catch {}
  };
  const newsAsp = (key: "scr" | "cam") => vidAsp(key === "scr" ? liveVid.current : camVid.current);
  const dragNews = (e: React.PointerEvent, key: "scr" | "cam", hx: -1 | 0 | 1, hy: -1 | 0 | 1) => {
    if (!stage.current) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    e.preventDefault();
    e.stopPropagation();
    setNewsSel(key);
    setGSel(null);
    const k = 1920 / stage.current.getBoundingClientRect().width;
    const a = newsAsp(key);
    const its0 = newsItems(camBoxRef.current, newsAsp("scr"), newsAsp("cam"));
    const it0 = its0[key];
    const w0 = newsWin(it0, a).win;
    const ow = newsWin(its0[key === "scr" ? "cam" : "scr"], newsAsp(key === "scr" ? "cam" : "scr")).win; // 다른 창
    // 붙는 자리 — 화면 가장자리·가운데, 다른 창 네 변, 격자 켜면 격자 선
    const gx = [0, 960, 1920, ow[0], ow[0] + ow[2]], gy = [0, 540, 1080, ow[1], ow[1] + ow[3]];
    gx.push(...GRID.x()); // 배치 선에는 늘 붙는다
    gy.push(...GRID.y());
    const SN = 12 * Math.max(1, k / 2);
    const near = (v: number, ts: number[]) => {
      let best: number | null = null;
      for (const t of ts) if (Math.abs(v - t) < SN && (best === null || Math.abs(v - t) < Math.abs(v - best))) best = t;
      return best;
    };
    const crop = Boolean(hx || hy) && (e.altKey || cropOnRef.current);
    const pan = !hx && !hy && (e.ctrlKey || e.metaKey); // Ctrl+끌기 — 창 틀은 그대로, 안의 화면만
    const x0 = e.clientX, y0 = e.clientY;
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) * k, dy = (ev.clientY - y0) * k;
      const free = ev.shiftKey; // Shift 누르면 붙지 않게
      let it: NewsItem;
      if (pan) {
        it = fitInWin({ ...it0, x: it0.x + dx, y: it0.y + dy }, a, w0);
      } else if (!hx && !hy) {
        // 옮기기 — 창 왼쪽·오른쪽(위·아래) 변 중 가까운 쪽이 붙는다
        const off = (p: number, size: number, ts: number[]) => {
          if (free) return 0;
          const s1 = near(p, ts), s2 = near(p + size, ts);
          const d1 = s1 === null ? Infinity : s1 - p, d2 = s2 === null ? Infinity : s2 - (p + size);
          const d = Math.abs(d1) <= Math.abs(d2) ? d1 : d2;
          return isFinite(d) ? d : 0;
        };
        it = { ...it0, x: it0.x + dx + off(w0[0] + dx, w0[2], gx), y: it0.y + dy + off(w0[1] + dy, w0[3], gy) };
      } else if (crop) {
        // 자르기 — 움직이는 변이 붙는 자리에 닿으면 붙는다
        const W = it0.h * a, H = it0.h;
        let [l, t, r, bm] = it0.c;
        const cl = (v: number, max: number) => Math.min(max, Math.max(0, v));
        const sn = (p: number, ts: number[]) => (free ? p : near(p, ts) ?? p);
        if (hx < 0) l = cl((sn(w0[0] + dx, gx) - it0.x) / W, 0.95 - r);
        if (hx > 0) r = cl((it0.x + W - sn(w0[0] + w0[2] + dx, gx)) / W, 0.95 - l);
        if (hy < 0) t = cl((sn(w0[1] + dy, gy) - it0.y) / H, 0.95 - bm);
        if (hy > 0) bm = cl((it0.y + H - sn(w0[1] + w0[3] + dy, gy)) / H, 0.95 - t);
        it = { ...it0, c: [l, t, r, bm] };
      } else {
        // 크기 — 반대쪽 모서리(변)를 붙잡은 채 비율 그대로, 움직이는 변이 붙는 자리에 닿으면 붙는다
        const fx = (w0[2] + hx * dx) / w0[2], fy = (w0[3] + hy * dy) / w0[3];
        let f = hx && hy ? (fx + fy) / 2 : hx ? fx : fy;
        const px = hx > 0 ? w0[0] : hx < 0 ? w0[0] + w0[2] : w0[0] + w0[2] / 2;
        const py = hy > 0 ? w0[1] : hy < 0 ? w0[1] + w0[3] : w0[1] + w0[3] / 2;
        if (!free) {
          const ex = hx ? near(px + hx * w0[2] * f, gx) : null;
          const ey = hy ? near(py + hy * w0[3] * f, gy) : null;
          if (ex !== null) f = Math.abs(ex - px) / w0[2];
          else if (ey !== null) f = Math.abs(ey - py) / w0[3];
        }
        f = Math.min(5000 / w0[2], Math.max(100 / w0[2], f));
        it = { ...it0, h: it0.h * f, x: px - (px - it0.x) * f, y: py - (py - it0.y) * f };
      }
      setCamBox({ ...camBoxRef.current, nw: { ...its0, [key]: it } });
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  // 마우스 휠 = 고른 창 안의 화면 줌 (마우스 자리를 가운데로). 다른 곳에선 평소처럼 스크롤
  const newsSelRef = useRef(newsSel);
  newsSelRef.current = newsSel;
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const key = newsSelRef.current;
      const b0 = camBoxRef.current;
      if (modeRef.current !== "both") return;
      // 기본·좌우 반반 — 휠로 카메라·화면 확대/축소 (마우스 자리를 기준으로, 2026-12-18 사장님)
      if (b0.layout !== "news") {
        const r = el.getBoundingClientRect();
        const k = 1920 / r.width;
        const px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
        const sp = splitRects(b0);
        const camR: Rect = sp ? sp.cam : [b0.cx - b0.r, b0.cy - b0.r, b0.r * 2, b0.r * 2];
        const scrR: Rect = sp ? sp.scr : [0, 0, 1920, 1080];
        const inR = (q: Rect) => px >= q[0] && px <= q[0] + q[2] && py >= q[1] && py <= q[1] + q[3];
        const onCam = inR(camR), onScr = !onCam && inR(scrR);
        if (!onCam && !onScr) return;
        e.preventDefault();
        const f0 = Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.0015);
        // 마우스 자리가 그대로 있게 — 새 기준 자리(0~1)
        const about = (q: Rect, z0: number, z1: number, ox: number, oy: number) => {
          if (z1 <= 1.001) return { x: 0.5, y: 0.5 };
          const one = (s: number, X: number, W: number, o: number) => {
            const O0 = X + o * W, u = O0 + (s - O0) / z0;
            return Math.min(1, Math.max(0, ((s - u * z1) / (1 - z1) - X) / W));
          };
          return { x: one(px, q[0], q[2], ox), y: one(py, q[1], q[3], oy) };
        };
        if (onCam) {
          const z0 = b0.cz ?? 1, z1 = Math.min(3, Math.max(1, z0 * f0));
          const o = about(camR, z0, z1, b0.kx ?? 0.5, b0.ky ?? 0.5);
          setCamBox({ ...b0, cz: z1, kx: o.x, ky: o.y });
        } else {
          const z0 = b0.sz, z1 = Math.min(3, Math.max(1, z0 * f0));
          if (sp) setCamBox({ ...b0, sz: z1, ...(z1 <= 1.001 ? { sx: 0.5, sy: 0.5 } : {}) }); // 반반 화면은 끌어서 옮긴다
          else { const o = about(scrR, z0, z1, b0.sx, b0.sy); setCamBox({ ...b0, sz: z1, sx: o.x, sy: o.y }); }
        }
        return;
      }
      if (!key) return;
      const r = el.getBoundingClientRect();
      const k = 1920 / r.width;
      const px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
      const a = newsAsp(key);
      const its = newsItems(b0, newsAsp("scr"), newsAsp("cam"));
      const it = its[key];
      const win = newsWin(it, a).win;
      if (px < win[0] || px > win[0] + win[2] || py < win[1] || py > win[1] + win[3]) return;
      e.preventDefault();
      const hMin = Math.max(win[3], win[2] / a);
      const f0 = Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.0015);
      const h = Math.min(hMin * 8, Math.max(hMin, it.h * f0)), f = h / it.h;
      const n = fitInWin({ ...it, h, x: px - (px - it.x) * f, y: py - (py - it.y) * f }, a, win);
      setCamBox({ ...b0, nw: { ...its, [key]: n } });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  /** 고른 창 안의 화면을 처음처럼 — 가운데, 꽉 채움 */
  const fillNews = (key: "scr" | "cam") => {
    const b0 = camBoxRef.current;
    const its = newsItems(b0, newsAsp("scr"), newsAsp("cam"));
    const win = newsWin(its[key], newsAsp(key)).win;
    setCamBox({ ...b0, nw: { ...its, [key]: { ...coverItem(win, newsAsp(key)), a: newsAsp(key) } } });
  };
  /** 뉴스 두 창 자리 바꾸기 — 자르기는 그대로, 서로의 보이는 창 자리·높이로 */
  const swapNews = () => {
    const b0 = camBoxRef.current;
    const as = newsAsp("scr"), ac = newsAsp("cam");
    const its = newsItems(b0, as, ac);
    const ws = newsWin(its.scr, as).win, wc = newsWin(its.cam, ac).win;
    // 창 틀을 그대로 맞바꾸고, 안은 새 틀에 꽉 채운다 (높이만 맞추면 넓이가 원본 비율대로 남아 흐트러졌다 — 2026-12-18)
    const place = (a: number, to: Rect): NewsItem => ({ ...coverItem(to, a), a });
    setCamBox({ ...b0, nw: { scr: place(as, wc), cam: place(ac, ws) } });
  };
  const dragCam = (e: React.PointerEvent, kind: "move" | "size") => {
    if (!stage.current) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window; // 녹화하기 창이 따로 떠 있어도
    e.preventDefault();
    e.stopPropagation();
    const k = 1920 / stage.current.getBoundingClientRect().width;
    const s = { x: e.clientX, y: e.clientY, ...camBoxRef.current };
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - s.x) * k, dy = (ev.clientY - s.y) * k;
      if (kind === "move") setCamBox({ ...camBoxRef.current, cx: s.cx + dx, cy: s.cy + dy });
      else setCamBox({ ...camBoxRef.current, r: s.r + (dx + dy) / 2 });
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  useEffect(() => {
    if (micGain.current) micGain.current.gain.value = micMuted ? 0 : micVol;
    if (pcGain.current) pcGain.current.gain.value = pcMuted ? 0 : pcVol;
  }, [micMuted, micVol, pcMuted, pcVol]);
  const [phase, setPhase] = useState<"setup" | "count" | "rec" | "saving">("setup");
  // 미리보기 그래픽 겹침 — 녹화와 같은 함수로 (빈 글 자리엔 "두 번 눌러 쓰기")
  const vert916 = SHOW_916 && camBox.ar === "9:16";
  const vertCv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!vert916 || phase !== "setup") return;
    let id = 0;
    const tick = () => {
      const c = vertCv.current;
      if (c) draw916(c.getContext("2d")!, mode, mode === "camera" ? null : liveVid.current, mode === "camera" ? liveVid.current : camVid.current, camBoxRef.current, prTextRef.current, prOpenRef.current ? capNow() : undefined);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vert916, phase, mode]);
  const newsG = mode === "both" && camBox.layout === "news" && !vert916;
  const gfxShow = phase === "setup" && !vert916; // 화면만·카메라만·기본·좌우 반반도 로고·윗 자막·아래 자막 (세로는 세로 미리보기에)
  const gxNow = newsG ? camBox.gfx : lite(camBox.gfx, pr.text); // 미리보기에서 누르고 끌 그래픽
  useEffect(() => {
    const c = gfxCv.current;
    if (!c || !gfxShow) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, 1920, 1080);
    if (!newsG) { drawNewsGfx(g, lite(camBox.gfx, pr.text), pr.text, true, prOpen ? capNow() : undefined, prOpen && hasHeadCues(pr.text) ? headAt(pr.text, posNow().line) : undefined); return; } // 뉴스 배치가 아니면 로고·윗 자막·아래 자막
    drawNewsGfx(g, camBox.gfx, pr.text, true, camBox.gfx?.subMode === "script" && prOpen ? capNow() : undefined, prOpen && hasHeadCues(pr.text) ? headAt(pr.text, posNow().line) : undefined); // 녹화 전엔 첫 문장, 미리 읽어 보기 중엔 흐르게
    if (hasNewsLogo() && !gfxItems(camBox.gfx, pr.text, false).some((i) => i.key === "logo") && gOn(camBox.gfx, "logo")) {
      const t = setTimeout(() => setLogoVer((v) => v + 1), 300); // 로고 그림 불러오는 중
      return () => clearTimeout(t);
    }
  }, [camBox, pr.text, logoVer, gfxShow, capTick, prOpen, newsG]);
  // 미리 읽어 보기 중 — 자막이 흐르는 것을 미리보기에서도 (0.2초마다 다시 그림)
  useEffect(() => {
    if (!gfxShow || !prOpen || (newsG && camBox.gfx?.subMode !== "script")) return;
    const t = setInterval(() => setCapTick((v) => v + 1), 200);
    return () => clearInterval(t);
  }, [gfxShow, prOpen, camBox.gfx?.subMode, newsG]);
  const [count, setCount] = useState(3);
  const [sec, setSec] = useState(0);
  const [err, setErr] = useState("");
  const preview = useRef<HTMLVideoElement | null>(null);
  const bindPreview = (el: HTMLVideoElement | null) => {
    preview.current = el;
    const st = outAll.current;
    if (el && st && el.srcObject !== st) {
      el.srcObject = st;
      el.muted = true;
      el.play().catch(() => {});
    }
  };
  const streams = useRef<MediaStream[]>([]);
  const rec = useRef<MediaRecorder | null>(null);
  const writes = useRef<Promise<void>>(Promise.resolve()); // 녹화 조각 쓰기 줄 (차례대로)
  const token = useRef("");
  const raf = useRef(0);
  // 녹화 전 실시간 보기 — 모니터에 마우스를 올리면 그 모니터, 아니면 고른 모니터 (카메라 모드는 카메라)
  const [hover, setHover] = useState("");
  const [live, setLive] = useState(false);
  const liveSt = useRef<MediaStream | null>(null);
  const liveVid = useRef<HTMLVideoElement>(null);
  const stopLive = () => {
    // 같이 쓰는 카메라는 끄지 않는다 (releaseCam 이 끈다)
    if (liveSt.current && liveSt.current !== liveFromCam.current) liveSt.current.getTracks().forEach((t) => t.stop());
    liveSt.current = null;
    liveFromCam.current = null;
  };
  // 카메라는 한 번만 연다 (윈도우는 카메라를 한 번 여는 데 0.5~2초) — 검사·미리보기·화면+카메라 원·녹화가 같은 카메라를 같이 쓴다.
  //  예전엔 검사·미리보기가 따로 열고, 카메라를 고르면 또 열어 2~5초씩 늦게 잡혔다 (2026-10-17)
  const camPool = useRef<{ id: string; p: Promise<MediaStream> } | null>(null);
  const releaseCam = () => {
    const c = camPool.current;
    camPool.current = null;
    c?.p.then((st) => st.getTracks().forEach((t) => t.stop())).catch(() => {});
  };
  const camAlive = (st: MediaStream) => st.getVideoTracks().some((t) => t.readyState === "live");
  const openCam = async (id: string): Promise<MediaStream> => {
    const c = camPool.current;
    if (c && c.id === id) {
      const st = await c.p.catch(() => null);
      if (st && camAlive(st)) return st;
      if (camPool.current === c) camPool.current = null;
    } else releaseCam();
    // 카메라 보정(필터·피부·배경)을 거친 영상 — 미리보기·화면+카메라 원·녹화가 모두 이것을 쓴다 (보이는 그대로 녹화)
    const p = isCamPhoto(id)
      ? camPhotoStream(id) // 카메라 대신 사진 (보정 없이 그대로)
      : navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, width: 1280, height: 720 } : { width: 1280, height: 720 }, audio: false }).then(fxStream);
    const mine = { id, p };
    camPool.current = mine;
    p.catch(() => {
      if (camPool.current === mine) camPool.current = null;
    });
    return p;
  };
  const liveFromCam = useRef<MediaStream | null>(null);
  const [camPicked, setCamPicked] = useState(false); // 쓸 카메라를 정한 뒤에 연다 (정하기 전에 열면 고른 뒤 또 열어야 한다)
  const liveTarget = mode === "camera" ? (camPicked ? `cam:${cam}` : "") : hover || source;
  useEffect(() => {
    if (phase !== "setup" || !liveTarget) return;
    let dead = false;
    const t = setTimeout(async () => {
      try {
        let st: MediaStream;
        if (mode === "camera") {
          st = await openCam(cam);
          if (dead) return;
          stopLive();
          liveFromCam.current = st;
          liveSt.current = st;
          if (liveVid.current) {
            liveVid.current.srcObject = st;
            liveVid.current.play().catch(() => {});
          }
          setCamErr("");
          setLive(true);
          return;
        } else {
          st = await screenStream(liveTarget, 15, false);
        }
        if (dead) return st.getTracks().forEach((x) => x.stop());
        if (liveVid.current) holdFrame(liveVid.current); // 새 화면이 들어올 때까지 앞 화면을 붙잡아 둔다 (바꿀 때 검게 깜빡이지 않게, 2026-12-18)
        stopLive();
        liveSt.current = st;
        if (liveVid.current) {
          liveVid.current.srcObject = st;
          liveVid.current.play().catch(() => {});
        }
        setLive(true);
      } catch (e) {
        if (!dead && mode === "camera") setCamErr(errOf(e));
        setLive(false);
      }
    }, hover ? 180 : 0); // 마우스를 지나가기만 할 때 여러 번 켜지지 않게
    return () => {
      dead = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveTarget, phase, mode]);
  useEffect(() => () => stopLive(), []);
  // 화면 + 카메라 — 녹화 전에도 모니터 위에 카메라 원을 겹쳐 보여 준다 (녹화 결과와 같은 자리·크기)
  const [camLive, setCamLive] = useState(false);
  const camSt = useRef<MediaStream | null>(null);
  const camVid = useRef<HTMLVideoElement>(null);
  const stopCamLive = () => {
    camSt.current = null; // 같이 쓰는 카메라라 끄지 않는다
    setCamLive(false);
  };
  useEffect(() => {
    if (phase !== "setup" || mode !== "both") return stopCamLive();
    if (!camPicked) return;
    let dead = false;
    openCam(cam).then((st) => {
      if (dead) return;
      setCamErr("");
      camSt.current = st;
      if (camVid.current) {
        camVid.current.srcObject = st;
        camVid.current.play().catch(() => {});
      }
      setCamLive(true);
    }).catch((e) => {
      if (!dead) setCamErr(errOf(e));
      setCamLive(false);
    });
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mode, cam, camPicked]);
  useEffect(() => () => stopCamLive(), []);
  // 화면만 녹화할 땐 카메라를 꺼 둔다 (카메라 불이 켜져 있지 않게) · 창을 닫으면 끈다
  useEffect(() => {
    if (mode === "screen") releaseCam();
  }, [mode]);
  useEffect(() => () => releaseCam(), []);

  // 카메라·마이크 찾기 — 카메라는 따로 열어 봐서, 못 열면 이유를 알려 준다 (노트북에서 안 잡히던 문제, 2026-10-16)
  //  denied: 윈도우 카메라 권한 꺼짐 · busy: 다른 프로그램이 쓰는 중이거나 카메라 끄기 키·가림막 · none: 카메라 없음
  const [camErr, setCamErr] = useState("");
  const [setOpened, setSetOpened] = useState<"" | "camera" | "microphone">(""); // [설정]으로 윈도우 설정을 열었다는 안내 (이 창으로 돌아오면 사라짐)
  useEffect(() => {
    if (!setOpened) return;
    // 윈도우 설정 창이 앞으로 나간 뒤 이 창으로 돌아오면 안내를 접는다 (돌아올 때 장치는 저절로 다시 찾는다)
    let away = false;
    const blur = () => (away = true);
    const back = () => away && setTimeout(() => setSetOpened(""), 4000);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", back);
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", back);
    };
  }, [setOpened]);
  const [micErr, setMicErr] = useState("");
  const errOf = (e: unknown) => {
    const n = (e as DOMException)?.name || "";
    return /NotAllowed|Security|PermissionDenied/.test(n) ? "denied" : /NotReadable|TrackStart|Abort/.test(n) ? "busy" : /NotFound|DevicesNotFound|Overconstrained/.test(n) ? "none" : `other:${n}`;
  };
  const probing = useRef(false);
  const micOk = useRef(false);
  // 얼굴 인식용 적외선(IR) 카메라(검은 화면)와 가상 카메라(OBS·줌 등 — 진짜 얼굴이 아니라 그 프로그램 화면)는 뒤로
  const camScore = (v: MediaDeviceInfo) => (/\bIR\b|infrared|적외선/i.test(v.label) ? 2 : /virtual|가상|\bOBS\b|snap camera|xsplit|manycam|vcam|e2esoft|nvidia broadcast/i.test(v.label) ? 1 : 0);
  const pickCam = (vids: MediaDeviceInfo[]) => [...vids].sort((a, b2) => camScore(a) - camScore(b2))[0]?.deviceId || "";
  const probeDevices = async () => {
    if (probing.current || phase !== "setup") return; // 녹화 중에는 장치를 건드리지 않는다
    probing.current = true;
    try {
      let d = await navigator.mediaDevices.enumerateDevices().catch(() => [] as MediaDeviceInfo[]);
      const named = d.some((x) => x.kind === "videoinput" && x.label);
      const needCam = mode !== "screen";
      let err = "";
      let curCam = cam;
      // 카메라 이름을 이미 알면(권한을 준 PC) 먼저 정하고 연다 → 한 번만 열린다
      if (named && !curCam) {
        curCam = pickCam(d.filter((x) => x.kind === "videoinput"));
        if (curCam) setCam(curCam);
      }
      if (needCam || !named) {
        try {
          const st = await openCam(curCam);
          if (!curCam) {
            // 처음 쓰는 PC — 기본 카메라로 열어 권한을 받고 나서 고른다. 고른 게 지금 연 것과 같으면 다시 열지 않는다
            d = await navigator.mediaDevices.enumerateDevices().catch(() => d);
            const want = pickCam(d.filter((x) => x.kind === "videoinput"));
            const now = st.getVideoTracks()[0]?.getSettings().deviceId || "";
            if (want && want === now && camPool.current) camPool.current.id = want;
            if (want) {
              curCam = want;
              setCam(want);
            }
          }
          if (!needCam) releaseCam(); // 이름만 알려고 연 것 — 화면 녹화 중엔 카메라 불을 끈다
        } catch (e) {
          err = errOf(e);
        }
      }
      let merr = "";
      if (!micOk.current) {
        try {
          const st = await navigator.mediaDevices.getUserMedia({ audio: true });
          st.getTracks().forEach((t) => t.stop());
          micOk.current = true;
        } catch (e) {
          merr = errOf(e);
        }
        d = await navigator.mediaDevices.enumerateDevices().catch(() => d);
      }
      const vids = d.filter((x) => x.kind === "videoinput");
      const auds = d.filter((x) => x.kind === "audioinput");
      setCams(vids);
      setMics(auds);
      if (!vids.length && !err) err = "none";
      if (!auds.length && !merr) merr = "none";
      // 고른 카메라를 뺐으면 다른 카메라로
      if (curCam && !isCamPhoto(curCam) && vids.length && !vids.some((v) => v.deviceId === curCam)) setCam(pickCam(vids));
      if (needCam || err === "none" || err === "denied") setCamErr(err);
      setMicErr(merr);
      if (merr) micOk.current = false;
      setCamPicked(true);
    } finally {
      probing.current = false;
    }
  };
  const probeRef = useRef(probeDevices);
  probeRef.current = probeDevices;
  useEffect(() => {
    const again = () => void probeRef.current();
    navigator.mediaDevices.addEventListener?.("devicechange", again);
    window.addEventListener("focus", again);
    return () => {
      navigator.mediaDevices.removeEventListener?.("devicechange", again);
      window.removeEventListener("focus", again);
    };
  }, []);
  useEffect(() => {
    if (!camErr && !micErr) return;
    const t = setInterval(() => void probeRef.current(), 3000);
    return () => clearInterval(t);
  }, [camErr, micErr]);
  useEffect(() => {
    if (mode !== "screen") void probeRef.current();
  }, [mode]);
  useEffect(() => {
    b.record.sources().then((s) => {
      setSources(s);
      if (s[0]) setSource(s[0].id);
    }).catch(() => {});
    probeDevices();
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopAll = () => {
    clearInterval(raf.current);
    audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    micGain.current = null;
    pcGain.current = null;
    streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streams.current = [];
    comp.current = null;
    micAn.current = pcAn.current = null;
    outVideo.current = null;
  };

  // 녹화 중 화면 바꾸기 — 녹화는 늘 1920×1080 화판(캔버스)에 그려서 한다. 화면 / 카메라 / 화면+카메라를 녹화를 멈추지 않고 바꾼다.
  //  필요한 것만 그때 연다: 카메라는 카메라가 들어가는 모양으로 바꿀 때 켜고, 화면만으로 돌아가면 끈다 (카메라 불). 모니터도 바꿀 수 있다
  const modeRef = useRef(mode);
  // 고른 카메라가 가상 카메라인지 (녹화 캔버스도 본다)
  const virtualCam = mode !== "screen" && !isCamPhoto(cam) && (cams.length === 0 || isVirtualCam(cams.find((x) => x.deviceId === cam)?.label));
  const virtualCamRef = useRef(virtualCam);
  virtualCamRef.current = virtualCam;
  useEffect(() => {
    if (phase !== "setup" || !virtualCam) {
      setCamStill(false);
      return;
    }
    const det = stillDetector();
    const id = setInterval(() => setCamStill(det(mode === "camera" ? liveVid.current : camVid.current)), 400);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, virtualCam, mode, cam]);
  modeRef.current = mode;
  const comp = useRef<{ sv: HTMLVideoElement; cv: HTMLVideoElement; screen: MediaStream | null; screenSrc: string; camera: MediaStream | null; busy: Promise<void> } | null>(null);
  const attachScreen = async (src: string) => {
    const c = comp.current;
    if (!c) return;
    const st = await screenStream(src, 30, true);
    if (comp.current !== c) return st.getTracks().forEach((t) => t.stop());
    const old = c.screen;
    c.screen = st;
    c.screenSrc = src;
    streams.current.push(st);
    c.sv.srcObject = st;
    await c.sv.play().catch(() => {});
    old?.getTracks().forEach((t) => t.stop());
  };
  const attachCam = async () => {
    const c = comp.current;
    if (!c || c.camera) return;
    const st = await openCam(cam);
    camPool.current = null; // 이제 녹화가 맡는다 — 녹화가 끝나거나 화면만으로 바꾸면 끈다
    if (comp.current !== c) return st.getTracks().forEach((t) => t.stop());
    c.camera = st;
    streams.current.push(st);
    c.cv.srcObject = st;
    await c.cv.play().catch(() => {});
  };
  const detachCam = () => {
    const c = comp.current;
    if (!c?.camera) return;
    c.camera.getTracks().forEach((t) => t.stop());
    c.camera = null;
    c.cv.srcObject = null;
  };
  // 녹화 중에 모양·모니터를 바꾸면 — 필요한 것을 차례대로 연다 (한꺼번에 열지 않게 줄 세움)
  useEffect(() => {
    const c = comp.current;
    if (!c || (phase !== "rec" && phase !== "count")) return;
    c.busy = c.busy.then(async () => {
      try {
        if (mode !== "camera" && (!c.screen || c.screenSrc !== source)) await attachScreen(source);
        if (mode !== "screen") await attachCam();
        else detachCam();
      } catch (e) {
        setErr(`${mode === "screen" ? "화면" : "카메라"}을 열지 못했어요: ${errText(e)}`);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, source, phase]);

  const buildStream = async (): Promise<MediaStream> => {
    stopAll();
    stopLive();
    stopCamLive();
    setLive(false);
    // PC 소리는 따로 받는다 (윈도우 루프백) — 녹화 중에 모니터·모양을 바꿔도 소리는 끊기지 않게
    let pcAudio: MediaStreamTrack[] = [];
    if (!pcMuted) {
      try {
        await b.record.choose(monOf(source) || sources[0]?.id || "");
        const d = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        d.getVideoTracks().forEach((t) => t.stop());
        streams.current.push(d);
        pcAudio = d.getAudioTracks();
      } catch {
        pcAudio = [];
      }
    }
    const sv = document.createElement("video");
    const cv = document.createElement("video");
    sv.muted = cv.muted = true;
    sv.playsInline = cv.playsInline = true;
    const c = { sv, cv, screen: null, screenSrc: "", camera: null, busy: Promise.resolve() };
    comp.current = c;
    if (mode !== "camera") await attachScreen(source);
    else await b.record.choose(monOf(source)); // 작은 막대·프롬프터는 고른 모니터에
    if (mode !== "screen") await attachCam();
    // 마이크 + PC 소리를 각각 크기 조절해서 섞는다
    let audio: MediaStream | null = null;
    let micStream: MediaStream | null = null;
    if (micOn) {
      const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: micAuto };
      micStream = await navigator.mediaDevices.getUserMedia({ audio: mic ? { ...base, deviceId: { exact: mic } } : base, video: false });
      streams.current.push(micStream);
    }
    if (micStream || pcAudio.length) {
      const ctx = new AudioContext();
      audioCtx.current = ctx;
      const dest = ctx.createMediaStreamDestination();
      if (micStream) {
        const g = ctx.createGain();
        g.gain.value = micMuted ? 0 : micVol;
        ctx.createMediaStreamSource(micStream).connect(g).connect(dest);
        micGain.current = g;
        micAn.current = ctx.createAnalyser();
        micAn.current.fftSize = 1024;
        g.connect(micAn.current);
      }
      if (pcAudio.length) {
        const g = ctx.createGain();
        g.gain.value = pcMuted ? 0 : pcVol;
        ctx.createMediaStreamSource(new MediaStream(pcAudio)).connect(g).connect(dest);
        pcGain.current = g;
        pcAn.current = ctx.createAnalyser();
        pcAn.current.fftSize = 1024;
        g.connect(pcAn.current);
      }
      audio = dest.stream;
    }
    const canvas = document.createElement("canvas");
    const vert = SHOW_916 && camBoxRef.current.ar === "9:16"; // 쇼츠·릴스 세로 — 녹화 중에는 바꾸지 않는다
    canvas.width = vert ? V_W : 1920;
    canvas.height = vert ? V_H : 1080;
    const g = canvas.getContext("2d")!;
    // 카메라가 멈춘 그림만 보내면(가상 카메라) 그 자리에 공실뉴스 로고
    const noCam = noCamCanvas();
    const camDet = stillDetector();
    let camStillRec = false;
    let camChk = 0;
    const logoIn = (X: number, Y: number, W: number, H: number) => {
      // "카메라 없음" 그림을 칸에 꽉 채워 (가운데 기준)
      const k = Math.max(W / 1280, H / 720);
      g.drawImage(noCam, X + (W - 1280 * k) / 2, Y + (H - 720 * k) / 2, 1280 * k, 720 * k);
    };
    // z·ox·oy — 확대 (미리보기 CSS scale + transform-origin 과 같은 계산)
    const fit = (v: HTMLVideoElement, X: number, Y: number, W: number, H: number, cover: boolean, z = 1, ox = 0.5, oy = 0.5) => {
      if (v === cv && camStillRec) {
        g.save();
        g.beginPath();
        g.rect(X, Y, W, H);
        g.clip();
        logoIn(X, Y, W, H);
        g.restore();
        return;
      }
      const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080;
      const k = cover ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh);
      g.save();
      g.beginPath();
      g.rect(X, Y, W, H);
      g.clip();
      if (z > 1) {
        g.translate(X + W * ox, Y + H * oy);
        g.scale(z, z);
        g.translate(-(X + W * ox), -(Y + H * oy));
      }
      g.drawImage(v, X + (W - vw * k) / 2, Y + (H - vh * k) / 2, vw * k, vh * k);
      g.restore();
    };
    const drawLite = (cb: CamBox) => {
      const t = prTextRef.current;
      drawNewsGfx(g, lite(cb.gfx, t), t, false, capNow(), hasHeadCues(t) ? headAt(t, posNow().line) : undefined);
    };
    const draw = () => {
      const m = modeRef.current;
      if (virtualCamRef.current && performance.now() - camChk > 400) {
        camChk = performance.now();
        camStillRec = camDet(cv);
      }
      const sOk = Boolean(c.screen) && sv.readyState >= 2;
      const cOk = Boolean(c.camera) && cv.readyState >= 2;
      // 바꾸는 중이라 아직 안 열린 것은 — 바로 앞 화면을 그대로 둔다 (검은 화면으로 깜빡이지 않게)
      if (m === "camera" ? !cOk : m === "screen" ? !sOk : !sOk && !cOk) return;
      if (m === "both" && c.screen && !sOk) return; // 녹화할 화면을 바꾸는 중 — 카메라가 잠깐 꽉 차게 튀지 않게 (2026-12-18)
      if (vert) return draw916(g, m, m === "camera" ? null : sv, m === "screen" ? null : cv, camBoxRef.current, prTextRef.current, capNow());
      g.fillStyle = "#000";
      g.fillRect(0, 0, 1920, 1080);
      // 화면만·카메라만도 아래 자막 띠 (대본에 ## 자막이 있으면, 2026-12-18 사장님 "화면 하단에 자막")
      const subBand = () => drawLite(camBoxRef.current);
      if (m === "camera" || (m === "both" && !sOk)) { fit(cv, 0, 0, 1920, 1080, true); subBand(); return; }
      if (m === "screen" || !cOk) { fit(sv, 0, 0, 1920, 1080, false); subBand(); return; }
      // 화면 + 카메라 (배치·자리·크기는 camBoxRef, 녹화 중에 바꿔도 바로)
      const cb = camBoxRef.current;
      const sp = splitRects(cb);
      if (sp && cb.layout === "news") {
        // 뉴스 — 뒷배경(꽉 채움) 위에 둥근 창 둘 (화면·카메라 모두 창을 꽉 채우게), 선 두께만큼 테두리
        const bd = backdropOf(cb.bd, cb.bdColor);
        if (bd) {
          const bw = (bd as HTMLImageElement).naturalWidth || (bd as HTMLCanvasElement).width || 1920;
          const bh = (bd as HTMLImageElement).naturalHeight || (bd as HTMLCanvasElement).height || 1080;
          const k = Math.max(1920 / bw, 1080 / bh);
          g.drawImage(bd, (1920 - bw * k) / 2, (1080 - bh * k) / 2, bw * k, bh * k);
        } else {
          g.fillStyle = "#0c1730";
          g.fillRect(0, 0, 1920, 1080);
        }
        const win = (rc: Rect, paint: () => void) => {
          g.save();
          g.beginPath();
          g.roundRect(rc[0], rc[1], rc[2], rc[3], cb.nr ?? 0);
          g.clip();
          g.fillStyle = "#000";
          g.fillRect(rc[0], rc[1], rc[2], rc[3]);
          paint();
          g.restore();
          if (cb.line > 0) {
            g.lineWidth = cb.line;
            g.strokeStyle = cb.color;
            g.beginPath();
            g.roundRect(rc[0] + cb.line / 2, rc[1] + cb.line / 2, rc[2] - cb.line, rc[3] - cb.line, Math.max(0, (cb.nr ?? 0) - cb.line / 2));
            g.stroke();
          }
        };
        const its = newsItems(cb, vidAsp(sv), vidAsp(cv));
        const ws = newsWin(its.scr, vidAsp(sv)), wc = newsWin(its.cam, vidAsp(cv));
        if (cb.bd2) {
          // 아래 띠 — 따로 고른 뒷배경을 띠에 꽉 채워
          const by = newsBandTop(ws.win, wc.win), bhh = 1080 - by;
          const b2 = bhh > 0 ? backdropOf(cb.bd2, cb.bd2Color) : null;
          if (b2) {
            const iw = (b2 as HTMLImageElement).naturalWidth || (b2 as HTMLCanvasElement).width || 1920;
            const ih = (b2 as HTMLImageElement).naturalHeight || (b2 as HTMLCanvasElement).height || 1080;
            const kk = Math.max(1920 / iw, bhh / ih);
            g.save();
            g.beginPath();
            g.rect(0, by, 1920, bhh);
            g.clip();
            g.drawImage(b2, (1920 - iw * kk) / 2, by + (bhh - ih * kk) / 2, iw * kk, ih * kk);
            g.restore();
          }
        }
        win(ws.win, () => fit(sv, ...ws.full, false));
        win(wc.win, () => fit(cv, ...wc.full, true));
        drawNewsGfx(g, cb.gfx, prTextRef.current, false, cb.gfx?.subMode === "script" ? capNow() : undefined, hasHeadCues(prTextRef.current) ? headAt(prTextRef.current, posNow().line) : undefined); // 로고·헤드라인·이름표·자막
        return;
      }
      if (sp) {
        // 반반 — 화면·카메라 모두 칸을 꽉 채우게 (가운데 기준, 넘치는 곳은 잘라냄 — 검은 띠 없이, 사장님 2026-10-17), 사이에 선
        {
          const [X, Y, W, H] = sp.scr;
          const [dx, dy, dw, dh] = panRect(sp.scr, sv.videoWidth || 1920, sv.videoHeight || 1080, cb);
          g.save();
          g.beginPath();
          g.rect(X, Y, W, H);
          g.clip();
          g.drawImage(sv, dx, dy, dw, dh);
          g.restore();
        }
        fit(cv, ...sp.cam, true, cb.cz ?? 1, cb.kx ?? 0.5, cb.ky ?? 0.5);
        if (cb.line > 0) {
          g.fillStyle = cb.color;
          if (cb.layout === "lr") g.fillRect(splitPos(cb) - cb.line / 2, 0, cb.line, 1080);
          else g.fillRect(0, splitPos(cb) - cb.line / 2, 1920, cb.line);
        }
        drawLite(cb); // 로고·윗 자막·아래 자막
        return;
      }
      fit(sv, 0, 0, 1920, 1080, false, cb.sz, cb.sx, cb.sy);
      drawLite(cb); // 로고·윗 자막·아래 자막 — 카메라 원보다 먼저 (얼굴을 가리지 않게, 2026-12-18)
      const { r, cx, cy } = cb;
      g.save();
      camPath(g, cb, 0);
      g.clip();
      const cw = cv.videoWidth || 1280, ch = cv.videoHeight || 720;
      const kk = Math.max((r * 2) / cw, (r * 2) / ch);
      const z = cb.cz ?? 1;
      if (z > 1 && !camStillRec) {
        const ox = cx - r + r * 2 * (cb.kx ?? 0.5), oy = cy - r + r * 2 * (cb.ky ?? 0.5);
        g.translate(ox, oy);
        g.scale(z, z);
        g.translate(-ox, -oy);
      }
      if (camStillRec) logoIn(cx - r, cy - r, r * 2, r * 2);
      else g.drawImage(cv, cx - (cw * kk) / 2, cy - (ch * kk) / 2, cw * kk, ch * kk);
      g.restore();
      if (cb.line > 0) {
        g.lineWidth = cb.line;
        g.strokeStyle = cb.color;
        camPath(g, cb, cb.line / 2);
        g.stroke();
      }
    };
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1920, 1080);
    draw();
    // 화면 그리기 신호(requestAnimationFrame)는 창을 내리면 멈춘다 — 작게 하기 중에도 녹화되게 시계로 그린다
    raf.current = window.setInterval(draw, 1000 / 30);
    const video = canvas.captureStream(30);
    outVideo.current = video;
    const out = new MediaStream([...video.getVideoTracks(), ...(audio ? audio.getAudioTracks() : [])]);
    outAll.current = out;
    if (preview.current) {
      preview.current.srcObject = out;
      preview.current.muted = true;
      preview.current.play().catch(() => {});
    }
    return out;
  };

  const start = async () => {
    setErr("");
    try {
      const stream = await buildStream();
      // 프롬프터 — 3·2·1 이 끝나는 때에 맞춰 올라가기 시작한다
      capReset(Date.now() + 3000); // 자막 [대본 따라가기]도 3·2·1 끝에 맞춰
      if (prUse) openPrompter(Date.now() + 3000);
      // 녹화하기 창은 앱 틀 밖에 혼자 뜨고, 뒤의 앱 창은 내려간다 (3·2·1 전에 — 화면 녹화 첫 장면에 앱이 안 찍히게)
      const own = Boolean(b.record.console && b.record.onMinimized); // 앱 0.1.8부터
      if (own && openBig()) await b.record.minimize?.().catch(() => {});
      setPhase("count");
      for (let i = 3; i > 0; i--) {
        setCount(i);
        await new Promise((r) => setTimeout(r, 1000));
      }
      token.current = await b.record.start(mode === "camera" ? "카메라 녹화" : "화면 녹화", { dir: saveDir || undefined, fileName: fileName.trim() || undefined });
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : "video/webm";
      const r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
      // 조각은 받은 순서대로 하나씩 쓴다 — 따로따로 쓰면 느린 PC에서 순서가 뒤바뀌어(첫 조각=머리말) 파일이 깨졌다 (2026-10-16)
      writes.current = Promise.resolve();
      const tk = token.current;
      r.ondataavailable = (e) => {
        if (!e.data.size) return;
        const blob = e.data;
        writes.current = writes.current.then(async () => {
          await b.record.chunk(tk, await blob.arrayBuffer());
        }).catch(() => {});
      };
      r.start(1000);
      rec.current = r;
      setSec(0);
      setPhase("rec");
      await b.record.live?.(true, Date.now(), { console: own }).catch(() => {});
    } catch (e) {
      setErr(`녹화를 시작하지 못했어요: ${errText(e)}`);
      if (bigRef.current) {
        closeBig();
        void b.record.live?.(true, Date.now(), { console: true }).then(() => b.record.live?.(false)).catch(() => {}); // 앱 창 다시 올리기
      }
      closePrompter();
      setPhase("setup");
      stopAll();
    }
  };
  useEffect(() => {
    if (phase !== "rec") return;
    const t = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const stop = async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    b.record.live?.(false).catch(() => {}); // 작은 막대 닫고 큰 창 다시
    closeMini();
    closeBig();
    closePrompter();
    setPhase("saving");
    await new Promise<void>((res) => {
      r.onstop = () => res();
      r.stop();
    });
    // 마지막 조각까지 다 쓴 뒤에 파일을 닫는다 (느린 PC에서는 0.4초로 모자랐다)
    await new Promise((res) => setTimeout(res, 100));
    await writes.current;
    stopAll();
    try {
      const item = await b.record.stop(token.current);
      onRecorded(item, prUse ? pr.text.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n").trim() : ""); // 큐시트 줄(# ·## ·#01)은 빼고 읽은 글만 // 프롬프터 대본 → 편집 화면 자막 글
    } catch (e) {
      setErr(errText(e));
      setPhase("setup");
    }
  };

  // 작은 막대의 [녹화 끝내기]
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => b.record.onMiniStop?.(() => stopRef.current()), [b]);
  useEffect(() => () => void b.record.live?.(false).catch(() => {}), [b]);

  /* ── 녹화 중 창 — 녹화하기 창(앱 틀 밖에 혼자) ↔ [작게 하기] 작은 창(카톡 크기). 뒤의 앱 창은 내려가 있다 ── */
  type Win = { root: HTMLElement; close: () => void };
  const [mini, setMini] = useState<Win | null>(null);
  const [bigWin, setBigWin] = useState<Win | null>(null);
  const [bigMax, setBigMax] = useState(false);
  const miniRef = useRef(mini);
  miniRef.current = mini;
  const bigRef = useRef(bigWin);
  bigRef.current = bigWin;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const closeMini = () => {
    miniRef.current?.close();
    miniRef.current = null;
    setMini(null);
  };
  const closeBig = () => {
    bigRef.current?.close();
    bigRef.current = null;
    setBigWin(null);
    setBigMax(false);
  };
  // 녹화하기 창 열기 — 윈도우에서 닫으면(Alt+F4) 녹화는 계속, 작은 창으로
  const openBig = (): boolean => {
    if (bigRef.current) return true;
    // 앱 안에서 보이던 녹화하기 창 자리·크기를 재 둔다 — 따로 뜬 창도 꼭 그 자리·그 크기로 (모양이 바뀌지 않게)
    const boxes = document.querySelectorAll("[data-gsv-modal]");
    const r = boxes.length ? boxes[boxes.length - 1].getBoundingClientRect() : null;
    const w = openMiniWindow(() => {
      bigRef.current = null;
      setBigWin(null);
      if (phaseRef.current === "rec") openMini();
    }, "console");
    if (!w) return false;
    // 자리 — 앱이 정한다 (두 모니터면 녹화하지 않는 모니터, 끌어 옮겨 둔 자리 기억). 크기는 앱 안에서 보이던 그대로
    if (r && r.width > 100) b.record.console?.("place", r.left, r.top, r.width, r.height, mode === "camera" ? 1 : 0).catch(() => {});
    bigRef.current = w;
    setBigWin(w);
    return true;
  };
  // 작은 창 열기 — 윈도우에서 닫으면 녹화하기 창으로
  const openMini = (): boolean => {
    if (miniRef.current) return true;
    const m = openMiniWindow(() => {
      miniRef.current = null;
      setMini(null);
      if (phaseRef.current === "rec") openBig();
    });
    if (!m) return false;
    miniRef.current = m;
    setMini(m);
    return true;
  };
  // [작게 하기] — 녹화하기 창 → 작은 창 (녹화하기 창이 앱 안에 있으면 앱 창을 내린다 → 작은 창)
  const goMini = () => {
    if (bigRef.current) {
      if (openMini()) closeBig();
    } else b.record.minimize?.().catch(() => {});
  };
  // [더 작게 하기] — 작은 창 → 얇은 막대 (앱이 띄운다, 녹화에 안 찍힘)
  const goTiny = () => {
    if (!b.record.tiny) return;
    // 먼저 얇은 막대(작은 창 자리 아래쪽에) → 그다음 작은 창 닫기
    b.record.tiny().catch(() => {}).finally(() => closeMini());
  };
  useEffect(() => b.record.onTinyExpand?.(() => {
    if (phaseRef.current === "rec") openMini(); // 얇은 막대 [크게 보기] → 작은 창
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [b]);
  // [크게 보기] — 작은 창 → 녹화하기 창
  const goBig = () => {
    if (openBig()) closeMini();
    else void b.record.console?.("big");
  };
  // 녹화하기 창 위 줄 끌기·크게 (그 윈도우 창을)
  const winDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (bigMax || e.button !== 0 || (e.target as HTMLElement).closest("button, input, select, a")) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.screenX, sy = e.screenY;
    b.record.console?.("drag-start").catch(() => {});
    const mv = (ev: PointerEvent) => void b.record.console?.("drag", ev.screenX - sx, ev.screenY - sy).catch(() => {});
    const up = () => {
      el.removeEventListener("pointermove", mv);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", mv);
    el.addEventListener("pointerup", up);
  };
  useEffect(() => {
    // 앱 안의 녹화하기 창에서 [작게 하기] → 앱 창이 내려가면 작은 창
    const offMin = b.record.onMinimized?.(() => {
      if (phaseRef.current !== "rec" || miniRef.current || bigRef.current) return;
      openMini();
    });
    // 앱 창을 직접 다시 올리면 — 따로 뜬 창은 닫고 앱 안에서 계속
    const offRes = b.record.onRestored?.(() => {
      closeMini();
      closeBig();
    });
    return () => {
      offMin?.();
      offRes?.();
      miniRef.current?.close();
      bigRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b]);
  // 소리 막대 — 작은 녹화 창이 떠 있을 때만 잰다
  const [levels, setLevels] = useState({ mic: 0, pc: 0 });
  useEffect(() => {
    if (!mini) return;
    const buf = new Float32Array(1024);
    const lv = (an: AnalyserNode | null) => {
      if (!an) return 0;
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      return Math.max(0, Math.min(1, (20 * Math.log10(Math.sqrt(sum / buf.length) || 1e-6) + 60) / 60));
    };
    const t = setInterval(() => setLevels({ mic: lv(micAn.current), pc: lv(pcAn.current) }), 100);
    return () => clearInterval(t);
  }, [mini]);

  const miniView = mini && createPortal(
    <div style={{ ...DARK_VARS, display: "contents" }}>
    <RecordMini mode={mode} setMode={setMode} stream={outVideo.current} sec={sec} levels={levels}
      micVol={micVol} micMuted={micMuted} setMicVol={setMicVol} setMicMuted={setMicMuted}
      pcVol={pcVol} pcMuted={pcMuted} setPcVol={setPcVol} setPcMuted={setPcMuted} onStop={() => void stop()} onBig={goBig} onTiny={b.record.tiny ? goTiny : undefined} />
    </div>,
    mini.root,
  );
  if (phase === "saving") return <div style={{ ...DARK_VARS, display: "contents" }}><Modal title=""><Working title="녹화 파일을 저장하는 중…" detail={dirShown ? `${dirShown} 폴더에 저장하고 바로 편집 화면으로 가요` : "PC에 저장하고 바로 편집 화면으로 가요"} /></Modal></div>;
  const split = mode === "both" ? splitRects(camBox) : null; // 반반·뉴스 배치면 화면·카메라 칸
  const news = Boolean(split) && camBox.layout === "news";
  const newsR = `${((camBox.nr ?? 0) / 1920) * 100}cqw`; // 뉴스 창 둥글기 (미리보기 너비 비율)
  const newsIts = news ? newsItems(camBox, vidAsp(liveVid.current), vidAsp(camVid.current)) : null;
  const newsW = newsIts ? { scr: newsWin(newsIts.scr, vidAsp(liveVid.current)), cam: newsWin(newsIts.cam, vidAsp(camVid.current)) } : null;
  const cropCss = (it: NewsItem) => `inset(${it.c[1] * 100}% ${it.c[2] * 100}% ${it.c[3] * 100}% ${it.c[0] * 100}% round ${newsR})`;
  const chip = (on: boolean): React.CSSProperties => ({ height: 40, padding: "0 16px", borderRadius: 5, border: `1px solid ${on ? C.sel : C.line2}`, background: on ? C.sel : "transparent", color: on ? C.selText : C.sub, fontSize: 15, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 });
  const dialog = (
    <Modal title="영상 녹화하기" onClose={phase === "rec" ? undefined : () => { stopAll(); onCancel(); }} width={980} controls resizable="record"
      win={bigWin ? { drag: winDrag, max: () => void b.record.console?.("max").then((v) => setBigMax(Boolean(v))), big: bigMax } : undefined}
      // 녹화 중 [작게] = [작게 하기] — 작은 창(카톡 크기)으로
      onMinimize={phase === "rec" && b.record.minimize ? goMini : undefined}
      minNote={phase === "rec" ? <span style={{ fontSize: 14, color: C.danger, fontWeight: 700 }}>● 녹화 중 {fmtTime(sec, false)}</span> : null}
      footer={phase === "rec" ? <>{b.record.minimize && <Btn onClick={goMini} title="작은 녹화 창으로 (녹화에 안 찍혀요)">작게 하기</Btn>}<Btn primary danger onClick={stop} style={{ background: C.danger, borderColor: C.danger, color: "#fff" }}><Icon name="pause" size={16} />녹화 끝내기 ({fmtTime(sec, false)})</Btn></> : phase === "count" ? null : <Btn primary onClick={start}><Icon name="record" size={16} />녹화 시작</Btn>}>
      <div style={{ display: "flex", padding: 20 }}>
        <div style={{ width: leftW, flexShrink: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <div style={{ ...label, marginBottom: 8 }}>무엇을 녹화할까요?</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button type="button" onClick={() => setMode("screen")} style={chip(mode === "screen")}><Icon name="screen" size={18} />화면</button>
              <button type="button" onClick={() => setMode("camera")} style={chip(mode === "camera")}><Icon name="camera" size={18} />카메라</button>
              <button type="button" onClick={() => setMode("both")} style={chip(mode === "both")}>화면 + 카메라</button>
            </div>
          </div>
          {/* 화면 비율 · 자막 · 로고 — 한 줄씩 작게 (2026-12-18 사장님 "한 줄로") */}
          {(() => {
            const sm = (on: boolean, dis = false): React.CSSProperties => ({ ...chip(on), height: 30, padding: "0 10px", fontSize: 13, whiteSpace: "nowrap", opacity: dis ? 0.45 : 1, cursor: dis ? "not-allowed" : "pointer" });
            const row = (name: string, kids: React.ReactNode) => (
              <div>
                <div style={{ ...label, marginBottom: 8 }}>{name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "nowrap", minWidth: 0 }}>{kids}</div>
              </div>
            );
            const tog = (k: GKey, name: string) => {
              const on = gOn(camBox.gfx, k);
              return <button key={k} type="button" onClick={() => setGfx({ off: { ...(camBoxRef.current.gfx?.off || {}), [k]: on } })} title={on ? "누르면 안 보여요" : "누르면 보여요"} style={sm(on)}>{on ? "✓ " : ""}{name}</button>;
            };
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {row("화면 비율", <>
                  <button type="button" disabled={phase !== "setup"} onClick={() => setCamBox({ ...camBoxRef.current, ar: undefined })} style={sm(!vert916)}>16:9 가로</button>
                  {SHOW_916
                    ? <button type="button" disabled={phase !== "setup"} onClick={() => setCamBox({ ...camBoxRef.current, ar: "9:16" })} style={sm(vert916)}>9:16 세로</button>
                    : <button type="button" disabled title="쇼츠·릴스 — 준비중이에요" style={sm(false, true)}>9:16 세로 · 준비중</button>}
                </>)}
                {row("자막/로고 보이기", <>{tog("head", "윗 자막")}{tog("sub", "아래 자막")}{tog("logo", "로고")}{newsG && tog("name", "이름표")}{!hasNewsLogo() && <button type="button" onClick={pickLogo} title="내 로고 그림 넣기" style={sm(false)}>로고 넣기</button>}</>)}
              </div>
            );
          })()}
          {mode !== "camera" && (
            <div>
              <div style={{ ...label, marginBottom: 8 }}>녹화할 화면</div>
              {/* 두 칸 넓이는 고정 (긴 파일 이름이 칸을 늘리지 않게 — minmax(0, 1fr)) */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
                {sources.map((s) => (
                  <button key={s.id} type="button" onClick={() => setSource(s.id)} onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover("")} title={s.name} style={{ padding: 0, border: `2px solid ${source === s.id ? C.accent : "transparent"}`, borderRadius: 4, background: "#000", cursor: "pointer", overflow: "hidden" }}>
                    <img src={s.thumb} alt="" style={{ width: "100%", display: "block" }} />
                    <div style={{ fontSize: 12, color: C.sub, padding: "3px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", background: C.card }}>{s.name}</div>
                  </button>
                ))}
                {/* 사진·동영상 파일 — 모니터 대신 이 화면을 녹화 */}
                {recFiles.map((f) => (
                  <div key={f.id} style={{ position: "relative", minWidth: 0 }}>
                    <button type="button" onClick={() => { motionRef.current = null; setSource(f.id); }} title={f.name} disabled={phase !== "setup" && phase !== "rec"}
                      style={{ width: "100%", padding: 0, border: `2px solid ${source === f.id ? C.accent : "transparent"}`, borderRadius: 4, background: "#000", cursor: "pointer", overflow: "hidden" }}>
                      {f.kind === "image"
                        ? <img src={f.url} alt="" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "contain", display: "block" }} />
                        : <video src={`${f.url}#t=0.5`} muted playsInline preload="metadata" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "contain", display: "block" }} />}
                      <div style={{ fontSize: 12, color: C.sub, padding: "3px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", background: C.card }}><b style={{ color: C.accent }}>#{String(f.slot ?? 0).padStart(2, "0")}</b> {f.kind === "image" ? "사진" : "동영상"} · {f.name}</div>
                    </button>
                    {phase === "setup" && (
                      <button type="button" title={`#${String(f.slot ?? 0).padStart(2, "0")} 자리의 사진·동영상을 다른 것으로 (번호는 그대로)`} onClick={() => { swapFor.current = f.id; recSwapPick.current?.click(); }}
                        style={{ position: "absolute", top: 4, right: 30, height: 22, padding: "0 7px", borderRadius: 11, border: 0, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 11.5, fontWeight: 700, fontFamily: FONT, lineHeight: "22px", cursor: "pointer" }}>바꾸기</button>
                    )}
                    {phase === "setup" && (
                      <button type="button" title="목록에서 빼기" onClick={() => {
                        setRecFiles((a) => a.filter((x) => x.id !== f.id));
                        URL.revokeObjectURL(f.url);
                        if (source === f.id) setSource(sources[0]?.id || "");
                      }}
                        style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, padding: 0, borderRadius: 11, border: 0, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 14, lineHeight: "22px", cursor: "pointer" }}>×</button>
                    )}
                  </div>
                ))}
                <button type="button" onClick={() => recFilePick.current?.click()} title="사진이나 동영상을 화면으로 녹화해요"
                  style={{ minHeight: 80, padding: 8, border: `1px dashed ${C.line2}`, borderRadius: 4, background: "transparent", color: C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
                  <Icon name="image" size={20} />사진 · 동영상 넣기
                </button>
              </div>
              {/* [바꾸기] — 그 번호(#04 등) 자리의 파일만 다른 것으로, 큐시트 번호는 그대로 (2026-12-18 사장님) */}
              <input ref={recSwapPick} type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                const oldId = swapFor.current;
                swapFor.current = "";
                const nf = f ? recFileOf(f) : null;
                const old = recFilesRef.current.find((x) => x.id === oldId);
                if (!nf || !old) return;
                const n = { ...nf, slot: old.slot };
                setRecFiles((a) => a.map((x) => (x.id === oldId ? n : x)));
                URL.revokeObjectURL(old.url);
                if (source === oldId) setSource(n.id);
                cueMediaRef.current = ""; // 큐시트가 이 번호를 다시 고르게
              }} />
              <input ref={recFilePick} type="file" accept="image/*,video/*" multiple style={{ display: "none" }} onChange={(e) => {
                const fs = [...(e.target.files || [])].map(recFileOf).filter((x): x is RecFile => Boolean(x));
                e.target.value = "";
                if (!fs.length) return;
                const nf = withSlots(recFilesRef.current, fs);
                setRecFiles((a) => [...a, ...nf]);
                setSource(nf[0].id);
              }} />
              {isFileSrc(source) && recFiles.find((x) => x.id === source)?.kind === "video" && (
                <div style={{ marginTop: 6, fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>동영상은 녹화를 시작하면 처음부터 되풀이 재생돼요. 소리는 [PC 소리]로 녹화에 들어가요.</div>
              )}
            </div>
          )}
          {mode !== "screen" && (
            <div>
              <div style={{ ...label, marginBottom: 8 }}>카메라</div>
              <div style={{ display: "flex", gap: 8 }}>
                <select value={cam} onChange={(e) => (e.target.value === "__addPhoto" ? addPhotoCam() : setCam(e.target.value))} style={{ ...input, flex: 1, minWidth: 0 }} disabled={phase !== "setup"}>
                  <option value="">기본 카메라</option>
                  {cams.map((c) => <option key={c.deviceId} value={c.deviceId}>{(c.label || "카메라") + (camScore(c) === 1 ? " (가상 카메라)" : camScore(c) === 2 ? " (얼굴 인식용)" : "")}</option>)}
                  {camPhotos.length > 0 && <option disabled>──────────</option>}
                  {camPhotos.map((p, i) => <option key={`photo:${i}`} value={`photo:${i}`}>사진 · {p.name}</option>)}
                  {camPhotos.length < CAM_PHOTO_MAX && <option value="__addPhoto">＋ 사진 넣기 (카메라 대신 · 프로필 사진 등)</option>}
                </select>
                {!isCamPhoto(cam) && (
                  <button type="button" onClick={() => setCamFx({ ...getCamFx(), mirror: !camFxNow.mirror })} title="카메라 좌우 반전 (녹화에도 그대로 들어가요)"
                    style={{ height: 42, padding: "0 12px", borderRadius: 6, border: `1px solid ${camFxNow.mirror ? C.accent : C.line2}`, background: camFxNow.mirror ? "rgba(59,130,246,0.15)" : "transparent", color: camFxNow.mirror ? C.text : C.sub, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}>↔ 반전</button>
                )}
                <SettingsBtn what="camera" onOpen={setSetOpened} />
              </div>
              {isCamPhoto(cam) ? (
                // 카메라 대신 사진 — 작은 그림 · 다른 사진 · 지우기
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                  {camPhotos[Number(cam.slice(6))] && <img src={camPhotos[Number(cam.slice(6))].url} alt="" style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 6, border: `1px solid ${C.line2}` }} />}
                  <span style={{ flex: 1, fontSize: 12.5, color: C.sub, lineHeight: 1.5 }}>카메라 대신 이 사진이 나와요</span>
                  {camPhotos.length < CAM_PHOTO_MAX && <button type="button" onClick={addPhotoCam} disabled={phase !== "setup"} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>사진 더 넣기</button>}
                  <button type="button" onClick={() => {
                    const i = Number(cam.slice(6));
                    removeCamPhoto(i);
                    setCamPhotos(getCamPhotos());
                    setCam("");
                  }} disabled={phase !== "setup"} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>이 사진 지우기</button>
                </div>
              ) : (
                <CamFxPanel />
              )}
              {setOpened === "camera" && <SettingsNote what="camera" />}
              {camErr && (
                <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 6, background: "rgba(239,68,68,0.10)", border: `1px solid ${C.danger}`, fontSize: 13.5, lineHeight: 1.6 }}>
                  {camErr === "denied" ? <>윈도우에서 <b>카메라 사용이 꺼져 있어요.</b> [설정] → [개인 정보 및 보안] → [카메라]에서 <b>“데스크톱 앱이 카메라에 액세스하도록 허용”</b>을 켜 주세요.</>
                    : camErr === "busy" ? <><b>카메라를 열 수 없어요.</b> 다른 프로그램(줌·팀즈·카카오톡 영상통화 등)이 카메라를 쓰고 있거나, 노트북의 <b>카메라 끄기 키</b>(카메라 그림 키)·<b>렌즈 가림막</b>이 닫혀 있을 수 있어요.</>
                    : camErr === "none" ? <><b>카메라를 찾지 못했어요.</b> 노트북의 카메라 끄기 키·렌즈 가림막을 확인하거나, 외장 카메라면 다시 꽂아 주세요.</>
                    : <>카메라를 열지 못했어요 ({camErr.replace("other:", "") || "알 수 없음"}). 노트북을 다시 켜 보거나 다른 카메라를 골라 주세요.</>}
                  <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                    {camErr !== "busy" && b.openSettings && <Btn small primary={camErr === "denied"} onClick={() => b.openSettings!("camera")}>윈도우 카메라 설정 열기</Btn>}
                    <Btn small onClick={() => void probeDevices()}>다시 찾기</Btn>
                    <span style={{ fontSize: 12, color: C.dim, alignSelf: "center" }}>고치면 저절로 다시 잡아요</span>
                  </div>
                </div>
              )}
            </div>
          )}
          {mode === "both" && (
            <div>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                <span style={{ ...label, flex: 1 }}>화면 배치</span>
                {camBox.layout === "news" && (camBox.nw || (camBox.gfx?.pos && Object.keys(camBox.gfx.pos).length > 0)) && (
                  <button type="button" title="창 자리·크기와 그래픽 자리·크기를 처음 틀로 (글·배경·색은 그대로)" onClick={() => {
                    const b0 = camBoxRef.current;
                    setCamBox({ ...b0, nw: undefined, swap: false, gfx: b0.gfx ? { ...b0.gfx, pos: {} } : undefined });
                    setNewsSel(null);
                    setGSel(null);
                  }} style={{ height: 28, padding: "0 10px", marginRight: 6, borderRadius: 4, border: `1px solid ${C.accent}`, background: "rgba(59,130,246,0.12)", color: C.text, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>↺ 기본 틀로</button>
                )}
                {camBox.layout !== "pip" && (
                  <button type="button" onClick={() => (camBox.layout === "news" ? swapNews() : setCamBox({ ...camBox, swap: !camBox.swap }))} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>⇄ 자리 바꾸기</button>
                )}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                {([["pip", "기본"], ["lr", "좌우 반반"], ["news", "뉴스"]] as const).map(([v, t]) => {
                  const on = camBox.layout === v;
                  const box = (s: React.CSSProperties): React.CSSProperties => ({ position: "absolute", borderRadius: 2, ...s });
                  const scr = on ? "#9ca3af" : "#6b7280", camC = on ? C.accent : "#9ca3af";
                  return (
                    <button key={v} type="button" onClick={() => setCamBox({ ...camBox, layout: v })} style={{ padding: 6, borderRadius: 5, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? "rgba(59,130,246,0.12)" : "transparent", color: on ? C.text : C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                      {/* 배치 모양 그림 — 회색: 화면, 색: 카메라 */}
                      <span style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#111", borderRadius: 3 }}>
                        {v === "pip" && <><span style={box({ inset: 2, background: scr })} /><span style={box({ right: 4, bottom: 4, width: "26%", aspectRatio: "1", borderRadius: "50%", background: camC })} /></>}
                        {v === "lr" && <><span style={box({ left: 2, top: 2, bottom: 2, width: "calc(50% - 3px)", background: scr })} /><span style={box({ right: 2, top: 2, bottom: 2, width: "calc(50% - 3px)", background: camC })} /></>}
                        {v === "news" && <><span style={box({ inset: 0, background: on ? "#2b4a8a" : "#26324a", borderRadius: 3 })} /><span style={box({ left: "6%", top: "28%", width: "42%", height: "44%", background: scr })} /><span style={box({ right: "6%", top: "28%", width: "42%", height: "44%", background: camC })} /></>}
                      </span>
                      {t}
                    </button>
                  );
                })}
              </div>
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                  {camBox.layout === "pip" && <>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>모양</span>
                    {([["circle", "원"], ["square", "사각형"]] as const).map(([v, t]) => (
                      <button key={v} type="button" onClick={() => setCamBox({ ...camBox, shape: v })} style={{ height: 28, padding: "0 12px", borderRadius: 4, border: `1px solid ${camBox.shape === v ? C.accent : C.line2}`, background: camBox.shape === v ? C.accent : "transparent", color: camBox.shape === v ? "#fff" : C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
                    ))}
                    <span style={{ flex: 1 }} />
                    <button type="button" onClick={() => setCamBox(CAM_DEFAULT)} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>처음대로</button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>크기</span>
                    <input type="range" min={80} max={400} value={camBox.r} onChange={(e) => setCamBox({ ...camBox, r: Number(e.target.value) })} style={{ flex: 1, accentColor: C.accent }} />
                  </div>
                  </>}
                  {camBox.layout === "news" && (() => {
                    // 뉴스 뒷배경 — 위(전체)·아래 띠 따로. 기본 배경 · 색 고르기 · 배경 사진(카메라 보정 사진과 따로, 위·아래 같이 씀)
                    const mine = getNewsBgImages();
                    const addPhoto = (lower: boolean) => {
                      const inp = document.createElement("input");
                      inp.type = "file";
                      inp.accept = "image/*";
                      inp.onchange = async () => {
                        const f = inp.files?.[0];
                        if (!f) return;
                        try {
                          const i = await addNewsBgImageFile(f);
                          const b0 = camBoxRef.current;
                          setCamBox(lower ? { ...b0, bd2: `news${i}` } : { ...b0, bd: `news${i}` });
                        } catch (er) {
                          alert((er as Error).message);
                        }
                      };
                      inp.click();
                    };
                    const delPhoto = (i: number) => {
                      // 지운 사진을 쓰던 곳은 기본으로, 뒤 번호는 하나씩 당긴다
                      const fix = (id: string | undefined, dflt: string | undefined) => {
                        const m = /^news(\d)$/.exec(id || "");
                        if (!m) return id;
                        const k = Number(m[1]);
                        return k === i ? dflt : k > i ? `news${k - 1}` : id;
                      };
                      removeNewsBgImage(i);
                      const b0 = camBoxRef.current;
                      setCamBox({ ...b0, bd: fix(b0.bd, "navy"), bd2: fix(b0.bd2, undefined) });
                    };
                    const row = (lower: boolean) => {
                      const cur = lower ? camBox.bd2 || "" : camBox.bd || "navy";
                      const col = (lower ? camBox.bd2Color : camBox.bdColor) || COLOR_DEFAULT;
                      const pick = (id: string, c?: string) => setCamBox(lower ? { ...camBox, bd2: id || undefined, ...(c ? { bd2Color: c } : {}) } : { ...camBox, bd: id, ...(c ? { bdColor: c } : {}) });
                      const tile = (id: string, bg: string, title: string, label?: string) => (
                        <button key={id || "same"} type="button" title={title} onClick={() => pick(id)} style={{ width: 46, height: 26, padding: 0, borderRadius: 4, border: `2px solid ${cur === id ? C.accent : C.line2}`, background: bg, color: C.sub, fontSize: 10.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", flexShrink: 0, lineHeight: 1.1 }}>{label}</button>
                      );
                      return (
                        <>
                          <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                            <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0, paddingTop: 4 }}>{lower ? "아래 배경" : "위 배경"}</span>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, flex: 1, minWidth: 0 }}>
                              {lower && tile("", "transparent", "위 배경과 같게", "위와 같게")}
                              {BG_PRESETS.map((p) => tile(p.id, `url(${bgPresetThumb(p.id)}) center / cover`, p.label))}
                              {tile("color", (() => { const [x, y] = colorStops(col); return `radial-gradient(circle at 50% 40%, ${x}, ${y})`; })(), "색 고르기")}
                              {mine.map((u, i) => (
                                <span key={`news${i}`} style={{ position: "relative", display: "inline-flex" }}>
                                  {tile(`news${i}`, `url(${u}) center / cover`, `배경 사진 ${i + 1}`)}
                                  <button type="button" title="이 사진 지우기" onClick={() => delPhoto(i)} style={{ position: "absolute", right: -5, top: -5, width: 15, height: 15, padding: 0, borderRadius: 8, border: "none", background: "#000c", color: "#fff", fontSize: 10, lineHeight: "15px", cursor: "pointer" }}>×</button>
                                </span>
                              ))}
                              {mine.length < NEWS_IMG_MAX && (
                                <button type="button" title="배경 사진 넣기" onClick={() => addPhoto(lower)} style={{ width: 46, height: 26, padding: 0, borderRadius: 4, border: `1px dashed ${C.line2}`, background: "transparent", color: C.sub, fontSize: 16, cursor: "pointer", flexShrink: 0 }}>+</button>
                              )}
                            </div>
                          </div>
                          {cur === "color" && (
                            <div style={{ paddingLeft: 66 }}>
                              <ColorDots colors={COLOR_SWATCHES} value={col} onPick={(c) => pick("color", c)} size={24} />
                            </div>
                          )}
                        </>
                      );
                    };
                    return (
                      <>
                        {row(false)}
                        {row(true)}
                        {!mine.length && <div style={{ paddingLeft: 70, fontSize: 11.5, color: C.sub }}>[+]를 눌러 배경 사진을 넣어요 ({NEWS_IMG_MAX}장까지, 위·아래 같이 써요)</div>}
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>창</span>
                          <button type="button" onClick={() => setCropOn(!cropOn)} title="켜면 점을 끌어 자르기 (Alt 누르고 끌어도 돼요)" style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${cropOn ? "#f59e0b" : C.line2}`, background: cropOn ? "rgba(245,158,11,0.15)" : "transparent", color: cropOn ? "#f59e0b" : C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>✂ 자르기{cropOn ? " 켜짐" : ""}</button>
                          {camBox.nw && <button type="button" onClick={() => {
                            const n = newsItems(camBoxRef.current, newsAsp("scr"), newsAsp("cam"));
                            setCamBox({ ...camBoxRef.current, nw: { scr: { ...n.scr, c: [0, 0, 0, 0] }, cam: { ...n.cam, c: [0, 0, 0, 0] } } });
                          }} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>자르기 풀기</button>}
                          <button type="button" onClick={() => setGridOn(!gridOn)} title="미리보기에 뉴스 배치 선 (위 띠·아래 띠·나누는 선) — 녹화엔 안 찍혀요" style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${gridOn ? C.accent : C.line2}`, background: gridOn ? "rgba(59,130,246,0.15)" : "transparent", color: gridOn ? C.text : C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}># 격자</button>
                          <span style={{ flex: 1 }} />
                          {camBox.nw && <button type="button" onClick={() => setCamBox({ ...camBoxRef.current, nw: undefined, swap: false })} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>처음 자리로</button>}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>모서리</span>
                          <input type="range" min={0} max={60} value={camBox.nr ?? 0} onChange={(e) => setCamBox({ ...camBox, nr: Number(e.target.value) })} style={{ flex: 1, accentColor: C.accent }} />
                          <span style={{ fontSize: 12.5, color: C.sub, width: 38, textAlign: "right" }}>{camBox.nr ? camBox.nr : "각지게"}</span>
                        </div>
                        {camBox.gfx?.pos && Object.keys(camBox.gfx.pos).length > 0 && <div style={{ display: "flex", alignItems: "center", gap: 6, paddingLeft: 70 }}><button type="button" onClick={() => setGfx({ pos: {} })} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>그래픽 처음 자리로</button></div>}
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>자막 글</span>
                          {(["text", "script", "off"] as const).map((m) => {
                            // [끄기] = 아래 자막 안 보이기 (위 [아래 자막] 체크와 같은 값, 2026-12-18 사장님)
                            const subOff = Boolean(camBox.gfx?.off?.sub);
                            const on = m === "off" ? subOff : !subOff && (camBox.gfx?.subMode || "text") === m;
                            return <button key={m} type="button" onClick={() => setGfx(m === "off" ? { off: { ...(camBox.gfx?.off || {}), sub: true } } : { subMode: m === "script" ? "script" : undefined, off: { ...(camBox.gfx?.off || {}), sub: false } })} style={{ height: 28, padding: "0 12px", borderRadius: 4, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", color: on ? "#fff" : C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{m === "text" ? "직접 쓰기" : m === "script" ? "대본 따라가기" : "끄기"}</button>;
                          })}
                        </div>
                        {camBox.gfx?.subMode === "script" && !camBox.gfx?.off?.sub && <div style={{ paddingLeft: 70, fontSize: 11.5, color: C.sub, lineHeight: 1.5 }}>녹화를 시작하면 프롬프터 대본이 자막에 한 문장씩 이어서 나와요 (프롬프터 빠르기 그대로). [미리 읽어 보기]로 미리 볼 수 있어요.</div>}
                        <div style={{ paddingLeft: 70, fontSize: 11.5, color: C.sub, lineHeight: 1.5 }}>미리보기에서 그래픽을 두 번 누르면 글을 고쳐요. 헤드라인은 비워 두면 대본의 # · ## 줄이 들어가요.</div>
                      </>
                    );
                  })()}
                  {(camBox.layout === "lr" || camBox.layout === "pip") && (() => {
                    // 기본·반반 — 화면·카메라 확대 (미리보기에서 마우스 휠로도, 마우스 자리를 기준으로 — 2026-12-18 사장님)
                    const row = (label: string, v: number, on: (z: number) => void, reset: () => void, tip: string) => (
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>{label}</span>
                        <input type="range" min={1} max={3} step={0.05} value={v} onChange={(e) => on(Number(e.target.value))} style={{ flex: 1, accentColor: C.accent }} />
                        <span style={{ fontSize: 12.5, color: C.sub, width: 38, textAlign: "right" }}>{Math.round(v * 100)}%</span>
                        <button type="button" onClick={reset} title={tip} style={{ height: 26, padding: "0 8px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>처음대로</button>
                      </div>
                    );
                    return <>
                      {row("화면 확대", camBox.sz, (z) => setCamBox({ ...camBox, sz: z }), () => setCamBox({ ...camBox, sx: 0.5, sy: 0.5, sz: 1 }), "화면을 가운데·처음 크기로")}
                      {row("카메라 확대", camBox.cz ?? 1, (z) => setCamBox({ ...camBox, cz: z }), () => setCamBox({ ...camBox, kx: 0.5, ky: 0.5, cz: 1 }), "카메라를 가운데·처음 크기로")}
                      <div style={{ paddingLeft: 70, fontSize: 11.5, color: C.sub, lineHeight: 1.5 }}>미리보기의 화면·카메라 위에서 마우스 휠을 굴려도 커지고 작아져요 (마우스 자리를 기준으로).{camBox.layout === "lr" ? " 화면 칸은 끌어서 보일 곳을 옮겨요." : ""}</div>
                    </>;
                  })()}
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>{camBox.layout === "lr" ? "가운데 선" : "테두리"}</span>
                    <input type="range" min={0} max={30} value={camBox.line} onChange={(e) => setCamBox({ ...camBox, line: Number(e.target.value) })} style={{ flex: 1, accentColor: C.accent }} />
                    <span style={{ fontSize: 12.5, color: C.sub, width: 30, textAlign: "right" }}>{camBox.line ? camBox.line : "없음"}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>{camBox.layout === "pip" ? "테두리 색" : "선 색"}</span>
                    <ColorDots colors={CAM_COLORS} value={camBox.color} onPick={(c) => setCamBox({ ...camBox, color: c })} size={22} />
                  </div>
                  <div style={{ fontSize: 12, color: C.dim }}>{camBox.layout === "pip" ? "미리보기에서 카메라를 끌어 옮기고, 흰 점을 끌어 크기를 바꿔요. 녹화 중에는 흰 점이 숨고, 크기 막대로 바꿀 수 있어요." : camBox.layout === "news" ? "미리보기에서 창을 눌러 고른 뒤 끌면 옮겨지고, 흰 점을 끌면 크기가 바뀌어요. Alt를 누른 채 흰 점을 끌면(또는 [✂ 자르기] 켜기) 화면이 잘려요. 고른 창 위에서 휠을 돌리면 안의 화면이 줌되고, Ctrl을 누른 채 끌면 안의 화면만 옮겨져요. 창은 다른 창·가장자리·격자에 붙고, Shift를 누르면 안 붙어요. Ctrl+Z로 되돌려요." : "화면과 카메라 모두 칸을 꽉 채워요. 미리보기에서 화면을 끌면 보일 곳이 옮겨지고, [화면 확대]로 더 크게 볼 수 있어요. 녹화 중에도 바로 바뀌어요."}</div>
                </div>
            </div>
          )}
          <div>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
              <span style={{ ...label, flex: 1 }}>마이크</span>
              <span style={{ fontSize: 13, color: C.sub, marginRight: 6 }}>자동 조절</span>
              <Toggle on={micAuto} onChange={setMicAuto} disabled={phase !== "setup" || micMuted} />
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <select value={mic} onChange={(e) => setMic(e.target.value)} style={{ ...input, flex: 1, minWidth: 0 }} disabled={phase !== "setup" || micMuted}>
                <option value="">기본 마이크</option>
                {mics.map((m) => <option key={m.deviceId} value={m.deviceId}>{m.label || "마이크"}</option>)}
              </select>
              <SettingsBtn what="microphone" onOpen={setSetOpened} />
            </div>
            {setOpened === "microphone" && <SettingsNote what="microphone" />}
            <VolumeControl muted={micMuted} value={micVol} onMute={setMicMuted} onVolume={(v) => { setMicVol(v); if (v > 0) setMicMuted(false); }} />
            {micOn && <MicMeter deviceId={mic} gain={micVol} auto={micAuto} />}
            {micErr && !micMuted && (
              <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 6, background: "rgba(239,68,68,0.10)", border: `1px solid ${C.danger}`, fontSize: 13.5, lineHeight: 1.6 }}>
                {micErr === "denied" ? <>윈도우에서 <b>마이크 사용이 꺼져 있어요.</b> [설정] → [개인 정보 및 보안] → [마이크]에서 <b>“데스크톱 앱이 마이크에 액세스하도록 허용”</b>을 켜 주세요.</>
                  : micErr === "busy" ? <><b>마이크를 열 수 없어요.</b> 다른 프로그램(줌·팀즈·카카오톡 통화 등)이 마이크를 쓰고 있을 수 있어요. 그 프로그램을 닫아 주세요.</>
                  : micErr === "none" ? <><b>마이크를 찾지 못했어요.</b> 이어폰·헤드셋 마이크면 다시 꽂아 주세요. 노트북 마이크 끄기 키가 있는지도 확인해 주세요.</>
                  : <>마이크를 열지 못했어요 ({micErr.replace("other:", "") || "알 수 없음"}). 다른 마이크를 골라 주세요.</>}
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
                  {micErr !== "busy" && b.openSettings && <Btn small primary={micErr === "denied"} onClick={() => b.openSettings!("microphone")}>윈도우 마이크 설정 열기</Btn>}
                  <Btn small onClick={() => void probeDevices()}>다시 찾기</Btn>
                  <span style={{ fontSize: 12, color: C.dim }}>고치면 저절로 다시 잡아요</span>
                </div>
              </div>
            )}
          </div>
          <div>
            <div style={{ ...label, marginBottom: 8 }}>PC 소리 <span style={{ color: C.dim, fontWeight: 600 }}>· 컴퓨터에서 나는 소리 (영상·음악 등)</span></div>
            <VolumeControl muted={pcMuted} value={pcVol} onMute={setPcMuted} onVolume={(v) => { setPcVol(v); if (v > 0) setPcMuted(false); }} />
            {phase !== "setup" && pcMuted !== false && <div style={{ fontSize: 12, color: C.dim, marginTop: 4 }}>녹화를 시작할 때 무음이었으면 녹화 중에 켤 수 없어요.</div>}
          </div>
          {mode !== "camera" && <InkSettings setup={phase === "setup"} />}
          {err && <div style={{ color: C.danger, fontSize: 14.5, lineHeight: 1.5 }}>{err}</div>}
          {b.record.defaultDir && (
            <div>
              <div style={{ ...label, marginBottom: 8 }}>저장</div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 13.5, color: C.sub, width: 52, flexShrink: 0 }}>폴더</span>
                <span title={dirShown} style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dirShown || "…"}</span>
                <button type="button" disabled={phase !== "setup"} onClick={async () => { const d = await b.record.pickDir?.(dirShown); if (d) setSaveDir(d === defaultDir ? "" : d); }} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer", flexShrink: 0 }}>바꾸기</button>
                <button type="button" onClick={() => dirShown && b.openPath(dirShown)} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer", flexShrink: 0 }}>폴더 열기</button>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 13.5, color: C.sub, width: 52, flexShrink: 0 }}>파일 이름</span>
                <input value={fileName} onChange={(e) => setFileName(e.target.value)} disabled={phase !== "setup"} placeholder={`비우면 자동 (${ymd()} ${mode === "camera" ? "카메라 녹화" : "화면 녹화"})`} style={{ ...input, height: 34, fontSize: 13.5, flex: 1, minWidth: 0 }} />
                <span style={{ fontSize: 13, color: C.dim, flexShrink: 0 }}>.mp4</span>
              </div>
              {saveDir && <button type="button" disabled={phase !== "setup"} onClick={() => setSaveDir("")} style={{ marginTop: 6, padding: 0, border: 0, background: "transparent", color: C.dim, fontSize: 12, fontFamily: FONT, cursor: "pointer", textDecoration: "underline" }}>기본 폴더로 되돌리기</button>}
            </div>
          )}
          <Hint>[녹화 시작]을 누르면 3초 뒤 녹화돼요. 끝나면 [녹화 끝내기]를 누르세요. 바로 편집 화면으로 가요.</Hint>
        </div>
        {/* 왼쪽·오른쪽 경계 — 끌어서 왼쪽 설정 줄 넓이 바꾸기 (2026-12-18 사장님), 두 번 누르면 처음대로 */}
        <div onPointerDown={dragSplit} onDoubleClick={() => saveLeftW(LEFT_W)} title="끌어서 왼쪽·오른쪽 넓이 바꾸기 (두 번 누르면 처음대로)"
          onMouseEnter={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = C.accent; }}
          onMouseLeave={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = C.line; }}
          style={{ width: 20, flexShrink: 0, cursor: "col-resize", display: "flex", justifyContent: "center", touchAction: "none" }}>
          <div style={{ width: 2, borderRadius: 1, background: C.line }} />
        </div>
        {/* 왼쪽 설정이 길어도 미리보기는 위에 붙어 따라온다 (늘어난 칸 한가운데로 내려가지 않게) */}
        <div style={{ flex: 1, minWidth: 0, position: "sticky", top: 0, alignSelf: "flex-start", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ position: "relative", background: "#000", borderRadius: 6, minHeight: 360, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* 쇼츠·릴스 세로 — 녹화와 같은 그림을 세로로 미리 보기 */}
          {vert916 && phase === "setup" && live && <canvas ref={vertCv} width={V_W} height={V_H} style={{ height: 520, aspectRatio: "9 / 16", display: "block" }} />}
          {/* 화면 + 카메라는 녹화 캔버스(1920×1080)와 같은 비율 — 카메라 원을 같은 자리·크기로 겹쳐 끌 수 있게 */}
          <div ref={stage} onPointerDownCapture={(e) => {
            // 미리보기를 누르면 대본 칸·고르기 칸의 글자 커서를 뺀다 — Ctrl+Z 가 그 칸이 아니라 화면 배치 되돌리기로 가게 (2026-12-18)
            const ae = (e.currentTarget as HTMLElement).ownerDocument.activeElement as HTMLElement | null;
            if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) ae.blur();
          }} style={{ position: "relative", width: "100%", aspectRatio: mode === "both" && !vert916 ? "16 / 9" : undefined, containerType: "inline-size", display: phase !== "setup" || live ? "block" : "none", ...(vert916 && phase === "setup" ? { position: "absolute", left: -10000, top: 0, width: 640, opacity: 0, pointerEvents: "none" } : {}), background: news && phase === "setup" ? `url(${backdropUrl(camBox.bd, camBox.bdColor)}) center / cover` : undefined, borderRadius: news ? 6 : undefined, overflow: news || (mode === "both" && !vert916) ? "hidden" : undefined }}>
            {newsW && camBox.bd2 && phase === "setup" && (() => {
              const by = newsBandTop(newsW.scr.win, newsW.cam.win);
              return by < 1080 ? <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: `${(by / 1080) * 100}%`, background: `url(${backdropUrl(camBox.bd2, camBox.bd2Color)}) center / cover`, pointerEvents: "none" }} /> : null;
            })()}
            <video ref={bindPreview} playsInline style={{ width: "100%", height: mode === "both" ? "100%" : undefined, maxHeight: 520, objectFit: "contain", display: phase === "setup" ? "none" : "block" }} />
            <video ref={liveVid} playsInline muted style={newsW ? { position: "absolute", ...rectPct(newsW.scr.full), maxWidth: "none", maxHeight: "none", objectFit: "fill", clipPath: cropCss(newsIts!.scr), display: phase === "setup" ? "block" : "none" } : split ? (() => {
              const lv = liveVid.current;
              const [bx, by, bw, bh] = panRect(split.scr, lv?.videoWidth || 1920, lv?.videoHeight || 1080, camBox);
              const [X, Y, W, H] = split.scr;
              const pc = (v: number, d: number) => `${Math.max(0, (v / d) * 100).toFixed(3)}%`;
              // maxWidth·maxHeight 풀기 — 사이트 기본 규칙(video 최대 넓이 100%)이 확대한 화면을 칸 넓이로 잘라 비율이 틀어지고 왼쪽으로 쏠렸다 (2026-12-18)
              return { position: "absolute", ...rectPct([bx, by, bw, bh]), maxWidth: "none", maxHeight: "none", objectFit: "fill", clipPath: `inset(${pc(Y - by, bh)} ${pc(bx + bw - X - W, bw)} ${pc(by + bh - Y - H, bh)} ${pc(X - bx, bw)}${news ? ` round ${newsR}` : ""})`, display: phase === "setup" ? "block" : "none" } as React.CSSProperties;
            })() : { width: "100%", height: mode === "both" ? "100%" : undefined, maxHeight: 520, objectFit: "contain", display: phase === "setup" ? "block" : "none", ...(mode === "both" && camBox.sz > 1 ? { transform: `scale(${camBox.sz})`, transformOrigin: `${camBox.sx * 100}% ${camBox.sy * 100}%` } : {}) }} />
            {/* 반반 화면 칸 — 끌어서 보일 곳 옮기기 (녹화 중에도) */}
            {split && !news && <div onPointerDown={dragPan} title="끌어서 보일 곳 옮기기" style={{ position: "absolute", ...rectPct(split.scr), cursor: "grab", touchAction: "none" }} />}
            {newsW && phase === "setup" && camBox.line > 0 && [newsW.scr.win, newsW.cam.win].map((rc, i) => (
              <div key={i} style={{ position: "absolute", ...rectPct(rc), borderRadius: newsR, border: `${(camBox.line / 1920) * 100}cqw solid ${camBox.color}`, boxSizing: "border-box", pointerEvents: "none", zIndex: 2 }} />
            ))}
            {split && !news && phase === "setup" && camBox.line > 0 && (
              <div style={{ position: "absolute", background: camBox.color, ...(camBox.layout === "lr" ? { left: `calc(${(splitPos(camBox) / 1920) * 100}% - ${(camBox.line / 2 / 1920) * 100}cqw)`, top: 0, bottom: 0, width: `${(camBox.line / 1920) * 100}cqw` } : { top: `calc(${(splitPos(camBox) / 1080) * 100}% - ${(camBox.line / 2 / 1920) * 100}cqw)`, left: 0, right: 0, height: `${(camBox.line / 1920) * 100}cqw` }) }} />
            )}
            {/* 반반 나누는 선 — 끌어서 화면·카메라 비율 바꾸기 (녹화 중에도), 두 번 누르면 반반 */}
            {split && !news && (
              <div onPointerDown={dragSplitLine} onDoubleClick={() => setCamBox({ ...camBoxRef.current, sp: 0.5 })} title="끌어서 화면·카메라 비율 바꾸기 (두 번 누르면 반반)"
                style={{ position: "absolute", zIndex: 3, touchAction: "none", ...(camBox.layout !== "tb"
                  ? { left: `calc(${(splitPos(camBox) / 1920) * 100}% - 8px)`, top: 0, bottom: 0, width: 16, cursor: "col-resize" }
                  : { top: `calc(${(splitPos(camBox) / 1080) * 100}% - 8px)`, left: 0, right: 0, height: 16, cursor: "row-resize" }) }}>
                <div style={{ position: "absolute", ...(camBox.layout !== "tb" ? { left: 4, top: "50%", width: 8, height: 40, marginTop: -20 } : { top: 4, left: "50%", height: 8, width: 40, marginLeft: -20 }), borderRadius: 4, background: "#fff", border: `2px solid ${C.accent}`, boxSizing: "border-box" }} />
              </div>
            )}
            {mode === "both" && (
              <div
                onPointerDown={split ? undefined : (e) => dragCam(e, "move")}
                title={split ? undefined : "끌어서 옮기기"}
                style={split
                  ? { position: "absolute", ...rectPct(newsW ? newsW.cam.full : split.cam), display: phase === "setup" && camLive ? "block" : "none" }
                  : { position: "absolute", zIndex: 7, left: `${((camBox.cx - camBox.r) / 1920) * 100}%`, top: `${((camBox.cy - camBox.r) / 1080) * 100}%`, width: `${((camBox.r * 2) / 1920) * 100}%`, aspectRatio: "1", cursor: "move", touchAction: "none", display: phase !== "setup" || camLive ? "block" : "none" }}
              >
                {/* 녹화 중에는 캔버스에 이미 카메라가 그려지니 잡는 자리만. 두께·둥글기는 캔버스 px → 미리보기 너비 비율(cqw) */}
                <div style={{ position: "absolute", inset: 0, clipPath: newsIts ? cropCss(newsIts.cam) : undefined, borderRadius: split ? 0 : camBox.shape === "circle" ? "50%" : `${(CAM_ROUND / 1920) * 100}cqw`, overflow: "hidden", border: !split && phase === "setup" && camBox.line ? `${(camBox.line / 1920) * 100}cqw solid ${camBox.color}` : "none", background: phase === "setup" ? "#222" : "transparent" }}>
                  <video ref={camVid} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", display: phase === "setup" ? "block" : "none", ...(!news && (camBox.cz ?? 1) > 1 ? { transform: `scale(${camBox.cz})`, transformOrigin: `${(camBox.kx ?? 0.5) * 100}% ${(camBox.ky ?? 0.5) * 100}%` } : {}) }} />
                  {phase === "setup" && camStill && noCamUrl && <img src={noCamUrl} alt="카메라 없음" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
                </div>
                {/* 크기 점은 녹화 전에만 — 녹화하는 모니터에 이 창이 있으면 점까지 찍히니까 */}
                {!split && phase === "setup" && <div onPointerDown={(e) => dragCam(e, "size")} title="끌어서 크기 바꾸기" style={{ position: "absolute", right: camBox.shape === "circle" ? "14.6%" : "0%", bottom: camBox.shape === "circle" ? "14.6%" : "0%", width: 14, height: 14, transform: "translate(50%, 50%)", borderRadius: 7, background: "#fff", border: `2px solid ${C.accent}`, cursor: "nwse-resize", touchAction: "none" }} />}
              </div>
            )}
            {/* 방송 그래픽 — 그림은 캔버스, 잡는 자리는 위에 */}
            {gfxShow && <canvas ref={gfxCv} width={1920} height={1080} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 6 }} />}
            {gfxShow && gfxItems(gxNow, pr.text, true).map((it) => {
              const sel = gSel === it.key;
              const p = gPos(camBox.gfx, it.key);
              const startEdit = () => {
                if (it.key === "logo") return pickLogo();
                if (it.key === "head") return editHead(1);
                if (it.key === "sub" && camBox.gfx?.subMode === "script") return; // 대본 따라가기 — 글은 대본에서
                setGEdit({ key: it.key, line: 1, orig: { ...(camBox.gfx || {}) } });
              };
              return (
                <div key={it.key} onPointerDown={(e) => dragGfx(e, it.key)}
                  onDoubleClick={(e) => {
                    if (it.key !== "head") return startEdit();
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    const line: 1 | 2 = e.clientY - r.top < (r.height * 50) / 96 ? 1 : 2;
                    editHead(line);
                  }}
                  title={`${GFX_NAMES[it.key]} — 끌어서 옮기기, 두 번 눌러 ${it.key === "logo" ? "로고 바꾸기" : "글 고치기"}`}
                  style={{ position: "absolute", ...rectPct(it.rect), zIndex: sel ? 8 : 7, cursor: "move", touchAction: "none", outline: sel ? `2px solid ${C.accent}` : "none", outlineOffset: 2 }}>
                  {sel && !gEdit && (
                    <div onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
                      style={{ position: "absolute", left: 0, ...(it.rect[1] < 120 ? { top: "calc(100% + 8px)" } : { bottom: "calc(100% + 8px)" }), display: "flex", alignItems: "center", gap: 4, padding: "4px 6px", borderRadius: 6, background: "#15171cee", border: `1px solid ${C.line2}`, whiteSpace: "nowrap", cursor: "default", boxShadow: "0 4px 14px #0008" }}>
                      {(["−", "+"] as const).map((t) => (
                        <button key={t} type="button" title={t === "+" ? "크게" : "작게"} onClick={() => {
                          const g1 = camBoxRef.current.gfx;
                          const s1 = Math.min(2, Math.max(0.5, Math.round((p.s + (t === "+" ? 0.1 : -0.1)) * 10) / 10));
                          setGfx({ pos: { ...(g1?.pos || {}), [it.key]: { ...p, s: s1 } } });
                        }} style={{ width: 28, height: 26, borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 15, fontWeight: 800, fontFamily: FONT, cursor: "pointer" }}>{t === "+" ? "가+" : "가−"}</button>
                      ))}
                      {it.key === "sub" && (["text", "script"] as const).map((m) => {
                        const on = (camBox.gfx?.subMode || "text") === m;
                        return <button key={m} type="button" onClick={() => setGfx({ subMode: m === "script" ? "script" : undefined })} style={{ height: 26, padding: "0 8px", borderRadius: 4, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", color: on ? "#fff" : C.text, fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{m === "text" ? "직접 쓰기" : "대본 따라가기"}</button>;
                      })}
                      {GFX_COL_ROWS[it.key].length > 0 && (
                        <button type="button" title="띠·글자 색 고르기" onClick={() => setGCol(!gCol)} style={{ height: 26, padding: "0 8px", borderRadius: 4, border: `1px solid ${gCol ? C.accent : C.line2}`, background: gCol ? C.accent : "transparent", color: gCol ? "#fff" : C.text, fontSize: 12, fontFamily: FONT, cursor: "pointer" }}>🎨 색</button>
                      )}
                      {gCol && GFX_COL_ROWS[it.key].length > 0 && (
                        <div onPointerDown={(e) => e.stopPropagation()} style={{ position: "absolute", left: 0, ...(it.rect[1] < 120 ? { top: "calc(100% + 6px)" } : { bottom: "calc(100% + 6px)" }), display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", borderRadius: 6, background: "#15171cf2", border: `1px solid ${C.line2}`, zIndex: 2 }}>
                          {GFX_COL_ROWS[it.key].map(([k, name, def]) => {
                            const cur = camBox.gfx?.cols?.[k] || def || camBox.gfx?.color || GFX_COLOR;
                            return (
                              <div key={k} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <span style={{ width: 64, fontSize: 12, color: C.sub }}>{name}</span>
                                <ColorDots colors={[...GFX_COLORS, "#ffffff", "#000000", "#f5c518"]} value={cur} onPick={(c) => setGfx({ cols: { ...(camBoxRef.current.gfx?.cols || {}), [k]: c } })} size={16} />
                              </div>
                            );
                          })}
                          <button type="button" onClick={() => { const c = { ...(camBoxRef.current.gfx?.cols || {}) }; for (const [k] of GFX_COL_ROWS[it.key]) delete c[k]; setGfx({ cols: c }); }} style={{ alignSelf: "flex-start", height: 24, padding: "0 8px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 11.5, fontFamily: FONT, cursor: "pointer" }}>기본 색으로</button>
                        </div>
                      )}
                      {it.key === "logo" ? (
                        <button type="button" onClick={pickLogo} style={{ height: 26, padding: "0 8px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 12, fontFamily: FONT, cursor: "pointer" }}>로고 바꾸기</button>
                      ) : !(it.key === "sub" && camBox.gfx?.subMode === "script") && (
                        <button type="button" onClick={startEdit} style={{ height: 26, padding: "0 8px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 12, fontFamily: FONT, cursor: "pointer" }}>글 고치기</button>
                      )}
                      <button type="button" title="숨기기 (왼쪽 [그래픽]에서 다시 켜요)" onClick={() => { setGfx({ off: { ...(camBoxRef.current.gfx?.off || {}), [it.key]: true } }); setGSel(null); }} style={{ height: 26, padding: "0 8px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12, fontFamily: FONT, cursor: "pointer" }}>숨기기</button>
                    </div>
                  )}
                </div>
              );
            })}
            {/* 격자 — 미리보기에만 (녹화엔 안 찍힘) */}
            {gridOn && mode === "both" && phase === "setup" && (
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 4 }}>
                {GRID.x().map((x) => <line key={`x${x}`} x1={x} y1={0} x2={x} y2={1080} stroke="rgba(255,70,70,0.85)" strokeWidth={2} strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />)}
                {GRID.y().map((y) => <line key={`y${y}`} x1={0} y1={y} x2={1920} y2={y} stroke="rgba(255,70,70,0.85)" strokeWidth={2} strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />)}
              </svg>
            )}
            {/* 뉴스 창 잡는 자리 — 고른 창은 위로, 점 8개 (Alt 또는 [자르기]면 점을 끌어 자르기) */}
            {newsW && (newsSel === "scr" ? (["cam", "scr"] as const) : (["scr", "cam"] as const)).filter((key) => key !== "cam" || camLive || phase !== "setup").map((key) => {
              const sel = newsSel === key && phase === "setup";
              const H = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const;
              const cur = (hx: number, hy: number) => (hx && hy ? (hx === hy ? "nwse-resize" : "nesw-resize") : hx ? "ew-resize" : "ns-resize");
              return (
                <div key={key} onPointerDown={(e) => dragNews(e, key, 0, 0)} title={key === "scr" ? "화면 — 끌어서 옮기기" : "카메라 — 끌어서 옮기기"}
                  style={{ position: "absolute", ...rectPct(newsW[key].win), zIndex: sel ? 6 : 5, cursor: "move", touchAction: "none", outline: sel ? `2px solid ${cropOn ? "#f59e0b" : C.accent}` : phase === "setup" ? "1px dashed rgba(255,255,255,0.35)" : "none", outlineOffset: -1 }}>
                  {sel && (
                    <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => fillNews(key)} title="안의 화면을 가운데·꽉 채움으로 (휠로 줌, Ctrl+끌기로 안쪽 옮기기)"
                      style={{ position: "absolute", left: 8, top: 8, height: 24, padding: "0 8px", borderRadius: 4, border: "none", background: "#000b", color: "#fff", fontSize: 11.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", zIndex: 1 }}>꽉 채우기</button>
                  )}
                  {sel && H.map(([hx, hy]) => (
                    <div key={`${hx}${hy}`} onPointerDown={(e) => dragNews(e, key, hx, hy)} title={cropOn ? "끌어서 자르기" : "끌어서 크기 (Alt 누르고 끌면 자르기)"}
                      style={{ position: "absolute", left: `${(hx + 1) * 50}%`, top: `${(hy + 1) * 50}%`, width: 12, height: 12, transform: "translate(-50%, -50%)", borderRadius: 2, background: "#fff", border: `2px solid ${cropOn ? "#f59e0b" : C.accent}`, boxSizing: "border-box", cursor: cur(hx, hy), touchAction: "none" }} />
                  ))}
                </div>
              );
            })}
          </div>
          {phase === "setup" && live && mode === "camera" && camStill && (
            <div title="카메라 화면이 멈춰 있어요 (가상 카메라) — 이 그림으로 녹화돼요" style={{ position: "absolute", inset: 0, borderRadius: 6, overflow: "hidden", background: "#1b2559" }}>
              {noCamUrl && <img src={noCamUrl} alt="카메라 없음" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />}
            </div>
          )}
          {phase === "setup" && live && (
            <span style={{ position: "absolute", left: 12, top: 10, padding: "3px 10px", borderRadius: 4, background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: 13, fontWeight: 700 }}>
              {mode === "camera" ? "카메라 미리보기" : `${sources.find((x) => x.id === liveTarget)?.name || (isFileSrc(liveTarget) ? recFiles.find((x) => x.id === liveTarget)?.kind === "video" ? "동영상" : "사진" : "모니터")} 미리보기`}
            </span>
          )}
          {phase === "setup" && !live && <span style={{ color: C.sub, fontSize: 15 }}>모니터에 마우스를 올리면 여기에 보여요</span>}
          {phase === "count" && <span style={{ position: "absolute", fontSize: 96, fontWeight: 800, color: "#fff" }}>{count}</span>}
          {phase === "rec" && <span style={{ position: "absolute", left: 14, top: 12, display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 800, color: "#fff" }}><span style={{ width: 12, height: 12, borderRadius: 6, background: C.danger }} />녹화 중 {fmtTime(sec, false)}</span>}
        </div>
        {gfxShow && gEdit && (() => {
          // 그래픽 글 고치기 — 큰 칸 (사장님 2026-12-18: 그래픽 위 작은 칸은 쓰기 힘듦)
          const fields: { f: "h1" | "h2" | "name" | "sub"; label: string; ph: string }[] =
            gEdit.key === "head" ? [{ f: "h1", label: "헤드라인 위 줄", ph: "예) 온마아파트 재건축과 그 영향" }, { f: "h2", label: "헤드라인 아래 줄", ph: "예) 2027년도에 달라지는 것" }]
            : gEdit.key === "name" ? [{ f: "name", label: "이름표", ph: "예) 홍길동 기자" }]
            : [{ f: "sub", label: "자막", ph: "예) 자막은 언제나 진리다" }];
          const close = (keep: boolean) => {
            if (!keep) setCamBox({ ...camBoxRef.current, gfx: gEdit.orig });
            setGEdit(null);
          };
          return (
            <div style={{ padding: "14px 16px", borderRadius: 8, background: C.panel, border: `2px solid ${C.accent}`, display: "flex", flexDirection: "column", gap: 10 }}>
              {fields.map((x, i) => (
                <label key={x.f} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ width: 118, flexShrink: 0, fontSize: 15, fontWeight: 800, color: C.text }}>{x.label}</span>
                  <input autoFocus={gEdit.key !== "head" || (gEdit.line === 1 ? i === 0 : i === 1)} value={camBox.gfx?.[x.f] ?? ""} placeholder={x.ph}
                    onChange={(e) => setGfx({ [x.f]: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter") close(true); if (e.key === "Escape") close(false); }}
                    style={{ ...input, flex: 1, height: 50, fontSize: 20, fontWeight: 700 }} />
                </label>
              )).flatMap((el, i) => {
                // 줄마다 띠·글자 색 — 큰 칸에서 바로 (2026-12-18 사장님: 위 작은 막대는 잘 안 보임). 끝의 연필 = 아무 색
                const f = fields[i].f;
                const ks: [ColKey, ColKey] = f === "h1" ? ["h1Bg", "h1Fg"] : f === "h2" ? ["h2Bg", "h2Fg"] : f === "name" ? ["nameBg", "nameFg"] : ["subBg", "subFg"];
                const defs = GFX_COL_ROWS[gEdit.key];
                const cur = (k: ColKey) => camBox.gfx?.cols?.[k] || defs.find((d) => d[0] === k)?.[2] || camBox.gfx?.color || GFX_COLOR;
                return [el, (
                  <div key={`${f}-col`} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", paddingLeft: 130, marginTop: -4 }}>
                    {ks.map((k, j) => (
                      <div key={k} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 12.5, color: C.sub, width: 30 }}>{j === 0 ? "띠" : "글자"}</span>
                        <ColorDots colors={[...GFX_COLORS, "#ffffff", "#000000", "#f5c518"]} value={cur(k)} onPick={(c) => setGfx({ cols: { ...(camBoxRef.current.gfx?.cols || {}), [k]: c } })} size={18} />
                      </div>
                    ))}
                  </div>
                )];
              })}
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ flex: 1, fontSize: 12.5, color: C.sub }}>쓰는 대로 위 미리보기에 바로 보여요 · Enter 확인 · Esc 취소</span>
                <Btn small onClick={() => close(false)}>취소</Btn>
                <Btn small primary onClick={() => close(true)}>확인</Btn>
              </div>
            </div>
          );
        })()}
        {phase === "setup" && scriptCues(pr.text).some((c) => c.kind !== "head") && (() => {
          // 큐시트 보기 — 대본의 큐를 표로, 빠진 자료·모르는 표시 알림
          const L = scriptLines(pr.text), cues = scriptCues(pr.text);
          const charsTo = (line: number) => L.slice(0, line).reduce((n, l) => n + (l.t.startsWith("#") ? 0 : l.t.replace(/\s/g, "").length), 0);
          const tm = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
          const missing = cues.filter((c) => c.kind === "media" && c.n! > 0 && !recFiles.some((f) => f.slot === c.n));
          const unknown = cues.filter((c) => c.kind === "unknown");
          return (
            <div style={{ borderRadius: 6, border: `1px solid ${missing.length ? C.danger : C.line2}`, background: C.card }}>
              <button type="button" onClick={() => setCueOpen(!cueOpen)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", border: 0, background: "transparent", color: C.text, fontSize: 14.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
                <span style={{ flex: 1 }}>큐시트 <span style={{ fontWeight: 500, color: C.sub, fontSize: 13 }}>· 자료 {cues.filter((c) => c.kind === "media").length} · 자막 {cues.filter((c) => c.kind === "cap").length}</span></span>
                {missing.length > 0 && <span style={{ fontSize: 12.5, color: C.danger }}>자료 {missing.map((c) => `#${String(c.n).padStart(2, "0")}`).join(" ")} 없음</span>}
                {unknown.length > 0 && <span style={{ fontSize: 12.5, color: "#f59e0b" }}>모르는 표시 {unknown.length}</span>}
                <span style={{ color: C.sub }}>{cueOpen ? "▾" : "▸"}</span>
              </button>
              {cueOpen && (
                <div style={{ padding: "0 14px 12px", maxHeight: 260, overflow: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead><tr style={{ color: C.sub, textAlign: "left" }}><th style={{ padding: "4px 6px", width: 52 }}>시각</th><th style={{ padding: "4px 6px", width: 150 }}>자료</th><th style={{ padding: "4px 6px" }}>자막</th></tr></thead>
                    <tbody>
                      {(() => {
                        // 큐마다 한 줄 — 그때의 자료·자막
                        let media = "모니터", cap = "";
                        return cues.filter((c) => c.kind !== "head").map((c, i) => {
                          let bad = "";
                          if (c.kind === "media") {
                            const f = c.n === 0 ? null : recFiles.find((x) => x.slot === c.n);
                            media = c.n === 0 ? "모니터 화면" : f ? `#${String(c.n).padStart(2, "0")} ${f.kind === "image" ? "사진" : "동영상"}` : `#${String(c.n).padStart(2, "0")}`;
                            if (c.n! > 0 && !f) bad = "red";
                          } else if (c.kind === "cap") cap = c.t;
                          else bad = "yellow";
                          return (
                            <tr key={i} style={{ borderTop: `1px solid ${C.line2}`, color: bad === "red" ? C.danger : bad === "yellow" ? "#f59e0b" : C.text }}>
                              <td style={{ padding: "5px 6px", color: C.sub }}>{tm(charsTo(c.line) / Math.max(1, pr.cps))}</td>
                              <td style={{ padding: "5px 6px" }}>{c.kind === "unknown" ? `모르는 표시: ${c.t}` : media}{bad === "red" && " — 자료를 넣어 주세요"}</td>
                              <td style={{ padding: "5px 6px" }}>{c.kind === "unknown" ? "" : cap}</td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                  <div style={{ marginTop: 8, fontSize: 12, color: C.sub, lineHeight: 1.6 }}>대본에 <b>#01</b> = 왼쪽 큰 창에 자료 1번(녹화할 화면의 번호) · <b>#00</b> = 모니터 화면 · <b>## 글</b> = 자막 · <b># 제목</b> = 헤드라인. 프롬프터의 파란 선이 그 줄에 닿으면 바뀌어요. 시각은 빠르기로 셈한 대략이에요.</div>
                </div>
              )}
            </div>
          );
        })()}
        {phase === "setup" ? (
          <PrompterPanel value={pr} onChange={setPr} disabled={false} rehearsing={prOpen} onRehearse={() => {
            if (prOpen) {
              capReset(0);
              closePrompter();
              if (baseSrcRef.current && isFileSrc(source) && scriptCues(pr.text).some((c) => c.kind === "media")) setSource(baseSrcRef.current); // 미리 읽어 보기가 바꾼 자료 → 모니터로
            } else {
              capReset(Date.now() + 3000); // 미리 읽어 보기 — 자막도 같이 흘러간다
              openPrompter(Date.now() + 3000, true);
            }
          }} />
        ) : prUse && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, fontSize: 14.5 }}>
            <Icon name="text" size={18} />
            <span style={{ flex: 1 }}>{prOpen ? "프롬프터는 녹화하는 모니터 위쪽 창에 떠 있어요 (녹화에는 안 찍혀요)" : "프롬프터 창을 닫았어요"}</span>
            {prOpen && b.record.prompterShow && <Btn small onClick={() => void b.record.prompterShow?.()}>프롬프터 보이기</Btn>}
            {!prOpen && <Btn small primary onClick={() => openPrompter(0)}>프롬프터 다시 열기</Btn>}
          </div>
        )}
        </div>
      </div>
    </Modal>
  );
  // 녹화 중 녹화하기 창이 따로 떠 있으면 그 창에, 아니면 앱 안에
  // 녹화 창은 늘 어두운 화면 (2026-12-19 사장님)
  const dark = (n: React.ReactNode) => <div style={{ ...DARK_VARS, display: "contents" }}>{n}</div>;
  return <>{miniView}{bigWin ? createPortal(dark(dialog), bigWin.root) : dark(dialog)}</>;
}

/**
 * 가져오기 (2026-10-28 사장님) — 이 PC의 캡컷 프로젝트 · 프리미어·다빈치·AI 가 만든 XML 을 편집기 프로젝트로.
 * 2026-11-01 사장님: AI 설계 맡기기·설계도 붙여넣기·AI받기 폴더는 화면에서 뺌 (코드는 import.js 에 남김). 예전 JSON 은 [XML 파일 고르기]에서 같이 열린다
 */
function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: (p: Project) => void }) {
  const b = videoBridge()!;
  const [list, setList] = useState<Awaited<ReturnType<NonNullable<typeof b.project.importList>>> | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const load = () => b.project.importList!().then(setList).catch((e) => setErr(errText(e)));
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (target: string) => {
    if (!target) return;
    setErr("");
    setBusy("읽는 중…");
    const off = b.onProgress((t) => setBusy(t));
    try {
      const r = await b.project.importAny!(target);
      if (r.skipped.length) alert(`가져왔어요. 옮기지 못한 것이 있어요:\n· ${r.skipped.join("\n· ")}\n\n(전환·효과·필터·글자 판은 우리 편집기에서 다시 넣어 주세요)`);
      onDone(r.project);
    } catch (e) {
      setErr(errText(e));
    } finally {
      off();
      setBusy("");
    }
  };
  const when = (ms: number) => (ms ? new Date(ms).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  const row = (key: string, name: string, sub: string, tag: string, target: string, thumb?: string) => (
    <div key={key} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card }}>
      <div style={{ width: 64, height: 40, borderRadius: 6, background: thumb ? `center / cover no-repeat url("${thumb}")` : C.panel, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: C.dim }}>{!thumb && <Icon name="video" size={18} />}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</div>
        <div style={{ fontSize: 12.5, color: C.sub, marginTop: 2 }}><span style={{ fontWeight: 800, color: C.sub }}>{tag}</span>{sub ? ` · ${sub}` : ""}</div>
      </div>
      <Btn primary onClick={() => void run(target)}>가져오기</Btn>
    </div>
  );
  return (
    <Modal title="가져오기 — 캡컷 · XML" onClose={busy ? undefined : onClose} width={720}>
      {busy ? <Working title={busy} /> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {err && <div style={{ color: C.danger, fontSize: 14, fontWeight: 700 }}>{err}</div>}
          <div style={{ padding: 14, borderRadius: 10, border: `1px solid ${C.accent}`, background: C.panel }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>XML 가져오기</span>
              <span style={{ fontSize: 12.5, color: C.sub }}>프리미어·다빈치·AI(클로드·ChatGPT)가 만든 편집 XML 을 열어요</span>
              <span style={{ flex: 1 }} />
              <Btn primary onClick={async () => { const f = await b.project.importPick!(); if (f) void run(f); }}><Icon name="file" size={15} />XML 파일 고르기</Btn>
            </div>
            <div style={{ fontSize: 13, color: C.sub, marginTop: 8, lineHeight: 1.6 }}>클립·자르기·빠르기·사진·영상 레이어·소리가 들어와요. XML 옆에 같은 이름의 자막(.srt)이 있으면 자막도 같이 들어와요.</div>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>이 PC의 캡컷 프로젝트</span>
              <span style={{ fontSize: 12.5, color: C.sub }}>영상·사진·음악·자르기·글자를 옮겨요 (캡컷 전용 효과는 빠져요)</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto" }}>
              {list === null ? null : list.capcut.length ? list.capcut.map((x) => row(x.dir, x.name, when(x.at), "캡컷", x.dir, x.cover))
                : <span style={{ color: C.sub, fontSize: 14 }}>이 PC에서 캡컷 프로젝트를 찾지 못했어요.</span>}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Btn onClick={() => void load()}>새로 고침</Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}
